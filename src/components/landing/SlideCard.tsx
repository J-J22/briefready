"use client";

// A card with two pages: tap the card's button and the second page slides in inside it.

import { useState, type ReactNode } from "react";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { StackView } from "../widget/Stack";

export function SlideCard({
  front, back, next = "See the fix", className = "", dark = false,
}: { front: ReactNode; back: ReactNode; next?: string; className?: string; dark?: boolean }) {
  const [flipped, setFlipped] = useState(false);
  const btn = `group inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] font-semibold transition-colors ${
    dark ? "bg-white/10 text-white hover:bg-white/15" : "bg-soft2 text-ink hover:bg-[#e4e9f0]"
  }`;
  return (
    <div className={`overflow-hidden ${className}`}>
      <StackView id={flipped ? "back" : "front"} dir={flipped ? 1 : -1} className={dark ? "[&>div]:bg-night2" : ""}>
        <div className="flex flex-col">
          {flipped ? back : front}
          <div className="px-[26px] pb-7">
            <button type="button" onClick={() => setFlipped((f) => !f)} className={btn} aria-expanded={flipped}>
              {flipped ? (
                <>
                  <ChevronLeft className="size-4 transition-transform group-hover:-translate-x-0.5" aria-hidden="true" /> Back
                </>
              ) : (
                <>
                  {next} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </>
              )}
            </button>
          </div>
        </div>
      </StackView>
    </div>
  );
}
