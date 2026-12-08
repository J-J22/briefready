import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import { buildDeal, type Deal } from "@/lib/engine/deal";
import { buildMockup, buildProposalHtml, mockupHtml } from "@/lib/engine/proposal";

const review = buildReview({
  request: "five page website for the bakery, home, menu, about, gallery and contact. budget 30k",
  aiItems: [
    { slot: null, claim: "A website for a bakery", quote: "website for the bakery" },
    { slot: "pages", claim: "Five pages: home, menu, about, gallery and contact", quote: "five page website for the bakery, home, menu, about, gallery and contact" },
  ],
});
const rev = review.items.find((i) => i.slot === "revisions")!;
const locked = lockScope(applyAnswer(review, rev.id, "2 rounds of changes"));
const deal = buildDeal(locked, { lines: [{ label: "Website", amount: 30000 }], advancePct: 50, from: "Asha", to: "Priya" }, { now: new Date(2026, 11, 8) });

describe("mockup (G): only what was agreed", () => {
  it("website pages come from the scope, title from the project", () => {
    const m = buildMockup(deal);
    expect(m.kind).toBe("browser");
    expect(m.title).toBe("Bakery");
    expect(m.pages).toEqual(["Home", "Menu", "About", "Gallery", "Contact"]);
  });
  it("app → phone, logo → brand board, video → no mockup", () => {
    expect(buildMockup({ ...deal, t: "app" }).kind).toBe("phone");
    expect(buildMockup({ ...deal, t: "branding" }).kind).toBe("brand");
    expect(buildMockup({ ...deal, t: "video" }).kind).toBe("none");
    expect(buildProposalHtml({ ...deal, t: "video" })).not.toContain("How it could look");
  });
  it("is labelled as a sample look, and respects reduced motion", () => {
    const h = mockupHtml(buildMockup(deal));
    expect(h).toContain("Sample look to show the idea");
    expect(h).toContain("prefers-reduced-motion");
  });
});

describe("presentation (G): one safe file", () => {
  const url = "https://briefready-indol.vercel.app/d#abc";
  const html = buildProposalHtml(deal, { dealUrl: url });
  it("has the slides: proposal, own words, mockup, price, key terms, accept", () => {
    for (const s of ["Proposal for Priya", "In your own words", "How it could look", "₹30,000", "The short version", "Open the deal page and accept"]) expect(html).toContain(s);
    expect(html).toContain(`href="${url}"`);
  });
  it("loads nothing from the network", () => {
    expect(html).not.toMatch(/<(?:script|link|img)[^>]+(?:src|href)=["']https?:/i);
    expect(html).toContain("default-src 'none'");
  });
  it("client text is escaped: no injected tags", () => {
    const evil: Deal = { ...deal, p: '<img src=x onerror=alert(1)>', d: [{ c: "</style><script>alert(2)</script>", q: '"><b>x' }], to: "<i>Priya</i>" };
    const h = buildProposalHtml(evil);
    expect(h).not.toContain("<img src=x");
    expect(h).not.toContain("<script>alert(2)");
    expect(h).not.toContain("<i>Priya</i>");
    expect(h).toContain("&lt;img src=x");
  });
  it("only http(s) deal links; anything else shows no link", () => {
    const h = buildProposalHtml(deal, { dealUrl: "javascript:alert(1)" });
    expect(h).not.toContain("javascript:");
    expect(h).toContain("Reply to Asha to go ahead");
  });
  it("brand colour must be a plain hex value", () => {
    expect(buildProposalHtml(deal, { brand: "red;}</style><script>" })).not.toContain("</style><script>");
    expect(buildProposalHtml(deal, { brand: "#ff3366" })).toContain("#ff3366");
  });
});
