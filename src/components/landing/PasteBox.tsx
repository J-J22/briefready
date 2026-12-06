"use client";

// The paste box on the dark hero (and again in the closing call to action).
// It checks as you type; there is no submit button to find.

import { useRef } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ClipboardPaste, X } from "lucide-react";
import { useCheck } from "../check/CheckProvider";
import { SAMPLE_ORDER, SAMPLE_SHORT } from "../view";

const CHIP_LABELS: Record<number, string> = { 0: "One-liner", 1: "Hinglish example", 2: "Logo request" };

export function PasteBox({ id, onUse }: { id: string; onUse?: () => void }) {
  const c = useCheck();
  const ref = useRef<HTMLTextAreaElement>(null);
  const value = c.sample === null ? c.text : "";

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) {
        c.setText(t);
        onUse?.();
        return;
      }
    } catch {
      /* clipboard blocked: fall back to the box */
    }
    ref.current?.focus();
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="rounded-[20px] border border-white/15 bg-white/5 p-1.5 shadow-[0_0_0_6px_rgba(52,211,153,.06)] transition-shadow duration-300 focus-within:shadow-[0_0_0_6px_rgba(52,211,153,.16)]">
        <div className="flex items-center gap-2.5 rounded-[15px] bg-white py-2.5 pl-4 pr-2.5 sm:gap-3 sm:py-3 sm:pl-[18px] sm:pr-3">
          <label htmlFor={id} className="sr-only">Client’s message</label>
          <textarea
            id={id}
            ref={ref}
            rows={1}
            value={value}
            onChange={(e) => c.setText(e.target.value)}
            placeholder="Paste the client’s message…"
            className="max-h-40 min-h-11 min-w-0 flex-1 resize-none border-0 bg-transparent py-2 font-serif text-[18px] leading-[26px] sm:text-[20px] sm:leading-[28px] text-ink outline-none placeholder:text-mute [field-sizing:content]"
          />
          <AnimatePresence initial={false} mode="popLayout">
            {value ? (
              <motion.button
                key="clear"
                type="button"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                onClick={() => {
                  c.clear();
                  ref.current?.focus();
                }}
                aria-label="Clear the message"
                className="grid size-12 flex-none place-items-center rounded-[10px] text-body transition-colors hover:bg-soft2 hover:text-ink"
              >
                <X className="size-5" aria-hidden="true" />
              </motion.button>
            ) : (
              <motion.button
                key="paste"
                type="button"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                whileTap={{ scale: 0.96 }}
                onClick={paste}
                className="inline-flex h-12 flex-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-ink bg-ink px-4 text-[15px] font-semibold text-white shadow-xs transition-colors hover:bg-[#1d2939] max-[420px]:w-12 max-[420px]:px-0"
              >
                <ClipboardPaste className="size-[18px]" aria-hidden="true" />
                <span className="max-[420px]:sr-only">Paste</span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <span className="text-[15px] font-medium text-haze">Or try:</span>
        {SAMPLE_ORDER.map((i) => (
          <motion.button
            key={i}
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              c.pickSample(i);
              onUse?.();
            }}
            aria-pressed={c.sample === i}
            className={`inline-flex h-10 items-center whitespace-nowrap rounded-full border px-4 text-[15px] font-medium transition-colors max-[420px]:px-3.5 ${
              c.sample === i ? "border-mint/60 bg-mint/15 text-white" : "border-white/15 bg-white/5 text-snow hover:border-white/30 hover:bg-white/10"
            }`}
          >
            <span className="max-[420px]:sr-only">{CHIP_LABELS[i]}</span>
            <span className="hidden max-[420px]:inline" aria-hidden="true">{SAMPLE_SHORT[i]}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
