// A long recording → transcript with speaker labels, one piece at a time, with progress.
//
// Used by the audio box on the check page: `transcribeFile(file, { onProgress, signal })`.
//   1. the browser decodes the file (the whole recording never goes up in one go),
//   2. cuts it at quiet moments (pcm.ts) and sends each piece to /api/transcribe, in order,
//   3. a piece that fails is tried again; if it still fails, its minutes are listed in `missing`,
//   4. phones and emails are masked, then /api/speakers says who said each line.
// If step 4 fails the transcript still comes back, without labels.

import type { SpeechLang } from "@/lib/engine/languages";
import { buildScript, type Speaker } from "@/lib/engine/call";
import { maskPersonalInfo } from "@/lib/privacy/mask";
import { cutPieces, encodeWav, isSilent, RATE } from "./pcm";

export const MAX_MINUTES = 60;
export const MAX_FILE_BYTES = 150 * 1024 * 1024; // it stays on the device; this only protects its memory
const RETRY_MS = [3_000, 10_000, 25_000];

export type Progress = { stage: "reading" } | { stage: "transcribing"; done: number; total: number } | { stage: "speakers" };
export type LongResult = {
  text: string; // "Client: …" lines when two people were heard, plain text otherwise
  labelled: boolean;
  missing: string[]; // "12:30 to 14:20": parts that couldn't be transcribed
};
export type Sent = { ok: true; lines: string[] } | { ok: false; retry: boolean; error: string };
export type Deps = {
  send(wav: Blob, n: number): Promise<Sent>;
  speakers(lines: string[]): Promise<Speaker[] | null>;
  sleep(ms: number): Promise<void>;
};
export class AudioError extends Error {} // its message is written for the person

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The steps after decoding, with the network passed in so tests can fake it. */
export async function transcribeSamples(samples: Float32Array, deps: Deps, o: { onProgress?: (p: Progress) => void; signal?: AbortSignal; rate?: number; pieceSeconds?: number } = {}): Promise<LongResult> {
  const rate = o.rate ?? RATE;
  const pieces = cutPieces(samples, rate, o.pieceSeconds);
  const lines: string[] = [], missing: string[] = [];
  let failedInARow = 0, lastError = "";
  for (const [i, p] of pieces.entries()) {
    o.signal?.throwIfAborted();
    o.onProgress?.({ stage: "transcribing", done: i, total: pieces.length });
    if (isSilent(samples, p, rate)) continue;
    let sent: Sent = { ok: false, retry: false, error: lastError };
    // Two pieces failed even after retries: the service is down, so don't make the person wait through the rest.
    if (failedInARow < 2) {
      const wav = new Blob([encodeWav(samples.subarray(p.from, p.to), rate)], { type: "audio/wav" });
      for (let t = 0; ; t++) {
        sent = await deps.send(wav, i);
        o.signal?.throwIfAborted();
        if (sent.ok || !sent.retry || t >= RETRY_MS.length) break;
        await deps.sleep(RETRY_MS[t]);
        o.signal?.throwIfAborted();
      }
    }
    if (sent.ok) {
      failedInARow = 0;
      lines.push(...sent.lines);
    } else {
      failedInARow++;
      lastError = sent.error;
      missing.push(`${clock(p.from / rate)} to ${clock(p.to / rate)}`);
    }
  }
  const clean = lines.map((l) => maskPersonalInfo(l).text.trim()).filter(Boolean);
  if (!clean.length) throw new AudioError(lastError || "No speech found in that recording.");
  o.onProgress?.({ stage: "speakers" });
  const who = clean.length > 1 ? await deps.speakers(clean) : null;
  o.signal?.throwIfAborted();
  const text = buildScript(clean.map((t, i) => ({ text: t, speaker: who?.[i] ?? "unknown" })));
  return { text, labelled: text.startsWith("Client: ") || /^(?:Client|Freelancer): /m.test(text), missing };
}

function browserDeps(signal?: AbortSignal, lang?: SpeechLang): Deps {
  return {
    async send(wav, n) {
      try {
        const form = new FormData();
        if (lang) form.append("lang", lang);
        form.append("file", new File([wav], `part-${n + 1}.wav`, { type: "audio/wav" }));
        const res = await fetch("/api/transcribe", { method: "POST", body: form, signal });
        if (res.status === 422) return { ok: true, lines: [] }; // no speech in this part
        const j = (await res.json()) as { ok: boolean; text?: string; lines?: string[]; error?: string };
        if (j.ok) return { ok: true, lines: j.lines?.length ? j.lines : [j.text ?? ""] };
        return { ok: false, retry: res.status === 429 || res.status === 502, error: j.error ?? "Couldn’t turn this audio into text." };
      } catch {
        return { ok: false, retry: true, error: "Couldn’t reach the server. Check your connection and try again." };
      }
    },
    async speakers(lines) {
      try {
        const res = await fetch("/api/speakers", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ lines }), signal });
        const j = (await res.json()) as { ok: boolean; speakers?: Speaker[] };
        return j.ok && j.speakers?.length === lines.length ? j.speakers : null;
      } catch {
        return null;
      }
    },
    sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
  };
}

/** Length in seconds without decoding; null when the browser can't tell (some recordings don't say). */
function lengthOf(file: Blob): Promise<number | null> {
  return new Promise((resolve) => {
    const el = document.createElement("audio"), url = URL.createObjectURL(file);
    const end = (s: number | null) => { clearTimeout(t); URL.revokeObjectURL(url); resolve(s); };
    const t = setTimeout(() => end(null), 8_000);
    el.preload = "metadata";
    el.onloadedmetadata = () => end(Number.isFinite(el.duration) ? el.duration : null);
    el.onerror = () => end(null);
    el.src = url;
  });
}

/** The one call the screen makes. Throws AudioError (a message to show) or the abort. */
export async function transcribeFile(file: Blob, o: { onProgress?: (p: Progress) => void; signal?: AbortSignal; lang?: SpeechLang } = {}): Promise<LongResult> {
  const tooLong = new AudioError(`That recording is over ${MAX_MINUTES} minutes. Please upload the part about the project.`);
  if (file.size > MAX_FILE_BYTES) throw new AudioError("That file is over 150 MB. Export just the audio, or trim it to the part about the project.");
  o.onProgress?.({ stage: "reading" });
  const seconds = await lengthOf(file);
  if (seconds && seconds > MAX_MINUTES * 60) throw tooLong;
  let audio: AudioBuffer;
  try {
    audio = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new AudioError("This browser couldn’t read that file. Try an mp3, m4a or wav version.");
  }
  if (audio.duration > MAX_MINUTES * 60 + 5) throw tooLong;
  o.signal?.throwIfAborted();
  const mono = audio.getChannelData(0);
  for (let c = 1; c < audio.numberOfChannels; c++) {
    const ch = audio.getChannelData(c);
    for (let i = 0; i < mono.length; i++) mono[i] += ch[i];
  }
  if (audio.numberOfChannels > 1) for (let i = 0; i < mono.length; i++) mono[i] /= audio.numberOfChannels;
  return transcribeSamples(mono, browserDeps(o.signal, o.lang), o);
}
