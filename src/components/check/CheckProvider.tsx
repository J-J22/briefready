"use client";

// One check, shared by every part of the page (hero paste box, live widget, full window, CTA).
//
// Order of work, so nobody waits on a spinner:
//   1. phones/emails are masked in the browser,
//   2. the rules engine answers instantly,
//   3. /api/review upgrades the result in place (Claude, or the saved result for the 3 examples),
//   4. client replies close gaps (Pass 2),
//   5. the freelancer's own answers and ticks are replayed on top (so Undo is just "drop it").

import { createContext, useCallback, useContext, useDeferredValue, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import type { ProjectType, Review, SlotId } from "@/lib/types";
import { applyReply, buildReview, type AiItem } from "@/lib/engine/review";
import { applyClientAnswers } from "@/lib/engine/link";
import { slotFor } from "@/lib/engine/projectTypes";
import { MAX_CALL_CHARS } from "@/lib/api/handleTranscribe";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { maskPersonalInfo, maskSummary } from "@/lib/privacy/mask";
import { prefsStore, recentStore, saveRecent, type RecentCheck } from "../storage";
import { readClientReply, type ClientReply } from "../scopeView";
import { readCurrent, writeCurrent, type Current } from "./handoff";
import type { Accepted } from "../replyRead";
import { MAX_CHARS, NO_CHOICES, applyChoices, askedQuestions, type Choices } from "../view";

/** Where the result came from, said plainly on screen. */
export type AiState = "empty" | "reading" | "live" | "saved" | "off" | "failed";

type State = {
  text: string;
  checkId: string;
  sample: number | null;
  projectType?: ProjectType; // only when the user changed it
  choices: Choices;
  replies: string[]; // masked client replies, in order
  replyItems?: AiItem[][]; // what the AI read in each reply, so a reload keeps it
  origin?: "call"; // the text is a call transcript: longer, and worded as "said on the call"
};

type Action =
  | { type: "text"; text: string; newId: string }
  | { type: "load"; text: string; id: string; sample: number | null; projectType?: ProjectType; choices?: Choices; origin?: "call"; replies?: string[]; replyItems?: AiItem[][] }
  | { type: "answer"; slot: SlotId; value: string }
  | { type: "unanswer"; slot: SlotId }
  | { type: "tick"; slot: SlotId; on: boolean }
  | { type: "correct"; list: Accepted[] }
  | { type: "uncorrect"; slots: SlotId[]; before?: Accepted[] } // before: what Undo brings back
  | { type: "projectType"; projectType: ProjectType }
  | { type: "reply"; reply: string; items: AiItem[] };

/** Replies go, and so do the corrections that came from them. */
const NO_REPLIES = (s: State) => ({ replies: [], replyItems: undefined, choices: { ...s.choices, corrections: undefined } });

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "text":
      return s.text.trim()
        ? { ...s, text: a.text, sample: null, ...NO_REPLIES(s) }
        : { text: a.text, checkId: a.newId, sample: null, choices: NO_CHOICES, replies: [] };
    case "load":
      return { text: a.text, checkId: a.id, sample: a.sample, projectType: a.projectType, choices: a.choices ?? NO_CHOICES, replies: a.replies ?? [], replyItems: a.replyItems, origin: a.origin };
    case "answer":
      return { ...s, choices: { ...s.choices, answers: [...s.choices.answers.filter((x) => x.slot !== a.slot), { slot: a.slot, value: a.value }] } };
    case "unanswer":
      return { ...s, choices: { ...s.choices, answers: s.choices.answers.filter((x) => x.slot !== a.slot) } };
    case "tick":
      return { ...s, choices: { ...s.choices, ticks: { ...s.choices.ticks, [a.slot]: a.on } } };
    case "correct":
      return { ...s, choices: { ...s.choices, corrections: [...(s.choices.corrections ?? []).filter((x) => !a.list.some((l) => l.slot === x.slot)), ...a.list] } };
    case "uncorrect":
      return { ...s, choices: { ...s.choices, corrections: [...(s.choices.corrections ?? []).filter((x) => !a.slots.includes(x.slot)), ...(a.before ?? []).filter((x) => a.slots.includes(x.slot))] } };
    case "projectType":
      return { ...s, projectType: a.projectType, ...NO_REPLIES(s) };
    case "reply":
      return { ...s, replies: [...s.replies, a.reply], replyItems: [...s.replies.map((_, i) => s.replyItems?.[i] ?? []), a.items] };
  }
}

/** A reply from the client link carries a code with exact answers; any other reply is read as text. */
const replay = (r: Review, reply: string, items?: AiItem[]): Review => applyClientAnswers(r, reply)?.review ?? applyReply(r, reply, items);

/** What the AI read in the newest reply. Replaying it checks every quote again. */
const aiRead = (r: Review): AiItem[] =>
  r.items.flatMap((i) => (i.by === "ai" && i.quote?.source === "reply" && i.quote.reply === r.replies.length - 1 ? [{ slot: i.slot, claim: i.claim, quote: i.quote.text }] : []));

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));

type ApiOk = { ok: true; review: Review; ai: "live" | "saved" | "off" | "failed" };

async function post(body: unknown, signal?: AbortSignal): Promise<ApiOk | null> {
  try {
    const res = await fetch("/api/review", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    const json = (await res.json()) as ApiOk | { ok: false };
    return json.ok ? json : null;
  } catch {
    return null;
  }
}

/** What the last pasted reply did. note/vague only come from the client link; text is where to look
 *  for corrections (the note, or the whole reply); asked = the suggestions it can say yes to. */
export type ReplyResult = { closed: string[]; text: string; asked: SlotId[]; link?: boolean; note?: string; vague?: ClientReply["vague"] };

export type Check = {
  text: string;
  sample: number | null;
  review: Review | null;
  ai: AiState;
  tooLong: boolean;
  maxChars: number;
  origin?: "call";
  maskNote: string; // "1 phone number hidden" or ""
  replying: boolean;
  lastReply: ReplyResult | null;
  setText: (t: string) => void;
  pickSample: (i: number) => void;
  clear: () => void;
  /** Check transcribed audio: a call, or a voice note (read like a typed message). */
  loadAudio: (text: string, kind: "call" | "note") => void;
  answer: (slot: SlotId, value: string, name: string) => void;
  unanswer: (slot: SlotId) => void;
  /** The freelancer applies what the client's reply changes or agrees to. */
  correct: (list: Accepted[], label: string) => void;
  /** Takes applied changes back out. */
  uncorrect: (slot: SlotId) => void;
  /** Points with an applied change. */
  changed: SlotId[];
  tick: (slot: SlotId, on: boolean) => void;
  setType: (t: ProjectType) => void;
  openRecent: (c: RecentCheck) => void;
  sendReply: (reply: string) => Promise<void>;
  /** This check as it stands, to carry to /check. */
  current: () => Current;
};

const Ctx = createContext<Check | null>(null);

export function useCheck(): Check {
  const c = useContext(Ctx);
  if (!c) throw new Error("useCheck needs <CheckProvider>");
  return c;
}

const EXAMPLE: State = { text: SAVED_SAMPLES[1].request, checkId: "", sample: 1, choices: NO_CHOICES, replies: [] };

/** /check opens with what the landing page handed over (or this tab's last check), else empty.
 *  Runs on the client only; /check renders nothing that depends on it until it has mounted. */
function fromCurrent(handed: Current | null): State {
  const c = handed ?? readCurrent();
  if (!c) return { text: "", checkId: "", sample: null, choices: NO_CHOICES, replies: [] };
  return {
    text: c.sample !== null ? SAVED_SAMPLES[c.sample].request : (c.text ?? ""),
    checkId: c.id ?? newId(),
    sample: c.sample,
    projectType: c.projectType,
    choices: c.choices ?? NO_CHOICES,
    replies: c.replies ?? [],
    replyItems: c.replyItems,
    origin: c.origin,
  };
}

/** start: "example" (landing page: opens on the Hinglish example, so it shows a real result before
 *  anyone types) or "current" (/check: the handed-over check, kept across a reload in this tab). */
export function CheckProvider({ children, start = "example", handed = null }: { children: ReactNode; start?: "example" | "current"; handed?: Current | null }) {
  const [s, dispatch] = useReducer(reducer, start, (st) => (st === "current" ? fromCurrent(handed) : EXAMPLE));

  // Typing stays smooth on slow phones: the check runs on a deferred copy of the text.
  const text = useDeferredValue(s.text);
  const maxChars = s.origin === "call" ? MAX_CALL_CHARS : MAX_CHARS;
  const tooLong = text.length > maxChars;
  const masked = useMemo(() => maskPersonalInfo(tooLong ? "" : text), [text, tooLong]);
  const request = masked.text.trim() ? masked.text : "";
  const key = `${s.projectType ?? ""}\u0000${s.origin ?? ""}\u0000${request}`;

  // 2. Instant rules-only result.
  const rules = useMemo(() => (request ? buildReview({ request, projectType: s.projectType, origin: s.origin }) : null), [request, s.projectType, s.origin]);

  // 3. The upgrade from the server, kept with the request it belongs to.
  const [upgrade, setUpgrade] = useState<{ key: string; review: Review; ai: ApiOk["ai"] } | null>(null);
  useEffect(() => {
    if (!request) return;
    // Next re-runs this when the page is shown again: don't ask (and pay) twice for the same text.
    if (upgrade?.key === key && upgrade.ai !== "failed") return;
    const ctl = new AbortController();
    // Examples answer at once from saved results; typed messages wait for a pause in typing.
    const wait = SAVED_SAMPLES.some((x) => x.request === request) ? 250 : 700;
    const t = setTimeout(async () => {
      const res = await post({ mode: "request", request, projectType: s.projectType, origin: s.origin }, ctl.signal);
      if (ctl.signal.aborted) return;
      if (res) setUpgrade({ key, review: res.review, ai: res.ai });
      else if (rules) setUpgrade({ key, review: rules, ai: "failed" });
    }, wait);
    return () => {
      clearTimeout(t);
      ctl.abort();
    };
    // `rules` follows from request + projectType, which `key` already covers; `upgrade` is only a guard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const fresh = upgrade?.key === key ? upgrade : null;
  const base = fresh?.review ?? rules;
  const ai: AiState = !request ? "empty" : fresh ? fresh.ai : "reading";

  // 4. Client replies. The server's answer is used while it matches; otherwise replies are
  //    re-applied with the rules (e.g. the AI upgrade landed after a reply was pasted).
  const [replied, setReplied] = useState<{ base: Review; count: number; review: Review } | null>(null);
  const withReplies = useMemo(() => {
    if (!base) return null;
    if (replied && replied.base === base && replied.count === s.replies.length) return replied.review;
    return s.replies.reduce((r, x, i) => replay(r, x, s.replyItems?.[i]), base);
  }, [base, replied, s.replies, s.replyItems]);

  // 5. The freelancer's own answers and ticks.
  const review = useMemo(() => (withReplies ? applyChoices(withReplies, s.choices) : null), [withReplies, s.choices]);

  const [replying, setReplying] = useState(false);
  const keyNow = useRef(key);
  useEffect(() => {
    keyNow.current = key;
  }, [key]);
  const [replyNote, setReplyNote] = useState<(ReplyResult & { key: string }) | null>(null);
  const lastReply = replyNote?.key === key && s.replies.length ? replyNote : null;

  // Remember this check on this device (masked text only), a moment after the last change.
  // The built-in examples aren't saved.
  useEffect(() => {
    if (!request || !s.checkId || s.sample !== null) return;
    const t = setTimeout(() => {
      recentStore.set((list) => saveRecent(list, { id: s.checkId, at: new Date().toISOString(), request, projectType: s.projectType, choices: s.choices, origin: s.origin, replies: s.replies, replyItems: s.replyItems }));
    }, 1200);
    return () => clearTimeout(t);
  }, [request, s.checkId, s.sample, s.projectType, s.choices, s.origin, s.replies, s.replyItems]);

  // /check: keep this tab's current check, so a reload doesn't lose it, and drop ?sample=N from the
  // address once it's loaded (otherwise a reload would bring the example back over your edits).
  const snapshot = useCallback(
    (): Current => ({ id: s.checkId || undefined, text: s.sample === null ? s.text : undefined, sample: s.sample, projectType: s.projectType, choices: s.choices, origin: s.origin, replies: s.replies, replyItems: s.replyItems }),
    [s.checkId, s.text, s.sample, s.projectType, s.choices, s.origin, s.replies, s.replyItems],
  );
  useEffect(() => {
    if (start !== "current") return;
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
    const t = setTimeout(() => writeCurrent(snapshot()), 400);
    return () => clearTimeout(t);
  }, [start, snapshot]);

  const answer = useCallback((slot: SlotId, value: string, name: string) => {
    dispatch({ type: "answer", slot, value });
    toast(`${name}: ${value}`, {
      description: "Added to the brief as your assumption.",
      action: { label: "Undo", onClick: () => dispatch({ type: "unanswer", slot }) },
    });
  }, []);

  const correct = useCallback((list: Accepted[], label: string) => {
    const before = s.choices.corrections;
    dispatch({ type: "correct", list });
    toast(label, {
      description: "In the brief now, quoting the client.",
      action: { label: "Undo", onClick: () => dispatch({ type: "uncorrect", slots: list.map((l) => l.slot), before }) },
    });
  }, [s.choices.corrections]);

  const sendReply = useCallback(async (raw: string) => {
    if (!withReplies || !base || !review) return;
    // A "YES" answers the suggestions in the message that went out, not questions that come up later.
    const asked = prefsStore.get().style === "withDefault" ? askedQuestions(review).map((q) => q.slot) : [];
    // From the client link: the code has the exact answers, so there is nothing to ask the AI.
    const fromLink = readClientReply(withReplies, raw);
    const applied = fromLink && applyClientAnswers(withReplies, fromLink.reply);
    if (fromLink && applied) {
      // The engine can find an answer too vague as well, even one tapped from a chip.
      const vague = [...fromLink.vague, ...applied.vague.map((slot) => {
        const item = applied.review.items.find((i) => i.slot === slot);
        return { name: slotFor(applied.review.projectType, slot).name, answer: item?.quote?.text ?? "" };
      })];
      setReplied({ base, count: s.replies.length + 1, review: applied.review });
      dispatch({ type: "reply", reply: fromLink.reply, items: [] });
      setReplyNote({ key, closed: applied.review.log.slice(withReplies.log.length).map((l) => l.question), text: applied.note ?? "", asked: [], link: true, note: applied.note, vague });
      return;
    }
    const reply = maskPersonalInfo(raw).text.trim();
    if (!reply) return;
    setReplying(true);
    const res = await post({ mode: "reply", review: withReplies, reply });
    setReplying(false);
    if (keyNow.current !== key) return; // another message was opened while this one was read
    const next = res?.review ?? applyReply(withReplies, reply);
    const closed = next.log.slice(withReplies.log.length).map((l) => l.question);
    setReplied({ base, count: s.replies.length + 1, review: next });
    dispatch({ type: "reply", reply, items: aiRead(next) });
    setReplyNote({ key, closed, text: next.replies.at(-1) ?? reply, asked });
  }, [withReplies, base, review, s.replies.length, key]);

  const value: Check = {
    text: s.text,
    sample: s.sample,
    review,
    ai,
    tooLong,
    maxChars,
    origin: s.origin,
    maskNote: maskSummary(masked),
    replying,
    lastReply,
    setText: (t) => dispatch({ type: "text", text: t, newId: newId() }),
    pickSample: (i) => dispatch({ type: "load", text: SAVED_SAMPLES[i].request, id: newId(), sample: i }),
    clear: () => dispatch({ type: "load", text: "", id: "", sample: null }),
    loadAudio: (t, kind) => {
      dispatch({ type: "load", text: t, id: newId(), sample: null, origin: kind === "call" ? "call" : undefined });
      if (!s.text.trim()) return;
      toast("Opened as a new check", {
        description: s.sample === null ? "Your earlier one is under Recent." : undefined,
        action: { label: "Undo", onClick: () => dispatch({ ...s, type: "load", id: s.checkId }) },
      });
    },
    answer,
    correct,
    uncorrect: (slot) => dispatch({ type: "uncorrect", slots: [slot] }),
    changed: (s.choices.corrections ?? []).map((x) => x.slot),
    unanswer: (slot) => dispatch({ type: "unanswer", slot }),
    tick: (slot, on) => dispatch({ type: "tick", slot, on }),
    setType: (t) => dispatch({ type: "projectType", projectType: t }),
    openRecent: (c) => dispatch({ type: "load", text: c.request, id: c.id, sample: null, projectType: c.projectType, choices: c.choices, origin: c.origin, replies: c.replies, replyItems: c.replyItems }),
    sendReply,
    current: snapshot,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
