// POST /api/auth/demo: signs in to a demo account of their own (sample deals at every stage).
import { demoLogin, err } from "@/lib/api/handleAccount";
import { hit, LIMITS, minute, visitor } from "@/lib/server/limits";
import { serverStore } from "@/lib/server/store";
import { readCookie, respond } from "@/lib/server/session";

export async function POST(req: Request): Promise<Response> {
  const store = serverStore();
  if (await hit(store, `rl:demo:${visitor(req)}:${minute()}`, LIMITS.demoPerMinute, 120)) return respond(req, err(429, "Too many tries. Wait a minute."));
  return respond(req, await demoLogin(store, new Date(), readCookie(req)));
}
