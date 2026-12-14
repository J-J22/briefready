"use client";

// Top bar: transparent over the hero, a frosted bar once you scroll. The links sit centred in a
// soft pill, and a mint highlight slides to the section you're reading. A thin mint line along the
// bottom edge fills as you read down the page. On phones: logo, a small "Check" button once you've
// scrolled, and a slide-down menu.

import { useEffect, useState } from "react";
import { AnimatePresence, MotionConfig, motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
import { ArrowRight, Lock, Menu, X } from "lucide-react";
import { RecentMenu } from "../widget/RecentMenu";
import { CheckLink, useHandoff } from "../check/HandoffProvider";
import { Logo, Wordmark, useReduced } from "../parts";

const LINKS = [
  { href: "#try", label: "See it work" },
  { href: "#proof", label: "Proof" },
  { href: "#after", label: "Deals" },
  { href: "#faq", label: "FAQ" },
];

/** The section whose top has passed 40% of the screen (the one being read), or null above them. */
function useCurrentSection(): string | null {
  const { scrollY } = useScroll();
  const [current, setCurrent] = useState<string | null>(null);
  useMotionValueEvent(scrollY, "change", () => {
    const line = window.innerHeight * 0.4;
    let found: string | null = null;
    for (const l of LINKS) {
      const el = document.getElementById(l.href.slice(1));
      if (el && el.getBoundingClientRect().top <= line) found = l.href;
    }
    // Past the end of FAQ (the footer) nothing is highlighted.
    const faq = document.getElementById("faq");
    if (found === "#faq" && faq && faq.getBoundingClientRect().bottom < line) found = null;
    setCurrent((c) => (c === found ? c : found));
  });
  return current;
}

/** Opening or tapping "#after" jumps there at once, but sections above can still grow (the live example),
 *  which pushes the target down. Stay on it until the page is still, or the reader scrolls. */
function useHashLanding(): void {
  useEffect(() => {
    let stop = () => {};
    const land = () => {
      stop();
      const el = LINKS.some((l) => l.href === window.location.hash) && document.getElementById(window.location.hash.slice(1));
      if (!el) return;
      const grow = new ResizeObserver(() => el.scrollIntoView({ block: "start", behavior: "instant" }));
      const events = ["wheel", "touchmove", "pointerdown", "keydown"] as const;
      const end = window.setTimeout(() => stop(), 4000);
      stop = () => {
        grow.disconnect();
        window.clearTimeout(end);
        events.forEach((e) => window.removeEventListener(e, stop));
      };
      events.forEach((e) => window.addEventListener(e, stop, { passive: true }));
      grow.observe(document.body);
    };
    if (window.location.hash) land();
    window.addEventListener("hashchange", land);
    return () => {
      stop();
      window.removeEventListener("hashchange", land);
    };
  }, []);
}

export function Nav() {
  useHashLanding();
  const handoff = useHandoff();
  const { scrollY, scrollYProgress } = useScroll();
  const reduce = useReduced();
  const [solid, setSolid] = useState(false);
  const [past, setPast] = useState(false);
  const [open, setOpen] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    setSolid(y > 24);
    setPast(y > 160);
  });
  const current = useCurrentSection();
  const progress = useSpring(scrollYProgress, { stiffness: 160, damping: 32, restDelta: 0.001 });

  return (
    <header
      className={`on-dark fixed inset-x-0 top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300 ${
        solid || open ? "border-b border-white/10 bg-night/90 backdrop-blur-xl" : "border-b border-transparent"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-4 px-4 sm:px-8 md:h-20">
        <a href="#top" aria-label="BriefReady home" className="flex flex-none items-center gap-2.5 no-underline">
          <Logo size={32} />
          <Wordmark size={20} />
        </a>

        {/* the links, centred in a soft pill; the highlight slides to the current section */}
        <div className="hidden flex-1 justify-center md:flex">
          <nav aria-label="Main" className="flex items-center gap-0.5 rounded-full border border-white/10 bg-white/[.04] p-1">
            {/* Under reduced motion the highlight still moves, slower and softer (same rule as the rest of the page). */}
            <MotionConfig reducedMotion="never">
              {LINKS.map((l) => {
                const on = current === l.href;
                return (
                  <a
                    key={l.href}
                    href={l.href}
                    aria-current={on ? "location" : undefined}
                    className={`relative whitespace-nowrap rounded-full px-4 py-2 text-[15px] max-lg:px-2.5 max-lg:text-[14px] font-medium no-underline transition-colors duration-300 ${l.href === "#after" ? "max-[860px]:hidden" : ""} ${on ? "text-white" : "text-haze2 hover:text-white"}`}
                  >
                    {on && (
                      <motion.span
                        layoutId="nav-current"
                        className="absolute inset-0 rounded-full border border-mint/30 bg-mint/[.12]"
                        transition={reduce ? { duration: 0.5, ease: "easeInOut" } : { type: "spring", stiffness: 380, damping: 34 }}
                      />
                    )}
                    <span className="relative">{l.label}</span>
                  </a>
                );
              })}
            </MotionConfig>
          </nav>
        </div>

        <div className="hidden flex-none items-center gap-3 md:flex">
          <span className="hidden items-center gap-1.5 whitespace-nowrap text-[13.5px] text-haze xl:inline-flex">
            <Lock className="size-3.5 text-mint" aria-hidden="true" />
            No sign-up needed · Chats not stored by default
          </span>
          <a href="/dashboard" className="whitespace-nowrap rounded-[10px] px-3 py-2.5 text-[14px] font-medium leading-5 text-haze2 no-underline transition-colors hover:bg-white/10 hover:text-white">Your deals</a>
          {/* narrow windows: "Your deals" matters more; Recent is on /check too */}
          <span className="max-lg:hidden">
            <RecentMenu
              dark
              onOpen={(r) => handoff.go({ id: r.id, text: r.request, sample: null, projectType: r.projectType, choices: r.choices, origin: r.origin, replies: r.replies, replyItems: r.replyItems })}
            />
          </span>
          <CheckLink
            className="group inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-mint px-5 text-[15px] font-semibold text-night no-underline transition-colors hover:bg-[#5ee0b0]"
          >
            Check a message
            <ArrowRight className="size-[17px] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </CheckLink>
        </div>

        {/* phones */}
        <div className="ml-auto flex items-center gap-1.5 md:hidden">
          <AnimatePresence initial={false}>
            {past && !open && (
              <motion.span
                key="check"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.92 }}
                transition={{ duration: 0.2 }}
                className="inline-flex"
              >
                <CheckLink className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-mint px-3.5 text-[15px] font-semibold text-night no-underline">
                  Check
                  <ArrowRight className="size-4" aria-hidden="true" />
                </CheckLink>
              </motion.span>
            )}
          </AnimatePresence>
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="grid size-11 place-items-center rounded-xl text-snow hover:bg-white/5"
          >
            {open ? <X className="size-[22px]" aria-hidden="true" /> : <Menu className="size-[22px]" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {/* reading progress: the Confirmed underline, filling as you read */}
      <motion.div
        aria-hidden="true"
        className="absolute inset-x-0 -bottom-px h-[2px] origin-left bg-[linear-gradient(90deg,#34D399,#6EE7B7)] transition-opacity duration-300"
        style={{ scaleX: progress, opacity: solid ? 1 : 0 }}
      />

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
            <ul className="m-0 flex list-none flex-col gap-1 px-4 pb-3 pt-1">
              {LINKS.map((l, i) => (
                <motion.li key={l.href} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.05 + i * 0.04 }}>
                  <a
                    href={l.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center justify-between rounded-xl px-3 py-3 text-[17px] font-medium no-underline hover:bg-white/5 ${current === l.href ? "bg-white/5 text-white" : "text-snow"}`}
                  >
                    {l.label}
                    {current === l.href && <span className="size-1.5 rounded-full bg-mint" aria-hidden="true" />}
                  </a>
                </motion.li>
              ))}
            </ul>
            <div className="flex flex-col gap-3 border-t border-white/10 px-4 pb-5 pt-4">
              <CheckLink
                onClick={() => setOpen(false)}
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-mint text-[16px] font-semibold text-night no-underline"
              >
                Check a message <ArrowRight className="size-[18px]" aria-hidden="true" />
              </CheckLink>
              <a href="/dashboard" className="inline-flex h-12 items-center justify-center rounded-xl border border-white/15 text-[16px] font-medium text-snow no-underline hover:bg-white/5">Your deals</a>
              <span className="inline-flex items-center justify-center gap-1.5 text-[13.5px] text-haze">
                <Lock className="size-3.5 text-mint" aria-hidden="true" /> No sign-up needed · Chats not stored by default
              </span>
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
