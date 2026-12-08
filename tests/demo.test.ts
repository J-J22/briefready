import { describe, expect, it } from "vitest";
import { demoJourney } from "@/lib/engine/demo";

describe("demo journey (H)", () => {
  const steps = demoJourney();
  it("plays 6 steps in order, offline, from the real engine", () => {
    expect(steps.map((s) => s.key)).toEqual(["brief", "answers", "lock", "extra", "deal", "accept"]);
  });
  it("the client's answers close points; the extra ask is new work; the deal is accepted with a UPI link", () => {
    const [brief, answers, , extra, deal, accept] = steps;
    if (brief.key !== "brief" || answers.key !== "answers" || extra.key !== "extra" || deal.key !== "deal" || accept.key !== "accept") throw new Error("order");
    expect(answers.review.questions.length).toBeLessThan(brief.review.questions.length);
    expect(extra.check.verdict).toBe("new-work");
    expect(deal.clauses).toBeGreaterThan(8);
    expect(accept.accepted).toBe(true);
    expect(accept.upi).toMatch(/^upi:\/\/pay\?/);
  });
  it("is the same every time (safe to show live)", () => {
    expect(JSON.stringify(demoJourney())).toBe(JSON.stringify(steps));
  });
});
