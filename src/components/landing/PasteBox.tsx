"use client";

// The paste box in the hero. Pasting, or typing and pressing Check (or Enter), opens /check with
// the message; an example chip opens /check with that example.

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ClipboardPaste } from "lucide-react";
import { SharedBox } from "../check/Transitions";
import { useHandoff } from "../check/HandoffProvider";
import { SAMPLE_ORDER, SAMPLE_SHORT } from "../view";

const CHIP_LABELS: Record<number, string> = { 0: "One-liner", 1: "Hinglish example", 2: "Logo request" };

/** The text is held by the hero, so it survives the hero being redrawn. */
export function PasteBox({ id, value, setValue }: { id: string; value: string; setValue: (v: string) => void }) {
  const router = useRouter();
  const handoff = useHandoff();
  const ref = useRef<HTMLTextAreaElement>(null);

  // Have /check ready, so the box can glide into it at once (phones show no link to it up here).
  useEffect(() => router.prefetch("/check"), [router]);

  const go = (text: string) => {
    if (!text.trim()) return;
    handoff.go({ text, sample: null });
  };

  const paste = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t.trim()) return go(t);
    } catch {
      /* clipboard blocked: fall back to the box */
    }
    ref.current?.focus();
  };

  return (
    <div className="flex flex-col gap-3.5">
      <div className="rounded-[20px] border border-white/15 bg-white/5 p-1.5 shadow-[0_0_0_6px_rgba(52,211,153,.06)] transition-shadow duration-300 focus-within:shadow-[0_0_0_6px_rgba(52,211,153,.16)]">
        <SharedBox>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go(value);
            }}
            className="flex items-center gap-2.5 rounded-[15px] bg-white py-2.5 pl-4 pr-2.5 sm:gap-3 sm:py-3 sm:pl-[18px] sm:pr-3"
          >
            <label htmlFor={id} className="sr-only">Client’s message</label>
            <textarea
              id={id}
              ref={ref}
              rows={1}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => {
                // Enter checks; Shift+Enter adds a line.
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  go(value);
                }
              }}
              placeholder="Paste the client’s message…"
              className="max-h-40 min-h-11 min-w-0 flex-1 resize-none border-0 bg-transparent py-2 font-serif text-[18px] leading-[26px] text-ink outline-none [field-sizing:content] placeholder:text-mute sm:text-[20px] sm:leading-[28px]"
            />
            <AnimatePresence initial={false} mode="popLayout">
              {value.trim() ? (
                <motion.button
                  key="check"
                  type="submit"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  whileTap={{ scale: 0.96 }}
                  className="inline-flex h-12 flex-none items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-mint px-4 text-[15px] font-semibold text-night shadow-xs transition-colors hover:bg-[#5ee0b0] max-[420px]:w-12 max-[420px]:px-0"
                >
                  <span className="max-[420px]:sr-only">Check</span>
                  <ArrowRight className="size-[18px]" aria-hidden="true" />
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
          </form>
        </SharedBox>
      </div>
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <span className="text-[15px] font-medium text-haze">Or try:</span>
        {SAMPLE_ORDER.map((i) => (
          <motion.button
            key={i}
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => handoff.go({ sample: i })}
            className="inline-flex h-10 items-center whitespace-nowrap rounded-full border border-white/15 bg-white/5 px-4 text-[15px] font-medium text-snow transition-colors hover:border-white/30 hover:bg-white/10 max-[420px]:px-3.5"
          >
            <span className="max-[420px]:sr-only">{CHIP_LABELS[i]}</span>
            <span className="hidden max-[420px]:inline" aria-hidden="true">{SAMPLE_SHORT[i]}</span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
