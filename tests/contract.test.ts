import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import { buildDeal, checkAcceptance, buildAcceptance, decodeDealLink, encodeDealLink } from "@/lib/engine/deal";
import { buildContract, contractAnswers, exportContract } from "@/lib/engine/contract";

const review = buildReview({
  request: "Need a 5 page website for my bakery with a contact form, budget 30k, launch by 20 January",
  aiItems: [
    { slot: null, claim: "A website for a bakery", quote: "website for my bakery" },
    { slot: "pages", claim: "5 pages with a contact form", quote: "5 page website for my bakery with a contact form" },
  ],
});
const rev = review.items.find((i) => i.slot === "revisions")!;
const locked = lockScope(applyAnswer(review, rev.id, "2 rounds of changes"));
const now = new Date(2026, 11, 8, 12, 0);
const terms = { lines: [{ label: "Website (5 pages)", amount: 30000 }], advancePct: 50, from: "Asha", to: "Rohit", contract: { dd: "2027-01-20" } };
const deal = buildDeal(locked, terms, { now });
const base = "https://briefready-indol.vercel.app/d";

describe("contract (F): clauses from the deal", () => {
  const { clauses, findings } = buildContract(deal);
  const by = (h: string) => clauses.find((c) => c.heading === h);

  it("numbers every clause and ends with 'How to read this agreement'", () => {
    expect(clauses.map((c) => c.number)).toEqual(clauses.map((_, i) => i + 1));
    expect(clauses.at(-1)!.heading).toBe("How to read this agreement");
  });
  it("parties, the work (scope lines), delivery date, fee in 2 parts, payment days", () => {
    expect(by("Parties")!.text).toContain('Asha ("the Creator") and Rohit ("the Client")');
    expect(by("The work")!.text).toContain("5 pages with a contact form");
    expect(by("Delivery date")!.text).toContain("20 January 2027");
    expect(by("Fee")!.text).toContain("₹30,000 in 2 parts");
    expect(by("Fee")!.text).toContain("₹15,000");
    expect(by("Payment")!.text).toContain("within 15 days of delivery");
  });
  it("revisions from the locked scope, extra work paid separately, copyright stays with the freelancer", () => {
    expect(by("Revisions")!.text).toContain("2 rounds of revisions are included");
    expect(by("Revisions")!.text).toContain("quoted and paid separately");
    expect(by("Copyright")!.text).toContain("The Creator keeps the copyright");
  });
  it("default standard clauses: start of work, cancellation, written approval, working files", () => {
    for (const h of ["Start of work", "Cancellation", "Written approval", "Working files"]) expect(by(h)).toBeTruthy();
  });
  it("every clause has a plain-English line", () => {
    for (const c of clauses) expect(c.plain.length).toBeGreaterThan(5);
  });
  it("a fair default deal raises no red law flags", () => {
    expect(findings.filter((f) => f.severity === "red")).toEqual([]);
  });
});

describe("contract (F): law checks", () => {
  it("payment term over 45 days for a registered small business is flagged (MSMED)", () => {
    const d = buildDeal(locked, { ...terms, contract: { pd: 60, ud: { n: "UDYAM-RJ-17-0012345", c: "micro" } } }, { now });
    const ids = buildContract(d).findings.map((f) => f.ruleId);
    expect(ids).toContain("PAY-02");
    expect(buildContract(d).clauses.some((c) => c.heading === "MSME registration")).toBe(true);
  });
  it("no price → 'No amount or payment schedule'", () => {
    const d = buildDeal(locked, { ...terms, lines: [] }, { now });
    expect(buildContract(d).findings.map((f) => f.ruleId)).toContain("PAY-01");
  });
  it("assignment of copyright is an agreement to assign once paid", () => {
    const d = buildDeal(locked, { ...terms, contract: { ip: "assign" } }, { now });
    const c = buildContract(d).clauses.find((x) => x.heading === "Copyright")!;
    expect(c.text).toContain("agrees to assign");
    expect(c.text).toContain("once the Client has paid in full");
    expect(contractAnswers(d).dealType).toBe("assignment");
  });
});

describe("contract (F): link, tamper check, export", () => {
  it("the client's page rebuilds the same clauses from the link", () => {
    const seen = decodeDealLink(encodeDealLink(deal, base))!;
    expect(buildContract(seen).clauses).toEqual(buildContract(deal).clauses);
  });
  it("changing a contract choice in the link is caught by the acceptance check", () => {
    const edited = { ...deal, c: { ...deal.c, pd: 90 } };
    expect(checkAcceptance(deal, buildAcceptance(edited, "Rohit", now)).ok).toBe(false);
  });
  it("bad contract choices in a link are rejected", () => {
    const bad = { ...deal, c: { pd: -5 } };
    expect(decodeDealLink(`#${btoa(JSON.stringify(bad))}`)).toBeNull();
  });
  it("exports Markdown and plain text with scope proof, price, clauses and acceptance", () => {
    const md = exportContract(deal, "md", { name: "Rohit", at: now.toISOString() });
    expect(md).toMatch(/^# Agreement: A website for a bakery/);
    expect(md).toContain('5 pages with a contact form (client: "5 page website for my bakery with a contact form")');
    expect(md).toContain("| Total | ₹30,000 |");
    expect(md).toMatch(/\d+\. \*\*Copyright\.\*\*/);
    expect(md).toContain("Accepted by Rohit on 8 Dec 2026");
    const txt = exportContract(deal, "txt");
    expect(txt).not.toContain("**");
    expect(txt).toContain("Accepted by: ____");
  });
});

describe("Q34 (N → J) fixes", () => {
  it("(1) the fingerprint is the same for tone 'whatsapp' and 'casual' (old quotes keep matching)", async () => {
    const { dealFingerprint } = await import("@/lib/engine/deal");
    expect(dealFingerprint({ ...deal, tone: "casual" as never })).toBe(dealFingerprint({ ...deal, tone: "whatsapp" as never }));
  });
  it("(3) the advance is due before work starts; the balance within N days; 100% advance says so", () => {
    const pay = buildContract(deal).clauses.find((c) => c.heading === "Payment")!.text;
    expect(pay).toContain("The advance of ₹15,000 is due before work starts");
    expect(pay).toContain("The balance of ₹15,000 is due within 15 days of delivery");
    const full = buildDeal(locked, { ...terms, advancePct: 100 }, { now });
    expect(buildContract(full).clauses.find((c) => c.heading === "Payment")!.text).toBe("The full fee of ₹30,000 is due before work starts.");
  });
  it("(4) assignment with years and territory raises no red flags; without them it does", () => {
    const missing = buildDeal(locked, { ...terms, contract: { ip: "assign" } }, { now });
    expect(buildContract(missing).findings.filter((f) => f.severity === "red").map((f) => f.ruleId)).toEqual(expect.arrayContaining(["ASG-01", "ASG-02"]));
    const full = buildDeal(locked, { ...terms, contract: { ip: "assign", ay: 5, at: "India" } }, { now });
    expect(buildContract(full).findings.filter((f) => f.severity === "red")).toEqual([]);
    expect(buildContract(full).clauses.find((c) => c.heading === "Copyright")!.text).toContain("for 5 years from the date of assignment, in India");
  });
  it("(5) a bad Udyam number drops only that field, not the other choices", () => {
    const d = buildDeal(locked, { ...terms, contract: { dd: "2027-01-20", pd: 10, ud: { n: "nope", c: "micro" } } }, { now });
    expect(d.c).toEqual({ dd: "2027-01-20", pd: 10 });
  });
  it("(6) 'Where the scope comes from' is always there, so dropping quotes doesn't change the clauses", () => {
    const noQuotes = { ...deal, d: deal.d.map(({ c }) => ({ c })) };
    expect(buildContract(noQuotes).clauses).toEqual(buildContract(deal).clauses);
  });
  it("(7) written approval no longer points at contact details the agreement doesn't have", () => {
    const t = buildContract(deal).clauses.find((c) => c.heading === "Written approval")!.text;
    expect(t).not.toContain("contact details in this agreement");
  });
});

describe("Q42 (N) engine notes", () => {
  it("(1) plain lines match the clauses: advance in Payment, licence in Copyright", () => {
    const { clauses } = buildContract(deal);
    const pay = clauses.find((c) => c.heading === "Payment")!;
    expect(pay.plain).toContain("₹15,000 before work starts");
    expect(clauses.find((c) => c.heading === "Copyright")!.plain).toContain("can use the work");
  });
  it("(2)+(3) no repeated headings, and the agreement says 'the Client', not 'Client sends'", () => {
    const d = { ...deal, a: [{ c: "Client sends text + photos" }] };
    const { clauses } = buildContract(d);
    for (const c of clauses) expect(c.text.startsWith(`${c.heading}:`)).toBe(false);
    expect(clauses.find((c) => c.heading === "Also agreed")!.text).toBe("The Client sends text + photos.");
  });
});

describe("walkthrough 3 fixes", () => {
  it("#2 every priced item is in 'The work'; 'done' isn't a deliverable", () => {
    const d = buildDeal(locked, { ...terms, lines: [{ label: "Website (5 pages)", amount: 24000 }, { label: "Online ordering with Razorpay", amount: 6000 }] }, { now });
    const work = buildContract(d).clauses.find((c) => c.heading === "The work")!.text;
    expect(work).toContain("Online ordering with Razorpay");
    expect(work).not.toContain("Website (5 pages)"); // already covered by the scope
  });
  it("#3 law notes never say 'pending legal review'", () => {
    const d = buildDeal(locked, { ...terms, contract: { pd: 60 } }, { now });
    for (const f of buildContract(d).findings) expect(`${f.message} ${f.fix ?? ""}`).not.toContain("pending legal review");
  });
});
