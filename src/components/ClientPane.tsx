import type { Review } from "@/lib/types";
import { segments } from "./view";

const MARK = {
  confirmed: { cls: "bg-okb", label: "said clearly" },
  unclear: { cls: "bg-unb", label: "vague" },
} as const;

/** Left pane: the client's own words (masked), with what was found highlighted. */
export function ClientPane({ review, maskNote }: { review: Review | null; maskNote: string }) {
  return (
    <section className="bg-white border border-line rounded-[10px] p-3.5 min-h-[200px]" aria-labelledby="said-h">
      <h2 id="said-h" className="mb-2.5 text-[11px] tracking-widest uppercase text-mute font-semibold">
        Client&apos;s words (masked)
      </h2>

      {!review ? (
        <p className="text-sm text-[#7a8089]">
          Your client&apos;s message appears here with highlights:
          <br />
          <span className="bg-okb px-1 rounded">✓ green</span> = said clearly ·{" "}
          <span className="bg-unb px-1 rounded">? amber</span> = vague.
        </p>
      ) : (
        <p className="font-serif text-[17px] leading-[1.75] whitespace-pre-wrap break-words">
          {segments(review).map((s, k) =>
            s.kind === "plain" ? (
              <span key={k}>{s.text}</span>
            ) : (
              <mark key={k} data-item={s.itemId} title={MARK[s.kind].label} className={`${MARK[s.kind].cls} text-ink rounded px-0.5`}>
                {s.text}
                <span className="sr-only"> ({MARK[s.kind].label})</span>
              </mark>
            ),
          )}
        </p>
      )}

      {review && review.dropped.length > 0 && (
        <p className="mt-2.5 text-[12.5px] bg-soft rounded-lg px-2.5 py-2 text-mute">
          <b>
            {review.dropped.length} AI claim{review.dropped.length > 1 ? "s" : ""} dropped
          </b>{" "}
          by the quote check (not found in the client&apos;s words):{" "}
          {review.dropped.map((d) => `"${d.claim}"`).join(", ")}
        </p>
      )}
      {maskNote && <p className="mt-2.5 text-[12.5px] text-mute">🔒 {maskNote} before checking.</p>}
    </section>
  );
}
