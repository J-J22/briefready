"use client";

import { useEffect, useRef } from "react";
import { motion } from "motion/react";
import { AlertCircle, HelpCircle } from "lucide-react";
import { toast } from "sonner";
import type { Review } from "@/lib/types";
import { riskView } from "./view";

const LEVEL = {
  high: { text: "text-mi", bar: "#b3261e", Icon: AlertCircle },
  medium: { text: "text-un", bar: "#f0b15a", Icon: HelpCircle },
  ready: { text: "text-ok", bar: "#1f7a3f", Icon: null },
} as const;

/** A check mark that draws itself: the "Ready to quote" moment. */
function DrawnCheck() {
  return (
    <svg viewBox="0 0 24 24" className="size-5 text-ok" aria-hidden="true">
      <motion.circle
        cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="2"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, ease: "easeOut" }}
      />
      <motion.path
        d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.3, delay: 0.3, ease: "easeOut" }}
      />
    </svg>
  );
}

/** How close the brief is to quotable: words, a bar and a count. Stays in view while scrolling. */
export function RiskBar({ review }: { review: Review }) {
  const v = riskView(review);
  const s = LEVEL[v.level];
  const last = useRef(v.level);

  // Reaching "Ready to quote" after work (not on load) gets a calm confirmation.
  useEffect(() => {
    if (v.level === "ready" && last.current !== "ready") {
      toast.success("Ready to quote", { description: "Every key decision is settled. Send the readback to confirm." });
    }
    last.current = v.level;
  }, [v.level]);

  return (
    <div
      className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border bg-white px-4 py-3 shadow-card transition-colors duration-300 ${
        v.level === "ready" ? "border-ok/40 animate-ring" : "border-line"
      }`}
      key={v.level === "ready" ? "ready" : "open"}
    >
      <p className={`flex items-center gap-2 text-[15px] font-semibold ${s.text}`} aria-live="polite">
        {s.Icon ? <s.Icon className="size-5" aria-hidden="true" /> : <DrawnCheck />}
        {v.text}
      </p>
      <div
        className="flex-1 min-w-[120px] max-w-[320px] h-2 rounded-full bg-soft overflow-hidden"
        role="meter"
        aria-label="Decisions settled"
        aria-valuemin={0}
        aria-valuemax={v.total}
        aria-valuenow={v.settled}
      >
        <motion.div
          className="h-full rounded-full"
          initial={false}
          animate={{ width: `${v.percent}%`, backgroundColor: s.bar }}
          transition={{ type: "spring", stiffness: 120, damping: 20 }}
        />
      </div>
      <span className="text-[13px] text-mute tabular-nums">
        {v.settled} of {v.total} decisions settled
      </span>
    </div>
  );
}
