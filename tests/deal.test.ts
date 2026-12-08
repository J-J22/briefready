import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import {
  MAX_DEAL_LINK, buildAcceptance, buildDeal, buildDealMessage, checkAcceptance, dealFingerprint, dealTotals,
  decodeDealLink, encodeDealLink, formatDate, formatINR,
} from "@/lib/engine/deal";

const review = buildReview({
  request: "Need a 5 page website for my bakery with a contact form, budget 30k, launch by 20 January",
  aiItems: [
    { slot: null, claim: "A website for a bakery", quote: "website for my bakery" },
    { slot: "pages", claim: "5 pages with a contact form", quote: "5 page website for my bakery with a contact form" },
  ],
});
const rev = review.items.find((i) => i.slot === "revisions")!;
const locked = lockScope(applyAnswer(review, rev.id, "2 rounds of changes"));
const now = new Date("2026-12-08T10:00:00Z");
const terms = { lines: [{ label: "Website (5 pages)", amount: 28000 }, { label: "Contact form", amount: 2000 }], advancePct: 50, from: "Asha", to: "Rohit" };
const deal = buildDeal(locked, terms, { now });
const base = "https://briefready-indol.vercel.app/d";

describe("deal page (E): build", () => {
  it("scope lines keep the client's words as proof; user answers have no fake quote", () => {
    expect(deal.p).toBe("A website for a bakery");
    expect(deal.d).toContainEqual({ c: "5 pages with a contact form", q: "5 page website for my bakery with a contact form" });
    expect(deal.rev).toBe("2 rounds of changes");
    expect(deal.dl).toMatch(/20 January/);
  });
  it("totals: no GST without a GSTIN; 18% with one; advance on the total", () => {
    expect(dealTotals(deal)).toEqual({ subtotal: 30000, gst: 0, total: 30000, advance: 15000 });
    const g = buildDeal(locked, { ...terms, gstin: "27abcde1234f1z5" }, { now });
    expect(g.gst).toEqual({ id: "27ABCDE1234F1Z5", pct: 18 });
    expect(dealTotals(g)).toEqual({ subtotal: 30000, gst: 5400, total: 35400, advance: 17700 });
  });
  it("valid for 7 days by default; empty or negative price lines are dropped", () => {
    expect(deal.at).toBe("2026-12-08");
    expect(deal.until).toBe("2026-12-15");
    const d = buildDeal(locked, { ...terms, lines: [{ label: "", amount: 5 }, { label: "x", amount: -1 }, { label: "Logo", amount: 4000 }] }, { now });
    expect(d.lines).toEqual([{ label: "Logo", amount: 4000 }]);
  });
  it("Indian number format and dates", () => {
    expect(formatINR(1234567)).toBe("₹12,34,567");
    expect(formatDate("2026-12-15")).toBe("15 Dec 2026");
  });
});

describe("deal page (E): link", () => {
  const url = encodeDealLink(deal, base);
  it("round-trips, fits, and rejects junk", () => {
    expect(url.length).toBeLessThanOrEqual(MAX_DEAL_LINK);
    expect(decodeDealLink(url)).toEqual(deal);
    expect(decodeDealLink("#abc")).toBeNull();
    const bad = { ...deal, lines: [{ label: "x", amount: "free" }] };
    expect(decodeDealLink(`#${btoa(JSON.stringify(bad))}`)).toBeNull();
  });
  it("a huge deal still fits: quotes shortened or dropped, fingerprint unchanged", () => {
    const big = { ...deal, d: Array.from({ length: 12 }, (_, i) => ({ c: `Feature ${i} ${"y".repeat(78)}`, q: "z".repeat(80) })), a: Array.from({ length: 12 }, (_, i) => ({ c: `Term ${i} ${"t".repeat(40)}`, q: "w".repeat(80) })) };
    const u = encodeDealLink(big, base);
    expect(u.length).toBeLessThanOrEqual(MAX_DEAL_LINK);
    expect(dealFingerprint(decodeDealLink(u)!)).toBe(dealFingerprint(big));
  });
  it("message to send has the total, the date and the link", () => {
    const m = buildDealMessage(deal, url);
    expect(m).toContain("₹30,000");
    expect(m).toContain("15 Dec 2026");
    expect(m).toContain(url);
  });
});

describe("deal page (E): acceptance", () => {
  it("the client's reply is accepted for the same deal", () => {
    const seen = decodeDealLink(encodeDealLink(deal, base))!;
    const reply = buildAcceptance(seen, "Rohit Sharma", now);
    expect(reply).toContain("₹30,000");
    expect(checkAcceptance(deal, `[08/12, 15:02] Rohit: ${reply}`)).toEqual({ ok: true, name: "Rohit Sharma", at: now.toISOString() });
  });
  it("an edited link (price changed) is flagged, not accepted", () => {
    const edited = { ...deal, lines: [{ label: "Website (5 pages)", amount: 2800 }] };
    const res = checkAcceptance(deal, buildAcceptance(edited, "Rohit", now));
    expect(res).toEqual({ ok: false, reason: "different-deal", name: "Rohit" });
  });
  it("no code → no-code", () => {
    expect(checkAcceptance(deal, "ok done")).toEqual({ ok: false, reason: "no-code" });
  });
});

describe("Q30 fixes", () => {
  it("formatDate reads a full timestamp too (no 'NaN Dec')", () => {
    expect(formatDate("2026-12-08T10:00:00.000Z")).toMatch(/^\d{1,2} Dec 2026$/);
  });
  it("dates use the local calendar day", () => {
    const local = new Date(2026, 11, 9, 1, 30); // 9 Dec 01:30 local
    expect(buildDeal(locked, terms, { now: local }).at).toBe("2026-12-09");
  });
  it("a very long deal still opens", () => {
    const big = { ...deal, d: Array.from({ length: 12 }, (_, i) => ({ c: `Deliverable ${i} ${"y".repeat(76)}` })), a: Array.from({ length: 12 }, (_, i) => ({ c: `Term ${i} ${"t".repeat(82)}` })), lines: Array.from({ length: 8 }, (_, i) => ({ label: `Line ${i} ${"l".repeat(50)}`, amount: 1000 })) };
    expect(decodeDealLink(encodeDealLink(big, base))).not.toBeNull();
  });
});
