// GET /p/:id: the shared proposal the client opens (Accept and Pay on the page). ?t=… = customiser preview.
import { loadProposal } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { serverRazorpay } from "@/lib/server/razorpay";
import { notFoundPage, previewTheme, proposalPage } from "@/lib/server/pages";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  if (!/^[a-z2-9]{8}$/.test(id)) return notFoundPage();
  const data = await loadProposal(id, serverStore());
  if (!data) return notFoundPage();
  const url = new URL(req.url);
  const t = url.searchParams.get("t");
  return proposalPage(id, data, url.origin, t === null ? undefined : previewTheme(t) ?? data.theme, serverRazorpay() !== null, req.headers.get("accept-language") ?? "");
}
