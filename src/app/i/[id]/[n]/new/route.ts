// GET /i/:id/:n/new#key=…: the freelancer fills in addresses, previews, then issues the document.
import { invoiceForm } from "@/lib/api/handlePayments";
import { newInvoicePage } from "@/lib/server/invoicePages";
import { notFoundPage } from "@/lib/server/pages";
import { serverStore } from "@/lib/server/store";

export async function GET(req: Request, ctx: { params: Promise<{ id: string; n: string }> }): Promise<Response> {
  const { id, n } = await ctx.params;
  const f = /^[12]$/.test(n) ? await invoiceForm(id, Number(n), serverStore()) : null;
  if (!f) return notFoundPage();
  return f.issued ? Response.redirect(new URL(`/i/${id}/${n}`, req.url), 302) : newInvoicePage(id, f);
}
