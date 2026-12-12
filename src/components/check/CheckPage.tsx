"use client";

// /check: the product on its own page. No marketing copy: the message on top, the brief under it,
// the reply to send, "Client replied?", and Recent. Same parts as the old full window (Board).

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { MotionConfig } from "motion/react";
import { Briefcase, SquarePen } from "lucide-react";
import { Logo, Wordmark } from "../parts";
import { ScopesMenu } from "../scope/ScopesMenu";
import { Board, type OpenScope } from "../widget/Board";
import { RecentMenu } from "../widget/RecentMenu";
import { AccountSync } from "./AccountSync";
import { CheckProvider, useCheck } from "./CheckProvider";
import { FadePage } from "./Transitions";
import { useHandoff, useOnCheck } from "./HandoffProvider";

const noop = () => () => {};

/** False on the server and in the first (hydrating) render, true after: the check is read from
 *  this tab's storage, which the server can't see. */
function useMounted(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

function NewCheck() {
  const c = useCheck();
  if (!c.text.trim()) return null;
  return (
    <button
      type="button"
      onClick={() => {
        c.clear();
        setTimeout(() => document.getElementById("full-msg")?.focus(), 50);
      }}
      className="inline-flex h-10 items-center gap-2 rounded-[10px] px-3 text-[14px] font-medium text-haze2 transition-colors hover:bg-white/10 hover:text-white max-sm:h-11 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:whitespace-nowrap max-sm:px-1.5 max-sm:text-[12px] max-sm:leading-4"
    >
      <SquarePen className="size-4" aria-hidden="true" />
      <span>New<span className="max-sm:sr-only"> check</span></span>
    </button>
  );
}

export function CheckPage({ audio }: { audio: boolean }) {
  const [scope, setScope] = useState<OpenScope | null>(null);
  const mounted = useMounted();
  const { seq, current } = useHandoff();
  useOnCheck();
  return (
    <MotionConfig reducedMotion="user">
      <CheckProvider key={seq} start="current" handed={current}>
        <FadePage>
          <div className="flex h-dvh flex-col bg-page">
            <header className="on-dark flex flex-none items-center gap-3 border-b max-sm:gap-1.5 border-white/10 bg-night px-4 py-3 sm:px-6">
              <Link href="/" transitionTypes={["from-box"]} aria-label="BriefReady home" className="flex items-center gap-2.5 no-underline">
                <Logo size={30} />
                <span className="max-[420px]:hidden"><Wordmark size={19} /></span>
              </Link>
              <span aria-hidden="true" className="h-6 w-px bg-white/15 max-[420px]:hidden" />
              <h1 className="m-0 whitespace-nowrap text-[16px] font-medium text-haze2">Check<span className="max-[420px]:sr-only"> a message</span></h1>
              <span className="flex-1" />
              {mounted && <NewCheck />}
              {mounted && <ScopesMenu onOpen={(id) => setScope((s) => ({ id, n: (s?.n ?? 0) + 1 }))} />}
              {mounted && <RecentMenu dark />}
              {/* a server page, not a Next page: a plain link. Signed out, it leads to sign-in. */}
              <a href="/dashboard" className="inline-flex h-10 items-center gap-2 rounded-[10px] px-3 text-[14px] font-medium text-haze2 no-underline transition-colors hover:bg-white/10 hover:text-white max-sm:h-11 max-sm:flex-col max-sm:justify-center max-sm:gap-0.5 max-sm:whitespace-nowrap max-sm:px-1.5 max-sm:text-[12px] max-sm:leading-4">
                <Briefcase className="size-4" aria-hidden="true" />
                <span><span className="max-sm:sr-only">Your </span><span className="max-sm:capitalize">deals</span></span>
              </a>
              {mounted && <AccountSync onScope={(id) => setScope((s) => ({ id, n: (s?.n ?? 0) + 1 }))} />}
            </header>
            {mounted ? <main className="flex min-h-0 flex-1 flex-col"><Board audio={audio} openScope={scope} /></main> : <div className="flex-1" />}
          </div>
        </FadePage>
      </CheckProvider>
    </MotionConfig>
  );
}
