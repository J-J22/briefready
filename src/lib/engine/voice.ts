// Brief lines are written about the parties ("Client sends the photos"). Text that one side sends
// the other should say "you" and "I": the freelancer writing to the client ("You send the photos"),
// or the client replying ("I send the photos"). Plain string rules; anything else is left as is.

type Speaker = "freelancer" | "client";

const VERBS = ["sends", "provides", "gives", "shares", "approves", "owns", "handles", "writes", "signs off", "pays", "reviews", "decides", "chooses", "supplies", "hosts", "manages"];
const base = (v: string) => (v === "signs off" ? "sign off" : v.replace(/s$/, ""));

export function voice(text: string, speaker: Speaker): string {
  const other = speaker === "freelancer" ? "Client" : "Freelancer"; // the person being spoken to → "you"
  const self = speaker === "freelancer" ? "Freelancer" : "Client"; // the speaker → "I"
  let t = text;
  for (const [who, pron] of [[other, "you"], [self, "I"]] as const) {
    const P = pron === "I" ? "I" : "You";
    t = t.replace(new RegExp(`\\b(?:[Tt]he )?${who}(?: (already))? (${VERBS.join("|")})\\b`, "g"), (_m, already, v) => `${P}${already ? " already" : ""} ${base(v)}`);
    t = t.replace(new RegExp(`\\b(?:[Tt]he )?${who} (?:has|already has)\\b`, "g"), (m) => `${P} ${m.includes("already") ? "already have" : pron === "I" ? "have" : "have"}`);
    t = t.replace(new RegExp(`\\b(?:the |The )?${who.toLowerCase()}'s\\b`, "g"), pron === "I" ? "my" : "your");
    t = t.replace(new RegExp(`\\b(?:the |The )?${who}'s\\b`, "g"), pron === "I" ? "my" : "your");
  }
  return t;
}
