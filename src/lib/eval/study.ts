// The Round 3 accuracy study, the pure parts: answer keys, strict scoring, the blind test's pairs and
// votes, and how sure a small sample lets us be. The tool is scripts/study.ts (npm run study).

import { PROJECT_TYPES } from "@/lib/engine/projectTypes";
import { SLOTS } from "@/lib/engine/slots";
import type { ProjectType, SlotId } from "@/lib/types";

/** What a person decided about one decision, reading only the client's message. */
export type Mark = "settled" | "open" | "arguable";
export type RealCase = {
  id: string; request: string; type: ProjectType; language: string; source: string;
  consent: true; // the sender said yes: for testing, AI services and the blind test readers
  marks: Partial<Record<SlotId, Mark>>;
  labelledAt: string;
};

export const slotsOf = (type: ProjectType): SlotId[] => SLOTS.map((s) => s.id).filter((id) => !PROJECT_TYPES[type].na.includes(id));

/** Score "these decisions are settled" against the key. Arguable ones don't count either way. */
export function scoreSettled(c: RealCase, settled: SlotId[]): Tally {
  const t: Tally = { right: 0, wrong: 0, missed: 0, open: 0 };
  for (const id of slotsOf(c.type)) {
    const mark = c.marks[id], said = settled.includes(id);
    if (mark === "settled") { if (said) t.right++; else t.missed++; }
    if (mark === "open") { t.open++; if (said) t.wrong++; }
  }
  return t;
}
/** wrong = called settled though the client left it open (the costly mistake). */
export type Tally = { right: number; wrong: number; missed: number; open: number };
export const addUp = (ts: Tally[]): Tally => ts.reduce((a, t) => ({ right: a.right + t.right, wrong: a.wrong + t.wrong, missed: a.missed + t.missed, open: a.open + t.open }), { right: 0, wrong: 0, missed: 0, open: 0 });

/** 95% range for a share (Wilson): 0 mistakes in 100 still allows up to about 4%. */
export function range95(k: number, n: number): [number, number] {
  if (!n) return [0, 1];
  const z = 1.96, p = k / n, d = 1 + (z * z) / n, mid = p + (z * z) / (2 * n), half = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [Math.max(0, (mid - half) / d), Math.min(1, (mid + half) / d)];
}

/** Two-sided sign test: how often a split this uneven happens by luck alone. Ties are left out. */
export function signTest(a: number, b: number): number {
  const n = a + b;
  if (!n) return 1;
  let term = 0.5 ** n, sum = 0;
  for (let k = 0; k <= Math.min(a, b); k++) { sum += term; term = (term * (n - k)) / (k + 1); }
  return Math.min(1, 2 * sum);
}

/** Same look for both: no markdown, no leftover blank lines, so the format doesn't give the author away. */
export const plainText = (t: string): string =>
  t.replace(/\*\*|__|`/g, "").replace(/^#+\s*/gm, "").replace(/^[ \t]*[*•–][ \t]+/gm, "- ").replace(/(^|\s)\*(\S[^*\n]*\S)\*(?=\s|[.,;:!?]|$)/g, "$1$2")
    .replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n").trim();

export type Pair = { id: string; request: string; a: string; b: string };
export type Key = Record<string, Record<string, "briefready" | "chatbot">>; // sheet → pair id → which one was A

/**
 * One sheet per reader. Messages rotate so each is read about equally often, and BriefReady is A on
 * half of every sheet, in random order. The key is kept apart from the sheets.
 */
export function makeSheets(cases: { id: string; request: string; briefready: string; chatbot: string }[], readers: number, each: number, random: () => number = Math.random): { sheets: Pair[][]; key: Key } {
  const shuffle = <T>(xs: T[]): T[] => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const order = shuffle(cases), size = Math.min(each, cases.length), key: Key = {};
  const sheets = Array.from({ length: readers }, (_, r) => {
    const mine = shuffle(Array.from({ length: size }, (_, i) => order[(r * size + i) % order.length]));
    const first = shuffle(mine.map((_, i) => i % 2 === r % 2));
    key[`reader-${r + 1}`] = Object.fromEntries(mine.map((c, i) => [c.id, first[i] ? "briefready" : "chatbot"]));
    return mine.map((c, i) => ({ id: c.id, request: c.request, a: plainText(first[i] ? c.briefready : c.chatbot), b: plainText(first[i] ? c.chatbot : c.briefready) }));
  });
  return { sheets, key };
}

export type Vote = { id: string; send: "a" | "b" | "same"; questions: "a" | "b" | "same"; madeUp: ("a" | "b")[]; note?: string };
export type VoteFile = { sheet: string; role?: string; votes: Vote[] };
type Split = { briefready: number; chatbot: number; same: number };

/** Opens the sealed key and counts. Votes for a sheet or message we didn't make are refused. */
export function countVotes(files: VoteFile[], key: Key): { readers: number; pairs: number; send: Split; questions: Split; madeUp: { briefready: number; chatbot: number } } {
  const out = { readers: 0, pairs: 0, send: { briefready: 0, chatbot: 0, same: 0 }, questions: { briefready: 0, chatbot: 0, same: 0 }, madeUp: { briefready: 0, chatbot: 0 } };
  const seen = new Set<string>();
  for (const f of files) {
    if (!key[f.sheet]) throw new Error(`Votes for an unknown sheet: ${f.sheet}`);
    if (seen.has(f.sheet)) throw new Error(`Two vote files for ${f.sheet}`);
    seen.add(f.sheet); out.readers++;
    const done = new Set<string>();
    for (const v of f.votes) {
      const a = key[f.sheet][v.id];
      if (!a || done.has(v.id)) throw new Error(`Unknown or repeated message ${v.id} in ${f.sheet}`);
      done.add(v.id); out.pairs++;
      const who = (x: "a" | "b") => (x === "a" ? a : a === "briefready" ? "chatbot" : "briefready");
      out.send[v.send === "same" ? "same" : who(v.send)]++;
      out.questions[v.questions === "same" ? "same" : who(v.questions)]++;
      for (const x of new Set(v.madeUp)) out.madeUp[who(x)]++;
    }
  }
  return out;
}
