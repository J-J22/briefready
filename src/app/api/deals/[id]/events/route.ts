// POST /api/deals/:id/events: the client opened, accepted or paid.
import { addEvent } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, readJson, type Ctx } from "../../http";

export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  return json(await addEvent((await ctx.params).id, await readJson(req), serverStore()));
}
