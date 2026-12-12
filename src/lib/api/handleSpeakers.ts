// The logic behind POST /api/speakers { lines } → { speakers }: who said each line of a call.
// Lines are already masked by the browser. Nothing is stored or logged.
import { z } from "zod";
import type { SpeakerLabeller } from "@/lib/ai/speakers";
import type { Speaker } from "@/lib/engine/call";
import { MAX_CALL_CHARS } from "./handleTranscribe";

const Body = z.object({ lines: z.array(z.string().min(1).max(4000)).min(2).max(3000) });

export async function handleSpeakers(raw: unknown, labeller: SpeakerLabeller | null): Promise<{ status: number; body: { ok: true; speakers: Speaker[] } | { ok: false; error: string } }> {
  const b = Body.safeParse(raw);
  if (!b.success || b.data.lines.reduce((n, l) => n + l.length, 0) > MAX_CALL_CHARS * 1.2) return { status: 400, body: { ok: false, error: "Couldn't read this transcript." } };
  const speakers = labeller ? await labeller.label(b.data.lines) : null;
  if (!speakers || speakers.length !== b.data.lines.length) return { status: 503, body: { ok: false, error: "Couldn't tell the speakers apart." } };
  return { status: 200, body: { ok: true, speakers } };
}
