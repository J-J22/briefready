// POST /api/deals/:id/delivered, x-owner-key: the work is delivered, so the payment clock starts.
import { markDelivered } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, type Ctx } from "../../http";

export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  return json(await markDelivered((await ctx.params).id, req.headers.get("x-owner-key"), serverStore()));
}
