// Fixes from the 9 Dec code review (src/lib, src/app/api).
import { describe, expect, it } from "vitest";
import { applyReply, buildReview, openDecisions } from "@/lib/engine/review";
import { handleReview } from "@/lib/api/handleReview";
import { createFakeExtractor } from "@/lib/ai/claude";

describe("review fixes", () => {
  it("1. a vague word in a client's reply never confirms ('deadline is asap')", () => {
    const r = buildReview({ request: "need a website for my shop" });
    const code = applyReply(r, "deadline is asap");
    expect(code.items.find((i) => i.slot === "deadline")?.label).not.toBe("confirmed");
    const ai = applyReply(r, "we need it asap please", [{ slot: "deadline", claim: "Deadline ASAP", quote: "we need it asap" }]);
    expect(ai.items.find((i) => i.slot === "deadline")?.label).not.toBe("confirmed");
  });
  it("2. a decision settled by a later AI item isn't also left open", () => {
    const r = buildReview({
      request: "budget around 20k flexible. Final budget 25k max",
      aiItems: [
        { slot: "budget", claim: "Budget around 20k", quote: "budget around 20k flexible" },
        { slot: "budget", claim: "Budget up to ₹25,000", quote: "Final budget 25k max" },
      ],
    });
    expect(r.items.filter((i) => i.slot === "budget").map((i) => i.label)).toEqual(["confirmed"]);
    expect(openDecisions(r.items).some((i) => i.slot === "budget")).toBe(false);
    expect(r.items.some((i) => i.slot === null && i.label === "unclear")).toBe(true); // still shown, not hidden
  });
  it("'unlimited revisions' is vague, not a limit", () => {
    const r = buildReview({ request: "logo design with unlimited revisions" });
    expect(r.items.find((i) => i.slot === "revisions")?.label).not.toBe("confirmed");
  });
  it("a long reply sent with origin 'call' gets the 'too long' message", async () => {
    const res = await handleReview({ mode: "reply", origin: "call", reply: "x ".repeat(3000), review: {} }, { extractor: createFakeExtractor(null) });
    expect(res.status).toBe(413);
  });
  it("a sent-back review can't be made huge", async () => {
    const review = { ...buildReview({ request: "website" }), replies: Array(31).fill("ok") };
    expect((await handleReview({ mode: "reply", reply: "ok", review }, { extractor: null })).status).toBe(400);
  });
});

describe("walkthrough 2 engine fixes", () => {
  it("#1 a client's tapped answer is quoted in their own words ('I send…'), the brief line stays neutral", async () => {
    const { applyClientAnswers, decodeConfirmLink, encodeClientAnswers, encodeConfirmLink } = await import("@/lib/engine/link");
    const r = buildReview({ request: "need a website for my cafe" });
    const p = decodeConfirmLink(encodeConfirmLink(r, { base: "https://x.app/c" }))!;
    const res = applyClientAnswers(r, encodeClientAnswers({ ...p, q: ["content"] }, { content: "Client sends text + photos" }))!;
    const it = res.review.items.find((i) => i.slot === "content")!;
    expect(it.quote?.text).toBe("I send text + photos");
    expect(res.review.replies[it.quote!.reply!].slice(it.quote!.start, it.quote!.end)).toBe("I send text + photos");
    expect(it.claim).toBe("Text and photos: Client sends text + photos");
  });
  it("#3 'What I heard' is plain words, not labels; #5 budgets read as ₹", async () => {
    const { buildReadback } = await import("@/lib/engine/readback");
    const { applyAnswer } = await import("@/lib/engine/review");
    let r = buildReview({ request: "website chahiye, budget 25k" });
    const done = r.items.find((i) => i.slot === "done")!;
    r = applyAnswer(r, done.id, "What \"done\" means: Live on the client's domain, tested on phone");
    const text = buildReadback(r);
    expect(text).toContain("Budget ₹25,000");
    expect(text).not.toContain("What \"done\" means:");
  });
  it("#5 formatBudget", async () => {
    const { formatBudget } = await import("@/lib/engine/codeFacts");
    expect(formatBudget("25k")).toBe("₹25,000");
    expect(formatBudget("20k tak")).toBe("up to ₹20,000");
    expect(formatBudget("around 40k")).toBe("around ₹40,000");
    expect(formatBudget("1.5 lakh")).toBe("₹1,50,000");
    expect(formatBudget("$50")).toBe("$50");
  });
  it("#8 after a call: 'Before we start'", async () => {
    const { buildReadback } = await import("@/lib/engine/readback");
    expect(buildReadback(buildReview({ request: "ok so a website for the bakery", origin: "call" }))).toContain("Before we start, could you confirm:");
  });
});
