// The rules engine, put together: client message (+ optional AI items) in, a Review out.
//
// Same function in the browser (instant, rules-only) and on the server (with the AI's items).
// The AI never sets a label: it only proposes {slot, claim, quote}. This code checks the quote,
// then decides Confirmed / Unclear / Missing, the priorities, the questions and the risk.

import type { By, Item, ProjectType, Question, Quote, Review, SlotId } from "@/lib/types";
import { cleanChat } from "./normalise";
import { findQuote } from "./match";
import { numbersAgree } from "./indic";
import { agreedText, clientText, isLabelled } from "./call";
import { findVague } from "./vague";
import { findCodeFacts } from "./codeFacts";
import { SLOTS } from "./slots";
import { PROJECT_TYPES, detectProjectType, slotFor } from "./projectTypes";

/** What the AI proposes for one fact. Nothing here is trusted until the quote check passes. */
export type AiItem = { slot: SlotId | null; claim: string; quote: string };

export type ReviewInput = {
  request: string; // already masked (phones/emails) by lib/privacy
  aiItems?: AiItem[]; // absent = rules-only
  projectType?: ProjectType; // absent = detected from the message
  origin?: "message" | "call"; // "call" = a transcribed voice note or call recording
};

const LONG = 4000; // over this (a long call), leftovers aren't listed: there would be hundreds
const MAX_QUESTIONS = 5;
const DEFAULT_INCLUDED = 4;
const PRIORITY_ORDER = { P1: 0, P2: 1, P3: 2 } as const;
const SLOT_ORDER = Object.fromEntries(SLOTS.map((s, i) => [s.id, i])) as Record<SlotId, number>;

const GREETING = /^(hi|hello|hey|hii+|bhai|bro|sir|madam|thanks|thank you|thx|pls|please|regards|ok|okay|ji)$/i;

export function buildReview(input: ReviewInput): Review {
  const request = cleanChat(input.request);
  const projectType = input.projectType ?? detectProjectType(request);
  const na = new Set(PROJECT_TYPES[projectType].na);
  const rulesOnly = input.aiItems === undefined;
  const items: Item[] = [];
  const dropped: Review["dropped"] = [];
  const settled = new Set<SlotId>(); // decisions with a Confirmed item
  const touched = new Set<SlotId>(); // decisions with any item (confirmed or unclear)
  const usable = (s: SlotId | null) => (s && !na.has(s) ? s : null);
  const quoteOf = (m: { text: string; start: number; end: number }): Quote =>
    ({ text: m.text, start: m.start, end: m.end, source: "client" });

  // A call with speaker labels: the freelancer's own words count only once the client agreed.
  const labelled = input.origin === "call" && isLabelled(request);
  const agreed = labelled ? agreedText(request) : request;

  // 1. AI items through the quote check ("quote or drop").
  (input.aiItems ?? []).forEach((a, k) => {
    const sure = findQuote(agreed, a.quote);
    const m = sure ?? findQuote(request, a.quote);
    if (!m) {
      dropped.push({ claim: a.claim, quote: a.quote });
      return;
    }
    const slot = usable(a.slot);
    if (slot && settled.has(slot)) return; // one confirmed fact per decision
    if (!sure) {
      items.push({ id: `ai${k}`, slot, claim: a.claim, label: "unclear", by: "code", quote: quoteOf(m), why: "Only you said this on the call: check that the client agrees" });
      if (slot) touched.add(slot);
      return;
    }
    const vagueInQuote = findVague(m.text)[0];
    if (!numbersAgree(a.claim, m.text)) {
      items.push({ id: `ai${k}`, slot, claim: "", label: "unclear", by: "code", quote: quoteOf(m), why: "The number in their words didn't match our reading: please check" });
    } else if (m.ambiguous) {
      // A short quote said more than once: ask the person instead of confirming.
      items.push({ id: `ai${k}`, slot, claim: a.claim, label: "unclear", by: "ai", quote: quoteOf(m),
        why: `"${m.text}" appears ${m.occurrences} times: please confirm` });
    } else if (vagueInQuote && slot) {
      // A vague word always blocks Confirmed ("unlimited small tweaks" is not a revision limit).
      items.push({ id: `ai${k}`, slot, claim: "", label: "unclear", by: "ai", quote: quoteOf(m),
        vagueWords: [vagueInQuote.text], why: `"${vagueInQuote.text}": ${vagueInQuote.why}` });
    } else {
      items.push({ id: `ai${k}`, slot, claim: a.claim, label: "confirmed", by: "ai", quote: quoteOf(m) });
      if (slot) settled.add(slot);
    }
    if (slot) touched.add(slot);
  });

  // A decision settled by a later AI item isn't also left open by an earlier unclear one: that one
  // stays visible as a loose vague word (slot null), so nothing is hidden.
  for (const it of items) {
    if (it.label === "unclear" && it.slot && settled.has(it.slot)) {
      it.slot = null;
      if (!it.claim && it.quote) it.claim = `"${it.quote.text}"`;
    }
  }

  // 2. Facts the code finds word for word (amounts, dates, counts), for decisions still open.
  for (const f of findCodeFacts(agreed)) {
    const slot = usable(f.slot);
    if (!slot || touched.has(slot)) continue;
    if (findVague(f.text).length) continue; // vague words never confirm; step 3 marks them Unclear
    items.push({ id: `c${slot}`, slot, claim: f.claim, label: "confirmed", by: "code", quote: quoteOf(f) });
    settled.add(slot);
    touched.add(slot);
  }

  // 3. Vague words → Unclear. The first vague word on an open decision represents it;
  //    any others are listed as loose vague words (slot null) so nothing is hidden.
  for (const v of findVague(labelled ? clientText(request) : request)) {
    const slot = usable(v.slot);
    const owns = slot !== null && !touched.has(slot);
    if (!owns && request.length > LONG) continue;
    items.push({
      id: `v${v.start}`,
      slot: owns ? slot : null,
      claim: owns ? "" : `"${v.text}"`,
      label: "unclear",
      by: "code",
      quote: quoteOf(v),
      vagueWords: [v.text],
      why: owns ? `"${v.text}": ${v.why}` : v.why,
    });
    if (owns) touched.add(slot);
  }

  // 4. Every remaining decision is Missing.
  for (const s of SLOTS) {
    if (!touched.has(s.id) && !na.has(s.id)) {
      items.push({ id: `m${s.id}`, slot: s.id, claim: "", label: "missing", by: "code" });
    }
  }

  // 5. Priorities for open decisions (fixed table in slots.ts).
  for (const it of items) {
    if (it.slot && it.label !== "confirmed") it.priority = slotFor(projectType, it.slot).priority;
  }

  return {
    request,
    replies: [],
    projectType,
    notIncluded: PROJECT_TYPES[projectType].notIncluded,
    items,
    dropped,
    notUsed: rulesOnly || request.length > LONG ? [] : findNotUsed(labelled ? clientText(request) : request, items),
    questions: buildQuestions(items, projectType, request),
    risk: riskOf(items),
    mode: rulesOnly ? "rules-only" : "claude",
    log: [],
    ...(input.origin === "call" ? { origin: "call" as const } : {}),
  };
}

/** Decisions that always get a ticked question when open, even though their priority is lower.
 *  "Final approval": in our interviews (6 Dec), 2 of 5 freelancers were burned by a new person
 *  changing direction late. It stays P2 ("ask before starting") but is always asked (one exception: see vagueDate). */
const ALWAYS_ASK: SlotId[] = ["approver"];

// Fit template wording to the request: a cafe gets a Menu page, and "moving old content" is only
// mentioned when the client talks about an existing site. Plain string swaps, no AI.
const FOOD = /\b(?:cafe|café|restaurant|bakery|dhaba|menu|food|kitchen|cloud kitchen|sweets?|mithai)\b/i;
const EXISTING = /\b(?:existing|current|old|purani?|redesign|revamp|migrat\w*|move (?:our|my) site)\b/i;
const NOT_WANTED = /\b(?:no|not|don'?t|without|skip|later|baad|nahi+n?|mat|exclud\w*)\b/i;
const WANTS = String.raw`(?:need|want|make|design|create|includ\w*|chahiye|banan?a|bana ?do|help with|set ?up|handle)`;
const clauses = (text: string) => text.split(/[.,;!?।\n]|\bbut\b|\blekin\b/i);
/** Did the client ask for this themselves? Then we never tell them it's left out. */
export function askedFor(request: string, topic: "seo" | "blog" | "logo" | "hosting"): boolean {
  const re = topic === "seo" ? /\bseo\b/i : topic === "blog" ? /\bblogs?\b/i
    : new RegExp(String.raw`\b${WANTS}\b.*\b${topic}\b|\b${topic}\b.*\b${WANTS}\b`, "i");
  return clauses(request).some((c) => re.test(c) && !NOT_WANTED.test(c));
}
/** A "Not included" line minus what the client asked for. A line the freelancer wrote stays as written. */
export function withoutAsked(list: string[], review: { request: string; notIncluded: string; projectType: ProjectType }): string[] {
  if (review.notIncluded !== PROJECT_TYPES[review.projectType].notIncluded) return list;
  return list.filter((x) => !(["seo", "logo", "hosting"] as const).some((t) => new RegExp(`\\b${t}\\b`, "i").test(x) && askedFor(review.request, t)));
}
/** Short context code for the wording swaps: "f" = food business, "n" = new site, "s" / "b" = asked
 *  for SEO / a blog. Travels in the client link. */
export function questionContext(request: string): string {
  return `${FOOD.test(request) ? "f" : ""}${EXISTING.test(request) ? "" : "n"}${askedFor(request, "seo") ? "s" : ""}${askedFor(request, "blog") ? "b" : ""}`;
}
const has = (ctx: string) => (ctx.includes("s") ? (ctx.includes("b") ? 2 : 0) : ctx.includes("b") ? 1 : 3);
/** "Shall I keep SEO and a blog out?" for a client who asked for SEO (first), a blog (second) or both (third). */
const asked = (from: string, ...to: [string, string, string]) => to.map((t, i) => ({ when: (c: string) => has(c) === i, from, to: t }));
const SWAPS: { when: (ctx: string) => boolean; from: string; to: string }[] = [
  { when: (c) => c.includes("f"), from: "Home, About, Services, Work, Contact", to: "Home, About, Menu, Gallery, Contact" },
  { when: (c) => c.includes("n"), from: "SEO, a blog and content migration", to: "SEO and a blog" },
  { when: (c) => c.includes("n"), from: "SEO, blog and moving old content", to: "SEO and a blog" },
  { when: (c) => c.includes("n"), from: "(e.g. SEO, blog, moving old content)", to: "(e.g. SEO or a blog)" },
  { when: (c) => c.includes("n"), from: "(for example SEO, a blog or moving existing content)", to: "(for example SEO or a blog)" },
  { when: (c) => c.includes("n"), from: "SEO, blog aur purana content shift karna", to: "SEO aur blog" },
  { when: (c) => c.includes("n"), from: "jaise SEO, blog ya purana content shift karna", to: "jaise SEO ya blog" },
  ...asked("SEO and a blog", "a blog and other extras", "SEO and other extras", "any extras"),
  ...asked("SEO, a blog and content migration", "a blog and content migration", "SEO and content migration", "content migration and other extras"),
  ...asked("SEO, blog and moving old content", "a blog and moving old content", "SEO and moving old content", "moving old content and other extras"),
  ...asked("(e.g. SEO or a blog)", "(e.g. a blog)", "(e.g. SEO)", "(anything you don't need yet)"),
  ...asked("(for example SEO or a blog)", "(for example a blog)", "(for example SEO)", "(anything you don't need yet)"),
  ...asked("(e.g. SEO, blog, moving old content)", "(e.g. a blog, moving old content)", "(e.g. SEO, moving old content)", "(e.g. moving old content)"),
  ...asked("(for example SEO, a blog or moving existing content)", "(for example a blog or moving existing content)", "(for example SEO or moving existing content)", "(for example moving existing content)"),
  ...asked("SEO aur blog phase 1", "Blog aur baaki extras phase 1", "SEO aur baaki extras phase 1", "Baaki extras phase 1"),
  ...asked("SEO, blog aur purana content", "Blog aur purana content", "SEO aur purana content", "Purana content"),
  ...asked("jaise SEO ya blog", "jaise blog", "jaise SEO", "jaise koi extra cheez"),
  ...asked("jaise SEO, blog ya purana", "jaise blog ya purana", "jaise SEO ya purana", "jaise purana"),
];
const ABOUT_SEO = {
  formal: "You also mentioned SEO: shall I include basic SEO in this quote, or price it separately?",
  casual: "You also mentioned SEO: should I include the basics in this quote, or price it separately?",
  hinglish: "Aapne SEO bhi bola tha: basic SEO isi quote mein rakhun, ya alag se price karun?",
};
export function fitText(text: Question["text"], ctx: string): Question["text"] {
  const swaps = SWAPS.filter((x) => x.when(ctx));
  if (!swaps.length) return text;
  // They asked about SEO, so it can't just vanish from the question: offer them the choice.
  const fit = (t: string, tone: string) => {
    const out = swaps.reduce((acc, x) => acc.split(x.from).join(x.to), t);
    return ctx.includes("s") && t.includes("SEO") && !out.includes("SEO") ? `${out} ${ABOUT_SEO[tone as keyof typeof ABOUT_SEO]}` : out;
  };
  return Object.fromEntries(Object.entries(text).map(([tone, v]) =>
    [tone, { open: fit(v.open, tone), withDefault: fit(v.withDefault, tone) }])) as Question["text"];
}

/** One question per open decision, most important first (max 5); the top few ticked to send. */
export function buildQuestions(items: Item[], projectType: ProjectType, request = ""): Question[] {
  const open = openDecisions(items);
  let forced = open.filter((i) => ALWAYS_ASK.includes(i.slot as SlotId));
  const others = open.filter((i) => !ALWAYS_ASK.includes(i.slot as SlotId));
  const rest = others.slice(0, MAX_QUESTIONS - forced.length);
  // "Need it fast" must be asked about: when there's no room left, a vague deadline takes the place
  // of "who approves?", which the client never brought up (dry run, 14 Dec).
  const vagueDate = others.find((i) => i.slot === "deadline" && i.label === "unclear" && !rest.includes(i));
  if (vagueDate) forced = [vagueDate];
  // Ticked: every "ask before quoting" (P1) point, plus final approval, then the next ones up to
  // DEFAULT_INCLUDED. A P1 question is never left out of what gets sent.
  const p1 = rest.filter((i) => i.priority === "P1");
  const fill = rest.filter((i) => i.priority !== "P1").slice(0, Math.max(0, DEFAULT_INCLUDED - forced.length - p1.length));
  const restTicked = new Set([...p1, ...fill].map((i) => i.id));
  const picked = new Set([...forced, ...rest].map((i) => i.id));
  return open
    .filter((i) => picked.has(i.id)) // keeps priority order
    .map((it) => {
      const s = slotFor(projectType, it.slot as SlotId);
      return {
        slot: s.id,
        priority: s.priority,
        text: request ? fitText(s.question, questionContext(request)) : s.question,
        options: [...s.options],
        reason: { ...s.reason },
        included: forced.includes(it) || restTicked.has(it.id),
        aboutQuote: it.quote?.text,
        wordedBy: "template" as const,
      };
    });
}

export function openDecisions(items: Item[]): Item[] {
  return items
    .filter((i) => i.slot && i.label !== "confirmed")
    .sort((a, b) =>
      PRIORITY_ORDER[a.priority ?? "P3"] - PRIORITY_ORDER[b.priority ?? "P3"] ||
      SLOT_ORDER[a.slot as SlotId] - SLOT_ORDER[b.slot as SlotId]);
}

export function riskOf(items: Item[]): Review["risk"] {
  const open = openDecisions(items);
  const p1Open = open.filter((i) => i.priority === "P1").length;
  const level = p1Open > 0 ? "high" : open.some((i) => i.priority === "P2") ? "medium" : "ready";
  return { p1Open, level };
}

/** Rebuild questions and risk after items change, keeping the user's ticks. */
function refresh(review: Review, items: Item[]): Review {
  const ticks = new Map(review.questions.map((x) => [x.slot, x.included]));
  const questions = buildQuestions(items, review.projectType, review.request)
    .map((x) => ({ ...x, included: ticks.get(x.slot) ?? x.included }));
  return { ...review, items, questions, risk: riskOf(items) };
}

/**
 * The freelancer answers an open decision (tap-to-answer chip or typing). The item becomes
 * "Confirmed by you" (by "user", quote.source "user"), its question drops out and the risk updates.
 * Returns a new Review; the old one is untouched (handy for Undo).
 */
export function applyAnswer(review: Review, itemId: string, value: string): Review {
  const items = review.items.map((i) =>
    i.id !== itemId ? i : {
      ...i, label: "confirmed" as const, by: "user" as const, claim: value, priority: undefined, why: undefined,
      quote: { text: value, start: -1, end: -1, source: "user" as const },
    });
  return refresh(review, items);
}

/** Changes the project type (the chip on screen) and re-checks the original message. */
export function changeProjectType(review: Review, projectType: ProjectType, aiItems?: AiItem[]): Review {
  return buildReview({ request: review.request, aiItems, projectType, origin: review.origin });
}

/**
 * Pass 2: the client replied. Facts found word for word in the reply (by code, or AI items whose
 * quotes pass the check against the reply) close the matching open decisions, each quoting the
 * reply. Every closed question goes in the log.
 */
export function applyReply(review: Review, replyText: string, aiItems?: AiItem[], now = new Date()): Review {
  const reply = cleanChat(replyText);
  const index = review.replies.length;
  const open = new Map(openDecisions(review.items).map((i) => [i.slot as SlotId, i]));
  const found = new Map<SlotId, { claim: string; by: By; m: { text: string; start: number; end: number } }>();

  for (const a of aiItems ?? []) {
    if (!a.slot || !open.has(a.slot) || found.has(a.slot)) continue;
    const m = findQuote(reply, a.quote);
    // A vague word always blocks Confirmed, in replies too ("deadline is asap" stays open).
    if (m && !m.ambiguous && !findVague(m.text).length && numbersAgree(a.claim, m.text)) found.set(a.slot, { claim: a.claim, by: "ai", m });
  }
  for (const f of findCodeFacts(reply)) {
    if (open.has(f.slot) && !found.has(f.slot) && !findVague(f.text).length) found.set(f.slot, { claim: f.claim, by: "code", m: f });
  }

  const at = now.toISOString();
  // Log in question order (most important first).
  const log = [...review.log, ...[...open.keys()].filter((s) => found.has(s)).map((s) =>
    ({ at, question: slotFor(review.projectType, s).name, answer: found.get(s)!.m.text }))];
  const items = review.items.map((i) => {
    const hit = i.slot ? found.get(i.slot) : undefined;
    if (!hit || open.get(i.slot as SlotId)?.id !== i.id) return i;
    return {
      ...i, label: "confirmed" as const, by: hit.by, claim: hit.claim, priority: undefined, why: undefined,
      quote: { text: hit.m.text, start: hit.m.start, end: hit.m.end, source: "reply" as const, reply: index },
    };
  });
  return { ...refresh(review, items), replies: [...review.replies, reply], log };
}

/** Clauses with real content that no item used, so nothing the client said is silently ignored. */
function findNotUsed(request: string, items: Item[]): string[] {
  const spans = items.filter((i) => i.quote?.source === "client").map((i) => i.quote!);
  const out: string[] = [];
  const re = /[^.,;!?।\n]+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(request))) {
    const text = m[0].trim();
    const start = m.index;
    const end = start + m[0].length;
    const words = text.split(/\s+/).filter((w) => !GREETING.test(w));
    if (words.length < 3) continue; // greetings and fragments are noise, not content
    if (spans.some((q) => q.start < end && q.end > start)) continue;
    out.push(text);
  }
  return out;
}

// ---------- corrections ----------

/** A settled point the client's message changes, e.g. Budget: 20k → 25k. */
export type Correction = { itemId: string; slot: SlotId; name: string; from: string; to: string; quote: { text: string; start: number; end: number } };

/**
 * Finds amounts, dates and counts in a client's message that differ from points already settled
 * ("the budget is 25k, not 20k"). Proposals only: nothing changes until applyCorrection.
 */
export function findCorrections(review: Review, text: string): Correction[] {
  const msg = cleanChat(text);
  const out: Correction[] = [];
  for (const f of findCodeFacts(msg)) {
    const it = review.items.find((i) => i.slot === f.slot && i.label === "confirmed");
    if (!it || findVague(f.text).length) continue;
    const was = it.quote?.text ?? it.claim;
    const nums = (s: string) => (s.match(/\d[\d,.]*/g) ?? []).join("|");
    if (nums(was) && nums(was) === nums(f.text)) continue; // same value said again
    if (norm(was) === norm(f.text)) continue;
    out.push({ itemId: it.id, slot: f.slot, name: slotFor(review.projectType, f.slot).name, from: it.claim, to: f.claim, quote: { text: f.text, start: f.start, end: f.end } });
  }
  return out;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9₹]+/g, " ").trim();

/** The freelancer agrees with a correction: the point now quotes the client's new words. */
export function applyCorrection(review: Review, text: string, c: Correction, now = new Date()): Review {
  const reply = cleanChat(text);
  const index = review.replies.length;
  const items = review.items.map((i) => (i.id !== c.itemId ? i : {
    ...i, label: "confirmed" as const, by: "code" as const, claim: c.to, priority: undefined, why: undefined,
    quote: { ...c.quote, source: "reply" as const, reply: index },
  }));
  const log = [...review.log, { at: now.toISOString(), question: `${c.name} (changed)`, answer: c.quote.text }];
  return { ...refresh(review, items), replies: [...review.replies, reply], log };
}
