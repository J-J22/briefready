// GET /api/deals/:id: the deal for the client's page, with its status.
import { getDeal } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, type Ctx } from "../http";

export async function GET(_req: Request, ctx: Ctx): Promise<Response> {
  return json(await getDeal((await ctx.params).id, serverStore()));
}
