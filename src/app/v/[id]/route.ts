// GET /v/:id: "Verify this agreement" (the hash-chained record of the deal).
import { verifyDeal } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { notFoundPage, verifyPage } from "@/lib/server/pages";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const res = await verifyDeal((await ctx.params).id, serverStore());
  if (res.status !== 200) return notFoundPage();
  return verifyPage(res.body as unknown as Parameters<typeof verifyPage>[0]);
}
