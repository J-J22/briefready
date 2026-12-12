"use client";

// Things remembered on this device (localStorage). Nothing here goes to our server unless the person
// turns on "Save my briefs and scopes" in their account (see check/AccountSync.tsx):
// the preferred question wording, the user's own "Not included" lines, the last few checks and the
// scopes agreed with clients.
// Only masked text is ever saved (phones/emails are already replaced), and "Clear all" removes it.

import type { AiItem } from "@/lib/engine/review";
import { useSyncExternalStore } from "react";
import type { LockedScope, ProjectType, QuestionStyle, Tone } from "@/lib/types";
import type { DealStatus } from "@/lib/api/handleDeals";
import type { Deal } from "@/lib/engine/deal";
import type { QuoteForm } from "./scopeView";
import type { SyncState } from "@/lib/engine/work";
import type { Choices } from "./view";

type Store<T> = { get: () => T; set: (next: T | ((prev: T) => T)) => void; use: () => T };

/** upgrade: brings data saved by an older version of the app up to date. */
function localStore<T>(key: string, fallback: T, upgrade: (saved: T) => T = (v) => v): Store<T> {
  const listeners = new Set<() => void>();
  let cache: { raw: string | null; value: T } = { raw: null, value: fallback };

  const get = (): T => {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(key);
    } catch {
      return cache.value; // storage blocked (private mode, settings): work from memory
    }
    if (raw === cache.raw) return cache.value;
    let value = fallback;
    try {
      if (raw !== null) value = { ...fallback, ...JSON.parse(raw) };
      if (Array.isArray(fallback)) value = (raw !== null ? JSON.parse(raw) : fallback) as T;
      value = upgrade(value);
    } catch {
      value = fallback;
    }
    cache = { raw, value };
    return value;
  };

  const set = (next: T | ((prev: T) => T)) => {
    const value = typeof next === "function" ? (next as (p: T) => T)(get()) : next;
    const raw = JSON.stringify(value);
    cache = { raw, value };
    try {
      localStorage.setItem(key, raw);
    } catch {
      /* full or blocked: keep it in memory for this visit */
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    const onStorage = (e: StorageEvent) => e.key === key && l(); // other tabs
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(l);
      window.removeEventListener("storage", onStorage);
    };
  };

  return { get, set, use: () => useSyncExternalStore(subscribe, get, () => fallback) };
}

/** reasons: add the "why I'm asking" line to each question in the copied message (off by default: shorter message). */
export type Prefs = { tone: Tone; style: QuestionStyle; reasons?: boolean; from?: string; upi?: string }; // from: name shown on the client link; upi: where the advance goes

/** The "casual" tone was saved under another name before 9 Dec. */
export function upgradeTone<T extends { tone: Tone }>(x: T): T {
  return (x.tone as string) === "whatsapp" ? { ...x, tone: "casual" } : x;
}

export const prefsStore = localStore<Prefs>("briefready.prefs.v1", { tone: "casual", style: "withDefault" }, upgradeTone);

/** The user's own "Not included" line per project type (Q11). Missing = the engine's default. */
export const notIncludedStore = localStore<Partial<Record<ProjectType, string>>>("briefready.notIncluded.v1", {});

export type RecentCheck = {
  id: string;
  at: string; // ISO time of the last change
  request: string; // masked
  projectType?: ProjectType; // only when the user changed it
  choices: Choices;
  origin?: "call"; // a call transcript, not a typed message
  replies?: string[]; // masked client replies
  replyItems?: AiItem[][]; // what the AI read in each reply
};
export const MAX_RECENT = 5;
export const recentStore = localStore<RecentCheck[]>("briefready.recent.v1", []);

/** Scopes locked before 8 Dec have no "Also agreed" list, which the engine now expects. */
export function upgradeScopes(list: LockedScope[]): LockedScope[] {
  return list.map((l) => (l.card.alsoAgreed ? l : { ...l, card: { ...l.card, alsoAgreed: [] } }));
}

/** Scopes the client said OK to, newest first (see saveScope in scopeView.ts). */
export const scopesStore = localStore<LockedScope[]>("briefready.scopes.v1", [], upgradeScopes);

/** Which check each scope was locked in (scope id → check id), so a new check of the same message starts clean. */
export const scopeChecksStore = localStore<Record<string, string>>("briefready.scopeChecks.v1", {});

/** The quote made from a locked scope, by scope id. `deal` is exactly what was sent (an acceptance
 *  must match it); `form` is what the freelancer typed, for editing; `shared` is the
 *  proposal page made from it (the key opens the freelancer's side). Editing the quote drops it. */
export type SavedDeal = { deal: Deal; form: QuoteForm; accepted?: { name: string; at: string }; shared?: { id: string; ownerKey: string } };
export function upgradeDeals(saved: Record<string, SavedDeal>): Record<string, SavedDeal> {
  return Object.fromEntries(Object.entries(saved).map(([id, d]) => [id, { ...d, deal: upgradeTone(d.deal) }]));
}
export const dealsStore = localStore<Record<string, SavedDeal>>("briefready.deals.v1", {}, upgradeDeals);

/** What the proposal page says, saved next to the quote: an acceptance made there counts here too.
 *  null = the page has expired, so it can be shared again. Ignored if the quote was changed since. */
export function withProposalStatus(all: Record<string, SavedDeal>, id: string, proposal: string, status: Pick<DealStatus, "accepted"> | null): Record<string, SavedDeal> {
  const saved = all[id];
  if (saved?.shared?.id !== proposal) return all;
  if (!status) return { ...all, [id]: { ...saved, shared: undefined } };
  return status.accepted && !saved.accepted ? { ...all, [id]: { ...saved, accepted: status.accepted } } : all;
}

/** Saving checks and scopes to an account, off until turned on for this device. The dashboard writes it too. */
export const syncStore = localStore<SyncState>("briefready.sync.v1", { on: false, who: "", marks: {} });

/** Adds or updates a check, newest first, keeping the last few. */
export function saveRecent(list: RecentCheck[], check: RecentCheck): RecentCheck[] {
  return [check, ...list.filter((c) => c.id !== check.id && c.request !== check.request)].slice(0, MAX_RECENT);
}
