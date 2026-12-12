"use client";

// /check as a workspace for one job. Left: a dark rail with the client's message on paper, always in
// view, and what was found in it. Right: one sheet with the four stages of the job (reply, their
// answer, scope, quote), each at full size. Small details still slide in from the right.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ChevronRight, CircleCheckBig, FileQuestion, Highlighter, LockKeyhole, Mic, Pencil, ShieldCheck, X } from "lucide-react";
import { dealTotals, formatINR } from "@/lib/engine/deal";
import type { Review } from "@/lib/types";
import { useCheck, type AiState } from "../check/CheckProvider";
import { AudioInput } from "../check/AudioInput";
import { SharedBox } from "../check/Transitions";
import { STATUS, type StatusKind } from "../parts";
import { ChangePage } from "../scope/ChangePage";
import { LinkPage } from "../scope/LinkPage";
import { QuotePage } from "../scope/QuotePage";
import { LockedPage, ScopePage } from "../scope/ScopePages";
import { scopeChanged, scopeFor } from "../scopeView";
import { dealsStore, notIncludedStore, scopeChecksStore, scopesStore, type SavedDeal } from "../storage";
import { SAMPLE_LABELS, SAMPLE_ORDER, SAMPLE_SHORT, askedQuestions, hasAnswers, lockedVerdict, markNumbers, nextStep, tally, verdict, whyParts, type Step } from "../view";
import { Message } from "./Message";
import { AiPill, LinePage, PreviewPage, QuestionsPage, ReplyPage, TypeMenu, type PageCtx, type WPage } from "./pages";
import { ReplyPane, StageTabs, type StageTab } from "./ReplyPane";
import { PageBar, StackView } from "./Stack";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The board's own pages. A locked scope opens without a message on screen: new asks come days later. */
type BPage = WPage | { name: "link" } | { name: "locked"; id: string } | { name: "change"; id: string } | { name: "quote"; id: string };

/** "Open this locked scope" from the header; n goes up with every click. */
export type OpenScope = { id: string; n: number };

const TITLES: Record<BPage["name"], string> = {
  link: "Send as link",
  locked: "Locked scope",
  change: "Is this extra?",
  quote: "Quote",
  overview: "Brief",
  line: "Point",
  all: "All points",
  questions: "Questions to send",
  preview: "Your reply",
  reply: "Client replied?",
};

// ---------------------------------------------------------------- left: the message

const RAIL_BTN = "inline-flex h-9 items-center gap-2 rounded-[10px] border border-line2 px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-soft";

function MessagePaper({ audio, review, nums, active, setActive, open }: {
  audio: boolean; review: Review | null; nums: Map<string, number>; active: string | null; setActive: (id: string | null) => void; open: (p: WPage) => void;
}) {
  const c = useCheck();
  const [editing, setEditing] = useState(!review);
  const [listening, setListening] = useState(false);
  const call = c.origin === "call";
  return (
    <div className="flex flex-col gap-3">
      <div role="group" aria-label="Example messages" className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-[14px] text-haze">Examples</span>
        {SAMPLE_ORDER.map((i) => (
          <button
            key={i}
            type="button"
            aria-label={SAMPLE_LABELS[i]}
            aria-pressed={c.sample === i}
            onClick={() => {
              c.pickSample(i);
              setEditing(false);
              setListening(false);
            }}
            className={`h-9 whitespace-nowrap rounded-lg px-2.5 text-[14px] font-medium transition-colors ${c.sample === i ? "bg-white/15 text-white" : "text-haze2 hover:bg-white/10 hover:text-white"}`}
          >
            {SAMPLE_SHORT[i]}
          </button>
        ))}
      </div>
      <SharedBox>
        <section className="rounded-2xl bg-white px-4 pb-3.5 pt-4 shadow-float sm:px-5">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <h2 className="m-0 text-[16px] font-semibold text-ink">{call ? "Call transcript" : "Client’s message"}</h2>
            <AiPill ai={c.ai} />
          </div>
          {audio && listening ? (
            <AudioInput
              onClose={() => setListening(false)}
              onText={(text, kind) => {
                c.loadAudio(text, kind);
                setListening(false);
                setEditing(false);
              }}
            />
          ) : editing || !review ? (
            <div className="rounded-xl border border-line2 focus-within:border-ink">
              <label htmlFor="full-msg" className="sr-only">Client’s message</label>
              <textarea
                id="full-msg"
                autoFocus={!!review}
                value={c.text}
                onChange={(e) => c.setText(e.target.value)}
                onFocus={() => setEditing(true)} // typing keeps the box open
                onPaste={() => !c.text.trim() && setEditing(false)} // pasted into an empty box: straight to the highlights
                rows={6}
                placeholder="Paste or type the client’s message…"
                className="block w-full resize-y rounded-xl bg-white px-3.5 py-3 font-serif text-[19px] leading-[30px] text-ink outline-none placeholder:text-mute"
              />
              <p className="m-0 px-3.5 pb-2 text-right font-mono text-[13px]"><span className={c.tooLong ? "text-un" : "text-mute"}>{c.text.length.toLocaleString("en-IN")} / {c.maxChars.toLocaleString("en-IN")}</span></p>
            </div>
          ) : (
            <Message
              review={review}
              nums={nums}
              active={active}
              onActive={setActive}
              onPick={(id) => open({ name: "line", id })}
              className={review.request.length > 420 ? "max-h-[300px] overflow-y-auto text-[17px] leading-[29px]" : "text-[20px] leading-[35px]"}
            />
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {review && <TypeMenu review={review} onType={c.setType} />}
            {review && (
              <button type="button" aria-label={editing ? "Show highlights" : "Edit message"} onClick={() => setEditing((v) => !v)} className={RAIL_BTN}>
                {editing ? <Highlighter className="size-4" aria-hidden="true" /> : <Pencil className="size-4" aria-hidden="true" />} {editing ? "Show highlights" : "Edit"}
              </button>
            )}
            {audio && !listening && (
              <button type="button" onClick={() => setListening(true)} className={RAIL_BTN}><Mic className="size-4" aria-hidden="true" /> {review ? "Audio" : "Voice note or call"}</button>
            )}
          </div>
        </section>
      </SharedBox>
      <p className={`m-0 text-[13.5px] leading-5 text-haze ${review && !c.maskNote ? "max-lg:hidden" : ""}`}>{c.maskNote ? `${c.maskNote} on your device before the check.` : "Phones and emails are hidden on your device first."}</p>
    </div>
  );
}

/** What was found in the message: three numbers, why the vague words don't count, and the proof check. */
function Found({ review, ai, open }: { review: Review; ai: AiState; open: (p: WPage) => void }) {
  const t = tally(review);
  const vague = review.items.filter((i) => i.label === "unclear");
  const stats: [StatusKind, number, string, string][] = [
    ["confirmed", t.said, hasAnswers(review) ? "settled" : "said clearly", "text-mint"],
    ["unclear", t.unclear, "vague", "text-unbar"],
    ["missing", t.missing, "not mentioned", "text-haze"],
  ];
  const dropped = review.dropped.length;
  return (
    <div className="flex flex-col gap-3 lg:gap-4">
      <dl className="m-0 grid grid-cols-3 gap-2 lg:border-y lg:border-white/10 lg:py-3.5">
        {stats.map(([kind, n, word, tint]) => {
          const { Icon } = STATUS[kind];
          return (
            <div key={kind} className="flex flex-col-reverse gap-0.5">
              <dt className="text-[14px] leading-5 text-haze2">{word}</dt>
              <dd className={`m-0 flex items-center gap-2 font-display text-[26px] font-semibold leading-8 tabular-nums ${tint}`}>
                <span className="text-white">{n}</span> <Icon className="size-[18px]" />
              </dd>
            </div>
          );
        })}
      </dl>
      {vague.length > 0 && (
        <ul className="m-0 flex list-none flex-col p-0 max-lg:hidden">
          {vague.map((i) => {
            const w = whyParts(i.why);
            return (
              <li key={i.id}>
                <button type="button" onClick={() => open({ name: "line", id: i.id })} className="group -mx-2 flex w-[calc(100%+16px)] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[14.5px] leading-[22px] text-haze2 hover:bg-white/10">
                  <span className="min-w-0 flex-1"><span className="font-serif text-[16.5px] italic text-unbar">“{w?.word || i.quote?.text || i.claim}”</span> {w?.reason ?? "needs a clearer answer"}</span>
                  <ChevronRight className="size-4 flex-none transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="m-0 flex items-start gap-2 text-[14px] leading-5 text-haze2">
        <ShieldCheck className="mt-px size-4 flex-none text-mint" aria-hidden="true" />
        <span>
          {dropped
            ? `${dropped} AI claim${dropped > 1 ? "s" : ""} dropped: ${review.dropped.map((d) => `“${d.quote}”`).join(", ")} ${dropped > 1 ? "aren’t" : "isn’t"} in the message.`
            : "Every line checked against the message."}
          {ai === "off" && " Quick check: the AI is off, so built-in rules did this one."}
          {ai === "failed" && " Quick check: Claude didn’t answer in time, so built-in rules did this one."}
        </span>
      </p>
    </div>
  );
}

// ---------------------------------------------------------------- right: the stages

function Headline({ review, quote, extra }: { review: Review; quote?: SavedDeal; extra?: () => void }) {
  const locked = !!extra;
  const line = locked ? lockedVerdict(quote) : verdict(review);
  const ready = review.risk.level === "ready";
  const badge = locked ? "Scope locked" : review.risk.level === "high" ? "High risk" : review.risk.level === "medium" ? "Almost there" : "Ready";
  const Icon = locked ? LockKeyhole : ready ? CircleCheckBig : AlertTriangle;
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <span className={`inline-flex h-7 items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-semibold ${locked || ready ? "bg-okb text-ok" : "bg-unb text-un"}`}>
          <Icon className="size-4" aria-hidden="true" /> {badge}
        </span>
        <AnimatePresence mode="wait" initial={false}>
          <motion.h2
            key={line}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="m-0 mt-2 font-display text-[24px] font-semibold leading-8 tracking-[-0.02em] text-ink sm:text-[30px] sm:leading-9"
            aria-live="polite"
          >
            {line}
          </motion.h2>
        </AnimatePresence>
      </div>
      {extra && (
        <button type="button" onClick={extra} className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-line2 bg-white px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-soft">
          <FileQuestion className="size-4" aria-hidden="true" /> Is this extra?
        </button>
      )}
    </div>
  );
}

const Sheet = ({ children }: { children: ReactNode }) => <section className="rounded-2xl border border-line bg-white px-0 py-1 shadow-card sm:px-2 sm:py-2">{children}</section>;

const STORY: [string, string][] = [
  ["Reply", "See what’s clear, what’s vague and what’s missing, with a reply that asks for the rest."],
  ["Their answer", "Paste what the client writes back. Their own words settle the open points."],
  ["Scope", "Lock what you both agreed, so extra work is easy to spot."],
  ["Quote", "Send one page with the scope and your price, ready for the client to accept."],
];

function Empty() {
  return (
    <div className="max-w-[680px] py-4 lg:py-[8vh]">
      <h2 className="m-0 text-balance font-display text-[26px] font-semibold leading-8 tracking-[-0.02em] text-ink sm:text-[34px] sm:leading-[42px]">From a messy message to an accepted quote</h2>
      <p className="m-0 mt-2 text-[16px] leading-6 text-body">Paste a client’s message, or pick an example.</p>
      <ol className="m-0 mt-6 list-none border-b border-line2 p-0">
        {STORY.map(([title, line], i) => (
          <li key={title} className="grid grid-cols-[28px_1fr] gap-x-3 border-t border-line2 py-4 sm:grid-cols-[28px_130px_1fr]">
            <span className="text-[16px] leading-6 tabular-nums text-mute">{i + 1}</span>
            <strong className="text-[16px] font-semibold leading-6 text-ink">{title}</strong>
            <span className="text-[16px] leading-6 text-body max-sm:col-start-2">{line}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------- the details panel

function Details({ pages, dir, ctx, open, back, close, toAnswer, toQuote }: {
  pages: BPage[]; dir: number; ctx: PageCtx | null; open: (p: BPage) => void; back: () => void; close: () => void; toAnswer: () => void; toQuote: (id: string) => void;
}) {
  const top = pages[pages.length - 1];
  const p = ctx || top?.name === "locked" || top?.name === "change" || top?.name === "quote" ? top : undefined;
  const backRef = useRef(back);
  useEffect(() => {
    backRef.current = back;
  });
  // Esc steps back in the panel first, not out of the whole window. A capture listener on window
  // runs before the dialog's own one on document.
  const isOpen = !!p;
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      backRef.current();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isOpen]);

  return (
    <AnimatePresence>
      {p && (
        <>
          <motion.div
            key="scrim"
            className="absolute inset-0 z-10 bg-night/25"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={close}
          />
          <motion.aside
            key="panel"
            aria-label={TITLES[p.name]}
            className="absolute inset-y-0 right-0 z-20 flex w-full max-w-[480px] flex-col bg-white shadow-float"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <PageBar
              title={TITLES[p.name]}
              onBack={back}
              right={
                <button type="button" onClick={close} aria-label="Close details" className="grid size-9 place-items-center rounded-lg text-body hover:bg-soft2 hover:text-ink">
                  <X className="size-[18px]" aria-hidden="true" />
                </button>
              }
            />
            <div className="min-h-0 flex-1 overflow-y-auto">
              <StackView id={`${pages.length}:${JSON.stringify(p)}`} dir={dir}>
                {p.name === "locked" ? <LockedPage id={p.id} openChange={() => open({ name: "change", id: p.id })} openQuote={() => toQuote(p.id)} back={back} />
                  : p.name === "change" ? <ChangePage id={p.id} />
                  : p.name === "quote" ? <QuotePage id={p.id} />
                  : !ctx ? null
                  : p.name === "link" ? <LinkPage review={ctx.review} openReply={toAnswer} />
                  : p.name === "line" ? <LinePage c={ctx} id={p.id} />
                  : p.name === "questions" ? <QuestionsPage c={ctx} />
                  : p.name === "preview" ? <PreviewPage c={ctx} />
                  : p.name === "reply" ? <ReplyPage c={ctx} />
                  : null}
              </StackView>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

// ---------------------------------------------------------------- the board

export function Board({ audio, openScope }: { audio: boolean; openScope: OpenScope | null }) {
  const c = useCheck();
  const [stack, setStack] = useState<{ pages: BPage[]; dir: number }>({ pages: [], dir: 1 });
  const [active, setActive] = useState<string | null>(null);
  const review = c.review;
  const [pinned, setPinned] = useState<string | null>(null);
  // Which round of the conversation was sent, per message. A new client reply starts a new round.
  const [sent, setSent] = useState("");
  const checkId = c.current().id;
  const scopes = scopesStore.use();
  const locked = scopeFor(scopes, review, scopeChecksStore.use(), checkId);
  const old = locked || !review ? undefined : scopes.find((l) => l.request === review.request); // from an earlier check of the same message
  const saved = dealsStore.use()[locked?.id ?? ""];
  const custom = notIncludedStore.use()[review?.projectType ?? "other"];
  const [stage, setStage] = useState<Step>("send");
  const canvas = useRef<HTMLDivElement>(null);
  const round = review ? `${checkId}:${review.replies.length}:${review.request}` : "";
  const nums = useMemo(() => (review ? markNumbers(review) : new Map<string, number>()), [review]);

  // Another example, message or recent check: back to its reply, with the panel closed.
  const job = `${c.sample}:${checkId ?? ""}`;
  const [seen, setSeen] = useState(job);
  if (seen !== job) {
    setSeen(job);
    setStage("send");
    setPinned(null);
    setStack({ pages: [], dir: -1 });
  }

  // A scope picked in the header opens on its own, whatever the panel was showing.
  const [scopeSeen, setScopeSeen] = useState(openScope);
  if (scopeSeen !== openScope) {
    setScopeSeen(openScope);
    if (openScope) setStack({ pages: [{ name: "locked", id: openScope.id }], dir: 1 });
  }

  const open = (p: BPage) => setStack((s) => ({ pages: [...s.pages, p], dir: 1 }));
  const back = () => setStack((s) => ({ pages: s.pages.slice(0, -1), dir: -1 }));
  const close = () => setStack({ pages: [], dir: -1 });

  const ctx: PageCtx | null = review
    ? {
        review, ai: c.ai, nums, active: active ?? pinned, setActive, push: open, back,
        answer: c.answer, unanswer: c.unanswer, tick: c.tick,
        correct: c.correct, uncorrect: c.uncorrect, changed: c.changed, sendReply: c.sendReply, replying: c.replying, lastReply: c.lastReply, sample: c.sample,
      }
    : null;

  const step: Step = review ? nextStep(review, sent === round, !!locked) : "send";
  const go = (to: Step) => {
    setStage(to);
    setPinned(null);
    close();
    requestAnimationFrame(() => canvas.current?.scrollIntoView({ block: "start" }));
  };
  const own = review && custom ? { ...review, notIncluded: custom } : review;
  const asking = review ? askedQuestions(review).length : 0;
  const tabs: StageTab[] = review
    ? [
        { step: "send", label: "Reply", note: sent === round ? "Sent" : !review.replies.length ? "To send" : asking ? "Follow-up" : "Answered", done: sent === round || review.replies.length > 0 },
        { step: "answer", label: "Their answer", note: review.log.length ? `${review.log.length} settled` : review.replies.length ? "Received" : "Nothing yet", done: review.replies.length > 0 },
        { step: "lock", label: "Scope", note: locked ? "Locked" : "Not locked", done: !!locked },
        { step: "quote", label: "Quote", note: saved?.accepted ? "Accepted" : saved ? formatINR(dealTotals(saved.deal).total) : "Not made", done: !!saved?.accepted },
      ]
    : [];

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0 overflow-y-auto lg:grid lg:grid-cols-[minmax(360px,32%)_minmax(0,1fr)] lg:overflow-hidden">
        <aside aria-label="The client’s message" className="on-dark flex flex-col gap-4 bg-night px-4 pb-4 pt-3 lg:min-h-0 lg:overflow-y-auto lg:px-6 lg:pt-5 [scrollbar-color:#344054_transparent]">
          <MessagePaper audio={audio} review={c.tooLong ? null : review} nums={nums} active={active ?? pinned} setActive={setActive} open={open} />
          {review && !c.tooLong && <Found review={review} ai={c.ai} open={open} />}
        </aside>

        <div className="bg-page max-lg:min-h-full lg:min-h-0 lg:overflow-y-auto">
          <div ref={canvas} className="mx-auto flex max-w-[860px] flex-col gap-4 px-3 pb-6 pt-5 sm:px-8 sm:pt-6">
            {c.tooLong ? (
              <p className="m-0 text-[16px] leading-6 text-body">
                <strong className="font-semibold text-ink">That message is a bit long.</strong> Keep it under {c.maxChars.toLocaleString("en-IN")} characters: paste the part that describes the work.
              </p>
            ) : !ctx || !own ? (
              <Empty />
            ) : (
              <>
                <Headline review={ctx.review} quote={saved} extra={locked ? () => open({ name: "change", id: locked.id }) : undefined} />
                {old && (
                  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border border-line2 bg-white py-2 pl-4 pr-2 text-[15px] leading-[22px] text-ink">
                    <span className="inline-flex items-center gap-2"><LockKeyhole className="size-4 flex-none text-ok" aria-hidden="true" /> You already locked a scope for this message.</span>
                    <button type="button" onClick={() => open({ name: "locked", id: old.id })} className="h-10 rounded-lg px-3 text-[14px] font-semibold text-ink hover:bg-soft2">Open it</button>
                  </div>
                )}
                <StageTabs tabs={tabs} stage={stage} go={go} />
                <motion.div key={`${job}:${stage}`} className="min-w-0 empty:hidden" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                  {stage === "send" ? (
                    <ReplyPane
                      c={ctx}
                      pinned={pinned}
                      pin={setPinned}
                      a={{
                        step,
                        quoted: !!saved,
                        sent: () => setSent(round),
                        openLink: () => open({ name: "link" }),
                        openReply: () => go("answer"),
                        openScope: () => go("lock"),
                        openQuote: () => go("quote"),
                        openMessage: () => open({ name: "preview" }),
                        openQuestions: () => open({ name: "questions" }),
                      }}
                    />
                  ) : stage === "lock" ? (
                    <Sheet>
                      {locked && !scopeChanged(locked, own)
                        ? <LockedPage id={locked.id} openQuote={() => go("quote")} back={close} />
                        : <ScopePage review={ctx.review} locked={locked} checkId={checkId} openLocked={() => go("lock")} />}
                    </Sheet>
                  ) : stage === "quote" && !locked ? (
                    <Sheet>
                      <div className="flex flex-col items-start gap-4 px-[18px] py-5">
                        <p className="m-0 text-[16px] leading-6 text-body">The quote is built from the scope you both agreed, so lock the scope first.</p>
                        <button type="button" onClick={() => go("lock")} className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white hover:bg-[#1d2939]">Go to the scope</button>
                      </div>
                    </Sheet>
                  ) : null}
                </motion.div>
                {/* These two stay mounted, so a half-typed answer or quote survives a look at another stage. */}
                <div key={job} hidden={stage !== "answer"}>
                  <Sheet>
                    <ReplyPage c={ctx} extra={locked ? () => open({ name: "change", id: locked.id }) : undefined} next={step === "send" || step === "answer" ? { label: "See what’s left to ask", go: () => go("send") } : step === "lock" ? { label: "Go to the scope", go: () => go("lock") } : { label: "Go to the quote", go: () => go("quote") }} />
                  </Sheet>
                </div>
                {locked && <div key={`${locked.id}:${locked.lockedAt}`} hidden={stage !== "quote"}><Sheet><QuotePage id={locked.id} /></Sheet></div>}
              </>
            )}
            <p className="m-0 text-[13px] leading-5 text-body">Messages you paste aren’t stored on our servers unless you turn on saving in your account. A proposal is saved only if you share one. Briefs are drafts to agree with your client, not legal advice.</p>
          </div>
        </div>
      </div>
      <Details pages={stack.pages} dir={stack.dir} ctx={ctx} open={open} back={back} close={close} toAnswer={() => go("answer")} toQuote={(id) => (id === locked?.id ? go("quote") : open({ name: "quote", id }))} />
    </div>
  );
}
