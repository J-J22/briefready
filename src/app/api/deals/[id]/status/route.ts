// GET /api/deals/:id/status: the freelancer's live view. Owner key in the x-owner-key header.
import { getStatus } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, type Ctx } from "../../http";

export async function GET(req: Request, ctx: Ctx): Promise<Response> {
  return json(await getStatus((await ctx.params).id, req.headers.get("x-owner-key"), serverStore()));
}
