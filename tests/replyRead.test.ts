// What a client's free-text reply changes: new amounts and dates, a plain "YES", and the rest.

import { describe, expect, it } from "vitest";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { PROJECT_TYPES, slotFor } from "@/lib/engine/projectTypes";
import { applyReply, buildReview } from "@/lib/engine/review";
import { SLOTS } from "@/lib/engine/slots";
import type { ProjectType, SlotId } from "@/lib/types";
import { agreedIn, changesIn, pendingIn, unreadIn, type Change } from "@/components/replyRead";
import { NO_CHOICES, applyChoices, askedQuestions } from "@/components/view";

const cafe = buildReview({ request: SAVED_SAMPLES[1].request, aiItems: SAVED_SAMPLES[1].items }); // budget 20k tak, diwali se pehle
const asked = askedQuestions(cafe).map((q) => q.slot);
const read = (text: string, review = cafe) => Object.fromEntries(changesIn(applyReply(review, text), text).map((c) => [c.slot, c.to]));
const rest = (text: string) => {
  const r = applyReply(cafe, text);
  return unreadIn(r, text, changesIn(r, text)).map((u) => u.text);
};
const saved = (text: string, list: Change[]) => list.map((c) => ({ slot: c.slot, text, claim: c.to, quote: c.quote.text }));

describe("changes to settled points", () => {
  it("reads Naman's test reply: new budget and an earlier date", () => {
    const text = "I have changed the budget to 25k but I want the product 5 days before diwali";
    expect(read(text)).toEqual({ budget: "Budget: ₹25,000", deadline: "Deadline: 5 days before diwali" });
    expect(rest(text)).toEqual([]);
  });

  it.each([
    ["budget is 25k now", "₹25,000"], ["the budget is 25k, not 20k", "₹25,000"], ["not 20k, make it 25k", "₹25,000"], ["I can pay 25k", "₹25,000"],
    ["budget badha ke 25k kar do", "₹25,000"], ["20k se 25k kar do", "₹25,000"], ["increase it from 20k to 25k", "₹25,000"], ["20k nahi 25k", "₹25,000"],
    ["budget ₹25,000 final", "₹25,000"], ["budget is now 25000", "₹25,000"], ["budget kam karke 15k", "₹15,000"], ["25-30k budget", "₹25,000–₹30,000"], ["budget 25 hazaar", "₹25,000"],
  ])("budget: %s", (text, amount) => expect(read(text).budget).toBe(`Budget: ${amount}`));
  it("a limit stays a limit, and dollars stay dollars", () => {
    expect(read("budget 25k tak kar do").budget).toBe("Budget up to ₹25,000");
    expect(read("budget is $400 now").budget).toBe("Budget: $400");
  });

  it.each([
    "budget 20k hi hai", "budget is ₹20,000", "we have 50k followers", "I paid 5k advance for the domain", "increase the budget by 5k", "5k extra de dunga",
    "I will send 25 photos", "need 5000 words", "call me at 5", "domain 800 ka hai",
  ])("not a new budget: %s", (text) => expect(read(text).budget).toBeUndefined());

  it.each([
    ["diwali se 5 din pehle chahiye", "diwali se 5 din pehle"], ["need it a week before Diwali", "a week before Diwali"], ["deadline is 15 January now", "15 January"],
    ["need it before christmas instead", "before christmas"], ["launch by next Friday", "by next Friday"], ["3 hafte mein chahiye", "3 hafte mein"], ["diwali ke baad chalega", "diwali ke baad"],
  ])("deadline: %s", (text, date) => expect(read(text).deadline).toBe(`Deadline: ${date}`));

  it.each(["diwali se pehle hi chahiye", "yes before Diwali", "I'll send the photos in 2 days", "not before christmas"])(
    "not a new deadline: %s", (text) => expect(read(text).deadline).toBeUndefined());

  it("keeps '5 days' when the deadline was still open", () => {
    const text = "i want it 5 days before diwali";
    const r = applyReply(buildReview({ request: "website chahiye" }), text);
    expect(r.items.find((i) => i.slot === "deadline")!.quote!.text).toBe("5 days before diwali");
    expect(changesIn(r, text)).toEqual([]);
  });

  it("applied changes quote the reply, keep one copy of it, and can be undone", () => {
    const text = "I have changed the budget to 25k but I want the product 5 days before diwali";
    const r = applyReply(cafe, text);
    const done = applyChoices(r, { ...NO_CHOICES, corrections: saved(text, changesIn(r, text)) });
    expect(done.replies).toEqual([text]);
    for (const slot of ["budget", "deadline"]) {
      const q = done.items.find((i) => i.slot === slot)!.quote!;
      expect(q).toMatchObject({ source: "reply", reply: 0 });
      expect(text.slice(q.start, q.end)).toBe(q.text);
    }
    expect(changesIn(done, text)).toEqual([]);
    expect(applyChoices(r, NO_CHOICES).items.find((i) => i.slot === "budget")!.claim).toBe("Budget up to ₹20,000");
  });

  it("never shows words the client didn't write", () => {
    const r = applyReply(cafe, "ok");
    expect(applyChoices(r, { ...NO_CHOICES, corrections: [{ slot: "budget", text: "ok", claim: "Budget: 90k", quote: "90k" }] })).toMatchObject({ items: r.items });
  });
});

it("'we can do revisions' isn't two revisions", () => expect(read("sure we can do revisions later").revisions).toBeUndefined());

describe("a plain yes", () => {
  const yes = (text: string, a = asked) => agreedIn(applyReply(cafe, text), text, a).map((c) => c.slot);

  it.each(["YES", "yes", "Yes, go ahead", "ok done", "haan sab theek hai", "bhai haan", "all good", "theek hai"])("%s settles every suggestion that was asked", (t) => {
    expect(yes(t)).toEqual(asked);
  });
  it.each(["ok let me think", "haan sochke batata hu", "ok will check with my partner", "no", "nahi", "what do you mean?", "yesterday I was busy"])("%s settles nothing", (t) => {
    expect(yes(t)).toEqual([]);
  });
  it("numbered answers settle only those questions", () => {
    expect(yes("1. yes 2. no 3. yes")).toEqual([asked[0], asked[2]]);
  });
  it("never settles a question that wasn't in the message", () => {
    expect(yes("YES", [])).toEqual([]);
    expect(yes("YES", asked.slice(0, 2))).toEqual(asked.slice(0, 2));
  });
  it("a later reply in the client's own words wins over an earlier yes", () => {
    const one = applyReply(cafe, "YES");
    const agreed = saved("YES", agreedIn(one, "YES", ["revisions"]));
    const claim = (r: typeof one) => applyChoices(r, { ...NO_CHOICES, corrections: agreed }).items.find((i) => i.slot === "revisions")!.claim;
    expect(claim(one)).toBe("2 rounds of changes");
    expect(claim(applyReply(one, "actually 3 rounds of changes"))).toBe("3 rounds of changes");
  });
  it("only agrees to what the question suggests, for every project type", () => {
    for (const type of Object.keys(PROJECT_TYPES) as ProjectType[]) {
      const r = applyReply(buildReview({ request: "need some work done", projectType: type }), "YES");
      const got = Object.fromEntries(agreedIn(r, "YES", SLOTS.map((s) => s.id)).map((c) => [c.slot, c.to]));
      expect(got.budget).toBeUndefined(); // a choice of three ranges: yes isn't an answer
      for (const [slot, claim] of Object.entries(got)) {
        const n = /\d+/.exec(claim)?.[0];
        if (n) expect(slotFor(type, slot as SlotId).question.formal.withDefault + slotFor(type, slot as SlotId).question.casual.withDefault).toContain(n);
      }
    }
  });
});

describe("changes nobody applied yet", () => {
  const two = applyReply(applyReply(cafe, "budget can go to 45k"), "I will send the photos");
  it("stay on offer after a second reply", () => expect(pendingIn(two).map((c) => c.to)).toContain("Budget: ₹45,000"));
  it("only the newest amount is offered, and applying it clears both", () => {
    const r = applyReply(two, "make it 50k");
    const budget = pendingIn(r).filter((c) => c.slot === "budget");
    expect(budget.map((c) => c.to)).toEqual(["Budget: ₹50,000"]);
    const done = applyChoices(r, { ...NO_CHOICES, corrections: saved("make it 50k", budget) });
    expect(pendingIn(done).filter((c) => c.slot === "budget")).toEqual([]);
  });
});

describe("what's left over", () => {
  it.each([
    ["I also want online booking", ["I also want online booking"]],
    ["yes but add a blog too", ["add a blog too"]],
    ["budget 25k. Can you also make a logo?", ["Can you also make a logo"]],
    ["YES", []], ["ok thank you so much", []], ["haan sab theek hai", []],
  ])("%s", (text, left) => expect(rest(text)).toEqual(left));
});
