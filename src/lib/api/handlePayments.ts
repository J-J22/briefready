// Milestone payments and invoices. Logic behind these routes, kept here so tests can call it:
//
//   POST /api/deals/:id/pay      { n }                → { url } of a Razorpay page (client)
//   POST /api/payments/webhook   signed by Razorpay   → records the payment in the deal
//   POST /api/deals/:id/invoice  { n, details, preview? }, x-owner-key → the document (freelancer)
//
// Only the signed webhook marks a Razorpay payment as paid, never the client's browser coming back.

import { randomBytes } from "node:crypto";
import { err, load, ownerOk, save, statusOf, validId, withLock, type Res } from "@/lib/api/handleDeals";
import { appendEvent } from "@/lib/server/chain";
import { owed, istDay } from "@/lib/engine/payments";
import { buildInvoice, financialYear, invoiceKind, invoiceNumber, readDetails, type Invoice } from "@/lib/engine/invoice";
import { webhookSignatureOk, type Razorpay } from "@/lib/server/razorpay";
import type { Store } from "@/lib/server/store";

/** POST /api/deals/:id/pay. The same link is given again until it's paid. */
export async function startPayment(id: string, raw: unknown, store: Store, rzp: Razorpay | null, origin: string, now = new Date()): Promise<Res> {
  if (!rzp) return err(503, "Online payment isn't switched on yet. Please pay by UPI or bank transfer.");
  if (!validId(id)) return err(404, "This deal link has expired or doesn't exist.");
  const n = (raw as { n?: unknown } | null)?.n;
  return withLock(store, id, async () => {
    const s = await load(store, id);
    if (!s) return err(404, "This deal link has expired or doesn't exist.");
    const st = statusOf(s);
    if (!st.accepted) return err(409, "Please accept the deal before paying.");
    const item = owed(s.deal, st, now).find((o) => o.n === n);
    if (!item) return err(400, "There's no such payment on this deal.");
    if (item.paidAt) return err(409, "This is already paid.");
    if (item.n > 1 && !st.delivered) return err(409, "This payment is due after the work is delivered.");
    const had = s.links?.[item.n];
    if (had) return { status: 200, body: { ok: true, url: had.url } };
    const link = await rzp.create({
      amountPaise: item.amountPaise,
      description: `${item.title}: ${s.deal.p}`,
      reference: `${id}-${item.n}-${randomBytes(4).toString("hex")}`,
      back: `${origin}/p/${id}?back=1#accept`,
    });
    if (!link) return err(502, "Couldn't open the payment page. Try again, or pay by UPI.");
    s.links = { ...s.links, [item.n]: { ...link, paise: item.amountPaise } };
    await save(store, id, s);
    return { status: 200, body: { ok: true, url: link.url } };
  });
}

/**
 * POST /api/payments/webhook. Razorpay may send the same event twice, or late: recording is
 * safe to repeat. A non-2xx answer makes Razorpay try again, so only real failures get one.
 */
export async function paymentWebhook(body: string, signature: string | null, secret: string | undefined, store: Store, now = new Date()): Promise<Res> {
  if (!secret) return err(503, "Payments aren't switched on.");
  if (!webhookSignatureOk(body, signature, secret)) return err(401, "Bad signature.");
  const ignored: Res = { status: 200, body: { ok: true, ignored: true } };
  let e: { event?: unknown; payload?: { payment_link?: { entity?: Record<string, unknown> }; payment?: { entity?: Record<string, unknown> } } } | null;
  try {
    e = JSON.parse(body);
  } catch {
    return err(400, "Not JSON.");
  }
  const link = e?.payload?.payment_link?.entity;
  if (e?.event !== "payment_link.paid" || !link) return ignored;
  const ref = /^([a-z2-9]{8})-([12])-[a-f0-9]{8}$/.exec(String(link.reference_id ?? ""));
  if (!ref) return ignored; // another product on the same Razorpay account
  const [, id, n] = ref;
  const res = await withLock(store, id, async () => {
    const s = await load(store, id);
    const ours = s?.links?.[n];
    if (!s || !ours || ours.id !== link.id || link.status !== "paid" || link.currency !== "INR" || link.amount_paid !== ours.paise) return ignored;
    if (statusOf(s).paid?.some((p) => p.n === Number(n))) return { status: 200, body: { ok: true, already: true } };
    s.events = appendEvent(id, s.events, "payment", { n: Number(n), amountPaise: ours.paise, via: "razorpay", ref: String(e.payload?.payment?.entity?.id ?? link.id) }, now);
    await save(store, id, s);
    return { status: 200, body: { ok: true } };
  });
  return res.status === 409 ? err(503, "Busy, please retry.") : res;
}

/** POST /api/deals/:id/invoice. Preview changes nothing; issuing takes the next number and can't be edited. */
export async function makeInvoice(id: string, raw: unknown, ownerKey: unknown, store: Store, now = new Date()): Promise<Res & { invoice?: Invoice }> {
  if (!validId(id)) return err(404, "This deal has expired.");
  const b = (raw ?? {}) as { n?: unknown; details?: unknown; preview?: unknown };
  let invoice: Invoice | undefined;
  const res = await withLock(store, id, async () => {
    const s = await load(store, id);
    if (!s) return err(404, "This deal has expired.");
    if (!ownerOk(s, ownerKey)) return err(403, "Only the person who made this deal can do this.");
    if (!s.acct) return err(409, "Sign in and open your dashboard first: invoice numbers run in one series per account.");
    const st = statusOf(s);
    if (!st.accepted) return err(409, "The client hasn't accepted yet.");
    const list = owed(s.deal, st, now), item = list.find((o) => o.n === b.n);
    if (!item) return err(400, "There's no such payment on this deal.");
    const had = s.invoices?.[item.n];
    if (had) {
      invoice = had;
      return { status: 200, body: { ok: true, already: true, number: had.number } };
    }
    const kind = invoiceKind(s.deal, item.n);
    if (kind === "receipt" && !item.paidAt) return err(409, "A receipt voucher is for money received. Make it once the advance arrives.");
    const d = readDetails(s.deal, b.details);
    if (!d.ok) return err(400, d.error);
    const date = istDay(now), day = (t: string | null) => (t ? istDay(t) : null);
    const build = (number: string) => buildInvoice(s.deal, item.n, d.details, { number, date, paidOn: day(item.paidAt), advancePaidOn: day(list[0].paidAt), payBy: item.due })!;
    if (b.preview) {
      invoice = build("PREVIEW");
      return { status: 200, body: { ok: true } };
    }
    const series = kind === "receipt" ? "rv" : "inv";
    const seq = await store.incr(`${series}:${s.acct}:${financialYear(date)}`, 800 * 24 * 3600);
    invoice = build(invoiceNumber(kind, date, seq));
    s.invoices = { ...s.invoices, [item.n]: invoice };
    s.events = appendEvent(id, s.events, "invoice", { n: item.n, number: invoice.number }, now);
    await save(store, id, s);
    return { status: 201, body: { ok: true, number: invoice.number } };
  });
  return { ...res, invoice };
}

/** The issued document (anyone with the link, like the proposal). */
export async function getInvoice(id: string, n: string, store: Store): Promise<{ invoice: Invoice; paidOn: string | null } | null> {
  const s = await load(store, id);
  const invoice = s?.invoices?.[n];
  if (!s || !invoice) return null;
  const at = statusOf(s).paid?.find((p) => p.n === invoice.n)?.at;
  return { invoice, paidOn: at ? istDay(at) : null };
}

/** What the freelancer's invoice form needs (names and whether GST applies; no owner key needed: same as the proposal). */
export async function invoiceForm(id: string, n: number, store: Store) {
  const s = await load(store, id);
  const item = s && owed(s.deal, statusOf(s)).find((o) => o.n === n);
  return s && item ? { deal: s.deal, item, kind: invoiceKind(s.deal, n), issued: Boolean(s.invoices?.[n]) } : null;
}
