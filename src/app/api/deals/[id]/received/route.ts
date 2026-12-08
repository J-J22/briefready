// POST /api/deals/:id/received { key }: the freelancer confirms the advance arrived.
import { markReceived } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, readJson, type Ctx } from "../../http";

export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  return json(await markReceived((await ctx.params).id, await readJson(req), serverStore()));
}
