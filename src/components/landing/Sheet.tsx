"use client";

// Dark to light: the light sections rise like a sheet of paper laid over the night background.
// The sheet starts a little narrower with rounded top corners and opens to full width as it
// settles; a mint line (the Confirmed underline) runs across its top edge once.

import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionTemplate, useScroll, useTransform } from "motion/react";
import { useReduced } from "../parts";

export function Sheet({ under, children }: { under: string; children: ReactNode }) {
  const reduce = useReduced();
  const reduceRef = useRef(reduce);
  useEffect(() => {
    reduceRef.current = reduce;
  }, [reduce]);

  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "start 0.25"] });
  const side = useTransform(scrollYProgress, (v) => (reduceRef.current ? 0 : 4.5 * (1 - v) ** 1.6));
  const round = useTransform(scrollYProgress, (v) => (reduceRef.current ? 0 : 44 * (1 - v)));
  const clip = useMotionTemplate`inset(0 ${side}% 0 ${side}% round ${round}px ${round}px 0 0)`;

  return (
    <div ref={ref} className="relative" style={{ background: under }}>
      <motion.div className="relative" style={{ clipPath: clip }}>
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] origin-left bg-[linear-gradient(90deg,transparent,#34D399_30%,#6EE7B7_70%,transparent)]"
          initial={{ scaleX: 0, opacity: 0 }}
          whileInView={{ scaleX: [0, 1, 1], opacity: [1, 1, 0] }}
          viewport={{ once: true, margin: "0px 0px -30% 0px" }}
          transition={{ duration: 1.8, times: [0, 0.55, 1], ease: [0.22, 1, 0.36, 1] }}
        />
        {children}
      </motion.div>
    </div>
  );
}
