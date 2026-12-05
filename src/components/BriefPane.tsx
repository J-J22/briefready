"use client";

import { useState, type FormEvent } from "react";
import { LayoutGroup, motion } from "motion/react";
import { ChevronDown, Plus } from "lucide-react";
import type { ProjectType, Review, SlotId } from "@/lib/types";
import { PROJECT_TYPES } from "@/lib/engine/projectTypes";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card, SectionTitle, StatusChip } from "./bits";
import { briefGroups, projectTypeLabel, type BriefLine } from "./view";

const EASE = [0.2, 0.7, 0.2, 1] as const;

/** Right pane: the reverse brief, grouped by what to do next. Open decisions can be answered
 *  with a tap; the line then glides into "Confirmed by you". */
export function BriefPane({
  review, active, onActive, onAnswer, onType,
}: {
  review: Review;
  active: string | null;
  onActive: (id: string | null) => void;
  onAnswer: (slot: SlotId, value: string, name: string) => void;
  onType: (t: ProjectType) => void;
}) {
  let n = 0;
  return (
    <Card className="p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <SectionTitle id="brief-h">Brief</SectionTitle>
        <TypeMenu value={review.projectType} label={projectTypeLabel(review)} onChange={onType} />
      </div>
      <LayoutGroup>
        {briefGroups(review).map((g) => (
          <section key={g.title} aria-label={g.title}>
            <motion.h3 layout="position" className="mt-4 mb-1 text-[12px] font-semibold text-mute">
              {g.title}
            </motion.h3>
            <ul>
              {g.lines.map((l) => (
                <Line key={l.item.id} line={l} index={n++} active={active} onActive={onActive} onAnswer={onAnswer} />
              ))}
            </ul>
          </section>
        ))}
      </LayoutGroup>
    </Card>
  );
}

function Line({
  line: l, index, active, onActive, onAnswer,
}: {
  line: BriefLine;
  index: number;
  active: string | null;
  onActive: (id: string | null) => void;
  onAnswer: (slot: SlotId, value: string, name: string) => void;
}) {
  const [typing, setTyping] = useState(false);
  const [own, setOwn] = useState("");
  const quote = l.item.quote && l.item.quote.source !== "user" ? l.item.quote : null;
  const lit = active === l.item.id && quote;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!own.trim() || !l.item.slot) return;
    onAnswer(l.item.slot, own.trim(), l.name);
    setOwn("");
    setTyping(false);
  };

  return (
    <motion.li
      layout="position"
      layoutId={l.item.id}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: EASE, delay: Math.min(index, 12) * 0.025, layout: { duration: 0.38, ease: EASE } }}
      onMouseEnter={() => quote && onActive(l.item.id)}
      onMouseLeave={() => quote && onActive(null)}
      className={`grid grid-cols-1 gap-1.5 sm:grid-cols-[108px_1fr] sm:gap-3 items-start px-2 py-2.5 -mx-2 rounded-xl transition-colors duration-200 ${
        lit ? "bg-glow" : "hover:bg-soft/70"
      }`}
    >
      <StatusChip line={l} />
      <div className="min-w-0">
        {l.name && <p className="text-[14px] font-medium text-ink leading-snug">{l.name}</p>}
        {l.open && l.item.slot ? (
          <p className="text-[13px] text-mute">To be confirmed: {l.desc}</p>
        ) : (
          <p className={l.name ? "text-[14px] text-ink" : "text-[14px] font-medium text-ink"}>{l.text}</p>
        )}
        {l.item.why && <p className="text-[12.5px] text-un mt-0.5">{l.item.why}</p>}
        {quote && (
          <p className="mt-1 text-[12.5px] text-mute">
            <span className="text-faint">{quote.source === "reply" ? "Reply: " : "Client: "}</span>
            <span className="font-serif italic">&ldquo;{quote.text}&rdquo;</span>
            {l.status === "confirmed" && <span className="text-faint"> · {l.provenance}</span>}
          </p>
        )}

        {l.open && l.item.slot && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {l.options.map((o) => (
              <motion.button
                key={o}
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={() => onAnswer(l.item.slot as SlotId, o, l.name)}
                className="rounded-full border border-acc/30 bg-white px-2.5 py-1 text-[12.5px] text-acc transition-colors duration-150 hover:bg-acc hover:text-white hover:border-acc"
              >
                {o}
              </motion.button>
            ))}
            {typing ? (
              <form onSubmit={submit} className="flex items-center gap-1.5">
                <label className="sr-only" htmlFor={`own-${l.item.id}`}>Your answer for {l.name}</label>
                <input
                  id={`own-${l.item.id}`}
                  autoFocus
                  value={own}
                  onChange={(e) => setOwn(e.target.value)}
                  onKeyDown={(e) => e.key === "Escape" && setTyping(false)}
                  placeholder="Type your answer"
                  className="w-44 rounded-full border border-input bg-white px-3 py-1 text-[12.5px] outline-none focus:border-acc"
                />
                <button type="submit" className="rounded-full bg-acc px-2.5 py-1 text-[12.5px] text-white">Add</button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setTyping(true)}
                className="inline-flex items-center gap-0.5 rounded-full border border-dashed border-line px-2.5 py-1 text-[12.5px] text-mute hover:text-ink hover:border-mute transition-colors"
              >
                <Plus className="size-3.5" aria-hidden="true" /> Other
              </button>
            )}
          </div>
        )}
      </div>
    </motion.li>
  );
}

function TypeMenu({ value, label, onChange }: { value: ProjectType; label: string; onChange: (t: ProjectType) => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="inline-flex items-center gap-1 rounded-full border border-line bg-soft px-2.5 py-1 text-[12.5px] text-ink hover:bg-acc2 transition-colors">
        <span className="text-mute">Project:</span> {label}
        <ChevronDown className="size-3.5 text-mute" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuLabel className="text-xs text-mute font-normal">Detected from the message. Change it if it&apos;s wrong.</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={value} onValueChange={(v) => onChange(v as ProjectType)}>
          {(Object.keys(PROJECT_TYPES) as ProjectType[]).map((t) => (
            <DropdownMenuRadioItem key={t} value={t}>{PROJECT_TYPES[t].label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
