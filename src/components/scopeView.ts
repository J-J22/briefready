// Display logic for the scope card, the change check and the client link, kept out of the React
// components so it can be unit-tested. The engine decides; this only prepares what is shown or sent.

import type { ChangeCheck, LockedScope, Review, SlotId, Tone } from "@/lib/types";
import { buildConfirmPayload, decodeClientAnswers, encodeClientAnswers, type ClientAnswers } from "@/lib/engine/link";
import type { Deal, DealTerms } from "@/lib/engine/deal";
import { slotFor } from "@/lib/engine/projectTypes";
import { buildScopeCard, buildScopeMessage } from "@/lib/engine/scope";
import { findVague } from "@/lib/engine/vague";
import { maskPersonalInfo } from "@/lib/privacy/mask";

// ---------------------------------------------------------------- locked scopes

export const MAX_SCOPES = 50;

/** Adds a locked scope, newest first. Locking the same message again replaces the old lock but
 *  keeps the revision rounds already used. */
export function saveScope(list: LockedScope[], locked: LockedScope): LockedScope[] {
  const old = list.find((l) => l.request === locked.request);
  return [{ ...locked, revisionsUsed: old?.revisionsUsed ?? locked.revisionsUsed }, ...list.filter((l) => l !== old)].slice(0, MAX_SCOPES);
}

export const scopeFor = (list: LockedScope[], review: Review | null): LockedScope | undefined =>
  review ? list.find((l) => l.request === review.request) : undefined;

/** Whether the brief now says something else than what was locked. */
export const scopeChanged = (locked: LockedScope, review: Review): boolean =>
  buildScopeMessage(locked.card) !== buildScopeMessage(buildScopeCard(review));

export const scopeDate = (iso: string): string => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** "1 of 2 rounds used" · "3 rounds used, 2 included" · "No limit agreed". */
export function roundsText(l: LockedScope): string {
  const { revisionsAllowed: a, revisionsUsed: u } = l;
  if (a === null) return u ? `${u} used, no limit agreed` : "No limit agreed";
  return u > a ? `${u} rounds used, ${a} included` : `${u} of ${a} rounds used`;
}

// ---------------------------------------------------------------- change check

/** The answer to "Is this extra?" in one plain line. */
export function changeHeadline(check: ChangeCheck): string {
  const all = check.items.length;
  const extra = check.items.filter((i) => i.verdict === "new-work").length;
  if (!all) return "Nothing specific found. Ask what they want changed";
  if (extra) return extra === all ? "Yes, this is extra" : `Partly: ${extra} of ${all} parts ${extra === 1 ? "is" : "are"} extra`;
  return check.verdict === "in-scope" ? "No, this is already agreed" : "Not clear yet. Ask before you start";
}

/** "5000" → "₹5,000"; anything with its own words or currency ("$50", "5k") stays as typed. */
export function priceText(input: string): string | undefined {
  const t = input.trim();
  if (!t) return undefined;
  const digits = t.replace(/,/g, "");
  return /^\d{1,9}$/.test(digits) ? `₹${Number(digits).toLocaleString("en-IN")}` : t;
}

export function daysNumber(input: string): number | undefined {
  const n = Number(input);
  return Number.isInteger(n) && n > 0 && n < 1000 ? n : undefined;
}

// ---------------------------------------------------------------- the quote

/** What the freelancer typed for a quote, as typed. */
export type QuoteForm = { lines: { label: string; amount: string }[]; advance: string; days: string; to: string; pay: string; gstin: string };

const rupees = (s: string) => Number(s.replace(/,/g, ""));
const used = (f: QuoteForm) => f.lines.filter((l) => l.label.trim() || rupees(l.amount));

/** What's still missing before the quote can be made, in plain words ("" = ready). The engine drops
 *  half-filled price lines, so they're stopped here instead of vanishing from the quote. */
export function quoteProblem(f: QuoteForm, from: string): string {
  const lines = used(f);
  if (!lines.length || lines.some((l) => !rupees(l.amount))) return "Add an amount to every price line.";
  if (lines.some((l) => !l.label.trim())) return "Say what each price is for.";
  if (!from.trim()) return "Add your name.";
  if (!Number(f.days)) return "Say how many days the quote is valid.";
  if (f.gstin.trim() && !/^[0-9A-Z]{15}$/.test(f.gstin.trim())) return "A GSTIN has 15 letters and numbers. Leave it empty if you don’t have one.";
  return "";
}

export function toTerms(f: QuoteForm, from: string): DealTerms {
  return {
    lines: used(f).map((l) => ({ label: l.label, amount: rupees(l.amount) })),
    advancePct: Number(f.advance), validDays: Number(f.days) || undefined, gstin: f.gstin, from, to: f.to, payNote: f.pay,
  };
}

/** Whether the "valid until" day is over, by the reader's own calendar. */
export function dealExpired(deal: Deal, now = new Date()): boolean {
  const [y, m, d] = deal.until.split("-").map(Number);
  return now >= new Date(y, m - 1, d + 1);
}

// ---------------------------------------------------------------- the client link

/** The engine's answer chips are written for the freelancer to tap ("I write the text"). Tapped by
 *  the client, "I" and "you" would swap meaning, so the client page names who does what. */
const NEUTRAL: Record<string, string> = {
  "You send text + photos": "Client sends text + photos",
  "I write the text (extra)": "Freelancer writes the text (extra)",
  "Live on your domain, tested on phone": "Live on the client’s domain, tested on phone",
  "You sign off alone": "Client signs off alone",
  "Will share 2 sites I like": "Client shares 2 sites they like",
  "You'll update it yourself": "Client updates it themselves",
  "You own the store accounts": "Client owns the store accounts",
  "I set them up for you": "Freelancer sets them up",
  "You share notes + keywords": "Client shares notes + keywords",
  "I research from scratch": "Freelancer researches from scratch",
  "Published on your site": "Published on the client’s site",
  "You send all footage + music": "Client sends all footage + music",
  "I source stock footage (extra)": "Freelancer sources stock footage (extra)",
};
export const neutralOption = (option: string): string => NEUTRAL[option] ?? option;

/** The vague word in a typed answer ("ASAP"), or "" when it's clear enough. */
export const vagueIn = (answer: string): string => findVague(answer)[0]?.text ?? "";

export type ClientReply = {
  reply: string; // the answer code, cleaned; safe to keep and to apply again later
  vague: { name: string; answer: string }[]; // typed answers too vague to settle anything
};

/** Reads the reply a client sent from the link page. Null when it has no valid code (a normal reply).
 *  Phones and emails inside the answers are hidden, and vague typed answers are left out, so they
 *  never show as Confirmed. */
export function readClientReply(review: Review, raw: string): ClientReply | null {
  const decoded = decodeClientAnswers(raw);
  if (!decoded) return null;
  const answers: ClientAnswers = {};
  const vague: ClientReply["vague"] = [];
  for (const [slot, value] of Object.entries(decoded.answers) as [SlotId, string][]) {
    const s = slotFor(review.projectType, slot);
    const answer = maskPersonalInfo(value).text;
    const chip = s.options.some((o) => neutralOption(o) === value || o === value);
    if (!chip && vagueIn(answer)) vague.push({ name: s.name, answer });
    else answers[slot] = answer;
  }
  const payload = { ...buildConfirmPayload(review), q: Object.keys(answers) as SlotId[] };
  const note = decoded.note ? maskPersonalInfo(decoded.note).text : undefined;
  return { reply: encodeClientAnswers(payload, answers, note), vague };
}

/** The short message that carries the link. */
export function linkMessage(url: string, questions: number, tone: Tone): string {
  const n = questions;
  if (tone === "hinglish") {
    return n
      ? `Hi! Maine jo samjha woh likh diya hai, bas ${n} sawaal ${n === 1 ? "baaki hai" : "baaki hain"}. Yahan tap karke answer kar do (login nahi chahiye):\n${url}`
      : `Hi! Maine jo samjha woh yahan likh diya hai. Ek baar check karke confirm kar do (login nahi chahiye):\n${url}`;
  }
  if (tone === "formal") {
    return n
      ? `Hello, I have noted what I understood and have ${n} short question${n === 1 ? "" : "s"}. You can answer here by tapping; no login is needed:\n${url}`
      : `Hello, I have noted what I understood. Please check and confirm it here; no login is needed:\n${url}`;
  }
  return n
    ? `Hi! Here's what I understood, plus ${n} quick question${n === 1 ? "" : "s"}. Tap your answers here (no login):\n${url}`
    : `Hi! Here's what I understood. Can you check it and confirm? (no login)\n${url}`;
}
