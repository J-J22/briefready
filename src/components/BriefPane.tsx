import type { Review } from "@/lib/types";
import { briefGroups, type BriefLine } from "./view";

const CHIP: Record<string, string> = {
  Confirmed: "bg-okb text-ok",
  "From reply": "bg-okb text-ok",
  "By you": "bg-youb text-you",
  Unclear: "bg-unb text-un",
  Missing: "bg-mib text-mi",
};

/** Right pane: the reverse brief, grouped by what to do next. */
export function BriefPane({ review }: { review: Review | null }) {
  return (
    <section className="bg-white border border-line rounded-[10px] p-3.5 min-h-[200px]" aria-labelledby="brief-h">
      <h2 id="brief-h" className="mb-1 text-[11px] tracking-widest uppercase text-mute font-semibold">
        Reverse brief
      </h2>
      {!review ? (
        <p className="text-sm text-[#7a8089] mt-2">
          The brief appears here: what the client said, what&apos;s vague, and the decisions still missing.
        </p>
      ) : (
        briefGroups(review).map((g) => (
          <div key={g.title}>
            <h3 className="mt-3 mb-1 text-[11px] tracking-widest uppercase text-mute font-bold">{g.title}</h3>
            <ul>
              {g.lines.map((l) => (
                <Line key={l.item.id} line={l} />
              ))}
            </ul>
          </div>
        ))
      )}
    </section>
  );
}

function Line({ line: l }: { line: BriefLine }) {
  return (
    <li
      id={`line-${l.item.id}`}
      className="grid grid-cols-[104px_1fr] gap-2.5 items-start px-1.5 py-2 rounded-lg transition-colors duration-200 hover:bg-glow"
    >
      <span className={`inline-flex justify-self-start items-center gap-1 text-[11.5px] font-bold px-2 py-0.5 rounded-[10px] whitespace-nowrap ${CHIP[l.statusText]}`}>
        <span aria-hidden="true">{l.icon}</span> {l.statusText}
      </span>
      <div className="min-w-0">
        {l.name && <div className="text-xs font-semibold text-mute">{l.name}</div>}
        <div className={l.open && l.item.slot ? "font-mono text-[12.5px] text-mute" : ""}>{l.text}</div>
        {l.item.why && <div className="text-xs text-un mt-0.5">{l.item.why}</div>}
        {l.item.quote?.source === "reply" && (
          <div className="text-xs text-mute italic mt-0.5">reply: &ldquo;{l.item.quote.text}&rdquo;</div>
        )}
        {l.item.label === "confirmed" && <div className="text-[11px] text-mute mt-0.5">{l.provenance}</div>}
      </div>
    </li>
  );
}
