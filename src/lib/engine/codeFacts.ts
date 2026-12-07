// Facts the code can confirm by itself, with no AI: amounts, dates and counts.
//
// A regex finds them word for word in the client's text, so they are exact quotes by
// construction and stay inside the quote-or-drop rule. They work in rules-only mode too,
// which keeps "works when the AI is down" useful. Anything fuzzier (who sends the photos,
// what "done" means) needs the AI pass.

import type { SlotId } from "@/lib/types";

export type CodeFact = { slot: SlotId; claim: string; text: string; start: number; end: number };

const NUM = String.raw`\d(?:[\d,]*\d)?(?:\.\d+)?`; // "30,000" yes; never ends on a comma ("30000, asap")
const MONTH = String.raw`(?:(?:january|february|march|april|may|june|july|august|september|october|november|december)\b|(?:jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)(?:\.|\b))`; // "Jan." keeps its dot; "January." does not
const FESTIVAL = String.raw`(?:diwali|deepavali|holi|eid|christmas|new year|navratri|durga puja|onam|pongal)`;

const PATTERNS: { slot: SlotId; res: RegExp[]; claim: (m: string) => string }[] = [
  // Money, most reliable form first, so "templates cost ₹4-5k … total budget ₹7,500" picks ₹7,500:
  // 1) "budget 20k tak", "Budget: $50", "budget is ₹40,000"  2) "40k max", "18k tak"  3) any "₹25,000", "$50", "Rs 20k"
  { slot: "budget", claim: (m) => `Budget: ${m.replace(/^(?:total\s+)?budget\b\s*[:-]?\s*(?:(?:around|about|of|is|approx\.?|will be|would be)\s*){0,2}/i, "")}`,
    res: [
      new RegExp(String.raw`\b(?:total\s+)?budget\b\s*(?:(?:[:-]|is|of|around|about|approx\.?|up ?to|max|hai|ka|roughly|will be|would be)\s*){0,2}(?:[:-]\s*)?(?:₹|rs\.?|inr|\$)?\s?${NUM}(?:\s?-\s?${NUM})?\s?(?:k|lakh|l)?\b(?:\s?tak)?`, "i"),
      new RegExp(String.raw`\b${NUM}\s?(?:k|lakh)\s?(?:tak|max|maximum)\b`, "i"),
      new RegExp(String.raw`(?:₹|\brs\.?|\binr|\$)\s?${NUM}\s?(?:k|lakh)?\b`, "i"),
    ] },
  // Dates: "20 March", "March 20", "15 Dec", "within 3 weeks", "by Friday", "diwali se pehle", "before Diwali"
  { slot: "deadline", claim: (m) => `Deadline: ${m}`,
    res: [new RegExp(String.raw`\b(?:(?:by|before|till|until|on)\s)?(?:the\s)?\d{1,2}(?:st|nd|rd|th)?\s(?:of\s)?${MONTH}(?:\s\d{4})?|\b${MONTH}\s\d{1,2}(?:st|nd|rd|th)?\b|\b(?:within|in)\s\d+\s(?:days?|weeks?|months?)\b|\bby\s(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|\b(?:before|by)\s${FESTIVAL}\b|\b${FESTIVAL}\s(?:se pehle|ke pehle|tak)\b`, "i")] },
  // Counts: "5 pages", "8 screens", "3 reels"
  { slot: "pages", claim: (m) => m, res: [/\b\d+\s(?:pages?|screens?|sections?|videos?|reels?|shorts)\b/i] },
  // Revisions: "2 revisions", "3 rounds of changes"
  { slot: "revisions", claim: (m) => m, res: [/\b\d+\s(?:revisions?|rounds? of (?:changes|revisions|edits|qa fixes))(?:\s(?:max|maximum))?\b/i] },
];

/** The first code-confirmable fact for each decision found in `text`. */
export function findCodeFacts(text: string): CodeFact[] {
  const out: CodeFact[] = [];
  for (const p of PATTERNS) {
    const m = p.res.map((re) => re.exec(text)).find((x) => x !== null);
    if (!m) continue;
    const raw = m[0];
    const lead = raw.length - raw.trimStart().length;
    const t = raw.trim();
    const start = m.index + lead;
    out.push({ slot: p.slot, claim: p.claim(t), text: t, start, end: start + t.length });
  }
  return out;
}
