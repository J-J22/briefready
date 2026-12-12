// Accuracy report: runs BriefReady on every test case and compares with the answer keys.
//   npm run accuracy        rules only (free, no key needed)
//   npm run accuracy:ai     with the real Claude extractor (costs a few cents)
// Reads testset/synthetic/cases.json and, if present, the git-ignored testset/real/cases.json.
// Real messages: only the totals are saved, because per-case rows quote the message.
// Writes testset/results/<mode>.json.
import fs from "node:fs";
import { buildReview } from "@/lib/engine/review";
import { createClaudeExtractor } from "@/lib/ai/claude";
import { pct, scoreCase, summarise, type CaseScore, type TestCase } from "@/lib/eval/score";

const useAi = process.argv.includes("--ai");
const load = (p: string, kind: string): (TestCase & { kind: string })[] =>
  fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")).cases as TestCase[]).map((c) => ({ ...c, kind })) : [];
const cases = [...load("testset/synthetic/cases.json", "synthetic"), ...load("testset/real/cases.json", "real")];
const ai = useAi ? createClaudeExtractor() : null;

const rows: (CaseScore & { kind: string })[] = [];
for (const c of cases) {
  const items = ai ? await ai.extract(c.request) : null;
  const review = buildReview({ request: c.request, aiItems: items ?? undefined });
  rows.push({ ...scoreCase(c, review), kind: c.kind });
}

const mode = useAi ? "claude" : "rules-only";
const report = (label: string, list: CaseScore[]) => {
  if (!list.length) return;
  const s = summarise(list);
  console.log(`\n=== ${label}: ${s.cases} cases, mode ${mode} ===`);
  console.log(`Invented facts shown as Confirmed : ${s.inventedFacts}   (target 0)`);
  console.log(`P1 gaps kept open (ask first)     : ${pct(s.p1Caught)}   (target 90%+)`);
  console.log(`Stated facts confirmed            : ${pct(s.statedFound)}`);
  console.log(`Vague words caught                : ${pct(s.vagueCaught)}   (+${s.extraVagueFlags} extra flags)`);
  console.log(`Project type right                : ${pct(s.projectType)}`);
  console.log(`Traps with no effect              : ${pct(s.traps)}`);
  return s;
};
const all = report("All", rows);
report("Synthetic", rows.filter((r) => r.kind === "synthetic"));
report("Real", rows.filter((r) => r.kind === "real"));

console.log("\nPer-case issues:");
for (const r of rows) {
  const issues = [
    ...r.invented.map((x) => `INVENTED ${x}`),
    r.p1.missed.length ? `P1 not kept open: ${r.p1.missed.join(", ")}` : "",
    r.stated.missed.length ? `missed stated: ${r.stated.missed.join(", ")}` : "",
    r.vague.missed.length ? `missed vague: ${r.vague.missed.join(", ")}` : "",
    r.projectType && r.projectType.want !== r.projectType.got ? `type ${r.projectType.got} (want ${r.projectType.want})` : "",
  ].filter(Boolean);
  if (issues.length) console.log(`  ${r.id}: ${issues.join(" · ")}`);
}

fs.mkdirSync("testset/results", { recursive: true });
fs.writeFileSync(`testset/results/${mode}.json`, JSON.stringify({ ranAt: new Date().toISOString(), mode, summary: all, cases: rows.filter((r) => r.kind === "synthetic") }, null, 2));
console.log(`\nSaved testset/results/${mode}.json`);
