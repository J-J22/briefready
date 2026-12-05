"use client";

// Top bar: transparent over the hero, a frosted bar once you scroll. A slide-down menu on phones.

import { useState } from "react";
import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import { ArrowRight, Menu, X } from "lucide-react";
import { RecentMenu } from "../widget/FullBrief";
import { Logo, Wordmark } from "../parts";

const LINKS = [
  { href: "#how", label: "How it works" },
  { href: "#proof", label: "Proof" },
  { href: "#features", label: "Features" },
  { href: "#faq", label: "FAQ" },
];

export function Nav() {
  const { scrollY } = useScroll();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => setSolid(y > 24));

  return (
    <header
      className={`on-dark fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300 ${
        solid || open ? "border-b border-white/10 bg-night/95 backdrop-blur-xl" : "border-b border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-10 px-4 sm:px-8 md:h-20">
        <a href="#top" aria-label="BriefReady home" className="flex items-center gap-2.5 no-underline">
          <Logo size={34} />
          <Wordmark />
        </a>
        <nav aria-label="Main" className="hidden gap-8 md:flex">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="group relative text-[16px] font-medium text-haze2 no-underline transition-colors hover:text-white">
              {l.label}
              <span className="absolute -bottom-1.5 left-0 h-px w-full origin-left scale-x-0 bg-mint transition-transform duration-300 group-hover:scale-x-100" />
            </a>
          ))}
        </nav>
        <div className="flex-1" />
        <div className="hidden items-center gap-2 md:flex">
          <RecentMenu dark />
          <a
            href="#check"
            className="group inline-flex h-12 items-center gap-2.5 whitespace-nowrap rounded-xl border border-mint bg-mint px-[22px] text-[16px] font-semibold text-night no-underline transition-colors hover:bg-[#5ee0b0]"
          >
            Check a message
            <ArrowRight className="size-[18px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
        </div>
        <button
          type="button"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="grid size-12 place-items-center rounded-xl text-snow md:hidden"
        >
          {open ? <X className="size-[22px]" aria-hidden="true" /> : <Menu className="size-[22px]" aria-hidden="true" />}
        </button>
      </div>
      <AnimatePresence>
        {open && (
          <motion.nav
            aria-label="Main"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden md:hidden"
          >
            <ul className="m-0 flex list-none flex-col gap-1 px-4 pb-4 pt-1">
              {LINKS.map((l, i) => (
                <motion.li key={l.href} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.04 }}>
                  <a href={l.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-3 text-[17px] font-medium text-snow no-underline hover:bg-white/5">
                    {l.label}
                  </a>
                </motion.li>
              ))}
            </ul>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
