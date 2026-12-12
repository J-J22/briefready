// Messages in Indian scripts: Hindi, Marathi, Bengali, Tamil, Telugu, Gujarati, Kannada, Malayalam,
// Punjabi and Odia. The AI reads them; this file lets the code check what it says, and find the
// plainest facts (budget, page count, dates) by itself when the AI is down.
//
// Every helper keeps text the same length, so quote positions still match the original.

const ZEROS = [0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66]; // each script's "0"

/** "३०,०००" → "30,000" (same length). */
export function asciiDigits(text: string): string {
  return text.replace(/[०-९০-৯੦-੯૦-૯୦-୯௦-௯౦-౯೦-೯൦-൯]/g, (c) => {
    const code = c.charCodeAt(0), zero = ZEROS.find((z) => code >= z && code <= z + 9);
    return zero === undefined ? c : String(code - zero);
  });
}

export const hasIndic = (text: string): boolean => /[ऀ-ൿ]/.test(text);

const THOUSAND = "हज़ार|हज़ार|हजार|হাজার|ஆயிரம்|వేలు|వేల|હજાર|ಸಾವಿರ|ആയിരം|ਹਜ਼ਾਰ|ਹਜ਼ਾਰ|ହଜାର";
const LAKH = "लाख|লাখ|লক্ষ|லட்சம்|లక్షలు|లక్షల|లక్ష|લાખ|ಲಕ್ಷ|ലക്ഷം|ਲੱਖ|ଲକ୍ଷ";
const AMOUNT = String.raw`(\d(?:[\d,]*\d)?(?:\.\d+)?)\s?(?:(k|thousand|${THOUSAND})|(lakh|lac|${LAKH}))?`;
const UP_TO = "तक|पर्यंत|পর্যন্ত|வரை|వరకు|સુધી|ವರೆಗೆ|വരെ|ਤੱਕ|ପର୍ଯ୍ୟନ୍ତ";

const value = (m: RegExpMatchArray | RegExpExecArray, at = 1) => Number(m[at].replace(/,/g, "")) * (m[at + 1] ? 1e3 : m[at + 2] ? 1e5 : 1);

/** Every number in the text as a plain value: "30 हजार" and "30k" are both 30000. */
export function numbersIn(text: string): number[] {
  return [...asciiDigits(text).matchAll(new RegExp(`${AMOUNT}(?![a-z])`, "giu"))].map((m) => value(m));
}

/**
 * The AI wrote the line in English from words the freelancer may not be able to read. Numbers are
 * where that goes wrong most expensively: each one in the line must be in the client's words too.
 */
export function numbersAgree(claim: string, quote: string): boolean {
  const said = numbersIn(quote);
  return !hasIndic(quote) || !said.length || numbersIn(claim).every((n) => said.includes(n));
}

const BUDGET = "बजट|बजेट|বাজেট|பட்ஜெட்|బడ్జెట్|બજેટ|ಬಜೆಟ್|ബജറ്റ്|ਬਜਟ|ବଜେଟ୍|ବଜେଟ";
const PAGE = "पेज|पन्न|पृष्ठ|पान|পাতা|পেজ|பக்க|பேஜ்|పేజీ|పేజ్|પેજ|પાના|ಪುಟ|ಪೇಜ್|പേജ|ਪੇਜ|ପେଜ|ପୃଷ୍ଠା";
const MONTHS: [string, string][] = [
  ["January", "जनवरी|जानेवारी|জানুয়ারি|জানুয়ারি|ஜனவரி|జనవరి|જાન્યુઆરી"], ["February", "फ़रवरी|फरवरी|फेब्रुवारी|ফেব্রুয়ারি|ফেব্রুয়ারি|பிப்ரவரி|ఫిబ్రవరి|ફેબ્રુઆરી"],
  ["March", "मार्च|মার্চ|மார்ச்|మార్చి|માર્ચ"], ["April", "अप्रैल|एप्रिल|এপ্রিল|ஏப்ரல்|ఏప్రిల్|એપ્રિલ"], ["May", "मई|மே|మే"], ["June", "जून|জুন|ஜூன்|జూన్|જૂન"],
  ["July", "जुलाई|जुलै|জুলাই|ஜூலை|జూలై|જુલાઈ"], ["August", "अगस्त|ऑगस्ट|আগস্ট|ஆகஸ்ட்|ఆగస్టు|ઓગસ્ટ"], ["September", "सितंबर|सितम्बर|सप्टेंबर|সেপ্টেম্বর|செப்டம்பர்|సెప్టెంబర్|સપ્ટેમ્બર"],
  ["October", "अक्टूबर|ऑक्टोबर|অক্টোবর|அக்டோபர்|అక్టోబర్|ઓક્ટોબર"], ["November", "नवंबर|नवम्बर|नोव्हेंबर|নভেম্বর|நவம்பர்|నవంబర్|નવેમ્બર"], ["December", "दिसंबर|दिसम्बर|डिसेंबर|ডিসেম্বর|டிசம்பர்|డిసెంబర్|ડિસેમ્બર"],
];
const MONTH = MONTHS.map(([, w]) => w).join("|");
const TAIL = String.raw`[\p{L}\p{M}]*`; // endings joined to the word: "பக்கங்கள்", "জানুয়ারির"
const START = String.raw`(?<![\p{L}\p{M}\p{N}])`;

/** Budget, page count and date, read by fixed patterns. Positions are in the original text. */
export function indicFacts(text: string): { slot: "budget" | "pages" | "deadline"; claim: string; text: string; start: number; end: number }[] {
  if (!hasIndic(text)) return [];
  const t = asciiDigits(text), out: ReturnType<typeof indicFacts> = [];
  const add = (slot: "budget" | "pages" | "deadline", m: RegExpExecArray | null, claim: (m: RegExpExecArray) => string | null) => {
    const c = m && claim(m);
    if (m && c) out.push({ slot, claim: c, text: text.slice(m.index, m.index + m[0].length), start: m.index, end: m.index + m[0].length });
  };
  add("budget", new RegExp(String.raw`${START}(?:${BUDGET})${TAIL}[^\d.।\n]{0,20}?(?:₹|rs\.?)?\s?${AMOUNT}(?:\s?(?!${UP_TO})[\p{L}\p{M}]+)?(?:\s?(?:${UP_TO}))?(?![\p{L}\p{M}])`, "iu").exec(t), (m) => {
    const n = value(m);
    return n < 100 ? null : `Budget: ${new RegExp(UP_TO, "u").test(m[0]) ? "up to " : ""}₹${Math.round(n).toLocaleString("en-IN")}`;
  });
  add("pages", new RegExp(String.raw`(?<![\d,.])(\d{1,3})\s?-?(?:${PAGE})${TAIL}`, "u").exec(t), (m) => `${m[1]} ${m[1] === "1" ? "page" : "pages"}`);
  add("deadline", new RegExp(String.raw`(?<![\d,.])(\d{1,2})\s?(${MONTH})${TAIL}|${START}(${MONTH})\s(\d{1,2})(?!\d|,\d)`, "u").exec(t), (m) => {
    const month = MONTHS.find(([, w]) => w.split("|").includes(m[2] ?? m[3]))![0], d = Number(m[1] ?? m[4]);
    return d >= 1 && d <= 31 ? `Deadline: ${d} ${month}` : null;
  });
  return out;
}

/** English job words for the project-type check ("लोगो चाहिए" → "logo"). */
const JOBS: [string, RegExp][] = [
  ["website", /वेबसाइट|वेबसाईट|ওয়েবসাইট|ওয়েবসাইট|வெப்சைட்|இணையதள|వెబ్‌?సైట్|વેબસાઇટ|વેબસાઈટ|ವೆಬ್‌?ಸೈಟ್|വെബ്‌?സൈറ്റ്|ਵੈੱਬਸਾਈਟ|ਵੈਬਸਾਈਟ|ୱେବସାଇଟ/u],
  ["logo design", /लोगो|লোগো|லோகோ|లోగో|લોગો|ಲೋಗೋ|ലോഗോ|ਲੋਗੋ|ଲୋଗୋ/u],
  ["mobile app", /(?<![\p{L}\p{M}])(?:ऐप|ॲप|অ্যাপ|ஆப்|యాప్|એપ|ಆ್ಯಪ್|ആപ്പ്|ਐਪ)/u],
  ["video editing", /वीडियो|व्हिडिओ|ভিডিও|வீடியோ|వీడియో|વિડિયો|વીડિયો|ವಿಡಿಯೋ|വീഡിയോ|ਵੀਡੀਓ|ଭିଡିଓ/u],
];
export const jobWords = (text: string): string => (hasIndic(text) ? JOBS.filter(([, re]) => re.test(text)).map(([w]) => w).join(" ") : "");
