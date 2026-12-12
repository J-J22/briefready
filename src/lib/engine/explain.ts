// The agreement explained in the client's language. A reading aid: the English clauses stay on the
// page, unchanged, and are what the client accepts.
//
// The AI translates the short plain-English line of each clause, never the clause itself. The code
// then checks every line (same numbers, same names, right script); a line that fails is shown in
// English. Pure: the AI call is in lib/ai/explain.ts.

import { asciiDigits } from "./indic";
import { buildContract } from "./contract";
import type { Deal } from "./deal";
import { isLang, LANGUAGES, type Lang } from "./languages";

export { LANGUAGES, isLang, type Lang };
export type Line = { n: number; question: string; plain: string };
export const NOTE: Line = {
  n: 0, question: "Please read this first",
  plain: "This translation was made by a computer to help you understand. The English agreement is the one you accept. If anything is unclear, ask before accepting.",
};

/** What gets translated: the note, then each clause's question and plain line. */
export const linesOf = (deal: Deal): Line[] => [NOTE, ...buildContract(deal).clauses.map((c) => ({ n: c.number, question: c.question, plain: c.plain }))];

const WORDS: Record<string, string> = { one: "1", once: "1", a: "1", two: "2", both: "2", twice: "2", three: "3", four: "4", five: "5", half: "50" };
const digits = (t: string) => (asciiDigits(t).match(/\d(?:[\d,]*\d)?(?:\.\d+)?/g) ?? []).map((x) => x.replace(/,/g, ""));

/** The same numbers (nothing lost, nothing new), the names as written, and really in that language. */
export function lineOk(en: Line, tr: { question: string; plain: string }, lang: Lang, names: string[]): boolean {
  const plain = tr.plain.trim(), question = tr.question.trim();
  if (!plain || !question || plain.length > en.plain.length * 3 + 80 || question.length > 200 || /[<>{}]|https?:/i.test(plain + question)) return false;
  const want = digits(en.plain), got = digits(plain);
  if (want.some((n) => want.filter((x) => x === n).length > got.filter((x) => x === n).length)) return false;
  const spoken = (en.plain.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => WORDS[w]).filter(Boolean);
  if (got.some((n) => !want.includes(n) && !spoken.includes(n)) || digits(question).length) return false;
  if (names.some((n) => n && en.plain.includes(n) && !plain.includes(n))) return false;
  const inScript = (t: string) => (t.match(LANGUAGES[lang].script) ?? []).length;
  // Scope lines, names and product words may stay in English, so half is enough there.
  const latin = (plain.match(/[a-z]/gi) ?? []).length;
  return inScript(question) >= 3 && inScript(plain) >= (en.plain.length > 120 ? latin / 3 : latin / 2);
}

/** The language to offer first: the one the client wrote in (from the quotes), else their browser's. */
export function clientLanguage(deal: Deal, accept = ""): Lang | null {
  const words = [...deal.d, ...deal.a].map((x) => x.q ?? "").join(" ");
  const browser: Lang[] = accept.toLowerCase().split(",").map((x) => x.trim().slice(0, 2)).filter(isLang);
  for (const l of Object.keys(LANGUAGES) as Lang[]) {
    // Hindi and Marathi share a script: the browser's setting decides between them.
    if ((words.match(LANGUAGES[l].script) ?? []).length >= 5) return l === "hi" && browser.includes("mr") ? "mr" : l;
  }
  return browser[0] ?? null;
}
