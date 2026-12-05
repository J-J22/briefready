// Step 2 of the rules engine: the quote check ("quote or drop").
//
// The AI says: "the client said X, and here are their exact words". This function looks for
// those words in the client's message. If they aren't there, the AI's claim is dropped and is
// never shown as a fact. If they are, we return exactly where they are, so the screen can
// highlight them and link them to the brief line.

import { normalise } from "./normalise";

export type QuoteMatch = {
  /** The client's words exactly as written in the original text. */
  text: string;
  /** Character positions in the original text (end is exclusive). */
  start: number;
  end: number;
  /** How many times the quote appears (as whole words). */
  occurrences: number;
  /** True for a very short quote that appears more than once: we can't tell which one the
   *  AI meant, so the screen should ask the person instead of confirming it. */
  ambiguous: boolean;
};

/** A quote this short (after normalising) is easy to match by accident. */
const SHORT_QUOTE_CHARS = 4;

/**
 * Finds `quote` inside `source`, ignoring differences in case, spacing, punctuation and emoji.
 * Matches whole words only, so "web" is not found inside "website" and "20k" not inside "120k".
 * Returns null when the quote isn't there: the caller must drop the AI's claim.
 */
export function findQuote(source: string, quote: string): QuoteMatch | null {
  const q = normalise(quote).norm;
  if (q.length === 0) return null;
  const { norm, map } = normalise(source);

  const hits: number[] = [];
  let from = 0;
  while (true) {
    const i = norm.indexOf(q, from);
    if (i < 0) break;
    const startsWord = i === 0 || norm[i - 1] === " ";
    const endsWord = i + q.length === norm.length || norm[i + q.length] === " ";
    if (startsWord && endsWord) hits.push(i);
    from = i + 1;
  }
  if (hits.length === 0) return null;

  const first = hits[0];
  const start = map[first];
  const end = map[first + q.length - 1] + 1;
  const isShort = q.replace(/ /g, "").length <= SHORT_QUOTE_CHARS;
  return {
    text: source.slice(start, end),
    start,
    end,
    occurrences: hits.length,
    ambiguous: isShort && hits.length > 1,
  };
}
