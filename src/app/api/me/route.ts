// GET /api/me: the signed-in freelancer's email and deals, with live status and nudges.
import { getMe } from "@/lib/api/handleAccount";
import { serverStore } from "@/lib/server/store";
import { originOf, requestAccount, respond } from "@/lib/server/session";

export async function GET(req: Request): Promise<Response> {
  const store = serverStore();
  return respond(req, await getMe(store, await requestAccount(req, store), originOf(req)));
}
