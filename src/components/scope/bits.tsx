"use client";

// Small pieces shared by the scope card, the change check and the client link.

import type { ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CopyButton, EmailButton, Segmented, ShareButton } from "../parts";
import { prefsStore } from "../storage";
import { chatRuns } from "../view";
import { TONES } from "../widget/pages";

const EASE = [0.22, 1, 0.36, 1] as const;

/** The message as the client will read it. */
export function Bubble({ text }: { text: string }) {
  return (
    <div className="dot-grid rounded-xl bg-msgbg p-3">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={text}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: EASE }}
          className="whitespace-pre-line break-words rounded-xl border border-line bg-white px-3.5 py-3 text-[15px] leading-[23px] text-ink"
        >
          {chatRuns(text).map((r, i) => (r.bold ? <strong key={i} className="font-semibold">{r.text}</strong> : <span key={i}>{r.text}</span>))}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function ToneSwitch() {
  const prefs = prefsStore.use();
  return <Segmented label="Language" full value={prefs.tone} options={TONES} onChange={(tone) => prefsStore.set((p) => ({ ...p, tone }))} />;
}

/** Copy, share or email the message. */
export function SendRow({ text, label = "Copy message" }: { text: string; label?: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <CopyButton text={text} label={label} size="lg" className="flex-1 max-sm:basis-full" />
      <ShareButton text={text} className="max-sm:flex-1" />
      <EmailButton text={text} className="max-sm:flex-1" />
    </div>
  );
}

export function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1">
      <label htmlFor={id} className="text-[14px] font-semibold leading-5 text-body">{label}</label>
      {children}
    </div>
  );
}

export const INPUT = "h-11 w-full min-w-0 rounded-[10px] border border-line2 bg-white px-3 text-[15px] text-ink outline-none transition-colors placeholder:text-mute focus:border-ink";
export const OUTLINE = "inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-line2 px-3.5 text-[14px] font-semibold text-ink transition-colors hover:bg-soft";
