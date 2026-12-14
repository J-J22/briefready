import { describe, expect, it } from "vitest";
import { demoLogin, getMe, sessionAccount, type DealRow } from "@/lib/api/handleAccount";
import { markReceived, type DealStatus } from "@/lib/api/handleDeals";
import type { Deal } from "@/lib/engine/deal";
import { demoDeals } from "@/lib/engine/demoDeals";
import { dealLine } from "@/lib/engine/looseEnds";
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
