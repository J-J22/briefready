// Invoices from an accepted deal. Pure: the numbers come from the deal, the addresses from the
// freelancer, nothing from the AI. Which document depends on GST registration:
//
//   no GSTIN                 → "Invoice" for that payment, no tax (only registered people may charge GST)
//   GSTIN, advance received  → "Receipt voucher" (CGST Rule 50)
//   GSTIN, balance / full    → "Tax invoice" for the whole job (Rule 46), less the advance received
//
// Client in the same state: CGST + SGST (UTGST in union territories without a legislature). Another
// state: IGST. Clients outside India, SEZ and reverse charge aren't covered. Not tax advice.

import type { ProjectType } from "@/lib/types";
import { dealTotals, type Deal } from "./deal";
import { milestones } from "./contract";

export const STATES: Record<string, string> = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi", "08": "Rajasthan", "09": "Uttar Pradesh",
  "10": "Bihar", "11": "Sikkim", "12": "Arunachal Pradesh", "13": "Nagaland", "14": "Manipur", "15": "Mizoram", "16": "Tripura", "17": "Meghalaya", "18": "Assam", "19": "West Bengal",
  "20": "Jharkhand", "21": "Odisha", "22": "Chhattisgarh", "23": "Madhya Pradesh", "24": "Gujarat", "26": "Dadra and Nagar Haveli and Daman and Diu", "27": "Maharashtra", "29": "Karnataka",
  "30": "Goa", "31": "Lakshadweep", "32": "Kerala", "33": "Tamil Nadu", "34": "Puducherry", "35": "Andaman and Nicobar Islands", "36": "Telangana", "37": "Andhra Pradesh", "38": "Ladakh",
};
const UTGST = ["04", "26", "31", "35", "38"];

/** A suggested service code; the freelancer checks it. Empty = no safe suggestion. */
export const SAC_HINT: Record<ProjectType, string> = { website: "998314", landing: "998314", app: "998314", branding: "998391", design: "998391", content: "", video: "", other: "" };

/** Format, state code and check digit. */
export function validGstin(g: string): boolean {
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g) || !STATES[g.slice(0, 2)]) return false;
  const abc = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = abc.indexOf(g[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return abc[(36 - (sum % 36)) % 36] === g[14];
}

export type BillDetails = { fromAddress: string; to: string; toAddress: string; toState: string; toGstin: string; sac: string };
export type InvoiceKind = "invoice" | "receipt" | "tax";
export type Invoice = {
  kind: InvoiceKind;
  n: number;
  number: string;
  date: string; // YYYY-MM-DD, India
  from: { name: string; address: string; gstin?: string; state?: string };
  to: { name: string; address: string; gstin?: string; state?: string };
  project: string;
  sac?: string;
  lines: { label: string; paise: number }[];
  taxable: number;
  taxes: { label: string; pct: number; paise: number }[];
  total: number;
  advance: number; // already received, taken off
  due: number;
  paidOn: string | null;
  payBy?: string; // due date, once known
  upi?: string;
  payNote?: string;
  udyam?: string; // the freelancer's registration, when they gave one
};
export const KIND_LABEL: Record<InvoiceKind, string> = { invoice: "Invoice", receipt: "Receipt voucher", tax: "Tax invoice" };

export function invoiceKind(deal: Deal, n: number): InvoiceKind {
  if (!deal.gst) return "invoice";
  return n === 1 && milestones(deal).length > 1 ? "receipt" : "tax";
}

/** Financial year, April to March: "26-27". */
export function financialYear(day: string): string {
  const [y, m] = day.split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${String(start % 100).padStart(2, "0")}-${String((start + 1) % 100).padStart(2, "0")}`;
}
/** "INV/26-27/0001": one unbroken series per document type and year, within the 16-character limit. */
export const invoiceNumber = (kind: InvoiceKind, day: string, seq: number) => `${kind === "receipt" ? "RV" : "INV"}/${financialYear(day)}/${String(seq).padStart(4, "0")}`;

const line = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Checks what the freelancer typed. An error is a sentence to show them. */
export function readDetails(deal: Deal, raw: unknown): { ok: true; details: BillDetails } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const d: BillDetails = {
    fromAddress: line(r.fromAddress, 200), to: line(r.to, 80) || deal.to || "", toAddress: line(r.toAddress, 200),
    toState: line(r.toState, 2), toGstin: line(r.toGstin, 15).toUpperCase(), sac: line(r.sac, 6),
  };
  const no = (error: string) => ({ ok: false as const, error });
  if (!d.to) return no("Add the client's name.");
  if (!deal.gst) return { ok: true, details: { ...d, toGstin: "", sac: "", toState: "" } };
  if (!validGstin(deal.gst.id)) return no("The GSTIN on this quote isn't valid, so a GST invoice can't be made. Fix it on the quote and share it again.");
  if (!d.fromAddress) return no("Add your address. A GST invoice must show it.");
  if (!STATES[d.toState]) return no("Pick the client's state. It decides which GST applies.");
  if (d.toGstin && !validGstin(d.toGstin)) return no("The client's GSTIN isn't valid. Check it, or leave it empty if they don't have one.");
  if (d.toGstin && d.toGstin.slice(0, 2) !== d.toState) return no("The client's GSTIN is from a different state than the one picked.");
  if (!d.toAddress && (d.toGstin || dealTotals(deal).subtotal >= 50_000)) return no("Add the client's address. It's required for this invoice.");
  if (!/^99\d{4}$/.test(d.sac)) return no("Add the 6-digit service code (SAC). It starts with 99.");
  return { ok: true, details: d };
}

/** The document. `advancePaidOn` = the day the advance arrived (null: not received, so nothing is taken off). */
export function buildInvoice(deal: Deal, n: number, d: BillDetails, o: { number: string; date: string; paidOn: string | null; advancePaidOn: string | null; payBy?: string | null }): Invoice | null {
  const ms = milestones(deal), m = ms.find((x) => x.position === n);
  if (!m) return null;
  const kind = invoiceKind(deal, n);
  const base = { kind, n, number: o.number, date: o.date, project: deal.p, paidOn: o.paidOn, ...(o.payBy ? { payBy: o.payBy } : {}), ...(deal.upi ? { upi: deal.upi } : {}), ...(deal.pay ? { payNote: deal.pay } : {}), ...(deal.c?.ud ? { udyam: deal.c.ud.n } : {}) };
  if (!deal.gst) {
    const label = ms.length > 1 ? `${deal.p}: ${m.title.split(",")[0].toLowerCase()}` : deal.p;
    const lines = ms.length > 1 ? [{ label, paise: m.amountPaise }] : deal.lines.map((l) => ({ label: l.label, paise: l.amount * 100 }));
    return { ...base, from: { name: deal.from, address: d.fromAddress }, to: { name: d.to, address: d.toAddress }, lines, taxable: m.amountPaise, taxes: [], total: m.amountPaise, advance: 0, due: o.paidOn ? 0 : m.amountPaise };
  }
  const { pct, id } = deal.gst;
  const t = dealTotals(deal);
  const total = kind === "receipt" ? m.amountPaise : t.total * 100;
  // An advance includes its GST. Kept even, so CGST and SGST are exactly equal.
  const tax = kind === "receipt" ? 2 * Math.round((total * pct) / (100 + pct) / 2) : t.gst * 100;
  const taxable = total - tax;
  const home = id.slice(0, 2);
  const taxes = home === d.toState
    ? [{ label: "CGST", pct: pct / 2, paise: tax / 2 }, { label: UTGST.includes(home) ? "UTGST" : "SGST", pct: pct / 2, paise: tax / 2 }]
    : [{ label: "IGST", pct, paise: tax }];
  const advance = kind === "tax" && ms.length > 1 && o.advancePaidOn ? ms[0].amountPaise : 0;
  return {
    ...base,
    from: { name: deal.from, address: d.fromAddress, gstin: id, state: home },
    to: { name: d.to, address: d.toAddress, state: d.toState, ...(d.toGstin ? { gstin: d.toGstin } : {}) },
    sac: d.sac,
    lines: kind === "receipt" ? [{ label: `Advance for ${deal.p}`, paise: taxable }] : deal.lines.map((l) => ({ label: l.label, paise: l.amount * 100 })),
    taxable, taxes, total, advance, due: o.paidOn ? 0 : total - advance,
  };
}
