// GET /api/me/deals/:id: one deal in full. ?briefing=1 adds how it started. Logic in lib/api/handleDealPage.ts.
import { getDealPage } from "@/lib/api/handleDealPage";
import { originOf, requestAccount, respond } from "@/lib/server/session";
import { serverStore } from "@/lib/server/store";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }): Promise<Response> {
  const store = serverStore(), { id } = await params;
  return respond(req, await getDealPage(store, await requestAccount(req, store), id, originOf(req), new URL(req.url).searchParams.get("briefing") === "1"));
}
