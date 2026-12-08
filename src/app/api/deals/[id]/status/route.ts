// GET /api/deals/:id/status?key=…: the freelancer's live view.
import { getStatus } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, type Ctx } from "../../http";

export async function GET(req: Request, ctx: Ctx): Promise<Response> {
  return json(await getStatus((await ctx.params).id, new URL(req.url).searchParams.get("key"), serverStore()));
}
