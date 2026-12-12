// Step 1 of the rules engine: make text comparable, without losing where things are.
//
// The AI copies a quote from the client's message, but it may change small things:
// capital letters, spaces, punctuation, curly vs straight apostrophes, an emoji in between.
// We don't want those differences to make a real quote fail. So both texts are "normalised"
// into a simple form before comparing, and we keep a map from every character of the simple
// form back to its position in the original text. That map is what lets the screen highlight
// the client's exact words later.

/** Chat-app "export chat" line prefixes, e.g.
 *  "[05/12/26, 3:14 PM] Rohit: "   (iPhone style)
 *  "05/12/2026, 15:14 - Rohit: "   (Android style; the year may be missing: "03/11, 18:40 - Priya: ") */
const CHAT_PREFIX =
  /^\[?\d{1,2}[/.-]\d{1,2}(?:[/.-]\d{2,4})?,?\s+\d{1,2}[:.]\d{2}(?:[:.]\d{2})?\s*(?:[ap]\.?\s?m\.?)?\]?\s*(?:-\s*)?[^:\n]{1,40}:\s/gim;

/** Removes chat-export timestamps and speaker names from the start of each line,
 *  so they are never flagged as vague or "not used". The message text itself is untouched. */
export function cleanChat(text: string): string {
  return text.replace(CHAT_PREFIX, "");
}

export type Normalised = {
  /** Lower-case text where every run of spaces, punctuation and emoji became one space. */
  norm: string;
  /** map[i] = index in the original text of norm[i]. */
  map: number[];
};

// Characters that carry meaning and are kept: letters (any script, including Devanagari),
// combining marks (matras), digits, and a few symbols that matter in briefs.
const KEEP = /[\p{L}\p{M}\p{N}₹$%&+]/u;

// Different ways of writing the same character, folded to one form.
const FOLD: Record<string, string> = {
  "‘": "'", "’": "'", "‛": "'", "′": "'",
  "“": '"', "”": '"',
};

// The vague-word check looks for dozens of phrases in the same text: keep the last long one, so an
// hour-long call isn't worked through again for every phrase.
let last: { text: string; result: Normalised } | null = null;

export function normalise(text: string): Normalised {
  if (text.length < 500) return work(text);
  if (last?.text !== text) last = { text, result: work(text) };
  return last.result;
}

function work(text: string): Normalised {
  let norm = "";
  const map: number[] = [];
  let pendingSpace = -1; // original index where the current run of separators started

  for (let i = 0; i < text.length; i++) {
    const raw = FOLD[text[i]] ?? text[i];
    // Invisible joiners inside Indian-script words: one person's keyboard adds them, another's doesn't.
    if (raw === "\u200c" || raw === "\u200d") continue;
    if (KEEP.test(raw)) {
      if (pendingSpace >= 0 && norm.length > 0) {
        norm += " ";
        map.push(pendingSpace);
      }
      pendingSpace = -1;
      // Split letter + mark the same way on both sides: "ज़" can be typed as one character or two.
      const lower = raw.toLowerCase().normalize("NFD");
      // toLowerCase can (rarely) turn one character into two; map both to the same spot.
      for (const ch of lower) {
        norm += ch;
        map.push(i);
      }
    } else if (pendingSpace < 0) {
      // A separator: space, punctuation, apostrophe, emoji (surrogate halves land here too).
      pendingSpace = i;
    }
  }
  return { norm, map };
}
