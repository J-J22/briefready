// The deal as a document: numbered clauses written from its terms.
// (Fingerprinting of what the client accepts lives in lib/engine/deal.ts.)
//
// Used by the client's page (/c/:token), the "deal.sent" and "deal.accepted"
// events (so the record proves which terms were accepted), and later the
// contract PDF. Plain code: the same terms always give the same words and the
// same fingerprint. The clauses state the terms AS ENTERED, including any the
// rules engine flagged: the freelancer chose to keep them.
import { plainFor, type Topic } from "./plain";
import type { DealAnswers } from "./answers";
import { CHECKLIST } from "./checklist";

// text = the exact wording (governs). question / plain / topic: the readable
// layer, written by code from the same answers (src/domain/plain.ts).
export type Clause = { number: number; heading: string; text: string; question: string; plain: string; topic: Topic };

export type TermsInput = {
  version: number;
  title: string;
  creator: { name: string; udyamNumber: string | null; udyamCategory: string | null };
  client: { name: string | null; email: string | null };
  answers: DealAnswers;
  milestones: { position: number; title: string; amountPaise: number }[];
  /** Wording added by applying suggested fixes (it replaces the generic clause on the same subject). */
  addedClauses?: { ruleId: string; text: string }[];
};

// Which clause heading an added fix belongs to.
const FIX_HEADING: Record<string, string> = {
  "REV-01": "Revisions",
  "NC-01": "Freedom to work",
  "PEN-01": "No fixed penalty",
  "LIAB-01": "Liability and indemnity",
  "IP-01": "Copyright",
  // Contract-import fixes (K2). TERM-01 uses the DSP-CANCEL wording, so they share a heading.
  "IP-02": "Copyright",
  "PAY-06": "Withholding payment",
  "PAY-07": "Interest on late payment",
  "TERM-01": "Cancellation",
  "ROY-01": "Royalties",
  "CRD-01": "Credit",
  // Margin notes (src/law/disputeChecklist.ts): their own headings.
  "DSP-DATE": "Delivery date",
  "DSP-FORMAT": "Files",
  "DSP-FEEDBACK": "Feedback",
  "DSP-REVCOUNT": "Revisions",
  "DSP-ADVANCE": "Start of work",
  "DSP-CANCEL": "Cancellation",
  "DSP-MATERIALS": "What the Client provides",
  "DSP-WORKFILES": "Working files",
  "DSP-EXPENSES": "Third-party costs",
  "DSP-WRITTEN": "Written approval",
  "DSP-PORTFOLIO": "Portfolio",
};

// Whole paise → "₹1,20,000" or "₹1,158.27" (Indian grouping). Integer maths only.
export function formatRupees(paise: number): string {
  const sign = paise < 0 ? "-" : "";
  const abs = Math.abs(paise);
  const rupees = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(Math.floor(abs / 100));
  const rest = abs % 100;
  return rest === 0 ? `${sign}₹${rupees}` : `${sign}₹${rupees}.${String(rest).padStart(2, "0")}`;
}

// "2026-12-15" → "15 December 2026" (the same words "Use this" writes for a date).
export function longDate(iso: string): string {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

// Clause wording was law-checked on 18 Nov 2026 (MSMED s.2(b), s.15, s.16;
// Copyright Act s.18(1), s.19; Bharatiya Sakshya Adhiniyam s.95-96). Rules:
//   - Never point at details that weren't recorded ("as agreed", "the agreed
//     limit"): a document with blanks can't be filled in later by evidence.
//     Terms that need details (a penalty amount, a liability cap, a credit
//     line) block sending until fixed (see TERMS_NEEDING_DETAILS).
//   - Don't print terms the rules engine treats as void (a lyricist waiving
//     royalties, a post-contract non-compete): the freelancer is told instead.
//   - A copyright ASSIGNMENT needs writing signed by the creator (s.19(1)); an
//     email code isn't a legal e-signature. So the agreement is an agreement
//     TO assign, with a signed assignment to follow.

/** Terms that can't be put into the document without details we don't hold. */
export function termsNeedingDetails(a: DealAnswers, added: { ruleId: string }[] = []): string[] {
  const has = (id: string) => added.some((c) => c.ruleId === id);
  const out: string[] = [];
  if (a.penalty?.fixedPenaltyOrLiquidatedDamages) out.push("a fixed penalty needs its amount in writing: apply the suggested fix, or remove it");
  if (a.indemnity?.creatorIndemnifiesClient && a.indemnity.capped && !has("LIAB-01")) out.push("the cap on your liability needs its amount: apply the suggested liability fix");
  if (a.payment?.trigger === "fixed_date") out.push("a fixed payment date can't be recorded yet: choose payment from delivery or from acceptance");
  return out;
}

// The delivery and files wording is the law-checked margin-note wording
// (src/law/disputeChecklist.ts DSP-DATE, DSP-FORMAT), word for word, with the
// deal's own date or formats filled in: one wording whichever way it was set.
const wordingOf = (id: string) => CHECKLIST.find((i) => i.id === id)!.wording;
export const deliveryDateText = (iso: string) => wordingOf("DSP-DATE").replace("{date}", longDate(iso));
export const formatsText = (formats: string) => wordingOf("DSP-FORMAT").replace("{formats}", formats);

export function clausesFor(t: TermsInput): Clause[] {
  const a = t.answers;
  const out: { heading: string; text: string }[] = [];
  const client = t.client.name ?? "the client";

  out.push({
    heading: "Parties",
    text: `This agreement is between ${t.creator.name} ("the Creator") and ${client} ("the Client").`,
  });

  // File formats (Q3): part of what is delivered, so they sit in "The work".
  const formats = a.delivery?.formats;
  if (a.deliverables?.length) {
    out.push({
      heading: "The work",
      text:
        `The Creator will deliver: ${a.deliverables.map((d, i) => `(${i + 1}) ${d}`).join("; ")}.` +
        (formats ? ` ${formatsText(formats)}` : ""),
    });
  } else if (formats) {
    out.push({ heading: "Files", text: formatsText(formats) });
  }
  // A real date, never "as agreed" (law-checker rules above). Recorded as the
  // owner set it; nothing here says what a late delivery costs.
  if (a.delivery?.date) {
    out.push({ heading: "Delivery date", text: deliveryDateText(a.delivery.date) });
  }

  const p = a.payment;
  const ms = t.milestones;
  if (ms.length > 1) {
    const total = ms.reduce((s, m) => s + m.amountPaise, 0);
    out.push({
      heading: "Fee",
      text: `The Client will pay ${formatRupees(total)} in ${ms.length} parts: ${ms.map((m) => `${m.title}, ${formatRupees(m.amountPaise)}`).join("; ")}.`,
    });
  } else if (ms.length === 1 || p?.totalPaise !== undefined) {
    out.push({ heading: "Fee", text: `The Client will pay ${formatRupees(ms[0]?.amountPaise ?? p!.totalPaise!)}.` });
  }

  // Payment: "acceptance" in the MSMED Act's sense: the delivery day, unless
  // the client objects in writing (then the day the corrected work is delivered).
  if (p?.termDays !== undefined && p.trigger !== "fixed_date") {
    if (p.trigger === "on_approval") {
      out.push({ heading: "Payment", text: `Each payment is due within ${days(p.termDays)} of acceptance of the work.` });
    } else if (p.trigger === "on_release") {
      out.push({ heading: "Payment", text: `Each payment is due within ${days(p.termDays)} of the Client releasing or publishing the work.` });
    } else {
      // After an objection, the clock runs from acceptance, never before it (law-checker, 18 Nov).
      out.push({
        heading: "Payment",
        text:
          `Each payment is due within ${days(p.termDays)} of delivery of the work.` +
          (p.deemedAcceptanceDays !== undefined
            ? ` If the Client objects in writing under "Accepting the work", that payment is instead due within ${days(p.termDays)} of the day the work is accepted.`
            : ""),
      });
    }
  }

  // When the work counts as accepted (FLOW §18, 3.1): in every contract, right
  // after Payment, so silence counts as acceptance only where the client agreed
  // to it. Pending legal review (can a contract shorten the Act's 15 days?).
  if (p?.deemedAcceptanceDays !== undefined) {
    const w = days(p.deemedAcceptanceDays);
    out.push({
      heading: "Accepting the work",
      text:
        `The work is accepted on the day it is delivered, unless the Client sends the Creator a written objection within ${w} of delivery.` +
        ` If the Client does, the work is accepted on the day the Creator delivers work that fixes the objection, and the Client has ${w} to object again in writing.` +
        (p.trigger === "on_release" || p.trigger === "fixed_date" ? " This does not change when payment is due." : ""),
    });
  }

  // Only what's actually recorded; "limited to those agreed" would point at nothing.
  if (a.revisions?.unlimited === true) out.push({ heading: "Revisions", text: "The Creator will make revisions until the Client is satisfied." });
  else if (a.revisions?.included !== undefined) {
    const n = a.revisions.included;
    out.push({
      heading: "Revisions",
      text: `${n} ${n === 1 ? "round" : "rounds"} of revisions are included in the fee. Further changes, and any work beyond the agreed scope, will be quoted and paid separately.`,
    });
  } else if (a.revisions?.changeOrderClause === true) {
    out.push({ heading: "Revisions", text: "Work beyond the agreed scope is quoted and paid separately." });
  }

  if (a.dealType === "assignment") {
    const as = a.assignment ?? {};
    const parts = ["The Creator agrees to assign to the Client the copyright in the work described in this agreement"];
    if (as.durationYears !== undefined) parts[0] += `, for ${as.durationYears} years from the date of assignment`;
    if (as.territory) parts[0] += `, in ${as.territory}`;
    parts[0] += ", in return for the fee in this agreement.";
    parts.push("The Creator will sign a written assignment once the Client has paid in full. Until then, the Creator owns the copyright.");
    if (as.unusedRights === "returned_to_you") parts.push("Any assigned right that the Client does not use within 1 year from the date of assignment ends and returns to the Creator.");
    if (as.unusedRights === "never_lapse") parts.push("Assigned rights that the Client does not use do not return to the Creator.");
    out.push({ heading: "Copyright", text: parts.join(" ") });
  }

  if (a.royalties) {
    // A waiver by a lyricist or composer (film / sound recording) is void
    // under s.18(1) provisos, so it isn't printed; nothing here takes royalties away.
    out.push({ heading: "Royalties", text: "Nothing in this agreement takes away any right to royalties the Creator has by law." });
  }
  if (a.credit?.atProducerDiscretion === true) {
    out.push({ heading: "Credit", text: "The Creator's credit is at the Client's discretion." });
  }
  // A post-contract non-compete is likely void (s.27, case law): not printed.
  if (a.indemnity?.creatorIndemnifiesClient === true) {
    out.push({
      heading: "Liability and indemnity",
      text: a.indemnity.capped
        ? "The Creator indemnifies the Client, up to the limit in this clause."
        : "The Creator indemnifies the Client.",
    });
  }

  if (t.creator.udyamNumber && (t.creator.udyamCategory === "micro" || t.creator.udyamCategory === "small")) {
    out.push({
      heading: "MSME registration",
      text:
        `The Creator states that it is registered as a ${t.creator.udyamCategory} enterprise (Udyam registration ${t.creator.udyamNumber}). ` +
        "The Micro, Small and Medium Enterprises Development Act, 2006 may apply to payments under this agreement. If it applies, the agreed payment period " +
        "cannot exceed 45 days from the day of acceptance or deemed acceptance (section 15), and late payment carries compound interest at three times the " +
        "bank rate notified by the Reserve Bank of India (section 16), whatever this agreement says.",
    });
  }

  // Wording added by applying suggested fixes. It replaces the generic clause
  // on the same subject (e.g. the agreed copyright wording).
  // Once the deal has its own delivery date or file formats, those terms win:
  // an older margin-note clause on the same subject isn't printed (no second,
  // possibly different, date or format list).
  for (const added of t.addedClauses ?? []) {
    if (added.ruleId === "DSP-DATE" && a.delivery?.date) continue;
    if (added.ruleId === "DSP-FORMAT" && a.delivery?.formats) continue;
    const heading = FIX_HEADING[added.ruleId] ?? "Agreed change";
    const at = out.findIndex((c) => c.heading === heading);
    const clause = { heading, text: added.text };
    if (at === -1) out.push(clause);
    else out[at] = clause;
  }

  // The plain words are a guide; the exact wording governs (critic, 18 Nov).
  out.push({
    heading: "How to read this agreement",
    text: "The exact wording of each clause above governs. The plain sentences and the summary shown with this agreement are a guide to it.",
  });

  const ctx = { creator: t.creator.name, client: t.client.name ?? "the client", milestoneCount: t.milestones.length };
  return out.map((c, i) => ({ number: i + 1, ...c, ...plainFor(c.heading, c.text, ctx) }));
}

// Does this agreement say silence counts as acceptance? Keyed on the words
// "a written objection within", which the "Accepting the work" clause must keep
// (a test guards it): rewording them would silently switch deemed acceptance off.
// Works for today's
// wording and for agreements accepted before 18 Nov (where the same sentence
// sat inside the Payment clause of payment-from-acceptance deals).
export function hasObjectionWindow(clauses: { text: string }[]): boolean {
  return clauses.some((c) => c.text.includes("a written objection within"));
}
