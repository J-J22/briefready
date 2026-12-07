"use client";

// Shared section frame and heading, and the proof section: if the client didn’t say it, it isn’t in the brief.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { Code2, MessageCircle, SearchX, BadgeCheck, Check } from "lucide-react";
import { Eyebrow, Label, Num, Provenance, Reveal, StatusChip, useStill } from "../parts";
import { BriefField } from "./BriefField";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Section({ id, tone, field = 0, children, className = "" }: { id?: string; tone: "white" | "page" | "night"; field?: number; children: ReactNode; className?: string }) {
  const bg = tone === "white" ? "bg-white" : tone === "page" ? "bg-page" : "on-dark bg-night";
  return (
    <section
      id={id}
      className={`relative scroll-mt-20 ${bg} ${className}`}
      style={{ ["--sec" as string]: tone === "white" ? "#ffffff" : tone === "page" ? "#f6f8fb" : "#070b1a" }}
    >
      {tone !== "night" && <BriefField seed={field} />}
      <div className="relative mx-auto max-w-[1240px] px-4 py-12 sm:px-8 sm:py-16 md:py-[88px]">{children}</div>
    </section>
  );
}

export function Heading({ eyebrow, title, dark = false, max = 760 }: { eyebrow: string; title: ReactNode; dark?: boolean; max?: number }) {
  return (
    // A soft clearing in the section's own colour keeps the background lanes away from the words.
    <Reveal className="relative isolate mb-8 flex flex-col items-center gap-3.5 text-center md:mb-12 md:gap-[18px] before:absolute before:-inset-x-28 before:-inset-y-12 before:-z-10 before:bg-[radial-gradient(closest-side,var(--sec)_55%,transparent)]">
      <Eyebrow dark={dark}>{eyebrow}</Eyebrow>
      <h2
        className={`m-0 text-[30px] font-semibold leading-[36px] tracking-[-0.03em] [text-wrap:balance] sm:text-[34px] sm:leading-[40px] md:text-[52px] md:leading-[58px] md:tracking-[-0.035em] ${dark ? "text-snow" : "text-ink"}`}
        style={{ maxWidth: max }}
      >
        {title}
      </h2>
    </Reveal>
  );
}

// ---------------------------------------------------------------- marquee

const PROOF_LINES = [
  { id: "p", name: "The project", quote: "website chahiye apne cafe ke liye", n: 1, by: "ai" as const, prov: "AI found, code checked" },
  { id: "b", name: "Budget", quote: "budget 20k tak", n: 3, by: "code" as const, prov: "Found by code" },
];

export function Proof() {
  const still = useStill();
  const [active, setActive] = useState<string>("b");
  const [droppedNow, setDropped] = useState(false);
  const dropped = droppedNow || still;
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  useEffect(() => {
    if (!inView) return;
    const t = setTimeout(() => setDropped(true), 900);
    return () => clearTimeout(t);
  }, [inView]);

  const mark = (id: string, text: string, n: number, kind: "c" | "u") => {
    const on = active === id;
    return (
      <span className="whitespace-nowrap">
        <button
          type="button"
          onMouseEnter={() => kind === "c" && setActive(id)}
          onFocus={() => kind === "c" && setActive(id)}
          onClick={() => kind === "c" && setActive(id)}
          className={`hx whitespace-normal ${kind === "c" ? "hx-c" : "hx-u"} cursor-pointer transition-[outline-color] ${on ? "outline-2 outline-offset-2 outline-okline [outline-style:solid]" : "outline-0"}`}
          style={{ font: "inherit" }}
        >
          {text}
        </button>
        <Num n={n} kind={kind === "c" ? "confirmed" : "unclear"} />
      </span>
    );
  };

  return (
    <section id="proof" className="on-dark relative scroll-mt-20 overflow-hidden bg-night">
      <div aria-hidden="true" className="absolute inset-0" style={{ background: "radial-gradient(40% 50% at 85% 40%,rgba(52,211,153,.10),transparent 70%)" }} />
      <div className="relative mx-auto max-w-[1240px] px-4 py-16 sm:px-8 md:py-24">
        <div className="flex flex-wrap items-center gap-12 lg:gap-[72px]">
          <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-[26px]">
            <Reveal><Eyebrow dark>Proof by quote</Eyebrow></Reveal>
            <Reveal delay={0.05}>
              <h2 className="m-0 max-w-[560px] text-[34px] font-semibold leading-[40px] tracking-[-0.035em] text-snow [text-wrap:balance] md:text-[52px] md:leading-[58px]">
                If the client didn’t say it, <span className="font-serif font-normal italic tracking-[-0.01em] text-mint">it isn’t in the brief.</span>
              </h2>
            </Reveal>
            <ol className="m-0 flex list-none flex-col gap-4 p-0 pt-1.5">
              {[
                { Icon: MessageCircle, t: "Claude proposes" },
                { Icon: Code2, t: "Code checks every quote" },
                { Icon: BadgeCheck, t: "You see the proof" },
              ].map(({ Icon, t }, i) => (
                <motion.li
                  key={`${t}${still}`}
                  initial={still ? false : { opacity: 0, x: -14 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, amount: 1 }}
                  transition={{ delay: 0.15 + i * 0.25, duration: 0.5, ease: EASE }}
                  className="relative flex items-center gap-3"
                >
                  <span className="grid size-11 flex-none place-items-center rounded-[14px] bg-mint/12 text-mint"><Icon className="size-[21px]" aria-hidden="true" /></span>
                  <span className="text-[19px] font-medium leading-[26px] text-white">{t}</span>
                  {i < 2 && (
                    <motion.span
                      aria-hidden="true"
                      className="absolute left-[21px] top-11 h-4 w-0.5 origin-top bg-mint/40"
                      initial={still ? false : { scaleY: 0 }}
                      whileInView={{ scaleY: 1 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.35 + i * 0.25, duration: 0.3 }}
                    />
                  )}
                </motion.li>
              ))}
            </ol>
          </div>

          <div ref={ref} className="min-w-0 flex-[1_1_480px]">
            <Reveal className="overflow-hidden rounded-[22px] bg-white text-ink shadow-[0_40px_80px_-30px_rgba(0,0,0,.7)]">
              <div className="p-5">
                <Label>Client’s message</Label>
                <p className="m-0 mt-2.5 font-serif text-[18px] leading-[30px] sm:text-[20px] sm:leading-[33px] md:text-[22px] md:leading-[35px]">
                  bhai ek {mark("p", "website chahiye apne cafe ke liye", 1, "c")}, {mark("u", "modern sa", 2, "u")}, menu aur photos daalne hai, {mark("b", "budget 20k tak", 3, "c")}…
                </p>
              </div>
              {PROOF_LINES.map((l) => {
                const on = active === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    onMouseEnter={() => setActive(l.id)}
                    onFocus={() => setActive(l.id)}
                    onClick={() => setActive(l.id)}
                    className={`flex w-full flex-col gap-2 border-t border-line px-5 py-3.5 text-left transition-[background-color,box-shadow] duration-200 ${
                      on ? "bg-[#ECFDF3] shadow-[inset_0_0_0_2px_#079455]" : "bg-white"
                    }`}
                  >
                    <span className="flex w-full flex-wrap items-center gap-2.5">
                      <StatusChip kind="confirmed" />
                      <span className="text-[17px] font-semibold leading-[22px]">{l.name}</span>
                      <span className="ml-auto max-[420px]:hidden"><Provenance by={l.by} text={l.prov} /></span>
                    </span>
                    <span className="flex min-w-0 items-baseline gap-2.5">
                      <Label className="w-11 flex-none !text-[11px] !tracking-[0.06em]">Proof</Label>
                      <span className="min-w-0 font-serif text-[16px] italic leading-6">
                        <span className="hx hx-c">“{l.quote}”</span>
                        <Num n={l.n} kind="confirmed" />
                      </span>
                    </span>
                    {/* phones: who found it goes under the proof, not on a line of its own */}
                    <span className="hidden pl-[54px] max-[420px]:block"><Provenance by={l.by} text={l.prov} /></span>
                  </button>
                );
              })}
              <div className="flex items-center gap-3 border-t border-line bg-soft px-5 py-4">
                <SearchX className="size-5 flex-none text-body" aria-hidden="true" />
                <span className="text-[16px] font-medium leading-[23px] text-ink">
                  <span className="relative text-mute">
                    Online ordering
                    <motion.span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-1/2 h-[1.5px] origin-left bg-mute"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: dropped ? 1 : 0 }}
                      transition={{ duration: 0.5, ease: EASE }}
                    />
                  </span>{" "}
                  <AnimatePresence>
                    {dropped && (
                      <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.35 }}>
                        dropped: not in the message
                      </motion.span>
                    )}
                  </AnimatePresence>
                </span>
              </div>
            </Reveal>
            <p className="m-0 mt-3 flex items-center gap-1.5 text-[14px] text-haze">
              <Check className="size-4 text-mint" aria-hidden="true" /> Hover or tap a point to see its words in the message.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

