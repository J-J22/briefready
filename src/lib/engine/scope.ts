// A. Scope card: turn a checked brief into the agreement both sides say OK to.
//
// Built only from what is settled (client's quoted words, code-found facts, the freelancer's own
// answers). Anything still open is listed as "still to confirm", never filled in. Locking saves a
// snapshot (in the user's browser) that the change check (B) later compares new asks against.

import type { Item, LockedScope, Review, ScopeCard, SlotId, Tone } from "@/lib/types";
import { openDecisions, withoutAsked } from "./review";
import { PROJECT_TYPES, slotFor } from "./projectTypes";
import { voice } from "./voice";
import { formatBudget } from "./codeFacts";

const FIELD_SLOTS: SlotId[] = ["revisions", "approver", "deadline", "budget"];
/** Settled, but terms of the job rather than things delivered ("Client sends text + photos"). */
const TERM_SLOTS: SlotId[] = ["content", "brand", "hosting", "maintenance", "done"]; // "done" is how the work is accepted, not a deliverable

/** "Budget: 30k" / "Budget up to ₹20,000" / "Deadline: by 10 Jan" → "30k" / "Up to ₹20,000" / "By 10 Jan". */
const strip = (claim: string) => {
  const t = claim.replace(/^(Deliverable|Budget|Deadline)\b:?\s*/i, "").replace(/\s+/g, " ").trim() || claim.trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
};

/** "No SEO or blog in phase 1" → "SEO or blog in phase 1": an answer that rules things out, not a deliverable. */
const EXCLUSION = /^(?:no|not|without|exclude|excluding|keep out)\b\s*/i;
const isExclusion = (i: Item) => i.slot === "scope" && EXCLUSION.test(i.claim.replace(/^[^:]*:\s*/, "").trim());

function confirmedFor(items: Item[], slot: SlotId): Item | undefined {
  return items.find((i) => i.label === "confirmed" && i.slot === slot);
}

export function buildScopeCard(review: Review): ScopeCard {
  const confirmed = review.items.filter((i) => i.label === "confirmed" && i.claim);
  // "Text and photos: Client sends text + photos" (a client's answer) → "Client sends text + photos".
  const unlabel = (i: Item) => {
    if (!i.slot) return i.claim;
    const name = slotFor(review.projectType, i.slot).name;
    return i.claim.startsWith(`${name}: `) ? i.claim.slice(name.length + 2) : i.claim;
  };
  const projectItem = confirmed.find((i) => i.slot === null && i.by !== "user");
  // A client's answer is stored as "Final approval: You sign off alone": drop the repeated label.
  const field = (s: SlotId) => {
    const it = confirmedFor(review.items, s);
    if (!it) return null;
    const name = slotFor(review.projectType, s).name;
    const claim = it.claim.startsWith(`${name}: `) ? it.claim.slice(name.length + 2) : it.claim;
    return s === "budget" && /^budget:/i.test(it.claim) ? strip(formatBudget(claim)) : strip(claim);
  };
  return {
    project: projectItem ? strip(projectItem.claim) : PROJECT_TYPES[review.projectType].label,
    projectType: review.projectType,
    deliverables: confirmed
      .filter((i) => i !== projectItem && !isExclusion(i) && !(i.slot && (FIELD_SLOTS.includes(i.slot) || TERM_SLOTS.includes(i.slot))))
      .map((i) => ({ claim: strip(unlabel(i)), quote: i.quote, by: i.by })),
    alsoAgreed: confirmed
      .filter((i) => i.slot && TERM_SLOTS.includes(i.slot))
      .map((i) => ({ claim: strip(unlabel(i)), quote: i.quote, by: i.by })),
    notIncluded: (() => {
      const own = confirmed.filter(isExclusion).map((i) => i.claim.replace(/^[^:]*:\s*/, "").trim().replace(EXCLUSION, ""));
      const said = own.join(" ").toLowerCase();
      // Defaults the client's own exclusion already covers ("SEO or blog in phase 1" covers "SEO") are not repeated.
      const openSlots = new Set(review.items.filter((i) => i.slot && i.label !== "confirmed").map((i) => i.slot));
      const stillOpen = (x: string) => (openSlots.has("brand") && /logo|brand/i.test(x)) || (openSlots.has("hosting") && /hosting|domain/i.test(x));
      const defaults = withoutAsked(review.notIncluded.split(/,\s*/), review).map((s) => s.trim()).filter((s) => s && !said.includes(s.toLowerCase()) && !stillOpen(s));
      return [...own, ...defaults];
    })(),
    revisions: field("revisions"),
    approver: field("approver"),
    deadline: field("deadline"),
    budget: field("budget"),
    open: openDecisions(review.items).map((i) => {
      const s = slotFor(review.projectType, i.slot as SlotId);
      return { slot: s.id, name: s.name, priority: s.priority };
    }),
  };
}

export type ScopeFormat = "chat" | "email" | "markdown" | "plain";

const L: Record<Tone, {
  title: string; deliverables: string; also: string; notIncluded: string; revisions: string; approver: string;
  deadline: string; budget: string; tbc: string; open: string; ok: (b: (s: string) => string) => string;
}> = {
  formal: {
    title: "Project scope", deliverables: "Deliverables", also: "Also agreed", notIncluded: "Not included", revisions: "Revisions",
    approver: "Final approval", deadline: "Deadline", budget: "Budget", tbc: "to be confirmed",
    open: "Still to confirm", ok: (b) => `If this is correct, please reply ${b("OK")} and I will treat it as our agreed scope.`,
  },
  casual: {
    title: "Project scope", deliverables: "Deliverables", also: "Also agreed", notIncluded: "Not included", revisions: "Revisions",
    approver: "Final approval", deadline: "Deadline", budget: "Budget", tbc: "to be confirmed",
    open: "Still to confirm", ok: (b) => `Reply ${b("OK")} to lock this scope.`,
  },
  hinglish: {
    title: "Project scope", deliverables: "Kya milega", also: "Yeh bhi tay hua", notIncluded: "Isme shamil nahi", revisions: "Revisions",
    approver: "Final approval", deadline: "Deadline", budget: "Budget", tbc: "abhi confirm karna hai",
    open: "Abhi confirm karna hai", ok: (b) => `Sab sahi hai toh ${b("OK")} reply kar do, yahi scope final rahega.`,
  },
};

/** The scope as a message to send: short, one line per field, ending with "Reply OK". */
export function buildScopeMessage(card: ScopeCard, opts: { tone?: Tone; format?: ScopeFormat } = {}): string {
  const tone = opts.tone ?? "casual";
  const format = opts.format ?? "chat";
  const t = L[tone];
  const b = (s: string) => (format === "chat" ? `*${s}*` : format === "markdown" ? `**${s}**` : s);
  const v = (x: string | null) => (x ? voice(x, "freelancer") : `[${t.tbc}]`);
  const say = (x: string) => voice(x, "freelancer");
  const lines = [
    `${b(t.title)}: ${card.project}`,
    `${b(t.deliverables)}: ${card.deliverables.length ? card.deliverables.map((d) => say(d.claim)).join("; ") : `[${t.tbc}]`}`,
    ...(card.alsoAgreed.length ? [`${b(t.also)}: ${card.alsoAgreed.map((d) => say(d.claim)).join("; ")}`] : []),
    `${b(t.notIncluded)}: ${card.notIncluded.join(", ")}`,
    `${b(t.revisions)}: ${v(card.revisions)}`,
    `${b(t.approver)}: ${v(card.approver)}`,
    `${b(t.deadline)}: ${v(card.deadline)}`,
    `${b(t.budget)}: ${v(card.budget)}`,
  ];
  const openNames = card.open.filter((o) => !FIELD_SLOTS.includes(o.slot)).map((o) => o.name);
  if (openNames.length) lines.push(`${b(t.open)}: ${openNames.join(", ")}`);
  return `${lines.join("\n")}\n\n${t.ok(b)}`;
}

/** "2 rounds of changes", "3 revisions max" → 2, 3. Null when no number was agreed. */
export function parseRevisions(text: string | null): number | null {
  if (!text) return null;
  const words: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, ek: 1, do: 2, teen: 3 };
  const m = text.match(/\b(\d+|one|two|three|four|five)\b/i)
    ?? text.match(/\b(ek|do|teen)\s+(?:rounds?|baar)\b/i);
  if (!m) return null;
  const n = /^\d+$/.test(m[1]) ? Number(m[1]) : words[m[1].toLowerCase()];
  return n && n < 50 ? n : null;
}

/** Saves the agreement. The browser keeps it (nothing goes to a server). */
export function lockScope(review: Review, now = new Date()): LockedScope {
  const card = buildScopeCard(review);
  return {
    id: `scope-${now.getTime().toString(36)}`,
    lockedAt: now.toISOString(),
    request: review.request,
    card,
    items: review.items.filter((i) => i.label === "confirmed"),
    revisionsAllowed: parseRevisions(card.revisions),
    revisionsUsed: 0,
  };
}

/** Count one more revision round. Returns a new LockedScope (handy for Undo). */
export function countRevision(locked: LockedScope): LockedScope {
  return { ...locked, revisionsUsed: locked.revisionsUsed + 1 };
}

const R: Record<Tone, { within: (u: number, a: number) => string; over: (a: number, p?: string) => string; none: string }> = {
  formal: {
    within: (u, a) => `Thanks for the feedback. This is revision round ${u} of the ${a} included in our scope.`,
    over: (a, p) => `Thanks for the feedback. We have used all ${a} included revision rounds, so this would be an additional round${p ? ` at ${p}` : ""}. Shall I go ahead?`,
    none: "Thanks for the feedback. As a revision limit wasn't agreed, could we agree on the number of rounds before I continue?",
  },
  casual: {
    within: (u, a) => `Got your notes! This is round ${u} of ${a} included revisions.`,
    over: (a, p) => `Got your notes! We've used all ${a} included revision rounds, so this one would be an extra round${p ? ` at ${p}` : ""}. Reply YES and I'll start.`,
    none: "Got your notes! We didn't agree a revision limit, so shall we fix the number of rounds before I continue?",
  },
  hinglish: {
    within: (u, a) => `Notes mil gaye! Yeh ${a} included revisions mein se round ${u} hai.`,
    over: (a, p) => `Notes mil gaye! Agreed ${a} revision rounds complete ho chuke hain, toh yeh extra round hoga${p ? ` (${p})` : ""}. YES bolo toh start karta hoon.`,
    none: "Notes mil gaye! Revisions ki limit tay nahi hui thi, toh aage badhne se pehle rounds fix kar lein?",
  },
};

/** "Round 2 of 2 used" style message for the round that was just counted. */
export function buildRevisionMessage(locked: LockedScope, opts: { tone?: Tone; extraPrice?: string } = {}): string {
  const r = R[opts.tone ?? "casual"];
  const a = locked.revisionsAllowed;
  if (a === null) return r.none;
  return locked.revisionsUsed <= a ? r.within(Math.max(1, locked.revisionsUsed), a) : r.over(a, opts.extraPrice);
}
