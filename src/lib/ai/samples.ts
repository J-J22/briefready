// Saved Claude results for the 3 demo samples and the call demo (from a real run on 5 Dec 2026, plus one invented
// claim per sample that the quote check must drop, so the demo shows the gate working).
// Using these costs 0 tokens and keeps the demo working even if the network or API is down.
// The response says "saved" so the screen can label them honestly.

import type { AiItem } from "@/lib/engine/review";

export const SAVED_SAMPLES: { request: string; items: AiItem[]; replyItems?: { reply: string; items: AiItem[] } }[] = [
  {
    request: "Build a modern website quickly",
    items: [
      { slot: null, claim: "Deliverable: a website", quote: "website" },
      { slot: "pages", claim: "5 pages", quote: "five pages" }, // invented: dropped by the gate
    ],
    replyItems: {
      reply: "We need it live before 20 March for our launch event. Budget around 40k. I'll send the text and photos.",
      items: [
        { slot: "deadline", claim: "Live before 20 March, for a launch event", quote: "live before 20 March for our launch event" },
        { slot: "budget", claim: "Budget around ₹40,000", quote: "Budget around 40k" },
        { slot: "content", claim: "Client sends the text and photos", quote: "I'll send the text and photos" },
      ],
    },
  },
  {
    request: "bhai ek website chahiye apne cafe ke liye, modern sa, menu aur photos daalne hai, budget 20k tak, jaldi chahiye diwali se pehle",
    items: [
      { slot: null, claim: "A website for a cafe, showing the menu and photos", quote: "website chahiye apne cafe ke liye" },
      { slot: "budget", claim: "Budget up to ₹20,000", quote: "budget 20k tak" },
      { slot: "deadline", claim: "Before Diwali", quote: "diwali se pehle" },
    ],
    replyItems: {
      reply: "menu ka text aur photos main bhej dunga. 2 rounds of changes theek hai. domain already hai humare paas.",
      items: [
        { slot: "content", claim: "Client sends the menu text and photos", quote: "menu ka text aur photos main bhej dunga" },
        { slot: "revisions", claim: "2 rounds of changes", quote: "2 rounds of changes" },
        { slot: "hosting", claim: "Client already owns the domain", quote: "domain already hai humare paas" },
      ],
    },
  },
  {
    request: "I am looking for a logo designer. The logo will be simple & minimal. Please send me the design that you worked on. Budget: $50.",
    items: [
      { slot: null, claim: "Deliverable: a logo design", quote: "logo designer" },
      { slot: "budget", claim: "Budget: $50", quote: "Budget: $50" },
      { slot: "pages", claim: "Delivered as SVG + PNG", quote: "SVG and PNG files" }, // invented: dropped
    ],
    replyItems: {
      reply: "Final files as PNG and SVG please. 3 revisions max. Need it by 10 days.",
      items: [
        { slot: "pages", claim: "Final files as PNG and SVG", quote: "Final files as PNG and SVG" },
        { slot: "revisions", claim: "3 revisions max", quote: "3 revisions max" },
        { slot: "deadline", claim: "Within 10 days", quote: "Need it by 10 days" },
      ],
    },
  },
];

const norm = (t: string) => t.trim().replace(/\s+/g, " ").toLowerCase();

/** Call recording demo (kept out of SAVED_SAMPLES, which maps one-to-one to the message sample buttons). */
export const SAVED_CALL_SAMPLE: { request: string; items: AiItem[] } = {
    // Call recording sample (transcript of a recap call). Saved from a real Claude run on 8 Dec 2026
    // with origin "call"; send it with { origin: "call" } so the recap says "agreed on the call".
    request: "Okay so just to recap, you need a five page website for the bakery, home, menu, about, gallery and contact. You'll send the photos and the menu text this week. Budget we said thirty thousand, half upfront. Two rounds of changes. Launch before the twentieth of January. Hmm, and maybe a blog later, we'll see. Your partner Priya approves the final design, right? Yes, Priya.",
    items: [
      { slot: null, claim: "A website for a bakery", quote: "five page website for the bakery" },
      { slot: "pages", claim: "Five pages: home, menu, about, gallery and contact", quote: "five page website for the bakery, home, menu, about, gallery and contact" },
      { slot: "content", claim: "Client sends the photos and menu text this week", quote: "You'll send the photos and the menu text this week" },
      { slot: "budget", claim: "Budget of ₹30,000, half upfront", quote: "Budget we said thirty thousand, half upfront" },
      { slot: "revisions", claim: "Two rounds of changes", quote: "Two rounds of changes" },
      { slot: "deadline", claim: "Launch before 20 January", quote: "Launch before the twentieth of January" },
      { slot: "approver", claim: "Priya approves the final design", quote: "Your partner Priya approves the final design" },
    ],
  };

export function findSavedRequest(request: string): AiItem[] | undefined {
  return [...SAVED_SAMPLES, SAVED_CALL_SAMPLE].find((s) => norm(s.request) === norm(request))?.items;
}

export function findSavedReply(request: string, reply: string): AiItem[] | undefined {
  const s = SAVED_SAMPLES.find((x) => norm(x.request) === norm(request));
  return s?.replyItems && norm(s.replyItems.reply) === norm(reply) ? s.replyItems.items : undefined;
}
