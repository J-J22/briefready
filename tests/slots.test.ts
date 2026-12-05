import { describe, expect, it } from "vitest";
import { SLOTS, SLOT_BY_ID } from "@/lib/engine/slots";

describe("11-decision checklist", () => {
  it("has 11 unique slots", () => {
    expect(SLOTS).toHaveLength(11);
    expect(new Set(SLOTS.map((s) => s.id)).size).toBe(11);
  });
  it("has 5 P1, 4 P2 and 2 P3 decisions", () => {
    const count = (p: string) => SLOTS.filter((s) => s.priority === p).length;
    expect([count("P1"), count("P2"), count("P3")]).toEqual([5, 4, 2]);
  });
  it("gives every slot chips and both question tones", () => {
    for (const s of SLOTS) {
      expect(s.options.length).toBeGreaterThan(0);
      expect(s.question.en).not.toBe("");
      expect(s.question.hi).not.toBe("");
      expect(SLOT_BY_ID[s.id]).toBe(s);
    }
  });
});
