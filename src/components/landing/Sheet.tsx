"use client";

// Dark to light: the light sections rise like a sheet of paper laid over the night background.
// As it comes up the sheet opens from a rounded card to full width, its content lifts into place,
// and a dim veil over it clears (the lights come on). A mint line — the Confirmed underline — runs
// across its top edge once. Everything is tied to scroll through a spring, so it stays smooth.
// Reduced motion: the sheet still opens and the veil still clears, with a smaller shape change
// and no lift.

import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionTemplate, useScroll, useSpring, useTransform } from "motion/react";
import { useReduced, useStill } from "../parts";

export const SMOOTH = { stiffness: 140, damping: 30, mass: 0.35, restDelta: 0.0005 };

export function Sheet({ under, children }: { under: string; children: ReactNode }) {
  const reduce = useReduced();
  const reduceRef = useRef(reduce);
  useEffect(() => {
    reduceRef.current = reduce;
  }, [reduce]);

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.2"] });
  const p = useSpring(scrollYProgress, SMOOTH);
  // smoothstep: starts and lands softly, with the change spread over the whole scroll range
  const ease = useTransform(p, (v) => {
    const t = Math.min(1, Math.max(0, v));
    return t * t * (3 - 2 * t);
  });

  const side = useTransform(ease, (v) => (reduceRef.current ? 4 : 9) * (1 - v));
  const round = useTransform(ease, (v) => (reduceRef.current ? 36 : 72) * (1 - v));
  const clip = useMotionTemplate`inset(0 ${side}% 0 ${side}% round ${round}px ${round}px 0 0)`;
  const lift = useTransform(ease, (v) => (reduceRef.current ? 0 : 110 * (1 - v)));
  const veil = useTransform(ease, [0, 0.6], [0.3, 0]);
  const glow = useTransform(ease, [0, 0.6, 1], [0, 1, 0]);

  // Automated browsers get the sheet already laid down (see useStill).
  if (useStill()) return <div ref={ref} className="relative">{children}</div>;

  return (
    <div ref={ref} className="relative" style={{ background: under }}>
      {/* soft mint light spilling from the sheet's top edge onto the dark */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 -top-40 h-40"
        style={{ opacity: glow, background: "radial-gradient(60% 100% at 50% 100%, rgba(52,211,153,.16), transparent 70%)" }}
      />
      <motion.div className="relative will-change-[clip-path,transform]" style={{ clipPath: clip, y: lift }}>
        {children}
        <motion.div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30" style={{ opacity: veil, background: under }} />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-40 h-[3px] origin-left bg-[linear-gradient(90deg,transparent,#34D399_25%,#6EE7B7_75%,transparent)]"
          initial={{ scaleX: 0, opacity: 0 }}
          whileInView={{ scaleX: [0, 1, 1], opacity: [1, 1, 0] }}
          viewport={{ once: true, margin: "0px 0px -35% 0px" }}
          transition={{ duration: 2, times: [0, 0.55, 1], ease: [0.22, 1, 0.36, 1] }}
        />
      </motion.div>
    </div>
  );
}
