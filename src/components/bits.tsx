"use client";

// Small shared pieces: logo, status chip, segmented switch, copy button.

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { AlertCircle, Check, CheckCircle2, Copy, HelpCircle, PenLine, Reply } from "lucide-react";
import type { BriefLine } from "./view";

export function Logo({ className = "size-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="14" fill="#0f5e63" />
      <path d="M17 18h30a5 5 0 0 1 5 5v16a5 5 0 0 1-5 5H30l-8 7v-7h-5a5 5 0 0 1-5-5V23a5 5 0 0 1 5-5z" fill="#fff" />
      <path d="M24 31.5l5 5 11-11" fill="none" stroke="#0f5e63" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const STATUS: Record<string, { cls: string; Icon: typeof CheckCircle2 }> = {
  Confirmed: { cls: "bg-okb text-ok", Icon: CheckCircle2 },
  "From reply": { cls: "bg-okb text-ok", Icon: Reply },
  "By you": { cls: "bg-youb text-you", Icon: PenLine },
  Unclear: { cls: "bg-unb text-un", Icon: HelpCircle },
  Missing: { cls: "bg-mib text-mi", Icon: AlertCircle },
};

/** Icon + word + colour, never colour alone. Cross-fades when the status changes. */
export function StatusChip({ line }: { line: BriefLine }) {
  const s = STATUS[line.statusText];
  return (
    <span className="relative inline-grid justify-self-start">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={line.statusText}
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.85 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className={`inline-flex items-center gap-1 text-[11.5px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap ${s.cls}`}
        >
          <s.Icon className="size-3.5" aria-hidden="true" />
          {line.statusText}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** A small switch between a few options, with a sliding highlight. Keyboard: arrow keys. */
export function Segmented<T extends string>({
  label, value, options, onChange,
}: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + options.length) % options.length;
    onChange(options[next].value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex p-0.5 rounded-lg bg-soft border border-line">
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={`relative px-2.5 py-1 text-[12.5px] font-medium rounded-md transition-colors duration-150 ${on ? "text-ink" : "text-mute hover:text-ink"}`}
          >
            {on && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-md bg-white shadow-card"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export async function writeClipboard(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Old browsers / plain http: copy through a hidden textarea.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
  }
}

/** Copy, then show a tick for a moment (announced to screen readers too). */
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const copy = async (text: string) => {
    await writeClipboard(text);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  };
  return { copied, copy };
}

export function CopyIcon({ copied }: { copied: boolean }) {
  return (
    <span className="relative inline-grid size-4 place-items-center" aria-hidden="true">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? "y" : "n"}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.6 }}
          transition={{ duration: 0.15 }}
          className="col-start-1 row-start-1"
        >
          {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`bg-white border border-line rounded-2xl shadow-card ${className}`}>{children}</div>;
}

export function SectionTitle({ children, id }: { children: ReactNode; id?: string }) {
  return <h2 id={id} className="text-[11.5px] font-semibold tracking-[0.08em] uppercase text-mute">{children}</h2>;
}
