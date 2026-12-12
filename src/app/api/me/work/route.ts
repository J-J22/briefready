// /api/me/work: briefs and scopes saved to the signed-in account. Logic in lib/api/handleWork.ts.
import type { Res } from "@/lib/api/handleAccount";
import { deleteWork, listWork, saveWork } from "@/lib/api/handleWork";
import { hit, LIMITS, minute } from "@/lib/server/limits";
import { requestAccount, respond } from "@/lib/server/session";
import { serverStore, type Store } from "@/lib/server/store";
import { readJson } from "../../deals/http";

async function handle(req: Request, run: (store: Store, uid: string | null) => Promise<Res>): Promise<Response> {
  const store = serverStore();
  try {
    const uid = await requestAccount(req, store);
    if (uid && (await hit(store, `rl:work:${uid}:${minute()}`, LIMITS.workPerMinute, 120))) return respond(req, { status: 429, body: { ok: false, error: "Too many changes at once. Try again in a minute." } });
    return respond(req, await run(store, uid));
  } catch {
    return respond(req, { status: 503, body: { ok: false, error: "Couldn't reach your account. Try again." } });
  }
}

export async function GET(req: Request): Promise<Response> {
  const q = new URL(req.url).searchParams;
  return handle(req, (store, uid) => listWork(store, uid, { kind: q.get("kind"), id: q.get("id") }));
}
export async function POST(req: Request): Promise<Response> {
  const body = await readJson(req);
  return handle(req, (store, uid) => saveWork(body, store, uid));
}
export async function DELETE(req: Request): Promise<Response> {
  const body = await readJson(req);
  return handle(req, (store, uid) => deleteWork(body, store, uid));
}
