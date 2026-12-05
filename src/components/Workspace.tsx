"use client";

// The one screen: paste box → risk meter → two panes (client's words | brief) → send panel.
// Step 2 (Gate 1): everything runs in the browser with the rules engine, instantly, on every keystroke.
// The AI upgrade (/api/review), answers, tone switches and the reply box come in later steps.

import { useDeferredValue, useMemo, useState } from "react";
import { buildReview } from "@/lib/engine/review";
import { maskPersonalInfo, maskSummary } from "@/lib/privacy/mask";
import { TopBar } from "./TopBar";
import { PasteBox } from "./PasteBox";
import { RiskMeter } from "./RiskMeter";
import { ClientPane } from "./ClientPane";
import { BriefPane } from "./BriefPane";
import { SendPanel } from "./SendPanel";
import { MobileTabs, type Tab } from "./MobileTabs";

export function Workspace() {
  const [text, setText] = useState("");
  const [tab, setTab] = useState<Tab>("said");

  // Typing stays smooth on slow phones: the check runs on a deferred copy of the text.
  const deferred = useDeferredValue(text);
  const masked = useMemo(() => maskPersonalInfo(deferred), [deferred]);
  const review = useMemo(
    () => (masked.text.trim() ? buildReview({ request: masked.text }) : null),
    [masked.text],
  );

  // On phones only one part shows at a time; from md up everything shows.
  const show = (t: Tab) => `${tab === t ? "block" : "hidden"} md:block`;

  return (
    <div className="flex-1 w-full max-w-[1120px] mx-auto md:py-6 md:px-4">
      <div className="bg-soft md:border md:border-line md:rounded-2xl overflow-hidden md:shadow-[0_10px_30px_rgba(15,47,51,0.08)]">
        <TopBar review={review} />
        <PasteBox value={text} onChange={setText} />
        <RiskMeter review={review} />
        <MobileTabs tab={tab} onChange={setTab} />

        <div className="grid gap-3 p-3 md:grid-cols-[5fr_7fr]">
          <div className={`${show("said")} md:sticky md:top-3 md:self-start`}>
            <ClientPane review={review} maskNote={maskSummary(masked)} />
          </div>
          <div className={show("brief")}>
            <BriefPane review={review} />
          </div>
        </div>

        <div className={`${show("send")} px-3 pb-3`}>
          <SendPanel review={review} />
        </div>
      </div>

      <footer className="px-4 py-4 text-[12.5px] text-mute">
        Nothing you paste is stored. Phone numbers and emails are hidden before the check.
        Briefs are drafts to agree with your client, not legal advice.
      </footer>
    </div>
  );
}
