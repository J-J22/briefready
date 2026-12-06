"use client";

// On phones a group of cards becomes one swipeable row: each card takes most of the width, the next
// one peeks in from the right, and dots underneath show where you are (tap a dot to jump). From
// tablet width up it is the normal wrapping layout, unchanged.

import { Children, useRef, useState, type ReactNode } from "react";

export function Rail({
  as = "div", className = "", label, dark = false, children,
}: { as?: "div" | "ol"; className?: string; label: string; dark?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLElement | null>(null);
  const [at, setAt] = useState(0);
  const count = Children.count(children);

  const onScroll = () => {
    const el = ref.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement | undefined;
    if (!first) return;
    const step = first.offsetWidth + 12;
    setAt(Math.min(count - 1, Math.round(el.scrollLeft / step)));
  };
  const go = (i: number) => {
    const el = ref.current;
    const card = el?.children[i] as HTMLElement | undefined;
    if (el && card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 16, behavior: "smooth" });
  };

  const Tag = as;
  return (
    <>
      <Tag ref={ref as never} onScroll={onScroll} className={`m-rail ${className}`}>
        {children}
      </Tag>
      <div className="mt-3 flex justify-center gap-2 md:hidden" role="group" aria-label={`${label}: ${count} cards`}>
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            aria-label={`Show card ${i + 1} of ${count}`}
            aria-current={i === at ? "true" : undefined}
            className="grid h-6 place-items-center px-0.5"
          >
            <span
              className={`block h-1.5 rounded-full transition-all duration-300 ${
                i === at ? `w-5 ${dark ? "bg-mint" : "bg-ink"}` : `w-1.5 ${dark ? "bg-white/25" : "bg-line2"}`
              }`}
            />
          </button>
        ))}
      </div>
    </>
  );
}
