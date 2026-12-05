"use client";

import { motion } from "motion/react";

export type Tab = "said" | "brief" | "send";

const TABS: { id: Tab; label: string }[] = [
  { id: "said", label: "Client said" },
  { id: "brief", label: "Brief" },
  { id: "send", label: "Send" },
];

/** On phones the three parts are tabs; hidden from md up, where everything shows side by side. */
export function MobileTabs({ tab, onChange, openCount }: { tab: Tab; onChange: (t: Tab) => void; openCount: number }) {
  return (
    <nav className="flex md:hidden rounded-xl bg-white border border-line p-1 shadow-card" aria-label="Show part of the result">
      {TABS.map((t) => {
        const on = tab === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(t.id)}
            className={`relative flex-1 py-2 text-[13px] font-medium rounded-lg transition-colors ${on ? "text-white" : "text-mute"}`}
          >
            {on && (
              <motion.span
                layoutId="mobile-tab"
                className="absolute inset-0 rounded-lg bg-acc"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative">
              {t.label}
              {t.id === "brief" && openCount > 0 && (
                <span className={`ml-1 tabular-nums ${on ? "text-white/80" : "text-faint"}`}>{openCount}</span>
              )}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
