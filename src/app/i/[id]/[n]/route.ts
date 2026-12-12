// GET /i/:id/:n: an issued invoice or receipt voucher, ready to print or save as PDF.
import { getInvoice } from "@/lib/api/handlePayments";
import { invoicePage } from "@/lib/server/invoicePages";
import { notFoundPage } from "@/lib/server/pages";
import { serverStore } from "@/lib/server/store";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string; n: string }> }): Promise<Response> {
  const { id, n } = await ctx.params;
  const r = /^[12]$/.test(n) ? await getInvoice(id, n, serverStore()) : null;
  return r ? invoicePage(r.invoice, r.paidOn) : notFoundPage();
}
