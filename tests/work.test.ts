import { describe, expect, it } from "vitest";
import { accountId, demoLogin, DEMO_EMAIL, finishLogin, sessionAccount, startLogin } from "@/lib/api/handleAccount";
import { deleteWork, listWork, MAX_ITEM_CHARS, MAX_WORK, saveWork } from "@/lib/api/handleWork";
import { localWork, print, toFetch, toSend, type WorkItem, type WorkRow } from "@/lib/engine/work";
import { createMemoryStore } from "@/lib/server/store";

const A = "asha@example.com", B = "ravi@example.com";
const NOW = new Date("2026-12-12T10:00:00Z");
const brief = (id: string, at = "2026-12-12T09:00:00.000Z", request = "Need a logo for my cafe"): WorkItem => ({ kind: "brief", id, at, data: { id, request, choices: { answers: [], ticks: {} } } });

async function setup(...emails: string[]) {
  const store = createMemoryStore();
  for (const email of emails) {
    let text = "";
    await startLogin({ email }, store, { enabled: true, send: async (m) => { text = m.text; return true; } }, "https://x.test");
    await finishLogin(text.match(/t=([\w-]+)/)![1], store);
  }
  return store;
}
const rows = async (store: ReturnType<typeof createMemoryStore>, email = A) => (await listWork(store, accountId(email))).body.items as WorkRow[];

describe("saved briefs and scopes", () => {
  it("saves, lists and opens an item, with phones and emails hidden", async () => {
    const store = await setup(A);
    const x = brief("b1", undefined, "Need a logo. Call 98765 43210 or me@shop.in");
    x.data.replies = ["ok, my number is 9876543210"];
    const r = await saveWork({ who: A, items: [x] }, store, accountId(A), NOW);
    expect(r.body.saved).toEqual(["brief:b1"]);
    expect((await rows(store))[0].title).toMatch(/^Need a logo/);
    const got = JSON.stringify((await listWork(store, accountId(A), { kind: "brief", id: "b1" })).body);
    expect(got).not.toMatch(/43210|me@shop/);
  });

  it("needs a sign-in, and one account never sees another's", async () => {
    const store = await setup(A, B);
    await saveWork({ who: A, items: [brief("b1")] }, store, accountId(A), NOW);
    expect((await listWork(store, null)).status).toBe(401);
    expect((await saveWork({ who: A, items: [brief("b1")] }, store, null)).status).toBe(401);
    expect((await deleteWork({ all: true }, store, null)).status).toBe(401);
    expect(await rows(store, B)).toEqual([]);
    expect((await listWork(store, accountId(B), { kind: "brief", id: "b1" })).status).toBe(404);
    await deleteWork({ kind: "brief", id: "b1" }, store, accountId(B));
    expect(await rows(store)).toHaveLength(1);
  });

  it("refuses when saving was turned on for a different account than the one signed in", async () => {
    const store = await setup(A, B);
    expect((await saveWork({ who: A, items: [brief("b1")] }, store, accountId(B), NOW)).status).toBe(409);
    expect(await rows(store, B)).toEqual([]);
  });

  it("keeps the newer copy", async () => {
    const store = await setup(A);
    await saveWork({ who: A, items: [brief("b1", "2026-12-12T09:30:00.000Z", "new words")] }, store, accountId(A), NOW);
    const r = await saveWork({ who: A, items: [brief("b1", "2026-12-12T09:00:00.000Z", "old words")] }, store, accountId(A), NOW);
    expect(r.body).toMatchObject({ saved: [], newer: ["brief:b1"] });
    expect((await rows(store))[0].title).toBe("new words");
  });

  it("deletes one, or everything, contents included", async () => {
    const store = await setup(A);
    await saveWork({ who: A, items: [brief("b1"), brief("b2"), brief("b3")] }, store, accountId(A), NOW);
    await deleteWork({ kind: "brief", id: "b2" }, store, accountId(A));
    expect((await rows(store)).map((r) => r.id).sort()).toEqual(["b1", "b3"]);
    expect((await deleteWork({ all: true }, store, accountId(A))).body.deleted).toBe(2);
    expect(await store.get(`work:${accountId(A)}`)).toBeNull();
    for (const id of ["b1", "b2", "b3"]) expect(await store.get(`work:${accountId(A)}:brief:${id}`)).toBeNull();
  });

  it("what was deleted stays deleted, until saving is turned on again", async () => {
    const store = await setup(A);
    const uid = accountId(A), later = brief("b1", "2026-12-12T09:59:00.000Z", "edited on another device");
    await saveWork({ who: A, items: [brief("b1")] }, store, uid, NOW);
    await deleteWork({ kind: "brief", id: "b1" }, store, uid);
    expect((await saveWork({ who: A, items: [later] }, store, uid, NOW)).body).toMatchObject({ saved: [], gone: ["brief:b1"] });
    expect(await rows(store)).toEqual([]);
    expect((await saveWork({ who: A, again: true, items: [later] }, store, uid, NOW)).body.saved).toEqual(["brief:b1"]);
    expect((await saveWork({ who: A, items: [later] }, store, uid, NOW)).body.saved).toEqual(["brief:b1"]);
  });

  it("turns away bad or oversized items, and drops the oldest past the limit", async () => {
    const store = await setup(A);
    const bad = [brief("../x"), { ...brief("b"), kind: "other" }, brief("b", "soon"), brief("b", undefined, ""), brief("b", undefined, "x".repeat(MAX_ITEM_CHARS))];
    for (const x of bad) expect((await saveWork({ who: A, items: [x] }, store, accountId(A), NOW)).status).toBe(400);
    for (let i = 0; i <= MAX_WORK.brief; i++) await saveWork({ who: A, items: [brief(`b${i}`, new Date(NOW.getTime() - (1000 - i) * 1000).toISOString())] }, store, accountId(A), NOW);
    expect(await rows(store)).toHaveLength(MAX_WORK.brief);
    expect(await store.get(`work:${accountId(A)}:brief:b0`)).toBeNull();
  });

  it("the demo account shows samples and keeps nothing of a visitor's", async () => {
    const store = createMemoryStore();
    const uid = await sessionAccount(store, (await demoLogin(store, NOW)).cookie);
    const before = (await listWork(store, uid)).body.items as WorkRow[];
    expect(before.map((r) => r.kind)).toEqual(["brief", "scope"]);
    for (const r of before) expect((await listWork(store, uid, r)).status).toBe(200);
    expect((await saveWork({ who: DEMO_EMAIL, items: [brief("b1")] }, store, uid)).status).toBe(403);
    expect((await deleteWork({ all: true }, store, uid)).status).toBe(403);
  });
});

describe("what a device sends and fetches", () => {
  const x = brief("b1");
  const mark = { "brief:b1": { h: print(x.data), at: x.at } };
  it("sends new and changed items only, never samples", () => {
    expect(toSend([x], {})).toEqual([x]);
    expect(toSend([x], mark)).toEqual([]);
    const changed = brief("b1", x.at, "changed");
    expect(toSend([changed], mark, NOW)[0].at).toBe(NOW.toISOString());
    expect(localWork([{ id: "demo-brief", at: x.at }], [], {}, {})).toEqual([]);
  });
  it("fetches a newer copy only if nothing changed here", () => {
    const row: WorkRow = { kind: "brief", id: "b1", at: "2026-12-12T09:59:00.000Z", title: "t" };
    expect(toFetch([x], mark, [row])).toEqual([row]);
    expect(toFetch([brief("b1", x.at, "changed")], mark, [row])).toEqual([]);
    expect(toFetch([x], mark, [{ ...row, at: x.at }])).toEqual([]);
    expect(toFetch([], mark, [row])).toEqual([]);
  });
});
