// GET /api/auth/verify?t=…: the link from the email. Signs in once, then opens the dashboard.
import { finishLogin } from "@/lib/api/handleAccount";
import { serverStore } from "@/lib/server/store";
import { respond } from "@/lib/server/session";

export async function GET(req: Request): Promise<Response> {
  return respond(req, await finishLogin(new URL(req.url).searchParams.get("t"), serverStore()));
}
