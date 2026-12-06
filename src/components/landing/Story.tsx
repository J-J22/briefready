"use client";

// The story below the hero: familiar vague words, the problem, how it works, and the proof rule.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { Code2, HelpCircle, Pause, Play, MessageCircle, RotateCw, SearchX, ShieldCheck, BadgeCheck, Check } from "lucide-react";
import { SLOT_BY_ID } from "@/lib/engine/slots";
import { CopyButton, Eyebrow, Label, Num, Provenance, Reveal, StatusChip } from "../parts";
import { SlideCard } from "./SlideCard";
import { Rail } from "./Rail";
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

const VAGUE: [string, string, string][] = [
  ["Build a ", "modern", " website quickly"],
  ["website chahiye, ", "modern sa", ""],
  ["", "jaldi", " chahiye diwali se pehle"],
  ["The logo will be ", "simple & minimal", ""],
  ["send me ", "the design that you worked on", ""],
  ["make it ", "pop", ", thoda premium feel"],
];

function Pill({ q }: { q: [string, string, string] }) {
  return (
    <span className="inline-flex h-14 flex-none items-center whitespace-nowrap rounded-full border border-white/10 bg-white/[.04] px-[22px] font-serif text-[21px] italic leading-none text-[#E3E8EF]">
      “{q[0]}
      <span className="mx-0.5 rounded-[3px] border-b-2 border-dotted border-unbar bg-unbar/15 px-1 py-px text-white">{q[1]}</span>
      {q[2]}”
    </span>
  );
}

/** The vague phrases glide past on their own. Hover pauses them; the button stops them for good. */
export function Marquee() {
  const [paused, setPaused] = useState(false);
  const half = (hidden: boolean) => (
    <div className="flex flex-none gap-3 pr-3" aria-hidden={hidden || undefined}>
      {VAGUE.map((q) => <Pill key={q.join("")} q={q} />)}
    </div>
  );
  return (
    <section aria-label="Vague words from client messages" className="on-dark border-t border-white/10 bg-night2">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-4 py-6 sm:px-8 md:flex-row md:items-center md:gap-7">
        <div className="flex flex-none items-center justify-between gap-3">
          <span className="pr-2 text-[18px] font-semibold leading-6 text-white">Sound familiar?</span>
          <button
            type="button"
            onClick={() => setPaused((v) => !v)}
            aria-label={paused ? "Play the moving examples" : "Pause the moving examples"}
            className="grid size-9 place-items-center rounded-full border border-white/15 text-haze2 transition-colors hover:border-white/30 hover:text-white"
          >
            {paused ? <Play className="size-3.5" aria-hidden="true" /> : <Pause className="size-3.5" aria-hidden="true" />}
          </button>
        </div>
        <div className="mq-mask group min-w-0 flex-1 overflow-hidden">
          <div
            className="marquee flex w-max animate-marquee group-hover:[animation-play-state:paused]"
            style={paused ? { animationPlayState: "paused" } : undefined}
          >
            {half(false)}
            {half(true)}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- the problem

function Stage({ tint, children, minH = 190 }: { tint: string; children: ReactNode; minH?: number }) {
  return (
    <div className="px-4 pt-4">
      <div className="dot-grid flex flex-col justify-center gap-2.5 rounded-[14px] border border-line p-[22px]" style={{ backgroundColor: tint, minHeight: minH }}>
        {children}
      </div>
    </div>
  );
}

function CardText({ icon, iconCls, title, body }: { icon: ReactNode; iconCls: string; title: string; body: string }) {
  return (
    <div className="flex flex-col gap-2.5 px-[26px] pb-4 pt-6">
      <span aria-hidden="true" className={`grid size-11 flex-none place-items-center rounded-[14px] shadow-[inset_0_0_0_1px_rgba(16,24,40,.04)] ${iconCls}`}>{icon}</span>
      <h3 className="m-0 text-[24px] font-semibold leading-8 tracking-[-0.02em] text-ink md:text-[26px]">{title}</h3>
      <p className="m-0 text-[17px] leading-7 text-body md:text-[18px]">{body}</p>
    </div>
  );
}

const Bubble = ({ me, children, delay = 0 }: { me?: boolean; children: ReactNode; delay?: number }) => (
  <motion.div
    initial={{ opacity: 0, y: 10, scale: 0.96 }}
    whileInView={{ opacity: 1, y: 0, scale: 1 }}
    viewport={{ once: true }}
    transition={{ duration: 0.4, delay, ease: EASE }}
    className={`max-w-[88%] px-3.5 py-2.5 text-[16px] leading-[23px] text-ink shadow-[0_1px_1px_rgba(16,24,40,.08)] ${
      me ? "self-end rounded-[14px_14px_4px_14px] bg-wa" : "self-start rounded-[14px_14px_14px_4px] bg-white"
    }`}
  >
    {children}
  </motion.div>
);

export function Problem() {
  const card = "lift flex min-w-0 flex-[1_1_300px] flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-card";
  return (
    <Section tone="white">
      <Heading eyebrow="The problem" title="Scope creep starts in the first message." max={720} />
      <Rail label="The problem" className="flex flex-wrap gap-5">
        <Reveal as="article" className={card}>
          <SlideCard
            front={
              <>
                <Stage tint="#EFF8FF">
                  <Bubble>website chahiye, budget 20k tak</Bubble>
                  <Bubble me delay={0.35}>Done, ₹18,000. Starting today.</Bubble>
                </Stage>
                <CardText icon={<MessageCircle className="size-[22px]" />} iconCls="bg-repb text-rep" title="You quote on a guess" body="The price is set before the scope is clear." />
              </>
            }
            back={
              <>
                <Stage tint="#FFFAEB">
                  <span className="inline-flex h-[26px] w-max items-center gap-1.5 rounded-[7px] bg-unb pl-2 pr-2.5 text-[13px] font-semibold text-un">High risk</span>
                  <p className="m-0 text-[17px] font-semibold text-ink">5 to ask before quoting</p>
                  <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                    {["What's included", "Text and photos", "Revision rounds"].map((n, i) => (
                      <motion.li key={n} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.08 }} className="flex items-center gap-2">
                        <StatusChip kind="missing" size="sm" /> <span className="text-[15px] font-medium text-ink">{n}</span>
                      </motion.li>
                    ))}
                  </ul>
                </Stage>
                <CardText icon={<ShieldCheck className="size-[22px]" />} iconCls="bg-okb text-ok" title="BriefReady stops the guess" body="It lists what’s missing and asks first, so the quote matches the work." />
              </>
            }
          />
        </Reveal>

        <Reveal as="article" delay={0.08} className={card}>
          <SlideCard
            front={
              <>
                <Stage tint="#FFFAEB">
                  <span className="hx hx-u self-start font-serif text-[24px] italic leading-[1.5]">modern sa</span>
                  <div className="flex flex-wrap gap-2">
                    {["dark mode?", "animations?", "a new logo?"].map((t, i) => (
                      <motion.span
                        key={t}
                        initial={{ opacity: 0, y: 8, rotate: -3 }}
                        whileInView={{ opacity: 1, y: 0, rotate: 0 }}
                        viewport={{ once: true }}
                        transition={{ delay: 0.2 + i * 0.12, ease: EASE }}
                        className="rounded-[10px] border border-line bg-white px-3 py-2 text-[15px] font-medium text-ink"
                      >
                        {t}
                      </motion.span>
                    ))}
                  </div>
                </Stage>
                <CardText icon={<HelpCircle className="size-[22px]" />} iconCls="bg-unb text-un" title="Vague words hide work" body="“Modern” means something different to everyone." />
              </>
            }
            back={
              <>
                <Stage tint="#F0FDF4">
                  <div className="flex items-center gap-2"><StatusChip kind="unclear" size="sm" /><span className="text-[15px] font-semibold text-ink">Logo and look</span></div>
                  <p className="m-0 text-[15px] text-body"><strong className="font-semibold text-un">modern sa</strong>: no testable meaning</p>
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="rounded-[12px_12px_4px_12px] bg-wa px-3 py-2 text-[15px] leading-[22px] text-ink">
                    {SLOT_BY_ID.brand.question.hinglish.withDefault}
                  </motion.div>
                </Stage>
                <CardText icon={<ShieldCheck className="size-[22px]" />} iconCls="bg-okb text-ok" title="Vague words get a question" body="Each fuzzy word is flagged, with a ready question that pins it down." />
              </>
            }
          />
        </Reveal>

        <Reveal as="article" delay={0.16} className={card}>
          <SlideCard
            front={
              <>
                <Stage tint="#F5F3FF">
                  {[["1", "Round 1", "bg-white text-ink"], ["2", "Round 2", "bg-youbar text-white"], ["3", "Round 7…", "bg-you text-white"]].map(([n, t, cls], i) => (
                    <motion.div
                      key={n}
                      initial={{ opacity: 0, x: -10 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: true }}
                      transition={{ delay: 0.15 + i * 0.15 }}
                      className="flex items-center gap-3 text-[16px] font-medium leading-[22px] text-body"
                    >
                      <span className={`grid size-[26px] place-items-center rounded-full font-mono text-[13px] font-semibold ${cls}`}>{n}</span>
                      {t}
                    </motion.div>
                  ))}
                </Stage>
                <CardText icon={<RotateCw className="size-[22px]" />} iconCls="bg-youb text-you" title="Revisions never end" body="No agreed number means no finish line." />
              </>
            }
            back={
              <>
                <Stage tint="#F5F3FF">
                  <div className="flex items-center gap-2"><StatusChip kind="user" size="sm" /><span className="text-[15px] font-semibold text-ink">Revision rounds</span></div>
                  <p className="m-0 text-[15px] text-body">You set: <strong className="font-semibold text-you">2 rounds of changes</strong></p>
                  <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="rounded-[12px_12px_4px_12px] bg-wa px-3 py-2 text-[15px] leading-[22px] text-ink">
                    {SLOT_BY_ID.revisions.question.whatsapp.withDefault}
                  </motion.div>
                </Stage>
                <CardText icon={<ShieldCheck className="size-[22px]" />} iconCls="bg-okb text-ok" title="A finish line, in writing" body="Agree the rounds before you start; extra rounds are quoted separately." />
              </>
            }
          />
        </Reveal>
      </Rail>
    </Section>
  );
}

// ---------------------------------------------------------------- how it works

/** Step 1: a phone number is typed, then hidden on the device. */
function MaskDemo() {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: false, amount: 0.6 });
  const [masked, setMasked] = useState(false);
  useEffect(() => {
    if (!inView) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const run = () => {
      setMasked(false);
      t = setTimeout(() => setMasked(true), 1200);
    };
    const first = setTimeout(run, 0);
    const iv = setInterval(run, 5000);
    return () => {
      clearTimeout(first);
      clearTimeout(t);
      clearInterval(iv);
    };
  }, [inView]);
  return (
    <div ref={ref} className="font-serif text-[18px] leading-[27px] text-ink">
      …budget 20k tak, jaldi chahiye diwali se pehle. call karo{" "}
      <span className="relative inline-grid align-baseline">
        <AnimatePresence mode="popLayout" initial={false}>
          {masked ? (
            <motion.span
              key="m"
              initial={{ opacity: 0, filter: "blur(6px)" }}
              animate={{ opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0 }}
              className="whitespace-nowrap rounded bg-soft2 px-1.5 py-[3px] font-mono text-[0.78em] not-italic text-body"
            >
              [phone]
            </motion.span>
          ) : (
            <motion.span key="p" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, filter: "blur(6px)" }} className="whitespace-nowrap">
              98765 43210
            </motion.span>
          )}
        </AnimatePresence>
      </span>
    </div>
  );
}

export function How() {
  const steps = [
    { title: "Paste", body: "Any message. Phone numbers get hidden first.", demo: <MaskDemo /> },
    {
      title: "See the proof",
      body: "Every point shows the client’s exact words.",
      demo: (
        <>
          <div className="flex items-center gap-2.5"><StatusChip kind="confirmed" /><span className="text-[16px] font-semibold">Budget</span></div>
          <div className="flex min-w-0 items-baseline gap-2.5">
            <Label className="w-11 flex-none !text-[11px] !tracking-[0.06em]">Proof</Label>
            <span className="min-w-0 font-serif text-[16px] italic leading-6 text-ink">
              <motion.span
                className="hx hx-c"
                initial={{ backgroundSize: "0% 100%, 0% 2px" }}
                whileInView={{ backgroundSize: "100% 100%, 100% 2px" }}
                viewport={{ once: true, amount: 1 }}
                transition={{ duration: 0.7, delay: 0.3, ease: EASE }}
              >
                “budget 20k tak”
              </motion.span>
              <Num n={2} kind="confirmed" />
            </span>
          </div>
        </>
      ),
    },
    {
      title: "Send the questions",
      body: "Copy a ready reply in English or Hinglish.",
      demo: <CopyButton text={"*Quote se pehle confirm kar do:*\n1. 2 rounds of changes theek hai?\n2. Menu text aur photos aap bhejoge?"} size="lg" className="w-full" />,
    },
  ];
  return (
    <Section id="how" tone="page" field={1}>
      <Heading eyebrow="How it works" title="Quote-ready in under a minute." />
      <Rail as="ol" label="How it works" className="m-0 flex list-none flex-wrap gap-5 p-0">
        {steps.map((s, i) => (
          <Reveal as="li" key={s.title} delay={i * 0.08} className="lift flex min-w-0 flex-[1_1_300px] flex-col gap-3.5 rounded-3xl border border-line bg-white p-7 shadow-card">
            <motion.span
              initial={{ scale: 0.6, opacity: 0 }}
              whileInView={{ scale: 1, opacity: 1 }}
              viewport={{ once: true }}
              transition={{ type: "spring", stiffness: 300, damping: 18, delay: 0.15 + i * 0.1 }}
              className="grid size-11 place-items-center rounded-[14px] bg-[linear-gradient(135deg,#32D583,#079455)] font-mono text-[19px] font-semibold text-white shadow-[0_6px_14px_-6px_rgba(7,148,85,.6)]"
            >
              {i + 1}
            </motion.span>
            <h3 className="m-0 text-[24px] font-semibold leading-8 tracking-[-0.02em] md:text-[26px]">{s.title}</h3>
            <p className="m-0 text-[17px] leading-7 text-body md:text-[18px]">{s.body}</p>
            <div className="mt-auto pt-2">
              <div className="dot-grid flex min-h-[120px] flex-col justify-center gap-2.5 rounded-[14px] border border-line bg-soft p-[18px]">{s.demo}</div>
            </div>
          </Reveal>
        ))}
      </Rail>
    </Section>
  );
}

// ---------------------------------------------------------------- proof by quote

const PROOF_LINES = [
  { id: "p", name: "The project", quote: "website chahiye apne cafe ke liye", n: 1, by: "ai" as const, prov: "AI found, code checked" },
  { id: "b", name: "Budget", quote: "budget 20k tak", n: 3, by: "code" as const, prov: "Found by code" },
];

export function Proof() {
  const [active, setActive] = useState<string>("b");
  const [dropped, setDropped] = useState(false);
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
                  key={t}
                  initial={{ opacity: 0, x: -14 }}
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
                      initial={{ scaleY: 0 }}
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

