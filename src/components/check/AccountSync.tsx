"use client";

// Saves this device's checks and locked scopes to the account, only after the person turned it on
// (dashboard → "Save my briefs and scopes"), and opens saved ones from the dashboard's links
// (/check#open=brief:<id>). With saving off it makes no requests.

import { useCallback, useEffect, useRef } from "react";
import { toast } from "sonner";
import { localWork, print, toFetch, toSend, workKey, type WorkItem, type WorkRow } from "@/lib/engine/work";
import { maskPersonalInfo } from "@/lib/privacy/mask";
import type { LockedScope } from "@/lib/types";
import { dealsStore, recentStore, saveRecent, scopeChecksStore, scopesStore, syncStore, upgradeScopes, type RecentCheck, type SavedDeal } from "../storage";
import { MAX_SCOPES } from "../scopeView";
import { useCheck } from "./CheckProvider";

const API = "/api/me/work";
const here = () => localWork(recentStore.get(), scopesStore.get(), dealsStore.get(), scopeChecksStore.get());
const call = async (url: string, init?: RequestInit): Promise<{ status: number; body: Record<string, unknown> } | null> => {
  try {
    const r = await fetch(url, init);
    return { status: r.status, body: (await r.json()) as Record<string, unknown> };
  } catch {
    return null; // offline: the next change tries again
  }
};
const fetchItem = async (r: { kind: string; id: string }) => ((await call(`${API}?kind=${r.kind}&id=${encodeURIComponent(r.id)}`))?.body.item as WorkItem | undefined) ?? null;

/** Puts an account copy into this browser. */
function place(x: WorkItem): void {
  if (x.kind === "brief") recentStore.set((l) => saveRecent(l, { ...(x.data as unknown as RecentCheck), id: x.id, at: x.at }));
  else {
    const d = x.data as { scope: LockedScope; deal?: SavedDeal; check?: string };
    const [scope] = upgradeScopes([d.scope]);
    scopesStore.set((l) => (l.some((s) => s.id === x.id) ? l.map((s) => (s.id === x.id ? scope : s)) : [scope, ...l].slice(0, MAX_SCOPES)));
    if (d.deal) dealsStore.set((m) => ({ ...m, [x.id]: d.deal! }));
    if (d.check) scopeChecksStore.set((m) => ({ ...m, [x.id]: d.check! }));
  }
}
/** Remembers that this device and the account now have the same copy. */
function mark(keys: string[], at: Record<string, string>): void {
  const now = new Map(here().map((x) => [workKey(x), x]));
  syncStore.set((s) => ({ ...s, marks: { ...s.marks, ...Object.fromEntries(keys.flatMap((k) => (now.has(k) ? [[k, { h: print(now.get(k)!.data), at: at[k] }]] : []))) } }));
}

export function AccountSync({ onScope }: { onScope: (id: string) => void }) {
  const c = useCheck();
  const sync = syncStore.use();
  const recents = recentStore.use(), scopes = scopesStore.use(), deals = dealsStore.use(), checks = scopeChecksStore.use();
  const busy = useRef(false);
  const check = useRef(c);
  useEffect(() => { check.current = c; });

  /** Takes the account's copy, on screen too, unless the check on screen has edits not saved yet. */
  const take = useCallback((x: WorkItem) => {
    const now = check.current.current(), mine = recentStore.get().find((r) => r.id === x.id);
    const shown = x.kind === "brief" && now.id === x.id && !!mine;
    const view = (choices: unknown, replies: unknown, text: unknown) => JSON.stringify([choices, replies ?? [], text]);
    if (shown && view(now.choices, now.replies, maskPersonalInfo(now.text ?? "").text) !== view(mine.choices, mine.replies, mine.request)) return;
    place(x);
    mark([workKey(x)], { [workKey(x)]: x.at });
    if (shown) check.current.openRecent({ ...(x.data as unknown as RecentCheck), id: x.id, at: x.at });
  }, []);

  // Opened from the dashboard.
  useEffect(() => {
    const m = /^#open=(brief|scope):([\w-]+)$/.exec(window.location.hash);
    if (!m) return;
    window.history.replaceState(null, "", window.location.pathname);
    const want = { kind: m[1] as "brief" | "scope", id: m[2] };
    void (async () => {
      const mine = here().find((x) => workKey(x) === workKey(want));
      const theirs = await fetchItem(want);
      // Keep this device's copy if it has changes the account hasn't seen.
      const { marks } = syncStore.get();
      const unsent = !!mine && (!theirs || (toSend([mine], marks).length > 0 && (!!marks[workKey(mine)] || mine.at > theirs.at)));
      const x = unsent ? mine : theirs;
      if (!x) { toast("Couldn’t open this from your account. Try again from “Your deals”."); return; }
      if (!unsent) { place(x); mark([workKey(x)], { [workKey(x)]: x.at }); }
      if (x.kind === "brief") c.openRecent({ ...(x.data as unknown as RecentCheck), id: x.id, at: x.at });
      else onScope(x.id);
    })();
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // On opening /check: bring this device's copies up to date with changes made on another one.
  useEffect(() => {
    if (!sync.on) return;
    void (async () => {
      const r = await call(API);
      if (r?.status !== 200 || r.body.who !== syncStore.get().who) return;
      for (const row of toFetch(here(), syncStore.get().marks, r.body.items as WorkRow[])) {
        const x = await fetchItem(row);
        // Changed here while we were asking: keep this one, it is sent next.
        if (!x || !toFetch(here(), syncStore.get().marks, [row]).length) continue;
        take(x);
      }
    })();
  }, [sync.on, take]);

  // Send what changed, a moment after the last change.
  useEffect(() => {
    if (!sync.on) return;
    const t = setTimeout(async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const todo = toSend(here(), syncStore.get().marks);
        for (let i = 0; i < todo.length; i += 5) {
          const part = todo.slice(i, i + 5);
          const r = await call(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ who: syncStore.get().who, items: part }) });
          if (r?.status === 409) syncStore.set((s) => ({ ...s, on: false }));
          if (r?.status !== 200) return;
          // Mark what was sent, not what is here now: it may have changed meanwhile. Deleted from the
          // account earlier ("gone"): marked too, so it isn't offered again.
          const sent = new Map(part.map((x) => [workKey(x), x]));
          syncStore.set((s) => ({ ...s, marks: { ...s.marks, ...Object.fromEntries([...(r.body.saved as string[]), ...(r.body.gone as string[])].map((k) => [k, { h: print(sent.get(k)!.data), at: sent.get(k)!.at }])) } }));
          for (const k of r.body.newer as string[]) {
            const x = await fetchItem(sent.get(k)!);
            if (x) take(x);
          }
        }
      } finally {
        busy.current = false;
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [sync, recents, scopes, deals, checks, take]);

  return null;
}
