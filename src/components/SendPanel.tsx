"use client";

import { useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Check, CheckCheck, ChevronDown, ExternalLink, Pencil, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import type { QuestionStyle, Review, SlotId, Tone } from "@/lib/types";
import { PLAIN_PRIORITY } from "@/lib/engine/slots";
import { buildReadback, type ReadbackFormat } from "@/lib/engine/readback";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card, CopyIcon, Segmented, SectionTitle, useCopy, writeClipboard } from "./bits";
import { notIncludedStore, prefsStore } from "./storage";
import { whatsappRuns } from "./view";

const TONES: { value: Tone; label: string }[] = [
  { value: "formal", label: "Formal" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "hinglish", label: "Hinglish" },
];
const STYLES: { value: QuestionStyle; label: string }[] = [
  { value: "withDefault", label: "Suggest an answer" },
  { value: "open", label: "Open question" },
];

/** The questions to send and the readback, ready for WhatsApp. */
export function SendPanel({ review, onTick }: { review: Review; onTick: (slot: SlotId, on: boolean) => void }) {
  const { tone, style } = prefsStore.use();
  const custom = notIncludedStore.use()[review.projectType];
  const withLine = { ...review, notIncluded: custom ?? review.notIncluded };
  const readback = (format: ReadbackFormat) => buildReadback(withLine, { tone, style, format });
  const message = readback("whatsapp");
  const picked = review.questions.filter((q) => q.included).length;

  return (
    <Card className="p-4 md:p-5 grid gap-6 lg:grid-cols-[1fr_1fr]">
      <section aria-labelledby="qs-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle id="qs-h">Questions to send</SectionTitle>
          {review.questions.length > 0 && (
            <span className="text-xs text-faint tabular-nums">{picked} of {review.questions.length} in the message</span>
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Segmented label="Language" value={tone} options={TONES} onChange={(v) => prefsStore.set((p) => ({ ...p, tone: v }))} />
          <Segmented label="Question style" value={style} options={STYLES} onChange={(v) => prefsStore.set((p) => ({ ...p, style: v }))} />
        </div>

        {review.questions.length === 0 ? (
          <p className="mt-4 text-[13.5px] text-mute">Nothing left to ask. Send the readback and ask the client for a quick YES.</p>
        ) : (
          <ol className="mt-3 divide-y divide-line">
            {review.questions.map((q, k) => (
              <Question
                key={q.slot}
                n={k + 1}
                text={q.text[tone][style]}
                textKey={`${tone}-${style}`}
                meta={`${PLAIN_PRIORITY[q.priority]}${q.aboutQuote ? ` · about “${q.aboutQuote}”` : ""}`}
                on={q.included}
                onToggle={() => onTick(q.slot, !q.included)}
              />
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="msg-h">
        <SectionTitle id="msg-h">Message preview</SectionTitle>
        <NotIncluded review={review} custom={custom} />
        <div className="mt-3 rounded-xl bg-wa-bg p-3 md:p-4">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={`${tone}-${style}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: "easeOut" }}
              className="ml-auto max-w-[95%] rounded-xl rounded-tr-sm bg-wa px-3 pt-2 pb-1.5 text-[13.5px] leading-relaxed shadow-[0_1px_0.5px_rgb(0_0_0/0.13)] whitespace-pre-wrap break-words"
            >
              {whatsappRuns(message).map((r, i) => (r.bold ? <strong key={i} className="font-semibold">{r.text}</strong> : <span key={i}>{r.text}</span>))}
              <span className="float-right ml-3 mt-1.5 inline-flex items-center gap-0.5 text-[11px] text-[#667781]">
                now <CheckCheck className="size-3.5 text-[#53bdeb]" aria-hidden="true" />
              </span>
            </motion.div>
          </AnimatePresence>
        </div>
        <Actions message={message} readback={readback} />
      </section>
    </Card>
  );
}

function Question({
  n, text, textKey, meta, on, onToggle,
}: { n: number; text: string; textKey: string; meta: string; on: boolean; onToggle: () => void }) {
  const { copied, copy } = useCopy();
  return (
    <li className="flex gap-3 items-start py-3">
      <button
        type="button"
        role="checkbox"
        aria-checked={on}
        aria-label={`Include question ${n} in the message`}
        onClick={onToggle}
        className={`mt-0.5 grid place-items-center size-[18px] shrink-0 rounded-[5px] border transition-colors duration-150 ${
          on ? "bg-acc border-acc text-white" : "bg-white border-input"
        }`}
      >
        <AnimatePresence initial={false}>
          {on && (
            <motion.span initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.5, opacity: 0 }} transition={{ duration: 0.15 }}>
              <Check className="size-3" strokeWidth={3} aria-hidden="true" />
            </motion.span>
          )}
        </AnimatePresence>
      </button>
      <div className={`flex-1 min-w-0 transition-opacity duration-200 ${on ? "" : "opacity-45"}`}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={textKey}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className={`text-[14px] leading-snug ${on ? "" : "line-through decoration-faint"}`}
          >
            {text}
          </motion.p>
        </AnimatePresence>
        <p className="mt-1 text-[12px] text-faint">{meta}</p>
      </div>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => copy(text)}
        aria-label={copied ? "Question copied" : `Copy question ${n}`}
        className="text-faint hover:text-ink"
      >
        <CopyIcon copied={copied} />
      </Button>
    </li>
  );
}

/** "Not included unless you say so": editable, remembered per project type on this device. */
function NotIncluded({ review, custom }: { review: Review; custom?: string }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const value = custom ?? review.notIncluded;
  const save = (e: FormEvent) => {
    e.preventDefault();
    const v = draft.trim();
    notIncludedStore.set((m) => ({ ...m, [review.projectType]: v || undefined }));
    setEditing(false);
  };
  const reset = () => notIncludedStore.set((m) => ({ ...m, [review.projectType]: undefined }));

  return (
    <div className="mt-3 rounded-xl border border-line px-3 py-2.5 text-[13px]">
      <p className="text-xs font-medium text-mute">Not included unless the client asks</p>
      {editing ? (
        <form onSubmit={save} className="mt-1.5 flex flex-wrap gap-1.5">
          <label htmlFor="not-included" className="sr-only">Not included</label>
          <input
            id="not-included"
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
            className="flex-1 min-w-[200px] rounded-lg border border-input px-2.5 py-1 outline-none focus:border-acc"
          />
          <Button type="submit" size="sm">Save</Button>
          <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
        </form>
      ) : (
        <div className="mt-0.5 flex items-start gap-2">
          <p className="flex-1 text-ink">{value}</p>
          <button
            type="button"
            onClick={() => { setDraft(value); setEditing(true); }}
            className="inline-flex items-center gap-1 text-xs text-mute hover:text-ink transition-colors"
          >
            <Pencil className="size-3" aria-hidden="true" /> Edit
          </button>
          {custom !== undefined && (
            <button type="button" onClick={reset} className="inline-flex items-center gap-1 text-xs text-mute hover:text-ink transition-colors">
              <RotateCcw className="size-3" aria-hidden="true" /> Default
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const MORE: { format: ReadbackFormat; label: string; done: string }[] = [
  { format: "email", label: "Copy as email", done: "Email text copied" },
  { format: "markdown", label: "Copy as Markdown", done: "Markdown copied" },
  { format: "plain", label: "Copy as plain text", done: "Plain text copied" },
];

function Actions({ message, readback }: { message: string; readback: (f: ReadbackFormat) => string }) {
  const { copied, copy } = useCopy();
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button onClick={() => copy(message)} className="gap-2 h-9 px-3.5">
        <CopyIcon copied={copied} />
        <span aria-live="polite">{copied ? "Copied" : "Copy for WhatsApp"}</span>
      </Button>
      <Button asChild variant="outline" className="gap-1.5 h-9 px-3.5">
        <a href={`https://wa.me/?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer">
          Open in WhatsApp <ExternalLink className="size-3.5" aria-hidden="true" />
        </a>
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="gap-1 h-9 text-mute">
            More <ChevronDown className="size-3.5" aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {MORE.map((m) => (
            <DropdownMenuItem
              key={m.format}
              onSelect={async () => {
                await writeClipboard(readback(m.format));
                toast(m.done);
              }}
            >
              {m.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
