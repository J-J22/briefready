"use client";

// The way from the landing page into /check and back, made to feel like one screen: the hero's
// message box glides into /check's message card (React's <ViewTransition>, styles in globals.css).
//
// It lives in the root layout because Next keeps visited pages alive in the background: /check is
// shown again rather than started again, so each hand-off gets a number and /check restarts its
// check when the number changes. Without that, a second message would show the first one's brief.

import { addTransitionType, createContext, startTransition, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { writeCurrent, type Current } from "./handoff";

/** The message box only glides when the hero is on screen; from further down the pages just fade. */
const FROM_BOX = "from-box";
const HERO_IN_VIEW = 80; // px scrolled

type Handoff = {
  seq: number;
  current: Current | null;
  /** Open /check with this check, or with the one it already has. */
  go: (c?: Current) => void;
  /** True while /check is the page on screen. */
  onCheckRef: { current: boolean };
};

const Ctx = createContext<Handoff | null>(null);

export function useHandoff(): Handoff {
  const h = useContext(Ctx);
  if (!h) throw new Error("useHandoff needs <HandoffProvider>");
  return h;
}

export function HandoffProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<{ seq: number; current: Current | null }>({ seq: 0, current: null });
  // Where the landing page was scrolled to when we left it; null if we didn't come from it.
  const leftAtRef = useRef<number | null>(null);
  const onCheckRef = useRef(false);
  useAnimatedBack(leftAtRef, onCheckRef);

  const go = useCallback((c?: Current) => {
    leftAtRef.current = window.scrollY;
    if (c) {
      const current = writeCurrent(c);
      setState((s) => ({ seq: s.seq + 1, current }));
    }
    router.push("/check", { transitionTypes: window.scrollY < HERO_IN_VIEW ? [FROM_BOX] : [] });
  }, [router]);

  const value = useMemo(() => ({ ...state, go, onCheckRef }), [state, go]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** A link to /check that plays the hand-off (and still works as a plain link in a new tab). */
export function CheckLink({ onNavigate, ...props }: Omit<ComponentProps<typeof Link>, "href">) {
  const { go } = useHandoff();
  return (
    <Link
      {...props}
      href="/check"
      onNavigate={(e) => {
        onNavigate?.(e);
        e.preventDefault();
        go();
      }}
    />
  );
}

/** The browser's Back button, from /check to the hero, plays the same animation in reverse.
 *  React skips view transitions while a popstate event is being handled, so the event is held and
 *  passed on to Next a moment later. Only when the landing page was at its top: otherwise the
 *  browser has a scroll position to restore, and that has to happen straight away.
 *  It has to hear the event before Next does, and listeners run in the order they were added: this
 *  runs in the root layout, whose effects come before the router's. If Next ever hears it first,
 *  /check is already gone (`onCheckRef` is false) and Back simply works without the animation. */
function useAnimatedBack(leftAtRef: { readonly current: number | null }, onCheckRef: { readonly current: boolean }): void {
  useEffect(() => {
    let passing = false;
    const onPop = (e: PopStateEvent) => {
      if (passing || !onCheckRef.current || !("startViewTransition" in document)) return;
      if (window.location.pathname !== "/" || window.location.hash) return;
      if (leftAtRef.current === null || leftAtRef.current >= HERO_IN_VIEW) return;
      e.stopImmediatePropagation();
      setTimeout(() => {
        passing = true;
        startTransition(() => {
          addTransitionType(FROM_BOX);
          window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
        });
        passing = false;
      }, 0);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [leftAtRef, onCheckRef]);
}

/** /check calls this, so the Back button knows which page is showing. */
export function useOnCheck(): void {
  const { onCheckRef } = useHandoff();
  useLayoutEffect(() => {
    onCheckRef.current = true;
    return () => {
      onCheckRef.current = false;
    };
  }, [onCheckRef]);
}
