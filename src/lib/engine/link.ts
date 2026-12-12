// D. Client tap-to-answer link.
//
// The freelancer sends a link instead of a wall of questions. Everything the client page needs sits
// after the "#" in the URL, so it never reaches any server (browsers don't send the part after #),
// and there is no login and no database. The client taps answers, and the page gives them a reply
// to send back that ends with a short code. The freelancer pastes that reply into BriefReady and
// the answers fill the brief, each one quoting the reply, like any other client reply.
//
// Both directions are untrusted text: decoders check every field and return null when anything is off.

import type { Item, ProjectType, Question, QuestionStyle, Review, SlotId, Tone } from "@/lib/types";
import { PROJECT_TYPES, slotFor } from "./projectTypes";
import { buildQuestions, fitText, openDecisions, questionContext, riskOf } from "./review";
import { voice } from "./voice";
import { notIncludedFor } from "./readback";
import { findVague } from "./vague";

const SLOT_IDS: SlotId[] = [
  "scope", "content", "pages", "done", "revisions",
  "deadline", "approver", "budget", "brand", "hosting", "maintenance",
];
const TONES: Tone[] = ["formal", "casual", "hinglish"];
/** Links made before the rename (tone "whatsapp") still open, as "casual". */
const legacyTone = (t: unknown) => (t === "whatsapp" ? "casual" : t);
const STYLES: QuestionStyle[] = ["open", "withDefault"];

export const MAX_LINK = 2000; // stays well inside what chat apps and browsers handle
const MAX_HEARD = 8;
const MAX_LINE = 90;
const MAX_ANSWER = 200;
const MAX_NI = 200;

/** What the link carries. Short keys keep the URL short. */
export type ConfirmPayload = {
  v: 1;
  t: ProjectType; // project type (the client page rebuilds question text from it)
  tone: Tone;
  style: QuestionStyle;
  heard: string[]; // "What I heard" lines (settled facts only)
  q: SlotId[]; // the questions to ask, most important first
  from?: string; // freelancer's name, if they gave one
  ni?: string; // the freelancer's own "Not included" line, when it differs from the project type's default
  k?: string; // wording context (questionContext): "f" food business, "n" new site
};

/** A question as the client page shows it: wording, chips and "why I'm asking". */
export type ClientQuestion = { slot: SlotId; name: string; text: string; options: string[]; reason: string };

export type ClientAnswers = Partial<Record<SlotId, string>>;

// ---------- base64url for UTF-8 (works in the browser and in Node) ----------

function toB64url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(code: string): string | null {
  try {
    const bin = atob(code.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

const cut = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
const isStr = (x: unknown): x is string => typeof x === "string";

// ---------- freelancer → client ----------

/** The questions to put in the link: the ticked ones still open, else the top open ones. */
function linkSlots(review: Review): SlotId[] {
  const open = new Set(openDecisions(review.items).map((i) => i.slot as SlotId));
  const ticked = review.questions.filter((x) => x.included && open.has(x.slot)).map((x) => x.slot);
  return ticked.length ? ticked : review.questions.filter((x) => open.has(x.slot)).slice(0, 3).map((x) => x.slot);
}

export function buildConfirmPayload(review: Review, opts: { tone?: Tone; style?: QuestionStyle; from?: string } = {}): ConfirmPayload {
  const heard = review.items
    .filter((i) => i.label === "confirmed" && i.claim)
    .map((i) => cut(voice(i.claim.replace(/^Deliverable:\s*/i, "").trim(), "freelancer"), MAX_LINE))
    .slice(0, MAX_HEARD);
  const from = opts.from?.trim() ? cut(opts.from.trim(), 40) : undefined;
  const own = notIncludedFor(review).trim();
  const ni = own && own !== PROJECT_TYPES[review.projectType].notIncluded ? cut(own, MAX_NI) : undefined;
  return { v: 1, t: review.projectType, tone: opts.tone ?? "casual", style: opts.style ?? "withDefault", heard, q: linkSlots(review), ...(from ? { from } : {}), ...(ni ? { ni } : {}), ...(questionContext(review.request) ? { k: questionContext(review.request) } : {}) };
}

/**
 * The link to send: `${base}#<payload>`. Under MAX_LINK characters: if a long brief would go over,
 * the "What I heard" lines are dropped from the end until it fits (questions are always kept).
 */
export function encodeConfirmLink(review: Review, opts: { tone?: Tone; style?: QuestionStyle; from?: string; base: string }): string {
  const p = buildConfirmPayload(review, opts);
  const make = () => `${opts.base}#${toB64url(JSON.stringify(p))}`;
  let url = make();
  while (url.length > MAX_LINK && p.heard.length) {
    p.heard.pop();
    url = make();
  }
  return url;
}

/** Reads a link (or just the part after #). Null when it isn't a valid BriefReady link. */
export function decodeConfirmLink(hashOrUrl: string): ConfirmPayload | null {
  const code = hashOrUrl.includes("#") ? hashOrUrl.slice(hashOrUrl.indexOf("#") + 1) : hashOrUrl;
  if (!code || code.length > MAX_LINK || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  const json = fromB64url(code);
  if (!json) return null;
  let x: Record<string, unknown>;
  try {
    x = JSON.parse(json);
  } catch {
    return null;
  }
  if (!x || typeof x !== "object" || x.v !== 1) return null;
  if (!isStr(x.t) || !(x.t in PROJECT_TYPES)) return null;
  x.tone = legacyTone(x.tone);
  if (!TONES.includes(x.tone as Tone) || !STYLES.includes(x.style as QuestionStyle)) return null;
  if (!Array.isArray(x.heard) || !x.heard.every(isStr)) return null;
  if (!Array.isArray(x.q) || !x.q.every((s) => SLOT_IDS.includes(s as SlotId))) return null;
  return {
    v: 1,
    t: x.t as ProjectType,
    tone: x.tone as Tone,
    style: x.style as QuestionStyle,
    heard: (x.heard as string[]).slice(0, MAX_HEARD).map((s) => cut(s, MAX_LINE)),
    q: [...new Set(x.q as SlotId[])].slice(0, 5),
    ...(isStr(x.from) && x.from.trim() ? { from: cut(x.from.trim(), 40) } : {}),
    ...(isStr(x.ni) && x.ni.trim() ? { ni: cut(x.ni.trim(), MAX_NI) } : {}),
    ...(isStr(x.k) && /^f?n?s?b?$/.test(x.k) && x.k ? { k: x.k } : {}),
  };
}

/** What the client page renders for each question (same wording and chips as the freelancer saw). */
export function clientQuestions(p: ConfirmPayload): ClientQuestion[] {
  return p.q.map((id) => {
    const s = slotFor(p.t, id);
    return { slot: id, name: s.name, text: fitText(s.question, p.k ?? "")[p.tone][p.style], options: [...s.options], reason: s.reason[p.tone === "hinglish" ? "hi" : "en"] };
  });
}

/** The "Not included unless you say so" line for the client page. */
export const clientNotIncluded = (p: ConfirmPayload) => p.ni ?? PROJECT_TYPES[p.t].notIncluded;

// ---------- client → freelancer ----------

/** Vague words in a client's answer, ignoring words from our own chips ("Include basic SEO" is a valid answer). */
function vagueIn(type: ProjectType, slot: SlotId, value: string): string[] {
  const chips = slotFor(type, slot).options.join(" ").toLowerCase();
  return findVague(value).map((v) => v.text).filter((w) => !chips.includes(w.toLowerCase()));
}

const CODE_RE = /BR1\.([A-Za-z0-9_-]{4,})/;

const RT: Record<Tone, { intro: string; ok: string; note: string; code: string }> = {
  formal: { intro: "Here are my answers:", ok: "Everything else you understood is correct.", note: "One correction:", code: "Code for BriefReady" },
  casual: { intro: "Here are my answers:", ok: "The rest looks right.", note: "One thing to fix:", code: "Code" },
  hinglish: { intro: "Mere answers:", ok: "Baaki sab sahi hai.", note: "Ek cheez change karni hai:", code: "Code" },
};

/** The short code at the end of the client's reply. Keeps only answers to questions in the link. */
export function encodeClientAnswers(p: ConfirmPayload, answers: ClientAnswers, note?: string): string {
  const a: ClientAnswers = {};
  for (const s of p.q) {
    const v = answers[s]?.replace(/\s+/g, " ").trim();
    if (v) a[s] = cut(v, MAX_ANSWER);
  }
  const n = note?.replace(/\s+/g, " ").trim();
  return `BR1.${toB64url(JSON.stringify({ a, ...(n ? { n: cut(n, 300) } : {}) }))}`;
}

/** The whole message the client copies and sends back: readable answers, then the code. */
export function buildClientReply(p: ConfirmPayload, answers: ClientAnswers, note?: string): string {
  const t = RT[p.tone];
  const qs = clientQuestions(p).filter((q) => answers[q.slot]?.trim());
  const lines = qs.map((q) => `${q.name}: ${voice(answers[q.slot]!.replace(/\s+/g, " ").trim(), "client")}`);
  const n = note?.trim();
  return [
    lines.length ? `${t.intro}\n${lines.join("\n")}` : "",
    n ? `${t.note} ${n}` : t.ok,
    `${t.code}: ${encodeClientAnswers(p, answers, note)}`,
  ].filter(Boolean).join("\n\n");
}

/** Finds and reads the code inside a pasted reply. Null when there is no valid code. */
export function decodeClientAnswers(text: string): { answers: ClientAnswers; note?: string } | null {
  const m = text.match(CODE_RE);
  if (!m) return null;
  const json = fromB64url(m[1]);
  if (!json) return null;
  try {
    const x = JSON.parse(json);
    if (!x || typeof x !== "object" || typeof x.a !== "object" || !x.a) return null;
    const answers: ClientAnswers = {};
    for (const [k, v] of Object.entries(x.a)) {
      if (SLOT_IDS.includes(k as SlotId) && isStr(v) && v.trim()) answers[k as SlotId] = cut(v.trim(), MAX_ANSWER);
    }
    return { answers, ...(isStr(x.n) && x.n.trim() ? { note: cut(x.n.trim(), 300) } : {}) };
  } catch {
    return null;
  }
}

/**
 * The freelancer pastes the client's reply. Each answer closes its open decision as Confirmed,
 * quoting the readable line in the reply (so it shows as the client's words, not the freelancer's).
 * The client's correction note, if any, is returned for the screen to show; it changes nothing on
 * its own. Null when the text has no valid code (then treat it as a normal reply with applyReply).
 */
export function applyClientAnswers(review: Review, text: string, now = new Date()):
  { review: Review; applied: SlotId[]; vague: SlotId[]; note?: string } | null {
  const decoded = decodeClientAnswers(text);
  if (!decoded) return null;
  const open = new Map(openDecisions(review.items).map((i) => [i.slot as SlotId, i]));
  const index = review.replies.length;

  // The stored reply is a clean readable version, so every quote points at real text.
  const entries = (Object.entries(decoded.answers) as [SlotId, string][]).filter(([s]) => open.has(s));
  let reply = "";
  const spans = new Map<SlotId, { start: number; end: number; value: string; raw: string }>();
  for (const [s, value] of entries) {
    const name = slotFor(review.projectType, s).name;
    // The client's reply said this in their own voice ("I send text + photos"); quote exactly that.
    const said = voice(value, "client");
    const line = `${name}: ${said}`;
    const start = reply.length + name.length + 2;
    spans.set(s, { start, end: start + said.length, value: said, raw: value });
    reply += `${line}\n`;
  }
  if (decoded.note) reply += `Note: ${decoded.note}\n`;
  reply = reply.trimEnd();

  const at = now.toISOString();
  const items: Item[] = review.items.map((i) => {
    const hit = i.slot ? spans.get(i.slot) : undefined;
    if (!hit || open.get(i.slot as SlotId)?.id !== i.id) return i;
    const name = slotFor(review.projectType, i.slot as SlotId).name;
    // A vague word always blocks Confirmed: "ASAP" for the deadline stays open, quoted, to ask again.
    const vagueWords = vagueIn(review.projectType, i.slot as SlotId, hit.value);
    if (vagueWords.length) {
      return { ...i, label: "unclear" as const, vagueWords, why: `"${hit.value}" is too vague to confirm`,
        quote: { text: hit.value, start: hit.start, end: hit.end, source: "reply" as const, reply: index } };
    }
    return {
      ...i, label: "confirmed" as const, by: "code" as const, claim: `${name}: ${hit.raw}`, priority: undefined, why: undefined,
      vagueWords: undefined,
      quote: { text: hit.value, start: hit.start, end: hit.end, source: "reply" as const, reply: index },
    };
  });
  const vague = entries.map(([s]) => s).filter((s) => vagueIn(review.projectType, s, spans.get(s)!.value).length > 0);
  const applied = entries.map(([s]) => s).filter((s) => !vague.includes(s));
  const log = [...review.log, ...applied.map((s) => ({ at, question: slotFor(review.projectType, s).name, answer: spans.get(s)!.value }))];
  const ticks = new Map(review.questions.map((x) => [x.slot, x.included]));
  const questions: Question[] = buildQuestions(items, review.projectType, review.request).map((x) => ({ ...x, included: ticks.get(x.slot) ?? x.included }));
  return {
    review: { ...review, items, questions, risk: riskOf(items), replies: [...review.replies, reply], log },
    applied,
    vague,
    ...(decoded.note ? { note: decoded.note } : {}),
  };
}
