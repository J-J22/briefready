import { describe, expect, it, vi } from "vitest";
import { handleReview, MAX_CHARS } from "@/lib/api/handleReview";
import { createFakeExtractor } from "@/lib/ai/claude";
import type { Review } from "@/lib/types";

const live = (items: Parameters<typeof createFakeExtractor>[0]) => ({ extractor: createFakeExtractor(items) });
const reviewOf = (r: Awaited<ReturnType<typeof handleReview>>) => {
  if (r.status !== 200) throw new Error(r.body.error);
  if (!("review" in r.body)) throw new Error("expected a review");
  return r.body;
};

describe("POST /api/review: request mode", () => {
  it("uses Claude when configured and runs every claim through the quote check", async () => {
    const res = reviewOf(await handleReview(
      { mode: "request", request: "need an app for my gym, budget 50k" },
      live([{ slot: null, claim: "An app for a gym", quote: "app for my gym" }, { slot: "deadline", claim: "Tomorrow", quote: "by tomorrow" }]),
    ));
    expect(res.ai).toBe("live");
    expect(res.review.mode).toBe("claude");
    expect(res.review.dropped.map((d) => d.claim)).toEqual(["Tomorrow"]);
    expect(res.review.items.find((i) => i.slot === "budget")!.by).toBe("code");
  });

  it("serves the demo samples from saved results without calling Claude", async () => {
    const extract = vi.fn();
    const res = reviewOf(await handleReview({ mode: "request", request: "  Build a modern website  quickly " }, { extractor: { extract } }));
    expect(extract).not.toHaveBeenCalled();
    expect(res.ai).toBe("saved");
    expect(res.review.dropped.map((d) => d.claim)).toEqual(["5 pages"]);
  });

  it("no key → rules-only; Claude failure → rules-only, labelled differently", async () => {
    const off = reviewOf(await handleReview({ mode: "request", request: "need a website quickly" }, { extractor: null }));
    expect([off.ai, off.review.mode]).toEqual(["off", "rules-only"]);
    const failed = reviewOf(await handleReview({ mode: "request", request: "need a website quickly" }, live(null)));
    expect([failed.ai, failed.review.mode]).toEqual(["failed", "rules-only"]);
  });

  it("respects a chosen project type", async () => {
    const res = reviewOf(await handleReview({ mode: "request", request: "simple logo", projectType: "website" }, { extractor: null }));
    expect(res.review.projectType).toBe("website");
  });

  it("rejects empty, wrong-shaped and too-long input with plain messages", async () => {
    expect((await handleReview({ mode: "request", request: "" }, { extractor: null })).status).toBe(400);
    expect((await handleReview({ hello: 1 }, { extractor: null })).status).toBe(400);
    expect((await handleReview(null, { extractor: null })).status).toBe(400);
    const long = await handleReview({ mode: "request", request: "x".repeat(MAX_CHARS + 1) }, { extractor: null });
    expect(long.status).toBe(413);
  });
});

describe("POST /api/review: reply mode", () => {
  async function start(request: string) {
    return reviewOf(await handleReview({ mode: "request", request }, { extractor: null })).review;
  }

  it("asks Claude about the reply with the open questions, then closes decisions", async () => {
    const review = await start("need a website for my bakery");
    const fake = vi.fn(async (_text: string, opts?: { openSlots?: string[] }) => {
      expect(opts?.openSlots).toContain("content");
      return [{ slot: "content" as const, claim: "Client sends text and photos", quote: "I'll send text and photos" }];
    });
    const res = reviewOf(await handleReview(
      { mode: "reply", review, reply: "I'll send text and photos. Budget around 40k." },
      { extractor: { extract: fake } },
    ));
    expect(res.ai).toBe("live");
    const byslot = (s: string) => res.review.items.find((i) => i.slot === s)!;
    expect([byslot("content").label, byslot("content").by]).toEqual(["confirmed", "ai"]);
    expect([byslot("budget").label, byslot("budget").by]).toEqual(["confirmed", "code"]);
    expect(res.review.replies).toHaveLength(1);
    expect(res.review.log.length).toBe(2);
  });

  it("uses the saved reply for a demo sample", async () => {
    const review = reviewOf(await handleReview({ mode: "request", request: "Build a modern website quickly" }, { extractor: null })).review;
    const res = reviewOf(await handleReview(
      { mode: "reply", review, reply: "We need it live before 20 March for our launch event. Budget around 40k. I'll send the text and photos." },
      { extractor: null },
    ));
    expect(res.ai).toBe("saved");
    expect(res.review.log.map((l) => l.question)).toEqual(["Text and photos", "Deadline", "Budget"]);
  });

  it("rejects a reply without a valid review", async () => {
    const res = await handleReview({ mode: "reply", review: { request: "x" } as unknown as Review, reply: "ok" }, { extractor: null });
    expect(res.status).toBe(400);
  });
});

describe("POST /api/review: change mode (B)", () => {
  async function lockedScope() {
    const { lockScope } = await import("@/lib/engine/scope");
    const r = reviewOf(await handleReview({ mode: "request", request: "Need a 5 page website for my bakery with a contact form" },
      live([{ slot: "pages", claim: "5 pages with a contact form", quote: "5 page website for my bakery with a contact form" }]))).review;
    return lockScope(r);
  }

  it("uses Claude's change items, checked against the new message", async () => {
    const locked = await lockedScope();
    const fake = createFakeExtractor(null, [{ quote: "add online ordering", claim: "Online ordering", slot: "pages", coveredBy: null, kind: "addition" }]);
    const res = await handleReview({ mode: "change", locked, ask: "Could you add online ordering too?" }, { extractor: fake });
    if (res.status !== 200 || !("check" in res.body)) throw new Error("expected a check");
    expect(res.body.ai).toBe("live");
    expect(res.body.check.verdict).toBe("new-work");
    expect(res.body.check.items[0].ask.text).toBe("add online ordering");
  });

  it("no key → rules-only change check; bad locked scope → 400", async () => {
    const locked = await lockedScope();
    const res = await handleReview({ mode: "change", locked, ask: "also add a blog" }, { extractor: null });
    if (res.status !== 200 || !("check" in res.body)) throw new Error("expected a check");
    expect([res.body.ai, res.body.check.mode, res.body.check.verdict]).toEqual(["off", "rules-only", "new-work"]);
    expect((await handleReview({ mode: "change", locked: { request: "x" }, ask: "hi" }, { extractor: null })).status).toBe(400);
  });
});
