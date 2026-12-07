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
