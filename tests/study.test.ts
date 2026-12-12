import { describe, expect, it } from "vitest";
import { addUp, countVotes, makeSheets, plainText, range95, scoreSettled, signTest, slotsOf, type RealCase } from "@/lib/eval/study";
import { sheetPage } from "../scripts/study-pages";

const c: RealCase = { id: "m1", request: "x", type: "website", language: "English", source: "", consent: true, labelledAt: "", marks: { budget: "settled", pages: "settled", deadline: "open", scope: "open", brand: "arguable" } };
const many = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, request: `r${i}`, briefready: `ours ${i}`, chatbot: `theirs ${i}` }));

describe("accuracy study", () => {
  it("counts right, wrong and missed; arguable never counts", () => {
    expect(scoreSettled(c, ["budget", "deadline", "brand"])).toEqual({ right: 1, wrong: 1, missed: 1, open: 2 });
    expect(addUp([{ right: 1, wrong: 1, missed: 1, open: 2 }, { right: 2, wrong: 0, missed: 0, open: 3 }])).toEqual({ right: 3, wrong: 1, missed: 1, open: 5 });
    expect(slotsOf("landing")).not.toContain("maintenance");
  });
  it("ranges and luck match known values", () => {
    const [lo, hi] = range95(0, 100);
    expect(lo).toBe(0); expect(hi).toBeCloseTo(0.037, 3);
    expect(signTest(9, 1)).toBeCloseTo(0.0215, 4); expect(signTest(5, 5)).toBe(1); expect(signTest(0, 0)).toBe(1);
  });
  it("both replies look alike", () => {
    expect(plainText("## Hi\n**Budget:** ok\n\n\n* one\n• two  \n*What I heard:* yes")).toBe("Hi\nBudget: ok\n\n- one\n- two\nWhat I heard: yes");
  });
  it("sheets are balanced, cover every message, and don't give the answer away", () => {
    const { sheets, key } = makeSheets(many, 5, 6);
    const reads = many.map((m) => sheets.filter((s) => s.some((p) => p.id === m.id)).length);
    expect(reads).toEqual(Array(10).fill(3));
    sheets.forEach((s, i) => {
      const k = key[`reader-${i + 1}`];
      expect(Object.values(k).filter((x) => x === "briefready")).toHaveLength(3);
      for (const p of s) expect(p.a.startsWith("ours")).toBe(k[p.id] === "briefready");
    });
    expect(sheetPage("reader-1", [{ id: "m1", request: "</script><b>", a: "x", b: "y" }])).not.toMatch(/briefready|chatbot|<\/script><b>/i);
  });
  it("opens the key only when counting; unknown or double votes are refused", () => {
    const key = { "reader-1": { m1: "briefready", m2: "chatbot" } } as const;
    const vote = (id: string, send: "a" | "b" | "same") => ({ id, send, questions: "same" as const, madeUp: ["a" as const] });
    const r = countVotes([{ sheet: "reader-1", votes: [vote("m1", "a"), vote("m2", "b")] }], key);
    expect(r).toMatchObject({ readers: 1, pairs: 2, send: { briefready: 2, chatbot: 0, same: 0 }, madeUp: { briefready: 1, chatbot: 1 } });
    expect(() => countVotes([{ sheet: "other", votes: [] }], key)).toThrow();
    expect(() => countVotes([{ sheet: "reader-1", votes: [vote("m1", "a"), vote("m1", "a")] }], key)).toThrow();
  });
});
