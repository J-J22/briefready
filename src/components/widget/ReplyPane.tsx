"use client";

// The living reply: the message to the client, shown as the thing you edit. Every fact in it points
// at the client's own words; every question can be answered or skipped in place. What is on screen
// is what gets copied: the headings come from the built message itself (replyFrame).

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, FileCheck2, FileText, Link2, ListChecks, Mail, MessageSquareReply, MoreHorizontal, Plus, ReceiptIndianRupee, Share2, X } from "lucide-react";
import { buildReadback, type ReadbackFormat } from "@/lib/engine/readback";
import { slotFor } from "@/lib/engine/projectTypes";
import type { Question, Review, SlotId } from "@/lib/types";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CopyIcon, Segmented, emailText, shareText, useCopy } from "../parts";
import { notIncludedStore, prefsStore } from "../storage";
import { askedQuestions, chatRuns, replyFrame, saidItems, waitingItems, type Step } from "../view";
import { reasonText, type PageCtx } from "./pages";

const EASE = [0.22, 1, 0.36, 1] as const;
const QUIET = "inline-flex min-h-9 items-center rounded-lg px-2.5 text-[14px] font-medium text-body transition-colors hover:bg-soft2 hover:text-ink";

export type ReplyActions = {
  step: Step;
  quoted: boolean;
  sent: () => void; // the message was copied, shared or emailed
  openLink: () => void;
  openReply: () => void;
  openScope: () => void;
  openQuote: () => void;
  openMessage: () => void;
  openQuestions: () => void;
};

/** The client's fact, inside the reply. Tapping it shows the words it came from. */
function Facts({ review, active, setActive, pinned, pin, openLine, fallback }: {
  review: Review; active: string | null; setActive: (id: string | null) => void; pinned: string | null; pin: (id: string | null) => void; openLine: (id: string) => void; fallback: string;
}) {
  const said = saidItems(review);
  const proof = said.find((i) => i.id === pinned);
  if (!said.length) return <>{fallback}</>;
  return (
    <>
      {said.map((i, k) => (
        <span key={i.id}>
          {/* a span, not a button: buttons can't wrap mid-sentence like text */}
          <span
            role="button"
            tabIndex={0}
            aria-expanded={pinned === i.id}
            onClick={() => pin(pinned === i.id ? null : i.id)}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              pin(pinned === i.id ? null : i.id);
            }}
            onMouseEnter={() => setActive(i.id)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i.id)}
            onBlur={() => setActive(null)}
            className={`hx ${i.quote?.source === "reply" ? "hx-r" : "hx-c"} ${active === i.id ? "hx-on" : ""} cursor-pointer text-ink`}
          >
            {i.claim.replace(/^Deliverable:\s*/i, "")}
          </span>
          {k < said.length - 1 ? "; " : ""}
        </span>
      ))}
      <AnimatePresence initial={false}>
        {proof && (
          <motion.span
            key={proof.id}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1 border-l-2 border-okline pl-3 text-[14px] leading-6 text-body"
          >
            <span className="min-w-0">
              {proof.quote?.source === "reply" ? "From their reply: " : review.origin === "call" ? "Said on the call: " : "Their words: "}
              <span className="font-serif text-[17px] italic text-ink">“{proof.quote?.text}”</span>
            </span>
            <button type="button" onClick={() => openLine(proof.id)} className="font-semibold text-ink hover:underline">Details</button>
          </motion.span>
        )}
      </AnimatePresence>
    </>
  );
}

function QuestionLine({ q, n, name, text, reason, c }: { q: Question; n: number; name: string; text: string; reason: string; c: PageCtx }) {
  const [answering, setAnswering] = useState(false);
  const [other, setOther] = useState("");
  const save = (v: string) => v.trim() && c.answer(q.slot, v.trim(), name);
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25, ease: EASE }}
      className="border-t border-line py-2.5"
    >
      <div className="flex gap-3">
        <span className="w-4 flex-none text-[16px] leading-6 tabular-nums text-body">{n}.</span>
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-1">
          <div className="min-w-0 flex-1 basis-[260px]">
            <p className="m-0 text-[16px] leading-6 text-ink">{text}</p>
            {reason && <p className="m-0 mt-0.5 text-[14.5px] italic leading-[21px] text-body">{reason}</p>}
          </div>
          <span className="-ml-2.5 flex flex-none items-center sm:-my-1.5 sm:ml-0">
            <button type="button" aria-expanded={answering} aria-label={`I know this: ${name}`} onClick={() => setAnswering((v) => !v)} className={`${QUIET} ${answering ? "bg-soft2 text-ink" : ""}`}>I know this</button>
            <button type="button" aria-label={`Skip: ${name}`} onClick={() => c.tick(q.slot, false)} className={QUIET}>Skip</button>
          </span>
        </div>
      </div>
      <AnimatePresence initial={false}>
        {answering && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22, ease: EASE }} className="overflow-hidden">
            <div className="flex flex-wrap gap-2 pl-7 pt-2.5">
              {q.options.map((o) => (
                <button key={o} type="button" onClick={() => save(o)} className="inline-flex min-h-10 items-center rounded-[10px] border border-line2 bg-white px-3.5 py-1.5 text-left text-[14.5px] font-medium leading-5 text-ink transition-colors hover:border-ink hover:bg-soft">
                  {o}
                </button>
              ))}
              <form onSubmit={(e) => { e.preventDefault(); save(other); }} className="flex min-w-[200px] flex-1 gap-2">
                <input
                  aria-label={`Your own answer: ${name}`}
                  value={other}
                  onChange={(e) => setOther(e.target.value)}
                  maxLength={200}
                  placeholder="Or type it"
                  className="h-10 min-w-0 flex-1 rounded-[10px] border border-line2 px-3 text-[15px] text-ink outline-none placeholder:text-mute focus:border-ink"
                />
                {other.trim() && <button type="submit" className="h-10 rounded-[10px] bg-ink px-3.5 text-[14px] font-semibold text-white">Add</button>}
              </form>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

const Head = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-ink">{children}</strong>;

export function ReplyPane({ c, pinned, pin, a }: { c: PageCtx; pinned: string | null; pin: (id: string | null) => void; a: ReplyActions }) {
  const { review } = c;
  const prefs = prefsStore.use();
  const custom = notIncludedStore.use()[review.projectType];
  const full = { ...review, notIncluded: custom ?? review.notIncluded };
  const build = (format: ReadbackFormat) => buildReadback(full, { tone: prefs.tone, style: prefs.style, reasons: prefs.reasons, format });
  const text = build("chat");
  const frame = replyFrame(full, text);
  const asked = askedQuestions(review);
  const waiting = waitingItems(review);
  const mine = review.items.filter((i) => i.label === "confirmed" && i.by === "user");
  const nameOf = (slot: SlotId) => slotFor(review.projectType, slot).name;

  return (
    <section aria-label="Your reply" className="flex min-w-0 flex-col rounded-2xl border border-line bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 pt-3.5 sm:px-6">
        <h3 className="m-0 text-[17px] font-semibold text-ink">Your reply</h3>
        <Segmented
          label="Reply language"
          size="sm"
          value={prefs.tone === "hinglish" ? "hinglish" : "english"}
          options={[{ value: "english", label: "English" }, { value: "hinglish", label: "Hinglish" }]}
          onChange={(v) => prefsStore.set((p) => ({ ...p, tone: v === "hinglish" ? "hinglish" : p.tone === "formal" ? "formal" : "casual" }))}
        />
      </div>

      <div className="flex flex-col gap-3 px-4 pb-4 pt-3 text-[16px] leading-[27px] text-ink sm:px-6">
        <div>
          <Head>{frame.heard}</Head>{" "}
          <Facts review={review} active={c.active} setActive={c.setActive} pinned={pinned} pin={pin} openLine={(id) => c.push({ name: "line", id })} fallback={frame.fallback} />
        </div>

        {mine.length > 0 && (
          <div>
            <Head>{frame.assumed}</Head>
            <ul className="m-0 mt-1.5 flex list-none flex-wrap gap-2 p-0">
              {mine.map((i) => (
                <li key={i.id} className="inline-flex min-h-9 max-w-full items-center gap-1 rounded-lg bg-youb pl-3 text-[15px] leading-5 text-you">
                  <span className="min-w-0 break-words py-1.5">{i.claim}</span>
                  {i.slot && (
                    <button type="button" aria-label={`Remove my answer: ${i.claim}`} onClick={() => c.unanswer(i.slot as SlotId)} className="grid size-9 flex-none place-items-center rounded-lg hover:bg-white/60">
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        <p className="m-0">
          <Head>{frame.notIncluded}</Head>{" "}
          <span
            role="button"
            tabIndex={0}
            title="Edit what’s not included"
            onClick={a.openMessage}
            onKeyDown={(e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              a.openMessage();
            }}
            className="cursor-pointer rounded-sm underline decoration-miss decoration-dotted underline-offset-4 hover:decoration-ink"
          >
            {full.notIncluded}
          </span>
        </p>

        {asked.length > 0 && (
          <div>
            <p className="m-0 pb-2"><Head>{frame.confirm}</Head></p>
            <ol className="m-0 list-none border-b border-line p-0">
              <AnimatePresence initial={false} mode="popLayout">
                {asked.map((q, i) => (
                  <QuestionLine key={q.slot} q={q} n={i + 1} name={nameOf(q.slot)} text={q.text[prefs.tone][prefs.style]} reason={prefs.reasons ? reasonText(q.reason, prefs.tone) : ""} c={c} />
                ))}
              </AnimatePresence>
            </ol>
          </div>
        )}

        <p className="m-0">{chatRuns(frame.close).map((r, i) => (r.bold ? <Head key={i}>{r.text}</Head> : <span key={i}>{r.text}</span>))}</p>

        {waiting.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-soft px-3 py-2.5">
            <span className="text-[14px] leading-5 text-body">Not in this message:</span>
            {waiting.map(({ item, question }) => (
              <button
                key={item.id}
                type="button"
                title={question ? "Ask this too" : "Open this point"}
                onClick={() => (question ? c.tick(question.slot, true) : c.push({ name: "line", id: item.id }))}
                className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line2 bg-white px-2.5 text-[14px] font-medium leading-5 text-ink hover:border-ink"
              >
                {question && <Plus className="size-3.5" aria-hidden="true" />}
                {nameOf(item.slot as SlotId)}
              </button>
            ))}
          </div>
        )}
      </div>

      <Actions text={text} email={build("email")} a={a} />
    </section>
  );
}

const MAIN = "inline-flex h-[52px] min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-ink px-4 text-[15px] font-semibold text-white transition-colors hover:bg-[#1d2939]";
const SIDE = "inline-flex h-[52px] flex-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-line2 bg-white px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-soft max-sm:px-3";

/** One main button for where the job is now; the rest is in the menu. */
function Actions({ text, email, a }: { text: string; email: string; a: ReplyActions }) {
  const { copied, copy } = useCopy();
  const send = async () => {
    await copy(text);
    setTimeout(a.sent, 1600); // let "Copied" show before the next step takes its place
  };
  const main = {
    send: { label: "Copy reply", Icon: null, run: send },
    answer: { label: "Paste their answer", Icon: MessageSquareReply, run: a.openReply },
    lock: { label: "Lock the scope", Icon: FileCheck2, run: a.openScope },
    quote: { label: a.quoted ? "Open the quote" : "Make a quote", Icon: ReceiptIndianRupee, run: a.openQuote },
  }[a.step];
  return (
    <div className="sticky bottom-0 z-[5] flex gap-2 rounded-b-2xl border-t border-line bg-white px-4 py-3 sm:px-6">
      <button type="button" onClick={main.run} className={`${MAIN} ${a.step === "send" && copied ? "bg-ok hover:bg-ok" : ""}`}>
        {main.Icon ? <main.Icon className="size-[18px]" aria-hidden="true" /> : <CopyIcon copied={copied} />}
        <span aria-live="polite">{a.step === "send" && copied ? "Copied" : main.label}</span>
      </button>
      {a.step === "send" ? (
        <button type="button" onClick={a.openLink} className={SIDE}><Link2 className="size-4" aria-hidden="true" /> Send as link</button>
      ) : (
        <button type="button" onClick={() => copy(text)} className={SIDE}><CopyIcon copied={copied} /> {copied ? "Copied" : "Copy reply"}</button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="More actions" className={`${SIDE} w-[52px] px-0 max-sm:px-0`}><MoreHorizontal className="size-5" aria-hidden="true" /></button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem onSelect={async () => { if (await shareText(text)) a.sent(); }}><Share2 aria-hidden="true" /> Share</DropdownMenuItem>
          <DropdownMenuItem onSelect={async () => { await emailText(email); a.sent(); }}><Mail aria-hidden="true" /> Email</DropdownMenuItem>
          {a.step !== "send" && <DropdownMenuItem onSelect={a.openLink}><Link2 aria-hidden="true" /> Send as link</DropdownMenuItem>}
          <DropdownMenuItem onSelect={a.openMessage}><FileText aria-hidden="true" /> Full message and formats</DropdownMenuItem>
          <DropdownMenuItem onSelect={a.openQuestions}><ListChecks aria-hidden="true" /> Tone and question style</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

const STEPS: { step: Step; label: string; short: string }[] = [
  { step: "send", label: "Send reply", short: "Send" },
  { step: "answer", label: "Get their answer", short: "Answer" },
  { step: "lock", label: "Lock scope", short: "Lock" },
  { step: "quote", label: "Quote", short: "Quote" },
];

/** Where this job is. Every step can be opened early, except the quote: it needs a locked scope. */
export function Steps({ step, locked, accepted, go }: { step: Step; locked: boolean; accepted: boolean; go: (s: Step) => void }) {
  const at = accepted ? STEPS.length : STEPS.findIndex((s) => s.step === step);
  return (
    <ol aria-label="Steps" className="m-0 flex list-none items-center gap-1 p-0 max-sm:w-full max-sm:justify-between">
      {STEPS.map((s, i) => {
        const done = i < at;
        const now = i === at;
        return (
          <li key={s.step} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden="true" className={`h-px w-4 max-sm:w-2 ${i <= at ? "bg-ok" : "bg-line2"}`} />}
            <button
              type="button"
              disabled={s.step === "quote" && !locked}
              aria-current={now ? "step" : undefined}
              onClick={() => go(s.step)}
              className={`inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-1.5 text-[14px] transition-colors enabled:hover:bg-soft2 max-sm:px-1 ${now ? "font-semibold text-ink" : "font-medium text-body"}`}
            >
              <span className={`grid size-[22px] flex-none place-items-center rounded-full text-[12px] font-semibold tabular-nums ${done ? "bg-ok text-white" : now ? "bg-ink text-white" : "border border-line2 text-body"}`}>
                {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden="true" /> : i + 1}
              </span>
              <span className="max-sm:hidden">{s.label}</span>
              <span className={now ? "sm:hidden" : "sr-only sm:hidden"}>{s.short}</span>
              {done && <span className="sr-only">(done)</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
