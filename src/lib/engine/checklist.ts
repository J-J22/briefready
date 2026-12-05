// Step 4 of the rules engine: which of the 11 decisions does the message touch at all?
//
// These keyword hints are only used when there is no AI result (rules-only mode). They can tell
// that the client *mentioned* a budget, but not what it means, so a hint never makes anything
// Confirmed: it marks the decision "mentioned, needs the AI pass", instead of wrongly calling it
// Missing. With an AI result, Confirmed comes only from quote-checked AI items.

import type { SlotId } from "@/lib/types";

export const SLOT_HINTS: Record<SlotId, RegExp> = {
  scope: /\b(not include\w*|exclud\w*|out of scope|only need|phase 1)\b/i,
  content: /\b(content|copy ?writing|text|photos?|images?|pictures?|menu|logo files?)\b/i,
  pages: /\b(\d+\s*(?:pages?|screens?)|landing page|one[- ]page|login|sign[- ]?up|payments?|booking|shop|store|e-?commerce|blog|cart)\b/i,
  done: /\b(done|sign[- ]?off|complete|acceptance|go[- ]live)\b/i,
  revisions: /\b(revisions?|rounds? of changes|changes? rounds?)\b/i,
  deadline: /\b(\d{1,2}\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+\d{1,2}|(?:within|in)\s+\d+\s*(?:days?|weeks?|months?)|deadline|by\s+(?:mon|tues|wednes|thurs|fri|satur|sun)day|diwali|holi|eid|christmas|new year)\b/i,
  approver: /\b(approv\w*|sign[- ]?off by|my (?:boss|partner|team) (?:will )?(?:check|review))\b/i,
  budget: /(₹\s?\d|\$\s?\d|\b(?:rs\.?|inr)\s?\d|\bbudget\b|\b\d+\s?k\b|\blakh\b)/i,
  brand: /\b(logo|brand\w*|colou?rs?|font|reference|like\s+[\w-]+\.(?:com|in|io))\b/i,
  hosting: /\b(domain|hosting|server|godaddy|hostinger|vercel|wordpress)\b/i,
  maintenance: /\b(maintain|maintenance|support|after launch|updates?)\b/i,
};

/** The first place each decision is hinted at in `text`, as an original-text span. */
export function findHints(text: string): Partial<Record<SlotId, { text: string; start: number; end: number }>> {
  const out: Partial<Record<SlotId, { text: string; start: number; end: number }>> = {};
  for (const [slot, re] of Object.entries(SLOT_HINTS) as [SlotId, RegExp][]) {
    const m = re.exec(text);
    if (m) out[slot] = { text: m[0], start: m.index, end: m.index + m[0].length };
  }
  return out;
}
