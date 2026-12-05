// Facts the code can confirm by itself, with no AI: amounts, dates and counts.
//
// A regex finds them word for word in the client's text, so they are exact quotes by
// construction and stay inside the quote-or-drop rule. They work in rules-only mode too,
// which keeps "works when the AI is down" useful. Anything fuzzier (who sends the photos,
// what "done" means) needs the AI pass.

import type { SlotId } from "@/lib/types";

export type CodeFact = { slot: SlotId; claim: string; text: string; start: number; end: number };

const NUM = String.raw`\d[\d,]*(?:\.\d+)?`;
const MONTH = String.raw`(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?`;
const FESTIVAL = String.raw`(?:diwali|deepavali|holi|eid|christmas|new year|navratri|durga puja|onam|pongal)`;

const PATTERNS: { slot: SlotId; re: RegExp; claim: (m: string) => string }[] = [
  // Money: "₹25,000", "Rs 20k", "$50", "budget 20k tak", "budget: $50", "40k max"
  { slot: "budget", claim: (m) => `Budget: ${m.replace(/^budget\b\s*[:-]?\s*(?:around|about|of|is|approx\.?)?\s*/i, "")}`,
    re: new RegExp(String.raw`\bbudget\b\s*(?:[:-]|is|of|around|about|approx\.?|up ?to|max|hai|ka|roughly)?\s*(?:[:-]\s*)?(?:₹|rs\.?|inr|\$)?\s?${NUM}(?:\s?-\s?${NUM})?\s?(?:k|lakh|l)?\b(?:\s?tak)?|(?:₹|\brs\.?|\binr|\$)\s?${NUM}\s?(?:k|lakh)?\b|\b${NUM}\s?(?:k|lakh)\s?(?:tak|max|maximum)\b`, "i") },
  // Dates: "20 March", "March 20", "15 Dec", "within 3 weeks", "by Friday", "diwali se pehle", "before Diwali"
  { slot: "deadline", claim: (m) => `Deadline: ${m}`,
    re: new RegExp(String.raw`\b(?:by|before|till|until)?\s?\d{1,2}(?:st|nd|rd|th)?\s${MONTH}(?:\s\d{4})?|\b${MONTH}\s\d{1,2}(?:st|nd|rd|th)?\b|\b(?:within|in)\s\d+\s(?:days?|weeks?|months?)\b|\bby\s(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:before|by)\s${FESTIVAL}\b|\b${FESTIVAL}\s(?:se pehle|ke pehle|tak)\b`, "i") },
  // Counts: "5 pages", "8 screens"
  { slot: "pages", claim: (m) => m, re: /\b\d+\s(?:pages?|screens?|sections?)\b/i },
  // Revisions: "2 revisions", "3 rounds of changes"
  { slot: "revisions", claim: (m) => m, re: /\b\d+\s(?:revisions?|rounds? of (?:changes|revisions|edits))(?:\s(?:max|maximum))?\b/i },
];

/** The first code-confirmable fact for each decision found in `text`. */
export function findCodeFacts(text: string): CodeFact[] {
  const out: CodeFact[] = [];
  for (const p of PATTERNS) {
    const m = p.re.exec(text);
    if (!m) continue;
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const t = raw.trim();
    const start = m.index + lead;
    out.push({ slot: p.slot, claim: p.claim(t), text: t, start, end: start + t.length });
  }
  return out;
}
