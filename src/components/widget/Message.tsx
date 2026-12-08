"use client";

// The client's words (masked), with what was found highlighted and numbered.
// Hovering a highlight lights up its brief line, and the other way round; tapping opens the line.

import type { Review } from "@/lib/types";
import { Num } from "../parts";
import { segments } from "../view";

export function Message({
  review, nums, active, onActive, onPick, className = "",
}: {
  review: Review;
  nums: Map<string, number>;
  active?: string | null;
  onActive?: (id: string | null) => void;
  onPick?: (id: string) => void;
  className?: string;
}) {
  let n = 0; // order of highlights, for the paint-in stagger
  return (
    <p className={`m-0 whitespace-pre-wrap break-words font-serif text-ink [text-wrap:pretty] ${className}`}>
      &ldquo;
      {segments(review).map((s, k) => {
        if (s.kind === "plain") return <span key={k}>{s.text}</span>;
        const kind = s.kind === "confirmed" ? "confirmed" : "unclear";
        const on = active === s.itemId;
        return (
          <span key={`${s.itemId}:${s.text}`} className="whitespace-nowrap">
            {/* Not a <button>: those don't wrap inside a sentence. */}
            <span
              role="button"
              tabIndex={onPick ? 0 : -1}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                onPick?.(s.itemId);
              }}
              data-item={s.itemId}
              onMouseEnter={() => onActive?.(s.itemId)}
              onMouseLeave={() => onActive?.(null)}
              onFocus={() => onActive?.(s.itemId)}
              onBlur={() => onActive?.(null)}
              onClick={() => onPick?.(s.itemId)}
              className={`hx hx-paint ${kind === "confirmed" ? "hx-c" : "hx-u"} ${on ? "hx-on" : ""} cursor-pointer whitespace-normal text-left text-inherit`}
              style={{ animationDelay: `${Math.min(n++, 8) * 70 + 120}ms`, font: "inherit" }}
            >
              {s.text}
              <span className="sr-only"> ({kind === "confirmed" ? "said clearly" : "vague"}; open this point)</span>
            </span>
            {nums.has(s.itemId) && <Num n={nums.get(s.itemId)!} kind={kind} />}
          </span>
        );
      })}
      &rdquo;
    </p>
  );
}

/** A short window of the source text around a quote, for the line page ("…words around it…"). */
export function around(source: string, start: number, end: number, pad = 48) {
  const a = Math.max(0, start - pad);
  const b = Math.min(source.length, end + pad);
  return {
    before: (a > 0 ? "…" : "") + source.slice(a, start),
    hit: source.slice(start, end),
    after: source.slice(end, b) + (b < source.length ? "…" : ""),
  };
}
