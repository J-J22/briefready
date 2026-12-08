import { describe, expect, it } from "vitest";
import { buildReview } from "@/lib/engine/review";
import { notIncludedFor } from "@/lib/engine/readback";
import {
  MAX_LINK, applyClientAnswers, buildClientReply, clientNotIncluded, clientQuestions, decodeClientAnswers,
  decodeConfirmLink, encodeClientAnswers, encodeConfirmLink,
} from "@/lib/engine/link";

const review = buildReview({
  request: "Need a website for my bakery, modern look, budget 30k",
  aiItems: [{ slot: null, claim: "A website for a bakery", quote: "website for my bakery" }],
});
const base = "https://briefready-indol.vercel.app/c";

describe("client link (D): freelancer → client", () => {
  const url = encodeConfirmLink(review, { base, tone: "hinglish", from: "Asha" });
  const p = decodeConfirmLink(url)!;

  it("puts everything after # and stays short", () => {
    expect(url.startsWith(`${base}#`)).toBe(true);
    expect(url.length).toBeLessThan(MAX_LINK);
    expect(url).not.toContain("bakery"); // not readable in server logs either way, but encoded
  });
  it("round-trips: heard lines, questions, tone, name", () => {
    expect(p.t).toBe(review.projectType);
    expect(p.tone).toBe("hinglish");
    expect(p.from).toBe("Asha");
    expect(p.heard).toContain("A website for a bakery");
    const ticked = review.questions.filter((q) => q.included).map((q) => q.slot);
    expect(p.q).toEqual(ticked);
  });
  it("the client page rebuilds the same question wording and chips", () => {
    const qs = clientQuestions(p);
    const first = review.questions.find((q) => q.slot === qs[0].slot)!;
    expect(qs[0].text).toBe(first.text.hinglish.withDefault);
    expect(qs[0].options).toEqual(first.options);
  });
  it("Hinglish and ₹ survive (UTF-8)", () => {
    const r = buildReview({ request: "logo chahiye, budget ₹5,000 tak", aiItems: [{ slot: null, claim: "Ek logo — ₹ wala", quote: "logo chahiye" }] });
    expect(decodeConfirmLink(encodeConfirmLink(r, { base }))!.heard).toContain("Ek logo — ₹ wala");
  });
  it("a very long brief still fits: heard lines are trimmed, questions kept", () => {
    const many = Array.from({ length: 30 }, (_, i) => ({ slot: null, claim: `Feature number ${i} ${"x".repeat(80)}`, quote: "website for my bakery" }));
    const r = buildReview({ request: review.request, aiItems: many });
    const u = encodeConfirmLink(r, { base });
    expect(u.length).toBeLessThanOrEqual(MAX_LINK);
    expect(decodeConfirmLink(u)!.q.length).toBeGreaterThan(0);
  });
  it("rejects junk and tampered links", () => {
    expect(decodeConfirmLink("https://x.com/c")).toBeNull();
    expect(decodeConfirmLink("#not base64 !!")).toBeNull();
    expect(decodeConfirmLink(`#${btoa(JSON.stringify({ v: 1, t: "website", tone: "x", style: "open", heard: [], q: [] }))}`)).toBeNull();
    expect(decodeConfirmLink(`#${btoa(JSON.stringify({ v: 1, t: "website", tone: "formal", style: "open", heard: [], q: ["hack"] }))}`)).toBeNull();
  });
});

describe("client link (D): client → freelancer", () => {
  const p = decodeConfirmLink(encodeConfirmLink(review, { base }))!;
  const [q1, q2] = clientQuestions(p);
  const answers = { [q1.slot]: q1.options[0], [q2.slot]: "Next Friday" };

  it("the reply is readable and ends with a code", () => {
    const text = buildClientReply(p, answers);
    expect(text).toContain(`${q1.name}: ${q1.options[0]}`);
    expect(text).toMatch(/Code: BR1\.[A-Za-z0-9_-]+$/);
  });
  it("the code survives being pasted inside a chat export line", () => {
    const code = encodeClientAnswers(p, answers, "make it pink not brown");
    const d = decodeClientAnswers(`[07/12, 10:31] Client: ok here ${code} thanks`)!;
    expect(d.answers[q1.slot]).toBe(q1.options[0]);
    expect(d.note).toBe("make it pink not brown");
  });
  it("answers close the open decisions, quoting the stored reply", () => {
    const res = applyClientAnswers(review, buildClientReply(p, answers))!;
    expect(res.applied).toEqual([q1.slot, q2.slot]);
    const it1 = res.review.items.find((i) => i.slot === q1.slot)!;
    expect(it1.label).toBe("confirmed");
    expect(it1.quote?.source).toBe("reply");
    const stored = res.review.replies[it1.quote!.reply!];
    expect(stored.slice(it1.quote!.start, it1.quote!.end)).toBe(q1.options[0]);
    expect(res.review.log.map((l) => l.answer)).toContain("Next Friday");
    expect(res.review.questions.some((q) => q.slot === q1.slot)).toBe(false);
  });
  it("no code → null (treat as a normal reply)", () => {
    expect(applyClientAnswers(review, "yes looks good")).toBeNull();
  });
  it("ignores answers to decisions that aren't open (budget 30k was already said)", () => {
    expect(review.items.find((i) => i.slot === "budget")?.label).toBe("confirmed");
    const res = applyClientAnswers(review, encodeClientAnswers({ ...p, q: [...p.q, "budget"] }, { budget: "₹1" }))!;
    expect(res.applied).toEqual([]);
    expect(res.review.items.find((i) => i.slot === "budget")?.claim).not.toContain("₹1");
  });
});

describe("Q26 fixes", () => {
  const p = decodeConfirmLink(encodeConfirmLink(review, { base }))!;
  it("a vague answer ('ASAP') is never Confirmed: it stays open, quoted", () => {
    const slot = p.q.includes("deadline") ? "deadline" : p.q[0];
    const res = applyClientAnswers(review, encodeClientAnswers(p, { [slot]: "ASAP" }))!;
    expect(res.vague).toEqual([slot]);
    expect(res.applied).toEqual([]);
    const it1 = res.review.items.find((i) => i.slot === slot)!;
    expect(it1.label).toBe("unclear");
    expect(it1.quote?.text).toBe("ASAP");
  });
  it("the freelancer's own 'Not included' line travels in the link", () => {
    const own = { ...review, notIncluded: "logo, photos, copywriting" };
    expect(clientNotIncluded(decodeConfirmLink(encodeConfirmLink(own, { base }))!)).toBe("photos, copywriting"); // logo is still an open question, so it isn't listed as not included
    expect(clientNotIncluded(p)).toBe(notIncludedFor(review)); // same line as the reply (open topics left out)
  });
});

describe("Q30: our own chips are never 'too vague'", () => {
  it("tapping a chip confirms the point", () => {
    const p = decodeConfirmLink(encodeConfirmLink(review, { base }))!;
    const q = clientQuestions(p).find((x) => x.options.some((o) => /basic|clean|minimal|fast/i.test(o)));
    if (!q) return;
    const chip = q.options.find((o) => /basic|clean|minimal|fast/i.test(o))!;
    const res = applyClientAnswers(review, encodeClientAnswers(p, { [q.slot]: chip }))!;
    expect(res.vague).toEqual([]);
    expect(res.applied).toEqual([q.slot]);
  });
});
