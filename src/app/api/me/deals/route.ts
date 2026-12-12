// POST /api/me/deals { id, ownerKey }: adds a proposal made before signing in to the account.
import { claimDeal } from "@/lib/api/handleAccount";
import { serverStore } from "@/lib/server/store";
import { requestAccount, respond } from "@/lib/server/session";
import { readJson } from "../../deals/http";

export async function POST(req: Request): Promise<Response> {
  const store = serverStore();
  return respond(req, await claimDeal(await readJson(req), store, await requestAccount(req, store)));
}
