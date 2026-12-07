import { describe, expect, it } from "vitest";
import { createFakeTranscriber, createGroqTranscriber, GROQ_MODEL } from "@/lib/ai/transcribe";
import { handleTranscribe, MAX_AUDIO_BYTES } from "@/lib/api/handleTranscribe";
import { handleReview } from "@/lib/api/handleReview";
import { buildReview } from "@/lib/engine/review";
import { buildReadback } from "@/lib/engine/readback";
import { createFakeExtractor } from "@/lib/ai/claude";
import type { Review } from "@/lib/types";

const audio = (bytes = 1000, name = "call.m4a", type = "audio/mp4") => new File([new Uint8Array(bytes)], name, { type });
const say = (text: string, seconds = 60) => ({ transcriber: createFakeTranscriber({ text, seconds }) });

describe("POST /api/transcribe (C)", () => {
  it("returns the transcript and its length", async () => {
    const r = await handleTranscribe(audio(), say("haan bhai, 5 page website chahiye", 42));
    expect(r).toEqual({ status: 200, body: { ok: true, text: "haan bhai, 5 page website chahiye", seconds: 42 } });
  });
  it("no key → a calm message, not a crash", async () => {
    expect((await handleTranscribe(audio(), { transcriber: null })).status).toBe(503);
  });
  it("no file, wrong type, too big, too long, silence, provider down", async () => {
    expect((await handleTranscribe(null, say("x"))).status).toBe(400);
    expect((await handleTranscribe(audio(10, "notes.pdf", "application/pdf"), say("x"))).status).toBe(400);
    expect((await handleTranscribe(audio(MAX_AUDIO_BYTES + 1), say("x"))).status).toBe(413);
    expect((await handleTranscribe(audio(), say("x", 20 * 60))).status).toBe(413);
    expect((await handleTranscribe(audio(), say("   "))).status).toBe(422);
    expect((await handleTranscribe(audio(), { transcriber: createFakeTranscriber(null) })).status).toBe(502);
  });
  it("a browser recording without an extension (audio/webm) is accepted", async () => {
    expect((await handleTranscribe(audio(100, "blob", "audio/webm;codecs=opus"), say("ok"))).status).toBe(200);
  });
});

describe("Groq transcriber", () => {
  it("sends multipart with the model and a Roman-script prompt; reads text + duration", async () => {
    let sent: { url: string; init: RequestInit } | null = null;
    const fake = (async (url: string, init: RequestInit) => {
      sent = { url, init };
      return new Response(JSON.stringify({ text: " budget 30k tak ", duration: 12.5 }), { status: 200 });
    }) as unknown as typeof fetch;
    const t = await createGroqTranscriber("test-key", fake).transcribe(audio(), "call.m4a");
    expect(t).toEqual({ text: "budget 30k tak", seconds: 12.5 });
    const form = sent!.init.body as FormData;
    expect(form.get("model")).toBe(GROQ_MODEL);
    expect(String(form.get("prompt"))).toMatch(/Roman script/);
    expect((sent!.init.headers as Record<string, string>).Authorization).toBe("Bearer test-key");
  });
  it("an error status → null (the route says 'couldn't turn this into text')", async () => {
    const fake = (async () => new Response("nope", { status: 429 })) as unknown as typeof fetch;
    expect(await createGroqTranscriber("k", fake).transcribe(audio(), "a.mp3")).toBeNull();
  });
});

describe("call origin", () => {
  const call = "ok so 5 page website for the bakery, budget 30k, launch by 20 January, 2 revisions theek hai";
  it("review is marked as a call and the readback says 'agreed on the call'", () => {
    const r = buildReview({ request: call, origin: "call" });
    expect(r.origin).toBe("call");
    expect(buildReadback(r)).toMatch(/^\*Here's what we agreed on the call:\*/);
    expect(buildReadback(r, { tone: "hinglish" })).toContain("Call pe yeh tay hua");
    expect(buildReadback(r, { format: "email" })).toContain("Thanks for the call!");
    expect(buildReadback(buildReview({ request: call }))).toMatch(/^\*What I heard:\*/);
  });
  it("API: calls may be up to 20,000 characters; typed messages stay at 4,000", async () => {
    const long = `${call}. `.repeat(80); // ~8,000 chars
    const deps = { extractor: createFakeExtractor(null) };
    expect((await handleReview({ mode: "request", request: long }, deps)).status).toBe(413);
    const r = await handleReview({ mode: "request", request: long, origin: "call" }, deps);
    expect(r.status).toBe(200);
    expect(((r.body as { review: Review }).review).origin).toBe("call");
  });
  it("the AI is told it's a call transcript", async () => {
    let opts: unknown;
    const extractor = createFakeExtractor((_t, o) => { opts = o; return []; });
    await handleReview({ mode: "request", request: call, origin: "call" }, { extractor });
    expect(opts).toEqual({ call: true });
  });
});

describe("saved call sample", () => {
  it("returns instantly as 'saved', marked as a call, every quote found", async () => {
    const { SAVED_CALL_SAMPLE } = await import("@/lib/ai/samples");
    const r = await handleReview({ mode: "request", request: SAVED_CALL_SAMPLE.request, origin: "call" }, { extractor: null });
    const body = r.body as { review: Review; ai: string };
    expect(body.ai).toBe("saved");
    expect(body.review.origin).toBe("call");
    expect(body.review.dropped).toEqual([]);
    expect(body.review.items.filter((i) => i.label === "confirmed").length).toBeGreaterThanOrEqual(7);
    expect(body.review.questions.some((q) => q.slot === "scope")).toBe(true); // "maybe a blog later" stays open
  });
});
