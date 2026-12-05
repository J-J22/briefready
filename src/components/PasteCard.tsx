"use client";

import { motion } from "motion/react";
import { ClipboardPaste, Coffee, Globe, Lock, PenTool, ScanSearch, Send, X } from "lucide-react";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { Card } from "./bits";
import { MAX_CHARS, SAMPLE_LABELS } from "./view";

const SAMPLE_ICONS = [Globe, Coffee, PenTool];

export function Hero() {
  return (
    <div className="max-w-2xl">
      <h1 className="text-[28px] md:text-[34px] leading-tight font-semibold tracking-tight text-ink text-balance">
        Check a client request before you quote.
      </h1>
      <p className="mt-2 text-[15.5px] text-mute text-pretty">
        Paste a message from WhatsApp, email or a DM. See what the client actually confirmed, what&apos;s vague,
        and the few questions that change your quote. Every line points to their exact words.
      </p>
    </div>
  );
}

export function PasteCard({
  value, sample, onChange, onSample, onClear,
}: {
  value: string;
  sample: number | null;
  onChange: (v: string) => void;
  onSample: (i: number) => void;
  onClear: () => void;
}) {
  const over = value.length > MAX_CHARS;
  return (
    <div className="space-y-3">
      <Card className="p-1.5 transition-shadow duration-200 focus-within:shadow-lift focus-within:border-acc/40">
        <label htmlFor="request" className="sr-only">Client message</label>
        <textarea
          id="request"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Paste your client's message here…"
          rows={4}
          aria-describedby="request-help"
          className="block w-full min-h-[112px] resize-y bg-transparent px-3 pt-2.5 pb-1 font-serif text-[16px] leading-relaxed outline-none placeholder:text-faint placeholder:font-sans"
        />
        <div id="request-help" className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 pb-1.5 pt-1 text-xs text-mute">
          <span className="inline-flex items-center gap-1">
            <Lock className="size-3.5" aria-hidden="true" /> Phone numbers and emails are hidden on your device
          </span>
          <span className="flex-1" />
          <span className={`tabular-nums ${over ? "text-un font-medium" : "text-faint"}`}>
            {value.length.toLocaleString("en")} / {MAX_CHARS.toLocaleString("en")}
            {over && " · please shorten it for the AI check"}
          </span>
          {value && (
            <button type="button" onClick={onClear} className="inline-flex items-center gap-0.5 text-mute hover:text-ink transition-colors">
              <X className="size-3.5" aria-hidden="true" /> Clear
            </button>
          )}
        </div>
      </Card>

      <div>
        <p className="text-[13px] text-mute mb-2">Or try an example:</p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {SAVED_SAMPLES.map((s, i) => {
            const Icon = SAMPLE_ICONS[i] ?? Globe;
            const on = sample === i;
            return (
              <motion.button
                key={s.request}
                type="button"
                onClick={() => onSample(i)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.15 }}
                aria-pressed={on}
                className={`group flex min-w-0 items-start gap-2.5 text-left rounded-xl border bg-white px-3 py-2.5 shadow-card transition-colors duration-150 ${
                  on ? "border-acc ring-1 ring-acc" : "border-line hover:border-acc/50"
                }`}
              >
                <span className={`grid place-items-center size-8 shrink-0 rounded-lg transition-colors ${on ? "bg-acc text-white" : "bg-acc2 text-acc"}`}>
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1 overflow-hidden">
                  <span className="block text-[13px] font-medium text-ink">{SAMPLE_LABELS[i]}</span>
                  <span className="block text-xs text-mute font-serif italic truncate">&ldquo;{s.request}&rdquo;</span>
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

const STEPS = [
  { Icon: ClipboardPaste, title: "Paste the message", text: "Any language mix, any format. Phones and emails are hidden before the check." },
  { Icon: ScanSearch, title: "See what's settled", text: "Confirmed, Unclear and Missing, each tied to the client's own words." },
  { Icon: Send, title: "Send your questions", text: "Copy a short WhatsApp reply with the questions that change your quote." },
];

/** Shown before anything is pasted: what the tool does, in three steps. */
export function HowItWorks() {
  return (
    <ol className="grid gap-3 md:grid-cols-3">
      {STEPS.map((s, i) => (
        <motion.li
          key={s.title}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.05 + i * 0.07, ease: "easeOut" }}
        >
          <Card className="h-full p-4">
            <div className="flex items-center gap-2.5">
              <span className="grid place-items-center size-8 rounded-lg bg-acc2 text-acc">
                <s.Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="text-xs font-medium text-faint tabular-nums">Step {i + 1}</span>
            </div>
            <h3 className="mt-3 text-[15px] font-semibold">{s.title}</h3>
            <p className="mt-1 text-[13.5px] text-mute">{s.text}</p>
          </Card>
        </motion.li>
      ))}
    </ol>
  );
}
