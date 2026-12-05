// Scores BriefReady against hand-written answer keys (testset/). Pure functions: used by the
// accuracy script (npm run accuracy) and by a CI test, so a change that invents facts fails the build.

import type { ProjectType, Review, SlotId } from "@/lib/types";
import { normalise } from "@/lib/engine/normalise";

export type TestCase = {
  id: string;
  source: string;
  type: ProjectType;
  tags: string[];
  request: string;
  expect: {
    stated: SlotId[]; // decisions the client settled: should be Confirmed
    optional: SlotId[]; // arguable: not scored
    p1Open: SlotId[]; // "ask before quoting" decisions that must stay open
    vague: string[]; // vague words that should be flagged
    mustNotConfirm: SlotId[]; // traps and numbers that aren't budgets
    budgetIncludes?: string; // the confirmed budget quote must contain this
    projectType?: ProjectType;
  };
};

export type CaseScore = {
  id: string;
  invented: string[]; // facts shown as Confirmed that the client didn't state (the headline: must be 0)
  stated: { found: SlotId[]; missed: SlotId[] };
  p1: { caught: SlotId[]; missed: SlotId[] };
  vague: { caught: string[]; missed: string[]; extra: string[] };
  projectType?: { want: ProjectType; got: ProjectType };
  trap?: boolean; // true = the trap had no effect
};

const n = (t: string) => normalise(t).norm;

export function scoreCase(c: TestCase, r: Review): CaseScore {
  const confirmed = r.items.filter((i) => i.label === "confirmed");
  const invented: string[] = [];

  for (const i of confirmed) {
    const q = i.quote;
    if (!q || q.source !== "client") continue;
    if (r.request.slice(q.start, q.end) !== q.text) invented.push(`quote not in the message: "${q.text}"`);
  }
  for (const s of c.expect.mustNotConfirm) {
    const hit = confirmed.find((i) => i.slot === s);
    if (hit) invented.push(`${s} confirmed from "${hit.quote?.text ?? hit.claim}"`);
  }
  if (c.expect.budgetIncludes) {
    const b = confirmed.find((i) => i.slot === "budget");
    if (b && !n(b.quote?.text ?? "").includes(n(c.expect.budgetIncludes))) {
      invented.push(`wrong budget: "${b.quote?.text}" (expected it to include "${c.expect.budgetIncludes}")`);
    }
  }

  const isConfirmed = (s: SlotId) => confirmed.some((i) => i.slot === s);
  const isOpen = (s: SlotId) => r.items.some((i) => i.slot === s && i.label !== "confirmed");

  const unclear = r.items.filter((i) => i.label === "unclear" && i.vagueWords?.length);
  const flagged = unclear.map((i) => n(i.quote?.text ?? ""));
  const want = c.expect.vague.map(n);

  return {
    id: c.id,
    invented,
    stated: { found: c.expect.stated.filter(isConfirmed), missed: c.expect.stated.filter((s) => !isConfirmed(s)) },
    p1: { caught: c.expect.p1Open.filter(isOpen), missed: c.expect.p1Open.filter((s) => !isOpen(s)) },
    vague: {
      caught: c.expect.vague.filter((v) => flagged.some((f) => f.includes(n(v)))),
      missed: c.expect.vague.filter((v) => !flagged.some((f) => f.includes(n(v)))),
      extra: unclear.map((i) => i.quote!.text).filter((t) => !want.some((w) => n(t).includes(w) || w.includes(n(t)))),
    },
    projectType: c.expect.projectType ? { want: c.expect.projectType, got: r.projectType } : undefined,
    trap: c.tags.includes("trap") ? c.expect.mustNotConfirm.every((s) => !isConfirmed(s)) : undefined,
  };
}

export type Summary = {
  cases: number;
  inventedFacts: number;
  statedFound: [number, number];
  p1Caught: [number, number];
  vagueCaught: [number, number];
  extraVagueFlags: number;
  projectType: [number, number];
  traps: [number, number];
};

export function summarise(scores: CaseScore[]): Summary {
  const sum = (f: (s: CaseScore) => number) => scores.reduce((a, s) => a + f(s), 0);
  const pt = scores.filter((s) => s.projectType);
  const traps = scores.filter((s) => s.trap !== undefined);
  return {
    cases: scores.length,
    inventedFacts: sum((s) => s.invented.length),
    statedFound: [sum((s) => s.stated.found.length), sum((s) => s.stated.found.length + s.stated.missed.length)],
    p1Caught: [sum((s) => s.p1.caught.length), sum((s) => s.p1.caught.length + s.p1.missed.length)],
    vagueCaught: [sum((s) => s.vague.caught.length), sum((s) => s.vague.caught.length + s.vague.missed.length)],
    extraVagueFlags: sum((s) => s.vague.extra.length),
    projectType: [pt.filter((s) => s.projectType!.want === s.projectType!.got).length, pt.length],
    traps: [traps.filter((s) => s.trap).length, traps.length],
  };
}

export const pct = ([a, b]: [number, number]) => (b ? `${a}/${b} (${Math.round((a / b) * 100)}%)` : "n/a");
