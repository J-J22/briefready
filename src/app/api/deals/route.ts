// POST /api/deals: save a deal, get a short link id + the freelancer's private key.
// GET  /api/deals: { enabled } so the screen knows whether to offer short links.
// On Vercel, short links need a shared store (Upstash): memory isn't shared between servers.
import { createDeal } from "@/lib/api/handleDeals";
import { serverStore, storeIsDurable } from "@/lib/server/store";
import { addToAccount } from "@/lib/api/handleAccount";
import { requestAccount } from "@/lib/server/session";
import { json, readJson } from "./http";

const enabled = () => storeIsDurable() || !process.env.VERCEL;

export async function GET(): Promise<Response> {
  return json({ status: 200, body: { ok: true, enabled: enabled() } });
}

export async function POST(req: Request): Promise<Response> {
  if (!enabled()) return json({ status: 503, body: { ok: false, error: "Short links aren't switched on yet. Use the long link; it works the same." } });
  const store = serverStore();
  const acct = await requestAccount(req, store); // signed in: the deal also appears on the dashboard
  const res = await createDeal(await readJson(req), store, new Date(), acct ?? undefined);
  if (acct && res.body.ok) await addToAccount(store, acct, res.body.id as string, res.body.ownerKey as string).catch(() => {});
  return json(res);
}
