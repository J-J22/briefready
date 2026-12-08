// Sentences NOT in the accuracy set, written after the who-provides / hosting / brand patterns were
// added, to check they generalise and don't confirm things the client didn't say.
import { describe, expect, it } from "vitest";
import { buildReview } from "@/lib/engine/review";

const confirmed = (text: string) =>
  Object.fromEntries(buildReview({ request: text }).items.filter((i) => i.label === "confirmed" && i.slot).map((i) => [i.slot, i.quote?.text]));

describe("code facts on fresh sentences", () => {
  it.each([
    ["I'll send the text and photos by Monday", { content: "I'll send the text and photos", deadline: "by Monday" }],
    ["we will provide all the content", { content: "we will provide all the content" }],
    ["photos hum bhej denge", { content: "photos hum bhej denge" }],
    ["we already have a domain and hosting on GoDaddy", { hosting: "we already have a domain and hosting" }],
    ["deployment will be handled by our IT team", { hosting: "deployment will be handled by our IT team" }],
    ["Need it in 10 working days", { deadline: "10 working days" }],
    ["refine 3-4 key screens", { pages: "3-4 key screens" }],
    ["need 10 instagram posts and 2 reels", { pages: "10 instagram posts" }],
  ])("finds: %s", (text, want) => {
    expect(confirmed(text)).toMatchObject(want);
  });

  it.each([
    "We'll give you feedback after each draft",
    "can you send me the photos?",
    "We have a domain in mind but nothing bought",
    "I have the logo idea in my head",
    "Do you have a logo template?",
    "budget is flexible, maybe around 5-6k",
    "I'll send some photos later",
  ])("confirms nothing: %s", (text) => {
    expect(confirmed(text)).toEqual({});
  });
});

describe("Q40: changes in a client's reply", () => {
  it.each([
    ["I want the product 5 days before diwali", { deadline: "5 days before diwali" }],
    ["diwali se 5 din pehle chahiye", { deadline: "diwali se 5 din pehle" }],
    ["I have changed the budget to 25k", { budget: "budget to 25k" }],
    ["budget badha ke 25k kar do", { budget: "budget badha ke 25k" }],
  ])("finds: %s", (text, want) => {
    expect(confirmed(text)).toMatchObject(want);
  });
  it("a reply that changes settled points offers corrections with the new words", async () => {
    const { findCorrections } = await import("@/lib/engine/review");
    const r = buildReview({ request: "website chahiye, budget 20k tak, diwali se pehle" });
    const cs = findCorrections(r, "I have changed the budget to 25k but I want the product 5 days before diwali");
    expect(cs.map((c) => [c.slot, c.quote.text])).toEqual([["budget", "budget to 25k"], ["deadline", "5 days before diwali"]]);
  });
});
