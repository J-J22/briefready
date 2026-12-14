// What is owed on a deal, when, and the late-payment interest. Pure: no store, no AI.
//
// Due dates follow the agreement's own clauses: an advance is due before work starts; the rest is
// due N days after delivery (the work counts as accepted the day it's delivered unless the client
// objects in writing). If the client did object, the freelancer marks the fixed work delivered
// again and the latest delivery counts.
//
// Interest (MSMED Act 2006, s.15-16) is worked out only for a Udyam-registered micro or small
// business, only on money due after delivery: compound, monthly rests, 3 x the RBI Bank Rate, from
// the day after the due date, and the due date can't be later than 45 days after acceptance.
// An estimate to help a conversation, not legal advice.

import { milestones } from "./contract";
import type { Deal } from "./deal";

/** RBI Bank Rate (% a year) and the day it was announced. Add a line when the RBI changes it. */
export const BANK_RATES: { from: string; pct: number }[] = [
  { from: "2026-10-07", pct: 5.75 },
  { from: "2026-12-04", pct: 6.25 },
];
export const MSMED_MAX_DAYS = 45;

const DAY = 86_400_000;
/** The calendar day in India, whatever the server's time zone. */
export const istDay = (d: Date | string) => new Date(new Date(d).getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
const utc = (day: string) => new Date(`${day}T00:00:00Z`);
export const addDays = (day: string, n: number) => new Date(utc(day).getTime() + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (a: string, b: string) => Math.round((utc(b).getTime() - utc(a).getTime()) / DAY);
/** Same day n months later; the month's last day when it has no such day (31 Jan → 28 Feb). */
export function addMonths(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + n + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + n, Math.min(d, last))).toISOString().slice(0, 10);
}

/** The rate in force on a day (before the table starts: its first entry). */
export function bankRateOn(day: string): number {
  return [...BANK_RATES].reverse().find((r) => r.from <= day)?.pct ?? BANK_RATES[0].pct;
}

/** Compound interest in paise on an amount due on `due` and still unpaid on `today`. */
export function lateInterest(amountPaise: number, due: string, today: string): number {
  if (today <= due) return 0;
  let balance = amountPaise, at = due;
  for (let k = 1; addMonths(due, k) <= today; k++) {
    balance *= 1 + (3 * bankRateOn(at)) / 100 / 12;
    at = addMonths(due, k);
  }
  balance *= 1 + ((3 * bankRateOn(at)) / 100) * (daysBetween(at, today) / 365);
  return Math.round(balance - amountPaise);
}

/** The yearly rate (or range) lateInterest used, in words. */
export function interestRate(due: string, today: string): string {
  const used = [3 * bankRateOn(due)];
  for (let k = 1; addMonths(due, k) <= today; k++) used.push(3 * bankRateOn(addMonths(due, k)));
  const low = Math.min(...used), high = Math.max(...used), pct = (n: number) => `${n.toFixed(2)}%`;
  if (low !== high) return `${pct(low)} to ${pct(high)} a year`;
  return `${low === 3 * bankRateOn(today) ? "now " : ""}${pct(low)} a year`;
}

export type Paid = { n: number; at: string; via: "razorpay" | "manual" };
export type Owed = {
  n: number; // milestone number: 1 = advance (or the full fee), 2 = balance
  title: string;
  amountPaise: number;
  afterDelivery: boolean;
  paidAt: string | null;
  due: string | null; // null = not known yet (the work isn't delivered)
  overdueDays: number;
  interestPaise: number | null; // null = the Act's interest doesn't apply
};

export function owed(deal: Deal, state: { delivered?: string | null; paid?: Paid[] }, now = new Date()): Owed[] {
  const today = istDay(now);
  const list = milestones(deal);
  const upfront = deal.adv !== null;
  return list.map((m) => {
    const afterDelivery = !(upfront && m.position === 1);
    const paidAt = state.paid?.find((p) => p.n === m.position)?.at ?? null;
    const terms = deal.c?.pd ?? 15;
    const days = deal.c?.ud ? Math.min(terms, MSMED_MAX_DAYS) : terms;
    const due = afterDelivery && state.delivered ? addDays(istDay(state.delivered), days) : null;
    const overdueDays = due && !paidAt ? Math.max(0, daysBetween(due, today)) : 0;
    return {
      n: m.position, title: m.title, amountPaise: m.amountPaise, afterDelivery, paidAt, due, overdueDays,
      interestPaise: overdueDays && deal.c?.ud ? lateInterest(m.amountPaise, due!, today) : null,
    };
  });
}

/** What the client can pay now: the advance once accepted, the rest once delivered. */
export const payable = (list: Owed[], delivered: boolean): Owed | null => list.find((o) => !o.paidAt && (!o.afterDelivery || delivered)) ?? null;

/** ₹1,234 or ₹1,234.50 */
export function formatPaise(p: number): string {
  return `₹${(p / 100).toLocaleString("en-IN", { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
}
