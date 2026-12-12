"use client";

// Questions people ask first, and the footer.

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Plus } from "lucide-react";
import { Logo, Reveal, Wordmark } from "../parts";
import { CheckLink } from "../check/HandoffProvider";
import { Heading, Section } from "./Story";

const EASE = [0.22, 1, 0.36, 1] as const;

const FAQ = [
  { q: "Does BriefReady make things up?", a: "No. A point is Confirmed only if the client’s exact words are in the message. Anything the AI suggests that isn’t there is dropped, and you’re told it was dropped." },
  { q: "Is my client’s message stored?", a: "Not on our servers, unless you ask us to. Phones and emails are hidden on your device first. Your last five checks are kept in this browser, and “Clear all” removes them. If you sign in and turn on saving, your briefs and scopes are also kept in your account for a year after the last change, and you can delete them at any time. If you choose “Share proposal”, that quote, with the names and client words in it, is saved until 30 days after the last activity, or 400 days if you’re signed in." },
  { q: "What if the AI is down?", a: "You still get a full check from the built-in rules, marked “Quick check”. Every line still quotes the message, so nothing is guessed." },
  { q: "Does it work for logos, apps and writing jobs?", a: "Yes. The project type is detected from the message and you can change it; the decisions and the “Not included” line change with it." },
];

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <Section id="faq" tone="white" field={4}>
      <div className="mx-auto max-w-[880px]">
        <Heading eyebrow="FAQ" title="Questions freelancers ask first." />
        <div className="flex flex-col gap-3.5">
          {FAQ.map((f, i) => {
            const on = open === i;
            return (
              <Reveal key={f.q} delay={i * 0.04} className={`rounded-[20px] border bg-white px-6 transition-shadow duration-300 ${on ? "border-line2 shadow-card" : "border-line shadow-xs"}`}>
                <h3 className="m-0">
                  <button
                    type="button"
                    aria-expanded={on}
                    aria-controls={`faq-${i}`}
                    onClick={() => setOpen(on ? -1 : i)}
                    className="flex min-h-[76px] w-full items-center gap-4 py-5 text-left text-[19px] font-semibold leading-7 text-ink md:text-[21px]"
                  >
                    <span className="flex-1">{f.q}</span>
                    <motion.span
                      animate={{ rotate: on ? 45 : 0 }}
                      transition={{ duration: 0.25, ease: EASE }}
                      className={`grid size-9 flex-none place-items-center rounded-full border transition-colors ${on ? "border-ink bg-ink text-white" : "border-line2"}`}
                    >
                      <Plus className="size-[18px]" aria-hidden="true" />
                    </motion.span>
                  </button>
                </h3>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div
                      id={`faq-${i}`}
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3, ease: EASE }}
                      className="overflow-hidden"
                    >
                      <p className="m-0 pb-6 pr-0 text-[17px] leading-7 text-body md:pr-[52px] md:text-[18px]">{f.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Reveal>
            );
          })}
        </div>
      </div>
    </Section>
  );
}

export function Footer() {
  const links = [["#try", "See it work"], ["#proof", "Proof"], ["#faq", "FAQ"]];
  const link = "text-[16px] leading-[22px] text-haze no-underline transition-colors hover:text-white";
  return (
    <footer className="on-dark bg-night">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-4 pb-28 pt-16 sm:px-8 md:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-7">
          <div className="flex items-center gap-2.5"><Logo size={32} /><Wordmark size={20} /></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-4">
            {links.map(([h, t]) => (
              <a key={h} href={h} className={link}>{t}</a>
            ))}
            <CheckLink className={link}>Check a message</CheckLink>
            <a href="/dashboard" className={link}>Your deals</a>
          </nav>
        </div>
        <div className="flex flex-wrap justify-between gap-x-6 gap-y-3 border-t border-white/10 pt-7 text-[15px] leading-[22px] text-haze">
          <span>© 2026 BriefReady. Made for freelancers in India.</span>
          <span>Briefs are drafts, not legal advice.</span>
        </div>
      </div>
    </footer>
  );
}
