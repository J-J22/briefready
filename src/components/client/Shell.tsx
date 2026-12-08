"use client";

// The frame around the pages a client opens from a link (/c and /d). Everything they show comes from
// the part after the #, which browsers never send to a server.

import { useSyncExternalStore, type ReactNode } from "react";
import { MotionConfig } from "motion/react";
import { Logo, Wordmark } from "../parts";

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
/** The part after #. Null on the server, which never sees it. */
const useHash = () => useSyncExternalStore<string | null>(subscribe, () => window.location.hash, () => null);

/** Reads the link and shows it, or says plainly that it's broken. */
export function LinkShell<T>({ decode, children }: { decode: (hash: string) => T | null; children: (data: T, hash: string) => ReactNode }) {
  const hash = useHash();
  const data = hash === null ? null : decode(hash);
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh bg-page print:min-h-0 print:bg-white">
        <header className="flex items-center gap-2.5 bg-night px-4 py-3 print:hidden sm:px-6">
          <Logo size={28} />
          <Wordmark size={18} />
        </header>
        {hash === null ? null : data ? children(data, hash) : (
          <main className="mx-auto max-w-[640px] px-4 py-12">
            <h1 className="m-0 text-[24px] font-semibold tracking-[-0.01em] text-ink">This link is broken or incomplete</h1>
            <p className="mt-2 text-[16px] leading-6 text-body">Part of it may have been cut off. Ask the person who sent it to send the full link again.</p>
          </main>
        )}
      </div>
    </MotionConfig>
  );
}
