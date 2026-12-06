"use client";

// Behind the light sections: faint fragments of real client messages drift in the margins, and
// every few seconds one of them gets checked — it picks up its Confirmed / Unclear / Missing mark
// for a moment, then fades back. The page quietly does what the product does.

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";

type Kind = "c" | "u" | "m";

const FRAGS: [string, Kind][] = [
  ["budget 20k tak", "c"],
  ["modern sa", "u"],
  ["content?", "m"],
  ["5 pages", "c"],
  ["jaldi chahiye", "u"],
  ["revisions?", "m"],
  ["by Diwali", "c"],
  ["make it pop", "u"],
  ["hosting?", "m"],
  ["logo hai", "c"],
  ["premium sa", "u"],
  ["advance?", "m"],
  ["Insta + site", "c"],
  ["simple & minimal", "u"],
  ["source files?", "m"],
  ["3 revisions", "c"],
  ["kuch aisa", "u"],
  ["pages?", "m"],
];

const WORD: Record<Kind, string> = { c: "Confirmed", u: "Unclear", m: "Missing" };
const TONE: Record<Kind, string> = { c: "text-ok", u: "text-un", m: "text-mute" };

// Where fragments sit: in the side margins, clear of the centred headings. [side, x%, y%, size px]
// Short phrases in small type, so they fit the ~130px margin of a 1440px screen (hidden below 1280px).
const SLOTS: ["l" | "r", number, number, number][] = [
  ["l", 2, 9, 19],
  ["r", 2.5, 17, 18],
  ["l", 3, 34, 17],
  ["r", 1.5, 41, 19],
  ["l", 1.5, 58, 18],
  ["r", 3, 66, 17],
  ["l", 2.5, 82, 18],
  ["r", 2, 90, 19],
];

export function BriefField({ seed = 0 }: { seed?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { amount: 0.05 });
  const [on, setOn] = useState<number | null>(null);

  // One fragment at a time: checked for ~2.2s, then a short rest, then the next.
  useEffect(() => {
    if (!inView) return;
    let last = -1;
    let off: ReturnType<typeof setTimeout>;
    const tick = () => {
      let i = Math.floor(Math.random() * SLOTS.length);
      if (i === last) i = (i + 1) % SLOTS.length;
      last = i;
      setOn(i);
      off = setTimeout(() => setOn(null), 2200);
    };
    const first = setTimeout(tick, 700 + seed * 250);
    const loop = setInterval(tick, 3400);
    return () => {
      clearTimeout(first);
      clearTimeout(off);
      clearInterval(loop);
      setOn(null);
    };
  }, [inView, seed]);

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 hidden select-none overflow-hidden xl:block">
      {SLOTS.map(([side, x, y, size], i) => {
        const [text, kind] = FRAGS[(i * 2 + seed * 5) % FRAGS.length];
        const active = on === i;
        return (
          <span
            key={i}
            className="bf-drift absolute"
            style={{
              [side === "l" ? "left" : "right"]: `${x}%`,
              top: `${y}%`,
              animationDuration: `${16 + ((i * 7 + seed * 3) % 9)}s`,
              animationDelay: `-${(i * 3.1 + seed) % 12}s`,
            }}
          >
            <span className={`bf-frag bf-${kind} ${active ? "bf-on" : ""} relative inline-flex flex-col ${side === "r" ? "items-end" : "items-start"}`}>
              <span className="font-serif italic leading-none whitespace-nowrap text-ink" style={{ fontSize: size }}>
                <span className="bf-mark">{kind === "m" ? text : `“${text}”`}</span>
              </span>
              <span className={`bf-word mt-2 font-mono text-[10.5px] font-medium uppercase tracking-[0.14em] ${TONE[kind]}`}>{WORD[kind]}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
}
