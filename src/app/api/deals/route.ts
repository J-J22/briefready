// POST /api/deals: save a deal, get a short link id + the freelancer's private key.
// GET  /api/deals: { enabled } so the screen knows whether to offer short links.
// On Vercel, short links need a shared store (Upstash): memory isn't shared between servers.
import { createDeal } from "@/lib/api/handleDeals";
import { serverStore, storeIsDurable } from "@/lib/server/store";
import { json, readJson } from "./http";

const enabled = () => storeIsDurable() || !process.env.VERCEL;

export async function GET(): Promise<Response> {
  return json({ status: 200, body: { ok: true, enabled: enabled() } });
}

export async function POST(req: Request): Promise<Response> {
  if (!enabled()) return json({ status: 503, body: { ok: false, error: "Short links aren't switched on yet. Use the long link; it works the same." } });
  return json(await createDeal(await readJson(req), serverStore()));
}
