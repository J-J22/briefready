// POST /api/deals/:id/pay { n }: the client pays online; answers with the Razorpay page's address.
import { startPayment } from "@/lib/api/handlePayments";
import { hit, minute, visitor } from "@/lib/server/limits";
import { serverRazorpay } from "@/lib/server/razorpay";
import { originOf } from "@/lib/server/session";
import { serverStore } from "@/lib/server/store";
import { json, readJson, type Ctx } from "../../http";

export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  const store = serverStore();
  if (await hit(store, `rl:pay:${visitor(req)}:${minute()}`, 10, 120)) return json({ status: 429, body: { ok: false, error: "Too many tries. Wait a minute." } });
  return json(await startPayment((await ctx.params).id, await readJson(req), store, serverRazorpay(), originOf(req)));
}
