import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import { buildDeal, type Deal } from "@/lib/engine/deal";
import { addMonths, istDay, lateInterest, owed } from "@/lib/engine/payments";
import { buildInvoice, financialYear, readDetails, validGstin, type BillDetails } from "@/lib/engine/invoice";
import { buildProposalHtml } from "@/lib/engine/proposal";
import { nextNudge } from "@/lib/engine/reminders";
import { addEvent, createDeal, getDeal, markDelivered, markReceived, verifyDeal, type DealStatus } from "@/lib/api/handleDeals";
import { getInvoice, makeInvoice, paymentWebhook, startPayment } from "@/lib/api/handlePayments";
import { createRazorpay, type Razorpay } from "@/lib/server/razorpay";
import { invoiceHtml } from "@/lib/server/invoicePages";
import { createMemoryStore } from "@/lib/server/store";

const review = buildReview({ request: "Need a 5 page website for my bakery, budget 30k", aiItems: [{ slot: null, claim: "A website for a bakery", quote: "website for my bakery" }] });
const locked = lockScope(applyAnswer(review, review.items.find((i) => i.slot === "revisions")!.id, "2 rounds of changes"));
const deal = buildDeal(locked, { lines: [{ label: "Website", amount: 30000 }], advancePct: 50, from: "Asha", to: "Priya", upi: "asha@okhdfc" }, { now: new Date("2026-12-08T06:00:00Z") });
const udyam: Deal = { ...deal, c: { pd: 15, ud: { n: "UDYAM-MH-00-0000000", c: "micro" } } };
const gstin = (first14: string) => first14 + [..."0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"].find((c) => validGstin(first14 + c))!;
const MH = gstin("27AAAAA0000A1Z"), KA = gstin("29AAAAA0000A1Z");
const gstDeal: Deal = { ...deal, gst: { id: MH, pct: 18 } };
const SECRET = "whsec", ORIGIN = "https://briefready.test";
const at = (d: string) => new Date(`${d}T06:00:00Z`);

async function setup(d: Deal = deal, acct: string | undefined = "acct1", store = createMemoryStore()) {
  const r = await createDeal({ deal: d }, store, at("2026-12-08"), acct);
  const id = r.body.id as string, key = r.body.ownerKey as string;
  const made: { amountPaise: number; reference: string }[] = [];
  const rzp: Razorpay = { async create(p) { made.push(p); return { id: `plink_${made.length}`, url: `https://rzp.io/i/${made.length}` }; } };
  const accept = () => addEvent(id, { type: "accepted", name: "Priya S" }, store, at("2026-12-09"));
  const status = async () => (await getDeal(id, store)).body.status as DealStatus;
  return { store, id, key, rzp, made, accept, status };
}
function paidEvent(reference: string, o: Record<string, unknown> = {}) {
  const body = JSON.stringify({ event: "payment_link.paid", payload: { payment_link: { entity: { id: "plink_1", reference_id: reference, status: "paid", currency: "INR", amount_paid: 1500000, notes: null, ...o } }, payment: { entity: { id: "pay_1", status: "captured" } } } });
  return { body, sig: createHmac("sha256", SECRET).update(body).digest("hex") };
}

describe("due dates and late interest", () => {
  it("the balance is due 15 days after delivery; nothing is due before that", () => {
    expect(owed(deal, {}, at("2026-12-30")).map((o) => [o.amountPaise, o.due])).toEqual([[1500000, null], [1500000, null]]);
    expect(owed(deal, { delivered: "2026-12-10T06:00:00Z" }, at("2026-12-25"))[1]).toMatchObject({ due: "2026-12-25", overdueDays: 0, interestPaise: null });
  });
  it("interest: 3 x bank rate, compounded monthly, only with Udyam registration", () => {
    expect(lateInterest(1_000_000, "2026-12-04", "2026-12-04")).toBe(0);
    expect(lateInterest(1_000_000, "2026-12-04", "2027-01-04")).toBe(15625); // 18.75% / 12
    expect(lateInterest(1_000_000, "2026-12-04", "2027-01-14")).toBe(20842); // + 10 days on the new balance
    const late = { delivered: "2026-12-10T06:00:00Z" };
    expect(owed(udyam, late, at("2027-01-25"))[1].interestPaise).toBeGreaterThan(0);
    expect(owed(deal, late, at("2027-01-25"))[1]).toMatchObject({ overdueDays: 31, interestPaise: null });
  });
  it("with Udyam registration the due date is capped at 45 days; month ends and India's date are right", () => {
    expect(owed({ ...udyam, c: { ...udyam.c, pd: 90 } }, { delivered: "2026-12-10T06:00:00Z" })[1].due).toBe("2027-01-24");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(istDay("2026-12-10T20:00:00Z")).toBe("2026-12-11");
  });
  it("reminders: due soon, then overdue every week, with the interest", () => {
    const st = (d: string | null, n = [1]): DealStatus => ({ opened: "x", opens: 1, accepted: { name: "P", at: "2026-12-09T06:00:00Z" }, paidByClient: null, received: n.length ? "2026-12-09T07:00:00Z" : null, delivered: d, paid: n.map((x) => ({ n: x, at: "2026-12-09T07:00:00Z", via: "manual" as const })) });
    const nudge = (d: Deal, s: DealStatus, day: string) => nextNudge(d, s, "2026-12-08T06:00:00Z", "L", at(day));
    const del = "2026-12-10T06:00:00Z";
    expect(nudge(deal, st(del), "2026-12-15")).toBeNull();
    expect(nudge(deal, st(del), "2026-12-24")?.stage).toBe("due_soon");
    expect(nudge(deal, st(del), "2026-12-26")).toMatchObject({ stage: "overdue", week: 0 });
    expect(nudge(deal, st(del), "2026-12-26")?.message).not.toContain("interest");
    expect(nudge(udyam, st(del), "2027-01-05")).toMatchObject({ stage: "overdue", week: 1 });
    expect(nudge(udyam, st(del), "2027-01-05")?.message).toContain("MSMED Act adds interest");
    expect(nudge(deal, st(del, [1, 2]), "2027-01-05")).toBeNull();
    expect(nudge({ ...deal, adv: null }, st(null, []), "2026-12-20")).toBeNull(); // no advance: nothing due yet
  });
});

describe("Razorpay milestone payments", () => {
  it("advance → delivery → balance, marked paid only by the signed webhook", async () => {
    const { store, id, key, rzp, made, accept, status } = await setup();
    expect((await startPayment(id, { n: 1 }, store, rzp, ORIGIN)).status).toBe(409); // not accepted yet
    await accept();
    expect((await startPayment(id, { n: 1 }, store, rzp, ORIGIN)).body.url).toBe("https://rzp.io/i/1");
    expect((await startPayment(id, { n: 1 }, store, rzp, ORIGIN)).body.url).toBe("https://rzp.io/i/1"); // same link again
    expect(made).toHaveLength(1);
    expect(made[0].amountPaise).toBe(1500000);
    expect((await status()).received).toBeNull();
    const ok = paidEvent(made[0].reference);
    expect((await paymentWebhook(ok.body, ok.sig, SECRET, store)).status).toBe(200);
    expect((await paymentWebhook(ok.body, ok.sig, SECRET, store)).body.already).toBe(true); // sent twice
    expect((await status()).paid).toMatchObject([{ n: 1, via: "razorpay" }]);
    expect((await status()).received).not.toBeNull();
    expect((await startPayment(id, { n: 1 }, store, rzp, ORIGIN)).status).toBe(409); // already paid
    expect((await startPayment(id, { n: 2 }, store, rzp, ORIGIN)).status).toBe(409); // not delivered
    expect((await markDelivered(id, "wrong-key-wrong-key", store)).status).toBe(403);
    await markDelivered(id, key, store);
    await startPayment(id, { n: 2 }, store, rzp, ORIGIN);
    const two = paidEvent(made[1].reference, { id: "plink_2" });
    await paymentWebhook(two.body, two.sig, SECRET, store);
    expect((await status()).paid?.map((p) => p.n)).toEqual([1, 2]);
    const v = await verifyDeal(id, store);
    expect(v.body.intact).toBe(true);
    expect((v.body.events as { type: string }[]).map((e) => e.type)).toEqual(["sent", "accepted", "payment", "delivered", "payment"]);
  });
  it("forged, changed, wrong-amount and unrelated messages record nothing", async () => {
    const { store, id, rzp, made, accept, status } = await setup();
    await accept();
    await startPayment(id, { n: 1 }, store, rzp, ORIGIN);
    const ref = made[0].reference, ok = paidEvent(ref);
    expect((await paymentWebhook(ok.body, null, SECRET, store)).status).toBe(401);
    expect((await paymentWebhook(ok.body, "0".repeat(64), SECRET, store)).status).toBe(401);
    expect((await paymentWebhook(ok.body + " ", ok.sig, SECRET, store)).status).toBe(401);
    expect((await paymentWebhook(ok.body, ok.sig, undefined, store)).status).toBe(503);
    for (const o of [{ amount_paid: 100 }, { id: "plink_x" }, { status: "created" }, { currency: "USD" }, { reference_id: "other" }]) {
      const e = paidEvent(ref, o);
      expect((await paymentWebhook(e.body, e.sig, SECRET, store)).body.ignored).toBe(true);
    }
    expect((await status()).paid).toEqual([]);
  });
  it("a busy deal asks Razorpay to send it again", async () => {
    const { store, id, rzp, made, accept } = await setup();
    await accept();
    await startPayment(id, { n: 1 }, store, rzp, ORIGIN);
    await store.setNew(`lock:${id}`, "1", 60);
    const e = paidEvent(made[0].reference);
    expect((await paymentWebhook(e.body, e.sig, SECRET, store)).status).toBe(503);
  });
  it("money that came by UPI is marked by the freelancer, for either payment", async () => {
    const { store, id, key, accept, status } = await setup();
    await accept();
    await markReceived(id, { key }, store);
    await markReceived(id, { key, n: 2 }, store);
    expect((await status()).paid).toMatchObject([{ n: 1, via: "manual" }, { n: 2, via: "manual" }]);
    expect((await markReceived(id, { key, n: 3 }, store)).status).toBe(400);
  });
  it("sends paise and the key in the header; a refusal or an odd answer gives no link", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const api = (res: Response) => createRazorpay("rzp_test_a", "s", (async (url: string, init: RequestInit) => { sent = { url, init }; return res; }) as unknown as typeof fetch);
    const p = { amountPaise: 1500000, description: "Advance", reference: "r", back: `${ORIGIN}/p/x` };
    expect(await api(Response.json({ id: "plink_1", short_url: "https://rzp.io/i/1" })).create(p)).toEqual({ id: "plink_1", url: "https://rzp.io/i/1" });
    expect(sent!.url).toBe("https://api.razorpay.com/v1/payment_links/");
    expect(JSON.parse(sent!.init.body as string)).toMatchObject({ amount: 1500000, currency: "INR", callback_method: "get" });
    expect(await api(Response.json({ id: "x", short_url: "javascript:alert(1)" })).create(p)).toBeNull();
  });
  it("the client's page: pay online for the advance, then the balance once delivered, then thanks", () => {
    const acc = { accepted: { name: "Priya", at: "2026-12-09T06:00:00Z" }, paidByClient: null, received: null };
    const page = (status: object, razorpay = true) => buildProposalHtml(deal, { hosted: { id: "abcdefgh", status: { ...acc, ...status }, razorpay } });
    expect(page({})).toContain('data-pay="1"');
    expect(page({}, false)).not.toContain('data-pay="1"');
    const one = { n: 1, at: "2026-12-09T07:00:00Z", via: "razorpay" as const };
    const del = page({ received: one.at, paid: [one], delivered: "2026-12-10T06:00:00Z" });
    expect(del).toContain('data-pay="2"');
    expect(del).toContain("₹15,000 is left to pay");
    expect(del).toContain("am=15000.00");
    expect(page({ received: one.at, delivered: "2026-12-10T06:00:00Z", paid: [one, { ...one, n: 2 }] })).toContain("Everything is paid");
  });
});

describe("invoices", () => {
  const details: BillDetails = { fromAddress: "12 MG Road, Pune", to: "Priya", toAddress: "4 Park St", toState: "27", toGstin: "", sac: "998314" };
  const o = { number: "INV/26-27/0001", date: "2026-12-20", paidOn: null, advancePaidOn: "2026-12-09" };
  it("GSTIN check digit, financial year", () => {
    expect(validGstin(MH)).toBe(true);
    expect(validGstin(MH.slice(0, 14) + (MH[14] === "0" ? "1" : "0"))).toBe(false);
    expect([financialYear("2027-03-31"), financialYear("2027-04-01")]).toEqual(["26-27", "27-28"]);
  });
  it("same state: CGST + SGST, whole job less the advance; another state: IGST", () => {
    const v = buildInvoice(gstDeal, 2, details, o)!;
    expect(v).toMatchObject({ kind: "tax", taxable: 3000000, total: 3540000, advance: 1770000, due: 1770000 });
    expect(v.taxes.map((t) => [t.label, t.paise])).toEqual([["CGST", 270000], ["SGST", 270000]]);
    expect(buildInvoice(gstDeal, 2, { ...details, toState: "29" }, o)!.taxes).toEqual([{ label: "IGST", pct: 18, paise: 540000 }]);
    expect(buildInvoice(gstDeal, 2, details, { ...o, advancePaidOn: null })!.due).toBe(3540000);
  });
  it("advance with GST: a receipt voucher, tax worked out from inside the amount", () => {
    const v = buildInvoice(gstDeal, 1, details, o)!;
    expect(v).toMatchObject({ kind: "receipt", total: 1770000, taxable: 1500000 });
  });
  it("no GSTIN: a plain invoice for that payment, no tax", () => {
    const v = buildInvoice(deal, 1, details, o)!;
    expect(v).toMatchObject({ kind: "invoice", total: 1500000, taxes: [] });
    expect(invoiceHtml(v, null)).toContain("isn't registered under GST");
  });
  it("asks for what the rules require", () => {
    expect(readDetails(deal, {}).ok).toBe(true);
    expect(readDetails(gstDeal, details).ok).toBe(true);
    for (const bad of [{ fromAddress: "" }, { toState: "99" }, { toGstin: "ABC" }, { toGstin: KA }, { sac: "12" }]) expect(readDetails(gstDeal, { ...details, ...bad }).ok).toBe(false);
    expect(readDetails({ ...gstDeal, gst: { id: "27BAD", pct: 18 } }, details).ok).toBe(false);
  });
  it("one unbroken series per account; preview takes no number; an issued one never changes", async () => {
    const a = await setup(), b = await setup(deal, "acct1", a.store);
    await a.accept(); await b.accept();
    const now = at("2026-12-20");
    expect((await makeInvoice(a.id, { n: 1, details, preview: true }, a.key, a.store, now)).invoice?.number).toBe("PREVIEW");
    expect((await makeInvoice(a.id, { n: 1, details }, "wrong-key-wrong-key", a.store, now)).status).toBe(403);
    expect((await makeInvoice(a.id, { n: 1, details }, a.key, a.store, now)).body.number).toBe("INV/26-27/0001");
    expect((await makeInvoice(b.id, { n: 1, details }, b.key, a.store, now)).body.number).toBe("INV/26-27/0002");
    const again = await makeInvoice(a.id, { n: 1, details: { ...details, to: "Someone else" } }, a.key, a.store, now);
    expect(again.invoice).toMatchObject({ number: "INV/26-27/0001", to: { name: "Priya" } });
    expect((await getInvoice(a.id, "1", a.store))?.paidOn).toBeNull();
    await markReceived(a.id, { key: a.key }, a.store, now);
    expect((await getInvoice(a.id, "1", a.store))?.paidOn).toBe("2026-12-20");
    expect((await verifyDeal(a.id, a.store)).body.intact).toBe(true);
  });
  it("no receipt voucher before the advance arrives; no invoice outside an account", async () => {
    const g = await setup(gstDeal);
    await g.accept();
    expect((await makeInvoice(g.id, { n: 1, details }, g.key, g.store)).status).toBe(409);
    const store = createMemoryStore(), r = await createDeal({ deal }, store);
    await addEvent(r.body.id as string, { type: "accepted", name: "Priya S" }, store);
    expect((await makeInvoice(r.body.id as string, { n: 1, details }, r.body.ownerKey, store)).status).toBe(409);
  });
  it("typed text stays text", () => {
    const v = buildInvoice(deal, 1, { ...details, to: "<script>x</script>" }, o)!;
    expect(invoiceHtml(v, null)).not.toContain("<script>x");
  });
});
