// POST /api/review: thin wrapper; the logic and its tests live in src/lib/api/handleReview.ts.
// Runs on the server only (Node.js; POST is never cached), so the API key never reaches the browser.
// Over the rate limits the check still runs, without Claude (rules only), so no one can run up the bill.

import { createClaudeExtractor } from "@/lib/ai/claude";
import { handleReview } from "@/lib/api/handleReview";
import { serverStore } from "@/lib/server/store";
import { hit, LIMITS, minute, today, visitor } from "@/lib/server/limits";

export const maxDuration = 120; // an hour-long call takes the AI longer than a message
const extractor = process.env.ANTHROPIC_API_KEY ? createClaudeExtractor() : null;

export async function POST(req: Request): Promise<Response> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Paste a client message to check." }, { status: 400 });
  }
  const store = serverStore();
  const limited =
    (await hit(store, `rl:review:${visitor(req)}:${minute()}`, LIMITS.reviewPerMinute, 120)) ||
    (await hit(store, `rl:ai:${today()}`, LIMITS.aiPerDay, 2 * 86400));
  const res = await handleReview(raw, { extractor: limited ? null : extractor });
  return Response.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
}
