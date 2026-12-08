"use client";

// Small shared pieces: logo, status chip, quote numbers, segmented switch, copy, reveal-on-scroll.

import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BadgeCheck, Check, CheckCircle2, Code2, Copy, HelpCircle, Mail, PenLine, Reply, Share2 } from "lucide-react";
import { toast } from "sonner";
import type { By } from "@/lib/types";
import { mailtoLink, withoutBold, type BriefLine } from "./view";

// ---------------------------------------------------------------- brand

export function Logo({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className="flex-none">
      <rect width="32" height="32" rx="8" fill="#141B2E" />
      <circle cx="10" cy="12.6" r="3.4" fill="#FFFFFF" />
      <path d="M13.4 13c0 3.6-1.7 6.2-5 7.6" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <motion.path
        d="M16.2 15.6l3.2 3.3 6.2-7.2"
        stroke="#34D399" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.5, delay: 0.3, ease: "easeOut" }}
      />
    </svg>
  );
}

export function Wordmark({ size = 21 }: { size?: number }) {
  return (
    <span className="font-display font-semibold leading-none tracking-[-0.02em] text-white whitespace-nowrap" style={{ fontSize: size }}>
      Brief
      <span className="px-px" style={{ background: "linear-gradient(transparent 56%, #065F46 56%, #065F46 94%, transparent 94%)" }}>
        Ready
      </span>
    </span>
  );
}

// ---------------------------------------------------------------- status

export type StatusKind = "confirmed" | "reply" | "user" | "unclear" | "missing";

export const STATUS: Record<StatusKind, { word: string; chip: string; num: string; bar: string; Icon: (p: { className?: string }) => ReactNode }> = {
  confirmed: { word: "Confirmed", chip: "bg-okb text-ok border-transparent", num: "bg-ok", bar: "bg-okbar", Icon: CheckCircle2 },
  reply: { word: "From reply", chip: "bg-repb text-rep border-transparent", num: "bg-rep", bar: "bg-repbar", Icon: Reply },
  user: { word: "By you", chip: "bg-youb text-you border-transparent", num: "bg-you", bar: "bg-youbar", Icon: PenLine },
  unclear: { word: "Unclear", chip: "bg-unb text-un border-transparent", num: "bg-un", bar: "bg-unbar", Icon: HelpCircle },
  missing: {
    word: "Missing", chip: "bg-transparent text-body border-dashed border-miss", num: "bg-mute", bar: "bg-soft2",
    Icon: ({ className }) => (
      <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <circle cx="12" cy="12" r="9" strokeDasharray="3.4 3.1" />
      </svg>
    ),
  },
};

export function kindOf(line: BriefLine): StatusKind {
  return line.statusText === "Missing" ? "missing"
    : line.statusText === "Unclear" ? "unclear"
    : line.statusText === "By you" ? "user"
    : line.statusText === "From reply" ? "reply"
    : "confirmed";
}

/** Icon + word + colour, never colour alone. Cross-fades when the status changes. */
export function StatusChip({ kind, size = "md" }: { kind: StatusKind; size?: "sm" | "md" }) {
  const s = STATUS[kind];
  return (
    <span className="relative inline-grid justify-self-start">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={kind}
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={`inline-flex items-center gap-[5px] rounded-md border whitespace-nowrap font-medium ${s.chip} ${
            size === "sm" ? "h-6 pl-1.5 pr-2 text-[13px]" : "h-[26px] pl-1.5 pr-2 text-[13px]"
          }`}
        >
          <s.Icon className="size-3.5" />
          {s.word}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The small number that ties a brief line to its words in the message. */
export function Num({ n, kind }: { n: number; kind: StatusKind }) {
  return (
    <sup
      className={`ml-[3px] inline-flex h-4 min-w-4 items-center justify-center rounded-full px-1 align-[4px] font-mono text-[11px] font-semibold not-italic leading-none text-white ${STATUS[kind].num}`}
      aria-hidden="true"
    >
      {n}
    </sup>
  );
}

const PROV: Record<By, { Icon: typeof BadgeCheck }> = { ai: { Icon: BadgeCheck }, code: { Icon: Code2 }, user: { Icon: PenLine } };

export function Provenance({ by, text }: { by: By; text: string }) {
  const { Icon } = PROV[by];
  return (
    <span className="inline-flex items-center gap-[5px] whitespace-nowrap font-mono text-[12.5px] text-mute">
      <Icon className="size-3" aria-hidden="true" />
      {text}
    </span>
  );
}

// ---------------------------------------------------------------- text

export function Eyebrow({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className={`inline-flex items-center gap-2 font-mono text-[13px] font-medium uppercase leading-[18px] tracking-[0.08em] ${dark ? "text-mint" : "text-ok"}`}>
      <span className={`size-1.5 rounded-full ${dark ? "bg-mint" : "bg-ok"}`} />
      {children}
    </div>
  );
}

export function Label({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`font-mono text-[12.5px] font-medium uppercase leading-[18px] tracking-[0.04em] text-mute ${className}`}>{children}</span>;
}

// ---------------------------------------------------------------- controls

/** A small switch between a few options, with a sliding highlight. Keyboard: arrow keys.
 *  An option's `short` label replaces its label on narrow phones, so the switch never overflows. */
export function Segmented<T extends string>({
  label, value, options, onChange, full = false, size = "md",
}: {
  label: string; value: T; options: { value: T; label: string; short?: string }[]; onChange: (v: T) => void; full?: boolean; size?: "sm" | "md";
}) {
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
    <div role="radiogroup" aria-label={label} className={`${full ? "flex w-full" : "inline-flex"} gap-0.5 rounded-[10px] bg-soft2 p-[3px]`}>
      {options.map((o, i) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on || (i === 0 && !options.some((x) => x.value === value)) ? 0 : -1}
            onClick={() => onChange(o.value)}
            onKeyDown={(e) => onKey(e, i)}
            className={`relative whitespace-nowrap rounded-lg px-3 text-[13px] leading-none max-[380px]:px-2 transition-colors duration-150 ${full ? "flex-1" : ""} ${
              size === "sm" ? "h-8" : "h-[34px]"
            } ${on ? "font-semibold text-ink" : "font-medium text-body hover:text-ink"}`}
          >
            {on && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-lg bg-white shadow-xs"
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            )}
            {o.short ? (
              <>
                <span className="relative max-[420px]:sr-only">{o.label}</span>
                <span className="relative hidden max-[420px]:inline" aria-hidden="true">{o.short}</span>
              </>
            ) : (
              <span className="relative">{o.label}</span>
            )}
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

/** Copy, then show a tick for a moment. */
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

export function CopyIcon({ copied, className = "size-4" }: { copied: boolean; className?: string }) {
  return (
    <span className={`relative inline-grid place-items-center ${className}`} aria-hidden="true">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={copied ? "y" : "n"}
          initial={{ opacity: 0, scale: 0.5, rotate: -20 }}
          animate={{ opacity: 1, scale: 1, rotate: 0 }}
          exit={{ opacity: 0, scale: 0.5 }}
          transition={{ duration: 0.18 }}
          className="col-start-1 row-start-1"
        >
          {copied ? <Check className={className} /> : <Copy className={className} />}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

/** The main dark button that turns green with a tick after copying. */
export function CopyButton({
  text, label = "Copy reply", className = "", size = "md",
}: { text: string; label?: string; className?: string; size?: "md" | "lg" }) {
  const { copied, copy } = useCopy();
  return (
    <button
      type="button"
      onClick={() => copy(text)}
      className={`inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[10px] px-4 text-[14px] font-semibold text-white transition-colors duration-200 ${
        size === "lg" ? "h-[52px] text-[15px]" : "h-10"
      } ${copied ? "bg-ok" : "bg-ink hover:bg-[#1d2939]"} ${className}`}
    >
      <CopyIcon copied={copied} />
      <span aria-live="polite">{copied ? "Copied" : label}</span>
    </button>
  );
}

const SEND = "inline-flex h-[52px] items-center justify-center gap-2 whitespace-nowrap rounded-[10px] border border-line2 text-[14px] font-semibold text-ink transition-colors hover:bg-soft";

/** The device's share sheet. "copied" when the browser has none, false when the person closed it. */
export async function shareText(text: string): Promise<"shared" | "copied" | false> {
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return false;
    }
  }
  await writeClipboard(text);
  toast("Copied", { description: "Paste it wherever you talk to your client." });
  return "copied";
}

/** A new email with the message in it. Too long for a mail link: copied, with an empty email to paste it into. */
export async function emailText(text: string, subject = "Your project") {
  const body = withoutBold(text);
  const url = mailtoLink(subject, body);
  if (!url) {
    await writeClipboard(body);
    toast("Copied", { description: "It’s too long for a mail link. Paste it into the email." });
  }
  window.location.href = url ?? `mailto:?subject=${encodeURIComponent(subject)}`;
}

/** The device's share sheet. Browsers without one copy the message instead. */
export function ShareButton({
  text, label = "Share", icon = false, className = "",
}: { text: string; label?: string; icon?: boolean; className?: string }) {
  const { copied, copy } = useCopy();
  const share = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ text });
        return;
      } catch (e) {
        if ((e as Error)?.name === "AbortError") return; // they closed the sheet
      }
    }
    await copy(text);
  };
  return (
    <button type="button" onClick={share} title={icon ? label : undefined} className={`${SEND} ${icon ? "w-[52px] flex-none" : "px-3.5"} ${className}`}>
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
      <span aria-live="polite" className={icon ? "sr-only" : ""}>{copied ? "Copied" : label}</span>
    </button>
  );
}

/** Opens a new email with the message in it. Too long for a mail link: copies it and opens an empty one. */
export function EmailButton({
  text, subject = "Your project", icon = false, className = "",
}: { text: string; subject?: string; icon?: boolean; className?: string }) {
  const { copied, copy } = useCopy();
  const body = withoutBold(text);
  const open = async () => {
    const url = mailtoLink(subject, body);
    if (!url) await copy(body);
    window.location.href = url ?? `mailto:?subject=${encodeURIComponent(subject)}`;
  };
  return (
    <button type="button" onClick={open} title={icon ? "Email" : undefined} className={`${SEND} ${icon ? "w-[52px] flex-none" : "px-3.5"} ${className}`}>
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Mail className="size-4" aria-hidden="true" />}
      <span aria-live="polite" className={icon ? "sr-only" : ""}>{copied ? "Copied, paste it" : "Email"}</span>
    </button>
  );
}

// ---------------------------------------------------------------- motion

const REDUCE = "(prefers-reduced-motion: reduce)";
const subscribeReduce = (cb: () => void) => {
  const mq = window.matchMedia(REDUCE);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};

/** Whether the person asked for less motion. False while hydrating, so the server's HTML matches. */
export function useReduced(): boolean {
  return useSyncExternalStore(subscribeReduce, () => window.matchMedia(REDUCE).matches, () => false);
}

const never = () => () => {};

/** An automated browser (screenshot tools, crawlers, AI judging agents: navigator.webdriver).
 *  These take full-page pictures without scrolling, so scroll-in effects would leave sections
 *  blank: for them everything is drawn in place, still. People keep the motion. */
export function useStill(): boolean {
  return useSyncExternalStore(never, () => navigator.webdriver === true, () => false);
}

/** Fades and rises into place the first time it scrolls into view (in place at once for automated browsers). */
export function Reveal({
  children, className = "", delay = 0, y = 24, as = "div",
}: { children: ReactNode; className?: string; delay?: number; y?: number; as?: "div" | "article" | "li" }) {
  const M = as === "article" ? motion.article : as === "li" ? motion.li : motion.div;
  const still = useStill();
  return (
    <M
      key={still ? "still" : "moving"} // `initial` only counts on mount
      className={className}
      initial={still ? false : { opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </M>
  );
}
