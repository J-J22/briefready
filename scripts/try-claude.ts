// Smoke test: runs the real Claude extractor on the 3 demo samples and prints what the engine keeps.
// Run: npm run try:claude [-- "message" ...]   (needs ANTHROPIC_API_KEY in .env.local; costs a few cents)
import { createClaudeExtractor } from "@/lib/ai/claude";
import { buildReview } from "@/lib/engine/review";

const DEFAULTS = [
  "Build a modern website quickly",
  "bhai ek website chahiye apne cafe ke liye, modern sa, menu aur photos daalne hai, budget 20k tak, jaldi chahiye diwali se pehle",
  "I am looking for a logo designer. The logo will be simple & minimal. Please send me the design that you worked on. Budget: $50.",
];
const SAMPLES = process.argv.length > 2 ? process.argv.slice(2) : DEFAULTS;

const ai = createClaudeExtractor();
for (const request of SAMPLES) {
  const t = Date.now();
  const items = await ai.extract(request);
  const r = buildReview({ request, aiItems: items ?? undefined });
  console.log(`\n${request.slice(0, 60)}  (${Date.now() - t} ms, mode ${r.mode})`);
  for (const i of r.items.filter((x) => x.label === "confirmed")) console.log(`  ✓ [${i.by}] ${i.claim}  ← "${i.quote?.text}"`);
  for (const d of r.dropped) console.log(`  ✗ dropped: ${d.claim}  ("${d.quote}")`);
  console.log(`  risk: ${r.risk.level}, ${r.risk.p1Open} to ask before quoting`);
}
