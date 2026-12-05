"use client";

import { ShieldCheck } from "lucide-react";
import type { Review } from "@/lib/types";
import { Card, SectionTitle } from "./bits";
import { segments } from "./view";

const MARK = {
  confirmed: { color: "#d4ecdc", label: "said clearly" },
  unclear: { color: "#f8e3bd", label: "vague" },
} as const;

/** Left pane: the client's own words (masked), with what was found highlighted.
 *  Hovering a highlight lights up its brief line, and the other way round. */
export function ClientPane({
  review, maskNote, active, onActive,
}: { review: Review; maskNote: string; active: string | null; onActive: (id: string | null) => void }) {
  let n = 0; // order of highlights, for the paint-in stagger
  return (
    <Card className="p-4 md:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <SectionTitle id="said-h">Client&apos;s words</SectionTitle>
        <span className="flex items-center gap-2.5 text-[11.5px] text-mute">
          <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-sm" style={{ background: MARK.confirmed.color }} /> said clearly</span>
          <span className="inline-flex items-center gap-1"><i className="size-2.5 rounded-sm" style={{ background: MARK.unclear.color }} /> vague</span>
        </span>
      </div>

      <p className="font-serif text-[17px] leading-[1.8] whitespace-pre-wrap break-words" aria-labelledby="said-h">
        {segments(review).map((s, k) => {
          if (s.kind === "plain") return <span key={k}>{s.text}</span>;
          const on = active === s.itemId;
          return (
            <mark
              key={`${s.itemId}:${s.text}`}
              data-item={s.itemId}
              onMouseEnter={() => onActive(s.itemId)}
              onMouseLeave={() => onActive(null)}
              className={`paint text-ink rounded-[5px] px-[3px] -mx-[1px] transition-shadow duration-200 ${on ? "shadow-[0_0_0_2px_#0f5e63]" : ""}`}
              style={{ ["--mark" as string]: MARK[s.kind].color, animationDelay: `${Math.min(n++, 8) * 60}ms` }}
            >
              {s.text}
              <span className="sr-only"> ({MARK[s.kind].label})</span>
            </mark>
          );
        })}
      </p>

      {(review.dropped.length > 0 || maskNote) && (
        <div className="mt-4 space-y-2 text-[12.5px] text-mute">
          {review.dropped.length > 0 && (
            <p className="flex gap-2 rounded-lg bg-soft px-3 py-2">
              <ShieldCheck className="size-4 shrink-0 text-acc mt-px" aria-hidden="true" />
              <span>
                <b className="text-ink font-medium">
                  {review.dropped.length} AI claim{review.dropped.length > 1 ? "s" : ""} dropped
                </b>{" "}
                because the words weren&apos;t in the message: {review.dropped.map((d) => `"${d.claim}"`).join(", ")}
              </span>
            </p>
          )}
          {maskNote && <p>{maskNote} before the check.</p>}
        </div>
      )}
    </Card>
  );
}
