// POST /api/deals/:id/invoice { n, details, preview? }, x-owner-key: preview or issue a document.
import { makeInvoice } from "@/lib/api/handlePayments";
import { invoiceHtml } from "@/lib/server/invoicePages";
import { serverStore } from "@/lib/server/store";
import { json, readJson, type Ctx } from "../../http";

export async function POST(req: Request, ctx: Ctx): Promise<Response> {
  const r = await makeInvoice((await ctx.params).id, await readJson(req), req.headers.get("x-owner-key"), serverStore());
  return json({ status: r.status, body: { ...r.body, ...(r.invoice ? { html: invoiceHtml(r.invoice, r.invoice.paidOn) } : {}) } });
}
