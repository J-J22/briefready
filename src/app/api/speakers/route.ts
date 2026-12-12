// POST /api/speakers: thin wrapper; the logic and its tests live in src/lib/api/handleSpeakers.ts.
import { createClaudeLabeller } from "@/lib/ai/speakers";
import { handleSpeakers } from "@/lib/api/handleSpeakers";
import { serverStore } from "@/lib/server/store";
import { hit, LIMITS, minute, today, visitor } from "@/lib/server/limits";
import { json, readJson } from "../deals/http";

export const maxDuration = 120;
const labeller = process.env.ANTHROPIC_API_KEY ? createClaudeLabeller() : null;

export async function POST(req: Request): Promise<Response> {
  const store = serverStore();
  const limited = (await hit(store, `rl:speakers:${visitor(req)}:${minute()}`, LIMITS.speakersPerMinute, 120)) || (await hit(store, `rl:ai:${today()}`, LIMITS.aiPerDay, 2 * 86400));
  return json(await handleSpeakers(await readJson(req), limited ? null : labeller));
}
