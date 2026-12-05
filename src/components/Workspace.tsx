"use client";

// The one screen: paste → instant check → see the proof → fill gaps → send.
// Everything runs in the browser with the rules engine (Gate 1). The freelancer's own actions
// (answers, ticks, project type) are kept apart from the engine's Review and replayed onto it,
// so they survive edits to the message and Undo is simple. The AI upgrade (/api/review) and the
// client-reply box come next.

import { useDeferredValue, useEffect, useMemo, useReducer, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Lock } from "lucide-react";
import { toast } from "sonner";
import type { ProjectType, SlotId } from "@/lib/types";
import { buildReview, openDecisions } from "@/lib/engine/review";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { maskPersonalInfo, maskSummary } from "@/lib/privacy/mask";
import { Header } from "./Header";
import { Hero, HowItWorks, PasteCard } from "./PasteCard";
import { RiskBar } from "./RiskBar";
import { ClientPane } from "./ClientPane";
import { BriefPane } from "./BriefPane";
import { SendPanel } from "./SendPanel";
import { MobileTabs, type Tab } from "./MobileTabs";
import { recentStore, saveRecent, type RecentCheck } from "./storage";
import { NO_CHOICES, applyChoices, type Choices } from "./view";

type State = {
  text: string;
  checkId: string; // one id per brief, so "Recent" updates the same entry while you work
  sample: number | null;
  projectType?: ProjectType; // only when the user changed it
  choices: Choices;
};

type Action =
  | { type: "text"; text: string; newId: string }
  | { type: "load"; text: string; id: string; sample: number | null; projectType?: ProjectType; choices?: Choices }
  | { type: "answer"; slot: SlotId; value: string }
  | { type: "unanswer"; slot: SlotId }
  | { type: "tick"; slot: SlotId; on: boolean }
  | { type: "projectType"; projectType: ProjectType };

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case "text":
      // Starting from an empty box is a new brief.
      return s.text.trim()
        ? { ...s, text: a.text, sample: null }
        : { text: a.text, checkId: a.newId, sample: null, choices: NO_CHOICES };
    case "load":
      return { text: a.text, checkId: a.id, sample: a.sample, projectType: a.projectType, choices: a.choices ?? NO_CHOICES };
    case "answer":
      return { ...s, choices: { ...s.choices, answers: [...s.choices.answers.filter((x) => x.slot !== a.slot), { slot: a.slot, value: a.value }] } };
    case "unanswer":
      return { ...s, choices: { ...s.choices, answers: s.choices.answers.filter((x) => x.slot !== a.slot) } };
    case "tick":
      return { ...s, choices: { ...s.choices, ticks: { ...s.choices.ticks, [a.slot]: a.on } } };
    case "projectType":
      return { ...s, projectType: a.projectType };
  }
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now()));

export function Workspace() {
  const [s, dispatch] = useReducer(reducer, { text: "", checkId: "", sample: null, choices: NO_CHOICES });
  const [tab, setTab] = useState<Tab>("brief");
  const [active, setActive] = useState<string | null>(null);

  // Typing stays smooth on slow phones: the check runs on a deferred copy of the text.
  const text = useDeferredValue(s.text);
  const masked = useMemo(() => maskPersonalInfo(text), [text]);
  const base = useMemo(
    () => (masked.text.trim() ? buildReview({ request: masked.text, projectType: s.projectType }) : null),
    [masked.text, s.projectType],
  );
  const review = useMemo(() => (base ? applyChoices(base, s.choices) : null), [base, s.choices]);

  // Remember this check on this device (masked text only), a moment after the last change.
  useEffect(() => {
    if (!masked.text.trim() || !s.checkId) return;
    const t = setTimeout(() => {
      recentStore.set((list) => saveRecent(list, {
        id: s.checkId, at: new Date().toISOString(), request: masked.text, projectType: s.projectType, choices: s.choices,
      }));
    }, 1200);
    return () => clearTimeout(t);
  }, [masked.text, s.checkId, s.projectType, s.choices]);

  const answer = (slot: SlotId, value: string, name: string) => {
    dispatch({ type: "answer", slot, value });
    toast(`${name}: ${value}`, {
      description: "Added to the brief as your assumption.",
      action: { label: "Undo", onClick: () => dispatch({ type: "unanswer", slot }) },
    });
  };
  const openRecent = (c: RecentCheck) =>
    dispatch({ type: "load", text: c.request, id: c.id, sample: null, projectType: c.projectType, choices: c.choices });
  const pickSample = (i: number) => {
    dispatch({ type: "load", text: SAVED_SAMPLES[i].request, id: newId(), sample: i });
    setTab("brief");
  };

  // On phones only one part shows at a time; from md up everything shows.
  const show = (t: Tab) => `${tab === t ? "block" : "hidden"} md:block`;
  const openCount = review ? openDecisions(review.items).length : 0;

  return (
    <MotionConfig reducedMotion="user">
      <Header review={review} onOpenRecent={openRecent} />

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 pt-8 pb-10 space-y-6">
        <Hero />
        <PasteCard
          value={s.text}
          sample={s.sample}
          onChange={(v) => dispatch({ type: "text", text: v, newId: newId() })}
          onSample={pickSample}
          onClear={() => dispatch({ type: "load", text: "", id: "", sample: null })}
        />

        <AnimatePresence mode="wait" initial={false}>
          {!review ? (
            <motion.div key="intro" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.2 }}>
              <HowItWorks />
            </motion.div>
          ) : (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3, ease: [0.2, 0.7, 0.2, 1] }}
              className="space-y-4"
            >
              <div className="sticky top-14 z-30 -mx-4 px-4 py-2 space-y-2 bg-page/95 backdrop-blur-md">
                <RiskBar review={review} />
                <MobileTabs tab={tab} onChange={setTab} openCount={openCount} />
              </div>

              <div className="grid gap-4 md:grid-cols-[5fr_7fr] items-start">
                <div className={`${show("said")} md:sticky md:top-[136px]`}>
                  <ClientPane review={review} maskNote={maskSummary(masked)} active={active} onActive={setActive} />
                </div>
                <div className={show("brief")}>
                  <BriefPane
                    review={review}
                    active={active}
                    onActive={setActive}
                    onAnswer={answer}
                    onType={(t) => dispatch({ type: "projectType", projectType: t })}
                  />
                </div>
              </div>

              <div className={show("send")}>
                <SendPanel review={review} onTick={(slot, on) => dispatch({ type: "tick", slot, on })} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="w-full max-w-6xl mx-auto px-4 pb-8 text-[12.5px] text-faint flex items-start gap-1.5">
        <Lock className="size-3.5 mt-0.5 shrink-0" aria-hidden="true" />
        <span>
          Nothing you paste is stored on our servers. Recent checks stay on this device and can be cleared any time.
          Briefs are drafts to agree with your client, not legal advice.
        </span>
      </footer>
    </MotionConfig>
  );
}
