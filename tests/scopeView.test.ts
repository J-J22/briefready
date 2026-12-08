import { describe, expect, it } from "vitest";
import type { ProjectType } from "@/lib/types";
import { applyClientAnswers, buildClientReply, buildConfirmPayload } from "@/lib/engine/link";
import { PROJECT_TYPES, slotFor } from "@/lib/engine/projectTypes";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { buildAcceptance, buildDeal, checkAcceptance, dealTotals, decodeDealLink, encodeDealLink } from "@/lib/engine/deal";
import { countRevision, lockScope } from "@/lib/engine/scope";
import { SLOTS } from "@/lib/engine/slots";
import { NO_TERMS, daysNumber, dealExpired, linkMessage, neutralOption, overBudget, priceText, quoteProblem, readClientReply, roundsText, saveScope, scopeChanged, scopeFor, toTerms, type QuoteForm } from "@/components/scopeView";
import { upgradeScopes, withProposalStatus, type SavedDeal } from "@/components/storage";

const review = buildReview({ request: "website chahiye, budget 20k" });
const payload = { ...buildConfirmPayload(review), q: ["deadline", "content", "approver"] as ("deadline" | "content" | "approver")[] };
const slot = (r: typeof review, s: string) => r.items.find((i) => i.slot === s)!;

describe("shared proposal", () => {
  const saved = { deal: {}, form: {}, shared: { id: "abcd2345", ownerKey: "k" } } as unknown as SavedDeal;
  const accepted = { name: "Rohit", at: "2026-12-09T04:00:00.000Z" };
  it("an acceptance on the proposal page counts on the quote screen", () => {
    expect(withProposalStatus({ s: saved }, "s", "abcd2345", { accepted }).s.accepted).toEqual(accepted);
  });
  it("is ignored once the quote was edited or removed", () => {
    const edited = { s: { ...saved, shared: undefined } };
    expect(withProposalStatus(edited, "s", "abcd2345", { accepted })).toBe(edited);
    expect(withProposalStatus({}, "s", "abcd2345", { accepted })).toEqual({});
  });
  it("an expired page can be shared again; no news changes nothing", () => {
    expect(withProposalStatus({ s: saved }, "s", "abcd2345", null).s.shared).toBeUndefined();
    const all = { s: saved };
    expect(withProposalStatus(all, "s", "abcd2345", { accepted: null })).toBe(all);
  });
});

describe("client link", () => {
  it("no chip on the client page says I or you (they'd swap meaning)", () => {
    for (const t of Object.keys(PROJECT_TYPES) as ProjectType[]) {
      for (const s of SLOTS) {
        for (const o of slotFor(t, s.id).options) expect(neutralOption(o)).not.toMatch(/\b(I|me|my|you|your|we|our|us)\b/i);
      }
    }
  });

  it("a clear answer settles its point, quoting the client", () => {
    const r = readClientReply(review, buildClientReply(payload, { deadline: "20 January 2027", content: "Client sends text + photos" }))!;
    const next = applyClientAnswers(review, r.reply)!.review;
    expect(r.vague).toEqual([]);
    expect(slot(next, "deadline")).toMatchObject({ label: "confirmed", quote: { source: "reply", text: "20 January 2027" } });
    expect(slot(next, "content").label).toBe("confirmed");
  });

  it("a vague typed answer never becomes Confirmed", () => {
    const r = readClientReply(review, buildClientReply(payload, { deadline: "ASAP" }))!;
    expect(r.vague).toEqual([{ name: "Deadline", answer: "ASAP" }]);
    expect(slot(applyClientAnswers(review, r.reply)!.review, "deadline").label).not.toBe("confirmed");
  });

  it("every chip still counts as a clear answer", () => {
    for (const t of Object.keys(PROJECT_TYPES) as ProjectType[]) {
      const rv = buildReview({ request: "need some work done", projectType: t });
      for (const s of SLOTS) {
        for (const o of slotFor(t, s.id).options) {
          const p = { ...buildConfirmPayload(rv), q: [s.id] };
          expect(readClientReply(rv, buildClientReply(p, { [s.id]: neutralOption(o) }))!.vague).toEqual([]);
        }
      }
    }
  });

  it("hides phones and emails inside answers and notes", () => {
    const r = readClientReply(review, buildClientReply(payload, { approver: "Ravi, 98765 43210" }, "mail me at a@b.com"))!;
    const out = applyClientAnswers(review, r.reply)!;
    expect(slot(out.review, "approver").quote?.text).toBe("Ravi, [phone]");
    expect(out.note).toBe("mail me at [email]");
  });

  it("a normal reply has no code", () => {
    expect(readClientReply(review, "haan theek hai, 20 January tak")).toBeNull();
  });

  it("the message counts the questions", () => {
    expect(linkMessage("u", 1, "casual")).toContain("1 quick question.");
    expect(linkMessage("u", 0, "formal")).not.toContain("question");
  });
});

describe("locked scopes", () => {
  const withRounds = applyAnswer(review, slot(review, "revisions").id, "2 rounds of changes");

  it("locking again replaces the lock and keeps the rounds used", () => {
    const first = saveScope([], lockScope(withRounds, new Date(1)));
    const used = first.map(countRevision);
    const again = saveScope(used, lockScope(withRounds, new Date(2)), used[0]);
    expect(again).toHaveLength(1);
    expect(again[0].revisionsUsed).toBe(1);
    expect(scopeFor(again, review, { [again[0].id]: "a" }, "a")).toBe(again[0]);
  });

  it("a new check of the same message starts clean and keeps the old scope", () => {
    const first = saveScope([], lockScope(withRounds, new Date(1)));
    const checks = { [first[0].id]: "a" };
    for (const id of ["b", undefined]) expect(scopeFor(first, review, checks, id)).toBeUndefined();
    expect(saveScope(first, lockScope(review, new Date(2)))).toHaveLength(2);
  });

  it("notices when the brief moved on", () => {
    const l = lockScope(review);
    expect(scopeChanged(l, review)).toBe(false);
    expect(scopeChanged(l, withRounds)).toBe(true);
  });

  it("says how many rounds are used", () => {
    let l = lockScope(withRounds);
    expect(roundsText(l)).toBe("0 of 2 rounds used");
    l = countRevision(countRevision(countRevision(l)));
    expect(roundsText(l)).toBe("3 rounds used, 2 included");
    expect(roundsText(lockScope(review))).toBe("No limit agreed");
  });
});

describe("price and days", () => {
  it("formats plain numbers in rupees and leaves the rest", () => {
    expect(priceText("5000")).toBe("₹5,000");
    expect(priceText("1,50,000")).toBe("₹1,50,000");
    expect(priceText("$50")).toBe("$50");
    expect(priceText(" ")).toBeUndefined();
    expect(daysNumber("3")).toBe(3);
    expect(daysNumber("0")).toBeUndefined();
  });
});

describe("the quote form", () => {
  const form: QuoteForm = { lines: [{ label: "Website", amount: "28,000" }, { label: "", amount: "" }], advance: "50", days: "7", to: "Rohit", pay: "", gstin: "" };

  it("empty rows are ignored; half-filled ones are stopped, not dropped from the quote", () => {
    expect(quoteProblem(form, "Asha")).toBe("");
    expect(quoteProblem({ ...form, lines: [{ label: "Website", amount: "" }] }, "Asha")).toMatch(/amount/);
    expect(quoteProblem({ ...form, lines: [...form.lines, { label: "", amount: "500" }] }, "Asha")).toMatch(/what each price is for/);
    expect(quoteProblem(form, " ")).toMatch(/your name/);
    expect(quoteProblem({ ...form, gstin: "123" }, "Asha")).toMatch(/GSTIN/);
  });

  it("the client's acceptance matches the saved quote, and no longer does once the price changes", () => {
    const locked = lockScope(review);
    const deal = buildDeal(locked, toTerms(form, "Asha"));
    expect(dealTotals(deal)).toMatchObject({ total: 28000, advance: 14000 });
    const seen = decodeDealLink(encodeDealLink(deal, "https://x.test/d"))!;
    const kept = JSON.parse(JSON.stringify(deal)); // as localStorage keeps it
    expect(checkAcceptance(kept, buildAcceptance(seen, "Rohit"))).toMatchObject({ ok: true, name: "Rohit" });
    const dearer = buildDeal(locked, toTerms({ ...form, lines: [{ label: "Website", amount: "30000" }] }, "Asha"));
    expect(checkAcceptance(dearer, buildAcceptance(seen, "Rohit"))).toMatchObject({ ok: false, reason: "different-deal" });
  });

  it("is valid through the whole last day", () => {
    const deal = { ...buildDeal(lockScope(review), toTerms(form, "Asha")), until: "2026-12-15" };
    expect(dealExpired(deal, new Date(2026, 11, 15, 23, 59))).toBe(false);
    expect(dealExpired(deal, new Date(2026, 11, 16, 0, 1))).toBe(true);
  });
});

describe("scopes saved before 'Also agreed' existed", () => {
  it("still open: the missing list is filled in", () => {
    const now = lockScope(review);
    const old = { ...now, card: { ...now.card, alsoAgreed: undefined } } as unknown as typeof now;
    expect(() => scopeChanged(old, review)).toThrow();
    const [fixed] = upgradeScopes([old]);
    expect(fixed.card.alsoAgreed).toEqual([]);
    expect(scopeChanged(fixed, review)).toBe(false);
  });
});

describe("terms in the quote form (Q32)", () => {
  const form = { lines: [{ label: "Site", amount: "20000" }], advance: "50", days: "7", to: "", pay: "", gstin: "" };
  const on = { ...NO_TERMS, on: true };

  it("no terms unless switched on, so earlier quotes keep their fingerprint", () => {
    expect(toTerms(form, "Asha").contract).toBeUndefined();
    expect(toTerms({ ...form, terms: NO_TERMS }, "Asha").contract).toBeUndefined();
    expect(toTerms({ ...form, terms: on }, "Asha").contract).toMatchObject({ pd: 15, ip: "licence" });
  });
  it("stops what the law checks would mark red", () => {
    expect(quoteProblem({ ...form, terms: on }, "Asha")).toBe("");
    expect(quoteProblem({ ...form, terms: { ...on, ip: "assign" } }, "Asha")).toMatch(/years/);
    expect(quoteProblem({ ...form, terms: { ...on, udyam: "123" } }, "Asha")).toMatch(/Udyam/);
    expect(quoteProblem({ ...form, terms: { ...on, due: "60", udyam: "UDYAM-MH-01-1234567" } }, "Asha")).toMatch(/45 days/);
    expect(quoteProblem({ ...form, terms: { ...on, due: "" } }, "Asha")).toMatch(/1 to 120/);
  });
  it("knows when a price is over the client's budget", () => {
    expect(overBudget(21000, "Up to ₹20,000")).toBe(1000);
    expect(overBudget(26000, "25k")).toBe(1000);
    expect(overBudget(20000, "Up to ₹20,000")).toBe(0);
    for (const b of [null, "$50", "₹60k+", "flexible"]) expect(overBudget(90000, b)).toBe(0);
  });
});

describe("UPI ID in the quote form", () => {
  const form = { lines: [{ label: "Site", amount: "20000" }], advance: "50", days: "7", to: "", pay: "", gstin: "" };
  it("goes into the quote, and a wrong one is stopped", () => {
    expect(toTerms(form, "Asha", "asha@okhdfc").upi).toBe("asha@okhdfc");
    expect(quoteProblem(form, "Asha", "asha@okhdfc")).toBe("");
    expect(quoteProblem(form, "Asha")).toBe("");
    expect(quoteProblem(form, "Asha", "9876543210")).toMatch(/UPI ID/);
  });
});
