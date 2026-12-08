// POST /api/deals/:id/theme { theme }: the freelancer restyles a shared proposal (owner key in x-owner-key).
import { setTheme } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { json, readJson, type Ctx } from "../../http";

export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  return json(await setTheme((await ctx.params).id, await readJson(req), req.headers.get("x-owner-key"), serverStore()));
}
