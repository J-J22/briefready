// Hides phone numbers and email addresses before the client's message is checked or sent anywhere.
//
// Runs in the browser first, so personal details never reach our server or the AI.
// Everything downstream (the engine's quote offsets, the left pane, the API call) works on the
// masked text, so positions always line up with what the screen shows.
//
// Careful about false alarms: briefs are full of numbers that are NOT phones (₹45,000, a 12-digit
// order number, "60000-80000", dates, "1200x1200"). Those must stay untouched, because the engine
// needs amounts and dates to confirm facts.

export const PHONE_TOKEN = "[phone]";
export const EMAIL_TOKEN = "[email]";

export type MaskResult = {
  text: string; // the message with phones and emails replaced
  phones: number; // how many phone numbers were hidden
  emails: number; // how many email addresses were hidden
};

// name@domain.tld (the dot in the domain is required, so "@handle" and "a@b" are left alone).
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g;

// Any number written with a "+" country code: "+91 98765 43210", "+1 (555) 123-4567",
// "+44 20 7946 0958", "(+91) 98765 43210". 8 to 15 digits, with single spaces, dashes, dots or
// brackets between them; an opening bracket right before the "+" is hidden too.
const INTERNATIONAL = /(?<![\w+(])\(?\+\d(?:[ ().-]{0,2}\d){7,14}(?!\d)/g;

// Indian mobiles start with 6, 7, 8 or 9 and have 10 digits.
// With a "91" or "0" prefix, dashes are fine: "91-98765-43210", "0 98765 43210".
const INDIA_PREFIXED = /(?<![\w₹$.,])(?:91[ -]?|0[ -]?)[6-9](?:\d{9}|\d{4}[ -]\d{5}|\d{2}[ -]\d{3}[ -]\d{4})(?!\d|[.,]\d)/g;
// Without a prefix, only spaces or no separator: "9876543210", "98765 43210", "987 654 3210".
// (A dash here would also match money ranges like "60000-80000".)
const INDIA_BARE = /(?<![\w₹$.,])[6-9](?:\d{9}|\d{4} \d{5}|\d{2} \d{3} \d{4})(?!\d|[.,]\d)/g;

/** Replaces phone numbers with "[phone]" and emails with "[email]". Safe to run twice. */
export function maskPersonalInfo(input: string): MaskResult {
  let emails = 0;
  let phones = 0;
  // Emails first, so digits inside an address ("rohit9876543210@gmail.com") aren't read as a phone.
  let text = input.replace(EMAIL, () => (emails++, EMAIL_TOKEN));
  for (const re of [INTERNATIONAL, INDIA_PREFIXED, INDIA_BARE]) {
    text = text.replace(re, () => (phones++, PHONE_TOKEN));
  }
  return { text, phones, emails };
}

/** A short line for the screen, e.g. "1 phone number and 1 email hidden". Empty when nothing was hidden. */
export function maskSummary({ phones, emails }: Pick<MaskResult, "phones" | "emails">): string {
  const parts = [
    phones ? `${phones} phone number${phones > 1 ? "s" : ""}` : "",
    emails ? `${emails} email${emails > 1 ? "s" : ""}` : "",
  ].filter(Boolean);
  return parts.length ? `${parts.join(" and ")} hidden` : "";
}
