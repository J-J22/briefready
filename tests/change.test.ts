import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import { buildChangeMessage, checkChange } from "@/lib/engine/change";

const review = buildReview({
  request: "Need a 5 page website for my bakery with a contact form, budget 30k, launch by 20 January",
  aiItems: [
    { slot: null, claim: "A website for a bakery", quote: "website for my bakery" },
    { slot: "pages", claim: "5 pages with a contact form", quote: "5 page website for my bakery with a contact form" },
  ],
});
const rev = review.items.find((i) => i.slot === "revisions")!;
const locked = lockScope(applyAnswer(review, rev.id, "2 rounds of changes"));

describe("change check (B), rules only", () => {
  it("flags a common add-on as new work, quoting the new message", () => {
    const c = checkChange(locked, "hey can you also add a blog section? thanks");
    expect(c.verdict).toBe("new-work");
    const blog = c.items.find((i) => i.ask.text.toLowerCase() === "blog")!;
    expect(blog.verdict).toBe("new-work");
    expect(c.ask.slice(blog.ask.start, blog.ask.end)).toBe("blog");
  });

  it("a changed number is new work, with what was agreed", () => {
    const c = checkChange(locked, "actually make it 7 pages");
    const p = c.items.find((i) => i.ask.text === "7 pages")!;
    expect(p.verdict).toBe("new-work");
    expect(p.agreed?.claim).toBe("5 pages with a contact form");
  });

  it("something already agreed is in scope", () => {
    const c = checkChange(locked, "don't forget the contact form please");
    expect(c.items.find((i) => /contact form/i.test(i.ask.text) || i.verdict === "in-scope")).toBeDefined();
  });

  it("Hinglish add-ons are caught", () => {
    const c = checkChange(locked, "bhai ek aur page daal do aur payment bhi chahiye");
    expect(c.items.map((i) => i.ask.text.toLowerCase())).toEqual(expect.arrayContaining(["payment"]));
    expect(c.verdict).toBe("new-work");
  });

  it("nothing recognisable → unclear, never 'in scope' by default", () => {
    expect(checkChange(locked, "hmm can we do something different").verdict).toBe("unclear");
  });
});

describe("change check (B), with AI items", () => {
  it("drops AI claims whose quote isn't in the new message, and links covered items", () => {
    const pagesItem = locked.items.find((i) => i.slot === "pages")!;
    const c = checkChange(locked, "Please add online ordering and keep the contact form", [
      { quote: "add online ordering", claim: "Online ordering", slot: "pages", coveredBy: null, kind: "addition" },
      { quote: "keep the contact form", claim: "Contact form", slot: "pages", coveredBy: pagesItem.id, kind: "clarification" },
      { quote: "a loyalty app", claim: "Loyalty app", slot: null, coveredBy: null, kind: "addition" },
    ]);
    expect(c.mode).toBe("claude");
    expect(c.dropped.map((d) => d.claim)).toEqual(["Loyalty app"]);
    expect(c.items.find((i) => i.ask.text === "add online ordering")!.verdict).toBe("new-work");
    const keep = c.items.find((i) => i.ask.text === "keep the contact form")!;
    expect([keep.verdict, keep.agreed?.claim]).toEqual(["in-scope", "5 pages with a contact form"]);
  });

  it("a vague ask stays unclear even if the AI calls it in scope", () => {
    const c = checkChange(locked, "just a few small tweaks to the homepage", [
      { quote: "a few small tweaks to the homepage", claim: "Tweaks", slot: "revisions", coveredBy: null, kind: "clarification" },
    ]);
    expect(c.items[0].verdict).toBe("unclear");
  });
});

describe("change message", () => {
  const c = checkChange(locked, "can you also add a blog?");
  it("new work: 3 options, price and days when given", () => {
    const m = buildChangeMessage(c, locked, { price: "₹4,000", days: 1 });
    expect(m).toContain("happy to add blog");
    expect(m).toContain("₹4,000 and 1 more day");
    expect(m).toMatch(/go ahead now, swap it .* phase 2/);
  });
  it("a date change is worded as a change, not an addition", () => {
    const m = buildChangeMessage(checkChange(locked, "actually make it 7 pages"), locked);
    expect(m).toContain("changes what we agreed (5 pages with a contact form)");
    expect(m).not.toContain("happy to add");
  });
  it("without a price it promises one; Hinglish and formal tones", () => {
    expect(buildChangeMessage(c, locked)).toContain("I'll send you the price and time");
    expect(buildChangeMessage(c, locked, { tone: "hinglish" })).toContain("phase 2");
    expect(buildChangeMessage(c, locked, { tone: "formal" })).toContain("second phase");
  });
  it("in scope: confirms; unclear: asks", () => {
    expect(buildChangeMessage(checkChange(locked, "what about the 5 pages"), locked)).toMatch(/already part of what we agreed|Quick check/);
    expect(buildChangeMessage(checkChange(locked, "hmm"), locked)).toMatch(/exactly what you'd like to change/);
  });
});

describe("Q23 (N → J): amounts never end on a comma", () => {
  it("budget 30000, asap → 'budget 30000'", () => {
    const r = buildReview({ request: "5 pages, budget 30000, asap" });
    expect(r.items.find((i) => i.slot === "budget")?.quote?.text).toBe("budget 30000");
  });
});

describe("call phrasing (found in the first real Groq test)", () => {
  it("'Budget is around 30k' and 'by the 20th of January' are found", () => {
    const r = buildReview({ request: "Budget is around 30k rupees. We want to launch by the 20th of January" });
    expect(r.items.find((i) => i.slot === "budget")?.claim).toBe("Budget: 30k");
    expect(r.items.find((i) => i.slot === "deadline")?.quote?.text).toBe("by the 20th of January");
  });
});
