// Guards the headline promises on every push (rules-only, no key needed):
// no invented facts, every trap harmless, "ask before quoting" gaps kept open.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { buildReview } from "@/lib/engine/review";
import { scoreCase, summarise, type TestCase } from "@/lib/eval/score";

const cases: TestCase[] = JSON.parse(fs.readFileSync("testset/synthetic/cases.json", "utf8")).cases;
const scores = cases.map((c) => scoreCase(c, buildReview({ request: c.request })));
const s = summarise(scores);

describe("accuracy on the synthetic test set (rules-only)", () => {
  it("shows 0 invented facts as Confirmed", () => {
    expect(scores.flatMap((x) => x.invented.map((i) => `${x.id}: ${i}`))).toEqual([]);
  });
  it("every trap has no effect", () => {
    expect(s.traps[0]).toBe(s.traps[1]);
  });
  it("keeps at least 90% of 'ask before quoting' gaps open", () => {
    expect(s.p1Caught[0] / s.p1Caught[1]).toBeGreaterThanOrEqual(0.9);
  });
  it("catches at least 90% of the expected vague words", () => {
    expect(s.vagueCaught[0] / s.vagueCaught[1]).toBeGreaterThanOrEqual(0.9);
  });
});
