// B. Change check ("Is this extra?"): compare a new client ask with the locked scope.
//
// Same rule as everywhere: the AI proposes, the code decides. Every new ask must be quoted from the
// new message, and every "this was agreed" must point at an item in the locked scope, or it's
// dropped. Without the AI, code still catches changed numbers/dates and common add-ons
// ("blog", "login", "payment", "ek aur page"…).

import { voice } from "./voice";
import type { ChangeCheck, ChangeItem, ChangeVerdict, Item, LockedScope, SlotId, Tone } from "@/lib/types";
import { cleanChat, normalise } from "./normalise";
import { findQuote } from "./match";
import { findCodeFacts } from "./codeFacts";
import { findVague } from "./vague";
import { slotFor } from "./projectTypes";

/** What the AI proposes about one ask in the new message. */
export type AiChangeItem = {
  quote: string; // exact words from the new message
  claim: string; // what is being asked, plain English
  slot: SlotId | null;
  coveredBy: string | null; // id of the locked item that already covers it, if any
  kind: "addition" | "change" | "clarification";
};

// Common add-ons clients slip in mid-project (English + Hinglish).
const ADD_ONS = /\b(online (?:ordering|orders|payments?|booking)(?: with \w+)?|blog|log ?in|sign ?up|accounts?|payments?|razorpay|stripe|upi|booking|appointments?|shop|store|e-?commerce|cart|checkout|chat|whatsapp button|newsletter|animations?|videos?|reels?|logo|seo|admin(?: panel)?|dashboard|app|gallery|testimonials?|faq|multi-?language|hindi version|dark mode|(?:extra|another|one more|new) (?:page|section|screen|video|reel|design|logo)|(?:ek|aur) (?:aur )?(?:page|section|screen|video|reel))\b/gi;

const norm = (t: string) => normalise(t).norm;

function mentions(locked: LockedScope, phrase: string): Item | undefined {
  const p = norm(phrase);
  return locked.items.find((i) => norm(`${i.claim} ${i.quote?.text ?? ""}`).includes(p));
}

const STOP = new Set(["a", "an", "the", "and", "or", "of", "for", "my", "our", "your", "with", "to", "in", "on", "at", "is",
  "be", "need", "want", "please", "ek", "aur", "ke", "ki", "ka", "liye", "hai", "chahiye", "bhi", "se", "me", "mein"]);

/** 2-word phrases from an agreed quote that carry meaning ("contact form", "menu photos"). */
function keyPhrases(quote: string): string[] {
  const words = norm(quote).split(" ").filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i + 1 < words.length; i++) {
    if (STOP.has(words[i]) || STOP.has(words[i + 1]) || /^\d+$/.test(words[i])) continue;
    out.push(`${words[i]} ${words[i + 1]}`);
  }
  return out;
}

/** Same agreed value? Same words, or the same numbers ("5 pages" vs "5 page website…"). */
function sameValue(agreedText: string, newText: string): boolean {
  if (norm(agreedText).includes(norm(newText))) return true;
  const nums = (t: string) => (t.match(/\d[\d,.]*/g) ?? []).map((n) => n.replace(/[,.]/g, ""));
  const a = nums(agreedText), b = nums(newText);
  return b.length > 0 && b.every((n) => a.includes(n));
}

function itemFor(locked: LockedScope, slot: SlotId): Item | undefined {
  return locked.items.find((i) => i.slot === slot);
}

export function checkChange(locked: LockedScope, askText: string, aiItems?: AiChangeItem[]): ChangeCheck {
  const ask = cleanChat(askText);
  const items: ChangeItem[] = [];
  const dropped: ChangeCheck["dropped"] = [];
  const taken: [number, number][] = [];
  const overlaps = (s: number, e: number) => taken.some(([a, b]) => s < b && e > a);
  const add = (it: ChangeItem) => {
    if (overlaps(it.ask.start, it.ask.end)) return;
    taken.push([it.ask.start, it.ask.end]);
    items.push(it);
  };
  const q = (m: { text: string; start: number; end: number }) =>
    ({ text: m.text, start: m.start, end: m.end, source: "reply" as const });

  // 1. AI proposals, each checked against the new message and the locked scope.
  for (const a of aiItems ?? []) {
    const m = findQuote(ask, a.quote);
    if (!m) { dropped.push({ claim: a.claim, quote: a.quote }); continue; }
    const covered = a.coveredBy ? locked.items.find((i) => i.id === a.coveredBy) : undefined;
    const vague = findVague(m.text)[0];
    let verdict: ChangeVerdict;
    let why: string;
    if (vague) { verdict = "unclear"; why = `"${vague.text}": ${vague.why}`; }
    else if (a.kind === "change" && covered) { verdict = "new-work"; why = "changes something already agreed"; }
    else if (covered) { verdict = "in-scope"; why = "already part of the agreed scope"; }
    else if (a.kind === "addition") { verdict = "new-work"; why = "not in the agreed scope"; }
    else { verdict = "unclear"; why = "not covered by the agreed scope"; }
    add({ ask: q(m), claim: a.claim, kind: a.kind, verdict, why, by: "ai",
      agreed: covered ? { claim: covered.claim, quote: covered.quote } : undefined });
  }

  // 2. Code: numbers and dates that differ from what was locked (pages, revisions, deadline, budget).
  for (const f of findCodeFacts(ask)) {
    const was = itemFor(locked, f.slot);
    if (was && sameValue(`${was.claim} ${was.quote?.text ?? ""}`, f.text)) {
      add({ ask: q(f), claim: f.text, kind: "clarification", verdict: "in-scope", why: "matches what was agreed", by: "code", agreed: { claim: was.claim, quote: was.quote } });
    } else {
      const name = slotFor(locked.card.projectType, f.slot).name.toLowerCase();
      add({ ask: q(f), claim: f.text, kind: was ? "change" : "addition", verdict: was ? "new-work" : "unclear", by: "code",
        why: was ? `changes the agreed ${name}` : `${name} wasn't agreed before`,
        agreed: was ? { claim: was.claim, quote: was.quote } : undefined });
    }
  }

  // 3. Code: common add-ons.
  for (const m of ask.matchAll(ADD_ONS)) {
    const start = m.index ?? 0;
    const span = { text: m[0], start, end: start + m[0].length };
    const covered = mentions(locked, m[0]);
    add({ ask: q(span), claim: m[0], kind: covered ? "clarification" : "addition", verdict: covered ? "in-scope" : "new-work", by: "code",
      why: covered ? "already part of the agreed scope" : "not in the agreed scope",
      agreed: covered ? { claim: covered.claim, quote: covered.quote } : undefined });
  }

  // 4. Code: phrases from the locked scope repeated in the new message ("the contact form") are in scope.
  for (const it of locked.items) {
    for (const phrase of keyPhrases(it.quote?.text ?? "")) {
      const m = findQuote(ask, phrase);
      if (m) add({ ask: q(m), claim: m.text, kind: "clarification", verdict: "in-scope", by: "code", why: "already part of the agreed scope",
        agreed: { claim: it.claim, quote: it.quote } });
    }
  }

  items.sort((a, b) => a.ask.start - b.ask.start);
  const verdict: ChangeVerdict = items.some((i) => i.verdict === "new-work") ? "new-work"
    : items.length === 0 || items.some((i) => i.verdict === "unclear") ? "unclear" : "in-scope";
  return { ask, items, verdict, dropped, mode: aiItems === undefined ? "rules-only" : "claude" };
}

const T: Record<Tone, {
  add: (what: string) => string; change: (what: string, was: string) => string; extra: (cost: string) => string;
  options: string; cost: (price?: string, days?: number) => string; agreedIs: (a: string) => string;
  inScope: (what: string) => string; unclear: (what: string) => string; nothing: string; join: string;
}> = {
  formal: {
    add: (w) => `Thank you, I would be happy to add ${w}.`,
    change: (w, was) => `${w} is possible too, but it changes what we agreed (${was}).`,
    agreedIs: (a) => `Our agreed scope covers ${a},`,
    extra: (c) => ` so this would be additional work${c}.`,
    options: "Would you like me to go ahead now, swap it for something in the current scope, or keep it for a second phase?",
    cost: (p, d) => (p || d ? ` (${[p, d ? `about ${d} more working day${d === 1 ? "" : "s"}` : ""].filter(Boolean).join(", ")})` : "; I will send you the price and timing"),
    inScope: (w) => `Yes, ${w} is part of what we agreed, so I will include it.`,
    unclear: (w) => `Just to confirm: should ${w} be part of the current scope, or is it something new? It was not in what we agreed.`,
    nothing: "Thank you for your message. Could you tell me exactly what you would like to change, so I can check it against our agreed scope?",
    join: " and ",
  },
  casual: {
    add: (w) => `Great idea, happy to add ${w}!`,
    change: (w, was) => `${w} is possible, but it changes what we agreed (${was}).`,
    agreedIs: (a) => `Our agreed scope covers ${a},`,
    extra: (c) => ` so this would be extra${c}.`,
    options: "Shall I go ahead now, swap it for something in the current scope, or keep it for phase 2?",
    cost: (p, d) => (p || d ? `: ${[p, d ? `${d} more day${d === 1 ? "" : "s"}` : ""].filter(Boolean).join(" and ")}` : " (I'll send you the price and time)"),
    inScope: (w) => `Yes, ${w} is already part of what we agreed. I'll include it.`,
    unclear: (w) => `Quick check: should ${w} be part of the current scope, or is it something new? It wasn't in what we agreed.`,
    nothing: "Thanks! Can you tell me exactly what you'd like to change, so I can check it against our agreed scope?",
    join: " and ",
  },
  hinglish: {
    add: (w) => `Solid idea hai, ${w} bilkul add kar sakte hain!`,
    change: (w, was) => `${w} bhi ho jayega, par yeh agreed cheez badalta hai (${was}).`,
    agreedIs: (a) => `Jo humne final kiya tha (${a}),`,
    extra: (c) => ` yeh uske bahar hai, toh extra hoga${c}.`,
    options: "Abhi kar doon, kisi current cheez ki jagah daal doon, ya phase 2 mein lein?",
    cost: (p, d) => (p || d ? `: ${[p, d ? `${d} din aur` : ""].filter(Boolean).join(" aur ")}` : " (price aur time main bata deta hoon)"),
    inScope: (w) => `Haan, ${w} toh pehle se agreed scope mein hai, main kar dunga.`,
    unclear: (w) => `Ek baar confirm kar do: ${w} current scope mein hai, ya naya kaam hai? Yeh pehle tay nahi hua tha.`,
    nothing: "Thanks! Exactly kya change chahiye bata do, toh main agreed scope se match kar leta hoon.",
    join: " aur ",
  },
};

/** "Add online ordering" / "Move the launch to 10 Jan" → "online ordering" / "the launch to 10 Jan" (a safety net for verb-style claims). */
const nounPhrase = (t: string) => t.replace(/^(please\s+)?(also\s+)?(add|include|put|create|build|set up|make|move|change|shift)\s+(in\s+|an?\s+)?/i, "").trim() || t;
const KEEP_CAPS = /^(Instagram|WhatsApp|Razorpay|Google|Facebook|YouTube|LinkedIn|Shopify|Paytm|Zomato|Swiggy|Hindi|English)\b/;
const lowerFirst = (t: string) => (/^[A-Z](?:[a-z]|\s)/.test(t) && !KEEP_CAPS.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
const upperFirst = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** The reply to send about the new ask: a 3-option change order for new work (go ahead / swap / phase 2). */
export function buildChangeMessage(check: ChangeCheck, locked: LockedScope, opts: { tone?: Tone; price?: string; days?: number } = {}): string {
  const t = T[opts.tone ?? "casual"];
  if (!check.items.length) return t.nothing;
  const names = (xs: ChangeItem[]) => xs.map((i) => lowerFirst(voice(nounPhrase(i.claim), "freelancer"))).join(t.join);
  const additions = check.items.filter((i) => i.verdict === "new-work" && i.kind !== "change");
  const changes = check.items.filter((i) => i.verdict === "new-work" && i.kind === "change");
  const unclear = check.items.filter((i) => i.verdict === "unclear");
  const inScope = check.items.filter((i) => i.verdict === "in-scope");
  // What was agreed: the project itself, then the deliverables (never an exclusion like "No SEO").
  const agreed = [locked.card.project, ...locked.card.deliverables.map((d) => d.claim)].map((x) => lowerFirst(voice(x, "freelancer"))).join("; ");
  const parts: string[] = [];
  if (additions.length || changes.length) {
    const lines: string[] = [];
    if (additions.length) lines.push(t.add(names(additions)));
    for (const c of changes) lines.push(t.change(upperFirst(nounPhrase(c.claim)), c.agreed?.claim ?? agreed));
    lines.push(`${t.agreedIs(agreed)}${t.extra(t.cost(opts.price, opts.days))} ${t.options}`);
    parts.push(lines.join(" "));
  }
  if (unclear.length) parts.push(t.unclear(names(unclear)));
  if (inScope.length && !additions.length && !changes.length) parts.push(t.inScope(names(inScope)));
  return parts.join("\n\n");
}
