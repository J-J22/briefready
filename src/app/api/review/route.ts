// POST /api/review: thin wrapper; the logic and its tests live in src/lib/api/handleReview.ts.
// Runs on the server only (Node.js; POST is never cached), so the API key never reaches the browser.

import { createClaudeExtractor } from "@/lib/ai/claude";
import { handleReview } from "@/lib/api/handleReview";

const extractor = process.env.ANTHROPIC_API_KEY ? createClaudeExtractor() : null;

export async function POST(req: Request): Promise<Response> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Paste a client message to check." }, { status: 400 });
  }
  const res = await handleReview(raw, { extractor });
  return Response.json(res.body, { status: res.status, headers: { "Cache-Control": "no-store" } });
}
