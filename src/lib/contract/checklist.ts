// The dispute checklist (docs/FLOW.md §16.1): the ONLY things margin notes may
// raise. Common causes of freelance disputes, not law (so every note is marked
// "pending legal review" and never claims a legal effect). Items the rules
// engine already covers (non-compete, payment term, ownership, penalty,
// indemnity, credit) are not repeated here.
//
// The AI only judges, per item, whether a deal already covers it, and words
// the suggestion for that deal (src/ai/disputes.ts). Any number, date or list
// the clause needs comes from the user or from the defaults below, filled in by
// code through placeholders: {date}, {days}, {rounds}, {materials}. Never the AI.
import type { DealAnswers } from "./answers";

export type InputKind = "date" | "days" | "rounds" | "materials" | "formats";

export type ChecklistItem = {
  id: string;
  /** "The deal doesn't say …" — what the AI checks for. */
  checks: string;
  /** One plain sentence: why this causes disputes. */
  why: string;
  /** The contract heading the added clause goes under. */
  heading: string;
  /** Our own wording, used when the AI's is rejected. May hold placeholders. */
  wording: string;
  /** What the user fills in before "Use this", if anything. */
  input?: { kind: InputKind; label: string; default?: number };
  /** Only for some deals (e.g. a late first payment matters only when the fee is split). */
  appliesTo?: (a: DealAnswers) => boolean;
};

// Bump when any wording changes: saved readings were worded against the old examples.
export const CHECKLIST_VERSION = "3"; // 3: DSP-FORMAT says "handed over in", as the contract does

export const CHECKLIST: ChecklistItem[] = [
  {
    id: "DSP-DATE",
    checks: "when the work will be delivered (a delivery date or deadline)",
    why: "Without a delivery date, a late-delivery complaint and a late-payment complaint have nothing to measure against.",
    heading: "Delivery date",
    // The contract's own "Delivery date" clause reuses this wording (terms.ts).
    wording: "The Creator will deliver the work by {date}, subject to any delays this agreement says move that date.",
    input: { kind: "date", label: "Delivery date" },
    // Covered once the deal has its own delivery date (Q3: read from the text, or set in Edit details).
    appliesTo: (a) => !a.delivery?.date,
  },
  {
    id: "DSP-FORMAT",
    checks: "the file formats, or how the finished work is handed over",
    why: "\"That's not the file we needed\" is a common reason to hold back payment.",
    heading: "Files",
    wording: "The finished work will be handed over in {formats}.",
    input: { kind: "formats", label: "File formats, e.g. PDF and PNG" },
    appliesTo: (a) => !a.delivery?.formats,
  },
  {
    id: "DSP-FEEDBACK",
    checks: "how long the client has to give feedback on drafts",
    why: "Slow feedback quietly pushes the work late, and then the delay gets blamed on you.",
    heading: "Feedback",
    wording:
      "The Client will give feedback on each draft within {days} working days. If feedback comes later, the delivery date moves by the same number of days. This covers drafts; acceptance of the finished work is under Payment.",
    input: { kind: "days", label: "Working days for feedback", default: 5 },
  },
  {
    id: "DSP-REVCOUNT",
    checks: "how many rounds of revisions are included in the fee",
    why: "\"One more change\" without a limit is the most common way a fixed fee stops covering the work.",
    heading: "Revisions",
    wording:
      "{rounds} of revisions are included in the fee. Further changes, and any work beyond the agreed scope, will be quoted and paid separately.",
    input: { kind: "rounds", label: "Rounds of revisions included", default: 2 },
    // Asked until the deal sets a number of rounds (FLOW §18, 3.7).
    appliesTo: (a) => a.revisions?.unlimited !== true && a.revisions?.included === undefined,
  },
  {
    id: "DSP-ADVANCE",
    checks: "what happens if the first payment arrives late",
    why: "When the first payment is late but the deadline isn't, you end up working on credit.",
    heading: "Start of work",
    wording: "If a payment is due before work starts, work starts when it is received, and the delivery date moves by any delay in it.",
    appliesTo: (a) => (a.payment?.milestones?.length ?? 0) > 1,
  },
  {
    id: "DSP-CANCEL",
    checks: "what the client pays if they cancel the work midway",
    why: "A project cancelled halfway often ends with nothing paid for the work already done.",
    heading: "Cancellation",
    wording:
      "If the Client cancels in writing after work has started, the Client will pay every payment already due, plus a share of the next unpaid payment in proportion to the work completed by the cancellation date. The Creator will send the drafts made so far with the final invoice.",
  },
  {
    id: "DSP-MATERIALS",
    checks: "what the client must supply (content, logos, access) and by when",
    why: "Work often stalls waiting for the client's material, and the delay gets counted against you.",
    heading: "What the Client provides",
    wording:
      "The Client will provide {materials} by {date}, and confirms it has the right to let the Creator use them. Any delay moves the delivery date by the same number of days.",
    input: { kind: "materials", label: "What the client must supply" },
  },
  {
    id: "DSP-WORKFILES",
    checks: "whether working or source files (layered, editable files) are included",
    why: "Clients often expect the editable source files too, and refuse to pay without them.",
    heading: "Working files",
    wording: "Working and source files are not included unless they are listed in the work above.",
  },
  {
    id: "DSP-EXPENSES",
    checks: "who pays third-party costs (fonts, stock images, travel, printing)",
    why: "Costs nobody agreed on, like a stock photo or a font licence, turn into a fight over the invoice.",
    heading: "Third-party costs",
    wording: "Third-party costs, such as fonts, stock images or travel, are paid by the Client and agreed in writing before they are incurred.",
  },
  {
    id: "DSP-WRITTEN",
    checks: "what counts as written approval or feedback",
    why: "\"I never approved that\" is hard to answer when approvals happened in a call.",
    heading: "Written approval",
    wording:
      "Approval, feedback or an objection sent by email or message from the email address or phone number each side has used for this project counts as given in writing. This does not apply to the signed assignment of copyright.",
  },
  {
    id: "DSP-PORTFOLIO",
    checks: "whether the creator may show the work in a portfolio",
    why: "Without it, showing your own work later can become a dispute of its own.",
    heading: "Portfolio",
    wording:
      "Even after any assignment of copyright, the Creator may show the work in the Creator's portfolio and say the Creator made it, once the Client has made the work public, or earlier if the Client agrees in writing.",
  },
];

export const CHECKLIST_IDS = new Set(CHECKLIST.map((c) => c.id));
export const SHOW_AT_MOST = 3;

export function checklistFor(a: DealAnswers): ChecklistItem[] {
  return CHECKLIST.filter((c) => !c.appliesTo || c.appliesTo(a));
}

// The placeholders each item's wording needs (and the AI's wording must keep).
export function placeholdersIn(text: string): string[] {
  return [...text.matchAll(/\{(date|days|rounds|materials|formats)\}/g)].map((m) => m[1]!);
}
