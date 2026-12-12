// E. Deal page: the quote and agreement both sides see on one page.
//
// Built from the locked scope (A) plus the freelancer's own price and payment terms. Every scope
// line carries the client's words as proof; anything still open says "to be confirmed". The AI
// never fills in a price or a term.
//
// Like the client link (D), everything sits after the "#" in the URL: no server, no accounts, no
// database. The client opens it, reads, and taps Accept: that gives a reply with a short code
// holding their name, the time, and a fingerprint of the exact deal they saw. The freelancer
// pastes the reply back; if the fingerprint doesn't match the deal they sent (say the price in the
// link was edited), it is flagged instead of accepted.
//
// The fingerprint catches changed links; it is not a digital signature. This is a quote and a
// record of acceptance, not legal advice.

import type { LockedScope, ProjectType, Tone } from "@/lib/types";
import { PROJECT_TYPES } from "./projectTypes";
import type { ContractOptions } from "./contract";

export const MAX_DEAL_LINK = 4000; // longer than the client link: it carries the proof quotes (browsers and chat apps handle far more)
const MAX_LINES = 8;
const MAX_SCOPE = 12; // scope lines per list
const MAX_TEXT = 90;
const MAX_QUOTE = 80;

export type PriceLine = { label: string; amount: number }; // amount in rupees

/** What the freelancer types in (never filled by the AI). */
export type DealTerms = {
  lines: PriceLine[];
  advancePct?: number; // e.g. 50 = "50% upfront"
  validDays?: number; // quote valid for N days (default 7)
  gstin?: string; // only registered freelancers add GST
  gstPct?: number; // default 18 when a GSTIN is given
  from: string; // freelancer's name
  to?: string; // client's name
  payNote?: string; // e.g. "UPI or bank transfer"
  upi?: string; // UPI ID (name@bank) for paying the advance by UPI
  contract?: ContractOptions; // F: contract choices (payment days, delivery date, copyright, clauses)
};

/** The deal as both sides see it. Short keys: it travels in the link. */
export type Deal = {
  v: 1;
  t: ProjectType;
  tone: Tone;
  at: string; // created, ISO date (YYYY-MM-DD)
  until: string; // valid until, ISO date
  p: string; // project
  d: { c: string; q?: string }[]; // deliverables: claim + the client's words
  a: { c: string; q?: string }[]; // also agreed (content, brand, hosting, maintenance)
  ni: string[]; // not included
  rev: string | null; // revisions (null = to be confirmed)
  ap: string | null; // final approval
  dl: string | null; // deadline
  open: string[]; // still to confirm
  lines: PriceLine[];
  adv: number | null; // advance %
  gst: { id: string; pct: number } | null;
  from: string;
  to?: string;
  pay?: string;
  upi?: string; // freelancer's UPI ID, for the "Pay the advance" button
  c?: ContractOptions; // contract choices; the clauses are rebuilt from the deal on both sides
};

// ---------- helpers ----------

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const isStr = (x: unknown): x is string => typeof x === "string";
const isDate = (x: unknown): x is string => isStr(x) && /^\d{4}-\d{2}-\d{2}$/.test(x);
/** Local calendar date (a quote made at 01:30 IST is dated that day, not the UTC day before). */
const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** ₹45,200 (Indian digit grouping). */
export function formatINR(n: number): string {
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

function toB64url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(code: string): string | null {
  try {
    const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

/**
 * Short fingerprint of a deal's terms (FNV-1a). Covers every term (scope lines, price, dates,
 * names) but not the proof quotes, which a long link may shorten.
 */
export function dealFingerprint(deal: Deal): string {
  // Tone "casual" was called "whatsapp" before 8 Dec: same fingerprint, so codes for older quotes still match.
  const tone = (deal.tone as string) === "casual" ? "whatsapp" : deal.tone;
  const terms = { ...deal, tone, d: deal.d.map((x) => x.c), a: deal.a.map((x) => x.c) };
  const s = JSON.stringify(terms);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

// ---------- build ----------

export function buildDeal(locked: LockedScope, terms: DealTerms, opts: { tone?: Tone; now?: Date } = {}): Deal {
  const now = opts.now ?? new Date();
  const until = new Date(now.getTime() + (terms.validDays ?? 7) * 86_400_000);
  const c = locked.card;
  const proof = (x: { claim: string; quote?: { text: string; source: string } }) => ({
    c: cut(x.claim, MAX_TEXT),
    ...(x.quote && x.quote.source !== "user" ? { q: cut(x.quote.text, MAX_QUOTE) } : {}),
  });
  const lines = terms.lines
    .filter((l) => l.label.trim() && Number.isFinite(l.amount) && l.amount > 0)
    .slice(0, MAX_LINES)
    .map((l) => ({ label: cut(l.label.trim(), 60), amount: Math.round(l.amount) }));
  const adv = terms.advancePct && terms.advancePct > 0 && terms.advancePct <= 100 ? Math.round(terms.advancePct) : null;
  const gstin = terms.gstin?.trim().toUpperCase();
  return {
    v: 1,
    t: c.projectType,
    tone: opts.tone ?? "casual",
    at: day(now),
    until: day(until),
    p: cut(c.project, MAX_TEXT),
    d: c.deliverables.slice(0, MAX_SCOPE).map(proof),
    a: (c.alsoAgreed ?? []).slice(0, MAX_SCOPE).map(proof),
    ni: c.notIncluded.map((s) => cut(s, 60)),
    rev: c.revisions,
    ap: c.approver,
    dl: c.deadline,
    open: c.open.map((o) => o.name),
    lines,
    adv,
    gst: gstin ? { id: cut(gstin, 15), pct: Math.min(28, Math.max(0, terms.gstPct ?? 18)) } : null,
    from: cut(terms.from.trim() || "Your freelancer", 40),
    ...(terms.to?.trim() ? { to: cut(terms.to.trim(), 40) } : {}),
    ...(terms.payNote?.trim() ? { pay: cut(terms.payNote.trim(), 80) } : {}),
    ...(terms.upi?.trim() && UPI_RE.test(terms.upi.trim()) ? { upi: terms.upi.trim().toLowerCase() } : {}),
    ...(terms.contract ? { c: cleanContract(terms.contract, false)! } : {}),
  };
}

/** Subtotal, GST (only with a GSTIN), total and the advance due now. */
export function dealTotals(deal: Deal): { subtotal: number; gst: number; total: number; advance: number | null } {
  const subtotal = deal.lines.reduce((s, l) => s + l.amount, 0);
  const gst = deal.gst ? Math.round((subtotal * deal.gst.pct) / 100) : 0;
  const total = subtotal + gst;
  return { subtotal, gst, total, advance: deal.adv ? Math.round((total * deal.adv) / 100) : null };
}

const CLAUSE_IDS = ["DSP-ADVANCE", "DSP-CANCEL", "DSP-WRITTEN", "DSP-WORKFILES", "DSP-EXPENSES", "DSP-FEEDBACK", "DSP-PORTFOLIO"];
const int = (x: unknown, lo: number, hi: number) => typeof x === "number" && Number.isInteger(x) && x >= lo && x <= hi;

/** Keeps only valid contract choices (also used on untrusted links). Null when something is off. */
// strict (links from outside): any bad field rejects the whole link.
// not strict (the freelancer's own form): a bad field is just left out, the rest kept.
function cleanContract(x: unknown, strict = true): ContractOptions | null {
  if (!x || typeof x !== "object") return strict ? null : {};
  const c = x as Record<string, unknown>;
  const out: ContractOptions = {};
  const bad = () => (strict ? null : undefined);
  if (c.pd !== undefined) { if (int(c.pd, 1, 120)) out.pd = c.pd as number; else if (bad() === null) return null; }
  if (c.tr !== undefined) { if (c.tr === "d" || c.tr === "a") out.tr = c.tr; else if (bad() === null) return null; }
  if (c.ow !== undefined) { if (int(c.ow, 1, 60)) out.ow = c.ow as number; else if (bad() === null) return null; }
  if (c.dd !== undefined) { if (isDate(c.dd)) out.dd = c.dd; else if (bad() === null) return null; }
  if (c.ip !== undefined) { if (c.ip === "licence" || c.ip === "assign") out.ip = c.ip; else if (bad() === null) return null; }
  if (c.ud !== undefined) {
    const u = c.ud as Record<string, unknown> | null;
    if (u && isStr(u.n) && /^UDYAM-[A-Z]{2}-\d{2}-\d{7}$/i.test(u.n.trim()) && (u.c === "micro" || u.c === "small")) out.ud = { n: u.n.trim().toUpperCase(), c: u.c };
    else if (bad() === null) return null;
  }
  if (c.x !== undefined) {
    if (Array.isArray(c.x) && c.x.every((i) => CLAUSE_IDS.includes(i as string))) out.x = [...new Set(c.x as NonNullable<ContractOptions["x"]>)];
    else if (bad() === null) return null;
  }
  if (c.ay !== undefined) { if (int(c.ay, 1, 99)) out.ay = c.ay as number; else if (bad() === null) return null; }
  if (c.at !== undefined) { if (isStr(c.at) && c.at.trim() && c.at.length <= 60 && !/[{}<>]/.test(c.at)) out.at = c.at.trim(); else if (bad() === null) return null; }
  return out;
}

// ---------- link ----------

/** The deal page link: `${base}#<deal>`. Over the limit, proof quotes are shortened, then dropped. */
export function encodeDealLink(deal: Deal, base: string): string {
  const make = (d: Deal) => `${base}#${toB64url(JSON.stringify(d))}`;
  let url = make(deal);
  if (url.length <= MAX_DEAL_LINK) return url;
  const short = (xs: Deal["d"]) => xs.map((x) => (x.q ? { ...x, q: cut(x.q, 40) } : x));
  url = make({ ...deal, d: short(deal.d), a: short(deal.a) });
  if (url.length <= MAX_DEAL_LINK) return url;
  return make({ ...deal, d: deal.d.map(({ c }) => ({ c })), a: deal.a.map(({ c }) => ({ c })) });
}

const proofList = (x: unknown) =>
  Array.isArray(x) && x.length <= MAX_SCOPE && x.every((i) => i && typeof i === "object" && isStr(i.c) && (i.q === undefined || isStr(i.q)));
const strOrNull = (x: unknown) => x === null || isStr(x);

/** Reads a deal link (or just the part after #). Null when anything is off. */
export function decodeDealLink(hashOrUrl: string): Deal | null {
  const code = hashOrUrl.includes("#") ? hashOrUrl.slice(hashOrUrl.indexOf("#") + 1) : hashOrUrl;
  // Accept more than encodeDealLink aims for: a very long deal can exceed it even without quotes.
  if (!code || code.length > MAX_DEAL_LINK * 2 || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  const json = fromB64url(code);
  if (!json) return null;
  try {
    return validateDeal(JSON.parse(json));
  } catch {
    return null;
  }
}

/** Checks a deal from outside (a link, or a short link's stored copy). Null when anything is off. */
export function validateDeal(raw: unknown): Deal | null {
  if (!raw || typeof raw !== "object") return null;
  const x = raw as Record<string, unknown>;
  if (x.v !== 1) return null;
  const ok =
    isStr(x.t) && x.t in PROJECT_TYPES &&
    ["formal", "casual", "hinglish"].includes((x.tone = x.tone === "whatsapp" ? "casual" : x.tone) as string) &&
    isDate(x.at) && isDate(x.until) && isStr(x.p) &&
    proofList(x.d) && proofList(x.a) &&
    Array.isArray(x.ni) && x.ni.every(isStr) &&
    strOrNull(x.rev) && strOrNull(x.ap) && strOrNull(x.dl) &&
    Array.isArray(x.open) && x.open.every(isStr) &&
    Array.isArray(x.lines) && x.lines.length <= MAX_LINES &&
    x.lines.every((l) => l && isStr(l.label) && typeof l.amount === "number" && Number.isFinite(l.amount) && l.amount > 0) &&
    (x.adv === null || (typeof x.adv === "number" && x.adv > 0 && x.adv <= 100)) &&
    (x.gst === null || (typeof x.gst === "object" && isStr((x.gst as { id?: unknown }).id) && typeof (x.gst as { pct?: unknown }).pct === "number" && (x.gst as { pct: number }).pct >= 0 && (x.gst as { pct: number }).pct <= 28)) &&
    isStr(x.from) && (x.to === undefined || isStr(x.to)) && (x.pay === undefined || isStr(x.pay)) &&
    (x.upi === undefined || (isStr(x.upi) && UPI_RE.test(x.upi)));
  if (!ok) return null;
  if (x.c !== undefined) {
    const c = cleanContract(x.c);
    if (!c) return null;
    x.c = c;
  }
  return x as unknown as Deal;
}

// ---------- over the client's budget? ----------

/** "20k", "₹20,000", "1.5 lakh", "20 hazar" → rupees. Null when there's no clear number. */
export function parseRupees(text: string): number | null {
  const m = text.toLowerCase().replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|lakh|lac|l|hazar|hajar|thousand)?\b/);
  if (!m) return null;
  const n = Number(m[1]) * ({ k: 1e3, thousand: 1e3, hazar: 1e3, hajar: 1e3, lakh: 1e5, lac: 1e5, l: 1e5 } as Record<string, number>)[m[2] ?? ""] || Number(m[1]);
  return Number.isFinite(n) && n >= 100 ? Math.round(n) : null;
}

/**
 * When the quote's total is over the budget the client gave, a note with their own words
 * ("₹1,000 over the budget they gave: 'budget 20k tak'"). Ranges use the top end. Null when not over.
 */
export function overBudget(locked: LockedScope, deal: Deal): { budget: number; over: number; quote: string } | null {
  const item = locked.items.find((i) => i.slot === "budget");
  const words = item?.quote?.text ?? locked.card.budget ?? "";
  // "60k+" / "at least 60k" is a floor, not a limit; "$50" isn't rupees: no comparison then.
  if (/\d\s*(?:k|lakh|lac)?\s*\+|at least|minimum|min\.|se (?:upar|zyada)|or more|plus/i.test(words)) return null;
  if (/[$€£]|\busd\b|\beur\b|\bgbp\b|dollar/i.test(words)) return null;
  // The quote stops before a trailing "+" ("budget 60k+"): look at the client's words just around it.
  const q = item?.quote;
  if (q && q.source === "client" && q.end >= 0) {
    const after = locked.request.slice(q.end, q.end + 16);
    const before = locked.request.slice(Math.max(0, q.start - 3), q.start);
    if (/^\s*(?:\+|or more|plus|se upar|se zyada|minimum)/i.test(after) || /[$€£]\s*$/.test(before)) return null;
  }
  const nums = words.replace(/,/g, "").match(/\d+(?:\.\d+)?\s*(?:k|lakh|lac|hazar|thousand)?/gi) ?? [];
  const budget = Math.max(0, ...nums.map((x) => parseRupees(x) ?? 0));
  const { total } = dealTotals(deal);
  if (!budget || total <= budget) return null;
  return { budget, over: total - budget, quote: words };
}

// ---------- paying the advance by UPI ----------

/** A UPI ID: "name@bank" (letters, digits, dot, dash, underscore). */
export const UPI_RE = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z][a-zA-Z0-9.-]{1,32}$/;

/**
 * A UPI payment link for the advance (or the total when there's no advance). Opens any UPI app on a
 * phone, and the same text makes the QR code. No payment keys, no fees; the freelancer marks it paid.
 */
export function upiLink(deal: Deal, balance?: number): string | null {
  if (!deal.upi || !UPI_RE.test(deal.upi)) return null;
  const { total, advance } = dealTotals(deal);
  const amount = balance ?? advance ?? total; // balance (rupees): the rest, after delivery
  if (!amount) return null;
  const q = new URLSearchParams({ pa: deal.upi, pn: deal.from.slice(0, 40), am: amount.toFixed(2), cu: "INR", tn: `${balance ? "Balance" : advance ? "Advance" : "Payment"}: ${deal.p}`.slice(0, 60) });
  return `upi://pay?${q.toString().replace(/\+/g, "%20")}`;
}

// ---------- acceptance ----------

const ACC_RE = /BRD1\.([A-Za-z0-9_-]{4,})/;

const AT: Record<Tone, { accept: (p: string, total: string, from: string) => string; code: string }> = {
  formal: { accept: (p, t, f) => `I accept the quote from ${f} for ${p}, total ${t}, as set out on the deal page.`, code: "Acceptance code" },
  casual: { accept: (p, t, f) => `I accept ${f}'s quote for ${p}: ${t}, as on the deal page.`, code: "Code" },
  hinglish: { accept: (p, t, f) => `${f} ka quote accept hai: ${p}, ${t}, jaisa deal page pe likha hai.`, code: "Code" },
};

/** What the client sends back after tapping Accept: a plain sentence, their name, the date and a code. */
export function buildAcceptance(deal: Deal, name: string, now = new Date()): string {
  const t = AT[deal.tone];
  const who = cut(name.trim(), 40);
  const code = `BRD1.${toB64url(JSON.stringify({ f: dealFingerprint(deal), n: who, at: now.toISOString() }))}`;
  return `${t.accept(lowerFirst(deal.p), formatINR(dealTotals(deal).total), deal.from)}\n${who}, ${formatDate(day(now))}\n\n${t.code}: ${code}`;
}

const lowerFirst = (t: string) => (/^[A-Z](?:[a-z]|\s)/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);

export type AcceptanceCheck =
  | { ok: true; name: string; at: string }
  | { ok: false; reason: "no-code" | "different-deal"; name?: string };

/**
 * The freelancer pastes the client's reply. Accepted only if the code's fingerprint matches the
 * deal the freelancer sent; otherwise the client accepted a different (edited) version.
 */
export function checkAcceptance(deal: Deal, text: string): AcceptanceCheck {
  const m = text.match(ACC_RE);
  const json = m ? fromB64url(m[1]) : null;
  if (!json) return { ok: false, reason: "no-code" };
  try {
    const x = JSON.parse(json);
    if (!x || !isStr(x.f) || !isStr(x.n) || !isStr(x.at)) return { ok: false, reason: "no-code" };
    if (x.f !== dealFingerprint(deal)) return { ok: false, reason: "different-deal", name: cut(x.n, 40) };
    return { ok: true, name: cut(x.n, 40), at: x.at };
  } catch {
    return { ok: false, reason: "no-code" };
  }
}

// ---------- message to send with the link ----------

const MT: Record<Tone, (from: string, p: string, total: string, until: string, link: string) => string> = {
  formal: (f, p, t, u, l) => `Hello, here is my quote for ${p} (${t}), with everything we agreed on one page. It is valid until ${u}. If it looks right, please tap Accept on the page and send me the reply.\n\n${l}\n\n${f}`,
  casual: (f, p, t, u, l) => `Hi! Here's the quote for ${p}: ${t}, with everything we agreed on one page (valid till ${u}). If it looks right, tap Accept and send me the reply 🙂\n\n${l}`,
  hinglish: (f, p, t, u, l) => `Hi! ${p} ka quote: ${t}. Jo bhi tay hua sab ek page pe hai (${u} tak valid). Sahi lage toh Accept dabake reply bhej do 🙂\n\n${l}`,
};

/** "12 Dec 2026" */
/** "12 Dec 2026" from a date ("2026-12-12") or a full timestamp (read in local time). */
export function formatDate(iso: string): string {
  const [y, m, d] = (iso.length > 10 ? day(new Date(iso)) : iso).split("-").map(Number);
  return `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]} ${y}`;
}

export function buildDealMessage(deal: Deal, link: string): string {
  return MT[deal.tone](deal.from, lowerFirst(deal.p), formatINR(dealTotals(deal).total), formatDate(deal.until), link);
}

/** Fixed lines the deal page shows (same for every deal). */
export const DEAL_NOTES: Record<Tone, { change: string; disclaimer: string }> = {
  formal: {
    change: "Anything not listed above, or a change to what is listed, will be quoted separately before work on it starts.",
    disclaimer: "A quote and a record of acceptance made with BriefReady. Not legal advice.",
  },
  casual: {
    change: "Anything not listed here, or a change to it, gets quoted separately before I start on it.",
    disclaimer: "A quote and a record of acceptance made with BriefReady. Not legal advice.",
  },
  hinglish: {
    change: "Jo yahan list nahi hai, ya isme koi change, uska alag quote pehle bataunga, phir kaam shuru.",
    disclaimer: "BriefReady se bana quote aur acceptance record. Legal advice nahi hai.",
  },
};
