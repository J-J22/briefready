"use client";

// The pages that slide in inside the live widget (and the full window).

import { useMemo, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle, ArrowRight, BadgeCheck, Check, ChevronDown, ChevronRight, CircleCheckBig,
  Loader2, MessageSquareReply, MoreHorizontal, Pencil, SearchX, ShieldCheck, Sparkles, Undo2, Zap,
} from "lucide-react";
import type { ProjectType, QuestionStyle, Review, SlotId, Tone } from "@/lib/types";
import { buildReadback, type ReadbackFormat } from "@/lib/engine/readback";
import { openDecisions } from "@/lib/engine/review";
import { PROJECT_TYPES, slotFor } from "@/lib/engine/projectTypes";
import { PLAIN_PRIORITY } from "@/lib/engine/slots";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AiState, ReplyResult } from "../check/CheckProvider";
import { CopyButton, CopyIcon, EmailButton, Num, Provenance, Segmented, ShareButton, StatusChip, kindOf, useCopy, writeClipboard } from "../parts";
import { notIncludedStore, prefsStore } from "../storage";
import { agreedIn, changesIn, pendingIn, unreadIn, type Accepted, type Change } from "../replyRead";
import { briefGroups, briefLine, chatRuns, claimText, riskView, slotCells, tally, whyParts, type BriefLine } from "../view";
import { around } from "./Message";

export type WPage =
  | { name: "overview" }
  | { name: "line"; id: string }
  | { name: "all" }
  | { name: "questions" }
  | { name: "preview" }
  | { name: "reply" };

const EASE = [0.22, 1, 0.36, 1] as const;

// ---------------------------------------------------------------- small pieces

/** The "why I'm asking" line for a question, in the reply's language. */
export function reasonText(reason: { en: string; hi: string } | undefined, tone: Tone): string {
  return reason ? reason[tone === "hinglish" ? "hi" : "en"] : "";
}

/** "Add reasons to message": puts each question's reason into the copied message. Off by default. */
export function ReasonsSwitch() {
  const prefs = prefsStore.use();
  const on = !!prefs.reasons;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => prefsStore.set((p) => ({ ...p, reasons: !on }))}
      className="group inline-flex items-center gap-2.5 self-start rounded-lg py-1 text-left text-[14px] font-medium text-body hover:text-ink"
    >
      <span className={`relative inline-flex h-[22px] w-[38px] flex-none items-center rounded-full p-0.5 transition-colors duration-200 ${on ? "bg-ok" : "bg-line2"}`} aria-hidden="true">
        <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 35 }} className={`block size-[18px] rounded-full bg-white shadow-xs ${on ? "ml-auto" : ""}`} />
      </span>
      Add reasons to message
    </button>
  );
}

/** A plain section heading inside the widget (sentence case, readable size). */
function Caption({ children }: { children: ReactNode }) {
  return <span className="text-[14px] font-semibold leading-5 text-body">{children}</span>;
}

export function AiPill({ ai }: { ai: AiState }) {
  const map: Record<Exclude<AiState, "empty">, { text: string; cls: string; icon: ReactNode }> = {
    reading: { text: "Claude is reading…", cls: "bg-soft2 text-body", icon: <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" /> },
    live: { text: "Checked with Claude", cls: "bg-okb text-ok", icon: <BadgeCheck className="size-3.5" /> },
    saved: { text: "Saved example", cls: "bg-soft2 text-body", icon: <Sparkles className="size-3.5" /> },
    off: { text: "Quick check", cls: "bg-soft2 text-body", icon: <Zap className="size-3.5" /> },
    failed: { text: "Quick check", cls: "bg-soft2 text-body", icon: <Zap className="size-3.5" /> },
  };
  if (ai === "empty") return null;
  const s = map[ai];
  return (
    <span className="relative inline-grid">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={s.text}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
          className={`inline-flex h-7 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 text-[13px] font-medium ${s.cls}`}
          aria-live="polite"
        >
          {s.icon}
          {s.text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function TypeMenu({ review, onType }: { review: Review; onType: (t: ProjectType) => void }) {
  const label = PROJECT_TYPES[review.projectType].label;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Project type: ${label}. Change`}
          className="inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-[10px] border border-line2 bg-white pl-3 pr-2.5 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
        >
          <span className="text-[13px] font-medium text-mute">Type</span>
          {label}
          <ChevronDown className="size-4 text-mute" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>What kind of project?</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={review.projectType} onValueChange={(v) => onType(v as ProjectType)}>
          {(Object.keys(PROJECT_TYPES) as ProjectType[]).map((t) => (
            <DropdownMenuRadioItem key={t} value={t}>{PROJECT_TYPES[t].label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** A number that rolls when it changes. */
function Roll({ value }: { value: number }) {
  return (
    <span className="relative inline-grid overflow-hidden tabular-nums align-bottom">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{ duration: 0.3, ease: EASE }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

const CELL: Record<ReturnType<typeof slotCells>[number]["kind"], string> = {
  client: "bg-okbar", reply: "bg-repbar", user: "bg-youbar", unclear: "bg-unbar", missing: "bg-soft2",
};

/** "High risk · 4 to ask before quoting", one block per decision, and what the colours mean. */
export function RiskBlock({ review, onOpen }: { review: Review; onOpen?: () => void }) {
  const v = riskView(review);
  const cells = slotCells(review);
  const { said, unclear, missing } = tally(review);
  const badge =
    v.level === "ready" ? { cls: "bg-ok text-white", Icon: CircleCheckBig }
    : v.level === "medium" ? { cls: "bg-unb text-un", Icon: AlertTriangle }
    : { cls: "bg-unb text-un", Icon: AlertTriangle };
  const Body = onOpen ? motion.button : motion.div;
  return (
    <Body
      {...(onOpen ? { type: "button" as const, onClick: onOpen, "aria-label": `${v.text}. ${said} said clearly, ${unclear} unclear, ${missing} not mentioned. See all points` } : {})}
      className={`group flex w-full flex-col gap-2.5 border-y border-line bg-soft px-[18px] py-3 text-left ${onOpen ? "transition-colors hover:bg-[#f3f5f8]" : ""}`}
    >
      <div className="flex w-full flex-wrap items-center gap-2">
        <span className="relative inline-grid">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={v.badge}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              transition={{ type: "spring", stiffness: 420, damping: 26 }}
              className={`inline-flex h-[26px] flex-none items-center gap-1.5 whitespace-nowrap rounded-[7px] pl-2 pr-2.5 text-[13px] font-semibold ${badge.cls}`}
            >
              <badge.Icon className="size-[15px]" aria-hidden="true" />
              {v.badge}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="text-[16px] font-semibold text-ink" aria-live="polite">{v.detail}</span>
        {onOpen && (
          <span className="ml-auto inline-flex items-center gap-1 text-[14px] font-medium text-body group-hover:text-ink">
            <span className="max-[420px]:sr-only">See all</span>
            <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        )}
      </div>
      <div className="grid w-full gap-[3px]" style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }} aria-hidden="true">
        {cells.map((c, i) => (
          <motion.span
            key={c.slot}
            title={c.name}
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.4, delay: 0.05 + i * 0.035, ease: EASE }}
            className={`block h-1.5 origin-left rounded-[3px] transition-colors duration-500 ${CELL[c.kind]}`}
          />
        ))}
      </div>
      {/* what the colours mean, so the bar reads on its own */}
      <span className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-body">
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-okbar" aria-hidden="true" /><Roll value={said} /> said clearly</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-unbar" aria-hidden="true" />{unclear} unclear</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm border border-line2 bg-soft2" aria-hidden="true" />{missing} not mentioned</span>
      </span>
    </Body>
  );
}

export function lineName(l: BriefLine): string {
  if (l.name) return l.name;
  return l.item.label === "confirmed" ? "The project" : `“${l.item.quote?.text ?? l.item.claim}”`;
}

/** What a line says under its name. */
export function LineText({ l, n, big = false }: { l: BriefLine; n?: number; big?: boolean }) {
  const kind = kindOf(l);
  if (kind === "confirmed" || kind === "reply") {
    const q = l.item.quote?.text ?? l.text;
    return (
      <span className={`min-w-0 font-serif italic text-ink ${big ? "text-[18px] leading-[28px]" : "text-[16px] leading-[22px]"}`}>
        <span className="whitespace-nowrap">
          <span className={`hx whitespace-normal ${kind === "reply" ? "hx-r" : "hx-c"}`}>“{q}”</span>
          {n && kind === "confirmed" ? <Num n={n} kind="confirmed" /> : null}
        </span>
      </span>
    );
  }
  if (kind === "user") {
    return <span className="text-[15px] leading-[22px] text-body">You set: <strong className="font-semibold text-you">{l.item.claim}</strong></span>;
  }
  if (kind === "unclear") {
    const w = whyParts(l.item.why);
    return (
      <span className="text-[15px] leading-[22px] text-body">
        {w?.word ? <><strong className="font-semibold text-un">{w.word}</strong>: {w.reason}</> : w?.reason ?? "Needs a clearer answer"}
      </span>
    );
  }
  return <span className="text-[15px] leading-[22px] text-mute">Not mentioned</span>;
}

/** One tappable brief line. */
export function LineRow({
  l, n, onOpen, active, onActive, first = false,
}: { l: BriefLine; n?: number; onOpen: () => void; active?: boolean; onActive?: (id: string | null) => void; first?: boolean }) {
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 8 }}
      transition={{ duration: 0.3, ease: EASE }}
      className={first ? "" : "border-t border-line"}
    >
      <button
        type="button"
        onClick={onOpen}
        onMouseEnter={() => onActive?.(l.item.id)}
        onMouseLeave={() => onActive?.(null)}
        className={`group grid w-full grid-cols-[112px_minmax(0,1fr)_16px] items-center gap-3 rounded-lg px-1 py-2.5 text-left transition-colors max-[420px]:grid-cols-[minmax(0,1fr)_16px] ${
          active ? "bg-soft" : "hover:bg-soft"
        }`}
      >
        <span className="max-[420px]:hidden"><StatusChip kind={kindOf(l)} size="sm" /></span>
        <span className="flex min-w-0 flex-col gap-0.5">
          {/* phones: the chip sits on the name's line instead of a line of its own */}
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="hidden max-[420px]:inline-flex"><StatusChip kind={kindOf(l)} size="sm" /></span>
            <span className="text-[16px] font-semibold leading-[22px] text-ink">{lineName(l)}</span>
          </span>
          <LineText l={l} n={n} />
        </span>
        <ChevronRight className="size-4 text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    </motion.li>
  );
}

export function Checked({ review }: { review: Review }) {
  const n = review.dropped.length;
  return n > 0 ? (
    <div className="flex items-start gap-2 rounded-[10px] border border-line bg-soft px-3 py-[9px] text-[14px] font-medium leading-5 text-body">
      <SearchX className="mt-px size-4 flex-none" aria-hidden="true" />
      <span>
        {n} AI claim{n > 1 ? "s" : ""} dropped: {review.dropped.map((d) => `“${d.quote}”`).join(", ")} {n > 1 ? "aren’t" : "isn’t"} in the message
      </span>
    </div>
  ) : (
    <div className="flex items-center gap-2 rounded-[10px] border border-[#abefc6] bg-okb px-3 py-[9px] text-[14px] font-medium leading-5 text-ok">
      <ShieldCheck className="size-4 flex-none" aria-hidden="true" />
      <span>Every line checked against the message</span>
    </div>
  );
}

export function QuickBanner({ ai }: { ai: AiState }) {
  if (ai !== "off" && ai !== "failed") return null;
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      className="flex items-start gap-2 rounded-[10px] border border-line bg-white px-3 py-[9px] text-[14px] leading-5 text-body"
    >
      <Zap className="mt-px size-4 flex-none text-mute" aria-hidden="true" />
      <span>
        <strong className="font-semibold text-ink">Quick check mode.</strong>{" "}
        {ai === "failed" ? "Claude didn’t answer in time, so" : "The AI is off right now, so"} built-in rules did this check. Every line still quotes the message.
      </span>
    </motion.div>
  );
}

function linesFor(review: Review): BriefLine[] {
  const said = review.items.filter((i) => i.label === "confirmed" && i.slot);
  const vague = review.items.filter((i) => i.label === "unclear");
  const missing = openDecisions(review.items).filter((i) => i.label === "missing");
  const project = review.items.filter((i) => i.label === "confirmed" && !i.slot);
  return [...said, ...vague, ...missing, ...project].map((i) => briefLine(review, i));
}

// ---------------------------------------------------------------- pages

type Ctx = {
  review: Review;
  ai: AiState;
  nums: Map<string, number>;
  active: string | null;
  setActive: (id: string | null) => void;
  push: (p: WPage) => void;
  back: () => void;
  answer: (slot: SlotId, value: string, name: string) => void;
  unanswer: (slot: SlotId) => void;
  tick: (slot: SlotId, on: boolean) => void;
  correct: (list: Accepted[], label: string) => void;
  uncorrect: (slot: SlotId) => void;
  changed: SlotId[];
  sendReply: (t: string) => Promise<void>;
  replying: boolean;
  lastReply: ReplyResult | null;
  sample: number | null;
};

export type PageCtx = Ctx;

/** The widget's home page: progress, the key lines, the top questions, Copy. */
export function OverviewPage({ c, top }: { c: Ctx; top?: ReactNode }) {
  const { review } = c;
  const lines = useMemo(() => linesFor(review), [review]);
  const shown = lines.slice(0, 3);
  const { tone, style } = prefsStore.use();
  const qs = review.questions.filter((q) => q.included);
  return (
    <div className="flex flex-col">
      {top}
      <RiskBlock review={review} onOpen={() => c.push({ name: "all" })} />

      <div className="px-[18px] pt-1">
        <ul className="m-0 list-none p-0">
          <AnimatePresence initial={false}>
            {shown.map((l, i) => (
              <LineRow
                key={l.item.id}
                l={l}
                n={c.nums.get(l.item.id)}
                first={i === 0}
                active={c.active === l.item.id}
                onActive={c.setActive}
                onOpen={() => c.push({ name: "line", id: l.item.id })}
              />
            ))}
          </AnimatePresence>
        </ul>
        {lines.length > shown.length && (
          <button
            type="button"
            onClick={() => c.push({ name: "all" })}
            className="group mb-1 flex w-full items-center justify-between border-t border-line px-1 py-3 text-[15px] font-semibold text-ink"
          >
            See all {lines.length} points
            <span className="inline-flex items-center gap-1 text-[14px] font-medium text-body">
              {openDecisions(review.items).length} to settle
              <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </span>
          </button>
        )}
      </div>

      <div className="mx-[18px] mt-0.5 flex flex-col gap-2">
        <QuickBanner ai={c.ai} />
        <Checked review={review} />
      </div>

      <div className="px-[18px] pt-3">
        <button type="button" onClick={() => c.push({ name: "questions" })} className="group flex w-full items-center justify-between pb-0.5">
          <Caption>Questions to send</Caption>
          <span className="inline-flex items-center gap-1 text-[14px] font-medium text-body group-hover:text-ink">
            {qs.length > 0 ? `All ${qs.length}` : "Edit"}
            <ChevronRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>
        {qs.length === 0 ? (
          <p className="py-2 text-[15px] text-body">Nothing left to ask. Send the summary to confirm.</p>
        ) : (
          <ol className="m-0 list-none p-0">
            <AnimatePresence initial={false} mode="popLayout">
              {qs.slice(0, 2).map((q, i) => (
                <motion.li
                  key={`${q.slot}:${tone}:${style}`}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25, delay: i * 0.04 }}
                  className={`flex items-start gap-3 py-2.5 ${i ? "border-t border-line" : ""}`}
                >
                  <span className="mt-px grid size-[22px] flex-none place-items-center rounded-full bg-soft2 text-[12.5px] font-semibold text-body">{i + 1}</span>
                  <span className="text-[16px] leading-6 text-ink">{q.text[tone][style]}</span>
                </motion.li>
              ))}
            </AnimatePresence>
          </ol>
        )}
      </div>

      <button
        type="button"
        onClick={() => c.push({ name: "reply" })}
        className="group mx-[18px] mt-2 flex items-center gap-2.5 rounded-[10px] border border-dashed border-line2 px-3 py-2.5 text-left transition-colors hover:border-repline hover:bg-[#f5f9ff]"
      >
        <MessageSquareReply className="size-[18px] flex-none text-rep" aria-hidden="true" />
        <span className="flex-1 text-[15px] leading-[22px] text-body">
          {review.log.length > 0 ? (
            <>
              <strong className="font-semibold text-ink">{review.log.length} settled by the reply.</strong> See the log, or paste another.
            </>
          ) : (
            <>
              <strong className="font-semibold text-ink">Client replied?</strong> Paste it and the gaps close themselves.
            </>
          )}
        </span>
        <ChevronRight className="size-4 text-mute transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    </div>
  );
}

/** The bottom bar on the home page: language switch and Copy. */
export function SendBar({ review, right }: { review: Review; right?: ReactNode }) {
  const prefs = prefsStore.use();
  const custom = notIncludedStore.use()[review.projectType];
  const text = buildReadback({ ...review, notIncluded: custom ?? review.notIncluded }, { tone: prefs.tone, style: prefs.style, reasons: prefs.reasons, format: "chat" });
  const lang = prefs.tone === "hinglish" ? "hinglish" : "english";
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2.5 border-t border-line px-[18px] pb-4 pt-3">
      <Segmented
        label="Reply language"
        value={lang}
        options={[{ value: "english", label: "English" }, { value: "hinglish", label: "Hinglish" }]}
        onChange={(v) => prefsStore.set((p) => ({ ...p, tone: v === "hinglish" ? "hinglish" : p.tone === "formal" ? "formal" : "casual" }))}
      />
      <span className="flex-1" />
      {right}
      <CopyButton text={text} className="max-sm:w-full" />
    </div>
  );
}

/** Every point, grouped by what to do next. */
function AllGroups({ c }: { c: Ctx }) {
  const groups = briefGroups(c.review);
  return (
    <div className="flex flex-col">
      {groups.map((g, gi) => (
        <section key={g.title} className="pt-3">
          <h4 className="m-0 flex items-center justify-between pb-1">
            <Caption>{g.title}</Caption>
            <span className="font-mono text-[12px] text-mute">{g.lines.length}</span>
          </h4>
          <ul className="m-0 list-none p-0">
            <AnimatePresence initial={false}>
              {g.lines.map((l, li) => (
                <LineRow
                  key={l.item.id}
                  l={l}
                  n={c.nums.get(l.item.id)}
                  first={gi === 0 && li === 0}
                  active={c.active === l.item.id}
                  onActive={c.setActive}
                  onOpen={() => c.push({ name: "line", id: l.item.id })}
                />
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}

export function AllPage({ c }: { c: Ctx }) {
  return (
    <div className="px-[18px] pb-4">
      <AllGroups c={c} />
    </div>
  );
}

/** One point in detail: its proof, why it is open, and a one-tap answer. */
export function LinePage({ c, id }: { c: Ctx; id: string }) {
  const { review } = c;
  const item = review.items.find((i) => i.id === id);
  const prefs = prefsStore.use();
  const [other, setOther] = useState("");
  const [typing, setTyping] = useState(false);
  if (!item) {
    return <p className="px-[18px] py-6 text-[15px] text-body">This point changed with the message. Go back to see the latest brief.</p>;
  }
  const l = briefLine(review, item);
  const kind = kindOf(l);
  const slot = item.slot ? slotFor(review.projectType, item.slot) : null;
  const open = openDecisions(review.items);
  const next = open.find((i) => i.id !== item.id && open.indexOf(i) > open.findIndex((x) => x.id === item.id)) ?? open.find((i) => i.id !== item.id);
  const source = item.quote?.source === "reply" ? review.replies[item.quote.reply ?? 0] ?? "" : review.request;
  const ctx = item.quote && item.quote.start >= 0 ? around(source, item.quote.start, item.quote.end) : null;
  const question = slot?.question[prefs.tone][prefs.style];

  const doAnswer = (v: string) => {
    if (!item.slot || !v.trim()) return;
    c.answer(item.slot, v.trim(), slot?.name ?? "Answer");
    setOther("");
    setTyping(false);
  };

  return (
    <div className="flex flex-col gap-4 px-[18px] pb-5 pt-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <StatusChip kind={kind} />
        <h4 className="m-0 text-[19px] font-semibold tracking-[-0.01em] text-ink">{lineName(l)}</h4>
        {item.priority && (
          <span className="ml-auto rounded-full bg-soft2 px-2.5 py-1 text-[12.5px] font-medium text-body">{PLAIN_PRIORITY[item.priority]}</span>
        )}
      </div>

      {/* Proof */}
      <div className="rounded-xl border border-line bg-soft p-3.5">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <Caption>{kind === "missing" ? "In the message" : kind === "user" ? "Your answer" : item.quote?.source === "reply" ? "Proof, from the reply" : "Proof"}</Caption>
          <Provenance by={item.by} text={l.provenance} />
        </div>
        {ctx ? (
          <p className="m-0 font-serif text-[18px] leading-[29px] text-body">
            {ctx.before}
            <motion.mark
              initial={{ backgroundSize: "0% 100%, 0% 2px" }}
              animate={{ backgroundSize: "100% 100%, 100% 2px" }}
              transition={{ duration: 0.6, delay: 0.25, ease: EASE }}
              className={`hx text-ink ${kind === "unclear" ? "hx-u" : kind === "reply" ? "hx-r" : "hx-c"}`}
            >
              {ctx.hit}
            </motion.mark>
            {ctx.after}
          </p>
        ) : kind === "user" ? (
          <p className="m-0 text-[16px] text-ink">
            <strong className="font-semibold text-you">{item.claim}</strong>
            <span className="text-body"> · sent as your assumption, so the client can correct it.</span>
          </p>
        ) : (
          <p className="m-0 text-[15px] text-body">The client didn’t mention this. Nothing was guessed.</p>
        )}
        {kind === "unclear" && item.why && (
          <p className="m-0 mt-2 text-[14px] text-body">
            <LineText l={l} /> {slot ? <>· decide <strong className="font-medium text-ink">{slot.desc}</strong></> : null}
          </p>
        )}
        {kind === "missing" && slot && <p className="m-0 mt-1.5 text-[14px] text-body">Still to decide: <strong className="font-medium text-ink">{slot.desc}</strong>.</p>}
      </div>

      {/* Answer it */}
      {l.open && item.slot && slot && (
        <div className="flex flex-col gap-2.5">
          <Caption>Settle it yourself</Caption>
          <div className="flex flex-wrap gap-2">
            {slot.options.map((o, i) => (
              <motion.button
                key={o}
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.05 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => doAnswer(o)}
                className="inline-flex min-h-10 items-center rounded-full border border-line2 bg-white px-4 text-[14px] font-medium text-ink shadow-xs transition-colors hover:border-ink hover:bg-soft"
              >
                {o}
              </motion.button>
            ))}
            {!typing && (
              <motion.button
                type="button"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + slot.options.length * 0.05 }}
                onClick={() => setTyping(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-dashed border-line2 px-4 text-[14px] font-medium text-body hover:border-ink hover:text-ink"
              >
                <Pencil className="size-3.5" aria-hidden="true" /> Other
              </motion.button>
            )}
          </div>
          <AnimatePresence>
            {typing && (
              <motion.form
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                onSubmit={(e) => { e.preventDefault(); doAnswer(other); }}
                className="flex gap-2 overflow-hidden"
              >
                <label className="sr-only" htmlFor={`other-${id}`}>Your answer for {slot.name}</label>
                <input
                  id={`other-${id}`}
                  autoFocus
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                  placeholder={`e.g. ${slot.options[0] ?? "your answer"}`}
                  className="h-10 min-w-0 flex-1 rounded-[10px] border border-line2 bg-white px-3 text-[15px] outline-none focus:border-ink"
                />
                <button type="submit" disabled={!other.trim()} className="h-10 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white disabled:opacity-40">
                  Add
                </button>
              </motion.form>
            )}
          </AnimatePresence>
          {question && <AskInstead text={question} reason={reasonText(slot.reason, prefs.tone)} />}
        </div>
      )}

      {kind === "user" && item.slot && (
        <button
          type="button"
          onClick={() => c.unanswer(item.slot as SlotId)}
          className="inline-flex h-10 items-center gap-2 self-start rounded-[10px] border border-line2 px-3.5 text-[14px] font-medium text-ink hover:bg-soft"
        >
          <Undo2 className="size-4" aria-hidden="true" /> Undo my answer
        </button>
      )}

      {next && (
        <button
          type="button"
          onClick={() => c.push({ name: "line", id: next.id })}
          className="group flex items-center justify-between rounded-[10px] bg-soft2 px-3.5 py-2.5 text-left text-[14px] text-body transition-colors hover:bg-[#e4e9f0]"
        >
          <span>
            Next open point: <strong className="font-semibold text-ink">{slotFor(review.projectType, next.slot as SlotId).name}</strong>
          </span>
          <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function AskInstead({ text, reason }: { text: string; reason?: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className="flex items-start gap-3 rounded-xl border border-line px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <Caption>Or ask the client</Caption>
        <p className="m-0 mt-1 text-[15px] leading-[22px] text-ink">{text}</p>
        {reason && <p className="m-0 mt-1 text-[13.5px] leading-5 text-body">Why: {reason}</p>}
      </div>
      <button
        type="button"
        onClick={() => copy(text)}
        aria-label={copied ? "Copied" : "Copy this question"}
        className={`grid size-9 flex-none place-items-center rounded-lg border transition-colors ${copied ? "border-ok bg-okb text-ok" : "border-line2 text-body hover:bg-soft"}`}
      >
        <CopyIcon copied={copied} />
      </button>
    </div>
  );
}

export const TONES: { value: Tone; label: string }[] = [
  { value: "formal", label: "Formal" },
  { value: "casual", label: "Casual" },
  { value: "hinglish", label: "Hinglish" },
];
const STYLES: { value: QuestionStyle; label: string }[] = [
  { value: "withDefault", label: "Suggest an answer" },
  { value: "open", label: "Open question" },
];

export function QuestionsPage({ c }: { c: Ctx }) {
  const prefs = prefsStore.use();
  const open = new Set(openDecisions(c.review.items).map((i) => i.slot));
  const qs = c.review.questions.filter((q) => open.has(q.slot));
  return (
    <div className="flex flex-col gap-3 px-[18px] pb-4 pt-4">
      <div className="flex flex-col gap-2">
        <Segmented label="Language" full value={prefs.tone} options={TONES} onChange={(tone) => prefsStore.set((p) => ({ ...p, tone }))} />
        <Segmented label="Question style" full size="sm" value={prefs.style} options={STYLES} onChange={(style) => prefsStore.set((p) => ({ ...p, style }))} />
        <ReasonsSwitch />
      </div>
      {qs.length === 0 ? (
        <p className="py-3 text-[15px] text-body">Every key decision is settled. Nothing left to ask.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {qs.map((q, i) => (
            <QuestionRow
              key={q.slot}
              first={i === 0}
              text={q.text[prefs.tone][prefs.style]}
              about={slotFor(c.review.projectType, q.slot).name}
              reason={reasonText(q.reason, prefs.tone)}
              included={q.included}
              onTick={(on) => c.tick(q.slot, on)}
            />
          ))}
        </ul>
      )}
      <button
        type="button"
        onClick={() => c.push({ name: "preview" })}
        className="group inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-ink text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2939]"
      >
        Preview the message
        <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function QuestionRow({ text, about, reason, included, onTick, first }: { text: string; about: string; reason: string; included: boolean; onTick: (on: boolean) => void; first: boolean }) {
  const { copied, copy } = useCopy();
  return (
    <li className={`flex items-start gap-3 py-3 ${first ? "" : "border-t border-line"}`}>
      <button
        type="button"
        role="checkbox"
        aria-checked={included}
        aria-label={`Send this question about ${about}`}
        onClick={() => onTick(!included)}
        className={`mt-0.5 grid size-[22px] flex-none place-items-center rounded-md border transition-colors ${included ? "border-ink bg-ink text-white" : "border-line2 bg-white"}`}
      >
        <AnimatePresence initial={false}>
          {included && (
            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 600, damping: 30 }}>
              <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <div className="min-w-0 flex-1">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={text}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: included ? 1 : 0.55, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="m-0 text-[16px] leading-6 text-ink"
          >
            {text}
          </motion.p>
        </AnimatePresence>
        {reason && <p className={`m-0 mt-1 text-[13.5px] leading-5 text-body ${included ? "" : "opacity-60"}`}>Why: {reason}</p>}
        <span className="font-mono text-[12px] text-mute">{about}</span>
      </div>
      <button
        type="button"
        onClick={() => copy(text)}
        aria-label={copied ? "Copied" : "Copy this question on its own"}
        className={`grid size-9 flex-none place-items-center rounded-lg transition-colors ${copied ? "bg-okb text-ok" : "text-mute hover:bg-soft2 hover:text-ink"}`}
      >
        <CopyIcon copied={copied} />
      </button>
    </li>
  );
}

export function PreviewPage({ c }: { c: Ctx }) {
  const prefs = prefsStore.use();
  const custom = notIncludedStore.use()[c.review.projectType];
  const notIncluded = custom ?? c.review.notIncluded;
  const review = { ...c.review, notIncluded };
  const text = buildReadback(review, { tone: prefs.tone, style: prefs.style, reasons: prefs.reasons, format: "chat" });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(notIncluded);
  const copyAs = async (format: ReadbackFormat) => {
    await writeClipboard(buildReadback(review, { tone: prefs.tone, style: prefs.style, reasons: prefs.reasons, format }));
  };

  return (
    <div className="flex flex-col gap-3 pb-4">
      <div className="flex flex-col gap-2 px-[18px] pt-4 text-[16px] leading-[25px] text-ink">
        {text.split("\n").map((line, n) => line.trim() ? (
          <p key={n} className="m-0 break-words">
            {chatRuns(line.trim()).map((r, i) => (r.bold ? <strong key={i} className="font-semibold">{r.text}</strong> : r.italic ? <em key={i} className="text-body">{r.text}</em> : <span key={i}>{r.text}</span>))}
          </p>
        ) : <span key={n} className="h-1" aria-hidden="true" />)}
      </div>
      <div className="flex px-[18px]"><ReasonsSwitch /></div>

      <div className="mx-[18px] rounded-xl border border-line px-3.5 py-3">
        <div className="flex items-center justify-between gap-2">
          <Caption>Not included unless they ask</Caption>
          {!editing && (
            <button type="button" onClick={() => { setDraft(notIncluded); setEditing(true); }} className="inline-flex items-center gap-1 text-[13px] font-medium text-body hover:text-ink">
              <Pencil className="size-3.5" aria-hidden="true" /> Edit
            </button>
          )}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          {editing ? (
            <motion.form
              key="edit"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onSubmit={(e) => {
                e.preventDefault();
                notIncludedStore.set((m) => ({ ...m, [c.review.projectType]: draft.trim() || undefined }));
                setEditing(false);
              }}
              className="mt-2 flex flex-col gap-2"
            >
              <label className="sr-only" htmlFor="not-included">Not included</label>
              <textarea
                id="not-included"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                rows={2}
                className="w-full resize-none rounded-[10px] border border-line2 px-3 py-2 text-[15px] outline-none focus:border-ink"
              />
              <div className="flex gap-2">
                <button type="submit" className="h-9 rounded-lg bg-ink px-3.5 text-[13px] font-semibold text-white">Save for {PROJECT_TYPES[c.review.projectType].label.toLowerCase()} jobs</button>
                <button type="button" onClick={() => setEditing(false)} className="h-9 rounded-lg px-3 text-[13px] font-medium text-body hover:bg-soft2">Cancel</button>
              </div>
            </motion.form>
          ) : (
            <motion.p key="show" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="m-0 mt-1 text-[15px] leading-[22px] text-ink">
              {notIncluded}
            </motion.p>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-wrap items-center gap-2 px-[18px]">
        <CopyButton text={text} className="w-full" size="lg" />
        <ShareButton text={text} className="flex-1" />
        <EmailButton text={buildReadback(review, { tone: prefs.tone, style: prefs.style, reasons: prefs.reasons, format: "email" })} className="flex-1" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="More ways to copy" className="grid size-[52px] place-items-center rounded-[10px] border border-line2 text-ink hover:bg-soft">
              <MoreHorizontal className="size-5" aria-hidden="true" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => copyAs("email")}>Copy as email</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => copyAs("markdown")}>Copy as Markdown</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => copyAs("plain")}>Copy as plain text</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

/** The query log: every point a client's reply settled, with the reply's own words. Newest reply last. */
export function ReplyLog({ review, onOpen, changed = [], undo, title = "Settled by the client’s replies" }: {
  review: Review; onOpen?: (id: string) => void; changed?: SlotId[]; undo?: (slot: SlotId) => void; title?: string;
}) {
  if (review.log.length === 0) return null;
  const rows = review.log.map((e, k) => {
    // Several points can quote the same "yes", so the name has to match too.
    const name = e.question.replace(/ \(changed\)$/, "");
    const item = review.items.find((i) => i.quote?.source === "reply" && i.quote.text === e.answer && !!i.slot && slotFor(review.projectType, i.slot).name === name);
    return { ...e, k, id: item?.id, slot: item?.slot, claim: item ? claimText(item.claim, name) : "", reply: (item?.quote?.reply ?? 0) + 1 };
  });
  return (
    <section className="flex flex-col gap-1.5" aria-label={title}>
      <div className="flex items-center justify-between">
        <Caption>{title}</Caption>
        <span className="font-mono text-[12.5px] text-mute">{rows.length}</span>
      </div>
      <ol className="m-0 flex list-none flex-col p-0">
        <AnimatePresence initial={false}>
          {rows.map((r, i) => {
            const body = (
              <>
                <span className="mt-0.5 grid size-6 flex-none place-items-center rounded-full bg-repb text-rep" aria-hidden="true">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[15px] font-semibold leading-[22px] text-ink">{r.question}</span>
                    <span className="text-[12.5px] text-mute">reply {r.reply}</span>
                  </span>
                  {r.slot && changed.includes(r.slot) && r.claim.toLowerCase() !== r.answer?.toLowerCase() && <span className="text-[15px] leading-[22px] text-ink">{r.claim}</span>}
                  {r.answer && (
                    <span className="font-serif text-[16px] italic leading-[23px] text-ink">
                      <span className="hx hx-r">“{r.answer}”</span>
                    </span>
                  )}
                </span>
                {onOpen && r.id && <ChevronRight className="mt-1 size-4 flex-none text-mute" aria-hidden="true" />}
              </>
            );
            return (
              <motion.li
                key={`${r.k}:${r.question}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: i * 0.05, ease: EASE }}
                className={`flex items-center gap-1 ${i ? "border-t border-line" : ""}`}
              >
                {onOpen && r.id ? (
                  <button type="button" onClick={() => onOpen(r.id!)} className="flex min-w-0 flex-1 items-start gap-2.5 rounded-lg px-1 py-2.5 text-left transition-colors hover:bg-soft">
                    {body}
                  </button>
                ) : (
                  <div className="flex min-w-0 flex-1 items-start gap-2.5 px-1 py-2.5">{body}</div>
                )}
                {undo && r.slot && changed.includes(r.slot) && (
                  <button type="button" aria-label={`Undo: ${r.question}`} onClick={() => undo(r.slot!)} className="h-10 flex-none rounded-lg px-3 text-[14px] font-medium text-body hover:bg-soft2 hover:text-ink">Undo</button>
                )}
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </section>
  );
}

/** extra: opens "Is this extra?", once the scope is locked. */
export function ReplyPage({ c, next, extra }: { c: Ctx; next?: { label: string; go: () => void }; extra?: () => void }) {
  const [text, setText] = useState("");
  const example = c.sample !== null ? SAVED_SAMPLES[c.sample]?.replyItems?.reply : undefined;
  const fromReply = c.review.items.filter((i) => i.quote?.source === "reply");
  const last = c.lastReply;
  const closed = last?.closed ?? [];
  const vague = last?.vague ?? [];
  const newest = last ? changesIn(c.review, last.text).map((x) => ({ ...x, source: last.text })) : [];
  const changes = [...newest, ...pendingIn(c.review).filter((x) => !newest.some((n) => n.slot === x.slot))];
  const agreed = last ? agreedIn(c.review, last.text, last.asked).filter((a) => !changes.some((x) => x.slot === a.slot)).map((x) => ({ ...x, source: last.text })) : [];
  const offers = [...changes, ...agreed];
  const unread = last ? unreadIn(c.review, last.text, newest) : [];
  const at = last ? c.review.replies.indexOf(last.text.trim()) : -1;
  const applied = c.review.items.some((i) => i.slot && c.changed.includes(i.slot) && i.quote?.source === "reply" && (i.quote.reply === at || (!!last?.note && last.text.includes(i.quote.text))));
  const accept = (list: (Change & { source: string })[]) =>
    c.correct(list.map((x) => ({ slot: x.slot, text: x.source, claim: x.to, quote: x.quote.text })), list.length === 1 ? `${list[0].name}: ${claimText(list[0].to, list[0].name)}` : `${list.length} points ${list.some((x) => x.from) ? "updated" : "settled"}`);

  return (
    <div className="flex flex-col gap-3 px-[18px] pb-5 pt-4">
      <p className="m-0 text-[15px] leading-[22px] text-body">
        Paste what the client wrote back. See what it settles and what it changes.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await c.sendReply(text);
          setText("");
        }}
        className="flex flex-col gap-2"
      >
        <label className="sr-only" htmlFor="client-reply">The client’s reply</label>
        <textarea
          id="client-reply"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={4000}
          placeholder="e.g. haan theek hai, photos main bhej dunga…"
          className="w-full resize-none rounded-xl border border-line2 bg-white px-3.5 py-3 font-serif text-[17px] leading-[26px] outline-none transition-colors focus:border-ink"
        />
        <div className="flex flex-wrap items-center gap-2">
          {example && !text && fromReply.length === 0 && (
            <button type="button" onClick={() => setText(example)} className="inline-flex h-9 items-center rounded-full border border-line2 px-3.5 text-[13px] font-medium text-body hover:border-ink hover:text-ink">
              Use the example reply
            </button>
          )}
          <span className="flex-1" />
          <button
            type="submit"
            disabled={!text.trim() || c.replying}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-ink px-4 text-[14px] font-semibold text-white transition-opacity disabled:opacity-40"
          >
            {c.replying ? <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <MessageSquareReply className="size-4" aria-hidden="true" />}
            {c.replying ? "Reading…" : "Read reply"}
          </button>
        </div>
      </form>

      {(last || offers.length > 0) && (
        <div className="flex flex-col gap-3" aria-live="polite">
          {last && (closed.length > 0 || vague.length > 0 || last.note || (!offers.length && !unread.length)) && (
            <div className={`rounded-xl px-3.5 py-3 text-[14.5px] leading-[22px] ${closed.length || applied ? "bg-repb text-rep" : "bg-soft2 text-body"}`}>
              {closed.length
                ? <><strong className="font-semibold">{closed.length} point{closed.length > 1 ? "s" : ""} settled:</strong> {closed.join(", ")}</>
                : offers.length || unread.length ? null
                : applied ? "This reply is in the brief."
                : last.link ? "The client’s answers are in, but they settle no open point."
                : "This reply doesn’t answer or change anything in the brief. Ask the questions again, or answer them yourself."}
              {vague.length > 0 && (
                <p className="m-0 mt-1.5 text-un">
                  <strong className="font-semibold">Too vague to confirm:</strong> {vague.map((v) => `${v.name} (“${v.answer}”)`).join(", ")}
                </p>
              )}
              {last.note && <p className="m-0 mt-1.5 text-ink"><strong className="font-semibold">The client added a note:</strong> “{last.note}”</p>}
            </div>
          )}

          {offers.length > 0 && (
            <section aria-label="What this reply changes" className="rounded-xl border border-line2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <h4 className="m-0 text-[16px] font-semibold leading-6 text-ink">
                  {changes.some((x) => x.from) ? "The client changed something" : agreed.length ? "The client said yes" : "The client answered"}
                </h4>
                {offers.length > 1 && (
                  <button type="button" onClick={() => accept(offers)} className="h-10 rounded-lg bg-ink px-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#1d2939]">Apply all {offers.length}</button>
                )}
              </div>
              <ul className="m-0 flex list-none flex-col p-0">
                {offers.map((x) => (
                  <li key={x.slot} className="flex items-center gap-3 border-t border-line py-2 pl-3.5 pr-2">
                    <span className="min-w-0 flex-1 break-words text-[15px] leading-[22px] text-ink">
                      <span className="block text-[14px] text-body">{x.name}</span>
                      {x.from && <><s className="text-body">{claimText(x.from, x.name)}</s> <span aria-label="becomes">→</span> </>}
                      <strong className="font-semibold">{claimText(x.to, x.name)}</strong>
                    </span>
                    <button
                      type="button"
                      aria-label={`Apply: ${x.name} ${claimText(x.to, x.name)}`}
                      onClick={() => accept([x])}
                      className={offers.length > 1 ? "h-10 flex-none rounded-lg border border-line2 px-3.5 text-[14px] font-semibold text-ink transition-colors hover:bg-soft" : "h-10 flex-none rounded-lg bg-ink px-3.5 text-[14px] font-semibold text-white transition-colors hover:bg-[#1d2939]"}
                    >
                      Apply
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {unread.length > 0 && (
            <section aria-label="Not in the brief yet" className="rounded-xl border border-line2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5">
                <h4 className="m-0 text-[16px] font-semibold leading-6 text-ink">Not in the brief yet</h4>
                {extra && <button type="button" onClick={extra} className="h-10 rounded-lg border border-line2 px-3.5 text-[14px] font-semibold text-ink hover:bg-soft">Is this extra?</button>}
              </div>
              <ul className="m-0 flex list-none flex-col p-0">
                {unread.map((u) => (
                  <li key={u.start} className="flex items-center gap-3 border-t border-line py-2 pl-3.5 pr-2">
                    <span className="min-w-0 flex-1 break-words font-serif text-[16px] italic leading-[23px] text-ink">“{u.text}”</span>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <button type="button" aria-label={`Add to the brief: ${u.text}`} className="inline-flex h-10 flex-none items-center gap-1.5 rounded-lg border border-line2 px-3 text-[14px] font-semibold text-ink hover:bg-soft">
                          Add to <ChevronDown className="size-4 text-mute" aria-hidden="true" />
                        </button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-60">
                        <DropdownMenuLabel>Which point is this about?</DropdownMenuLabel>
                        {c.review.items.filter((i) => i.slot).map((i) => {
                          const name = slotFor(c.review.projectType, i.slot!).name;
                          return (
                            <DropdownMenuItem key={i.id} onSelect={() => accept([{ itemId: i.id, slot: i.slot!, name, from: "", to: u.text.charAt(0).toUpperCase() + u.text.slice(1), quote: u, source: last!.text }])}>{name}</DropdownMenuItem>
                          );
                        })}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <ReplyLog review={c.review} changed={c.changed} undo={c.uncorrect} onOpen={(id) => c.push({ name: "line", id })} />

      {c.review.log.length > 0 && (
        <button type="button" onClick={next?.go ?? c.back} className="inline-flex h-10 items-center justify-center gap-2 rounded-[10px] border border-line2 text-[14px] font-semibold text-ink hover:bg-soft">
          {next?.label ?? "Back to the brief"}
        </button>
      )}
    </div>
  );
}
