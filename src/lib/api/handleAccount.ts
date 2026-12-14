// Freelancer accounts: email sign-in link (no passwords), saved deals, dashboard, reminders.
// Logic behind /api/auth/* and /api/me/*, kept here so tests can call it with a memory store.
//
//   POST /api/auth/start   { email }        → emails a one-time sign-in link (15 minutes)
//   GET  /api/auth/verify?t=…               → sets the session cookie, opens /dashboard
//   POST /api/auth/demo                      → signs in to a demo account of their own (sample deals)
//   POST /api/auth/logout                    → ends the session
//   GET  /api/me                             → { email, deals: [...] } with live status + nudges
//   POST /api/me/deals     { id, ownerKey }  → adds a deal made on this device to the account
//   GET  /api/cron/reminders                 → daily reminder emails (Vercel cron)
//
//   /api/me/work                             → saved briefs and scopes (handleWork.ts, only if turned on)
//
// Stored (Upstash): the account (email + its deals and their owner keys), one-time login tokens and
// sessions, each only as a hash of the token. Never logs email addresses or deal contents.

import { createHash, randomBytes } from "node:crypto";
import { addEvent, attachAccount, createDeal, dealSummary, markDelivered, markReceived, type DealStatus } from "@/lib/api/handleDeals";
import { nextNudge, type Nudge } from "@/lib/engine/reminders";
import { dealTotals, formatINR, type Deal } from "@/lib/engine/deal";
import { dealLine, moneyOf, urgency, type Line } from "@/lib/engine/looseEnds";
import { formatPaise, owed, type Owed } from "@/lib/engine/payments";
import { KIND_LABEL, invoiceKind } from "@/lib/engine/invoice";
import { demoDeals, type DemoDeal } from "@/lib/engine/demoDeals";
import type { Mailer } from "@/lib/server/mail";
import type { Store } from "@/lib/server/store";

export const LOGIN_TTL = 15 * 60;
export const SESSION_TTL = 30 * 24 * 3600;
export const ACCOUNT_TTL = 365 * 24 * 3600;
export const MAX_DEALS_PER_ACCOUNT = 200;
export const LOGINS_PER_EMAIL_PER_HOUR = 5;
export const MAILS_PER_DAY = 90; // Resend's free tier is 100 a day
export const DEMO_EMAIL = "demo@briefready.app";
export const SESSION_COOKIE = "br_session";

export type Account = { email: string; created: string; deals: { id: string; key: string; added: string }[] };
export type DealRow = {
  id: string;
  project: string;
  client: string | null;
  total: string;
  sentAt: string;
  validUntil: string;
  stage: "sent" | "opened" | "accepted" | "paid" | "received" | "delivered" | "complete";
  status: DealStatus;
  nudge: Nudge | null;
  line: Line; // where it is on the map, and the sentence about it
  link: string;
  editLink: string;
  key: string; // the deal's owner key, for the buttons on the dashboard
  payments: (Owed & { amount: string; interest: string | null; doc: string; invoice: string | null })[];
};
export type Res = { status: number; body: Record<string, unknown>; cookie?: string; redirect?: string };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const err = (status: number, error: string): Res => ({ status, body: { ok: false, error } });
export const accountId = (email: string) => sha(`acct:${email}`).slice(0, 20);
const acctKey = (uid: string) => `acct:${uid}`;
const ACCOUNTS_INDEX = "accts"; // every account id, for the daily reminders

/** Lower-case, trimmed, and shaped like an address; null otherwise. */
export function normalizeEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const e = raw.trim().toLowerCase();
  return e.length <= 120 && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/.test(e) ? e : null;
}

export async function locked<T>(store: Store, name: string, fn: () => Promise<T>): Promise<T> {
  for (let i = 0; i < 6; i++) {
    if (await store.setNew(`lock:${name}`, "1", 20)) {
      try {
        return await fn();
      } finally {
        await store.del(`lock:${name}`);
      }
    }
    await new Promise((r) => setTimeout(r, 60 * (i + 1)));
  }
  throw new Error("busy");
}

export async function loadAccount(store: Store, uid: string): Promise<Account | null> {
  const raw = await store.get(acctKey(uid));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Account;
  } catch {
    return null;
  }
}

async function ensureAccount(store: Store, email: string, now: Date): Promise<string> {
  const uid = accountId(email);
  await locked(store, acctKey(uid), async () => {
    if (await loadAccount(store, uid)) return;
    const a: Account = { email, created: now.toISOString(), deals: [] };
    await store.set(acctKey(uid), JSON.stringify(a), ACCOUNT_TTL);
  });
  await locked(store, ACCOUNTS_INDEX, async () => {
    const list = JSON.parse((await store.get(ACCOUNTS_INDEX)) ?? "[]") as string[];
    if (!list.includes(uid)) await store.set(ACCOUNTS_INDEX, JSON.stringify([...list, uid].slice(-5000)), ACCOUNT_TTL);
  });
  return uid;
}

/** Adds (or refreshes) a deal in the account, newest first. */
export async function addToAccount(store: Store, uid: string, id: string, key: string, now = new Date()): Promise<void> {
  await locked(store, acctKey(uid), async () => {
    const a = await loadAccount(store, uid);
    if (!a) return;
    a.deals = [{ id, key, added: now.toISOString() }, ...a.deals.filter((d) => d.id !== id)].slice(0, MAX_DEALS_PER_ACCOUNT);
    await store.set(acctKey(uid), JSON.stringify(a), accountTtl(uid));
  });
}

async function newSession(store: Store, uid: string): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await store.set(`sess:${sha(token)}`, uid, SESSION_TTL);
  return token;
}

/** The account id behind a session cookie, or null. */
export async function sessionAccount(store: Store, token: string | null | undefined): Promise<string | null> {
  if (!token || token.length < 20 || token.length > 64) return null;
  try {
    const uid = await store.get(`sess:${sha(token)}`);
    return uid?.startsWith(DEMO_UID) && !uid.startsWith(DEMO_NOW) ? null : uid;
  } catch {
    return null;
  }
}

/** POST /api/auth/start */
export async function startLogin(raw: unknown, store: Store, mailer: Mailer, origin: string, now = new Date()): Promise<Res> {
  const email = normalizeEmail((raw as { email?: unknown } | null)?.email);
  if (!email) return err(400, "That doesn't look like an email address. Check it and try again.");
  if (email === DEMO_EMAIL) return err(400, "Use the “Try the demo account” button for the demo.");
  if ((await store.incr(`loginrate:${sha(email)}`, 3600)) > LOGINS_PER_EMAIL_PER_HOUR)
    return err(429, "Too many sign-in links for this email. Wait an hour, or use the last link we sent.");
  if ((await store.incr(`mail:day:${now.toISOString().slice(0, 10)}`, 2 * 24 * 3600)) > MAILS_PER_DAY)
    return err(503, "We've sent too many emails today. Try the demo account, or come back tomorrow.");
  const token = randomBytes(24).toString("base64url");
  await store.set(`login:${sha(token)}`, email, LOGIN_TTL);
  const link = `${origin}/api/auth/verify?t=${token}`;
  const sent = await mailer.send({
    to: email,
    subject: "Your BriefReady sign-in link",
    text: `Open this link to sign in to BriefReady. It works once, for 15 minutes:\n\n${link}\n\nIf you didn't ask for this, ignore this email.`,
    html: `<p>Open this link to sign in to BriefReady. It works once, for 15 minutes.</p><p><a href="${link}" style="display:inline-block;padding:10px 16px;background:#101828;color:#fff;border-radius:8px;text-decoration:none">Sign in to BriefReady</a></p><p style="color:#5b6576">If you didn't ask for this, ignore this email.</p>`,
  });
  if (!sent) return err(502, "Couldn't send the email. Try again in a minute.");
  return { status: 200, body: { ok: true } };
}

/** GET /api/auth/verify?t=… : one use only. */
export async function finishLogin(token: string | null, store: Store, now = new Date()): Promise<Res> {
  if (!token || token.length < 20 || token.length > 64) return { status: 302, body: {}, redirect: "/login?e=link" };
  const k = `login:${sha(token)}`;
  const email = await store.get(k);
  if (!email) return { status: 302, body: {}, redirect: "/login?e=link" };
  await store.del(k);
  const uid = await ensureAccount(store, email, now);
  return { status: 302, body: {}, redirect: "/dashboard", cookie: await newSession(store, uid) };
}

/** Demo accounts: a copy for each visitor, so nobody can spoil it for the next one. */
const DEMO_UID = "demo-"; // real account ids are hex, so they can never start like this
/** Raise the number when the demo deals change: visitors with an older copy are signed out of it and get the new one. */
const DEMO_NOW = `${DEMO_UID}v2-`;
const DEMO_TTL = 7 * 24 * 3600;
export const MAX_DEMOS_PER_DAY = 250; // after that, visitors share one copy
const accountTtl = (uid: string) => (uid.startsWith(DEMO_UID) ? DEMO_TTL : ACCOUNT_TTL);

/** POST /api/auth/demo : a demo account of their own, with sample deals at every stage. `current` =
 *  the session they already have: coming back keeps the same copy. */
export async function demoLogin(store: Store, now = new Date(), current: string | null = null): Promise<Res> {
  const had = await sessionAccount(store, current);
  if (had?.startsWith(DEMO_UID) && (await loadAccount(store, had))) return { status: 200, body: { ok: true } };
  const full = (await store.incr(`demos:${now.toISOString().slice(0, 10)}`, 2 * 24 * 3600)) > MAX_DEMOS_PER_DAY;
  const uid = DEMO_NOW + (full ? `shared-${now.toISOString().slice(0, 10)}` : randomBytes(10).toString("hex"));
  if (!full || !(await loadAccount(store, uid))) {
    const deals = (await Promise.all(demoDeals(now).map((x) => seedDeal(store, uid, x)))).filter((d) => d !== null);
    if (!deals.length) return err(503, "Couldn't open the demo. Try again in a minute.");
    const a: Account = { email: DEMO_EMAIL, created: now.toISOString(), deals };
    await store.set(acctKey(uid), JSON.stringify(a), DEMO_TTL);
  }
  return { status: 200, body: { ok: true }, cookie: await newSession(store, uid) };
}

async function seedDeal(store: Store, uid: string, x: DemoDeal): Promise<Account["deals"][number] | null> {
  const r = await createDeal({ deal: x.deal, theme: { preset: "clean" } }, store, x.made, uid);
  if (!r.body.ok) return null;
  const id = r.body.id as string, key = r.body.ownerKey as string;
  for (const [type, extra, at] of x.events) await addEvent(id, { type, ...extra }, store, at);
  if (x.received) await markReceived(id, { key }, store, x.received);
  if (x.delivered) await markDelivered(id, key, store, x.delivered);
  return { id, key, added: x.made.toISOString() };
}

/** POST /api/auth/logout */
export async function logout(store: Store, token: string | null | undefined): Promise<Res> {
  if (token && token.length >= 20 && token.length <= 64) await store.del(`sess:${sha(token)}`);
  return { status: 200, body: { ok: true }, cookie: "" };
}

function stageOf(s: DealStatus, list: Owed[]): DealRow["stage"] {
  if (list.length && list.every((o) => o.paidAt)) return "complete";
  if (s.delivered) return "delivered";
  if (s.received) return "received";
  if (s.paidByClient) return "paid";
  if (s.accepted) return "accepted";
  if (s.opened) return "opened";
  return "sent";
}

const total = (deal: Deal) => formatINR(dealTotals(deal).total);

export async function dealRow(store: Store, { id, key }: { id: string; key: string }, origin: string, now: Date) {
  const s = await dealSummary(id, store);
  if (!s) return null;
  const link = `${origin}/p/${id}`;
  const list = owed(s.deal, s.status, now);
  const nudge = nextNudge(s.deal, s.status, s.sentAt, link, now);
  const row: DealRow = {
    id,
    project: s.deal.p,
    client: s.deal.to ?? null,
    total: total(s.deal),
    sentAt: s.sentAt,
    validUntil: s.deal.until,
    stage: stageOf(s.status, list),
    status: s.status,
    nudge,
    line: dealLine(s.deal, s.status, s.sentAt, list, nudge, now),
    link,
    editLink: `/p/${id}/edit#key=${key}`,
    key,
    payments: list.map((o) => ({
      ...o, amount: formatPaise(o.amountPaise), interest: o.interestPaise ? formatINR(o.interestPaise / 100) : null,
      doc: KIND_LABEL[invoiceKind(s.deal, o.n)], invoice: s.invoices.find((i) => i.n === o.n)?.number ?? null,
    })),
  };
  return { row, deal: s.deal, events: s.events };
}

/** The account's deals with live status and the next nudge; expired ones are dropped. */
export async function accountDeals(store: Store, uid: string, origin: string, now = new Date()): Promise<{ email: string; deals: DealRow[] } | null> {
  const a = await loadAccount(store, uid);
  if (!a) return null;
  const rows = await Promise.all(a.deals.map(async (d) => (await dealRow(store, d, origin, now))?.row));
  return { email: a.email, deals: rows.filter((r): r is DealRow => r !== undefined) };
}

/** GET /api/me */
export async function getMe(store: Store, uid: string | null, origin: string, now = new Date()): Promise<Res> {
  if (!uid) return err(401, "Please sign in.");
  const me = await accountDeals(store, uid, origin, now);
  if (!me) return err(401, "Please sign in again.");
  const deals = [...me.deals].sort((a, b) => urgency(a.line) - urgency(b.line) || b.line.at - a.line.at || b.sentAt.localeCompare(a.sentAt));
  return { status: 200, body: { ok: true, email: me.email, demo: me.email === DEMO_EMAIL, deals, money: moneyOf(deals.map((d) => ({ accepted: Boolean(d.status.accepted), payments: d.payments }))) } };
}

/** POST /api/me/deals { id, ownerKey } : brings a deal made before signing in into the account. */
export async function claimDeal(raw: unknown, store: Store, uid: string | null, now = new Date()): Promise<Res> {
  if (!uid) return err(401, "Please sign in.");
  if (uid.startsWith(DEMO_UID)) return err(403, "The demo account doesn't keep your own proposals. Sign in with your email.");
  const b = (raw ?? {}) as { id?: unknown; ownerKey?: unknown };
  if (typeof b.id !== "string" || typeof b.ownerKey !== "string") return err(400, "Missing deal.");
  if (!(await attachAccount(b.id, b.ownerKey, uid, store))) return err(403, "This deal can't be added.");
  await addToAccount(store, uid, b.id, b.ownerKey, now);
  return { status: 200, body: { ok: true } };
}

/** GET /api/cron/reminders : one email per account listing its deals that need a nudge, each stage once. */
export async function sendReminders(store: Store, mailer: Mailer, origin: string, now = new Date()): Promise<{ accounts: number; emails: number }> {
  const uids = JSON.parse((await store.get(ACCOUNTS_INDEX)) ?? "[]") as string[];
  let emails = 0;
  for (const uid of uids) {
    const me = await accountDeals(store, uid, origin, now);
    if (!me || me.email === DEMO_EMAIL) continue;
    const due: DealRow[] = [];
    for (const d of me.deals) {
      if (d.nudge && (await store.setNew(`remind:${d.id}:${d.nudge.stage}${d.nudge.week ?? ""}`, "1", 60 * 24 * 3600))) due.push(d);
    }
    if (!due.length) continue;
    if ((await store.incr(`mail:day:${now.toISOString().slice(0, 10)}`, 2 * 24 * 3600)) > MAILS_PER_DAY) break;
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const lines = due.map((d) => `• ${d.project}${d.client ? ` (${d.client})` : ""}: ${d.nudge!.title}${d.nudge!.message ? `\n  You could send: "${d.nudge!.message}"` : ""}`);
    const ok = await mailer.send({
      to: me.email,
      subject: due.length === 1 ? `BriefReady: ${due[0].project} needs a nudge` : `BriefReady: ${due.length} deals need a nudge`,
      text: `${lines.join("\n\n")}\n\nSee all your deals: ${origin}/dashboard`,
      html: `${due.map((d) => `<p><b>${esc(d.project)}</b>${d.client ? ` (${esc(d.client)})` : ""}<br>${esc(d.nudge!.title)}${d.nudge!.message ? `<br><span style="color:#5b6576">You could send: “${esc(d.nudge!.message)}”</span>` : ""}</p>`).join("")}<p><a href="${origin}/dashboard">See all your deals</a></p>`,
    });
    if (ok) emails++;
  }
  return { accounts: uids.length, emails };
}
