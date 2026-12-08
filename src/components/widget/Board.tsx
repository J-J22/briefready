"use client";

// /check in one look: the client's words on the left, the reply to send on the right, and the step
// this job is at on top. Every fact in the reply lights up the words it came from; questions are
// answered or skipped right in the reply. Details slide in from the right when asked for.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ChevronRight, CircleCheckBig, FileQuestion, LockKeyhole, Mic, Pencil, X } from "lucide-react";
import type { Review } from "@/lib/types";
import { useCheck } from "../check/CheckProvider";
import { AudioInput } from "../check/AudioInput";
import { SharedBox } from "../check/Transitions";
import { Segmented, STATUS, type StatusKind } from "../parts";
import { ChangePage } from "../scope/ChangePage";
import { LinkPage } from "../scope/LinkPage";
import { AcceptedBadge, QuotePage } from "../scope/QuotePage";
import { LockedPage, ScopePage } from "../scope/ScopePages";
import { roundsText, scopeDate, scopeFor } from "../scopeView";
import { dealsStore, scopesStore } from "../storage";
import { SAMPLE_LABELS, SAMPLE_ORDER, SAMPLE_SHORT, hasAnswers, lockedVerdict, markNumbers, nextStep, tally, verdict, whyParts, type Step } from "../view";
import { Message } from "./Message";
import { AiPill, Checked, LinePage, PreviewPage, QuestionsPage, QuickBanner, ReplyLog, ReplyPage, TypeMenu, type PageCtx, type WPage } from "./pages";
import { ReplyPane, Steps } from "./ReplyPane";
import { PageBar, StackView } from "./Stack";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The board's own pages. A locked scope opens without a message on screen: new asks come days later. */
type BPage = WPage | { name: "scope" } | { name: "link" } | { name: "locked"; id: string } | { name: "change"; id: string } | { name: "quote"; id: string };

/** "Open this locked scope" from the header; n goes up with every click. */
export type OpenScope = { id: string; n: number };

const TITLES: Record<BPage["name"], string> = {
  scope: "Scope card",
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

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-line bg-white shadow-xs ${className}`}>{children}</section>;
}

// ---------------------------------------------------------------- the message

function MessageCard({ audio, review, nums, active, setActive, open }: {
  audio: boolean; review: Review | null; nums: Map<string, number>; active: string | null; setActive: (id: string | null) => void; open: (p: WPage) => void;
}) {
  const c = useCheck();
  const [editing, setEditing] = useState(!review);
  const [listening, setListening] = useState(false);
  const call = c.origin === "call";
  const value = c.sample === null && c.text.trim() ? "yours" : String(c.sample ?? "");
  const examples = [
    ...SAMPLE_ORDER.map((i) => ({ value: String(i), label: SAMPLE_LABELS[i], short: SAMPLE_SHORT[i] })),
    ...(value === "yours" ? [{ value: "yours", label: "Yours" }] : []),
  ];
  return (
    <SharedBox>
      <Card className="px-4 py-3.5 sm:px-5">
        <div className="mb-2 flex flex-wrap items-center gap-2.5">
          <h3 className="m-0 text-[16px] font-semibold text-ink">{call ? "Call transcript" : "Client’s message"}</h3>
          <AiPill ai={c.ai} />
          <span className="flex-1" />
          {audio && !listening && (
            <button
              type="button"
              onClick={() => setListening(true)}
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-line2 px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
            >
              <Mic className="size-4" aria-hidden="true" /> Voice note or call
            </button>
          )}
          {review && <TypeMenu review={review} onType={c.setType} />}
        </div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Segmented
            label="Example messages"
            size="sm"
            value={value}
            options={examples}
            onChange={(v) => {
              if (v === "yours") return;
              c.pickSample(Number(v));
              setEditing(false);
            }}
          />
          {review && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label="Edit message"
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-line2 px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
            >
              <Pencil className="size-4" aria-hidden="true" /> Edit
            </button>
          )}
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
              onPaste={() => !c.text.trim() && setEditing(false)} // pasted into an empty box: straight to the highlights
              rows={6}
              placeholder="Paste or type the client’s message… it checks as you type."
              className="block w-full resize-y rounded-xl bg-white px-3.5 py-3 font-serif text-[19px] leading-[30px] text-ink outline-none placeholder:text-mute"
            />
            <div className="flex items-center justify-between gap-3 px-3.5 pb-2 text-[13.5px] text-body">
              <span>Phones and emails are hidden on your device first.</span>
              <span className="flex items-center gap-3">
                <span className={`font-mono ${c.tooLong ? "text-un" : "text-mute"}`}>{c.text.length.toLocaleString("en-IN")} / {c.maxChars.toLocaleString("en-IN")}</span>
                {review && (
                  <button type="button" onClick={() => setEditing(false)} className="h-8 rounded-lg bg-ink px-3 text-[13.5px] font-semibold text-white">
                    Show highlights
                  </button>
                )}
              </span>
            </div>
          </div>
        ) : (
          <Message
            review={review}
            nums={nums}
            active={active}
            onActive={setActive}
            onPick={(id) => open({ name: "line", id })}
            className={call ? "max-h-[220px] overflow-y-auto text-[17px] leading-[29px]" : "text-[19px] leading-[33px] sm:text-[22px] sm:leading-[38px]"}
          />
        )}
        {c.maskNote && <p className="m-0 mt-2 text-[13.5px] text-body">{c.maskNote} on your device before the check.</p>}
        {review && <Legend review={review} open={open} />}
      </Card>
    </SharedBox>
  );
}

// ---------------------------------------------------------------- the verdict

/** What the colours mean, and why the vague words don't count yet. */
function Legend({ review, open }: { review: Review; open: (p: WPage) => void }) {
  const t = tally(review);
  const vague = review.items.filter((i) => i.label === "unclear");
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="m-0 flex flex-wrap gap-x-5 gap-y-1 text-[14px] leading-6 text-body">
        {([["confirmed", t.said, hasAnswers(review) ? "settled" : "said clearly"], ["unclear", t.unclear, "vague"], ["missing", t.missing, "not mentioned"]] as [StatusKind, number, string][]).map(([kind, n, word]) => {
          const st = STATUS[kind];
          return (
            <span key={kind} className="inline-flex items-center gap-1.5">
              <span className={`inline-grid size-[22px] place-items-center rounded-md border ${st.chip}`}><st.Icon className="size-3.5" /></span>
              <strong className="font-semibold tabular-nums text-ink">{n}</strong> {word}
            </span>
          );
        })}
      </p>
      {vague.length > 0 && (
        <ul className="m-0 mt-2 flex list-none flex-col p-0">
          {vague.map((i) => {
            const w = whyParts(i.why);
            return (
              <li key={i.id}>
                <button type="button" onClick={() => open({ name: "line", id: i.id })} className="group -mx-2 flex w-[calc(100%+16px)] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[14.5px] leading-[22px] text-body hover:bg-soft">
                  <span className="min-w-0 flex-1">
                    <span className="hx hx-u font-serif text-[16px] italic text-ink">“{w?.word || i.quote?.text || i.claim}”</span> {w?.reason ?? "needs a clearer answer"}
                  </span>
                  <ChevronRight className="size-4 flex-none text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Verdict({ review, steps }: { review: Review; steps: ReactNode }) {
  const locked = !!scopeFor(scopesStore.use(), review);
  const line = locked ? lockedVerdict(review) : verdict(review);
  const ready = review.risk.level === "ready";
  const badge = review.risk.level === "high" ? "High risk" : review.risk.level === "medium" ? "Almost there" : "Ready";
  const Icon = ready ? CircleCheckBig : AlertTriangle;
  return (
    <Card className="flex flex-wrap items-center gap-x-8 gap-y-3 px-4 py-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        {!locked && (
          <span className={`inline-flex h-8 flex-none items-center gap-1.5 rounded-lg px-2.5 text-[14px] font-semibold ${ready ? "bg-ok text-white" : "bg-unb text-un"}`}>
            <Icon className="size-4" aria-hidden="true" /> {badge}
          </span>
        )}
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={line}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="m-0 font-display text-[20px] font-semibold leading-7 tracking-[-0.01em] text-ink"
            aria-live="polite"
          >
            {line}
          </motion.p>
        </AnimatePresence>
      </div>
      <div className="max-sm:w-full lg:ml-auto">{steps}</div>
    </Card>
  );
}

/** Once the client has said OK: what's locked, and the way to check a new ask against it. */
function LockedStrip({ review, open }: { review: Review; open: (p: BPage) => void }) {
  const locked = scopeFor(scopesStore.use(), review);
  const deals = dealsStore.use();
  if (!locked) return null;
  const saved = deals[locked.id];
  return (
    <Card className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
      <p className="m-0 flex min-w-0 items-center gap-2 text-[15px] text-body">
        <LockKeyhole className="size-4 flex-none text-ok" aria-hidden="true" />
        <span><strong className="font-semibold text-ok">Scope locked</strong> {scopeDate(locked.lockedAt)} · {roundsText(locked)}</span>
      </p>
      <AcceptedBadge saved={saved} />
      <span className="flex-1" />
      <button type="button" onClick={() => open({ name: "locked", id: locked.id })} className="h-10 rounded-lg px-3 text-[14px] font-semibold text-ink hover:bg-soft2">Open</button>
      <button type="button" onClick={() => open({ name: "change", id: locked.id })} className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line2 px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-soft">
        <FileQuestion className="size-4" aria-hidden="true" /> Is this extra?
      </button>
    </Card>
  );
}

// ---------------------------------------------------------------- the details panel

function Details({ pages, dir, ctx, open, back, close }: {
  pages: BPage[]; dir: number; ctx: PageCtx | null; open: (p: BPage) => void; back: () => void; close: () => void;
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
                {p.name === "locked" ? <LockedPage id={p.id} openChange={() => open({ name: "change", id: p.id })} openQuote={() => open({ name: "quote", id: p.id })} back={back} />
                  : p.name === "change" ? <ChangePage id={p.id} />
                  : p.name === "quote" ? <QuotePage id={p.id} />
                  : !ctx ? null
                  : p.name === "scope" ? <ScopePage review={ctx.review} openLocked={(id) => open({ name: "locked", id })} />
                  : p.name === "link" ? <LinkPage review={ctx.review} openReply={() => open({ name: "reply" })} />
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
  const locked = scopeFor(scopesStore.use(), review);
  const saved = dealsStore.use()[locked?.id ?? ""];
  const round = review ? `${review.replies.length}:${review.request}` : "";
  const nums = useMemo(() => (review ? markNumbers(review) : new Map<string, number>()), [review]);

  // A new example or message closes the details panel.
  const [seen, setSeen] = useState(c.sample);
  if (seen !== c.sample) {
    setSeen(c.sample);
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
        correct: c.correct, sendReply: c.sendReply, replying: c.replying, lastReply: c.lastReply, sample: c.sample,
      }
    : null;

  const step: Step = review ? nextStep(review, sent === round, !!locked) : "send";
  const go = (to: Step) =>
    to === "send" ? open({ name: "preview" })
    : to === "answer" ? open({ name: "reply" })
    : to === "lock" ? open(locked ? { name: "locked", id: locked.id } : { name: "scope" })
    : locked && open({ name: "quote", id: locked.id });

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 p-3 sm:p-4">
          {review && !c.tooLong && (
            <>
              <Verdict review={review} steps={<Steps step={step} locked={!!locked} accepted={!!saved?.accepted} go={go} />} />
              <LockedStrip review={review} open={open} />
            </>
          )}
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4">
              <MessageCard audio={audio} review={c.tooLong ? null : review} nums={nums} active={active ?? pinned} setActive={setActive} open={open} />
              {review && !c.tooLong && (
                <div className="flex flex-col gap-2">
                  {review.log.length > 0 && <Card className="p-4"><ReplyLog review={review} onOpen={(id) => open({ name: "line", id })} /></Card>}
                  <QuickBanner ai={c.ai} />
                  <Checked review={review} />
                </div>
              )}
            </div>
            {c.tooLong ? (
              <Card className="px-5 py-4 text-[15px] text-body">
                <strong className="font-semibold text-ink">That message is a bit long.</strong> Keep it under {c.maxChars.toLocaleString("en-IN")} characters:
                paste the part that describes the work.
              </Card>
            ) : !ctx ? (
              <Card className="grid min-h-[180px] place-items-center px-5 py-8 text-center text-[16px] text-body lg:min-h-[320px]">Your reply writes itself here. Paste a client’s message, or pick an example.</Card>
            ) : (
              <motion.div key={c.sample ?? "yours"} className="min-w-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.35, ease: EASE }}>
                <ReplyPane
                  c={ctx}
                  pinned={pinned}
                  pin={setPinned}
                  a={{
                    step,
                    quoted: !!saved,
                    sent: () => setSent(round),
                    openLink: () => open({ name: "link" }),
                    openReply: () => open({ name: "reply" }),
                    openScope: () => open({ name: "scope" }),
                    openQuote: () => locked && open({ name: "quote", id: locked.id }),
                    openMessage: () => open({ name: "preview" }),
                    openQuestions: () => open({ name: "questions" }),
                  }}
                />
              </motion.div>
            )}
          </div>
          <p className="m-0 px-1 pb-1 text-[13px] text-body">
            Nothing you paste is stored on our servers. Briefs are drafts to agree with your client, not legal advice.
          </p>
        </div>
      </div>
      <Details pages={stack.pages} dir={stack.dir} ctx={ctx} open={open} back={back} close={close} />
    </div>
  );
}
