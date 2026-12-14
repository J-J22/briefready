// The dashboard's one number: how many deals are waiting on someone ("loose ends"), and the
// sentence for each deal. Pure, worked out by code from the deal's record: no AI, nothing guessed.
//
// Every deal is a line with six stations. A loose end is a tangle on the track ahead of it.

import { dealTotals, formatDate, formatINR, type Deal } from "./deal";
import { bankRateOn, formatPaise, istDay, type Owed } from "./payments";
import type { Nudge } from "./reminders";
import type { DealStatus } from "@/lib/api/handleDeals";

export const STATIONS = ["Sent", "Opened", "Accepted", "Started", "Delivered", "Paid"] as const;
export type Tone = "late" | "wait" | "ok" | "none";
export type Line = {
  at: 1 | 2 | 3 | 4 | 5 | 6; // the station it has reached
  loose: boolean; // waiting on someone
  tone: Tone;
  status: string; // a few words for the chip
  next: string; // the next step
  say: [string, string]; // the sentence: its highlighted part, then the rest
  why: string;
};

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
/** Whole days between two moments, counted on the Indian calendar. */
const daysAgo = (from: string, now: Date) => Math.max(0, Math.round((Date.parse(istDay(now)) - Date.parse(istDay(from))) / 86_400_000));
const ago = (n: number) => (n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`);

export function dealLine(deal: Deal, s: DealStatus, sentAt: string, list: Owed[], nudge: Nudge | null, now = new Date()): Line {
  const who = deal.to?.trim().split(/\s+/)[0] || "The client";
  const totalNow = formatINR(dealTotals(deal).total);
  const unpaid = list.filter((o) => !o.paidAt);
  const deliverBy = deal.c?.dd ? `Deliver by ${formatDate(deal.c.dd)}` : "Deliver the work";

  if (list.length && !unpaid.length)
    return { at: 6, loose: false, tone: "ok", status: "Paid in full", next: "Nothing left to do", say: ["Paid in full.", " Nothing left to do here."], why: `${totalNow} received${deal.to ? ` from ${who}` : ""}.` };

  if (s.paidByClient && !s.received) {
    const amount = formatPaise(list[0]?.amountPaise ?? 0);
    return { at: s.delivered ? 5 : 3, loose: true, tone: "wait", status: "Says they paid", next: `Check for ${amount}`, say: [`${who} says ${amount} is paid.`, " Check your account."], why: "If it has arrived, mark it received." };
  }

  const due = unpaid.find((o) => o.due);
  if (s.delivered && due?.due) {
    const amount = formatPaise(due.amountPaise), on = formatDate(due.due);
    if (due.overdueDays > 0) {
      const late = plural(due.overdueDays, "day");
      return {
        at: 5, loose: true, tone: "late", status: `${late} late`, next: `Collect ${amount}`, say: [`${who} is ${late} late`, ` with ${amount}.`],
        why: due.interestPaise ? `About ${formatINR(due.interestPaise / 100)} interest so far: 3 times the RBI bank rate (now ${(3 * bankRateOn(istDay(now))).toFixed(2)}% a year) under the MSMED Act.` : `It was due on ${on}.`,
      };
    }
    return { at: 5, loose: nudge !== null, tone: nudge ? "wait" : "ok", status: `Due ${on.replace(/ \d{4}$/, "")}`, next: `${amount} due ${on}`, say: [`${amount} is due`, ` on ${on}.`], why: "The work is delivered. The payment isn't late yet." };
  }
  if (s.delivered) return { at: 5, loose: false, tone: "ok", status: "Delivered", next: "Collect the payment", say: ["The work is delivered.", ""], why: `${formatPaise(unpaid.reduce((a, o) => a + o.amountPaise, 0))} is still to come.` };

  if (s.received) {
    const rest = unpaid.reduce((a, o) => a + o.amountPaise, 0);
    return { at: 4, loose: false, tone: "ok", status: "On track", next: deliverBy, say: [`${who} has paid ${formatPaise(list.reduce((a, o) => a + (o.paidAt ? o.amountPaise : 0), 0))}.`, ` ${deliverBy}.`], why: `The other ${formatPaise(rest)} is due after delivery.` };
  }
  if (s.accepted) {
    if (!deal.adv) return { at: 3, loose: false, tone: "ok", status: "Accepted", next: deliverBy, say: [`${who} said yes.`, ` ${deliverBy}.`], why: `${totalNow} is due after delivery.` };
    const amount = formatPaise(list[0]?.amountPaise ?? 0);
    return { at: 3, loose: nudge !== null, tone: nudge ? "wait" : "ok", status: nudge ? "Not paid yet" : "Accepted", next: `Advance of ${amount}`, say: nudge ? [`${who} said yes but hasn't paid`, ` the ${amount} advance.`] : [`${who} said yes.`, ` The ${amount} advance comes next.`], why: `Accepted ${ago(daysAgo(s.accepted.at, now))}.` };
  }

  const ended = istDay(now) > deal.until;
  const valid = ended ? `The quote ended on ${formatDate(deal.until)}.` : `${totalNow}. The quote is valid until ${formatDate(deal.until)}.`;
  if (s.opened) {
    const n = daysAgo(s.opened, now);
    return { at: 2, loose: nudge !== null, tone: nudge ? "wait" : "ok", status: ended ? "Quote ended" : nudge ? "No reply yet" : "Opened", next: "Needs a yes", say: [`${who} opened your proposal`, nudge ? ` ${ago(n)} and hasn't decided.` : ` ${ago(n)}.`], why: valid };
  }
  const n = daysAgo(sentAt, now);
  return { at: 1, loose: nudge !== null, tone: "none", status: ended ? "Quote ended" : "Not opened", next: "Waiting to be opened", say: nudge ? [`${who} hasn't opened`, " your proposal yet."] : ["Sent.", ` ${who} hasn't opened it yet.`], why: `Sent ${ago(n)}. ${valid}` };
}

/** Money on accepted deals, in paise. Quotes nobody has accepted aren't counted. */
export function moneyOf(deals: { accepted: boolean; payments: Pick<Owed, "amountPaise" | "paidAt" | "overdueDays">[] }[]): { received: number; coming: number; late: number } {
  const m = { received: 0, coming: 0, late: 0 };
  for (const d of deals) if (d.accepted) for (const p of d.payments) m[p.paidAt ? "received" : p.overdueDays > 0 ? "late" : "coming"] += p.amountPaise;
  return m;
}

/** What needs you first: late money, then payments to check, then quiet clients, then the rest; finished deals last. */
export const urgency = (l: Line): number => (l.tone === "late" ? 0 : l.loose && l.at >= 3 ? 1 : l.loose ? 2 : l.at === 6 ? 4 : 3);
