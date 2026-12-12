// Step 3 of the rules engine: vague words.
//
// Words like "modern", "simple" or "ASAP" sound like answers but settle nothing. The list starts
// from the requirements standards (ISO/IEC/IEEE 29148, INCOSE Guide to Writing Requirements:
// vague terms, escape clauses, open lists, totality words), then adds freelance and Hinglish words.
// A hit always blocks "Confirmed" for that decision; it never decides anything else on its own.
//
// Exception: time, speed and amount words ("fast", "ASAP", "a few") are fine when a number with a
// unit sits in the same clause: "fast, loads in under 2 seconds", "ASAP, within 3 days".

import type { SlotId } from "@/lib/types";
import { asciiDigits } from "./indic";
import { findAll } from "./match";

type VagueWord = {
  phrase: string;
  slot: SlotId | null; // which decision it leaves unsettled (null = general)
  why: string; // shown to the user, plain words
  measurable?: boolean; // a number + unit in the same clause cancels the flag
};

const words = (slot: SlotId, why: string, measurable: boolean, list: string): VagueWord[] => list.split(" ").map((phrase) => ({ phrase, slot, why, measurable }));

export const VAGUE_WORDS: VagueWord[] = [
  // Look and feel (freelance)
  { phrase: "modern", slot: "brand", why: "no testable meaning" },
  { phrase: "modern sa", slot: "brand", why: "no testable meaning" },
  { phrase: "clean", slot: "brand", why: "a look, not a spec" },
  { phrase: "sleek", slot: "brand", why: "a look, not a spec" },
  { phrase: "minimal", slot: "brand", why: "a look, not a spec" },
  { phrase: "minimalist", slot: "brand", why: "a look, not a spec" },
  { phrase: "professional", slot: "brand", why: "a look, not a spec" },
  { phrase: "nice", slot: "brand", why: "a look, not a spec" },
  { phrase: "accha sa", slot: "brand", why: "a look, not a spec" },
  { phrase: "pop", slot: "brand", why: "a look, not a spec" },
  { phrase: "engaging", slot: "brand", why: "a feeling, not a spec" },
  { phrase: "viral", slot: "brand", why: "an outcome no one can promise" },
  { phrase: "catchy", slot: "brand", why: "a feeling, not a spec" },
  { phrase: "cinematic", slot: "brand", why: "a look, not a spec" },
  // Size and features
  { phrase: "simple", slot: "pages", why: "could mean 1 page or 10" },
  { phrase: "simple sa", slot: "pages", why: "could mean 1 page or 10" },
  { phrase: "basic", slot: "pages", why: "no feature list" },
  { phrase: "standard features", slot: "pages", why: "no feature list" },
  { phrase: "full functionality", slot: "pages", why: "no feature list" },
  { phrase: "chhota sa", slot: "pages", why: "no size given", measurable: true },
  { phrase: "small", slot: "pages", why: "no size given", measurable: true },
  { phrase: "a few", slot: "pages", why: "no number", measurable: true },
  { phrase: "a few pages", slot: "pages", why: "no number" },
  { phrase: "some", slot: null, why: "no number", measurable: true },
  { phrase: "several", slot: null, why: "no number", measurable: true },
  { phrase: "many", slot: null, why: "no number", measurable: true },
  // Time
  { phrase: "asap", slot: "deadline", why: "no date given", measurable: true },
  { phrase: "as soon as possible", slot: "deadline", why: "no date given", measurable: true },
  { phrase: "quickly", slot: "deadline", why: "no date given", measurable: true },
  { phrase: "quick", slot: "deadline", why: "no date given", measurable: true },
  { phrase: "soon", slot: "deadline", why: "no date given", measurable: true },
  { phrase: "urgent", slot: "deadline", why: "no date given", measurable: true },
  { phrase: "jaldi", slot: "deadline", why: "no date given", measurable: true },
  { phrase: "fast", slot: "deadline", why: "no date or speed target", measurable: true },
  { phrase: "in a timely manner", slot: "deadline", why: "no date given" },
  // Money
  { phrase: "cheap", slot: "budget", why: "no amount", measurable: true },
  { phrase: "sasta", slot: "budget", why: "no amount", measurable: true },
  { phrase: "budget tight", slot: "budget", why: "no amount", measurable: true },
  { phrase: "affordable", slot: "budget", why: "no amount", measurable: true },
  { phrase: "negotiable", slot: "budget", why: "no amount", measurable: true },
  // Scope and revisions
  { phrase: "small tweaks", slot: "revisions", why: "no limit on changes" },
  { phrase: "unlimited revisions", slot: "revisions", why: "no limit on changes" },
  { phrase: "unlimited changes", slot: "revisions", why: "no limit on changes" },
  { phrase: "unlimited rounds", slot: "revisions", why: "no limit on changes" },
  { phrase: "reasonable revisions", slot: "revisions", why: "no limit on changes" },
  { phrase: "thoda sa", slot: "scope", why: "no amount" },
  { phrase: "adjust kar lena", slot: "scope", why: "open-ended change" },
  { phrase: "etc", slot: "scope", why: "open-ended list" },
  { phrase: "and so on", slot: "scope", why: "open-ended list" },
  { phrase: "including but not limited to", slot: "scope", why: "open-ended list" },
  // Standards: quality words and escape clauses (INCOSE R7/R8)
  { phrase: "user-friendly", slot: null, why: "a quality, not a spec" },
  { phrase: "user friendly", slot: null, why: "a quality, not a spec" },
  { phrase: "responsive", slot: null, why: "which devices?" },
  { phrase: "if possible", slot: null, why: "an escape clause" },
  { phrase: "as appropriate", slot: null, why: "an escape clause" },
  { phrase: "as required", slot: null, why: "an escape clause" },
  { phrase: "as needed", slot: null, why: "an escape clause" },
  { phrase: "flexible", slot: null, why: "a quality, not a spec" },
  // "modern", "simple", "quickly", "cheap" in Indian scripts
  ...words("brand", "a look, not a spec", false, "मॉडर्न मॉर्डन आधुनिक মডার্ন আধুনিক மாடர்ன் நவீன మోడ్రన్ ఆధునిక મોડર્ન આધુનિક ಮಾಡರ್ನ್ ಆಧುನಿಕ മോഡേൺ ആധുനിക ਮਾਡਰਨ ਆਧੁਨਿਕ ଆଧୁନିକ"),
  ...words("pages", "could mean 1 page or 10", false, "सिंपल सिम्पल साधारण साधी साधा সিম্পল সাধারণ சிம்பிள் எளிமையான సింపుల్ સિમ્પલ સાદી ಸಿಂಪಲ್ സിമ്പിൾ ലളിതമായ ਸਿੰਪਲ ସିମ୍ପଲ"),
  ...words("deadline", "no date given", true, "जल्दी जल्द लवकर তাড়াতাড়ি சீக்கிரம் விரைவில் త్వరగా જલ્દી ಬೇಗ വേഗം ਜਲਦੀ ଶୀଘ୍ର"),
  ...words("budget", "no amount", true, "सस्ता सस्ती सस्ते स्वस्त সস্তা மலிவான చౌకగా સસ્તું સસ્તી ಅಗ್ಗದ ਸਸਤਾ ਸਸਤੀ ଶସ୍ତା"),
];

export type VagueHit = {
  phrase: string;
  text: string; // the client's words
  start: number;
  end: number;
  slot: SlotId | null;
  why: string;
};

// A number followed by a unit of time, size, speed or money: "3 days", "2 seconds", "5 pages", "20k".
const NUMBER_WITH_UNIT =
  /(\d+(?:[.,]\d+)?\s*(?:s|sec|secs|seconds?|mins?|minutes?|hours?|hrs?|days?|weeks?|months?|pages?|screens?|k|lakh|%)\b)|([₹$]\s?\d)|(\b(?:rs\.?|inr)\s?\d)/i;

/** The clause around a position: text between sentence or comma breaks. */
function clauseAt(text: string, start: number, end: number): string {
  const breaks = /[.,;!?।\n]/;
  let a = start;
  while (a > 0 && !breaks.test(text[a - 1])) a--;
  let b = end;
  while (b < text.length && !breaks.test(text[b])) b++;
  // Include the next clause too: "ASAP, within 3 days" puts the number right after a comma.
  if (b < text.length && text[b] === ",") {
    b++;
    while (b < text.length && !breaks.test(text[b])) b++;
  }
  return text.slice(a, b);
}

// In Indian scripts: a number followed by any word of that script ("3 दिन", "20 हजार").
const hasNumber = (clause: string) => NUMBER_WITH_UNIT.test(clause) || /\d\s*[\u0900-\u0d7f]/.test(asciiDigits(clause));

/** All vague words in `text`, longest phrase first, never overlapping. */
export function findVague(text: string): VagueHit[] {
  const hits: VagueHit[] = [];
  const words = [...VAGUE_WORDS].sort((x, y) => y.phrase.length - x.phrase.length);
  for (const w of words) {
    for (const span of findAll(text, w.phrase)) {
      if (hits.some((h) => span.start < h.end && span.end > h.start)) continue;
      if (w.measurable && hasNumber(clauseAt(text, span.start, span.end))) continue;
      hits.push({ phrase: w.phrase, ...span, slot: w.slot, why: w.why });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}
