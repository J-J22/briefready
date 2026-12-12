import { describe, expect, it } from "vitest";
import { createFakeTranscriber, createGroqTranscriber, GROQ_MODEL_INDIC } from "@/lib/ai/transcribe";
import type { Explainer } from "@/lib/ai/explain";
import { explainDeal } from "@/lib/api/handleExplain";
import { agreedText } from "@/lib/engine/call";
import { findCodeFacts } from "@/lib/engine/codeFacts";
import { demoJourney } from "@/lib/engine/demo";
import { clientLanguage, linesOf, lineOk, NOTE } from "@/lib/engine/explain";
import { asciiDigits, numbersAgree, numbersIn } from "@/lib/engine/indic";
import { detectProjectType } from "@/lib/engine/projectTypes";
import { buildReview, type AiItem } from "@/lib/engine/review";
import { handleTranscribe } from "@/lib/api/handleTranscribe";
import { createDeal } from "@/lib/api/handleDeals";
import { createMemoryStore } from "@/lib/server/store";

const deal = demoJourney(new Date("2026-12-12")).flatMap((s) => ("deal" in s && s.deal ? [s.deal] : []))[0];

describe("messages in Indian scripts", () => {
  it.each([
    ["Hindi", "बजट 30,000 रुपये तक है। 5 पेज की वेबसाइट, 20 जनवरी से पहले", "up to ₹30,000", "5 pages", "20 January"],
    ["Bengali digits", "বাজেট ৩০,০০০ টাকা পর্যন্ত। ৫ পাতার ওয়েবসাইট, ২০ জানুয়ারির আগে", "up to ₹30,000", "5 pages", "20 January"],
    ["Tamil", "5 பக்க இணையதளம். பட்ஜெட் 30 ஆயிரம் ரூபாய் வரை. ஜனவரி 20க்கு முன்", "up to ₹30,000", "5 pages", "20 January"],
    ["Marathi", "5 पानांची वेबसाइट, बजेट 2 लाख, 20 जानेवारीच्या आधी", "₹2,00,000", "5 pages", "20 January"],
  ])("finds the plain facts without the AI: %s", (_, text, budget, pages, date) => {
    const facts = findCodeFacts(text);
    expect(facts.find((f) => f.slot === "budget")?.claim).toContain(budget);
    expect(facts.find((f) => f.slot === "pages")?.claim).toBe(pages);
    expect(facts.find((f) => f.slot === "deadline")?.claim).toContain(date);
    for (const f of facts) expect(text.slice(f.start, f.end)).toBe(f.text);
  });

  it("a vague word is never an answer; the project type is read too", () => {
    const r = buildReview({ request: "मुझे एक मॉडर्न लोगो चाहिए, जल्दी" });
    expect(r.projectType).toBe("branding");
    expect(r.items.filter((i) => i.label === "unclear").map((i) => i.quote?.text)).toEqual(expect.arrayContaining(["मॉडर्न", "जल्दी"]));
    expect(detectProjectType("எனக்கு ஒரு இணையதளம் வேண்டும்")).toBe("website");
  });

  it("numbers: every script's digits and thousand/lakh words; a wrong number is not Confirmed", () => {
    expect(asciiDigits("३०,০৫௭")).toBe("30,057");
    expect(numbersIn("30 हजार, 2 लाख")).toEqual([30000, 200000]);
    expect(numbersAgree("Budget up to ₹30,000", "बजट 30 हजार तक")).toBe(true);
    expect(numbersAgree("Budget up to ₹3,00,000", "बजट 30 हजार तक")).toBe(false);
    expect(numbersAgree("Budget ₹30,000", "बजट तीस हजार")).toBe(true); // said in words: can't be compared
    const request = "बजट 30 हजार तक है";
    const ai = (claim: string) => buildReview({ request, aiItems: [{ slot: "budget", claim, quote: request } satisfies AiItem] }).items.find((i) => i.slot === "budget");
    expect(ai("Budget up to ₹30,000")?.label).toBe("confirmed");
    expect(ai("Budget up to ₹3,00,000")).toMatchObject({ label: "unclear", claim: "" });
  });

  it("on calls, yes and no are understood in other languages", () => {
    expect(agreedText("Freelancer: பட்ஜெட் 30,000\nClient: சரி")).toContain("30,000");
    expect(agreedText("Freelancer: பட்ஜெட் 30,000\nClient: சரி, ஆனா அது அதிகம்")).not.toContain("30,000");
  });
});

describe("speech", () => {
  it("a picked language goes to the bigger model, without the Hinglish style prompt", async () => {
    let sent: FormData | null = null;
    const fake = (async (_: unknown, init: RequestInit) => { sent = init.body as FormData; return Response.json({ text: "சரி", duration: 2 }); }) as typeof fetch;
    await createGroqTranscriber("k", fake).transcribe(new Blob(["x"]), "a.wav", "ta");
    expect([sent!.get("language"), sent!.get("model"), sent!.get("prompt")]).toEqual(["ta", GROQ_MODEL_INDIC, null]);
  });
  it("an unknown language is ignored", async () => {
    let got: unknown = "unset";
    const t = { ...createFakeTranscriber(null), transcribe: async (_f: Blob, _n: string, lang?: string) => { got = lang; return { text: "hi", seconds: 1 }; } };
    await handleTranscribe(new File(["x"], "a.wav"), { transcriber: t }, "xx");
    expect(got).toBeUndefined();
  });
});

describe("the agreement in the client's language", () => {
  const en = { n: 4, question: "How much?", plain: "Rohit pays ₹20,000 in two parts, within 15 days." };
  const q = "कितना पैसा लगेगा?", names = ["Rohit"];
  it.each([
    ["right", "Rohit 2 हिस्सों में ₹20,000 देंगे, 15 दिनों के अंदर।", true],
    ["Hindi digits", "Rohit दो हिस्सों में ₹२०,००० देंगे, १५ दिनों के अंदर।", true],
    ["amount changed", "Rohit 2 हिस्सों में ₹2,000 देंगे, 15 दिनों के अंदर।", false],
    ["days lost", "Rohit 2 हिस्सों में ₹20,000 देंगे।", false],
    ["number added", "Rohit 2 हिस्सों में ₹20,000 देंगे, 15 दिनों के अंदर, 18% ब्याज।", false],
    ["name lost", "ग्राहक 2 हिस्सों में ₹20,000 देंगे, 15 दिनों के अंदर।", false],
    ["not translated", "Rohit pays ₹20,000 in two parts, within 15 days.", false],
    ["markup", "Rohit <b>2</b> हिस्सों में ₹20,000 देंगे, 15 दिनों के अंदर।", false],
  ])("checks each line: %s", (_, plain, ok) => {
    expect(lineOk(en, { question: q, plain }, "hi", names)).toBe(ok);
  });

  it("offers the language the client wrote in, then the browser's", () => {
    const wrote = (text: string) => ({ ...deal, d: [{ ...deal.d[0], q: text }], a: [] });
    expect(clientLanguage(wrote("5 பக்க இணையதளம் வேண்டும்"), "en-IN,hi;q=0.9")).toBe("ta");
    expect(clientLanguage(wrote("मला वेबसाइट हवी आहे"), "mr-IN,mr;q=0.9,en;q=0.8")).toBe("mr");
    expect(clientLanguage(wrote("need a website"), "en-IN,hi;q=0.9")).toBe("hi");
    expect(clientLanguage(wrote("need a website"), "en-US,en;q=0.9")).toBeNull();
  });

  it("translates once, then reads it from the store; failed lines are reported", async () => {
    const store = createMemoryStore();
    const made = await createDeal({ deal }, store);
    const id = (made.body as unknown as { id: string }).id;
    let calls = 0;
    const explainer: Explainer = { explain: async (lines) => { calls++; return lines.filter((l) => l.n !== 4); } };
    const first = await explainDeal(id, { lang: "hi" }, store, explainer);
    expect(first).toMatchObject({ status: 200, body: { lang: "hi", missing: [4] } });
    await explainDeal(id, { lang: "hi" }, store, explainer);
    expect(calls).toBe(1);
    expect((await explainDeal(id, { lang: "fr" }, store, explainer)).status).toBe(400);
    expect((await explainDeal("nope", { lang: "hi" }, store, explainer)).status).toBe(404);
    expect((await explainDeal(id, { lang: "ta" }, store, { explain: async () => null })).status).toBe(502);
    expect((await explainDeal(id, { lang: "ta" }, store, explainer, async () => true)).status).toBe(429);
    expect(linesOf(deal)[0]).toEqual(NOTE);
  });
});
