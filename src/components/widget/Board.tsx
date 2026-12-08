"use client";

// The full window's first view, readable in one look: the client's message with its highlights,
// one plain verdict, three short columns (said clearly / unclear / not mentioned) and the reply
// ready to send. Tapping any point slides its details in from the right; nothing else is shown
// until it's asked for.

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertTriangle, ChevronRight, CircleCheckBig, FileCheck2, FileQuestion, Link2, ListChecks, LockKeyhole, MessageSquareReply, Mic, Pencil, ReceiptIndianRupee, X } from "lucide-react";
import { openDecisions } from "@/lib/engine/review";
import { buildReadback } from "@/lib/engine/readback";
import type { Item, Review } from "@/lib/types";
import { useCheck } from "../check/CheckProvider";
import { AudioInput } from "../check/AudioInput";
import { SharedBox } from "../check/Transitions";
import { CopyButton, EmailButton, Segmented, ShareButton, STATUS, kindOf, type StatusKind } from "../parts";
import { ChangePage } from "../scope/ChangePage";
import { LinkPage } from "../scope/LinkPage";
import { AcceptedBadge, QuotePage } from "../scope/QuotePage";
import { LockedPage, ScopePage } from "../scope/ScopePages";
import { roundsText, scopeDate, scopeFor } from "../scopeView";
import { dealsStore, notIncludedStore, prefsStore, scopesStore } from "../storage";
import { SAMPLE_LABELS, SAMPLE_ORDER, SAMPLE_SHORT, briefLine, chatRuns, hasAnswers, lockedVerdict, markNumbers, tally, verdict, whyParts } from "../view";
import { Message } from "./Message";
import { AiPill, Checked, LinePage, PreviewPage, QuestionsPage, QuickBanner, ReasonsSwitch, ReplyLog, ReplyPage, TypeMenu, lineName, type PageCtx, type WPage } from "./pages";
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
          <Segmented label="Example messages" size="sm" value={value} options={examples} onChange={(v) => v !== "yours" && c.pickSample(Number(v))} />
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
          {review && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex h-9 items-center gap-2 rounded-[10px] border border-line2 px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
            >
              <Pencil className="size-4" aria-hidden="true" /> Edit message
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
              rows={3}
              placeholder="Paste or type the client’s message… it checks as you type."
              className="block w-full resize-y rounded-xl bg-white px-3.5 py-3 font-serif text-[19px] leading-[30px] text-ink outline-none placeholder:text-mute"
            />
            <div className="flex items-center justify-between gap-3 px-3.5 pb-2 text-[13.5px] text-body">
              <span>Phones and emails are hidden on your device first.</span>
              <span className="flex items-center gap-3">
                <span className={`font-mono ${c.tooLong ? "text-un" : "text-mute"}`}>{c.text.length.toLocaleString("en-IN")} / {c.maxChars.toLocaleString("en-IN")}</span>
                {review && (
                  <button type="button" onClick={() => setEditing(false)} className="h-8 rounded-lg bg-ink px-3 text-[13.5px] font-semibold text-white">
                    Done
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
            className={call ? "max-h-[220px] overflow-y-auto text-[17px] leading-[29px]" : "text-[18px] leading-[30px] sm:text-[21px] sm:leading-[34px]"}
          />
        )}
        {c.maskNote && <p className="m-0 mt-2 text-[13.5px] text-body">{c.maskNote} on your device before the check.</p>}
      </Card>
    </SharedBox>
  );
}

// ---------------------------------------------------------------- the verdict

function Count({ kind, n, word }: { kind: StatusKind; n: number; word: string }) {
  const s = STATUS[kind];
  return (
    <span className="inline-flex items-center gap-2 text-[15px] text-body">
      <span className={`inline-grid size-7 place-items-center rounded-lg border ${s.chip}`}><s.Icon className="size-4" /></span>
      <strong className="font-semibold tabular-nums text-ink">{n}</strong> {word}
    </span>
  );
}

function Verdict({ review }: { review: Review }) {
  const t = tally(review);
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
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 lg:ml-auto">
        <Count kind="confirmed" n={t.said} word="said clearly" />
        <Count kind="unclear" n={t.unclear} word="unclear" />
        <Count kind="missing" n={t.missing} word="not mentioned" />
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- the three columns

function Point({ item, review, n, active, setActive, onOpen }: {
  item: Item; review: Review; n?: number; active: boolean; setActive: (id: string | null) => void; onOpen: () => void;
}) {
  const l = briefLine(review, item);
  const kind = kindOf(l);
  const w = kind === "unclear" ? whyParts(item.why) : null;
  const sub =
    kind === "confirmed" || kind === "reply" ? (
      <span className="font-serif text-[16px] italic leading-[23px] text-ink">
        <span className={`hx ${kind === "reply" ? "hx-r" : "hx-c"}`}>“{item.quote?.text ?? l.text}”</span>
        {n ? <sup className="ml-1 font-mono text-[11px] not-italic text-ok">{n}</sup> : null}
      </span>
    ) : kind === "user" ? (
      <span className="text-[14.5px] text-body">You set: <strong className="font-semibold text-you">{item.claim}</strong></span>
    ) : kind === "unclear" ? (
      <span className="text-[14.5px] leading-[21px] text-body">
        {w?.word && l.name ? <><span className="hx hx-u font-serif text-[16px] italic text-ink">“{w.word}”</span> {w.reason}</> : w?.reason ?? "Needs a clearer answer"}
      </span>
    ) : null;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        onMouseEnter={() => setActive(item.id)}
        onMouseLeave={() => setActive(null)}
        onFocus={() => setActive(item.id)}
        onBlur={() => setActive(null)}
        className={`group flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${active ? "bg-soft2" : "hover:bg-soft"}`}
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-[16px] font-semibold leading-[22px] text-ink">{lineName(l)}</span>
          {sub}
        </span>
        <ChevronRight className="size-4 flex-none text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    </li>
  );
}

function Column({ kind, title, hint, items, limit, moreWord = "more", children }: {
  kind: StatusKind; title: string; hint: string; items: Item[]; limit?: number; moreWord?: string; children: (i: Item) => ReactNode;
}) {
  const [more, setMore] = useState(false);
  const s = STATUS[kind];
  const shown = limit && !more ? items.slice(0, limit) : items;
  return (
    <Card className="flex min-w-0 flex-col p-2">
      <div className="flex items-start gap-2.5 px-3 pb-2 pt-2.5">
        <span className={`mt-px inline-grid size-8 flex-none place-items-center rounded-lg border ${s.chip}`}><s.Icon className="size-[18px]" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 flex items-center gap-2 text-[17px] font-semibold leading-6 text-ink">
            {title} <span className="font-mono text-[13px] font-medium text-mute">{items.length}</span>
          </h3>
          <p className="m-0 text-[13.5px] leading-5 text-body">{hint}</p>
        </div>
      </div>
      {items.length === 0 ? (
        <p className="m-0 px-3 pb-3 pt-1 text-[14.5px] text-body">Nothing here.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col p-0">{shown.map(children)}</ul>
      )}
      {limit && items.length > limit && (
        <button
          type="button"
          onClick={() => setMore((v) => !v)}
          className="mx-3 mb-1 mt-0.5 h-9 rounded-lg text-left text-[14px] font-semibold text-ink hover:underline"
        >
          {more ? "Show fewer" : `+ ${items.length - limit} ${moreWord}`}
        </button>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- the reply

function ReplyCard({ review, open }: { review: Review; open: (p: BPage) => void }) {
  const prefs = prefsStore.use();
  const custom = notIncludedStore.use()[review.projectType];
  const text = buildReadback({ ...review, notIncluded: custom ?? review.notIncluded }, { tone: prefs.tone, style: prefs.style, reasons: prefs.reasons, format: "chat" });
  const email = buildReadback({ ...review, notIncluded: custom ?? review.notIncluded }, { tone: prefs.tone, style: prefs.style, reasons: prefs.reasons, format: "email" });
  const lang = prefs.tone === "hinglish" ? "hinglish" : "english";
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="m-0 text-[17px] font-semibold text-ink">Your reply</h3>
        <Segmented
          label="Reply language"
          size="sm"
          value={lang}
          options={[{ value: "english", label: "English" }, { value: "hinglish", label: "Hinglish" }]}
          onChange={(v) => prefsStore.set((p) => ({ ...p, tone: v === "hinglish" ? "hinglish" : p.tone === "formal" ? "formal" : "casual" }))}
        />
      </div>
      <div className="dot-grid rounded-xl bg-msgbg p-3">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={text}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="max-h-[210px] overflow-y-auto rounded-xl border border-line bg-white px-3.5 py-3 text-[15px] leading-[23px] text-ink [scrollbar-width:thin]"
          >
            <div className="whitespace-pre-line">
              {chatRuns(text).map((r, i) => (r.bold ? <strong key={i} className="font-semibold">{r.text}</strong> : r.italic ? <em key={i} className="text-body">{r.text}</em> : <span key={i}>{r.text}</span>))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
      <ReasonsSwitch />
      <div className="flex gap-2">
        <CopyButton text={text} size="lg" className="flex-1" />
        <ShareButton text={text} icon />
        <EmailButton text={email} icon />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => open({ name: "questions" })}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-line2 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
        >
          <ListChecks className="size-4" aria-hidden="true" /> Edit questions
        </button>
        <button
          type="button"
          onClick={() => open({ name: "link" })}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-line2 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
        >
          <Link2 className="size-4" aria-hidden="true" /> Send as link
        </button>
        <button
          type="button"
          onClick={() => open({ name: "reply" })}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-line2 text-[14px] font-semibold text-ink transition-colors hover:border-repline hover:bg-[#f5f9ff]"
        >
          <MessageSquareReply className="size-4 text-rep" aria-hidden="true" /> Client replied?
        </button>
        <button
          type="button"
          onClick={() => open({ name: "scope" })}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-line2 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
        >
          <FileCheck2 className="size-4 text-ok" aria-hidden="true" /> Scope card
        </button>
      </div>
      {review.log.length > 0 && (
        <div className="border-t border-line pt-3">
          <ReplyLog review={review} onOpen={(id) => open({ name: "line", id })} />
        </div>
      )}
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
      <button
        type="button"
        onClick={() => open({ name: "quote", id: locked.id })}
        className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line2 px-3.5 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
      >
        <ReceiptIndianRupee className="size-4" aria-hidden="true" /> {saved ? "Quote" : "Make a quote"}
      </button>
      <button type="button" onClick={() => open({ name: "change", id: locked.id })} className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white transition-colors hover:bg-[#1d2939]">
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

function Columns({ review, nums, active, setActive, open }: {
  review: Review; nums: Map<string, number>; active: string | null; setActive: (id: string | null) => void; open: (p: WPage) => void;
}) {
  const said = review.items.filter((i) => i.label === "confirmed");
  const unclear = review.items.filter((i) => i.label === "unclear");
  const missing = openDecisions(review.items).filter((i) => i.label === "missing");
  // Missing points come in priority order: the ones to ask before quoting first, the rest folded.
  const first = missing.filter((i) => i.priority === "P1").length;
  const later = hasAnswers(review);
  const saidHint = review.origin === "call"
    ? later ? "On the call, or settled since" : "On the call, by either side"
    : later ? "Quoted, or settled since" : "Quoted from the message";
  const point = (i: Item) => (
    <Point key={i.id} item={i} review={review} n={nums.get(i.id)} active={active === i.id} setActive={setActive} onOpen={() => open({ name: "line", id: i.id })} />
  );
  return (
    <>
      <Column kind="confirmed" title="Said clearly" hint={saidHint} items={said}>{point}</Column>
      <Column kind="unclear" title="Unclear" hint="Vague words to pin down" items={unclear}>{point}</Column>
      <Column
        kind="missing"
        title="Not mentioned"
        hint={first ? `Ask ${first === missing.length ? "these" : `the first ${first}`} before you quote` : "Ask, or settle it yourself"}
        items={missing}
        limit={first || 5}
        moreWord={first ? "that can wait" : "more"}
      >
        {point}
      </Column>
    </>
  );
}

export function Board({ audio, openScope }: { audio: boolean; openScope: OpenScope | null }) {
  const c = useCheck();
  const [stack, setStack] = useState<{ pages: BPage[]; dir: number }>({ pages: [], dir: 1 });
  const [active, setActive] = useState<string | null>(null);
  const review = c.review;
  const nums = useMemo(() => (review ? markNumbers(review) : new Map<string, number>()), [review]);

  // A new example or message closes the details panel.
  const [seen, setSeen] = useState(c.sample);
  if (seen !== c.sample) {
    setSeen(c.sample);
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
        review, ai: c.ai, nums, active, setActive, push: open, back,
        answer: c.answer, unanswer: c.unanswer, tick: c.tick,
        correct: c.correct, sendReply: c.sendReply, replying: c.replying, lastReply: c.lastReply, sample: c.sample,
      }
    : null;

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0 overflow-y-auto">
        <div className="mx-auto flex max-w-[1320px] flex-col gap-3 p-3 sm:p-4">
          <MessageCard audio={audio} review={review} nums={nums} active={active} setActive={setActive} open={open} />
          {c.tooLong ? (
            <Card className="px-5 py-4 text-[15px] text-body">
              <strong className="font-semibold text-ink">That message is a bit long.</strong> Keep it under {c.maxChars.toLocaleString("en-IN")} characters:
              paste the part that describes the work.
            </Card>
          ) : !review ? (
            <Card className="px-5 py-8 text-center text-[16px] text-body">Paste a client’s message above, or pick an example.</Card>
          ) : (
            <motion.div key={c.sample ?? "yours"} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE }} className="flex flex-col gap-3">
              <Verdict review={review} />
              <LockedStrip review={review} open={open} />
              <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-[repeat(3,minmax(0,1fr))_minmax(320px,1.2fr)]">
                <Columns review={review} nums={nums} active={active} setActive={setActive} open={open} />
                <div className="md:col-span-3 xl:col-span-1"><ReplyCard review={review} open={open} /></div>
              </div>
              <div className="flex flex-col gap-2">
                <QuickBanner ai={c.ai} />
                <Checked review={review} />
              </div>
              <p className="m-0 px-1 pb-1 text-[13px] text-body">
                Nothing you paste is stored on our servers. Briefs are drafts to agree with your client, not legal advice.
              </p>
            </motion.div>
          )}
        </div>
      </div>
      <Details pages={stack.pages} dir={stack.dir} ctx={ctx} open={open} back={back} close={close} />
    </div>
  );
}
