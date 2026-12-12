// C. Audio → text. The one place the app talks to the speech-to-text service (Groq, Whisper).
// Everything else asks a `Transcriber`, so tests use a fake and the provider can be swapped.
//
// Audio is sent once for transcription and never stored by us. Never log the transcript.

import type { SpeechLang } from "@/lib/engine/languages";

export type Transcript = { text: string; seconds: number | null; lines?: string[] }; // lines: one per stretch of speech

export interface Transcriber {
  transcribe(file: Blob, filename: string, lang?: SpeechLang): Promise<Transcript | null>; // null = failed
}

export const GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions";
export const GROQ_MODEL = "whisper-large-v3-turbo";
// Other languages: the person picks one. Left to guess, Whisper took Tamil and Telugu for English and
// made sentences up; told the language, the bigger model got closest (our test, 12 Dec 2026).
export const GROQ_MODEL_INDIC = "whisper-large-v3";
const TIMEOUT_MS = 30_000;

// Whisper follows the style of the prompt: a Roman-script Hinglish example keeps Hindi words in
// Latin letters (what people type in chats) instead of switching to Devanagari.
const STYLE_PROMPT =
  "Client call about a freelance project. Hinglish in Roman script, like: haan bhai, website chahiye, budget 30k tak, deadline 20 January, logo bhi banana hai.";

type Segment = { text?: unknown; no_speech_prob?: unknown; avg_logprob?: unknown };
const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/**
 * Drops what Whisper makes up when nobody is talking: likely-silence segments, our own style prompt
 * read back (its "budget 30k tak" would look like a fact), and one line repeated over and over.
 */
export function spokenLines(segments: Segment[]): string[] {
  const out: string[] = [];
  const prompt = plain(STYLE_PROMPT);
  for (const s of segments) {
    const text = typeof s.text === "string" ? s.text.trim() : "";
    const p = plain(text);
    if (!p) continue;
    if (Number(s.no_speech_prob) > 0.6 && Number(s.avg_logprob) < -0.8) continue;
    if (p.split(" ").length >= 4 && prompt.includes(p)) continue;
    if (out.length >= 2 && plain(out.at(-1)!) === p && plain(out.at(-2)!) === p) continue;
    // One line per sentence: a question and its answer are often in the same stretch, said by two people.
    out.push(...text.split(/(?<=[?!।]|(?<!\b(?:rs|mr|mrs|ms|dr|no))\.)\s+(?=[\p{Lu}\p{Lo}\d])/iu));
  }
  return out;
}

export function createGroqTranscriber(apiKey: string, fetchImpl: typeof fetch = fetch): Transcriber {
  return {
    async transcribe(file, filename, lang) {
      const form = new FormData();
      form.append("file", file, filename);
      form.append("model", lang ? GROQ_MODEL_INDIC : GROQ_MODEL);
      form.append("response_format", "verbose_json");
      form.append("temperature", "0");
      if (lang) form.append("language", lang);
      else form.append("prompt", STYLE_PROMPT);
      try {
        const res = await fetchImpl(GROQ_URL, {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}` },
          body: form,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!res.ok) {
          console.warn(`[stt] Groq error ${res.status}`);
          return null;
        }
        const json = (await res.json()) as { text?: unknown; duration?: unknown; segments?: unknown };
        if (typeof json.text !== "string") return null;
        console.info(`[stt] ok seconds=${typeof json.duration === "number" ? Math.round(json.duration) : "?"}`);
        const seconds = typeof json.duration === "number" ? json.duration : null;
        if (!Array.isArray(json.segments)) return { text: json.text.trim(), seconds };
        const lines = spokenLines(json.segments as Segment[]);
        return { text: lines.join(" "), seconds, lines };
      } catch (err) {
        console.warn("[stt] failed:", err instanceof Error ? err.name : "unknown");
        return null;
      }
    },
  };
}

/** For tests and offline demos. */
export function createFakeTranscriber(answer: Transcript | null): Transcriber {
  return { async transcribe() { return answer; } };
}
