// Reads what a client's reply changes, beyond the open points the engine settles by itself:
//   1. a new amount, date or count for a point ("I changed the budget to 25k")
//   2. a plain "YES" to the questions that were really in the message you sent
//   3. whatever is left, so the freelancer can say where it belongs
// Everything here is a proposal. The freelancer applies it, and the point then quotes the client.

import type { ProjectType, Review, SlotId } from "@/lib/types";
import { slotFor } from "@/lib/engine/projectTypes";
import { applyCorrection, findCorrections } from "@/lib/engine/review";
import { cleanChat } from "@/lib/engine/normalise";

type Span = { text: string; start: number; end: number };
/** from is "" when the point was still open. */
export type Change = { itemId: string; slot: SlotId; name: string; from: string; to: string; quote: Span };
/** An applied change, as saved on this device. Older saves have no claim/quote. */
export type Accepted = { slot: SlotId; text: string; claim?: string; quote?: string };

const NUM = String.raw`\d(?:[\d,]*\d)?(?:\.\d+)?`;
const COUNT = String.raw`(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|ek|teen|char|paanch)`;
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b`;
const DAY = String.raw`(?:mon|tues|wednes|thurs|fri|satur|sun)day`;
const EVENT = String.raw`(?:diwali|deepavali|holi|eid|christmas|new year|navratri|durga puja|onam|pongal|(?:the\s)?\d{1,2}(?:st|nd|rd|th)?\s${MONTH}|${MONTH}\s\d{1,2}(?:st|nd|rd|th)?)`;
const SPAN = String.raw`(?:${COUNT}|do|a|an)\s?(?:days?|weeks?|months?|din|hafte|hafta|mahine|mahina)`;

// ---------------------------------------------------------------- clauses

function clauses(text: string): Span[] {
  const out: Span[] = [];
  let pos = 0;
  const add = (end: number) => {
    const raw = text.slice(pos, end);
    const t = raw.trim();
    if (t) out.push({ text: t, start: pos + raw.indexOf(t), end: pos + raw.indexOf(t) + t.length });
  };
  // Not inside numbers: "25,000" and "2.5 lakh" stay whole.
  for (const m of text.matchAll(/[;!?\n]+|[.,](?!\d)|\s(?:but|lekin|magar)\s/gi)) {
    add(m.index);
    pos = m.index + m[0].length;
  }
  add(text.length);
  return out;
}

const overlaps = (a: { start: number; end: number }, b: { start: number; end: number }) => a.start < b.end && b.start < a.end;

// ---------------------------------------------------------------- money

const UNIT: Record<string, number> = { k: 1e3, thousand: 1e3, hazar: 1e3, hazaar: 1e3, lakh: 1e5, lac: 1e5, l: 1e5 };
const MONEY = new RegExp(String.raw`(₹|\brs\.?|\binr|\$)?\s?\b(${NUM})(?:\s?[-–]\s?(${NUM}))?\s?(k|thousand|hazaa?r|lakh|lac|l)?\b(?:\s?(?:tak|max)\b)?`, "gi");

/** Every amount in a text, in rupees or dollars: "25-30k" → [25000, 30000]. */
export function amounts(text: string): number[] {
  return [...text.matchAll(MONEY)].flatMap((m) =>
    [m[2], m[3]].filter(Boolean).map((n) => Number(n.replace(/,/g, "")) * (m[4] ? UNIT[m[4].toLowerCase()] : 1)));
}

/** "25k tak" → "Budget up to ₹25,000". Dollars and anything unusual stay as written. */
function budgetClaim(amount: string): string {
  const value = amounts(amount);
  if (amount.includes("$") || !value.length) return `Budget: ${amount}`;
  const rupees = value.map((v) => `₹${v.toLocaleString("en-IN")}`);
  return /(?:tak|max)$/i.test(amount) ? `Budget up to ${rupees.join("–")}` : `Budget: ${rupees.join("–")}`;
}

const ABOUT_PRICE = /\b(?:budget|price|pay|cost|total|paise|rate)\b/i;

function findBudget(text: string, was: string): (Span & { claim: string }) | null {
  const old = new Set(amounts(was));
  const hits: (Span & { claim: string; priced: boolean })[] = [];
  for (const c of clauses(text)) {
    const priced = ABOUT_PRICE.test(c.text);
    for (const m of c.text.matchAll(MONEY)) {
      const before = c.text.slice(0, m.index);
      const after = c.text.slice(m.index + m[0].length);
      const value = amounts(m[0]);
      if (!m[1] && !m[4] && !(/\bbudget\b/i.test(c.text) && value[0] >= 500)) continue; // a plain number isn't money
      if (value.every((v) => old.has(v))) continue; // the same amount said again
      if (/\b(?:not|from|than|by|instead of|advance|extra|domain|hosting|paid)\s*(?:of\s*|is\s*)?$/i.test(before)) continue;
      if (/^\s*(?:se\b(?!\s(?:kam|zyada))|nahi|nhi|more|zyada|extra|aur\b|advance|upfront|each|per\b|is too|too much|followers|users|views|visitors|words|subscribers|people|products|photos|pages|days|weeks|din)/i.test(after)) continue;
      const amount = m[0].trim();
      const word = /\bbudget\b.{0,40}$/i.exec(before);
      const start = c.start + (word ? word.index : m.index + m[0].indexOf(amount));
      const end = c.start + m.index + m[0].trimEnd().length;
      hits.push({ text: text.slice(start, end), start, end, claim: budgetClaim(amount), priced });
    }
  }
  // Two different amounts and no word about price: don't guess.
  return hits.filter((h) => h.priced).at(-1) ?? (hits.length === 1 ? hits[0] : null);
}

// ---------------------------------------------------------------- dates

const DATES = [
  String.raw`\b${SPAN}\s(?:before|after|prior to)\s${EVENT}`, // "5 days before diwali"
  String.raw`\b${EVENT}\s(?:se|ke)\s${SPAN}\s(?:pehle|pahle|baad)\b`, // "diwali se 5 din pehle"
  String.raw`\b(?:(?:by|before|after|till|until|on)\s)?${EVENT}(?:\s\d{4}\b)?(?:\s(?:se pehle|se pahle|ke pehle|ke baad|tak)\b)?`,
  String.raw`\b(?:within|in)\s${SPAN}\b|\b${SPAN}\s(?:mein|me|main|ke andar)\b`,
  String.raw`\b(?:by|before|on)\s(?:the\s)?\d{1,2}(?:st|nd|rd|th)\b|\b\d{1,2}\s(?:tarikh|tareekh)\b|\b\d{1,2}/\d{1,2}(?:/\d{2,4})?\b`,
  String.raw`\b(?:by|before|on|till)\s(?:next\s|this\s)?(?:${DAY}|tomorrow|week|month)\b|\b(?:next|this)\s(?:${DAY}|week|month)\b|\b(?:end of (?:the |this |next )?month|month end)\b|\b(?:kal|agle (?:hafte|mahine))(?:\stak)?\b`,
].map((r) => new RegExp(r, "i"));

/** "I'll send the photos in 2 days" is about the photos, not the launch. */
const NOT_DEADLINE = /\b(?:i'?ll|i will|we'?ll|we will|i can|main|hum)\b.*\b(?:send|share|give|pay|call|confirm|tell|bhej|de d|bata)/i;

const when = (s: string) => s.toLowerCase()
  .replace(/^deadline:\s*/, "").replace(/\b(\d+)(?:st|nd|rd|th)\b/g, "$1").replace(/\b(jan|feb|mar|apr|jun|jul|aug|sep|oct|nov|dec)[a-z]*/g, "$1")
  .replace(/\bdin\b/g, "days").replace(/\b(?:by|before|till|until|on|the|of|se|ke|pehle|pahle|tak)\b/g, " ").replace(/[^a-z0-9/]+/g, " ").trim();

function findDeadline(text: string, was: string[]): (Span & { claim: string }) | null {
  const parts = clauses(text).filter((c) => !NOT_DEADLINE.test(c.text));
  for (const re of DATES) {
    for (const c of parts) {
      const m = re.exec(c.text);
      if (!m) continue;
      if (/\b(?:not|nahi)\s*$/i.test(c.text.slice(0, m.index)) || /^\s*(?:nahi|nhi)\b/i.test(c.text.slice(m.index + m[0].length))) continue;
      if (was.some((w) => when(w) === when(m[0]))) return null; // the same date said again
      const start = c.start + m.index;
      return { text: m[0], start, end: start + m[0].length, claim: `Deadline: ${m[0]}` };
    }
  }
  return null;
}

// ---------------------------------------------------------------- counts

const COUNTS: { slot: SlotId; re: RegExp }[] = [
  { slot: "revisions", re: new RegExp(String.raw`\b${COUNT}\s(?:rounds?(?:\sof\s(?:changes|revisions|edits))?|revisions?)\b`, "i") },
  { slot: "pages", re: new RegExp(String.raw`\b${COUNT}\s(?:pages?|screens?|sections?|videos?|reels?|articles?|posts?)\b`, "i") },
];
const WORDS: Record<string, string> = { one: "1", ek: "1", two: "2", do: "2", three: "3", teen: "3", four: "4", char: "4", five: "5", paanch: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };
const countOf = (s: string) => (/\d+/.exec(s)?.[0] ?? WORDS[s.trim().split(/\s/)[0]?.toLowerCase()] ?? "");
const withDigits = (s: string) => s.replace(/^[a-z]+/i, (w) => WORDS[w.toLowerCase()] ?? w);

// ---------------------------------------------------------------- all changes in a message

/** Amounts, dates and counts in the client's message that the brief doesn't have yet. */
export function changesIn(review: Review, raw: string): Change[] {
  const text = cleanChat(raw);
  const at = review.replies.indexOf(text.trim());
  const out: Change[] = [];
  const add = (slot: SlotId, hit: (Span & { claim: string }) | null) => {
    const item = review.items.find((i) => i.slot === slot);
    if (!item || !hit) return;
    const q = item.quote;
    // Settled by this same message: only offer a fuller reading ("before diwali" → "5 days before diwali").
    if (q?.source === "reply" && q.reply === at && !(slot === "deadline" && hit.text.length > q.text.length && hit.text.includes(q.text))) return;
    out.push({ itemId: item.id, slot, name: slotFor(review.projectType, slot).name, from: item.label === "confirmed" ? item.claim : "", to: hit.claim, quote: { text: hit.text, start: hit.start, end: hit.end } });
  };
  const settled = (slot: SlotId) => {
    const i = review.items.find((x) => x.slot === slot && x.label === "confirmed");
    return i ? [i.claim, i.quote?.text ?? ""].filter(Boolean) : [];
  };

  add("budget", findBudget(text, settled("budget").join(" ; ")));
  add("deadline", findDeadline(text, settled("deadline")));
  for (const { slot, re } of COUNTS) {
    const m = re.exec(text);
    if (!m || settled(slot).some((w) => countOf(w) === countOf(m[0]))) continue;
    add(slot, { text: m[0], start: m.index, end: m.index + m[0].length, claim: withDigits(m[0]) });
  }
  // Everything else the engine can compare (who sends the content, hosting, brand).
  for (const c of findCorrections(review, text)) {
    if (["budget", "deadline", "revisions", "pages"].includes(c.slot)) continue;
    add(c.slot, { ...c.quote, claim: c.to });
  }
  return out;
}

/** Changes from every reply that nobody applied yet, newest first, one per point. Reading a second
 *  reply (or reloading) must not lose "the budget can go to 45k" from the first. */
export function pendingIn(review: Review): (Change & { source: string })[] {
  const out: (Change & { source: string })[] = [];
  for (let at = review.replies.length - 1; at >= 0; at--) {
    const source = review.replies[at];
    if (review.replies.indexOf(source) !== at || source.includes("BR1.")) continue; // client link answers carry their own code
    for (const c of changesIn(review, source)) {
      const q = review.items.find((i) => i.id === c.itemId)?.quote;
      if (q?.source === "reply" && (q.reply ?? 0) > at) continue; // a newer reply already decided this
      if (!out.some((x) => x.slot === c.slot)) out.push({ ...c, source });
    }
  }
  return out;
}

// ---------------------------------------------------------------- "YES"

/** What a "yes" agrees to: the suggestion inside each question, in a few words. The first chip says
 *  the same thing, except where listed. null = the question can't be answered with yes. */
const YES: Partial<Record<SlotId, Partial<Record<ProjectType | "any", string | null>>>> = {
  scope: { branding: "Logo + 1-page style guide", video: "Editing + captions only" },
  content: { video: "You send all footage + logos, royalty-free music" },
  pages: { video: "One 8–10 min video in 16:9 + one 9:16 short", other: null },
  deadline: { any: "Deadline: about 4 weeks after you send the content" },
  budget: { any: null },
  brand: { any: null, content: "Friendly, plain tone for customers", video: "Clean cuts + captions" },
};

function yesClaim(type: ProjectType, slot: SlotId): string | null {
  const own = YES[slot];
  if (own && type in own) return own[type] ?? null;
  if (own && "any" in own) return own.any ?? null;
  return slotFor(type, slot).options[0] ?? null;
}

const HELLO = String.raw`(?:(?:hi|hey|hello|bro|bhai|sir|ma'?am|ji)\b[\s,!.]*)*`;
const YES_WORD = String.raw`(?:yes|yep|yeah|yup|ya|ok(?:ay)?|sure|perfect|confirmed?|agreed?|correct|done|haan?|ji haan?|theek hai|thik hai|sahi hai|chalega|go ahead|sounds good|looks good|all good)`;
const STARTS_YES = new RegExp(String.raw`^\s*${HELLO}(${YES_WORD})\b`, "i");
const ALL_FINE = /\b(?:yes to (?:all|everything)|(?:all|everything)(?: is|'s)? (?:good|fine|ok(?:ay)?|correct)|sab (?:theek|thik|sahi)(?: hai)?)\b/i;
const NOT_YET = /\b(?:get back|let me|later|think|thinking|soch\w*|batat[ai]|bataunga|will check|check with|not sure|wait|ruk\w*|busy|call you)\b/i;
const NUMBERED = new RegExp(String.raw`(?:^|[\s,;])(\d{1,2})\s*[.):-]?\s*(${YES_WORD}|no|nahi|nhi)\b`, "gi");

/** Points a "YES" settles. `asked` = the suggested questions in the message this replies to, in order. */
export function agreedIn(review: Review, raw: string, asked: SlotId[]): Change[] {
  const text = cleanChat(raw);
  if (NOT_YET.test(text)) return [];
  const numbered = [...text.matchAll(NUMBERED)];
  let pick: { slot: SlotId; word: string; start: number }[];
  if (numbered.length) {
    pick = numbered.flatMap((m) => {
      const slot = asked[Number(m[1]) - 1];
      return slot && !/^(?:no|nahi|nhi)$/i.test(m[2]) ? [{ slot, word: m[2], start: m.index + m[0].length - m[2].length }] : [];
    });
  } else {
    const all = ALL_FINE.exec(text);
    const first = STARTS_YES.exec(text);
    if (!all && !first) return [];
    const word = all?.[0] ?? first![1];
    const start = all ? all.index : first![0].length - word.length;
    pick = asked.map((slot) => ({ slot, word, start }));
  }
  return pick.flatMap(({ slot, word, start }) => {
    const item = review.items.find((i) => i.slot === slot && i.label !== "confirmed");
    const to = yesClaim(review.projectType, slot);
    return item && to ? [{ itemId: item.id, slot, name: slotFor(review.projectType, slot).name, from: "", to, quote: { text: word, start, end: start + word.length } }] : [];
  });
}

// ---------------------------------------------------------------- the rest

const FILLER = /^(?:hi|hey|hello|bro|bhai|sir|ma'?am|ji|yes|yep|yeah|ok|okay|sure|perfect|done|confirmed|agreed|correct|haan?|theek|thik|sahi|sab|hai|chalega|all|good|fine|everything|is|looks|sounds|great|thanks?|thank|you|so|much|please|and|aur|to|it|no|nahi|\d{1,2}[.):-]?)$/i;

/** Parts of the reply that nothing in the brief uses yet. */
export function unreadIn(review: Review, raw: string, offered: Change[]): Span[] {
  const text = cleanChat(raw);
  const at = review.replies.indexOf(text.trim());
  const used = [
    ...review.items.flatMap((i) => (i.quote?.source === "reply" && (at < 0 ? text.includes(i.quote.text) && text.indexOf(i.quote.text) === i.quote.start : i.quote.reply === at) ? [i.quote] : [])),
    ...offered.map((c) => c.quote),
  ].filter((q) => !new RegExp(`^${YES_WORD}$`, "i").test(q.text)); // the "yes" in "yes but add a blog" doesn't cover the blog
  return clauses(text).filter((c) => !used.some((q) => overlaps(q, c)) && c.text.split(/\s+/).filter((w) => !FILLER.test(w)).length >= 2);
}

// ---------------------------------------------------------------- applying

/** Applies a saved change. The point quotes the client's reply; the reply itself isn't added twice. */
export function applyAccepted(review: Review, a: Accepted): Review {
  const text = cleanChat(a.text);
  const at = review.replies.indexOf(text.trim());
  const item = review.items.find((i) => i.slot === a.slot);
  if (!item) return review;
  // A later reply settled this point in the client's own words: that one wins.
  if (at >= 0 && item.quote?.source === "reply" && (item.quote.reply ?? 0) > at) return review;
  let change = changesIn(review, a.text).find((c) => c.slot === a.slot);
  if (a.claim && a.quote) {
    const start = text.indexOf(a.quote);
    if (start < 0) return review; // never show words the client didn't write
    change = { itemId: item.id, slot: a.slot, name: slotFor(review.projectType, a.slot).name, from: "", to: a.claim, quote: { text: a.quote, start, end: start + a.quote.length } };
  }
  if (!change) return review;
  const next = applyCorrection(review, a.text, change);
  const log = item.label === "confirmed" ? next.log : [...next.log.slice(0, -1), { ...next.log[next.log.length - 1], question: change.name }];
  if (at < 0) return { ...next, log };
  return {
    ...next,
    log,
    replies: review.replies,
    items: next.items.map((i) => (i.id === item.id && i.quote ? { ...i, quote: { ...i.quote, reply: at } } : i)),
  };
}
