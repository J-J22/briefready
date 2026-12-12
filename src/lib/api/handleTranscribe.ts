// The logic behind POST /api/transcribe (multipart form, field "file"), kept outside the route so
// tests can call it with a fake transcriber. Returns the transcript for the person to read and edit
// before checking it like any other message ({ origin: "call" } on /api/review).
// A long call arrives in pieces of about 2 minutes (lib/audio/longCall.ts cuts it in the browser).
// The audio is passed straight to the transcriber and dropped; nothing is stored or logged.

import type { Transcriber } from "@/lib/ai/transcribe";
import { isSpeechLang } from "@/lib/engine/languages";

export const MAX_AUDIO_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at ~4.5 MB
export const MAX_SECONDS = 5 * 60 + 30; // "about 5 minutes", with a little grace
export const MAX_CALL_CHARS = 60_000; // about an hour of talk; the same cap in handleReview

const AUDIO_EXT = ["mp3", "m4a", "mp4", "mpeg", "mpga", "ogg", "oga", "opus", "wav", "webm", "flac", "aac"];

export type TranscribeResponse =
  | { status: 200; body: { ok: true; text: string; seconds: number | null; lines?: string[] } }
  | { status: 400 | 413 | 422 | 502 | 503; body: { ok: false; error: string } };

const fail = (status: 400 | 413 | 422 | 502 | 503, error: string): TranscribeResponse => ({ status, body: { ok: false, error } });

export async function handleTranscribe(file: unknown, deps: { transcriber: Transcriber | null }, lang?: unknown): Promise<TranscribeResponse> {
  if (!deps.transcriber) return fail(503, "Audio isn't switched on here yet. Paste the text of the message instead.");
  if (!(file instanceof Blob) || file.size === 0) return fail(400, "Choose a voice note or call recording to upload.");
  const name = (file as File).name || "audio.webm";
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const typeOk = file.type.startsWith("audio/") || file.type === "video/mp4" || file.type === "video/webm";
  if (!AUDIO_EXT.includes(ext) && !typeOk) {
    return fail(400, "That file type isn't supported. Use mp3, m4a, ogg/opus, wav, webm or flac.");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return fail(413, "That recording is over 4 MB. Please trim it to the part about the project (about 5 minutes).");
  }
  const t = await deps.transcriber.transcribe(file, AUDIO_EXT.includes(ext) ? name : `${name}.webm`, isSpeechLang(lang) ? lang : undefined);
  if (!t) return fail(502, "Couldn't turn this audio into text. Try again, or paste the message as text.");
  if (t.seconds !== null && t.seconds > MAX_SECONDS) {
    return fail(413, "That recording is longer than 5 minutes. Please trim it to the part about the project.");
  }
  if (!t.text.trim()) return fail(422, "No speech found in that recording.");
  return { status: 200, body: { ok: true, text: t.text.slice(0, MAX_CALL_CHARS), seconds: t.seconds, ...(t.lines ? { lines: t.lines } : {}) } };
}
