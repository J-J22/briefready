// POST /api/transcribe: thin wrapper; the logic and its tests live in src/lib/api/handleTranscribe.ts.
// Server only, so the Groq key never reaches the browser. Audio is not stored.

import { createGroqTranscriber } from "@/lib/ai/transcribe";
import { handleTranscribe } from "@/lib/api/handleTranscribe";
import { serverStore } from "@/lib/server/store";
import { hit, LIMITS, minute, today, visitor } from "@/lib/server/limits";

export const maxDuration = 60;
const transcriber = process.env.GROQ_API_KEY ? createGroqTranscriber(process.env.GROQ_API_KEY) : null;

export async function POST(req: Request): Promise<Response> {
  const store = serverStore();
  if ((await hit(store, `rl:stt:${visitor(req)}:${minute()}`, LIMITS.transcribePerMinute, 120)) ||
      (await hit(store, `rl:stt:${today()}`, LIMITS.transcribePerDay, 2 * 86400))) {
    return Response.json({ ok: false, error: "Too many recordings right now. Wait a minute, or paste the text instead." }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }
  let file: unknown = null, lang: unknown;
  try {
    const form = await req.formData();
    file = form.get("file");
    lang = form.get("lang");
  } catch {
    // falls through to "choose a file"
  }
  const res = await handleTranscribe(file, { transcriber }, lang);
  return Response.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
}
