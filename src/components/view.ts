// Display logic for the workspace, kept out of the React components so it can be unit-tested.
// Everything here only reads a Review; nothing here decides a label (the engine does that).

import type { By, Item, Label, Question, Review, SlotId } from "@/lib/types";
import { PLAIN_PRIORITY } from "@/lib/engine/slots";
import { applyAnswer, applyCorrection, findCorrections, openDecisions, type Correction } from "@/lib/engine/review";
import { PROJECT_TYPES, slotFor } from "@/lib/engine/projectTypes";

/** Same limit as MAX_CHARS in src/lib/api/handleReview.ts (a test keeps them equal). Kept here so
 *  the browser bundle doesn't pull in the server's validation code. */
export const MAX_CHARS = 4000;

// ---------------------------------------------------------------- left pane: highlights

export type Segment =
  | { kind: "plain"; text: string }
  | { kind: "confirmed" | "unclear"; text: string; itemId: string };

/** Splits the client's (masked) message into plain text and highlighted quotes.
 *  Only quotes from the client's message have positions in it; overlapping quotes keep the first. */
export function segments(review: Review): Segment[] {
  const text = review.request;
  const marks = review.items
    .filter((i) => i.quote?.source === "client" && i.quote.start >= 0 && i.quote.end <= text.length)
    .map((i) => ({ start: i.quote!.start, end: i.quote!.end, item: i }))
    .sort((a, b) => a.start - b.start || b.end - a.end);

  const out: Segment[] = [];
  let pos = 0;
  for (const m of marks) {
    if (m.start < pos) continue; // overlaps an earlier highlight
    if (m.start > pos) out.push({ kind: "plain", text: text.slice(pos, m.start) });
    out.push({
      kind: m.item.label === "confirmed" ? "confirmed" : "unclear",
      text: text.slice(m.start, m.end),
      itemId: m.item.id,
    });
    pos = m.end;
  }
  if (pos < text.length) out.push({ kind: "plain", text: text.slice(pos) });
  return out;
}

// ---------------------------------------------------------------- right pane: the brief

export type BriefLine = {
  item: Item;
  status: Label;
  statusText: string; // "Confirmed" · "From reply" · "By you" · "Unclear" · "Missing"
  icon: string; // ✓ · ✎ · ? · !
  name: string; // the decision's name, e.g. "Deadline" ("" for loose facts)
  text: string; // the brief line
  desc: string; // for open decisions: what still needs deciding ("" otherwise)
  options: string[]; // tap-to-answer chips for open decisions
  open: boolean; // still to be confirmed
  provenance: string; // who produced it: AI, code or you (never a confidence %)
};

export type BriefGroup = { title: string; lines: BriefLine[] };

const PROVENANCE: Record<By, string> = {
  ai: "AI found, code checked",
  code: "Found by code",
  user: "Added by you",
};

export function briefLine(review: Review, item: Item): BriefLine {
  const slot = item.slot ? slotFor(review.projectType, item.slot) : null;
  const open = item.label !== "confirmed";
  const fromReply = item.quote?.source === "reply";
  const [statusText, icon] =
    item.label === "missing" ? ["Missing", "!"]
    : item.label === "unclear" ? ["Unclear", "?"]
    : item.by === "user" ? ["By you", "✎"]
    : fromReply ? ["From reply", "✓"]
    : ["Confirmed", "✓"];
  return {
    item,
    status: item.label,
    statusText,
    icon,
    name: slot?.name ?? "",
    text: open && slot ? `[TO BE CONFIRMED — ${slot.desc}]` : claimText(item.claim, slot?.name),
    desc: open && slot ? slot.desc : "",
    options: open && slot ? slot.options : [],
    open,
    provenance: PROVENANCE[item.by],
  };
}

/** The claim without a label the line already shows: "Budget: 20k tak" under "Budget" → "20k tak";
 *  "Deliverable: a website" → "a website". */
export function claimText(claim: string, name?: string): string {
  const prefix = (p: string) => claim.toLowerCase().startsWith(`${p.toLowerCase()}:`);
  const label = ["Deliverable", name].find((p) => p && prefix(p));
  return label ? claim.slice(label.length + 1).trim() : claim;
}

/** The brief in reading order: what the client said, what you filled in, then open decisions
 *  by priority (in plain words), then vague words that aren't tied to one decision. */
export function briefGroups(review: Review): BriefGroup[] {
  const line = (i: Item) => briefLine(review, i);
  const said = review.items.filter((i) => i.label === "confirmed" && i.by !== "user" && i.claim);
  const you = review.items.filter((i) => i.label === "confirmed" && i.by === "user");
  const open = openDecisions(review.items);
  const loose = review.items.filter((i) => !i.slot && i.label === "unclear");

  const groups: BriefGroup[] = [
    { title: "Client said", lines: said.map(line) },
    { title: "Confirmed by you", lines: you.map(line) },
    ...(["P1", "P2", "P3"] as const).map((p) => ({
      title: PLAIN_PRIORITY[p],
      lines: open.filter((i) => i.priority === p).map(line),
    })),
    { title: "Other vague words", lines: loose.map(line) },
  ];
  return groups.filter((g) => g.lines.length > 0);
}

// ---------------------------------------------------------------- risk meter and top bar

export type RiskView = {
  level: Review["risk"]["level"];
  text: string;
  badge: string; // "High risk" · "Almost there" · "Ready to quote"
  detail: string; // "5 to ask before quoting" · "2 to ask before starting" · "Every key decision is settled"
  settled: number;
  total: number;
  percent: number; // bar width, never below 6 so the bar is always visible
};

export function riskView(review: Review): RiskView {
  const decisions = review.items.filter((i) => i.slot);
  const settled = decisions.filter((i) => i.label === "confirmed").length;
  const total = decisions.length;
  const p2 = openDecisions(review.items).filter((i) => i.priority === "P2").length;
  const { level, p1Open } = review.risk;
  const text =
    level === "high" ? `High risk: ${p1Open} to ask before quoting`
    : level === "medium" ? `Almost there: ${p2} to ask before starting`
    : "Ready to quote";
  const [badge, detail] =
    level === "high" ? ["High risk", `${p1Open} to ask before quoting`]
    : level === "medium" ? ["Almost there", `${p2} to ask before starting`]
    : ["Ready to quote", "Every key decision is settled"];
  return { level, text, badge, detail, settled, total, percent: Math.max(6, Math.round((settled / (total || 1)) * 100)) };
}

/** One small block per decision, in checklist order, for the segmented readiness bar. */
export type SlotCell = { slot: SlotId; name: string; kind: "client" | "reply" | "user" | "unclear" | "missing" };

export function slotCells(review: Review): SlotCell[] {
  return review.items
    .filter((i) => i.slot)
    .map((i) => ({
      slot: i.slot as SlotId,
      name: slotFor(review.projectType, i.slot as SlotId).name,
      kind: i.label === "missing" ? "missing"
        : i.label === "unclear" ? "unclear"
        : i.by === "user" ? "user"
        : i.quote?.source === "reply" ? "reply"
        : "client",
    }));
}

/** Numbers the highlighted quotes in the client's message in reading order (1, 2, 3…), so a brief
 *  line can point at its words with the same small number. */
export function markNumbers(review: Review): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of segments(review)) if (s.kind !== "plain" && !out.has(s.itemId)) out.set(s.itemId, out.size + 1);
  return out;
}

/** "\"modern\": no testable meaning" → { word: "modern", reason: "no testable meaning" }. */
export function whyParts(why?: string): { word: string; reason: string } | null {
  if (!why) return null;
  const m = /^"([^"]+)":\s*(.*)$/.exec(why);
  return m ? { word: m[1], reason: m[2] } : { word: "", reason: why };
}

export function projectTypeLabel(review: Review): string {
  return PROJECT_TYPES[review.projectType].label;
}

/** The sample cards under the paste box, in SAVED_SAMPLES order (lib/ai/samples.ts), so the server
 *  can answer them from its saved results. */
export const SAMPLE_LABELS = ["One-liner", "Hinglish cafe", "Logo request"];
/** The same, short enough for a 360px phone. */
export const SAMPLE_SHORT = ["One-liner", "Hinglish", "Logo"];
/** The order the examples are offered in (the Hinglish one first: it shows the most). */
export const SAMPLE_ORDER = [1, 0, 2];

// ---------------------------------------------------------------- the freelancer's choices

/** What the freelancer did on top of the engine's result. Kept apart from the Review so it survives
 *  edits to the message and so Undo is just "drop the last answer". */
export type Choices = {
  answers: { slot: SlotId; value: string }[]; // in the order given (last = first to undo)
  ticks: Partial<Record<SlotId, boolean>>; // questions the user ticked or unticked
  corrections?: { slot: SlotId; text: string }[]; // settled points changed by the client, accepted by the user (masked text)
};

export const NO_CHOICES: Choices = { answers: [], ticks: {} };

/** Replays the freelancer's answers and ticks onto a fresh Review. Answers for decisions that are
 *  no longer open (the client's words now settle them) are skipped, never forced. */
export function applyChoices(base: Review, choices: Choices): Review {
  let review = base;
  for (const a of choices.answers) {
    const open = openDecisions(review.items).find((i) => i.slot === a.slot);
    if (open) review = applyAnswer(review, open.id, a.value);
  }
  for (const c of choices.corrections ?? []) {
    const hit = findCorrections(review, c.text).find((x) => x.slot === c.slot);
    if (hit) review = applyCorrection(review, c.text, hit);
  }
  const questions = review.questions.map((q) => ({ ...q, included: choices.ticks[q.slot] ?? q.included }));
  return { ...review, questions };
}

// ---------------------------------------------------------------- the living reply

/** The client's facts, in the order the message lists them (same filter as buildReadback). */
export const saidItems = (review: Review): Item[] =>
  review.items.filter((i) => i.label === "confirmed" && i.by !== "user" && i.claim);

/** The questions the message really asks. */
export function askedQuestions(review: Review): Question[] {
  const open = new Set(openDecisions(review.items).map((i) => i.slot));
  return review.questions.filter((q) => q.included && open.has(q.slot));
}

/** Open points the message doesn't ask about: skipped ones (with their question, to add back) and
 *  the ones that can wait. */
export function waitingItems(review: Review): { item: Item; question?: Question }[] {
  const asked = new Set(askedQuestions(review).map((q) => q.slot));
  return openDecisions(review.items)
    .filter((i) => !asked.has(i.slot as SlotId))
    .map((item) => ({ item, question: review.questions.find((q) => q.slot === item.slot) }));
}

/** The fixed wording of the built chat message (headings and last line), so the screen shows exactly
 *  what gets copied, in every tone. */
export function replyFrame(review: Review, text: string): { heard: string; fallback: string; assumed: string; notIncluded: string; confirm: string; close: string } {
  const lines = text.split("\n");
  const heads = lines.flatMap((l) => /^\*([^*]+:)\*/.exec(l)?.[1] ?? []);
  const mine = review.items.some((i) => i.label === "confirmed" && i.by === "user");
  return {
    heard: heads[0] ?? "",
    fallback: lines[0].replace(/^\*[^*]+\*\s*/, ""),
    assumed: mine ? heads[1] ?? "" : "",
    notIncluded: heads[mine ? 2 : 1] ?? "",
    confirm: askedQuestions(review).length ? heads[heads.length - 1] : "",
    close: text.slice(text.lastIndexOf("\n\n") + 2),
  };
}

export type Step = "send" | "answer" | "lock" | "quote";

/** What to do next. `sent`: this round's message has gone out (a new client reply starts a new round). */
export function nextStep(review: Review, sent: boolean, locked: boolean): Step {
  if (locked) return "quote";
  const asking = askedQuestions(review).length > 0;
  if (sent) return asking ? "answer" : "lock";
  return review.replies.length > 0 && !asking ? "lock" : "send";
}

/** Splits a chat message into plain, *bold* and _italic_ runs, for a faithful preview (the
 *  "why I'm asking" reasons are sent in italics). Underscores inside words are left alone. */
export function chatRuns(text: string): { text: string; bold: boolean; italic?: boolean }[] {
  const out: { text: string; bold: boolean; italic?: boolean }[] = [];
  const re = /\*([^*\n]+)\*|(?<!\w)_([^_\n]+)_(?!\w)/g;
  let pos = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > pos) out.push({ text: text.slice(pos, m.index), bold: false });
    out.push(m[1] !== undefined ? { text: m[1], bold: true } : { text: m[2], bold: false, italic: true });
    pos = m.index + m[0].length;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), bold: false });
  return out;
}

/** A chat message without its *bold* marks, for email. Only marks around whole words go: links and
 *  acceptance codes can contain _ and - and must stay exactly as they are. */
export function withoutBold(text: string): string {
  return text.replace(/(?<![\w*])\*(\S(?:[^*\n]*\S)?)\*(?![\w*])/g, "$1");
}

/** Some mail apps (Outlook on Windows) cut a mailto: link off at about 2,000 characters, which would
 *  break a quote link. Null when the message doesn't fit: copy it and open an empty email instead. */
export function mailtoLink(subject: string, body: string): string | null {
  const url = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.replace(/\r?\n/g, "\r\n"))}`;
  return url.length <= 1900 ? url : null;
}

// ---------------------------------------------------------------- the full window's board

/** How many points the client said clearly, left vague, or didn't mention (same lines as the
 *  widget's "See all N points"). */
export function tally(review: Review): { said: number; unclear: number; missing: number } {
  return {
    said: review.items.filter((i) => i.label === "confirmed").length,
    unclear: review.items.filter((i) => i.label === "unclear").length,
    missing: openDecisions(review.items).filter((i) => i.label === "missing").length,
  };
}

/** Settled points the client's message changes ("the budget is 25k, not 20k"). Points that this same
 *  message settled are left out: those are answers, not corrections. */
export function correctionsIn(review: Review, text: string): Correction[] {
  const at = review.replies.indexOf(text.trim());
  return findCorrections(review, text).filter((c) => {
    const q = review.items.find((i) => i.id === c.itemId)?.quote;
    return !(q?.source === "reply" && q.reply === at);
  });
}

/** The headline of the full window: what to do next, in one plain sentence. */
export function verdict(review: Review): string {
  const { level, p1Open } = review.risk;
  if (level === "high" && hasAnswers(review)) return `${p1Open} left to ask before you quote`;
  if (level === "high") return `Ask ${p1Open} thing${p1Open === 1 ? "" : "s"} before you quote`;
  const p2 = openDecisions(review.items).filter((i) => i.priority === "P2").length;
  if (level === "medium") return `Safe to quote. Ask ${p2} thing${p2 === 1 ? "" : "s"} before you start`;
  return "Ready to quote. Every key decision is settled";
}

/** Whether anything was settled after the first message: by the freelancer, or by a client reply. */
export const hasAnswers = (review: Review): boolean =>
  review.items.some((i) => i.label === "confirmed" && (i.by === "user" || i.quote?.source === "reply"));

/** The headline once the scope is locked: no risk talk, only what is still open. */
export function lockedVerdict(review: Review): string {
  const n = openDecisions(review.items).length;
  return n ? `${n} point${n === 1 ? "" : "s"} still to confirm` : "Every point is settled";
}
