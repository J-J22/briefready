// Step 7 of the rules engine: the message the freelancer sends back ("readback").
//
// Built only from what is settled: the client's confirmed words, the freelancer's own choices
// (labelled as assumptions), a "not included" line and the ticked questions. Short on purpose,
// so WhatsApp doesn't hide it behind "Read more".

import type { Review } from "@/lib/types";
import { openDecisions } from "./review";

export type ReadbackFormat = "whatsapp" | "email" | "markdown" | "plain";
export type Lang = "en" | "hi";

export const DEFAULT_NOT_INCLUDED = "writing the page text, photos, logo design, SEO, hosting";

const T = {
  en: {
    heard: "What I heard:", fallback: "you'd like this built.",
    assumed: "I've assumed (tell me if not):", notIncluded: "Not included unless you say so:",
    confirm: "Before I quote, could you confirm:",
    yes: (b: (s: string) => string) => `Reply ${b("YES")} if this matches what you meant, or tell me what to change.`,
    hello: "Hi,\n\nThanks for your message. Before I send a quote, here is what I understood.\n\n", bye: "\n\nThanks!",
  },
  hi: {
    heard: "Maine yeh samjha:", fallback: "aapko yeh project chahiye.",
    assumed: "Maine maan liya (galat ho toh batao):", notIncluded: "Abhi included nahi (jab tak aap na bolo):",
    confirm: "Quote se pehle confirm kar do:",
    yes: (b: (s: string) => string) => `Sab sahi hai toh ${b("YES")} reply kar do, warna batao kya change karna hai.`,
    hello: "Hi,\n\nMessage ke liye thanks. Quote bhejne se pehle, maine yeh samjha:\n\n", bye: "\n\nThanks!",
  },
};

export function buildReadback(
  review: Review,
  opts: { lang?: Lang; format?: ReadbackFormat; notIncluded?: string } = {},
): string {
  const lang = opts.lang ?? "en";
  const format = opts.format ?? "whatsapp";
  const t = T[lang];
  const b = (s: string) => (format === "whatsapp" ? `*${s}*` : format === "markdown" ? `**${s}**` : s);

  const confirmed = review.items
    .filter((i) => i.label === "confirmed" && i.quote?.source !== "user" && i.claim)
    .map((i) => i.claim.replace(/^Deliverable:\s*/i, ""));
  const assumed = review.items
    .filter((i) => i.label === "confirmed" && i.quote?.source === "user")
    .map((i) => i.claim);
  const openSlots = new Set(openDecisions(review.items).map((i) => i.slot));
  const questions = review.questions.filter((q) => q.included && openSlots.has(q.slot));

  let out = format === "email" ? t.hello : "";
  out += `${b(t.heard)} ${confirmed.length ? confirmed.join("; ") : t.fallback}\n`;
  if (assumed.length) out += `${b(t.assumed)} ${assumed.join("; ")}\n`;
  out += `${b(t.notIncluded)} ${opts.notIncluded ?? DEFAULT_NOT_INCLUDED}\n`;
  if (questions.length) {
    out += `\n${b(t.confirm)}\n`;
    questions.forEach((q, i) => (out += `${i + 1}. ${q.text[lang]}\n`));
  }
  out += `\n${t.yes(b)}`;
  if (format === "email") out += t.bye;
  return out;
}
