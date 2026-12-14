// Saved briefs and scopes in an account: logic behind /api/me/work.
//   GET                          → { who, demo, items: [{ kind, id, at, title }] }
//   GET ?kind=…&id=…             → { item: { kind, id, at, data } }
//   POST { who, items, again? }  → { saved, newer, gone }   newer = the account's copy is more recent;
//                                  gone = deleted from the account earlier, so not saved (again: saving was just turned on)
//   DELETE { kind, id } | { all: true }
// Only people who turned saving on send anything here. Phones and emails are already hidden by the
// browser. Kept for a year after the last change. Never logged.

import { ACCOUNT_TTL, DEMO_EMAIL, err, loadAccount, locked, type Res } from "@/lib/api/handleAccount";
import { demoJourney } from "@/lib/engine/demo";
import { workKey, type WorkItem, type WorkKind, type WorkRow } from "@/lib/engine/work";
import { maskPersonalInfo } from "@/lib/privacy/mask";
import type { LockedScope } from "@/lib/types";
import type { Store } from "@/lib/server/store";

export const MAX_WORK = { brief: 100, scope: 100 } as const;
export const MAX_ITEM_CHARS = 300_000; // an hour-long call with its replies fits
const MAX_PER_POST = 10;

const index = (uid: string) => `work:${uid}`;
const goneKey = (uid: string) => `work:${uid}:gone`; // ids only
const MAX_GONE = 500;
const itemKey = (uid: string, k: string) => `work:${uid}:${k}`;
const isKind = (x: unknown): x is WorkKind => x === "brief" || x === "scope";
const isId = (x: unknown): x is string => typeof x === "string" && /^[\w-]{1,64}$/.test(x);

async function list<T>(store: Store, key: string): Promise<T[]> {
  try { return JSON.parse((await store.get(key)) ?? "[]") as T[]; } catch { return []; }
}
const rows = (store: Store, uid: string) => list<WorkRow>(store, index(uid));

const goneIds = (store: Store, uid: string) => list<string>(store, goneKey(uid));

function title(x: WorkItem): string {
  const card = (x.data.scope as { card?: { project?: unknown } } | undefined)?.card;
  const t = x.kind === "brief" ? x.data.request : card?.project;
  return typeof t === "string" ? t.replace(/\s+/g, " ").trim().slice(0, 120) : "";
}

function read(raw: unknown, now: Date): WorkItem | null {
  const x = (raw ?? {}) as Record<string, unknown>;
  if (!isKind(x.kind) || !isId(x.id) || typeof x.at !== "string" || Number.isNaN(Date.parse(x.at))) return null;
  if (!x.data || typeof x.data !== "object" || Array.isArray(x.data) || JSON.stringify(x.data).length > MAX_ITEM_CHARS) return null;
  const item: WorkItem = { kind: x.kind, id: x.id, at: new Date(Math.min(Date.parse(x.at), now.getTime())).toISOString(), data: x.data as Record<string, unknown> };
  // The browser hides these before anything is kept; check again before it reaches our server's store.
  const hide = (t: unknown) => (typeof t === "string" ? maskPersonalInfo(t).text : t);
  const d = item.data, scope = d.scope as Record<string, unknown> | undefined;
  if (item.kind === "brief") item.data = { ...d, request: hide(d.request), ...(Array.isArray(d.replies) ? { replies: d.replies.map(hide) } : {}) };
  else if (scope && typeof scope === "object") item.data = { ...d, scope: { ...scope, request: hide(scope.request) } };
  return title(item) ? item : null;
}

/** The demo account shows one made-up brief and scope. It never keeps a visitor's own. */
function samples(now: Date): WorkItem[] {
  const at = new Date(now.getTime() - 6 * 24 * 3600 * 1000).toISOString();
  return demoJourney(now).flatMap((s): WorkItem[] =>
    s.key === "brief" ? [{ kind: "brief", id: "demo-brief", at, data: { id: "demo-brief", request: s.review.request, choices: { answers: [], ticks: {} } } }]
      : s.key === "lock" ? [{ kind: "scope", id: "demo-scope", at, data: { scope: { ...s.locked, id: "demo-scope" } } }] : []);
}

export async function listWork(store: Store, uid: string | null, pick: { kind: string | null; id: string | null } = { kind: null, id: null }, now = new Date()): Promise<Res> {
  const a = uid && (await loadAccount(store, uid));
  if (!uid || !a) return err(401, "Please sign in.");
  const demo = a.email === DEMO_EMAIL;
  if (pick.kind !== null || pick.id !== null) {
    if (!isKind(pick.kind) || !isId(pick.id)) return err(400, "Unknown item.");
    const k = workKey({ kind: pick.kind, id: pick.id });
    const raw = demo ? null : await store.get(itemKey(uid, k));
    const item = demo ? samples(now).find((s) => workKey(s) === k) : raw ? (JSON.parse(raw) as WorkItem) : undefined;
    return item ? { status: 200, body: { ok: true, item } } : err(404, "This isn't in your account any more.");
  }
  const items = demo ? samples(now).map((s) => ({ kind: s.kind, id: s.id, at: s.at, title: title(s) })) : await rows(store, uid);
  return { status: 200, body: { ok: true, who: a.email, demo, items } };
}

/** The shared proposal a scope belongs to, if it has one. */
function sharedDeal(x: WorkItem): string | null {
  const id = (x.data.deal as { shared?: { id?: unknown } } | undefined)?.shared?.id;
  return x.kind === "scope" && typeof id === "string" && /^[a-z2-9]{8}$/.test(id) ? id : null;
}

export type Briefing = { request: string; replies: string[]; call: boolean; quotes: string[]; lockedAt: string | null; revisions: { used: number; allowed: number | null } | null; open: string | null };

/** How a deal started: the client's message and replies, from the brief and scope saved to the
 *  account. null when saving was off. Same data as "Briefs and scopes"; nothing new is stored. */
export async function briefingOf(store: Store, uid: string, dealId: string): Promise<Briefing | null> {
  const get = async (k: string) => { const raw = await store.get(itemKey(uid, k)); return raw ? (JSON.parse(raw) as WorkItem) : null; };
  const list = (await rows(store, uid)).filter((r) => r.kind === "scope");
  const row = list.find((r) => r.deal === dealId);
  let item = row ? await get(workKey(row)) : null;
  // Scopes saved before 14 Dec have no deal id in the list: look inside the latest few.
  if (!item) for (const r of list.filter((x) => !x.deal).slice(0, 20)) { const x = await get(workKey(r)); if (x && sharedDeal(x) === dealId) { item = x; break; } }
  if (!item) return null;
  const scope = item.data.scope as Partial<LockedScope>;
  const check = typeof item.data.check === "string" ? await get(workKey({ kind: "brief", id: item.data.check })) : null;
  const replies = check?.data.replies;
  return {
    request: String(check?.data.request ?? scope.request ?? ""),
    replies: Array.isArray(replies) ? replies.filter((r): r is string => typeof r === "string") : [],
    call: check?.data.origin === "call",
    quotes: (scope.items ?? []).flatMap((i) => (i.quote?.text ? [i.quote.text] : [])),
    lockedAt: scope.lockedAt ?? null,
    revisions: typeof scope.revisionsUsed === "number" ? { used: scope.revisionsUsed, allowed: scope.revisionsAllowed ?? null } : null,
    open: `/check#open=scope:${item.id}`,
  };
}

export async function saveWork(raw: unknown, store: Store, uid: string | null, now = new Date()): Promise<Res> {
  const a = uid && (await loadAccount(store, uid));
  if (!uid || !a) return err(401, "Please sign in.");
  if (a.email === DEMO_EMAIL) return err(403, "The demo account doesn't keep your own work. Sign in with your email.");
  const b = (raw ?? {}) as { who?: unknown; items?: unknown; again?: unknown };
  // Saving was turned on for one account. If another one is signed in here now, send it nothing.
  if (b.who !== a.email) return err(409, "Saving on this device is for another account.");
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > MAX_PER_POST) return err(400, "Nothing to save.");
  const items = b.items.map((x) => read(x, now));
  if (items.some((x) => !x)) return err(400, "Something here couldn't be saved.");
  return locked(store, index(uid), async () => {
    let list = await rows(store, uid);
    const saved: string[] = [], newer: string[] = [], gone: string[] = [];
    const deleted = await goneIds(store, uid);
    for (const x of items as WorkItem[]) {
      const k = workKey(x), had = list.find((r) => workKey(r) === k);
      if (deleted.includes(k) && b.again !== true) { gone.push(k); continue; }
      if (had && had.at > x.at) { newer.push(k); continue; }
      await store.set(itemKey(uid, k), JSON.stringify(x), ACCOUNT_TTL);
      const deal = sharedDeal(x);
      list = [{ kind: x.kind, id: x.id, at: x.at, title: title(x), ...(deal ? { deal } : {}) }, ...list.filter((r) => r !== had)];
      saved.push(k);
    }
    list.sort((p, q) => (p.at < q.at ? 1 : -1));
    const seen = { brief: 0, scope: 0 }, keep = list.filter((r) => ++seen[r.kind] <= MAX_WORK[r.kind]);
    for (const r of list) if (!keep.includes(r)) await store.del(itemKey(uid, workKey(r)));
    await store.set(index(uid), JSON.stringify(keep), ACCOUNT_TTL);
    if (deleted.some((k) => saved.includes(k))) await store.set(goneKey(uid), JSON.stringify(deleted.filter((k) => !saved.includes(k))), ACCOUNT_TTL);
    return { status: 200, body: { ok: true, saved, newer, gone } };
  });
}

export async function deleteWork(raw: unknown, store: Store, uid: string | null): Promise<Res> {
  const a = uid && (await loadAccount(store, uid));
  if (!uid || !a) return err(401, "Please sign in.");
  if (a.email === DEMO_EMAIL) return err(403, "These are samples, so they stay.");
  const b = (raw ?? {}) as { kind?: unknown; id?: unknown; all?: unknown };
  if (b.all !== true && !(isKind(b.kind) && isId(b.id))) return err(400, "Unknown item.");
  return locked(store, index(uid), async () => {
    const list = await rows(store, uid);
    const gone = b.all === true ? list : list.filter((r) => r.kind === b.kind && r.id === b.id);
    for (const r of gone) await store.del(itemKey(uid, workKey(r)));
    if (gone.length) await store.set(goneKey(uid), JSON.stringify([...gone.map(workKey), ...(await goneIds(store, uid))].slice(0, MAX_GONE)), ACCOUNT_TTL);
    if (b.all === true) await store.del(index(uid));
    else await store.set(index(uid), JSON.stringify(list.filter((r) => !gone.includes(r))), ACCOUNT_TTL);
    return { status: 200, body: { ok: true, deleted: gone.length } };
  });
}
