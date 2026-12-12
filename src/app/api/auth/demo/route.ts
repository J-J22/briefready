// POST /api/auth/demo: signs in to the shared demo account (sample deals at every stage).
import { demoLogin } from "@/lib/api/handleAccount";
import { serverStore } from "@/lib/server/store";
import { respond } from "@/lib/server/session";

export async function POST(req: Request): Promise<Response> {
  return respond(req, await demoLogin(serverStore()));
}
