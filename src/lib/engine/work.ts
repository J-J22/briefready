// Saving briefs and locked scopes to the freelancer's account. Off until they turn it on, on each
// device. Pure: what to send, what is newer elsewhere. The server side is lib/api/handleWork.ts.
//
// The device and the account each keep their copy. Removing something from this browser never
// deletes it from the account; that is done on the dashboard. What is deleted there stays deleted,
// even if another device still has a copy, until saving is turned on again on a device that has it.

import type { LockedScope } from "@/lib/types";

export type WorkKind = "brief" | "scope";
export type WorkItem = { kind: WorkKind; id: string; at: string; data: Record<string, unknown> };
/** deal: for a scope whose proposal was shared, that deal's id (so the deal page finds its briefing). */
export type WorkRow = { kind: WorkKind; id: string; at: string; title: string; deal?: string };
/** What this device last sent or fetched, per item: a fingerprint of the content, and when. */
export type Marks = Record<string, { h: string; at: string }>;
/** who = the account this device saves to. Another account signed in here gets nothing. */
export type SyncState = { on: boolean; who: string; marks: Marks };

export const workKey = (x: { kind: WorkKind; id: string }) => `${x.kind}:${x.id}`;

/** Short fingerprint (not for security): only says "changed since last time". */
export function print(data: unknown): string {
  const s = JSON.stringify(data);
  let a = 0x811c9dc5, b = 5381;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 0x01000193); b = (Math.imul(b, 33) + c) | 0; }
  return `${s.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`;
}

/** This device's checks and scopes as account items. A scope takes its quote along. */
/** (The demo account's samples are left out.) */
export function localWork(recents: { id: string; at: string }[], scopes: LockedScope[], deals: Record<string, unknown>, checks: Record<string, string>): WorkItem[] {
  return [
    ...recents.map(({ at, ...data }) => ({ kind: "brief" as const, id: data.id, at, data })),
    ...scopes.map((scope) => ({ kind: "scope" as const, id: scope.id, at: scope.lockedAt, data: { scope, ...(deals[scope.id] ? { deal: deals[scope.id] } : {}), ...(checks[scope.id] ? { check: checks[scope.id] } : {}) } })),
  ].filter((x) => !x.id.startsWith("demo-"));
}

/** Items changed since they were last sent. One never sent keeps its own date, so an old copy on
 *  this device can't replace a newer one in the account; a later change counts as made now. */
export function toSend(items: WorkItem[], marks: Marks, now = new Date()): WorkItem[] {
  return items.flatMap((x) => {
    const m = marks[workKey(x)];
    return !m ? [x] : m.h === print(x.data) ? [] : [{ ...x, at: now.toISOString() }];
  });
}

/** Items the account has a newer copy of, where nothing was changed on this device since. */
export function toFetch(items: WorkItem[], marks: Marks, rows: WorkRow[]): WorkRow[] {
  const account = new Map(rows.map((r) => [workKey(r), r]));
  return items.flatMap((x) => {
    const m = marks[workKey(x)], r = account.get(workKey(x));
    return m && r && r.at > m.at && m.h === print(x.data) ? [r] : [];
  });
}
