import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { buildRevisionMessage, buildScopeCard, buildScopeMessage, countRevision, lockScope, parseRevisions } from "@/lib/engine/scope";

const cafe = buildReview({
  request: "bhai ek website chahiye apne cafe ke liye, modern sa, menu aur photos daalne hai, budget 20k tak, jaldi chahiye diwali se pehle",
  aiItems: [
    { slot: null, claim: "A website for a cafe, showing the menu and photos", quote: "website chahiye apne cafe ke liye" },
    { slot: "budget", claim: "Budget up to ₹20,000", quote: "budget 20k tak" },
    { slot: "deadline", claim: "Before Diwali", quote: "diwali se pehle" },
  ],
});

describe("scope card (A)", () => {
  it("uses only settled facts and lists what's still open", () => {
    const c = buildScopeCard(cafe);
    expect(c.project).toBe("A website for a cafe, showing the menu and photos");
    expect(c.budget).toBe("Up to ₹20,000");
    expect(c.deadline).toBe("Before Diwali");
    expect(c.revisions).toBeNull();
    expect(c.approver).toBeNull();
    expect(c.open.map((o) => o.slot)).toContain("revisions");
    expect(c.notIncluded).toContain("SEO");
  });

  it("user answers become part of the scope", () => {
    const rev = cafe.items.find((i) => i.slot === "revisions")!;
    const c = buildScopeCard(applyAnswer(cafe, rev.id, "2 rounds of changes"));
    expect(c.revisions).toBe("2 rounds of changes");
    expect(c.open.some((o) => o.slot === "revisions")).toBe(false);
  });

  it("message: one line per field, gaps marked, ends with Reply OK; tones and formats", () => {
    const c = buildScopeCard(cafe);
    const wa = buildScopeMessage(c);
    expect(wa).toContain("*Project scope*: A website for a cafe");
    expect(wa).toContain("*Revisions*: [to be confirmed]");
    expect(wa.trim().endsWith("Reply *OK* to lock this scope.")).toBe(true);
    expect(buildScopeMessage(c, { tone: "hinglish" })).toContain("*Kya milega*");
    expect(buildScopeMessage(c, { format: "email", tone: "formal" })).not.toContain("*");
  });

  it("falls back to the project type when no project was stated", () => {
    expect(buildScopeCard(buildReview({ request: "need a logo, simple" })).project).toBe("Logo & branding");
  });
});

describe("lock + revision counter (A/E)", () => {
  it("parses revision counts in English and Hinglish", () => {
    expect(parseRevisions("2 rounds of changes")).toBe(2);
    expect(parseRevisions("3 revisions max")).toBe(3);
    expect(parseRevisions("do rounds")).toBe(2);
    expect(parseRevisions(null)).toBeNull();
    expect(parseRevisions("unlimited")).toBeNull();
  });

  it("locks a snapshot and counts rounds, then switches to the extra-round message", () => {
    const rev = cafe.items.find((i) => i.slot === "revisions")!;
    let l = lockScope(applyAnswer(cafe, rev.id, "2 rounds of changes"), new Date("2026-12-07T10:00:00Z"));
    expect([l.revisionsAllowed, l.revisionsUsed, l.lockedAt]).toEqual([2, 0, "2026-12-07T10:00:00.000Z"]);
    l = countRevision(l);
    expect(buildRevisionMessage(l)).toContain("round 1 of 2");
    l = countRevision(countRevision(l));
    expect(buildRevisionMessage(l, { extraPrice: "₹2,500" })).toContain("extra round at ₹2,500");
    expect(buildRevisionMessage(l, { tone: "hinglish" })).toContain("extra round");
  });

  it("asks to agree a limit when none was set", () => {
    expect(buildRevisionMessage(lockScope(cafe))).toMatch(/didn't agree a revision limit/);
  });
});

describe("Q26 fixes (scope)", () => {
  it("'We do 3 rounds' is 3; Hindi 'do' only next to rounds", () => {
    expect(parseRevisions("We do 3 rounds")).toBe(3);
    expect(parseRevisions("do rounds of changes")).toBe(2);
    expect(parseRevisions("we do revisions")).toBeNull();
  });
  it("content/hosting answers go under 'Also agreed', not Deliverables", () => {
    const r = buildReview({ request: "5 page website, we will send all text and photos", aiItems: [
      { slot: "pages", claim: "5 pages", quote: "5 page website" },
      { slot: "content", claim: "Client sends all text and photos", quote: "we will send all text and photos" },
    ] });
    const card = buildScopeCard(r);
    expect(card.deliverables.map((d) => d.claim)).not.toContain("Client sends all text and photos");
    expect(card.alsoAgreed.map((d) => d.claim)).toContain("Client sends all text and photos");
    expect(buildScopeMessage(card)).toContain("*Also agreed*: Client sends all text and photos");
  });
  it("dates drop a trailing full stop ('by 20 January.')", () => {
    const r = buildReview({ request: "Need a website by 20 January." });
    expect(r.items.find((i) => i.slot === "deadline")?.quote?.text).toBe("by 20 January");
  });
});

describe("walkthrough fixes (8 Dec)", () => {
  it("'No SEO or blog in phase 1' goes to Not included, never Deliverables; the change reply names the project", async () => {
    const { buildChangeMessage, checkChange } = await import("@/lib/engine/change");
    const r0 = buildReview({ request: cafe.request, aiItems: [{ slot: null, claim: "A website for a cafe, showing the menu and photos", quote: "website chahiye apne cafe ke liye" }] });
    const scope = r0.items.find((i) => i.slot === "scope")!;
    const locked = lockScope(applyAnswer(r0, scope.id, "No SEO or blog in phase 1"));
    expect(locked.card.deliverables.map((d) => d.claim)).not.toContain("No SEO or blog in phase 1");
    expect(locked.card.notIncluded[0]).toBe("SEO or blog in phase 1");
    const m = buildChangeMessage(checkChange(locked, "can you also add online ordering with Razorpay?"), locked);
    expect(m).toContain("Our agreed scope covers a website for a cafe, showing the menu and photos");
    expect(m).not.toContain("covers no SEO");
  });
});

describe("questions sent = questions the board says to ask first", () => {
  it("every open P1 question is ticked, plus final approval", () => {
    const r = buildReview({ request: cafe.request });
    const p1 = r.questions.filter((q) => q.priority === "P1").map((q) => q.slot);
    const ticked = r.questions.filter((q) => q.included).map((q) => q.slot);
    for (const s of p1) expect(ticked).toContain(s);
    if (r.questions.some((q) => q.slot === "approver")) expect(ticked).toContain("approver");
    expect(r.questions.length).toBeLessThanOrEqual(5);
  });
});

describe("questions fit the request", () => {
  it("a cafe gets Menu and Gallery pages, and no 'moving old content' for a new site", () => {
    const qs = buildReview({ request: cafe.request }).questions;
    const all = JSON.stringify(qs.map((q) => q.text));
    expect(all).toContain("Home, About, Menu, Gallery, Contact");
    expect(all).not.toMatch(/moving old content|content migration|purana content/);
  });
  it("a redesign keeps the migration question", () => {
    const qs = buildReview({ request: "need a redesign of our existing website, modern look" }).questions;
    expect(JSON.stringify(qs.map((q) => q.text))).toMatch(/moving old content|content migration/);
  });
});

describe("client corrections", () => {
  it("'the budget is 25k, not 20k' → Budget 20k → 25k, applied with the client's words", async () => {
    const { findCorrections, applyCorrection } = await import("@/lib/engine/review");
    const r = buildReview({ request: cafe.request });
    const cs = findCorrections(r, "sorry, the budget is 25k, not 20k");
    expect(cs).toHaveLength(1);
    expect(cs[0]).toMatchObject({ slot: "budget", from: "Budget: 20k tak", to: "Budget: 25k" });
    const r2 = applyCorrection(r, "sorry, the budget is 25k, not 20k", cs[0]);
    const b = r2.items.find((i) => i.slot === "budget")!;
    expect(b.claim).toBe("Budget: 25k");
    expect(r2.replies[b.quote!.reply!].slice(b.quote!.start, b.quote!.end)).toBe("budget is 25k");
    expect(findCorrections(r, "yes budget 20k tak is fine")).toEqual([]);
  });
});
