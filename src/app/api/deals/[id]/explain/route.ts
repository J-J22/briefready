// POST /api/deals/:id/explain { lang }: the agreement in plain words, in the client's language.
import { createClaudeExplainer } from "@/lib/ai/explain";
import { explainDeal } from "@/lib/api/handleExplain";
import { hit, LIMITS, minute, today, visitor } from "@/lib/server/limits";
import { serverStore } from "@/lib/server/store";
import { json, readJson, type Ctx } from "../../http";

export const maxDuration = 120;
const explainer = process.env.ANTHROPIC_API_KEY ? createClaudeExplainer() : null;

export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  const store = serverStore();
  const limited = async () =>
    (await hit(store, `rl:explain:${visitor(req)}:${minute()}`, LIMITS.explainPerMinute, 120)) ||
    (await hit(store, `rl:explain:${today()}`, LIMITS.explainPerDay, 2 * 86400));
  return json(await explainDeal((await ctx.params).id, await readJson(req), store, explainer, limited));
}
