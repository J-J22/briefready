import { describe, expect, it } from "vitest";
import { applyAnswer, buildReview } from "@/lib/engine/review";
import { lockScope } from "@/lib/engine/scope";
import { buildDeal, upiLink } from "@/lib/engine/deal";
import { addEvent, createDeal, getDeal, getStatus, markReceived, verifyDeal } from "@/lib/api/handleDeals";
import { createMemoryStore, createUpstashStore } from "@/lib/server/store";

const review = buildReview({
  request: "Need a 5 page website for my bakery with a contact form, budget 30k",
  aiItems: [{ slot: null, claim: "A website for a bakery", quote: "website for my bakery" }],
});
const rev = review.items.find((i) => i.slot === "revisions")!;
const locked = lockScope(applyAnswer(review, rev.id, "2 rounds of changes"));
const deal = buildDeal(locked, { lines: [{ label: "Website", amount: 30000 }], advancePct: 50, from: "Asha", to: "Priya", upi: "asha@okhdfc" }, { now: new Date(2026, 11, 8) });

async function made() {
  const store = createMemoryStore();
  const r = await createDeal({ deal }, store);
  return { store, id: r.body.id as string, key: r.body.ownerKey as string, r };
}

describe("short links + live status", () => {
  it("creates a short id and a private owner key; the client page gets the deal", async () => {
    const { store, id, key, r } = await made();
    expect(r.status).toBe(201);
    expect(id).toMatch(/^[a-z2-9]{8}$/);
    expect(key.length).toBeGreaterThanOrEqual(16);
    const g = await getDeal(id, store);
    expect(g.body.deal).toEqual(deal);
    expect(g.body.status).toMatchObject({ opened: null, accepted: null });
  });
  it("live status: opened (once in the record, every view counted) → accepted → paid → received", async () => {
    const { store, id, key } = await made();
    await addEvent(id, { type: "opened" }, store);
    await addEvent(id, { type: "opened" }, store);
    expect((await addEvent(id, { type: "paid" }, store)).status).toBe(409); // must accept first
    const a = await addEvent(id, { type: "accepted", name: "Priya Sharma" }, store);
    expect((a.body.status as { accepted: { name: string } }).accepted.name).toBe("Priya Sharma");
    expect((await addEvent(id, { type: "accepted", name: "Someone Else" }, store)).body.already).toBe(true);
    await addEvent(id, { type: "paid" }, store);
    expect((await markReceived(id, { key: "wrong-key-wrong-key" }, store)).status).toBe(403);
    await markReceived(id, { key }, store);
    const st = await getStatus(id, key, store);
    expect(st.body.status).toMatchObject({ opens: 2, accepted: { name: "Priya Sharma" } });
    expect((st.body.events as { type: string }[]).map((e) => e.type)).toEqual(["sent", "opened", "accepted", "paid", "received"]);
  });
  it("status needs the owner key", async () => {
    const { store, id } = await made();
    expect((await getStatus(id, null, store)).status).toBe(403);
    expect((await getStatus(id, "x".repeat(24), store)).status).toBe(403);
  });
  it("rejects bad deals, huge deals, bad names and unknown ids", async () => {
    const store = createMemoryStore();
    expect((await createDeal({ deal: { v: 1 } }, store)).status).toBe(400);
    expect((await createDeal({ deal: { ...deal, p: "x".repeat(20000) } }, store)).status).toBe(413);
    const { id } = await made();
    expect((await getDeal("nope", store)).status).toBe(404);
    expect((await getDeal(id, store)).status).toBe(404); // different store
    const s2 = await made();
    expect((await addEvent(s2.id, { type: "accepted", name: "<b>x</b>" }, s2.store)).status).toBe(400);
    expect((await addEvent(s2.id, { type: "hack" }, s2.store)).status).toBe(400);
  });
  it("deals expire after 30 days", async () => {
    let t = Date.now();
    const store = createMemoryStore(() => t);
    const id = (await createDeal({ deal }, store)).body.id as string;
    t += 31 * 24 * 3600 * 1000;
    expect((await getDeal(id, store)).status).toBe(404);
  });
});

describe("Verify this agreement (tamper-evident record)", () => {
  it("an untouched record is intact", async () => {
    const { store, id } = await made();
    await addEvent(id, { type: "accepted", name: "Priya" }, store);
    const v = await verifyDeal(id, store);
    expect(v.body.intact).toBe(true);
    expect((v.body.events as { type: string; name?: string }[]).find((e) => e.type === "accepted")!.name).toBe("Priya");
  });
  it("editing the stored acceptance or the price shows up as broken", async () => {
    const { store, id } = await made();
    await addEvent(id, { type: "accepted", name: "Priya" }, store);
    const raw = JSON.parse((await store.get(`deal:${id}`))!);
    raw.events[1].payload.name = "Someone Else";
    await store.set(`deal:${id}`, JSON.stringify(raw), 60);
    expect((await verifyDeal(id, store)).body.intact).toBe(false);
    const { store: s2, id: id2 } = await made();
    const raw2 = JSON.parse((await s2.get(`deal:${id2}`))!);
    raw2.deal.lines[0].amount = 3000;
    await s2.set(`deal:${id2}`, JSON.stringify(raw2), 60);
    const v2 = await verifyDeal(id2, s2);
    expect(v2.body.intact).toBe(false);
    expect(v2.body.termsMatch).toBe(false);
  });
});

describe("pay the advance by UPI", () => {
  it("builds a upi:// link for the advance with the freelancer's UPI ID", () => {
    const l = upiLink(deal)!;
    expect(l).toMatch(/^upi:\/\/pay\?/);
    const q = new URLSearchParams(l.split("?")[1]);
    expect(q.get("pa")).toBe("asha@okhdfc");
    expect(q.get("am")).toBe("15000.00");
    expect(q.get("cu")).toBe("INR");
  });
  it("no or invalid UPI ID → no link; bad UPI IDs are never stored", () => {
    expect(upiLink({ ...deal, upi: undefined })).toBeNull();
    expect(buildDeal(locked, { lines: [{ label: "x", amount: 1 }], from: "A", upi: "not a upi" }).upi).toBeUndefined();
  });
});

describe("Upstash store", () => {
  it("sends Redis commands over REST with the token", async () => {
    const calls: unknown[] = [];
    const fake = (async (_u: string, init: RequestInit) => {
      calls.push(JSON.parse(String(init.body)));
      return new Response(JSON.stringify({ result: "OK" }));
    }) as unknown as typeof fetch;
    const s = createUpstashStore("https://x.upstash.io", "t", fake);
    expect(await s.setNew("k", "v", 10)).toBe(true);
    expect(calls[0]).toEqual(["SET", "k", "v", "EX", 10, "NX"]);
  });
});

describe("two taps at once", () => {
  it("two Accepts at the same moment record one acceptance", async () => {
    const { store, id, key } = await made();
    const [a, b] = await Promise.all([
      addEvent(id, { type: "accepted", name: "Priya One" }, store),
      addEvent(id, { type: "accepted", name: "Priya Two" }, store),
    ]);
    expect([a.status, b.status].every((s) => s === 200 || s === 409)).toBe(true);
    const ev = (await getStatus(id, key, store)).body.events as { type: string }[];
    expect(ev.filter((e) => e.type === "accepted")).toHaveLength(1);
  });
});

describe("review fix: GST range", () => {
  it("negative or silly GST can't lower the total", async () => {
    const { validateDeal } = await import("@/lib/engine/deal");
    expect(validateDeal({ ...deal, gst: { id: "X", pct: -50 } })).toBeNull();
    expect(buildDeal(locked, { lines: [{ label: "x", amount: 1000 }], from: "A", gstin: "27ABCDE1234F1Z5", gstPct: -40 }).gst?.pct).toBe(0);
  });
});
