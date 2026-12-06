"use client";

// Privacy, questions people ask first, the last call to action, and the footer.

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { EyeOff, FileText, Lock, Plus } from "lucide-react";
import { Logo, Reveal, Wordmark } from "../parts";
import { BriefField } from "./BriefField";
import { PasteBox } from "./PasteBox";
import { Rail } from "./Rail";
import { Heading, Section } from "./Story";

const EASE = [0.22, 1, 0.36, 1] as const;

export function Privacy() {
  const items = [
    { Icon: EyeOff, t: "Hidden on your device", b: "Phone numbers and emails are replaced with [phone] and [email] before anything is checked." },
    { Icon: Lock, t: "Nothing stored", b: "No accounts. No client data on our servers. Recent checks stay in your browser until you clear them." },
    { Icon: FileText, t: "Drafts, not contracts", b: "A brief is a draft to agree with your client. Not legal advice." },
  ];
  return (
    <Section id="privacy" tone="night">
      <Heading dark eyebrow="Privacy" title="Private by design." />
      <Rail dark label="Privacy" className="flex flex-wrap gap-5">
        {items.map(({ Icon, t, b }, i) => (
          <Reveal key={t} delay={i * 0.08} className="group flex min-w-0 flex-[1_1_280px] flex-col gap-3.5 rounded-[22px] border border-white/10 bg-white/[.04] p-7 transition-colors hover:border-mint/30 hover:bg-white/[.06]">
            <span className="grid size-12 place-items-center rounded-[15px] bg-mint/12 text-mint transition-transform duration-300 group-hover:scale-105">
              <Icon className="size-[22px]" aria-hidden="true" />
            </span>
            <h3 className="m-0 text-[24px] font-semibold leading-8 tracking-[-0.02em] text-snow md:text-[26px]">{t}</h3>
            <p className="m-0 text-[17px] leading-7 text-haze md:text-[18px]">{b}</p>
          </Reveal>
        ))}
      </Rail>
    </Section>
  );
}

const FAQ = [
  { q: "Does BriefReady make things up?", a: "No. A point is Confirmed only if the client’s exact words are in the message. Anything the AI suggests that isn’t there is dropped, and you’re told it was dropped." },
  { q: "Do I need an account?", a: "No. Open the page, paste a message, copy your reply. There’s nothing to sign up for." },
  { q: "Is my client’s message stored?", a: "Not on our servers. Phones and emails are hidden on your device first. Your last five checks are kept in this browser only, and “Clear all” removes them." },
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

export function Cta({ onOpen }: { onOpen: () => void }) {
  return (
    <section className="relative bg-page">
      <BriefField seed={5} />
      <div className="relative mx-auto max-w-[1240px] px-4 pb-16 pt-4 sm:px-8 md:pb-[88px]">
        <Reveal className="on-dark relative flex flex-col items-center gap-9 overflow-hidden rounded-[32px] bg-[linear-gradient(135deg,#0A1126_0%,#1A1F4E_60%,#14275A_100%)] px-5 py-14 text-center shadow-[0_30px_60px_-30px_rgba(16,24,40,.6)] md:px-[72px] md:py-20">
          <motion.div
            aria-hidden="true"
            className="absolute -inset-[20%]"
            style={{ background: "radial-gradient(35% 50% at 80% 20%,rgba(52,211,153,.18),transparent 70%),radial-gradient(30% 45% at 10% 90%,rgba(129,140,248,.14),transparent 70%)" }}
            animate={{ rotate: [0, 8, 0] }}
            transition={{ duration: 24, repeat: Infinity, ease: "easeInOut" }}
          />
          <h2 className="relative m-0 max-w-[720px] text-[34px] font-semibold leading-[40px] tracking-[-0.035em] text-snow [text-wrap:balance] md:text-[52px] md:leading-[58px]">
            Your next client message is already in WhatsApp.
          </h2>
          <div className="relative w-full max-w-[640px] text-left">
            <PasteBox id="cta-msg" onUse={onOpen} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function Footer() {
  const links = [["#how", "How it works"], ["#proof", "Proof"], ["#privacy", "Privacy"], ["#faq", "FAQ"]];
  return (
    <footer className="on-dark bg-night">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-10 px-4 pb-28 pt-16 sm:px-8 md:pb-12">
        <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-7">
          <div className="flex items-center gap-2.5"><Logo size={32} /><Wordmark size={20} /></div>
          <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-4">
            {links.map(([h, t]) => (
              <a key={h} href={h} className="text-[16px] leading-[22px] text-haze no-underline transition-colors hover:text-white">{t}</a>
            ))}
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
