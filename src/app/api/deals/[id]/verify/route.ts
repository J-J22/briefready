// GET /api/deals/:id/verify: the tamper-evident record, for the "Verify this agreement" page.
import { verifyDeal } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, type Ctx } from "../../http";

export async function GET(_req: Request, ctx: Ctx): Promise<Response> {
  return json(await verifyDeal((await ctx.params).id, serverStore()));
}
