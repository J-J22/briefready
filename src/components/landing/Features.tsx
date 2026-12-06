"use client";

// Features as small working demos, then the before/after chat that plays itself.

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useInView } from "motion/react";
import { Check, CircleCheckBig, MessageSquareReply, Quote, RotateCcw, BadgeCheck, MessageCircle } from "lucide-react";
import type { Tone } from "@/lib/types";
import { SLOT_BY_ID } from "@/lib/engine/slots";
import { CopyButton, Label, Reveal, Segmented, StatusChip, type StatusKind } from "../parts";
import { Rail } from "./Rail";
import { Heading, Section } from "./Story";
import { SlideCard } from "./SlideCard";

const EASE = [0.22, 1, 0.36, 1] as const;
const card = "lift flex min-w-0 flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-card";

function Head({ icon, iconCls, title, body }: { icon: ReactNode; iconCls: string; title: string; body: string }) {
  return (
    <>
      <span aria-hidden="true" className={`grid size-11 flex-none place-items-center rounded-[14px] shadow-[inset_0_0_0_1px_rgba(16,24,40,.04)] ${iconCls}`}>{icon}</span>
      <div className="flex flex-col gap-2">
        <h3 className="m-0 text-[24px] font-semibold leading-8 tracking-[-0.02em] md:text-[26px]">{title}</h3>
        <p className="m-0 text-[17px] leading-7 text-body md:text-[18px]">{body}</p>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- 1. questions in three tones

const QS = [SLOT_BY_ID.revisions, SLOT_BY_ID.content];

function QuestionsCard() {
  const [tone, setTone] = useState<Tone>("hinglish");
  const [on, setOn] = useState([true, true]);
  const texts = QS.map((s) => s.question[tone].withDefault);
  const msg = texts.filter((_, i) => on[i]).map((t, i) => `${i + 1}. ${t}`).join("\n");
  const front = (
    <div className="flex flex-col gap-[18px] p-6 pb-4 md:p-8 md:pb-4">
      <Head icon={<MessageCircle className="size-[22px]" />} iconCls="bg-okb text-ok" title="Questions that change the quote" body="The few that matter, ready for WhatsApp." />
      <Segmented
        label="Language"
        full
        size="sm"
        value={tone}
        options={[{ value: "formal", label: "Formal" }, { value: "whatsapp", label: "WhatsApp" }, { value: "hinglish", label: "Hinglish" }]}
        onChange={setTone}
      />
      <ul className="m-0 list-none p-0">
        {texts.map((t, i) => (
          <li key={i} className="flex items-start gap-3 border-t border-line py-3.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={on[i]}
              aria-label="Send this question"
              onClick={() => setOn((o) => o.map((v, k) => (k === i ? !v : v)))}
              className={`mt-[3px] grid size-5 flex-none place-items-center rounded-md border transition-colors ${on[i] ? "border-ink bg-ink text-white" : "border-line2 bg-white"}`}
            >
              {on[i] && <Check className="size-[13px]" strokeWidth={3} aria-hidden="true" />}
            </button>
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={t}
                initial={{ opacity: 0, y: 6, filter: "blur(4px)" }}
                animate={{ opacity: on[i] ? 1 : 0.5, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -6, filter: "blur(4px)" }}
                transition={{ duration: 0.22 }}
                className="text-[17px] leading-[26px] text-ink"
              >
                {t}
              </motion.span>
            </AnimatePresence>
          </li>
        ))}
      </ul>
    </div>
  );
  const back = (
    <div className="flex flex-col gap-4 p-6 pb-4 md:p-8 md:pb-4">
      <Label>Your message</Label>
      <div className="dot-grid rounded-2xl bg-wabg p-4">
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.2, duration: 0.4, ease: EASE }}
          className="ml-auto max-w-[94%] whitespace-pre-line rounded-[14px_14px_4px_14px] bg-wa px-3.5 py-3 text-[16px] leading-6 text-ink shadow-[0_1px_1px_rgba(16,24,40,.08)]"
        >
          <strong className="font-semibold">{tone === "hinglish" ? "Quote se pehle confirm kar do:" : "Before I quote, could you confirm:"}</strong>
          {"\n"}
          {msg || "(tick a question to add it)"}
        </motion.div>
      </div>
      <CopyButton text={msg} size="lg" className="w-full" />
    </div>
  );
  return (
    <Reveal as="article" className={`${card} flex-[1.3_1_520px]`}>
      <SlideCard front={front} back={back} next="Preview the message" />
    </Reveal>
  );
}

// ---------------------------------------------------------------- 2. Hinglish

function HinglishCard() {
  const front = (
    <div className="flex flex-col gap-[18px] p-6 pb-4 md:p-8 md:pb-4">
      <Head icon={<Quote className="size-[22px]" />} iconCls="bg-unb text-un" title="Speaks Hinglish" body="Client words stay exactly as written." />
      <p className="m-0 font-serif text-[22px] leading-9 md:text-[24px] md:leading-[38px]">
        bhai ek website chahiye, <Paint kind="u" delay={0.2}>modern sa</Paint>, <Paint kind="c" delay={0.45}>budget 20k tak</Paint>, jaldi chahiye{" "}
        <Paint kind="c" delay={0.7}>diwali se pehle</Paint>
      </p>
      <div className="flex flex-col gap-2">
        <Label>You reply</Label>
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ delay: 1, ease: EASE }}
          className="max-w-[88%] self-end rounded-[14px_14px_4px_14px] bg-wa px-3.5 py-2.5 text-[16px] leading-[23px] text-ink shadow-[0_1px_1px_rgba(16,24,40,.08)]"
        >
          {SLOT_BY_ID.revisions.question.hinglish.withDefault}
        </motion.div>
      </div>
    </div>
  );
  const rows: [StatusKind, string, ReactNode][] = [
    ["confirmed", "Budget", <span key="b" className="hx hx-c font-serif italic">“budget 20k tak”</span>],
    ["confirmed", "Deadline", <span key="d" className="hx hx-c font-serif italic">“diwali se pehle”</span>],
    ["unclear", "Logo and look", <span key="l"><strong className="font-semibold text-un">modern sa</strong>: no testable meaning</span>],
  ];
  const back = (
    <div className="flex flex-col gap-3 p-6 pb-4 md:p-8 md:pb-4">
      <Label>What BriefReady found</Label>
      <ul className="m-0 list-none p-0">
        {rows.map(([k, n, t], i) => (
          <motion.li
            key={n}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.15 + i * 0.1, ease: EASE }}
            className={`flex flex-col gap-1 py-3 ${i ? "border-t border-line" : ""}`}
          >
            <span className="flex items-center gap-2.5"><StatusChip kind={k} size="sm" /><span className="text-[16px] font-semibold">{n}</span></span>
            <span className="text-[16px] text-body">{t}</span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
  return (
    <Reveal as="article" delay={0.08} className={`${card} flex-[1_1_380px]`}>
      <SlideCard front={front} back={back} next="See the brief" />
    </Reveal>
  );
}

function Paint({ kind, delay, children }: { kind: "c" | "u" | "r"; delay: number; children: ReactNode }) {
  return (
    <motion.mark
      className={`hx ${kind === "c" ? "hx-c" : kind === "u" ? "hx-u" : "hx-r"} text-inherit`}
      initial={{ backgroundSize: "0% 100%, 0% 2px" }}
      whileInView={{ backgroundSize: "100% 100%, 100% 2px" }}
      viewport={{ once: true, amount: 1 }}
      transition={{ duration: 0.6, delay, ease: EASE }}
    >
      {children}
    </motion.mark>
  );
}

// ---------------------------------------------------------------- 3. gaps close from the reply

function ReplyCard() {
  const [applied, setApplied] = useState(false);
  const gaps: [string, string][] = [["Text and photos", "photos aur menu text main bhej dunga"], ["Final approval", "final OK main hi dunga"]];
  return (
    <Reveal as="article" className={`${card} flex-[1_1_440px] gap-[18px] p-6 md:p-8`}>
      <Head icon={<MessageSquareReply className="size-[22px]" />} iconCls="bg-repb text-rep" title="Gaps close from the reply" body="Paste their answer. The brief updates itself." />
      <p className="m-0 font-serif text-[20px] leading-[34px] md:text-[21px]">
        haan theek hai.{" "}
        {gaps.map(([, q], i) => (
          <span key={q}>
            <motion.mark
              className="hx hx-r text-inherit"
              initial={false}
              animate={{ backgroundSize: applied ? "100% 100%, 100% 2px" : "0% 100%, 0% 2px" }}
              transition={{ duration: 0.6, delay: applied ? 0.1 + i * 0.25 : 0, ease: EASE }}
            >
              {q}
            </motion.mark>
            .{" "}
          </span>
        ))}
      </p>
      <ul className="m-0 list-none p-0">
        {gaps.map(([n, q], i) => (
          <li key={n} className={`flex flex-col gap-1 py-2.5 ${i ? "border-t border-line" : ""}`}>
            <span className="flex items-center gap-2.5">
              <StatusChip kind={applied ? "reply" : "missing"} size="sm" />
              <span className="text-[16px] font-semibold">{n}</span>
            </span>
            <AnimatePresence initial={false} mode="wait">
              <motion.span
                key={applied ? "y" : "n"}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ delay: applied ? 0.2 + i * 0.25 : 0 }}
                className="text-[15px] text-body"
              >
                {applied ? <span className="font-serif italic text-ink">“{q}”</span> : "Not mentioned"}
              </motion.span>
            </AnimatePresence>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setApplied((a) => !a)}
        className={`mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-[10px] text-[15px] font-semibold transition-colors ${
          applied ? "border border-line2 text-ink hover:bg-soft" : "bg-ink text-white hover:bg-[#1d2939]"
        }`}
      >
        {applied ? <><RotateCcw className="size-4" aria-hidden="true" /> Reset</> : <><MessageSquareReply className="size-4" aria-hidden="true" /> Apply the reply</>}
      </button>
    </Reveal>
  );
}

// ---------------------------------------------------------------- 4. know when to quote

const START: StatusKind[] = ["missing", "missing", "confirmed", "missing", "unclear", "confirmed", "missing", "confirmed", "unclear", "missing", "missing"];
const FILL_ORDER = [0, 1, 3, 4, 6, 8, 9, 10];
const FILL_AS: StatusKind[] = ["reply", "reply", "user", "reply", "user", "reply", "user", "user"];
const CELL: Record<StatusKind, string> = { confirmed: "bg-okbar", reply: "bg-repbar", user: "bg-youbar", unclear: "bg-unbar", missing: "bg-soft2" };

function ReadyCard() {
  const [n, setN] = useState(0);
  const cells = START.map((k, i) => {
    const at = FILL_ORDER.indexOf(i);
    return at >= 0 && at < n ? FILL_AS[at] : k;
  });
  const settled = cells.filter((k) => k !== "missing" && k !== "unclear").length;
  const ready = n >= 6; // the P1 and P2 decisions are settled
  return (
    <Reveal as="article" delay={0.08} className={`${card} flex-[1_1_440px] gap-[18px] p-6 md:p-8`}>
      <Head icon={<BadgeCheck className="size-[22px]" />} iconCls="bg-okb text-ok" title="Know when to quote" body="One bar tells you what’s still open." />
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="relative inline-grid">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={ready ? "r" : "h"}
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.7 }}
              transition={{ type: "spring", stiffness: 420, damping: 22 }}
              className={`inline-flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-[7px] pl-2 pr-2.5 text-[13px] font-semibold ${ready ? "bg-ok text-white" : "bg-unb text-un"}`}
            >
              {ready ? <CircleCheckBig className="size-[15px]" aria-hidden="true" /> : null}
              {ready ? "Ready to quote" : n >= 4 ? "Almost there" : "High risk"}
            </motion.span>
          </AnimatePresence>
        </span>
        <span className="text-[16px] font-medium leading-[22px] text-body" aria-live="polite">{settled} of 11 decisions settled</span>
      </div>
      <div className="grid grid-cols-11 gap-1" aria-hidden="true">
        {cells.map((k, i) => (
          <motion.span
            key={i}
            layout
            animate={{ scaleY: k === START[i] ? 1 : [1, 1.5, 1] }}
            transition={{ duration: 0.35 }}
            className={`h-3 rounded-[4px] transition-colors duration-500 ${CELL[k]}`}
          />
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-body">
        {([["bg-okbar", "Client said"], ["bg-repbar", "From reply"], ["bg-youbar", "By you"], ["bg-unbar", "Unclear"], ["bg-soft2 border border-line2", "Missing"]] as const).map(([c, t]) => (
          <span key={t} className="inline-flex items-center gap-1.5"><i className={`size-2.5 rounded-[3px] ${c}`} />{t}</span>
        ))}
      </div>
      <button
        type="button"
        onClick={() => setN((v) => (v >= FILL_ORDER.length ? 0 : v + 1))}
        className={`mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-[10px] text-[15px] font-semibold transition-colors ${
          n >= FILL_ORDER.length ? "border border-line2 text-ink hover:bg-soft" : "bg-ink text-white hover:bg-[#1d2939]"
        }`}
      >
        {n >= FILL_ORDER.length ? <><RotateCcw className="size-4" aria-hidden="true" /> Start again</> : "Settle the next point"}
      </button>
    </Reveal>
  );
}

export function Features() {
  return (
    <Section id="features" tone="page" field={2}>
      <Heading eyebrow="Features" title="Everything a careful freelancer would ask." />
      {/* two cards per row on wide screens (their widths decide the wrap); one swipeable row on phones */}
      <Rail label="Features" className="flex flex-wrap items-stretch gap-5">
        <QuestionsCard />
        <HinglishCard />
        <ReplyCard />
        <ReadyCard />
      </Rail>
    </Section>
  );
}

// ---------------------------------------------------------------- before and after

function Typing() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex w-max gap-1 self-end rounded-[14px_14px_4px_14px] bg-wa px-3.5 py-3" aria-label="typing">
      {[0, 1, 2].map((i) => (
        <motion.span key={i} className="size-1.5 rounded-full bg-mute" animate={{ y: [0, -3, 0] }} transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.15 }} />
      ))}
    </motion.div>
  );
}

export function BeforeAfter() {
  // Each side plays when it is on screen: on phones "What you send back" is a screen below
  // "What the client sent", so it waits until you reach it instead of playing out of sight.
  const ref = useRef<HTMLDivElement>(null);
  const sendRef = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.15 });
  const sendInView = useInView(sendRef, { once: true, amount: 0.3 });
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const found4 = step >= 4;
  useEffect(() => {
    if (!inView) return;
    const ts = [300, 900, 1300, 1700].map((t, i) => setTimeout(() => setStep((s) => Math.max(s, i + 1)), t));
    return () => ts.forEach(clearTimeout);
  }, [inView, run]);
  useEffect(() => {
    if (!sendInView || !found4) return;
    const ts = [400, 1000, 2200, 3200, 3900].map((t, i) => setTimeout(() => setStep((s) => Math.max(s, i + 5)), t));
    return () => ts.forEach(clearTimeout);
  }, [sendInView, found4, run]);

  const found: [StatusKind, string][] = [["confirmed", "Budget"], ["confirmed", "Deadline"], ["unclear", "“modern sa”"], ["missing", "7 decisions"]];
  const appear = (at: number) => ({ initial: { opacity: 0, y: 10, scale: 0.97 }, animate: step >= at ? { opacity: 1, y: 0, scale: 1 } : { opacity: 0, y: 10, scale: 0.97 }, transition: { duration: 0.4, ease: EASE } });

  return (
    <Section tone="white" field={3}>
      <Heading eyebrow="Before and after" title={<>From “jaldi chahiye” to a clear reply.</>} />
      <div ref={ref} className="flex flex-wrap items-start gap-6">
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3.5">
          <Label>What the client sent</Label>
          <div className="flex flex-1 flex-col gap-3 rounded-3xl border border-line bg-wabg p-6 shadow-card [background-image:radial-gradient(rgba(16,24,40,.06)_1px,transparent_1px)] [background-size:16px_16px]">
            <motion.div {...appear(1)} className="max-w-[88%] self-start rounded-[14px_14px_14px_4px] bg-white px-3.5 py-2.5 text-[17px] leading-[25px] shadow-[0_1px_1px_rgba(16,24,40,.08)]">
              bhai ek website chahiye apne cafe ke liye, modern sa, menu aur photos daalne hai, budget 20k tak, jaldi chahiye diwali se pehle
            </motion.div>
            <motion.div {...appear(2)} className="mt-1.5 flex flex-col gap-1.5 rounded-2xl border border-line bg-white px-5 py-[18px]">
              <Label>BriefReady found</Label>
              {found.map(([k, t], i) => (
                <motion.div key={t} {...appear(2 + i)} className={`flex items-center gap-3 py-2.5 ${i ? "border-t border-line" : ""}`}>
                  <StatusChip kind={k} />
                  <span className="text-[17px] font-semibold leading-[22px]">{t}</span>
                </motion.div>
              ))}
            </motion.div>
          </div>
        </div>
        <div className="flex min-w-0 flex-[1_1_420px] flex-col gap-3.5">
          <span className="font-mono text-[12.5px] font-medium uppercase leading-[18px] tracking-[0.04em] text-ok">What you send back</span>
          <div ref={sendRef} className="flex min-h-[300px] flex-1 flex-col gap-3 rounded-3xl md:min-h-[420px] border border-line bg-wabg p-6 shadow-card [background-image:radial-gradient(rgba(16,24,40,.06)_1px,transparent_1px)] [background-size:16px_16px]">
            <AnimatePresence>{step >= 5 && step < 7 && <Typing key="t" />}</AnimatePresence>
            <motion.div {...appear(7)} className={`max-w-[92%] self-end rounded-[14px_14px_4px_14px] bg-wa px-3.5 py-3 shadow-[0_1px_1px_rgba(16,24,40,.08)] ${step < 7 ? "hidden" : ""}`}>
              <div className="whitespace-pre-line text-[17px] leading-[26px]">
                <strong className="font-semibold">Maine yeh samjha:</strong> Budget 20k tak, diwali se pehle{"\n"}
                <strong className="font-semibold">Quote se pehle confirm kar do:</strong>{"\n"}1. 2 rounds of changes theek hai?{"\n"}2. Menu text aur photos aap bhejoge?{"\n"}
                Sab sahi hai toh <strong className="font-semibold">YES</strong> reply kar do.
              </div>
            </motion.div>
            <motion.div {...appear(8)} className="max-w-[88%] self-start rounded-[14px_14px_14px_4px] bg-white px-3.5 py-2.5 text-[17px] leading-[25px] shadow-[0_1px_1px_rgba(16,24,40,.08)]">
              <strong className="font-semibold">YES.</strong> Photos kal bhej dunga.
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.6 }}
              animate={step >= 9 ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
              transition={{ type: "spring", stiffness: 380, damping: 20 }}
              className="flex items-center gap-3 pt-1"
            >
              <span className="inline-flex h-[30px] items-center gap-1.5 rounded-[7px] bg-ok pl-2 pr-2.5 text-[13px] font-semibold text-white">
                <CircleCheckBig className="size-[15px]" aria-hidden="true" /> Ready to quote
              </span>
              <button
                type="button"
                onClick={() => { setStep(0); setRun((r) => r + 1); }}
                className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-[13px] font-medium text-body hover:bg-white/70 hover:text-ink"
              >
                <RotateCcw className="size-3.5" aria-hidden="true" /> Play again
              </button>
            </motion.div>
          </div>
        </div>
      </div>
    </Section>
  );
}
