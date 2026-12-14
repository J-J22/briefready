// Short deal links, live status and the "Verify this agreement" record.
// Logic behind /api/deals routes, kept here so tests can call it with a memory store.
//
//   POST /api/deals                    { deal }                 → { id, ownerKey }     (freelancer)
//   GET  /api/deals/:id                                         → { deal, status }     (client page /d/<id>)
//   POST /api/deals/:id/events         { type: "opened" | "accepted" | "paid", name? }   (client)
//   GET  /api/deals/:id/status   header x-owner-key: …          → full status + events  (freelancer, live)
//   POST /api/deals/:id/received       { key }                  → advance marked received (freelancer)
//   POST /api/deals/:id/delivered                               → starts the payment clock (freelancer)
//   GET  /api/deals/:id/verify                                  → hash-chained record   (anyone with the link)
//
// Stored: the deal (already masked, no chat text) and its events, for 30 days. The owner key is
// only stored as a hash. Never logs deal contents.

import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { dealFingerprint, validateDeal, type Deal } from "@/lib/engine/deal";
import { appendEvent, verifyChain, type ChainEvent } from "@/lib/server/chain";
import type { Store } from "@/lib/server/store";
import { validateTheme, type Theme } from "@/lib/engine/theme";
import { istDay, owed, type Paid } from "@/lib/engine/payments";
import type { Invoice } from "@/lib/engine/invoice";

export const TTL_SECONDS = 30 * 24 * 3600;
export const ACCOUNT_DEAL_TTL = 400 * 24 * 3600; // deals in an account: payment can be due long after 30 days
export const MAX_DEAL_BYTES = 12_000;
export const MAX_NEW_DEALS_PER_DAY = 2_000; // whole server: keeps the free tier safe
const ID_ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // no look-alikes (l, o, 0, 1)

export type Stored = {
  deal: Deal;
  fp: string;
  owner: string;
  events: ChainEvent[];
  opens: number;
  theme?: Theme; // the proposal's look (not part of the agreement)
  acct?: string; // the signed-in freelancer's account id, when made from an account
  links?: Record<string, { id: string; url: string; paise: number }>; // Razorpay link per payment
  invoices?: Record<string, Invoice>; // issued documents per payment, never edited
};
/** Demo copies (handleAccount.ts) go after a week. */
const keepFor = (acct?: string) => (!acct ? TTL_SECONDS : acct.startsWith("demo-") ? 7 * 24 * 3600 : ACCOUNT_DEAL_TTL);

export type DealStatus = {
  opened: string | null; // first time the client opened it
  opens: number;
  accepted: { name: string; at: string } | null;
  paidByClient: string | null; // the client tapped "I've paid"
  received: string | null; // the first payment arrived (confirmed by the freelancer or by Razorpay)
  delivered?: string | null; // the freelancer marked the work delivered (the latest time)
  paid?: Paid[]; // every payment that arrived
};
export type Res = { status: number; body: Record<string, unknown> };

const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const err = (status: number, error: string): Res => ({
  status,
  body: { ok: false, error },
});
const key = (id: string) => `deal:${id}`;
export const validId = (id: string) => /^[a-z2-9]{8}$/.test(id);

function newId(): string {
  const b = randomBytes(8);
  return [...b].map((x) => ID_ALPHABET[x % ID_ALPHABET.length]).join("");
}

export function statusOf(s: Stored): DealStatus {
  const first = (t: string) => s.events.find((e) => e.type === t);
  const acc = first("accepted");
  const paid: Paid[] = [];
  for (const e of s.events) {
    const p = e.payload as { n?: number; via?: string };
    const n = e.type === "received" ? 1 : e.type === "payment" ? p.n : undefined;
    if (n && !paid.some((x) => x.n === n)) paid.push({ n, at: e.at, via: p.via === "razorpay" ? "razorpay" : "manual" });
  }
  return {
    opened: first("opened")?.at ?? null,
    opens: s.opens,
    accepted: acc
      ? {
          name: String((acc.payload as { name?: unknown }).name ?? ""),
          at: acc.at,
        }
      : null,
    paidByClient: first("paid")?.at ?? null,
    received: paid.find((x) => x.n === 1)?.at ?? null,
    delivered: s.events.findLast((e) => e.type === "delivered")?.at ?? null,
    paid,
  };
}

export async function load(store: Store, id: string): Promise<Stored | null> {
  if (!validId(id)) return null;
  const raw = await store.get(key(id));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as Stored;
  } catch {
    return null;
  }
}

export const save = (store: Store, id: string, s: Stored) =>
  store.set(key(id), JSON.stringify(s), keepFor(s.acct));

/**
 * Read-change-save under a short lock, so two taps at the same moment (two "Accept"s) can't both be
 * recorded or overwrite each other. If the lock is busy, the caller is asked to try again.
 */
export async function withLock(
  store: Store,
  id: string,
  fn: () => Promise<Res>,
): Promise<Res> {
  const lock = `lock:${id}`;
  for (let i = 0; i < 5; i++) {
    if (await store.setNew(lock, "1", 20)) { // longer than a slow update (store calls time out at 5 s)
      try {
        return await fn();
      } finally {
        await store.del(lock);
      }
    }
    await new Promise((r) => setTimeout(r, 60 * (i + 1)));
  }
  return err(
    409,
    "Someone else is updating this deal right now. Please try again.",
  );
}

export function ownerOk(s: Stored, ownerKey: unknown): boolean {
  if (
    typeof ownerKey !== "string" ||
    ownerKey.length < 16 ||
    ownerKey.length > 64
  )
    return false;
  const a = Buffer.from(sha(ownerKey));
  const b = Buffer.from(s.owner);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** POST /api/deals */
export async function createDeal(
  raw: unknown,
  store: Store,
  now = new Date(),
  acct?: string,
): Promise<Res> {
  const text = JSON.stringify((raw as { deal?: unknown } | null)?.deal ?? null);
  if (text.length > MAX_DEAL_BYTES)
    return err(
      413,
      "This deal is too long to save. Shorten the scope lines and try again.",
    );
  const deal = validateDeal((raw as { deal?: unknown } | null)?.deal);
  if (!deal)
    return err(400, "This deal couldn't be read. Make the quote again.");
  const day = now.toISOString().slice(0, 10);
  if (
    (await store.incr(`deals:day:${day}`, 2 * 24 * 3600)) >
    MAX_NEW_DEALS_PER_DAY
  ) {
    return err(
      503,
      "Short links are busy today. Use the long link instead; it works the same.",
    );
  }
  const ownerKey = randomBytes(18).toString("base64url");
  for (let tries = 0; tries < 5; tries++) {
    const id = newId();
    const s: Stored = {
      deal,
      fp: dealFingerprint(deal),
      owner: sha(ownerKey),
      events: appendEvent(
        id,
        [],
        "sent",
        { fingerprint: dealFingerprint(deal) },
        now,
      ),
      opens: 0,
      theme: validateTheme((raw as { theme?: unknown } | null)?.theme),
      ...(acct ? { acct } : {}),
    };
    if (await store.setNew(key(id), JSON.stringify(s), keepFor(acct))) {
      return {
        status: 201,
        body: {
          ok: true,
          id,
          ownerKey,
          expires: new Date(now.getTime() + keepFor(acct) * 1000).toISOString(),
        },
      };
    }
  }
  return err(503, "Couldn't make a short link. Use the long link instead.");
}

/** GET /api/deals/:id (the client's page). */
export async function getDeal(id: string, store: Store): Promise<Res> {
  const s = await load(store, id);
  if (!s)
    return err(
      404,
      "This deal link has expired or doesn't exist. Ask for a new one.",
    );
  return {
    status: 200,
    body: { ok: true, deal: s.deal, status: statusOf(s), fingerprint: s.fp, theme: validateTheme(s.theme) },
  };
}

/** POST /api/deals/:id/events (client: opened, accepted, paid). */
export async function addEvent(
  id: string,
  raw: unknown,
  store: Store,
  now = new Date(),
): Promise<Res> {
  if (!validId(id))
    return err(404, "This deal link has expired or doesn't exist.");
  return withLock(store, id, () => addEventLocked(id, raw, store, now));
}

async function addEventLocked(
  id: string,
  raw: unknown,
  store: Store,
  now: Date,
): Promise<Res> {
  const s = await load(store, id);
  if (!s) return err(404, "This deal link has expired or doesn't exist.");
  const body = (raw ?? {}) as { type?: unknown; name?: unknown };
  const st = statusOf(s);
  if (body.type === "opened") {
    s.opens = Math.min(s.opens + 1, 9999);
    if (!st.opened) s.events = appendEvent(id, s.events, "opened", {}, now);
  } else if (body.type === "accepted") {
    const name =
      typeof body.name === "string"
        ? body.name.replace(/\s+/g, " ").trim()
        : "";
    if (name.length < 2 || name.length > 60 || /[<>{}]/.test(name))
      return err(400, "Please type your full name to accept.");
    if (st.accepted)
      return { status: 200, body: { ok: true, status: st, already: true } };
    s.events = appendEvent(
      id,
      s.events,
      "accepted",
      { name, fingerprint: s.fp },
      now,
    );
  } else if (body.type === "paid") {
    if (!st.accepted) return err(409, "Please accept the deal before paying.");
    if (!st.paidByClient) s.events = appendEvent(id, s.events, "paid", {}, now);
  } else {
    return err(400, "Unknown action.");
  }
  await save(store, id, s);
  return { status: 200, body: { ok: true, status: statusOf(s) } };
}

/** GET /api/deals/:id/status, owner key in the x-owner-key header (never in the address, which ends up in logs). */
export async function getStatus(
  id: string,
  ownerKey: unknown,
  store: Store,
): Promise<Res> {
  const s = await load(store, id);
  if (!s) return err(404, "This deal link has expired.");
  if (!ownerOk(s, ownerKey))
    return err(403, "Only the person who made this deal can see its status.");
  return {
    status: 200,
    body: {
      ok: true,
      status: statusOf(s),
      lateDays: Math.max(0, ...owed(s.deal, statusOf(s)).map((o) => o.overdueDays)),
      events: s.events.map(({ seq, type, at }) => ({ seq, type, at })),
    },
  };
}

/** POST /api/deals/:id/received { key, n? } (freelancer: payment n arrived; 1 = the advance or full fee). */
export async function markReceived(
  id: string,
  raw: unknown,
  store: Store,
  now = new Date(),
): Promise<Res> {
  if (!validId(id)) return err(404, "This deal link has expired.");
  return withLock(store, id, async () => {
    const s = await load(store, id);
    if (!s) return err(404, "This deal link has expired.");
    if (!ownerOk(s, (raw as { key?: unknown } | null)?.key))
      return err(403, "Only the person who made this deal can do this.");
    if (!statusOf(s).accepted)
      return err(409, "The client hasn't accepted yet.");
    const n = (raw as { n?: unknown }).n ?? 1;
    const item = owed(s.deal, statusOf(s), now).find((o) => o.n === n);
    if (!item) return err(400, "There's no such payment on this deal.");
    if (!item.paidAt)
      s.events = n === 1 ? appendEvent(id, s.events, "received", {}, now) : appendEvent(id, s.events, "payment", { n, amountPaise: item.amountPaise, via: "manual" }, now);
    await save(store, id, s);
    return { status: 200, body: { ok: true, status: statusOf(s) } };
  });
}

/** POST /api/deals/:id/delivered, owner key in x-owner-key: the work is delivered (again, after a fix). */
export async function markDelivered(id: string, ownerKey: unknown, store: Store, now = new Date()): Promise<Res> {
  if (!validId(id)) return err(404, "This deal link has expired.");
  return withLock(store, id, async () => {
    const s = await load(store, id);
    if (!s) return err(404, "This deal link has expired.");
    if (!ownerOk(s, ownerKey)) return err(403, "Only the person who made this deal can do this.");
    const st = statusOf(s);
    if (!st.accepted) return err(409, "The client hasn't accepted yet.");
    if (!st.delivered || istDay(st.delivered) !== istDay(now)) {
      s.events = appendEvent(id, s.events, "delivered", {}, now);
      await save(store, id, s);
    }
    return { status: 200, body: { ok: true, status: statusOf(s) } };
  });
}

/** GET /api/deals/:id/verify (anyone with the link): the record and whether it is intact. */
export async function verifyDeal(id: string, store: Store): Promise<Res> {
  const s = await load(store, id);
  if (!s) return err(404, "This record has expired or doesn't exist.");
  const chain = verifyChain(id, s.events);
  const termsMatch = dealFingerprint(s.deal) === s.fp;
  return {
    status: 200,
    body: {
      ok: true,
      intact: chain.valid && termsMatch,
      chain,
      termsMatch,
      fingerprint: s.fp,
      project: s.deal.p,
      parties: { from: s.deal.from, to: s.deal.to ?? null },
      events: s.events.map((e) => ({
        seq: e.seq,
        type: e.type,
        at: e.at,
        hash: e.hash,
        prevHash: e.prevHash,
        ...(e.type === "accepted"
          ? { name: (e.payload as { name?: string }).name }
          : {}),
        ...(e.type === "payment" ? { via: (e.payload as { via?: string }).via } : {}),
        ...(e.type === "invoice" ? { number: (e.payload as { number?: string }).number } : {}),
      })),
    },
  };
}

/** POST /api/deals/:id/theme { theme }, owner key in x-owner-key: the freelancer restyles a shared proposal. */
export async function setTheme(id: string, raw: unknown, ownerKey: unknown, store: Store): Promise<Res> {
  if (!validId(id)) return err(404, "This deal link has expired.");
  return withLock(store, id, async () => {
    const s = await load(store, id);
    if (!s) return err(404, "This deal link has expired.");
    if (!ownerOk(s, ownerKey)) return err(403, "Only the person who made this deal can change its look.");
    s.theme = validateTheme((raw as { theme?: unknown } | null)?.theme);
    await save(store, id, s);
    return { status: 200, body: { ok: true, theme: s.theme } };
  });
}

export const invoiceList = (s: Stored) => Object.values(s.invoices ?? {}).map(({ n, number }) => ({ n, number }));

/** What the proposal page needs: the deal, its look and its status. Null when expired or unknown. */
export async function loadProposal(id: string, store: Store): Promise<{ deal: Deal; theme: Theme; status: DealStatus; invoices: { n: number; number: string }[] } | null> {
  const s = await load(store, id);
  return s ? { deal: s.deal, theme: validateTheme(s.theme), status: statusOf(s), invoices: invoiceList(s) } : null;
}

/** Checks an owner key without changing anything (the customiser checks it before showing controls). */
export async function ownerCheck(id: string, ownerKey: unknown, store: Store): Promise<boolean> {
  const s = await load(store, id);
  return Boolean(s && ownerOk(s, ownerKey));
}

/** For the account dashboard: the deal, its status and when it was sent. Null when expired or unknown. */
export async function dealSummary(id: string, store: Store): Promise<{ deal: Deal; status: DealStatus; sentAt: string; acct?: string; invoices: { n: number; number: string }[]; events: ChainEvent[] } | null> {
  const s = await load(store, id);
  return s ? { deal: s.deal, status: statusOf(s), sentAt: s.events[0]?.at ?? s.deal.at, acct: s.acct, invoices: invoiceList(s), events: s.events } : null;
}

/** Attaches an existing deal to an account, if the owner key is right (deals made before signing in). */
export async function attachAccount(id: string, ownerKey: unknown, acct: string, store: Store): Promise<boolean> {
  if (!validId(id)) return false;
  const r = await withLock(store, id, async () => {
    const s = await load(store, id);
    if (!s || !ownerOk(s, ownerKey)) return err(403, "no");
    if (s.acct !== acct) {
      s.acct = acct;
      await save(store, id, s);
    }
    return { status: 200, body: { ok: true } };
  });
  return r.status === 200;
}
