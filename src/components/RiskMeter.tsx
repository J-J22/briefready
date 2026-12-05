import type { Review } from "@/lib/types";
import { riskView } from "./view";

const LEVEL = {
  high: { text: "text-mi", bar: "bg-mi", icon: "!" },
  medium: { text: "text-un", bar: "bg-amb", icon: "?" },
  ready: { text: "text-ok", bar: "bg-ok", icon: "✓" },
} as const;

/** How ready the brief is to quote: one line of words, a bar, and a count. */
export function RiskMeter({ review }: { review: Review | null }) {
  if (!review) {
    return (
      <div className="px-3.5 py-2.5 bg-white border-b border-line text-sm font-bold text-mute">
        Paste a request to see what&apos;s missing
      </div>
    );
  }
  const v = riskView(review);
  const s = LEVEL[v.level];
  return (
    <div className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 bg-white border-b border-line">
      <b className={`text-sm transition-colors duration-300 ${s.text}`} aria-live="polite">
        <span aria-hidden="true">{s.icon} </span>{v.text}
      </b>
      <div
        className="flex-1 max-w-[260px] h-2 bg-soft rounded overflow-hidden"
        role="meter"
        aria-label="Decisions settled"
        aria-valuemin={0}
        aria-valuemax={v.total}
        aria-valuenow={v.settled}
      >
        <i
          className={`block h-full rounded transition-[width,background-color] duration-500 ease-out ${s.bar}`}
          style={{ width: `${v.percent}%` }}
        />
      </div>
      <span className="text-[13px] text-mute">{v.settled} of {v.total} decisions settled</span>
    </div>
  );
}
