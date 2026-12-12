// A call with speaker labels: one line per turn, "Client: …" / "Freelancer: …" / "Speaker: …".
//
// Who spoke is an AI guess the person can correct; the words are never changed. The code uses it
// for one decision: something only the freelancer said is not a fact until the client says yes.
// Text without labels (both sides must appear) is treated as before.

export type Speaker = "client" | "freelancer" | "unknown";
export type CallLine = { text: string; speaker: Speaker };

const NAME: Record<Speaker, string> = { client: "Client", freelancer: "Freelancer", unknown: "Speaker" };
const LABEL = /^(Client|Freelancer|Speaker): ?/;

/** Joins lines into turns. Only one known voice (a voice note): plain text, no labels. */
export function buildScript(lines: CallLine[]): string {
  const said = lines.map((l) => ({ ...l, text: l.text.replace(/\s+/g, " ").trim() })).filter((l) => l.text);
  const known = new Set(said.map((l) => l.speaker).filter((s) => s !== "unknown"));
  if (known.size < 2) return said.map((l) => l.text).join(" ");
  const turns: CallLine[] = [];
  for (const l of said) {
    const last = turns.at(-1);
    if (last?.speaker === l.speaker) last.text += ` ${l.text}`;
    else turns.push({ ...l });
  }
  return turns.map((t) => `${NAME[t.speaker]}: ${t.text}`).join("\n");
}

/** The AI had the two people the wrong way round. */
export function swapSpeakers(text: string): string {
  return text.replace(/^(Client|Freelancer):/gm, (_m, who) => (who === "Client" ? "Freelancer:" : "Client:"));
}

type Turn = { speaker: Speaker; body: number; end: number; text: string };

function turnsOf(text: string): Turn[] | null {
  const out: Turn[] = [];
  let at = 0;
  for (const line of text.split("\n")) {
    const m = LABEL.exec(line);
    const speaker = m ? (m[1] === "Client" ? "client" : m[1] === "Freelancer" ? "freelancer" : "unknown") : out.at(-1)?.speaker ?? "unknown";
    const skip = m ? m[0].length : 0;
    out.push({ speaker, body: at + skip, end: at + line.length, text: line.slice(skip) });
    at += line.length + 1;
  }
  return out.some((t) => t.speaker === "client") && out.some((t) => t.speaker === "freelancer") ? out : null;
}

export const isLabelled = (text: string): boolean => turnsOf(text) !== null;

// The client's next words start with a yes ("haan", "ok done", "sahi hai") and don't take it back.
const FILLER = /^(?:(?:hmm+|uh+|um+|oh|arre|are|a+ch+a+|so|bhai|अच्छा|अरे)[\s,.!]+)*/i;
const YES = /^(?:yes|yeah|yep|yup|ya|ha+n?|ji|ok|okay|sure|done|right|correct|perfect|great|fine|exactly|agreed|deal|good|cool|th?[ei]+k|bilkul|sahi|pakka|chalega|of course|works|that works|sounds good|हाँ|हां|जी|ठीक|बिल्कुल|सही|चलेगा|हो|চলবে|হ্যাঁ|ঠিক|சரி|ஆமா|ஆமாம்|ஓகே|అవును|సరే|હા|બરાબર|ઠીક|ಹೌದು|ಸರಿ|ശരി|അതെ|ਹਾਂ|ਠੀਕ|ହଁ|ଠିକ୍)(?![\p{L}\p{M}])/iu;
const BUT = /(?<![\p{L}\p{M}])(?:but|no|not|don'?t|can'?t|nahi+n?|nai|mat|lekin|magar|too much|zyada|नहीं|लेकिन|मगर|ज़्यादा|ज्यादा|नको|पण|না|কিন্তু|இல்லை|வேண்டாம்|ஆனால்|ஆனா|కాదు|లేదు|వద్దు|కానీ|ના|નહીં|નહિ|પણ|ಇಲ್ಲ|ಬೇಡ|ಆದರೆ|ഇല്ല|വേണ്ട|പക്ഷേ|പക്ഷെ|ਨਹੀਂ|ਪਰ|ନା|ନାହିଁ|କିନ୍ତୁ)(?![\p{L}\p{M}])/iu;

function saysYes(text: string): boolean {
  const t = text.trim().replace(FILLER, "");
  return YES.test(t) && !BUT.test(t.split(/\s+/).slice(0, 10).join(" "));
}

// Blanks, same length, starting with a letter nobody types: a quote can't join the words around a gap.
const blank = (t: string) => t.replace(/[^\n]/g, " ").replace(/ /, "ǁ");

/** Same length (so positions still match), with every turn that `keep` refuses, and every label, blanked out. */
function only(text: string, keep: (turns: Turn[], i: number) => boolean): string {
  const turns = turnsOf(text);
  if (!turns) return text;
  let out = "", at = 0;
  turns.forEach((t, i) => {
    out += blank(text.slice(at, t.body));
    const body = text.slice(t.body, t.end);
    out += keep(turns, i) ? body : blank(body);
    at = t.end;
  });
  return out + text.slice(at);
}

/** What the client said, plus what the freelancer said and the client then agreed to. */
export const agreedText = (text: string): string =>
  only(text, (ts, i) => ts[i].speaker !== "freelancer" || (ts[i + 1]?.speaker === "client" && saysYes(ts[i + 1].text)));

/** Only what the client said (a vague word counts only when it's theirs). */
export const clientText = (text: string): string => only(text, (ts, i) => ts[i].speaker !== "freelancer");
