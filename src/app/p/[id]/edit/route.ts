// GET /p/:id/edit#key=…: the freelancer's customiser (themes, live preview, share link, live status).
import { loadProposal } from "@/lib/api/handleDeals";
import { serverStore } from "@/lib/server/store";
import { customiserPage, notFoundPage } from "@/lib/server/pages";

export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }): Promise<Response> {
  const { id } = await ctx.params;
  if (!/^[a-z2-9]{8}$/.test(id)) return notFoundPage();
  const data = await loadProposal(id, serverStore());
  if (!data) return notFoundPage();
  return customiserPage(id, data, new URL(req.url).origin);
}
