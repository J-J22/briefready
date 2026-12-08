// A contract anyone can read (FLOW §18, 3.3). For every clause the code
// writes, from the SAME answers, three more things:
//   question  a heading in the reader's words ("What do I get?")
//   plain     one plain sentence, using the parties' names
//   topic     which card it belongs to on a phone (who · what · pay · late · rights · change)
// The exact wording governs (the agreement says so in "How to read this
// agreement"); the plain sentence is a guide. Never the AI here; the optional Hindi of
// the question + plain sentence is a separate, checked reading aid (B8, src/ai/hindi.ts);
// law-note Hindi stays on the separate "Why?" explanations.
export type Topic = "who" | "what" | "pay" | "late" | "rights" | "change";

export type PlainContext = {
  creator: string;
  client: string;
  milestoneCount: number;
};

type Spec = { question: string; topic: Topic; plain?: (text: string, c: PlainContext) => string };

// "the Creator"/"the Client" → names; used where a clause has no own template.
function named(text: string, c: PlainContext): string {
  return text
    .replace(/\bThe Creator's\b/g, `${c.creator}'s`)
    .replace(/\bthe Creator's\b/g, `${c.creator}'s`)
    .replace(/\bThe Client's\b/g, `${c.client}'s`)
    .replace(/\bthe Client's\b/g, `${c.client}'s`)
    .replace(/\b[Tt]he Creator\b/g, c.creator)
    .replace(/\b[Tt]he Client\b/g, c.client);
}
const first = (text: string) => text.split(/(?<=\.)\s/)[0] ?? text;
const daysIn = (text: string) => /within (\d+ days?)/.exec(text)?.[1];

const SPECS: Record<string, Spec> = {
  Parties: { question: "Who is this between?", topic: "who", plain: (_, c) => `An agreement between ${c.creator} and ${c.client}.` },
  "The work": { question: "What do I get?", topic: "what", plain: (t, c) => named(t, c).replace(/^(.+?) will deliver:/, "$1 delivers:") },
  "Delivery date": {
    question: "By when?",
    topic: "what",
    // Our clause and the margin note's are the same DSP-DATE wording:
    // "deliver the work by <date>, subject to any delays this agreement says move that date."
    plain: (t, c) => {
      const d = /deliver the work by (\d{1,2} [A-Za-z]+ \d{4})/.exec(t)?.[1];
      if (!d) return named(t, c);
      return /subject to any delays this agreement says move that date/.test(t)
        ? `Delivery by ${d}, unless a delay this agreement allows for moves that date.`
        : `Delivery by ${d}.`;
    },
  },
  Files: { question: "In what form?", topic: "what" },
  "Working files": { question: "Do I get the source files?", topic: "what" },
  "What the Client provides": { question: "What do I need to provide?", topic: "what" },
  Fee: { question: "How much?", topic: "pay", plain: (t, c) => named(t, c).replace("will pay", "pays") },
  Payment: {
    question: "When do I pay?",
    topic: "pay",
    plain: (t, c) => {
      const d = daysIn(t);
      const from = /acceptance/.test(t) ? "the work is accepted" : /releasing or publishing/.test(t) ? "it's released or published" : "the work is delivered";
      return d ? `${c.client} pays within ${d} of when ${from}${c.milestoneCount > 1 ? ", for each part" : ""}.` : named(t, c);
    },
  },
  "Start of work": { question: "When does work start?", topic: "pay" },
  "Withholding payment": { question: "Can I hold back a payment?", topic: "pay" },
  "Interest on late payment": { question: "What if I pay late?", topic: "late" },
  "Third-party costs": { question: "Who pays extra costs?", topic: "pay" },
  "Accepting the work": {
    question: "What if I'm not happy with a delivery?",
    topic: "late",
    plain: (t, c) => {
      const d = daysIn(t) ?? "the agreed number of days";
      return `Object in writing within ${d} of a delivery, or it counts as accepted. After an objection, the clock starts again when ${c.creator} delivers work that fixes it.`;
    },
  },
  "MSME registration": {
    question: "What if I pay late?",
    topic: "late",
    plain: (t, c) =>
      `${c.creator} is a Udyam-registered ${/as a micro enterprise/.test(t) ? "micro" : "small"} business, so if ${c.client} pays late, the law may add compound interest at three times the RBI bank rate (general information, not legal advice).`,
  },
  Copyright: {
    question: "Who owns the work?",
    topic: "rights",
    plain: (t, c) =>
      /assign/.test(t)
        ? `${c.creator} transfers the copyright to ${c.client} once paid in full; until then ${c.creator} owns it.`
        : named(first(t), c),
  },
  Credit: { question: "How is the creator credited?", topic: "rights" },
  Royalties: { question: "What about royalties?", topic: "rights", plain: (_, c) => `${c.creator} keeps any royalties the law gives.` },
  Portfolio: { question: "Can the creator show the work?", topic: "rights" },
  Revisions: {
    question: "How many changes are included?",
    topic: "change",
    plain: (t, c) => {
      if (/until the Client is satisfied/.test(t)) return `${c.creator} keeps making changes until ${c.client} is happy.`;
      const rounds = /^(\d+) rounds?/.exec(t)?.[1];
      if (rounds) return `${rounds} ${rounds === "1" ? "round" : "rounds"} of changes included; more changes or new work cost extra.`;
      return "New work outside what's agreed costs extra.";
    },
  },
  Feedback: { question: "How fast do I need to give feedback?", topic: "change" },
  Cancellation: { question: "What if I cancel?", topic: "change" },
  "Freedom to work": {
    question: "Can the creator work for others?",
    topic: "change",
    plain: (_, c) => `${c.creator} is free to work for others after this deal. Both keep each other's confidential information private.`,
  },
  "Liability and indemnity": { question: "Who covers losses?", topic: "change" },
  "No fixed penalty": { question: "Are there penalties?", topic: "change" },
  "Written approval": { question: "What counts as 'in writing'?", topic: "change" },
  "Agreed change": { question: "Anything else agreed?", topic: "change" },
  "How to read this agreement": {
    question: "What if the plain words and the exact wording differ?",
    topic: "change",
    plain: () => "The exact wording counts. The plain words are a guide to it.",
  },
};

export function plainFor(heading: string, text: string, c: PlainContext): { question: string; plain: string; topic: Topic } {
  const spec = SPECS[heading] ?? { question: heading, topic: "change" as Topic };
  return { question: spec.question, topic: spec.topic, plain: spec.plain ? spec.plain(text, c) : named(text, c) };
}
