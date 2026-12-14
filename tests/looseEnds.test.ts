import { interestRate } from "@/lib/engine/payments";
import { describe, expect, it } from "vitest";
import { addToAccount, demoLogin, finishLogin, getMe, sessionAccount, startLogin, type DealRow } from "@/lib/api/handleAccount";
import { createDeal, markReceived, type DealStatus } from "@/lib/api/handleDeals";
import type { Deal } from "@/lib/engine/deal";
import { demoDeals } from "@/lib/engine/demoDeals";
import { dealLine } from "@/lib/engine/looseEnds";
import { getDealPage, type Step } from "@/lib/api/handleDealPage";
import { saveWork } from "@/lib/api/handleWork";
import { buildContract, termLines } from "@/lib/engine/contract";
import { owed } from "@/lib/engine/payments";
import { nextNudge } from "@/lib/engine/reminders";
import { createMemoryStore } from "@/lib/server/store";

const NOW = new Date("2026-12-14T08:00:00Z"), DAY = 86_400_000;
const ago = (n: number) => new Date(NOW.getTime() - n * DAY).toISOString();
const base: Deal = { ...demoDeals(NOW)[1].deal, until: "2027-01-10" }; // Ananya, ₹16,500, 50% advance
const none: DealStatus = { opened: null, opens: 0, accepted: null, paidByClient: null, received: null };
const line = (s: Partial<DealStatus>, d: Deal = base, sent = ago(9)) => {
  const st = { ...none, ...s };
  return dealLine(d, st, sent, owed(d, st, NOW), nextNudge(d, st, sent, "L", NOW), NOW);
};
const yes = (n: number) => ({ opened: ago(n + 1), accepted: { name: "Ananya Rao", at: ago(n) } });
const advance = { received: ago(3), paid: [{ n: 1, at: ago(3), via: "manual" as const }] };

describe("the sentence for each stage", () => {
  it("fresh deals aren't loose ends; quiet ones are", () => {
    expect(line({}, base, ago(0))).toMatchObject({ at: 1, loose: false, why: expect.stringContaining("Sent today") });
    expect(line({}, base, ago(3))).toMatchObject({ at: 1, loose: true, say: ["Ananya hasn't opened", " your proposal yet."] });
    expect(line({ opened: ago(1) })).toMatchObject({ at: 2, loose: false, say: ["Ananya opened your proposal", " yesterday."] });
    expect(line({ opened: ago(4) })).toMatchObject({ at: 2, loose: true, say: ["Ananya opened your proposal", " 4 days ago and hasn't decided."] });
  });
  it("accepted, says paid, started", () => {
    expect(line(yes(0))).toMatchObject({ at: 3, loose: false, next: "Advance of ₹8,250" });
    expect(line(yes(4))).toMatchObject({ at: 3, loose: true, status: "Not paid yet" });
    expect(line({ ...yes(1), paidByClient: ago(0) })).toMatchObject({ at: 3, loose: true, say: ["Ananya says ₹8,250 is paid.", " Check your account."] });
    expect(line({ ...yes(4), ...advance })).toMatchObject({ at: 4, loose: false, why: "The other ₹8,250 is due after delivery." });
  });
  it("delivered: due, late (interest only with Udyam), then paid in full", () => {
    const work = { ...yes(9), ...advance };
    expect(line({ ...work, delivered: ago(2) })).toMatchObject({ at: 5, loose: false, tone: "ok" });
    const late = line({ ...work, delivered: ago(16) });
    expect(late).toMatchObject({ at: 5, loose: true, tone: "late", status: "1 day late" });
    expect(late.why).not.toMatch(/interest/);
    const udyam = { ...base, c: { ...base.c, ud: { n: "UDYAM-MH-00-0000000", c: "micro" as const } } };
    // The line names the rate it used: one rate, today's rate, or a range.
    expect(interestRate("2026-12-03", "2026-12-14")).toBe("17.25% a year");
    expect(interestRate("2026-12-04", "2026-12-14")).toBe("now 18.75% a year");
    expect(interestRate("2026-11-20", "2027-01-05")).toBe("17.25% to 18.75% a year");
    expect(line({ ...work, delivered: ago(25) }, udyam).why).toMatch(/^About ₹\d+ interest so far: 3 times the RBI bank rate \(now 18\.75% a year\)/);
    expect(line({ ...work, delivered: ago(16), paid: [...advance.paid, { n: 2, at: ago(0), via: "manual" }] })).toMatchObject({ at: 6, loose: false, status: "Paid in full" });
  });
  it("no client name and no advance still read well", () => {
    const d = { ...base, to: undefined, adv: null };
    expect(line(yes(5), d)).toMatchObject({ at: 3, loose: false, say: ["The client said yes.", expect.stringContaining("Deliver")] });
    expect(line({}, { ...d, until: "2026-12-01" }, ago(20)).status).toBe("Quote ended");
  });
});

describe("the demo account on the map", () => {
  it("starts with 4 loose ends, most urgent first, and the money adds up", async () => {
    const store = createMemoryStore(), uid = await sessionAccount(store, (await demoLogin(store, NOW)).cookie);
    const me = async () => (await getMe(store, uid, "https://x", NOW)).body as { deals: DealRow[]; money: { received: number; coming: number; late: number } };
    const a = await me();
    expect(a.deals.map((d) => d.client!.split(" ")[0])).toEqual(["Farah", "Rohit", "Meera", "Kabir", "Ananya"]);
    expect(a.deals.filter((d) => d.line.loose)).toHaveLength(4);
    expect(a.money).toEqual({ received: 1_825_000, coming: 3_325_000, late: 1_000_000 });
    await markReceived(a.deals[0].id, { key: a.deals[0].key, n: 2 }, store, NOW);
    const b = await me();
    expect(b.deals.filter((d) => d.line.loose)).toHaveLength(3);
    expect(b.money).toEqual({ received: 2_825_000, coming: 3_325_000, late: 0 });
  });
});

describe("the full page for one deal", () => {
  type Page = { steps: Step[]; briefing?: { request: string; replies: string[]; quotes: string[]; open: string | null } | null; more: { work: unknown[]; terms: unknown[]; price: [string, string][] } };
  it("demo: the story runs from the first message to the last payment, and every quote is in it", async () => {
    const store = createMemoryStore(), uid = await sessionAccount(store, (await demoLogin(store, NOW)).cookie);
    const deals = (await getMe(store, uid, "https://x", NOW)).body.deals as DealRow[];
    for (const d of deals) {
      const p = (await getDealPage(store, uid, d.id, "https://x", true, NOW)).body as unknown as Page;
      const said = [p.briefing!.request, ...p.briefing!.replies].join("\n");
      for (const q of p.briefing!.quotes) expect(said).toContain(q);
      expect(p.more.terms.length).toBeGreaterThan(8);
      expect(p.more.price.at(-1)).toEqual(["Total", d.total]);
    }
    await markReceived(deals[0].id, { key: deals[0].key, n: 2 }, store, NOW);
    const p = (await getDealPage(store, uid, deals[0].id, "https://x", false, NOW)).body as unknown as Page;
    expect(p.steps.map((s) => s.text)).toEqual(["You sent the proposal", "Farah opened it", "Farah Khan accepted the agreement", "Farah said ₹10,000 is paid", "₹10,000 advance received", "You delivered the work", "₹10,000 balance received"]);
    expect(p.briefing).toBeUndefined();
  });
  it("own account: finds the saved brief of that deal, and nobody else can open it", async () => {
    const store = createMemoryStore();
    const signIn = async (email: string) => {
      const sent: string[] = [];
      await startLogin({ email }, store, { enabled: true, send: async (m) => { sent.push(m.text); return true; } }, "https://x", NOW);
      return (await sessionAccount(store, (await finishLogin(sent[0].match(/t=([\w-]+)/)![1], store, NOW)).cookie))!;
    };
    const uid = await signIn("a@example.com"), other = await signIn("b@example.com");
    const made = await createDeal({ deal: base }, store, NOW, uid), id = made.body.id as string;
    await addToAccount(store, uid, id, made.body.ownerKey as string, NOW);
    expect((await getDealPage(store, uid, id, "https://x", true, NOW)).body.briefing).toBeNull(); // saving is off
    const at = NOW.toISOString(), scope = { id: "s1", lockedAt: at, request: "one page please", card: { project: "Tea page" }, items: [{ quote: { text: "one page" } }], revisionsAllowed: 2, revisionsUsed: 1 };
    const r = await saveWork({ who: "a@example.com", items: [{ kind: "brief", id: "c1", at, data: { id: "c1", request: "one page please, call 98765 43210", replies: ["by Friday"] } }, { kind: "scope", id: "s1", at, data: { scope, check: "c1", deal: { shared: { id, ownerKey: "k" } } } }] }, store, uid, NOW);
    expect(r.status).toBe(200);
    const b = (await getDealPage(store, uid, id, "https://x", true, NOW)).body.briefing;
    expect(b).toMatchObject({ replies: ["by Friday"], quotes: ["one page"], revisions: { used: 1, allowed: 2 }, open: "/check#open=scope:s1" });
    expect(JSON.stringify(b)).not.toContain("98765");
    expect((await getDealPage(store, other, id, "https://x", true, NOW)).status).toBe(404);
    expect((await getDealPage(store, null, id, "https://x", true, NOW)).status).toBe(401);
  });
});

describe("terms on screen", () => {
  it("puts each part of a list on its own line and changes nothing but spaces", () => {
    let lists = 0;
    for (const { deal } of demoDeals(NOW)) for (const c of buildContract(deal).clauses) for (const t of [c.text, c.plain]) {
      const shown = termLines(t);
      expect(shown.replace(/\n/g, " ")).toBe(t);
      if (shown !== t) lists++;
    }
    expect(lists).toBeGreaterThan(5);
    expect(termLines("A delivers: (1) Logo; (2) Card.")).toBe("A delivers:\n(1) Logo;\n(2) Card.");
    expect(termLines("Farah pays ₹20,000 in 2 parts: Advance, ₹10,000; Balance, ₹10,000.")).toBe("Farah pays ₹20,000 in 2 parts:\nAdvance, ₹10,000;\nBalance, ₹10,000.");
  });
});
