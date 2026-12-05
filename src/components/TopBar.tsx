import type { Review } from "@/lib/types";
import { projectTypeLabel } from "./view";

/** Logo, how this result was made (rules or Claude), and the project type. */
export function TopBar({ review }: { review: Review | null }) {
  const mode = !review
    ? { text: "Waiting for a request", cls: "bg-soft text-mute" }
    : review.mode === "claude"
      ? { text: "Checked with Claude", cls: "bg-aib text-ai" }
      : { text: "Quick check · rules only", cls: "bg-unb text-un" };

  return (
    <header className="flex flex-wrap items-center gap-2.5 px-3.5 py-2.5 bg-white border-b border-line">
      <h1 className="text-base font-extrabold text-acc mr-1.5">BriefReady</h1>
      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-xl ${mode.cls}`} aria-live="polite">
        {mode.text}
      </span>
      {review && (
        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-xl bg-acc2 text-acc">
          Project: {projectTypeLabel(review)}
        </span>
      )}
    </header>
  );
}
