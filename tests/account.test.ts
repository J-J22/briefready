import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import { buildDeal, dealTotals, validateDeal } from "@/lib/engine/deal";
import { buildContract } from "@/lib/engine/contract";
import { demoDeals } from "@/lib/engine/demoDeals";
import { addEvent, createDeal, markReceived } from "@/lib/api/handleDeals";
import { accountId, addToAccount, claimDeal, demoLogin, finishLogin, getMe, logout, normalizeEmail, sendReminders, sessionAccount, startLogin, MAX_DEMOS_PER_DAY, type DealRow } from "@/lib/api/handleAccount";
import { nextNudge } from "@/lib/engine/reminders";
import { createMemoryStore } from "@/lib/server/store";
import type { Mail, Mailer } from "@/lib/server/mail";

const review = buildReview({ request: "Need a 5 page website for my bakery with a contact form, budget 30k", aiItems: [{ slot: null, claim: "A website for a bakery", quote: "website for my bakery" }] });
const rev = review.items.find((i) => i.slot === "revisions")!;
const locked = lockScope(applyAnswer(review, rev.id, "2 rounds of changes"));
const deal = buildDeal(locked, { lines: [{ label: "Website", amount: 30000 }], advancePct: 50, from: "Asha", to: "Priya Sharma", upi: "asha@okhdfc" }, { now: new Date(2026, 11, 8) });
const ORIGIN = "https://briefready.test";
const DAY = 24 * 3600 * 1000;

function mailbox(): Mailer & { sent: Mail[] } {
  const sent: Mail[] = [];
  return { enabled: true, sent, async send(m) { sent.push(m); return true; } };
}
const tokenIn = (m: Mail) => m.text.match(/verify\?t=([\w-]+)/)![1];

async function signIn(store = createMemoryStore(), email = "asha@example.com") {
  const mail = mailbox();
  expect((await startLogin({ email }, store, mail, ORIGIN)).status).toBe(200);
  const r = await finishLogin(tokenIn(mail.sent[0]), store);
  return { store, mail, session: r.cookie!, r, uid: accountId(email) };
}

describe("email sign-in link", () => {
  it("emails a one-time link; opening it signs in and goes to the dashboard", async () => {
    const { store, mail, r, session, uid } = await signIn();
    expect(mail.sent[0].to).toBe("asha@example.com");
    expect(mail.sent[0].text).toContain(`${ORIGIN}/api/auth/verify?t=`);
    expect(r.redirect).toBe("/dashboard");
    expect(await sessionAccount(store, session)).toBe(uid);
    // the same link can't be used twice
    expect((await finishLogin(tokenIn(mail.sent[0]), store)).redirect).toBe("/login?e=link");
  });
  it("normalises emails and refuses bad ones", async () => {
    expect(normalizeEmail("  Asha@Example.COM ")).toBe("asha@example.com");
    for (const bad of ["", "asha", "a@b", "<x>@y.com", 5]) expect(normalizeEmail(bad)).toBeNull();
    expect((await startLogin({ email: "nope" }, createMemoryStore(), mailbox(), ORIGIN)).status).toBe(400);
  });
  it("same account for the same email, whatever the case", async () => {
    const store = createMemoryStore();
    const a = await signIn(store, "asha@example.com");
    const b = await signIn(store, "ASHA@example.com");
    expect(await sessionAccount(store, b.session)).toBe(a.uid);
  });
  it("limits sign-in emails per address", async () => {
    const store = createMemoryStore(), mail = mailbox();
    for (let i = 0; i < 5; i++) expect((await startLogin({ email: "a@example.com" }, store, mail, ORIGIN)).status).toBe(200);
    expect((await startLogin({ email: "a@example.com" }, store, mail, ORIGIN)).status).toBe(429);
  });
  it("expired link (after 15 minutes) and a bad token both go back to sign-in", async () => {
    let t = Date.now();
    const store = createMemoryStore(() => t), mail = mailbox();
    await startLogin({ email: "a@example.com" }, store, mail, ORIGIN);
    t += 16 * 60 * 1000;
    expect((await finishLogin(tokenIn(mail.sent[0]), store)).redirect).toBe("/login?e=link");
    expect((await finishLogin("x".repeat(30), store)).redirect).toBe("/login?e=link");
    expect((await finishLogin(null, store)).redirect).toBe("/login?e=link");
  });
  it("sign out ends the session", async () => {
    const { store, session } = await signIn();
    await logout(store, session);
    expect(await sessionAccount(store, session)).toBeNull();
    expect((await getMe(store, await sessionAccount(store, session), ORIGIN)).status).toBe(401);
  });
});

describe("workspace: saved deals with live status", () => {
  it("a deal made while signed in shows on the dashboard and follows the client's taps", async () => {
    const { store, uid } = await signIn();
    const made = await createDeal({ deal }, store, new Date(), uid);
    await addToAccount(store, uid, made.body.id as string, made.body.ownerKey as string);
    let me = await getMe(store, uid, ORIGIN);
    let row = (me.body.deals as DealRow[])[0];
    expect(row).toMatchObject({ project: deal.p, client: "Priya Sharma", stage: "sent", link: `${ORIGIN}/p/${made.body.id}` });
    expect(row.total).toContain("30,000");
    expect(row.editLink).toContain(`#key=${made.body.ownerKey}`);
    await addEvent(made.body.id as string, { type: "opened" }, store);
    await addEvent(made.body.id as string, { type: "accepted", name: "Priya Sharma" }, store);
    me = await getMe(store, uid, ORIGIN);
    row = (me.body.deals as DealRow[])[0];
    expect(row.stage).toBe("accepted");
    expect(row.status.accepted?.name).toBe("Priya Sharma");
  });
  it("claims a proposal made before signing in, only with its private key", async () => {
    const { store, uid } = await signIn();
    const made = await createDeal({ deal }, store);
    expect((await claimDeal({ id: made.body.id, ownerKey: "wrong-key-wrong-key" }, store, uid)).status).toBe(403);
    expect((await claimDeal({ id: made.body.id, ownerKey: made.body.ownerKey }, store, null)).status).toBe(401);
    expect((await claimDeal({ id: made.body.id, ownerKey: made.body.ownerKey }, store, uid)).status).toBe(200);
    expect((await getMe(store, uid, ORIGIN)).body.deals).toHaveLength(1);
  });
  it("one account can't see another's deals", async () => {
    const store = createMemoryStore();
    const a = await signIn(store, "a@example.com");
    const b = await signIn(store, "b@example.com");
    const made = await createDeal({ deal }, store, new Date(), a.uid);
    await addToAccount(store, a.uid, made.body.id as string, made.body.ownerKey as string);
    expect((await getMe(store, b.uid, ORIGIN)).body.deals).toHaveLength(0);
  });
  it("demo account: signs in without email, with sample deals at every stage", async () => {
    const store = createMemoryStore();
    const r = await demoLogin(store);
    const uid = await sessionAccount(store, r.cookie);
    const me = await getMe(store, uid, ORIGIN);
    const stages = (me.body.deals as DealRow[]).map((d) => d.stage).sort();
    expect(stages).toEqual(["delivered", "opened", "paid", "received", "sent"]);
    expect(me.body.demo).toBe(true);
    const mine = await createDeal({ deal }, store);
    expect((await claimDeal({ id: mine.body.id, ownerKey: mine.body.ownerKey }, store, uid)).status).toBe(403); // own deals stay private
    // coming back keeps the same copy; another visitor gets their own, so nobody can spoil it
    expect((await demoLogin(store, new Date(), r.cookie)).cookie).toBeUndefined();
    const other = await sessionAccount(store, (await demoLogin(store)).cookie);
    expect(other).not.toBe(uid);
    const late = (me.body.deals as DealRow[]).find((d) => d.stage === "delivered")!;
    expect(late.payments[1]).toMatchObject({ overdueDays: 10 });
    await markReceived(late.id, { key: late.key, n: 2 }, store);
    const mineNow = (await getMe(store, uid, ORIGIN)).body.deals as DealRow[], theirs = (await getMe(store, other, ORIGIN)).body.deals as DealRow[];
    expect(mineNow.some((d) => d.stage === "complete")).toBe(true);
    expect(theirs).toHaveLength(5);
    expect(theirs.some((d) => d.stage === "complete")).toBe(false);
    // A copy from before the demo deals changed is not opened again.
    const first = await demoLogin(store);
    const token = first.cookie!, firstUid = (await sessionAccount(store, token))!;
    expect(firstUid).toMatch(/^demo-v\d+-/);
    await store.set(`sess:${createHash("sha256").update(token).digest("hex")}`, "demo-0123456789abcdef0123", 1000);
    await store.set("acct:demo-0123456789abcdef0123", JSON.stringify({ email: "demo@briefready.app", created: "2026-12-14T05:00:00Z", deals: [] }), 1000);
    expect(await sessionAccount(store, token)).toBeNull();
    const fresh = await demoLogin(store, new Date(), token);
    expect(fresh.cookie).toBeTruthy();
    expect((await getMe(store, await sessionAccount(store, fresh.cookie), "https://x.test")).body.deals).toHaveLength(5);
  });
  it("demo deals are valid, different from each other, and quote their own client", () => {
    const list = demoDeals(new Date("2026-12-14T08:00:00Z"));
    for (const { deal: d } of list) {
      expect(validateDeal(JSON.parse(JSON.stringify(d)))).not.toBeNull();
      expect(buildContract(d).findings.filter((f) => f.severity !== "info")).toEqual([]);
    }
    expect(new Set(list.map((x) => dealTotals(x.deal).total)).size).toBeGreaterThan(3);
    expect(JSON.stringify(list[0].deal)).not.toMatch(/website|page|domain/i);
  });
  it("past the daily limit, visitors share one copy", async () => {
    const store = createMemoryStore(), now = new Date("2026-12-14T08:00:00Z");
    for (let i = 0; i < MAX_DEMOS_PER_DAY; i++) await store.incr("demos:2026-12-14", 1000);
    const a = await sessionAccount(store, (await demoLogin(store, now)).cookie), b = await sessionAccount(store, (await demoLogin(store, now)).cookie);
    expect(a).toBe(b);
    expect((await getMe(store, a, ORIGIN, now)).body.deals).toHaveLength(5);
  });
});

describe("reminders", () => {
  const sent = "2026-12-08T10:00:00.000Z";
  const at = (d: number) => new Date(new Date(sent).getTime() + d * DAY);
  const st = (o: Partial<Parameters<typeof nextNudge>[1]> = {}) => ({ opened: null, opens: 0, accepted: null, paidByClient: null, received: null, ...o });
  const far = { ...deal, until: "2027-01-30" };
  it("nothing in the first two days; then unopened, with a message to send", () => {
    expect(nextNudge(far, st(), sent, "L", at(1))).toBeNull();
    const n = nextNudge(far, st(), sent, "https://x/p/abc", at(2.1))!;
    expect(n.stage).toBe("unopened");
    expect(n.message).toContain("Hi Priya");
    expect(n.message).toContain("https://x/p/abc");
  });
  it("opened but undecided after 3 days; accepted but unpaid after 3 days; paid → confirm receipt", () => {
    expect(nextNudge(far, st({ opened: at(1).toISOString() }), sent, "L", at(4.1))?.stage).toBe("undecided");
    expect(nextNudge(far, st({ opened: at(1).toISOString(), accepted: { name: "Priya", at: at(1).toISOString() } }), sent, "L", at(4.1))?.stage).toBe("unpaid");
    const paid = nextNudge(far, st({ accepted: { name: "Priya", at: at(1).toISOString() }, paidByClient: at(2).toISOString() }), sent, "L", at(3.1))!;
    expect(paid.stage).toBe("unconfirmed");
    expect(paid.message).toBeNull();
    expect(nextNudge(far, st({ accepted: { name: "P", at: sent }, paidByClient: sent, received: sent }), sent, "L", at(20))).toBeNull();
  });
  it("warns when the quote is about to end", () => {
    expect(nextNudge({ ...deal, until: "2026-12-09" }, st(), sent, "L", at(0.2))?.stage).toBe("expiring");
  });
  it("daily email: one per account, each stage only once, never for the demo", async () => {
    const { store, uid } = await signIn();
    const made = await createDeal({ deal: far }, store, new Date(sent), uid);
    await addToAccount(store, uid, made.body.id as string, made.body.ownerKey as string);
    await demoLogin(store);
    const mail = mailbox();
    expect(await sendReminders(store, mail, ORIGIN, at(3))).toMatchObject({ emails: 1 });
    expect(mail.sent[0].to).toBe("asha@example.com");
    expect(mail.sent[0].text).toContain("hasn't opened");
    expect(mail.sent[0].text).toContain(`${ORIGIN}/dashboard`);
    expect((await sendReminders(store, mail, ORIGIN, at(3.5))).emails).toBe(0); // already reminded
  });
});
