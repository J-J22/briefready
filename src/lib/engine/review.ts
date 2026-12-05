// The rules engine, put together: client message (+ optional AI items) in, a Review out.
//
// Same function in the browser (instant, rules-only) and on the server (with the AI's items).
// The AI never sets a label: it only proposes {slot, claim, quote}. This code checks the quote,
// then decides Confirmed / Unclear / Missing, the priorities, the questions and the risk.

import type { Item, Question, Review, SlotId } from "@/lib/types";
import { cleanChat } from "./normalise";
import { findQuote } from "./match";
import { findVague } from "./vague";
import { findHints } from "./checklist";
import { SLOTS, SLOT_BY_ID } from "./slots";

/** What the AI proposes for one fact. Nothing here is trusted until the quote check passes. */
export type AiItem = { slot: SlotId | null; claim: string; quote: string };

export type ReviewInput = {
  request: string; // already masked (phones/emails) by lib/privacy
  aiItems?: AiItem[]; // absent or undefined = rules-only
  mode?: Review["mode"];
  na?: SlotId[]; // decisions that don't apply (e.g. hosting for a logo job)
};

const MAX_QUESTIONS = 5;
const DEFAULT_INCLUDED = 4;
const PRIORITY_ORDER = { P1: 0, P2: 1, P3: 2 } as const;
const SLOT_ORDER = Object.fromEntries(SLOTS.map((s, i) => [s.id, i])) as Record<SlotId, number>;

const GREETING = /^(hi|hello|hey|hii+|bhai|bro|sir|madam|thanks|thank you|thx|pls|please|regards|ok|okay|ji)$/i;

export function buildReview(input: ReviewInput): Review {
  const request = cleanChat(input.request);
  const na = new Set(input.na ?? []);
  const rulesOnly = input.aiItems === undefined;
  const mode: Review["mode"] = input.mode ?? (rulesOnly ? "rules-only" : "claude");
  const items: Item[] = [];
  const dropped: Review["dropped"] = [];
  const settled = new Set<SlotId>(); // decisions with a Confirmed item
  const touched = new Set<SlotId>(); // decisions with any item (confirmed or unclear)

  // 1. AI items through the quote check ("quote or drop").
  (input.aiItems ?? []).forEach((a, k) => {
    const m = findQuote(request, a.quote);
    if (!m) {
      dropped.push({ claim: a.claim, quote: a.quote });
      return;
    }
    const slot = a.slot && !na.has(a.slot) ? a.slot : null;
    const quote = { text: m.text, start: m.start, end: m.end, source: "client" as const };
    if (m.ambiguous) {
      // A short quote said more than once: ask the person instead of confirming.
      items.push({ id: `ai${k}`, slot, claim: a.claim, label: "unclear", quote,
        why: `"${m.text}" appears ${m.occurrences} times: please confirm` });
    } else {
      items.push({ id: `ai${k}`, slot, claim: a.claim, label: "confirmed", quote });
      if (slot) settled.add(slot);
    }
    if (slot) touched.add(slot);
  });

  // 2. Vague words → Unclear. The first vague word on an unsettled decision represents it;
  //    any others are listed as loose vague words (slot null) so nothing is hidden.
  for (const v of findVague(request)) {
    const slot = v.slot && !na.has(v.slot) ? v.slot : null;
    const owns = slot !== null && !settled.has(slot) && !touched.has(slot);
    items.push({
      id: `v${v.start}`,
      slot: owns ? slot : null,
      claim: owns ? "" : `"${v.text}"`,
      label: "unclear",
      quote: { text: v.text, start: v.start, end: v.end, source: "client" },
      vagueWords: [v.text],
      why: owns ? `"${v.text}": ${v.why}` : v.why,
    });
    if (owns) touched.add(slot);
  }

  // 3. Rules-only: a decision the message mentions isn't Missing, but can't be Confirmed either.
  if (rulesOnly) {
    const hints = findHints(request);
    for (const s of SLOTS) {
      const h = hints[s.id];
      if (!h || touched.has(s.id) || na.has(s.id)) continue;
      items.push({ id: `h${s.id}`, slot: s.id, claim: "", label: "unclear",
        quote: { ...h, source: "client" }, why: `"${h.text}" mentioned: needs the AI pass to confirm` });
      touched.add(s.id);
    }
  }

  // 4. Every remaining decision is Missing.
  for (const s of SLOTS) {
    if (!touched.has(s.id) && !na.has(s.id)) {
      items.push({ id: `m${s.id}`, slot: s.id, claim: "", label: "missing" });
    }
  }

  // 5. Priorities for open decisions (fixed table in slots.ts).
  for (const it of items) {
    if (it.slot && it.label !== "confirmed") it.priority = SLOT_BY_ID[it.slot].priority;
  }

  return {
    request,
    items,
    dropped,
    notUsed: rulesOnly ? [] : findNotUsed(request, items),
    questions: buildQuestions(items),
    risk: riskOf(items),
    mode,
    log: [],
  };
}

/** One question per open decision, most important first; the top few ticked to send. */
export function buildQuestions(items: Item[]): Question[] {
  return openDecisions(items)
    .slice(0, MAX_QUESTIONS)
    .map((it, i) => {
      const s = SLOT_BY_ID[it.slot as SlotId];
      return {
        slot: s.id,
        priority: s.priority,
        text: { ...s.question },
        options: [...s.options],
        included: i < DEFAULT_INCLUDED,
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

/**
 * The freelancer answers an open decision (tap-to-answer chip or typing). The item becomes
 * "Confirmed by you" (quote.source = "user"), its question drops out and the risk updates.
 * Returns a new Review; the old one is untouched (handy for Undo).
 */
export function applyAnswer(review: Review, itemId: string, value: string): Review {
  const items = review.items.map((i) =>
    i.id !== itemId ? i : {
      ...i, label: "confirmed" as const, claim: value, priority: undefined, why: undefined,
      quote: { text: value, start: -1, end: -1, source: "user" as const },
    });
  const included = new Map(review.questions.map((q) => [q.slot, q.included]));
  const questions = buildQuestions(items).map((q) => ({ ...q, included: included.get(q.slot) ?? q.included }));
  return { ...review, items, questions, risk: riskOf(items) };
}

/** Clauses with real content that no item used, so nothing the client said is silently ignored. */
function findNotUsed(request: string, items: Item[]): string[] {
  const spans = items.filter((i) => i.quote && i.quote.source === "client").map((i) => i.quote!);
  const out: string[] = [];
  const re = /[^.,;!?\n]+/g;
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
