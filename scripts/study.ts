// The accuracy study on real client messages, and the blind test against a plain chatbot.
//   npm run study label                   write the answer keys (opens on this computer only)
//   npm run study run                     BriefReady and the chatbot on every message (real Claude)
//   npm run study blind [readers] [each]  one sheet per reader; default 5 readers, 12 messages each
//   npm run study score                   count the answers saved in testset/real/votes/
// Add --practice to try it on made-up messages; nothing it writes is kept in the results.
// Anything with message text stays in testset/real/ (git-ignored). Only totals go to testset/results/.
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import { createChatbot } from "@/lib/ai/chatbot";
import { createClaudeExtractor } from "@/lib/ai/claude";
import { PROJECT_TYPES, slotFor } from "@/lib/engine/projectTypes";
import { buildReadback } from "@/lib/engine/readback";
import { buildReview } from "@/lib/engine/review";
import type { TestCase } from "@/lib/eval/score";
import { addUp, countVotes, makeSheets, range95, scoreSettled, signTest, slotsOf, type Key, type Mark, type RealCase, type Tally, type VoteFile } from "@/lib/eval/study";
import { maskPersonalInfo } from "@/lib/privacy/mask";
import type { ProjectType, SlotId } from "@/lib/types";
import { labelPage, sheetPage } from "./study-pages";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const practice = process.argv.includes("--practice");
const DIR = practice ? ".cache/practice" : "testset/real";
const KEYS = `${DIR}/study.json`, OUT = `${DIR}/outputs.json`, RESULTS = practice ? `${DIR}/results.json` : "testset/results/study.json";
type Output = { id: string; ai: "live" | "failed"; briefready: string; chatbot: string; settled: { briefready: SlotId[]; chatbot: SlotId[] } };
const read = <T>(p: string, none: T): T => (fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as T) : none);
const write = (p: string, x: unknown) => { fs.mkdirSync(p.slice(0, p.lastIndexOf("/")), { recursive: true }); fs.writeFileSync(p, typeof x === "string" ? x : JSON.stringify(x, null, 2)); };
const stop = (why: string): never => { console.error(why); process.exit(1); };
const share = (k: number, n: number) => { const [a, b] = range95(k, n); return n ? `${k}/${n} = ${((k / n) * 100).toFixed(0)}%  (95% sure it's between ${(a * 100).toFixed(0)}% and ${(b * 100).toFixed(0)}%)` : "none"; };

function practiceCases(): RealCase[] {
  const cases = (JSON.parse(fs.readFileSync("testset/synthetic/cases.json", "utf8")).cases as TestCase[]).filter((c) => c.expect.stated.length >= 2).slice(0, 8);
  return cases.map((c) => ({ id: c.id, request: c.request, type: c.expect.projectType ?? c.type, language: "English", source: "made up", consent: true, labelledAt: "",
    marks: Object.fromEntries([...c.expect.p1Open.map((s) => [s, "open"]), ...c.expect.mustNotConfirm.map((s) => [s, "open"]), ...c.expect.optional.map((s) => [s, "arguable"]), ...c.expect.stated.map((s) => [s, "settled"])]) }));
}
const cases = practice ? practiceCases() : read<{ cases: RealCase[] }>(KEYS, { cases: [] }).cases;

function saveCase(b: Record<string, unknown>): string | null {
  const type = b.type as ProjectType, marks = (b.marks ?? {}) as Partial<Record<SlotId, Mark>>;
  if (typeof b.request !== "string" || b.request.trim().length < 10) return "Paste the client's message.";
  if (!Object.hasOwn(PROJECT_TYPES, type)) return "Pick the kind of project.";
  if (b.consent !== true) return "Only messages whose sender agreed can be used.";
  const left = slotsOf(type).filter((s) => !["settled", "open", "arguable"].includes(marks[s] ?? ""));
  if (left.length) return `Still to mark: ${left.map((s) => slotFor(type, s).name).join(", ")}.`;
  const request = maskPersonalInfo(b.request.trim()).text, at = cases.findIndex((c) => c.id === b.id);
  if (cases.some((c, i) => i !== at && c.request === request)) return "This message is already in the set.";
  const next = Math.max(0, ...cases.map((c) => Number(c.id.slice(1)))) + 1;
  const c: RealCase = { id: at >= 0 ? cases[at].id : `m${next}`, request, type, language: String(b.language), source: String(b.source ?? ""), consent: true,
    marks: Object.fromEntries(slotsOf(type).map((s) => [s, marks[s]])), labelledAt: new Date().toISOString() };
  if (at >= 0) cases[at] = c; else cases.push(c);
  write(KEYS, { cases });
  return null;
}

function label() {
  const html = labelPage({ types: (Object.keys(PROJECT_TYPES) as ProjectType[]).map((t) => ({ id: t, label: PROJECT_TYPES[t].label, slots: slotsOf(t).map((s) => ({ id: s, name: slotFor(t, s).name, desc: slotFor(t, s).desc })) })) });
  const port = 4747;
  http.createServer((req, res) => {
    const send = (status: number, type: string, body: string) => res.writeHead(status, { "Content-Type": type, "Cache-Control": "no-store" }).end(body);
    // Only this page on this computer: another website open in the browser can't read or write the messages.
    if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host ?? "")) return send(403, "text/plain", "no");
    if (req.url === "/cases" && req.method === "GET") return send(200, "application/json", JSON.stringify(cases));
    if (req.url === "/cases" && req.method === "POST") {
      if (!req.headers["content-type"]?.startsWith("application/json")) return send(415, "text/plain", "no");
      let body = "";
      req.setEncoding("utf8").on("data", (d: string) => { body += d; if (body.length > 200_000) req.destroy(); }).on("end", () => {
        let error: string | null;
        try { error = saveCase(JSON.parse(body) as Record<string, unknown>); } catch { error = "Couldn't save that."; }
        send(200, "application/json", JSON.stringify(error ? { ok: false, error } : { ok: true }));
      });
      return;
    }
    return req.url === "/" ? send(200, "text/html; charset=utf-8", html) : send(404, "text/plain", "not found");
  }).listen(port, "127.0.0.1", () => console.log(`Open http://localhost:${port} (Ctrl+C to stop). ${cases.length} messages so far.`));
}

async function run() {
  if (!cases.length) stop("No messages yet: npm run study label");
  const bot = createChatbot(), extractor = createClaudeExtractor(), outputs: Output[] = [], queue = [...cases];
  await Promise.all(Array.from({ length: 3 }, async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const [items, reply, settled] = await Promise.all([extractor.extract(c.request), bot.reply(c.request), bot.settled(c.request, c.type)]);
      if (!reply || !settled) stop(`The chatbot gave no answer for ${c.id}. Nothing was saved; run it again.`);
      const review = buildReview({ request: c.request, aiItems: items ?? undefined }); // project type detected, as on the site
      outputs.push({ id: c.id, ai: items ? "live" : "failed", briefready: buildReadback(review, { format: "plain" }), chatbot: reply!,
        settled: { briefready: [...new Set(review.items.flatMap((i) => (i.label === "confirmed" && i.slot ? [i.slot] : [])))], chatbot: settled! } });
      console.log(`${outputs.length}/${cases.length}`);
    }
  }));
  outputs.sort((a, b) => cases.findIndex((c) => c.id === a.id) - cases.findIndex((c) => c.id === b.id));
  write(OUT, outputs);
  const tally = (who: "briefready" | "chatbot"): Tally => addUp(outputs.map((o) => scoreSettled(cases.find((c) => c.id === o.id)!, o.settled[who])));
  const b = tally("briefready"), g = tally("chatbot");
  const old = read<{ runs?: unknown[]; blind?: unknown }>(RESULTS, {});
  const entry = { ranAt: new Date().toISOString(), commit: execSync("git rev-parse --short HEAD").toString().trim(), keys: createHash("sha256").update(JSON.stringify(cases)).digest("hex").slice(0, 12),
    messages: cases.length, languages: cases.reduce<Record<string, number>>((a, c) => ({ ...a, [c.language]: (a[c.language] ?? 0) + 1 }), {}), aiFailed: outputs.filter((o) => o.ai === "failed").length, briefready: b, chatbot: g };
  // Every run is kept: the first one, before any fix made after seeing these messages, is the honest number.
  // New replies need a new blind test, so its old result goes.
  write(RESULTS, { runs: [...(old.runs ?? []), entry] });
  console.log(`\n${cases.length} messages, run ${(old.runs?.length ?? 0) + 1}. BriefReady's AI failed on ${entry.aiFailed}.`);
  for (const [name, t] of [["BriefReady", b], ["Chatbot", g]] as const) {
    console.log(`\n${name}\n  Called settled, but the client left it open: ${share(t.wrong, t.open)}\n  Settled decisions it found:                  ${share(t.right, t.right + t.missed)}`);
  }
  console.log("\nTo look at (not saved outside your computer):");
  for (const o of outputs) {
    const c = cases.find((x) => x.id === o.id)!;
    const wrong = o.settled.briefready.filter((s) => c.marks[s] === "open"), missed = slotsOf(c.type).filter((s) => c.marks[s] === "settled" && !o.settled.briefready.includes(s));
    if (wrong.length || missed.length) console.log(`  ${c.id}: ${[wrong.length && `wrongly settled ${wrong.join(", ")}`, missed.length && `missed ${missed.join(", ")}`].filter(Boolean).join("; ")}`);
  }
}

function blind() {
  const outputs = read<Output[]>(OUT, []);
  if (!outputs.length) stop("Run the tools first: npm run study run");
  if (!practice && fs.existsSync(`${DIR}/votes`) && fs.readdirSync(`${DIR}/votes`).length) stop(`There are already answers in ${DIR}/votes. New sheets would not match them: move them away first.`);
  const readers = Number(args[1] ?? 5), each = Number(args[2] ?? 12);
  if (!(readers >= 1 && readers <= 50 && each >= 1)) stop("Use: npm run study blind [readers] [messages each]");
  const { sheets, key } = makeSheets(outputs.map((o) => ({ id: o.id, request: cases.find((c) => c.id === o.id)!.request, briefready: o.briefready, chatbot: o.chatbot })), readers, each);
  fs.rmSync(`${DIR}/blind`, { recursive: true, force: true });
  sheets.forEach((p, i) => write(`${DIR}/blind/reader-${i + 1}.html`, sheetPage(`reader-${i + 1}`, p)));
  write(`${DIR}/blind-key.json`, key);
  console.log(`${readers} sheets of ${sheets[0].length} messages in ${DIR}/blind/. Send one to each reader, and don't open blind-key.json.\nSave what they send back in ${DIR}/votes/, then: npm run study score`);
}

function score() {
  const dir = `${DIR}/votes`, files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /\.(json|txt)$/.test(f)) : [];
  if (!files.length) stop(`Save the readers' answers in ${dir}/ first.`);
  const r = countVotes(files.map((f) => JSON.parse(fs.readFileSync(`${dir}/${f}`, "utf8")) as VoteFile), read<Key>(`${DIR}/blind-key.json`, {}));
  const line = (name: string, s: typeof r.send) => console.log(`${name}: BriefReady ${s.briefready}, chatbot ${s.chatbot}, no difference ${s.same}  (chance of a split like this by luck: ${(signTest(s.briefready, s.chatbot) * 100).toFixed(1)}%)`);
  console.log(`${r.readers} readers, ${r.pairs} comparisons`);
  line("Would send", r.send); line("Better questions", r.questions);
  console.log(`Claimed something the client didn't say: BriefReady ${r.madeUp.briefready}/${r.pairs}, chatbot ${r.madeUp.chatbot}/${r.pairs}`);
  write(RESULTS, { ...read<object>(RESULTS, {}), blind: { ...r, luck: { send: signTest(r.send.briefready, r.send.chatbot), questions: signTest(r.questions.briefready, r.questions.chatbot) } } });
}

const commands: Record<string, () => unknown> = { label, run, blind, score };
await (commands[args[0]] ?? (() => stop("Use: npm run study label | run | blind | score")))();
