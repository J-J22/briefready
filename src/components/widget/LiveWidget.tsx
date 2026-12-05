"use client";

// The live widget: the real checker in a small window. Tapping a point, the progress bar, the
// questions or "Client replied?" slides a new page in; Back slides it out. "Open full brief"
// expands it into the full window.

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Maximize2, ScissorsLineDashed } from "lucide-react";
import { useCheck } from "../check/CheckProvider";
import { Label, Segmented } from "../parts";
import { MAX_CHARS, SAMPLE_LABELS, SAMPLE_ORDER, markNumbers } from "../view";
import { Message } from "./Message";
import { AiPill, AllPage, LinePage, OverviewPage, PreviewPage, QuestionsPage, ReplyPage, SendBar, TypeMenu, type PageCtx, type WPage } from "./pages";
import { PageBar, StackView, useStack } from "./Stack";

const TITLES: Record<WPage["name"], string> = {
  overview: "Brief",
  line: "Point",
  all: "All points",
  questions: "Questions to send",
  preview: "Your reply",
  reply: "Client replied?",
};

export function ExampleTabs({ className = "" }: { className?: string }) {
  const c = useCheck();
  const custom = c.sample === null && !!c.text.trim();
  const value = custom ? "yours" : String(c.sample ?? "");
  const options = [
    ...SAMPLE_ORDER.map((i) => ({ value: String(i), label: SAMPLE_LABELS[i] })),
    ...(custom ? [{ value: "yours", label: "Yours" }] : []),
  ];
  return (
    <div className={className}>
      <Segmented
        label="Example messages"
        full
        value={value}
        options={options}
        onChange={(v) => v !== "yours" && c.pickSample(Number(v))}
      />
    </div>
  );
}

/** The widget's inside: the page stack and the send bar. Remounted when the example changes. */
function Body({ full, onExpand }: { full: boolean; onExpand?: () => void }) {
  const c = useCheck();
  const nav = useStack<WPage>({ name: "overview" });
  const [active, setActive] = useState<string | null>(null);
  const review = c.review!;
  const nums = useMemo(() => markNumbers(review), [review]);

  const ctx: PageCtx = {
    review, ai: c.ai, nums, active, setActive,
    push: nav.push, back: nav.back,
    answer: c.answer, unanswer: c.unanswer, tick: c.tick,
    sendReply: c.sendReply, replying: c.replying, lastReply: c.lastReply, sample: c.sample,
  };

  const header = (
    <div className="flex flex-col gap-2.5 px-[18px] pb-3.5 pt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Label>Client’s message</Label>
        <AiPill ai={c.ai} />
        <span className="flex-1" />
        <TypeMenu review={review} onType={c.setType} />
      </div>
      <Message
        review={review}
        nums={nums}
        active={active}
        onActive={setActive}
        onPick={(id) => nav.push({ name: "line", id })}
        className="text-[19px] leading-[31px]"
      />
      {c.maskNote && <p className="m-0 text-[13px] text-mute">{c.maskNote} on your device before the check.</p>}
    </div>
  );

  const p = nav.page;
  const page =
    p.name === "overview" ? <OverviewPage c={ctx} full={full} top={full ? undefined : header} />
    : p.name === "line" ? <LinePage c={ctx} id={p.id} />
    : p.name === "all" ? <AllPage c={ctx} />
    : p.name === "questions" ? <QuestionsPage c={ctx} />
    : p.name === "preview" ? <PreviewPage c={ctx} />
    : <ReplyPage c={ctx} />;

  const body = (
    <div className="flex min-w-0 flex-col">
      <StackView id={nav.key} dir={nav.dir}>
        {p.name !== "overview" && <PageBar title={TITLES[p.name]} onBack={nav.back} />}
        {page}
      </StackView>
      <AnimatePresence initial={false}>
        {p.name === "overview" && (
          <motion.div
            key="send"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <SendBar
              review={review}
              right={
                onExpand ? (
                  <button
                    type="button"
                    onClick={onExpand}
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-line2 px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-soft"
                  >
                    <Maximize2 className="size-4" aria-hidden="true" />
                    <span className="max-[420px]:sr-only">Full brief</span>
                  </button>
                ) : undefined
              }
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  if (!full) return body;

  // Full window: the client's words stay in view on the left; the pages run on the right.
  return (
    <div className="grid min-h-0 gap-0 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="border-b border-line lg:sticky lg:top-0 lg:self-start lg:border-b-0 lg:border-r">{header}</aside>
      {body}
    </div>
  );
}

function TooLong({ length }: { length: number }) {
  return (
    <div className="flex items-start gap-3 px-[18px] py-6">
      <span className="grid size-10 flex-none place-items-center rounded-xl bg-soft2 text-body"><ScissorsLineDashed className="size-5" aria-hidden="true" /></span>
      <div>
        <p className="m-0 text-[16px] font-semibold text-ink">That message is a bit long</p>
        <p className="m-0 mt-1 text-[15px] leading-[22px] text-body">
          It has {length.toLocaleString("en-IN")} characters. Keep it under {MAX_CHARS.toLocaleString("en-IN")}: paste the part
          that describes the work, and leave out long signatures or earlier chats.
        </p>
      </div>
    </div>
  );
}

function Empty() {
  return (
    <div className="px-[18px] py-8 text-center">
      <p className="m-0 text-[16px] font-semibold text-ink">Paste a client’s message to start</p>
      <p className="m-0 mt-1 text-[15px] text-body">Or pick one of the examples above.</p>
    </div>
  );
}

/** The white card with the example tabs and the live result. */
export function WidgetCard({ full = false, onExpand }: { full?: boolean; onExpand?: () => void }) {
  const c = useCheck();
  return (
    <div className="flex flex-col">
      <ExampleTabs className="mx-3.5 mt-3.5" />
      {c.tooLong ? <TooLong length={c.text.length} /> : !c.review ? <Empty /> : <Body key={c.sample ?? "yours"} full={full} onExpand={onExpand} />}
    </div>
  );
}

/** The hero's framed "Try it live" window. */
export function LiveWidget({ onExpand }: { onExpand: () => void }) {
  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-8 -inset-y-10 blur-[10px]"
        style={{ background: "radial-gradient(50% 50% at 60% 40%,rgba(52,211,153,.20),transparent 70%),radial-gradient(40% 40% at 20% 80%,rgba(129,140,248,.20),transparent 70%)" }}
      />
      <div className="relative rounded-3xl border border-white/15 bg-[linear-gradient(180deg,rgba(255,255,255,.14),rgba(255,255,255,.04))] p-2 shadow-float">
        <div className="flex items-center gap-2.5 px-1.5 pb-3 pt-1">
          <span className="inline-flex items-center gap-2 text-[13px] font-semibold text-snow">
            <span className="size-2 animate-pulse-dot rounded-full bg-mint" />
            Try it live
          </span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={onExpand}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[12.5px] font-medium text-haze transition-colors hover:bg-white/10 hover:text-white"
          >
            <Maximize2 className="size-3.5" aria-hidden="true" /> Open full brief
          </button>
        </div>
        <div className="overflow-hidden rounded-2xl bg-white text-ink shadow-[0_1px_2px_rgba(16,24,40,.06)]">
          <WidgetCard onExpand={onExpand} />
        </div>
      </div>
    </div>
  );
}
