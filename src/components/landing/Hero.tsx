"use client";

// The opening: the headline writes itself in, then recedes as you scroll and the live widget
// rises in front of it.

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { Check, ChevronDown, ClipboardPaste } from "lucide-react";
import { Eyebrow, useReduced } from "../parts";
import { LiveWidget } from "../widget/LiveWidget";
import { PasteBox } from "./PasteBox";
import { SMOOTH } from "./Sheet";

const EASE = [0.22, 1, 0.36, 1] as const;

function Word({ children, i, className = "" }: { children: React.ReactNode; i: number; className?: string }) {
  return (
    <motion.span
      className={`inline-block ${className}`}
      initial={{ opacity: 0, y: "0.32em", filter: "blur(14px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.9, delay: 0.15 + i * 0.1, ease: EASE }}
    >
      {children}
    </motion.span>
  );
}

/** "Quote the work. / Not the guess." — the words rise in, "work." gets the Confirmed mark,
 *  "Not the guess." is written in from the left and "guess" gets the Unclear dotted line. */
function Headline() {
  return (
    <h1 className="isolate m-0 text-center text-[clamp(48px,12.5vw,148px)] font-semibold leading-[0.95] tracking-[-0.05em] text-white">
      <span className="sr-only">Quote the work. Not the guess.</span>
      <span aria-hidden="true">
        <Word i={0}>Quote</Word> <Word i={1}>the</Word>{" "}
        <span className="relative inline-block">
          <Word i={2}>work.</Word>
          {/* the Confirmed mark, in mint */}
          <motion.span
            className="absolute inset-x-[-0.04em] bottom-[0.02em] -z-10 h-[0.36em] origin-left rounded-[0.06em] bg-mint/25"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.7, delay: 1.05, ease: EASE }}
          />
          <motion.span
            className="absolute inset-x-[-0.04em] bottom-[0.02em] h-[0.045em] origin-left rounded-full bg-mint"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.7, delay: 1.05, ease: EASE }}
          />
        </span>
        <br />
        <motion.span
          className="relative inline-block pb-[0.08em] pr-[0.06em] font-serif font-normal italic tracking-[-0.03em]"
          initial={{ clipPath: "inset(0 100% 0 0)", opacity: 0.3 }}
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
                initial={{ scaleX: 0 }}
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
function useHeroScroll(reduce: { current: boolean }): { op: MotionValue<number>; sc: MotionValue<number>; bl: MotionValue<string>; cue: MotionValue<number>; sub: MotionValue<number> } {
  const { scrollY } = useScroll();
  const vh = () => (typeof window === "undefined" ? 900 : window.innerHeight);
  const p = useSpring(useTransform(scrollY, (y) => Math.max(0, Math.min(1, y / (vh() * 0.75)))), SMOOTH);
  return {
    op: useTransform(p, (v) => 1 - 0.91 * v),
    sc: useTransform(p, (v) => (reduce.current ? 1 : 1 - 0.08 * v)),
    bl: useTransform(p, (v) => (reduce.current ? "none" : `blur(${(8 * v).toFixed(2)}px)`)),
    cue: useTransform(scrollY, (y) => 1 - Math.max(0, Math.min(1, y / 160))),
    sub: useTransform(scrollY, (y) => 1 - Math.max(0, Math.min(1, y / 320))),
  };
}

export function Hero({ onExpand }: { onExpand: () => void }) {
  const reduce = useReduced();
  // Read inside scroll callbacks, so it must stay current after the first render.
  const reduceRef = useRef(reduce);
  useEffect(() => {
    reduceRef.current = reduce;
  }, [reduce]);
  const s = useHeroScroll(reduceRef);
  const { scrollY } = useScroll();
  const [atTop, setAtTop] = useState(true);
  useMotionValueEvent(scrollY, "change", (y) => setAtTop(y < 160));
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

  const goCheck = () => {
    document.getElementById("check")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    setTimeout(() => document.getElementById("hero-msg")?.focus({ preventScroll: true }), 500);
  };
  const toWidget = () => {
    if (window.matchMedia("(max-width: 1023px)").matches) {
      document.getElementById("try")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    }
  };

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

      {/* slide 1: the headline, held in place while the widget scrolls up over it */}
      <div className="sticky top-0 z-0 flex h-[100svh] max-h-[900px] min-h-[600px] items-center justify-center px-4 md:px-8">
        <motion.div className="-mt-10 [transform-origin:50%_45%] will-change-[transform,opacity,filter]" style={{ opacity: s.op, scale: s.sc, filter: s.bl }}>
          <Headline />
          <motion.div style={{ opacity: s.sub }}>
          <motion.p
            className="mx-auto mt-7 max-w-[560px] text-center text-[18px] leading-7 text-haze md:text-[21px] md:leading-8"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 1.35, ease: EASE }}
          >
            Paste a client’s message. See what they said, what’s missing, and what to ask before you quote.
          </motion.p>
          </motion.div>
        </motion.div>
        <motion.a
          href="#check"
          style={{ opacity: s.cue }}
          className="absolute inset-x-0 bottom-24 mx-auto w-max text-[15px] font-medium text-haze no-underline md:bottom-9"
        >
          <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.8 }} className="flex flex-col items-center gap-2">
          Scroll to try it
          <span className="grid size-[34px] place-items-center rounded-full border border-white/20 text-snow">
            <motion.span animate={{ y: [0, 3, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
              <ChevronDown className="size-[18px]" aria-hidden="true" />
            </motion.span>
          </span>
          </motion.span>
        </motion.a>
      </div>

      {/* slide 2: paste box + live widget */}
      <div id="check" ref={slide} className="relative z-10 scroll-mt-20">
        <motion.div className="mx-auto max-w-[1240px] px-4 pb-16 pt-8 [transform-origin:50%_0%] sm:px-8 md:pb-[72px]" style={{ opacity: bOp, scale: bSc, y: bY }}>
          <div className="flex flex-wrap items-center gap-12 lg:gap-16">
            <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-7">
              <Eyebrow dark>See it work</Eyebrow>
              <h2 className="m-0 max-w-[520px] text-[40px] font-semibold leading-[44px] tracking-[-0.035em] text-white [text-wrap:balance] md:text-[56px] md:leading-[60px]">
                Paste a message. <span className="text-mint">See the proof.</span>
              </h2>
              <p className="m-0 max-w-[500px] text-[18px] leading-7 text-haze md:text-[21px] md:leading-8">
                What they said, what’s missing, and what to ask before you quote.
              </p>
              <PasteBox id="hero-msg" onUse={toWidget} />
              <ul className="m-0 flex list-none flex-wrap gap-x-7 gap-y-3 p-0">
                {["No sign-up", "Nothing stored", "Hinglish ready"].map((t, i) => (
                  <motion.li
                    key={t}
                    initial={{ opacity: 0, y: 8 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true }}
                    transition={{ delay: 0.1 + i * 0.08 }}
                    className="flex items-center gap-2 text-[17px] font-medium leading-6 text-haze2"
                  >
                    <Check className="size-[18px] text-mint" aria-hidden="true" />
                    {t}
                  </motion.li>
                ))}
              </ul>
            </div>
            <motion.div
              id="try"
              className="min-w-0 max-w-[560px] flex-[1_1_460px] scroll-mt-20 max-lg:mx-auto max-lg:w-full"
              style={{ opacity: wOp, y: wY }}
            >
              <LiveWidget onExpand={onExpand} />
            </motion.div>
          </div>
        </motion.div>
      </div>

      {/* phones: one big button to the paste box, while the headline is on screen */}
      <AnimatePresence>
        {atTop && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3, ease: EASE }}
            className="fixed inset-x-0 bottom-0 z-30 flex gap-2 border-t border-white/10 bg-night/95 px-4 pb-7 pt-3 md:hidden"
          >
            <button
              type="button"
              onClick={goCheck}
              className="inline-flex h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-mint text-[16px] font-semibold text-night"
            >
              Paste a client message
              <ClipboardPaste className="size-[18px]" aria-hidden="true" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
