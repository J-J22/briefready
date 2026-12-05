// Display logic for the workspace, kept out of the React components so it can be unit-tested.
// Everything here only reads a Review; nothing here decides a label (the engine does that).

import type { By, Item, Label, Review } from "@/lib/types";
import { PLAIN_PRIORITY } from "@/lib/engine/slots";
import { openDecisions } from "@/lib/engine/review";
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
    open,
    provenance: PROVENANCE[item.by],
  };
}

/** The claim without a label the line already shows: "Budget: 20k tak" under "Budget" → "20k tak";
 *  "Deliverable: a website" → "a website". */
function claimText(claim: string, name?: string): string {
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
  return { level, text, settled, total, percent: Math.max(6, Math.round((settled / (total || 1)) * 100)) };
}

export function projectTypeLabel(review: Review): string {
  return PROJECT_TYPES[review.projectType].label;
}

/** The sample buttons under the paste box. Texts must match SAVED_SAMPLES (lib/ai/samples.ts)
 *  so the server can answer them from its saved results. */
export const SAMPLE_LABELS = ['"Build a modern website quickly"', "Hinglish cafe request", 'Logo, "simple & minimal", $50'];
