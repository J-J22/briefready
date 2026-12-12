import { describe, expect, it } from "vitest";
import { agreedText, buildScript, clientText, isLabelled, swapSpeakers, type Speaker } from "@/lib/engine/call";
import { buildReview } from "@/lib/engine/review";
import { cutPieces, encodeWav, isSilent } from "@/lib/audio/pcm";
import { AudioError, transcribeSamples, type Deps, type Sent } from "@/lib/audio/longCall";
import { createGroqTranscriber, spokenLines } from "@/lib/ai/transcribe";
import { createClaudeLabeller, fillSpeakers } from "@/lib/ai/speakers";
import { handleSpeakers } from "@/lib/api/handleSpeakers";
import { userMessage } from "@/lib/ai/prompt";

const RATE = 100; // tiny fake sample rate keeps tests fast
function tone(seconds: number, quietAt: number[] = []): Float32Array {
  const s = new Float32Array(seconds * RATE).map((_, i) => (i % 2 ? 0.5 : -0.5));
  for (const q of quietAt) s.fill(0, (q - 1) * RATE, (q + 1) * RATE);
  return s;
}

describe("cutting a long recording", () => {
  it("cuts at the pauses, loses nothing, stays under the limit", () => {
    const s = tone(300, [105, 210]);
    const p = cutPieces(s, RATE);
    expect(p[0].from).toBe(0);
    expect(p.at(-1)!.to).toBe(s.length);
    p.slice(1).forEach((x, i) => expect(x.from).toBe(p[i].to));
    p.forEach((x) => expect((x.to - x.from) / RATE).toBeLessThanOrEqual(115));
    expect(Math.abs(p[0].to / RATE - 105)).toBeLessThanOrEqual(1);
    expect(Math.abs(p[1].to / RATE - 210)).toBeLessThanOrEqual(1);
    expect(cutPieces(tone(60), RATE)).toHaveLength(1);
  });
  it("a full piece fits the 4 MB upload; the WAV header is right; silence is noticed", () => {
    expect(44 + 115 * 16_000 * 2).toBeLessThan(4 * 1024 * 1024);
    const wav = encodeWav(new Float32Array([0, 1, -1]));
    expect(wav.byteLength).toBe(50);
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe("RIFF");
    expect(new DataView(wav).getInt16(48, true)).toBe(-32768);
    expect(isSilent(new Float32Array(500), { from: 0, to: 500 }, RATE)).toBe(true);
    expect(isSilent(tone(5), { from: 0, to: 500 }, RATE)).toBe(false);
  });
});

describe("transcribing piece by piece", () => {
  const run = (answers: (n: number, attempt: number) => Sent, speakers: Speaker[] | null = null, s = tone(300, [105, 210])) => {
    const tries: number[] = [], waits: number[] = [], stages: string[] = [];
    const deps: Deps = {
      async send(_w, n) { tries.push(n); return answers(n, tries.filter((x) => x === n).length); },
      async speakers() { return speakers; },
      async sleep(ms) { waits.push(ms); },
    };
    return { tries, waits, stages, result: transcribeSamples(s, deps, { rate: RATE, onProgress: (p) => stages.push(p.stage === "transcribing" ? `${p.done}/${p.total}` : p.stage) }) };
  };
  const down: Sent = { ok: false, retry: true, error: "busy" };

  it("joins the parts in order, with labels and progress", async () => {
    const r = run((n) => ({ ok: true, lines: [`part ${n}, call me on 98765 43210`] }), ["client", "freelancer", "client"]);
    expect(await r.result).toEqual({ text: "Client: part 0, call me on [phone]\nFreelancer: part 1, call me on [phone]\nClient: part 2, call me on [phone]", labelled: true, missing: [] });
    expect(r.stages).toEqual(["0/3", "1/3", "2/3", "speakers"]);
  });
  it("tries a failed part again", async () => {
    const r = run((n, t) => (n === 1 && t < 3 ? down : { ok: true, lines: [`p${n}`] }));
    expect(await r.result).toMatchObject({ text: "p0 p1 p2", labelled: false, missing: [] });
    expect(r.waits).toEqual([3000, 10000]);
  });
  it("says which minutes are missing instead of hiding it", async () => {
    const got = await run((n) => (n === 1 ? down : { ok: true, lines: [`p${n}`] })).result;
    expect(got.text).toBe("p0 p2");
    expect(got.missing).toHaveLength(1);
    expect(got.missing[0]).toMatch(/^1:4\d to 3:\d\d$/);
  });
  it("service down: stops after two parts; nothing at all → a clear error", async () => {
    const r = run(() => down, null, tone(600));
    await expect(r.result).rejects.toThrow(new AudioError("busy"));
    expect(new Set(r.tries).size).toBe(2);
    await expect(run(() => ({ ok: true, lines: [] })).result).rejects.toThrow("No speech");
  });
});

describe("what Whisper makes up", () => {
  it("drops silence, our own prompt read back, and loops; keeps real short lines", () => {
    expect(spokenLines([
      { text: " Budget 30k tak", no_speech_prob: 0.1, avg_logprob: -0.2 },
      { text: "haan bhai, website chahiye, budget 30k tak", no_speech_prob: 0.2, avg_logprob: -0.3 },
      { text: "Thank you.", no_speech_prob: 0.9, avg_logprob: -1.2 },
      { text: "ok" }, { text: "ok" }, { text: "Ok." }, { text: "ok" },
    ])).toEqual(["Budget 30k tak", "ok", "ok"]);
  });
  it("a question and its answer become two lines; Rs. and decimals don't split", () => {
    expect(spokenLines([{ text: "What budget? Around Rs. 20,000. Or 2.5 lakh." }])).toEqual(["What budget?", "Around Rs. 20,000.", "Or 2.5 lakh."]);
  });
  it("the transcriber returns the lines", async () => {
    const f = (async () => Response.json({ text: "x", duration: 3, segments: [{ text: " hello " }, { text: " there" }] })) as unknown as typeof fetch;
    expect(await createGroqTranscriber("k", f).transcribe(new Blob(["x"]), "a.wav")).toEqual({ text: "hello there", seconds: 3, lines: ["hello", "there"] });
  });
});

describe("who said what", () => {
  it("one speaker per line; skipped lines are unknown; nonsense → null", () => {
    expect(fillSpeakers([{ line: 3, who: "F" }, { line: 1, who: "C" }, { line: 99, who: "C" }, { line: 4, who: "unsure" }], 1, 4)).toEqual(["client", "unknown", "freelancer", "unknown"]);
    expect(fillSpeakers([{ line: 50, who: "C" }], 1, 3)).toBeNull();
  });
  it("a long call goes in batches; one failed batch is unknown, all failed is null", async () => {
    const make = (fail: (n: number) => boolean) => {
      let n = 0;
      return createClaudeLabeller({ beta: { messages: { parse: async (req: { messages: { content: string }[] }) => {
        if (fail(n++)) throw new Error("x");
        const first = Number(/<lines>\n(\d+)\./.exec(req.messages[0].content)![1]);
        return { stop_reason: "end_turn", usage: { input_tokens: 1, output_tokens: 1 }, parsed_output: { lines: [{ line: first, who: "C" }] } };
      } } } } as never);
    };
    const lines = Array.from({ length: 70 }, (_, i) => `line ${i}`);
    const r = await make((n) => n === 1).label(lines);
    expect(r).toHaveLength(70);
    expect([r![0], r![69]]).toEqual(["client", "unknown"]);
    expect(await make(() => true).label(lines)).toBeNull();
  });
  it("route logic: bad input, switched off, wrong length", async () => {
    expect((await handleSpeakers({ lines: ["a"] }, null)).status).toBe(400);
    expect((await handleSpeakers({ lines: ["a", "b"] }, null)).status).toBe(503);
    expect((await handleSpeakers({ lines: ["a", "b"] }, { label: async () => ["client"] })).status).toBe(503);
    expect((await handleSpeakers({ lines: ["a", "b"] }, { label: async () => ["client", "freelancer"] })).status).toBe(200);
  });
  it("turns: same speaker joined, one voice stays plain, swap", () => {
    const t = buildScript([{ text: "hi", speaker: "client" }, { text: "I need a site", speaker: "client" }, { text: "sure", speaker: "freelancer" }]);
    expect(t).toBe("Client: hi I need a site\nFreelancer: sure");
    expect(swapSpeakers(t)).toBe("Freelancer: hi I need a site\nClient: sure");
    expect(buildScript([{ text: "a", speaker: "client" }, { text: "b", speaker: "client" }])).toBe("a b");
    expect(isLabelled("Client: only me")).toBe(false);
  });
});

describe("a fact needs the client's yes", () => {
  const call = (last: string) => `Client: I need a website for my bakery\nFreelancer: So the budget is 45k and 3 revisions\nClient: ${last}`;
  const budget = (text: string, ai = true) => buildReview({ request: text, origin: "call", ...(ai ? { aiItems: [{ slot: "budget" as const, claim: "Budget ₹45,000", quote: "budget is 45k" }] } : {}) }).items.find((i) => i.slot === "budget")!;
  it("freelancer's words: confirmed after a yes, otherwise unclear", () => {
    for (const yes of ["Yes that works", "Haan theek hai", "hmm, ok done", "हाँ ठीक है"]) expect(budget(call(yes)).label, yes).toBe("confirmed");
    for (const no of ["I'll have to think", "ok but that is too much", "haan lekin zyada hai"]) {
      expect(budget(call(no)).label, no).toBe("unclear");
      expect(budget(call(no)).why).toContain("Only you said this");
    }
  });
  it("same without the AI: the code doesn't take the freelancer's number either", () => {
    expect(budget(call("Yes that works"), false).label).toBe("confirmed");
    expect(budget(call("I'll have to think"), false).label).toBe("missing");
  });
  it("the quote still points at the right words; blanks can't join two sentences", () => {
    const t = call("Yes that works"), q = budget(t).quote!;
    expect(t.slice(q.start, q.end)).toBe("budget is 45k");
    expect(agreedText(t)).toHaveLength(t.length);
    const split = "Client: I need a website\nFreelancer: hmm\nClient: for my bakery";
    expect(buildReview({ request: split, origin: "call", aiItems: [{ slot: null, claim: "x", quote: "a website for my bakery" }] }).dropped).toHaveLength(1);
  });
  it("the freelancer's vague words aren't the client's", () => {
    const t = "Freelancer: We make modern websites\nClient: I need a website for my bakery";
    expect(clientText(t)).not.toContain("modern");
    expect(buildReview({ request: t, origin: "call" }).items.some((i) => i.vagueWords?.includes("modern"))).toBe(false);
  });
  it("the AI is told about the labels only when there are any", () => {
    expect(userMessage(call("Yes"), undefined, true)).toContain("Each line starts with who spoke");
    expect(userMessage("just text", undefined, true)).toContain("no speaker names");
  });
  it("an hour of talk is checked quickly, without hundreds of leftovers", () => {
    const t = `${call("Yes that works")}\n` + "Client: we want something modern and simple for the shop next to the station\nFreelancer: I will note that down for later\n".repeat(480);
    const at = performance.now();
    const r = buildReview({ request: t, origin: "call", aiItems: [] });
    expect(performance.now() - at).toBeLessThan(1500);
    expect(r.notUsed).toEqual([]);
    expect(r.items.length).toBeLessThan(25);
  });
});
