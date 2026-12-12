// Step 7 of the rules engine: the message the freelancer sends back ("readback").
//
// Built only from what is settled: the client's confirmed words, the freelancer's own choices
// (labelled as assumptions), the "Not included" line for the project type and the ticked
// questions. Short on purpose, so chat apps don't hide it behind "Read more".

import type { QuestionStyle, Review, Tone } from "@/lib/types";
import { openDecisions, withoutAsked } from "./review";
import { slotFor } from "./projectTypes";
import { formatBudget } from "./codeFacts";
import { voice } from "./voice";

export type ReadbackFormat = "chat" | "email" | "markdown" | "plain";

const T: Record<Tone, {
  heard: string; heardCall: string; fallback: string; assumed: string; notIncluded: string; confirm: string; confirmCall: string;
  yes: (b: (s: string) => string) => string; hello: string; helloCall: string; bye: string;
}> = {
  formal: {
    heard: "Here is what I understood:", heardCall: "Here is what we agreed on the call:", fallback: "you would like this project built.",
    assumed: "My assumptions (please correct me if any are wrong):",
    notIncluded: "Not included unless you ask for it:",
    confirm: "Before I send a quote, could you please confirm:", confirmCall: "Before we start, could you please confirm:",
    yes: (b) => `If this matches what you have in mind, a quick ${b("YES")} is enough. Otherwise, let me know what to change.`,
    hello: "Hello,\n\nThank you for your message. Before I send a quote, I would like to confirm a few details.\n\n",
    helloCall: "Hello,\n\nThank you for the call. Here is a short summary so we are on the same page.\n\n",
    bye: "\n\nKind regards",
  },
  casual: {
    heard: "What I heard:", heardCall: "Here's what we agreed on the call:", fallback: "you'd like this built.",
    assumed: "I've assumed (tell me if not):", notIncluded: "Not included unless you say so:",
    confirm: "Before I quote, could you confirm:", confirmCall: "Before we start, could you confirm:",
    yes: (b) => `Reply ${b("YES")} if this matches what you meant, or tell me what to change.`,
    hello: "Hi,\n\nThanks for your message. Before I send a quote, here is what I understood.\n\n",
    helloCall: "Hi,\n\nThanks for the call! A quick recap so we're on the same page.\n\n",
    bye: "\n\nThanks!",
  },
  hinglish: {
    heard: "Maine yeh samjha:", heardCall: "Call pe yeh tay hua:", fallback: "aapko yeh project chahiye.",
    assumed: "Maine maan liya (galat ho toh batao):", notIncluded: "Abhi included nahi (jab tak aap na bolo):",
    confirm: "Quote se pehle confirm kar do:", confirmCall: "Shuru karne se pehle confirm kar do:",
    yes: (b) => `Sab sahi hai toh ${b("YES")} reply kar do, warna batao kya change karna hai.`,
    hello: "Hi,\n\nMessage ke liye thanks. Quote bhejne se pehle, maine yeh samjha:\n\n",
    helloCall: "Hi,\n\nCall ke liye thanks! Ek chhota recap, taaki dono same page pe rahein.\n\n",
    bye: "\n\nThanks!",
  },
};

/**
 * A brief line as plain words for the message: "Text and photos: Client sends…" → "Client sends…",
 * "What \"done\" means: Live on your domain" → "Done means live on your domain", "Budget: 25k" → "Budget ₹25,000".
 * Screens that show the reply line by line use this (then `voice(…, "freelancer")`) so they match the copy exactly.
 */
export function plainLine(review: Review, i: Review["items"][number]): string {
  const c = i.claim.replace(/^Deliverable:\s*/i, "");
  if (!i.slot) return c;
  const name = slotFor(review.projectType, i.slot).name;
  if (!c.startsWith(`${name}: `)) return c;
  const rest = c.slice(name.length + 2);
  if (i.slot === "done") return `Done means ${rest.charAt(0).toLowerCase()}${rest.slice(1)}`;
  if (i.slot === "budget") return `${name} ${formatBudget(rest)}`;
  if (i.slot === "deadline") return `${name}: ${rest}`;
  return rest;
}

/** The "Not included" line, minus topics that are still an open question (logo, hosting): never both. */
export function notIncludedFor(review: Review): string {
  const open = new Set(openDecisions(review.items).map((i) => i.slot));
  const drop: [string, RegExp][] = [["brand", /logo|brand/i], ["hosting", /hosting|domain/i]];
  return withoutAsked(review.notIncluded.split(/,\s*/), review).filter((x) => !drop.some(([slot, re]) => open.has(slot as never) && re.test(x))).join(", ") || review.notIncluded;
}

export function buildReadback(
  review: Review,
  opts: { tone?: Tone; style?: QuestionStyle; format?: ReadbackFormat; reasons?: boolean } = {},
): string {
  const tone = opts.tone ?? "casual";
  const style = opts.style ?? "withDefault";
  const format = opts.format ?? "chat";
  const t = T[tone];
  const b = (s: string) => (format === "chat" ? `*${s}*` : format === "markdown" ? `**${s}**` : s);

  const confirmed = review.items
    .filter((i) => i.label === "confirmed" && i.by !== "user" && i.claim)
    .map((i) => voice(plainLine(review, i), "freelancer"));
  const assumed = review.items.filter((i) => i.label === "confirmed" && i.by === "user").map((i) => voice(plainLine(review, i), "freelancer"));
  const openSlots = new Set(openDecisions(review.items).map((i) => i.slot));
  const questions = review.questions.filter((x) => x.included && openSlots.has(x.slot));

  let out = format === "email" ? (review.origin === "call" ? t.helloCall : t.hello) : "";
  out += `${b(review.origin === "call" ? t.heardCall : t.heard)} ${confirmed.length ? confirmed.join("; ") : t.fallback}\n`;
  if (assumed.length) out += `${b(t.assumed)} ${assumed.join("; ")}\n`;
  out += `${b(t.notIncluded)} ${notIncludedFor(review)}\n`;
  if (questions.length) {
    out += `\n${b(review.origin === "call" ? t.confirmCall : t.confirm)}\n`;
    questions.forEach((x, i) => {
      out += `${i + 1}. ${x.text[tone][style]}\n`;
      if (opts.reasons) {
        const r = x.reason[tone === "hinglish" ? "hi" : "en"];
        out += `   ${format === "chat" ? `_${r}_` : format === "markdown" ? `*${r}*` : `(${r})`}\n`;
      }
    });
  }
  out += `\n${t.yes(b)}`;
  if (format === "email") out += t.bye;
  return out;
}
