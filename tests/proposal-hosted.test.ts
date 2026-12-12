import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import { buildDeal } from "@/lib/engine/deal";
import { buildProposalHtml } from "@/lib/engine/proposal";
import { PRESETS, THEME_OPTIONS, resolveTheme, validateTheme } from "@/lib/engine/theme";
import { createDeal, loadProposal, setTheme } from "@/lib/api/handleDeals";
import { createMemoryStore } from "@/lib/server/store";
import { customiserPage, previewTheme, proposalPage, verifyPage } from "@/lib/server/pages";

const review = buildReview({ request: "five page website for the bakery, budget 30k", aiItems: [{ slot: null, claim: "A website for a bakery", quote: "website for the bakery" }] });
const rev = review.items.find((i) => i.slot === "revisions")!;
const locked = lockScope(applyAnswer(review, rev.id, "2 rounds of changes"));
const deal = buildDeal(locked, { lines: [{ label: "Website", amount: 30000 }], advancePct: 50, from: "Asha", to: "Priya", upi: "asha@okhdfc" }, { now: new Date(2026, 11, 9) });
const none = { accepted: null, paidByClient: null, received: null, opened: null, opens: 0 };

describe("themes", () => {
  it("8 presets, every accent readable on its background, valid choices only", () => {
    expect(THEME_OPTIONS.presets).toHaveLength(8);
    for (const id of Object.keys(PRESETS) as (keyof typeof PRESETS)[]) expect(resolveTheme({ preset: id }).accent).toMatch(/^#/);
    expect(validateTheme({ preset: "hack", accent: "red;}</style>", font: "comic", motion: "yes" })).toEqual({ preset: "clean" });
    expect(resolveTheme({ preset: "midnight", accent: "#0e1726" }).accent).not.toBe("#0e1726"); // invisible on its own background
    expect(resolveTheme({ preset: "clean", mode: "dark" }).dark).toBe(true);
    expect(resolveTheme({ preset: "clean", motion: false }).motion).toBe(false);
  });
});

describe("hosted proposal (/p/<id>)", () => {
  it("has the full agreement and an Accept form, talking only to this site", () => {
    const h = buildProposalHtml(deal, { theme: { preset: "warm" }, hosted: { id: "abcdefgh", status: none } });
    expect(h).toContain("All ");
    expect(h).toContain('id="acc"');
    expect(h).toContain("connect-src 'self'");
    expect(h).toContain('"/api/deals/"+ID+"/events"');
  });
  it("a long terms section on a phone can't stay blank", () => {
    // It fades in on first sight; "35% of it visible" never happens when it's taller than the screen.
    const page = buildProposalHtml(deal, { hosted: { id: "abcdefgh", status: none } });
    expect(page).toContain("IntersectionObserver");
    expect(page).not.toMatch(/threshold:/);
  });
  it("after accepting: the UPI button for the advance; after paying: thanks", () => {
    const acc = buildProposalHtml(deal, { hosted: { id: "abcdefgh", status: { ...none, accepted: { name: "Priya", at: "2026-12-09T06:00:00Z" } } } });
    expect(acc).toContain("Pay ₹15,000 by UPI");
    expect(acc).toContain("upi://pay?");
    expect(acc).not.toContain('id="acc"');
    const paid = buildProposalHtml(deal, { hosted: { id: "abcdefgh", status: { accepted: { name: "Priya", at: "2026-12-09T06:00:00Z" }, paidByClient: "2026-12-09T06:05:00Z", received: null } } });
    expect(paid).toContain("will confirm your payment");
  });
  it("the customiser preview records nothing; a bad id never reaches the script", () => {
    const pv = buildProposalHtml(deal, { hosted: { id: "abcdefgh", status: none, preview: true } });
    expect(pv).not.toContain("connect-src 'self'");
    expect(pv).not.toContain("/events");
    expect(buildProposalHtml(deal, { hosted: { id: '");alert(1);//', status: none } })).not.toContain("alert(1)");
  });
  it("client text stays text in every page", () => {
    const evil = { ...deal, p: "<script>alert(1)</script>", from: '"><img src=x onerror=alert(2)>' };
    for (const r of [
      proposalPage("abcdefgh", { deal: evil, theme: { preset: "clean" }, status: none }, "https://x.app"),
      customiserPage("abcdefgh", { deal: evil, theme: { preset: "clean" } }, "https://x.app"),
    ]) expect(r.headers.get("Content-Security-Policy")).toContain("default-src 'none'");
    const body = buildProposalHtml(evil, { hosted: { id: "abcdefgh", status: none } });
    expect(body).not.toContain("<script>alert(1)");
    expect(body).not.toContain("<img src=x");
  });
  it("preview themes from the address are validated", () => {
    const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
    expect(previewTheme(enc({ preset: "bold", accent: "#ff0000" }))).toEqual({ preset: "bold", accent: "#ff0000" });
    expect(previewTheme(enc({ preset: "bold", accent: "x}</style>" }))).toEqual({ preset: "bold" });
    expect(previewTheme("!!!")).toBeUndefined();
  });
  it("verify page says intact or changed", async () => {
    const r = verifyPage({ intact: false, project: "<b>x</b>", parties: { from: "A", to: null }, fingerprint: "f", events: [] });
    const t = await r.text();
    expect(t).toContain("Changed after it was written");
    expect(t).not.toContain("<b>x</b>");
  });
});

describe("theme saved with the deal; only the owner can change it", () => {
  it("create with a theme, change it with the key, refuse without", async () => {
    const store = createMemoryStore();
    const c = await createDeal({ deal, theme: { preset: "forest", accent: "#123456" } }, store);
    const id = c.body.id as string, key = c.body.ownerKey as string;
    expect((await loadProposal(id, store))!.theme).toEqual({ preset: "forest", accent: "#123456" });
    expect((await setTheme(id, { theme: { preset: "mono" } }, "nope-nope-nope-nope", store)).status).toBe(403);
    expect((await setTheme(id, { theme: { preset: "mono" } }, key, store)).status).toBe(200);
    expect((await loadProposal(id, store))!.theme).toEqual({ preset: "mono" });
  });
});
