"use client";

// A tiny navigation stack for the inside of a widget: tapping something slides the next page in
// from the right, Back slides it out again, like moving between screens of a phone app.
// The widget's height follows the page smoothly. With reduced motion, pages cross-fade instead.

import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft } from "lucide-react";
import { useReduced } from "../parts";

export type Nav<P> = {
  page: P;
  depth: number;
  push: (p: P) => void;
  back: () => void;
  reset: (p?: P) => void;
};

export function useStack<P>(root: P): Nav<P> & { dir: number; key: string } {
  const [state, setState] = useState<{ pages: P[]; dir: number }>({ pages: [root], dir: 1 });
  const push = useCallback((p: P) => setState((s) => ({ pages: [...s.pages, p], dir: 1 })), []);
  const back = useCallback(() => setState((s) => ({ pages: s.pages.length > 1 ? s.pages.slice(0, -1) : s.pages, dir: -1 })), []);
  const reset = useCallback((p?: P) => setState((s) => ({ pages: [p ?? s.pages[0]], dir: -1 })), []);
  const page = state.pages[state.pages.length - 1];
  return { page, depth: state.pages.length, push, back, reset, dir: state.dir, key: `${state.pages.length}:${JSON.stringify(page)}` };
}

const EASE = [0.22, 1, 0.36, 1] as const;

/** Renders the top page; the old one slides away under it. */
export function StackView({ id, dir, children, className = "" }: { id: string; dir: number; children: ReactNode; className?: string }) {
  const reduce = useReduced();
  const inner = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | "auto">("auto");

  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setHeight(el.offsetHeight));
    ro.observe(el);
    setHeight(el.offsetHeight);
    return () => ro.disconnect();
  }, [id]);

  const variants = {
    enter: (d: number) => (reduce ? { opacity: 0 } : { x: d > 0 ? "100%" : "-28%", opacity: d > 0 ? 1 : 0.4 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => (reduce ? { opacity: 0 } : { x: d > 0 ? "-28%" : "100%", opacity: d > 0 ? 0.4 : 1 }),
  };

  return (
    <motion.div
      className={`relative overflow-hidden ${className}`}
      animate={{ height }}
      initial={false}
      transition={{ duration: 0.38, ease: EASE }}
    >
      <AnimatePresence initial={false} custom={dir}>
        <motion.div
          key={id}
          ref={inner}
          custom={dir}
          variants={variants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{ duration: 0.38, ease: EASE }}
          className="inset-x-0 top-0 bg-white"
          // In normal flow until measured (so the server's HTML shows the page), then stacked.
          style={{ zIndex: dir > 0 ? 2 : 1, position: height === "auto" ? "relative" : "absolute" }}
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </motion.div>
  );
}

/** The bar at the top of a pushed page: Back, the page title, and an optional action. */
export function PageBar({ title, onBack, right }: { title: string; onBack: () => void; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
      <button
        type="button"
        onClick={onBack}
        aria-label="Back"
        className="inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-lg pl-1.5 pr-2.5 text-[14px] font-medium text-body transition-colors hover:bg-soft2 hover:text-ink max-[420px]:pr-1.5"
      >
        <ChevronLeft className="size-[18px]" aria-hidden="true" />
        <span className="max-[420px]:hidden">Back</span>
      </button>
      <h3 className="min-w-0 flex-1 truncate text-center text-[15px] font-semibold text-ink">{title}</h3>
      {/* as wide as Back, so the title stays centred */}
      <div className="flex min-w-9 justify-end min-[421px]:min-w-[72px]">{right}</div>
    </div>
  );
}
