// POST /api/transcribe: thin wrapper; the logic and its tests live in src/lib/api/handleTranscribe.ts.
// Server only, so the Groq key never reaches the browser. Audio is not stored.

import { createGroqTranscriber } from "@/lib/ai/transcribe";
import { handleTranscribe } from "@/lib/api/handleTranscribe";

const transcriber = process.env.GROQ_API_KEY ? createGroqTranscriber(process.env.GROQ_API_KEY) : null;

export async function POST(req: Request): Promise<Response> {
  let file: unknown = null;
  try {
    file = (await req.formData()).get("file");
  } catch {
    // falls through to "choose a file"
  }
  const res = await handleTranscribe(file, { transcriber });
  return Response.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
}
