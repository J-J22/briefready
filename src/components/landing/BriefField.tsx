"use client";

// Behind every light section: faint lanes of real client-message phrases glide sideways, each with
// the mark BriefReady would give it (Confirmed / Unclear / Missing). The page is quietly made of
// the thing the product reads. Lanes alternate direction and speed; they pause when off screen.
// Reduced motion: they keep gliding, at half speed (same rule as the "Sound familiar?" strip).

import { useRef } from "react";
import { useInView } from "motion/react";

type Kind = "c" | "u" | "m";
type Phrase = [string, Kind];

const PHRASES: Phrase[] = [
  ["website chahiye", "c"],
  ["modern sa", "u"],
  ["revisions?", "m"],
  ["budget 20k tak", "c"],
  ["jaldi chahiye", "u"],
  ["who writes the text?", "m"],
  ["5 pages", "c"],
  ["make it pop", "u"],
  ["hosting?", "m"],
  ["by Diwali", "c"],
  ["thoda premium feel", "u"],
  ["advance payment?", "m"],
  ["logo already hai", "c"],
  ["simple & minimal", "u"],
  ["source files?", "m"],
  ["Instagram + website", "c"],
  ["kuch aisa", "u"],
  ["how many pages?", "m"],
];

const WORD: Record<Kind, string> = { c: "Confirmed", u: "Unclear", m: "Missing" };
const LANES = 5;

function lane(n: number): Phrase[] {
  // Every lane starts at a different phrase, so no two rows line up.
  const start = (n * 7) % PHRASES.length;
  return [...PHRASES.slice(start), ...PHRASES.slice(0, start)].slice(0, 9);
}

function Strip({ items, hidden }: { items: Phrase[]; hidden?: boolean }) {
  return (
    <div className="flex flex-none items-baseline gap-16 pr-16" aria-hidden={hidden || undefined}>
      {items.map(([text, kind]) => (
        <span key={text} className="flex flex-none items-baseline gap-3 whitespace-nowrap">
          <span className={`bf-mark bf-${kind} font-serif italic`}>{kind === "m" ? text : `“${text}”`}</span>
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em]">{WORD[kind]}</span>
        </span>
      ))}
    </div>
  );
}

export function BriefField({ seed = 0 }: { seed?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const run = useInView(ref, { margin: "200px 0px 200px 0px" });

  return (
    <div ref={ref} aria-hidden="true" data-run={run} className="bf-field pointer-events-none absolute inset-0 select-none overflow-hidden">
      <div className="absolute inset-0 flex flex-col justify-around py-6">
        {Array.from({ length: LANES }, (_, i) => {
          const items = lane(i + seed * 2);
          return (
            <div
              key={i}
              className="bf-lane flex w-max"
              style={{
                // 95–155s per loop: slow enough to read as texture, not as content.
                ["--d" as string]: `${95 + ((i * 23 + seed * 11) % 61)}`,
                animationDirection: (i + seed) % 2 ? "reverse" : "normal",
                animationDelay: `-${(i * 17 + seed * 9) % 60}s`,
              }}
            >
              <Strip items={items} />
              <Strip items={items} hidden />
            </div>
          );
        })}
      </div>
    </div>
  );
}
