"use client";

// The opening: the headline writes itself in over the paste box (pasting opens /check), then
// recedes as you scroll and the live widget rises in front of it.

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { motion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { ArrowRight, Check, Play } from "lucide-react";
import { useCheck } from "../check/CheckProvider";
import { useHandoff } from "../check/HandoffProvider";
import { Eyebrow, useReduced, useStill } from "../parts";
import { LiveWidget } from "../widget/LiveWidget";
import { PasteBox } from "./PasteBox";
import { SMOOTH } from "./Sheet";

const EASE = [0.22, 1, 0.36, 1] as const;

function Word({ children, i, intro, className = "" }: { children: React.ReactNode; i: number; intro: boolean; className?: string }) {
  return (
    <motion.span
      className={`inline-block ${className}`}
      initial={intro && { opacity: 0, y: "0.32em", filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.9, delay: 0.15 + i * 0.1, ease: EASE }}
    >
      {children}
    </motion.span>
  );
}

/** "Quote the work. / Not the guess." — the words rise in, "work." gets the Confirmed mark,
 *  "Not the guess." is written in from the left and "guess" gets the Unclear dotted line. */
function Headline({ intro }: { intro: boolean }) {
  return (
    <h1 className="isolate m-0 text-center text-[clamp(44px,min(9.5vw,12svh),120px)] font-semibold leading-[0.95] tracking-[-0.05em] text-white">
      <span className="sr-only">Quote the work. Not the guess.</span>
      <span aria-hidden="true">
        <Word i={0} intro={intro}>Quote</Word> <Word i={1} intro={intro}>the</Word>{" "}
        <span className="relative inline-block">
          <Word i={2} intro={intro}>work.</Word>
          {/* the Confirmed mark, in mint */}
          <motion.span
            className="absolute inset-x-[-0.04em] bottom-[0.02em] -z-10 h-[0.36em] origin-left rounded-[0.06em] bg-mint/25"
            initial={intro && { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.7, delay: 1.05, ease: EASE }}
          />
          <motion.span
            className="absolute inset-x-[-0.04em] bottom-[0.02em] h-[0.045em] origin-left rounded-full bg-mint"
            initial={intro && { scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.7, delay: 1.05, ease: EASE }}
          />
        </span>
        <br />
        <motion.span
          className="relative inline-block pb-[0.08em] pr-[0.06em] font-serif font-normal italic tracking-[-0.03em]"
          initial={intro && { clipPath: "inset(0 100% 0 0)", opacity: 0.3 }}
          animate={{ clipPath: "inset(0 0% 0 0)", opacity: 1 }}
          transition={{ duration: 1.1, delay: 0.55, ease: [0.65, 0, 0.35, 1] }}
        >
          <span className="animate-sheen bg-[linear-gradient(90deg,#34D399_0%,#6EE7B7_30%,#A5B4FC_60%,#6EE7B7_80%,#34D399_100%)] bg-[length:200%_100%] bg-clip-text text-transparent">
            Not the{" "}
            {/* its own gradient: a positioned child doesn't get the parent's clipped background */}
            <span className="relative animate-sheen bg-[linear-gradient(90deg,#34D399_0%,#6EE7B7_30%,#A5B4FC_60%,#6EE7B7_80%,#34D399_100%)] bg-[length:200%_100%] bg-clip-text text-transparent">
              guess.
              {/* the Unclear dotted line */}
              <motion.span
                className="absolute inset-x-[0.02em] bottom-[0.06em] h-[0.05em] origin-left"
                style={{ backgroundImage: "repeating-linear-gradient(90deg,#FDB022 0 0.09em,transparent 0.09em 0.18em)" }}
                initial={intro && { scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ duration: 0.6, delay: 1.6, ease: EASE }}
              />
            </span>
          </span>
        </motion.span>
      </span>
    </h1>
  );
}

/** Scroll-linked values for the headline. With reduced motion it only fades (no zoom or blur). */
function useHeroScroll(reduce: { current: boolean }): { op: MotionValue<number>; sc: MotionValue<number>; bl: MotionValue<string>; sub: MotionValue<number> } {
  const { scrollY } = useScroll();
  const vh = () => (typeof window === "undefined" ? 900 : window.innerHeight);
  const p = useSpring(useTransform(scrollY, (y) => Math.max(0, Math.min(1, y / (vh() * 0.75)))), SMOOTH);
  return {
    op: useTransform(p, (v) => 1 - 0.91 * v),
    sc: useTransform(p, (v) => (reduce.current ? 1 : 1 - 0.08 * v)),
    bl: useTransform(p, (v) => (reduce.current ? "none" : `blur(${(8 * v).toFixed(2)}px)`)),
    sub: useTransform(scrollY, (y) => 1 - Math.max(0, Math.min(1, y / 320))),
  };
}

/** The headline writes itself in on the first visit only. Coming back from /check it's already
 *  there, so the message box can glide home and stay put. (Next hides the page instead of removing
 *  it, and Motion would replay the intro; the new key after hiding stops that.) */
function useIntro(): boolean {
  const [intro, setIntro] = useState(() => typeof window === "undefined" || window.location.pathname !== "/check");
  useLayoutEffect(() => () => setIntro(false), []);
  return intro;
}

const TRUST = ["No sign-up needed", "Private by default", "Hinglish ready"];

export function Hero() {
  const handoff = useHandoff();
  const intro = useIntro();
  const [draft, setDraft] = useState("");
  const still = useStill();
  const c = useCheck();
  const reduce = useReduced();
  // Read inside scroll callbacks, so it must stay current after the first render.
  const reduceRef = useRef(reduce);
  useEffect(() => {
    reduceRef.current = reduce;
  }, [reduce]);
  // On a phone the paste box is the page: don't hold it back for the headline. (Only timing, so
  // the server's HTML is the same.)
  const early = typeof window !== "undefined" && window.innerWidth < 640;
  const s = useHeroScroll(reduceRef);
  const slide = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: slide, offset: ["start end", "start 0.3"] });
  const rise = useSpring(scrollYProgress, SMOOTH);
  const wOp = useTransform(rise, [0, 0.55, 1], [0, 0.6, 1]);
  const wY = useTransform(rise, (v) => (reduceRef.current ? 0 : 48 * (1 - v)));
  // As the light sheet below comes up, this slide steps back into the dark: it dims, and (with
  // full motion) shrinks a little and drifts up, so the sheet reads as laid on top of it.
  const { scrollYProgress: leave } = useScroll({ target: slide, offset: ["end 0.6", "end 0"] });
  const back = useSpring(leave, SMOOTH);
  const bOp = useTransform(back, [0, 1], [1, 0.3]);
  const bSc = useTransform(back, (v) => (reduceRef.current ? 1 : 1 - 0.07 * v));
  const bY = useTransform(back, (v) => (reduceRef.current ? 0 : -40 * v));

  // The widget's check, answers included, carries over to /check.
  const openFull = () => handoff.go(c.current());

  return (
    <section id="top" aria-label="Quote the work. Not the guess." className="on-dark relative bg-[linear-gradient(180deg,#070B1A_0%,#0A1126_100%)]">
      {/* backdrop: a faint grid and two slow-drifting glows */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute inset-0 bg-[size:40px_40px] md:bg-[size:64px_64px]"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px)",
            maskImage: "radial-gradient(ellipse 70% 55% at 50% 35%,#000 20%,transparent 75%)",
            WebkitMaskImage: "radial-gradient(ellipse 70% 55% at 50% 35%,#000 20%,transparent 75%)",
          }}
        />
        <motion.div
          className="absolute -inset-[10%]"
          style={{ background: "radial-gradient(32% 32% at 70% 28%,rgba(52,211,153,.16),transparent 70%)" }}
          animate={{ x: ["0%", "-4%", "0%"], y: ["0%", "3%", "0%"] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="absolute -inset-[10%]"
          style={{ background: "radial-gradient(36% 36% at 22% 18%,rgba(129,140,248,.22),transparent 70%)" }}
          animate={{ x: ["0%", "5%", "0%"], y: ["0%", "-3%", "0%"] }}
          transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
        />
      </div>

      {/* slide 1: the headline and the paste box, held in place while the widget scrolls up over it */}
      <div className="sticky top-0 z-0 flex h-[100svh] max-h-[900px] min-h-[600px] items-center justify-center px-4 pt-16 md:px-8 md:pt-20">
        <motion.div key={intro ? "intro" : "back"} className="w-full max-w-[1000px] [transform-origin:50%_45%] will-change-[transform,opacity,filter]" style={{ opacity: s.op, scale: s.sc, filter: s.bl }}>
          <Headline intro={intro} />
          <motion.div style={{ opacity: s.sub }}>
            <motion.p
              className="mx-auto mt-6 max-w-[560px] text-center text-[18px] leading-7 text-haze md:text-[21px] md:leading-8"
              initial={intro && { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, delay: early ? 0.1 : 1.1, ease: EASE }}
            >
              Paste a client’s message. See what they said, what’s missing, and what to ask before you quote.
            </motion.p>
            <motion.div
              className="mx-auto mt-8 max-w-[640px]"
              initial={intro && { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: early ? 0.5 : 0.7, delay: early ? 0.15 : 1.3, ease: EASE }}
            >
              <PasteBox id="hero-msg" value={draft} setValue={setDraft} />
              {/* one row on wide screens, so a short laptop still shows all of it */}
              <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-5">
                <ul className="m-0 flex list-none flex-wrap gap-x-7 gap-y-2 p-0 md:gap-x-4">
                  {TRUST.map((t) => (
                    <li key={t} className="flex items-center gap-2 text-[16px] font-medium leading-6 text-haze2 md:gap-1.5 md:text-[15px]">
                      <Check className="size-[18px] text-mint" aria-hidden="true" />
                      {t}
                    </li>
                  ))}
                </ul>
                {/* a server page, not a Next page: a plain link */}
                <a
                  href="/demo"
                  className="inline-flex h-12 w-max items-center gap-2 rounded-xl border border-white/20 px-5 text-[16px] font-semibold text-white no-underline transition-colors hover:bg-white/10 md:h-6 md:gap-1.5 md:rounded md:border-0 md:px-0 md:text-[15px] md:text-mint md:hover:bg-transparent md:hover:underline"
                >
                  <Play className="size-[17px] text-mint" aria-hidden="true" />
                  Watch the whole journey
                </a>
              </div>
            </motion.div>
          </motion.div>
        </motion.div>
      </div>

      {/* slide 2: the live widget, the real checker on an example */}
      <div id="try" ref={slide} className="relative z-10 scroll-mt-20">
        <motion.div className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 [transform-origin:50%_0%] sm:px-8 md:pb-[72px]" style={{ opacity: bOp, scale: bSc, y: bY }}>
          <div className="flex flex-wrap items-center gap-12 lg:gap-16">
            <div className="flex min-w-0 flex-[1_1_400px] flex-col gap-6">
              <Eyebrow dark>See it work</Eyebrow>
              <h2 className="m-0 max-w-[520px] text-[40px] font-semibold leading-[44px] tracking-[-0.035em] text-white [text-wrap:balance] md:text-[56px] md:leading-[60px]">
                Tap a point. <span className="text-mint">See their words.</span>
              </h2>
              <p className="m-0 max-w-[460px] text-[18px] leading-7 text-haze md:text-[20px] md:leading-8">
                The real checker, running on an example.
              </p>
              <button
                type="button"
                onClick={openFull}
                className="group inline-flex h-12 w-max items-center gap-2 rounded-xl border border-white/20 px-5 text-[16px] font-semibold text-white transition-colors hover:bg-white/10"
              >
                Open the full check
                <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </div>
            <motion.div
              className="min-w-0 max-w-[560px] flex-[1_1_460px] max-lg:mx-auto max-lg:w-full"
              key={still ? "still" : "moving"} // remount: Motion keeps styles it already set
              style={still ? undefined : { opacity: wOp, y: wY }}
            >
              <LiveWidget onExpand={openFull} />
            </motion.div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
