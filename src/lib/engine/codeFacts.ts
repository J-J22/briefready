// Facts the code can confirm by itself, with no AI: amounts, dates and counts.
//
// A regex finds them word for word in the client's text, so they are exact quotes by
// construction and stay inside the quote-or-drop rule. They work in rules-only mode too,
// which keeps "works when the AI is down" useful. Who-provides-what is only matched in fixed,
// unmistakable forms ("I'll send the raw footage", "hosting is handled by our team"); anything
// fuzzier (what "done" means) needs the AI pass. A fact whose words are vague is never confirmed.

import type { SlotId } from "@/lib/types";
import { asciiDigits, indicFacts } from "./indic";

export type CodeFact = { slot: SlotId; claim: string; text: string; start: number; end: number };

const NUM = String.raw`\d(?:[\d,]*\d)?(?:\.\d+)?`; // "30,000" yes; never ends on a comma ("30000, asap")
const MONTH = String.raw`(?:(?:january|february|march|april|may|june|july|august|september|october|november|december)\b|(?:jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?:\.|\b))`; // "Jan." keeps its dot; "January." does not
const FESTIVAL = String.raw`(?:diwali|deepavali|holi|eid|christmas|new year|navratri|durga puja|onam|pongal)`;

const OBJ = String.raw`(?:raw\s)?(?:footage|content|text|copy|photos?|images|pictures|pics|topics|assets|material|files|logo|videos?|clips)`;
const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1);

const PATTERNS: { slot: SlotId; res: RegExp[]; claim: (m: string) => string }[] = [
  // Money, most reliable form first, so "templates cost ₹4-5k … total budget ₹7,500" picks ₹7,500:
  // 1) "budget 20k tak", "Budget: $50", "budget is ₹40,000"  2) "40k max", "18k tak"  3) any "₹25,000", "$50", "Rs 20k"
  { slot: "budget", claim: (m) => `Budget: ${m.replace(/^(?:total\s+)?budget\b\s*[:-]?\s*(?:(?:around|about|of|is|approx\.?|will be|would be|to|ko|badha ke|badhakar|increased to|raised to|now)\s*){0,2}/i, "")}`,
    res: [
      new RegExp(String.raw`\b(?:total\s+)?budget\b\s*(?:(?:[:-]|is|of|around|about|approx\.?|up ?to|max|hai|ka|roughly|will be|would be|to|ko|badha ke|badhakar|increased to|raised to|now)\s*){0,2}(?:[:-]\s*)?(?:₹|rs\.?|inr|\$)?\s?${NUM}(?:\s?-\s?${NUM})?\s?(?:k|lakh|l)?\b(?:\s?tak)?`, "i"),
      new RegExp(String.raw`\b${NUM}\s?(?:k|lakh)\s?(?:tak|max|maximum)\b`, "i"),
      // "Budget thoda kam h abhi (around 8-10k)": an amount shortly after the word budget
      new RegExp(String.raw`(?<=\bbudget\b(?:(?!maybe|flexible|not sure|negotiable|depends)[^.\n]){0,50})\b(?:around|about|approx\.?)\s?${NUM}(?:\s?-\s?${NUM})?\s?(?:k|lakh)\b`, "i"),
      new RegExp(String.raw`(?:₹|\brs\.?|\binr|\$)\s?${NUM}\s?(?:k|lakh)?\b`, "i"),
    ] },
  // Dates: "20 March", "March 20", "15 Dec", "within 3 weeks", "by Friday", "diwali se pehle", "before Diwali"
  { slot: "deadline", claim: (m) => `Deadline: ${m}`,
    res: [new RegExp(String.raw`\b(?:(?:by|before|till|until|on)\s)?(?:the\s)?\d{1,2}(?:st|nd|rd|th)?\s(?:of\s)?${MONTH}(?:\s\d{4})?|\b${MONTH}\s\d{1,2}(?:st|nd|rd|th)?\b|\b(?:within|in)\s\d+\s(?:days?|weeks?|months?|hours|hrs)\b|\b\d+\s(?:business|working)\sdays?\b|\bby\s(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b\d+\s(?:days?|weeks?)\s(?:before|ahead of)\s${FESTIVAL}\b|\b${FESTIVAL}\s(?:se|ke)\s\d+\s(?:din|hafte|days?)\s(?:pehle|pahle)\b|\b(?:before|by)\s${FESTIVAL}\b|\b${FESTIVAL}\s(?:se pehle|ke pehle|tak)\b`, "i")] },
  // Counts: "5 pages", "8 screens", "3 reels"
  { slot: "pages", claim: (m) => m, res: [/\b\d+(?:\s?-\s?\d+)?\s(?:(?:key|long-form|short|initial|instagram|insta|youtube|linkedin|blog)\s)?(?:pages?|screens?|sections?|videos?|reels?|shorts|blogs?|articles?|posts?|logo\sdirections|logo\sconcepts)\b/i] },
  // Who provides the material: "I'll send raw footage", "we'll give you the topics", "footage main bhej dunga", "final copy is ready"
  { slot: "content", claim: (m) => `Client provides: ${lower(m.replace(/^(?:i'?ll|we'?ll|i will|we will)\s(?:send|give|provide|share|supply)(?:\syou)?\s/i, "").replace(/\s(?:main|mai|hum|ham)?\s?(?:bhej|de)\s?(?:dunga|dungi|denge|doonga)$/i, "").replace(/\s(?:are|is)\s(?:100%\s)?ready$/i, ""))}`,
    res: [
      new RegExp(String.raw`\b(?:i'?ll|we'?ll|i will|we will)\s(?:send|give|provide|share|supply)(?:\syou)?\s(?:the\s|all\s(?:the\s)?|our\s|my\s)?${OBJ}(?:\s(?:and|&|\+)\s(?:the\s)?${OBJ})?\b`, "i"),
      new RegExp(String.raw`\b(?:footage|content|photos?|pics|text|material|videos?)\s(?:main|mai|hum|ham)?\s?(?:bhej|de)\s?(?:dunga|dungi|denge|doonga)\b`, "i"),
      new RegExp(String.raw`\b(?:final\s)?(?:copy|content|text|assets|photos|figma files)[^.;]{0,50}?\s(?:are|is)\s(?:100%\s)?ready\b`, "i"),
    ] },
  // Hosting the client already handles: "Hosting/deployment is handled by our internal team", "we already have a domain"
  { slot: "hosting", claim: (m) => (/handled|managed|taken care|done by/i.test(m) ? "Client handles hosting" : `Client already has ${m.replace(/^(?:we|i)\s(?:already\s)?(?:have|own)\s/i, "")}`),
    res: [
      /\b(?:hosting|deployment|domain)(?:\s?\/\s?(?:hosting|deployment|domain))?\s(?:is|will be)\s(?:handled|managed|taken care of|done)\sby\s(?:our|us|me|the client)(?:\s(?:internal|it|tech|dev|own)\s?team|\steam)?/i,
      /\b(?:we|i)\s(?:already\s)?(?:have|own)\s(?:a\s|the\s|our\s)?(?:domain|hosting)(?:\sand\s(?:a\s)?(?:hosting|domain))?\b(?!\s(?:in mind|idea|name idea|planned))/i,
    ] },
  // Existing brand: "We already have the logo, brand colors, and headshot"
  { slot: "brand", claim: (m) => `Client has ${m.replace(/^(?:we|i)\s(?:already\s)?have\s(?:the\s|our\s|a\s)?/i, "the ")}`,
    res: [/\b(?:we|i)\s(?:already\s)?have\s(?:the\s|our\s|a\s)?(?:logo|brand\s(?:colou?rs|guidelines?|kit|identity))(?:,?\s(?:and\s)?(?:the\s)?(?:logo|brand\s(?:colou?rs|guidelines?|kit)|fonts|headshot))*\b(?!\s(?:idea|concept|in mind|template))/i] },
  // Revisions: "2 revisions", "3 rounds of changes"
  { slot: "revisions", claim: (m) => m, res: [/\b\d+\s(?:revisions?|rounds? of (?:changes|revisions|edits|qa fixes))(?:\s(?:max|maximum))?\b/i] },
];

/** The first code-confirmable fact for each decision found in `text`. */
export function findCodeFacts(original: string): CodeFact[] {
  const text = asciiDigits(original); // "५ pages" reads like "5 pages"; same length, so positions hold
  const out: CodeFact[] = [];
  for (const p of PATTERNS) {
    const m = p.res.map((re) => re.exec(text)).find((x) => x !== null);
    if (!m) continue;
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const t = raw.trim();
    const start = m.index + lead;
    out.push({ slot: p.slot, claim: p.claim(t), text: original.slice(start, start + t.length), start, end: start + t.length });
  }
  for (const f of indicFacts(original)) if (!out.some((x) => x.slot === f.slot)) out.push(f);
  return out;
}

/**
 * Money as people expect to read it: "25k" → "₹25,000", "20k tak" → "up to ₹20,000",
 * "around 40k" → "around ₹40,000", "4-5k" → "₹4,000–5,000". Other currencies and anything
 * without a clear amount are left exactly as written.
 */
export function formatBudget(text: string): string {
  const t = text.trim();
  if (/[$€£]|usd|eur|dollar/i.test(t) || !/\d/.test(t)) return t;
  const unit = (u?: string) => (/^l/i.test(u ?? "") ? 1e5 : /^k/i.test(u ?? "") ? 1e3 : 1);
  const m = t.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*(k|lakh|lac|l)?\b/i);
  if (!m) return t;
  const inr = (n: number) => Math.round(n).toLocaleString("en-IN");
  const a = Number(m[1]) * unit(m[3]);
  const b = m[2] ? Number(m[2]) * unit(m[3]) : null;
  if (a < 100) return t;
  const amount = b ? `₹${inr(a)}–${inr(b)}` : `₹${inr(a)}`;
  const qual = /\b(?:tak|max|maximum|up ?to|under|upto|within)\b/i.test(t) ? "up to " : /\b(?:around|about|approx|roughly|lagbhag)\b/i.test(t) ? "around " : "";
  return `${qual}${amount}`;
}
