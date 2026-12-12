// POST /api/auth/start { email }: emails a one-time sign-in link.
import { startLogin } from "@/lib/api/handleAccount";
import { serverMailer, mailWorks } from "@/lib/server/mail";
import { serverStore } from "@/lib/server/store";
import { originOf, respond } from "@/lib/server/session";
import { readJson } from "../../deals/http";

export async function POST(req: Request): Promise<Response> {
  const mailer = serverMailer();
  if (!mailWorks(mailer)) return respond(req, { status: 503, body: { ok: false, error: "Email sign-in isn't switched on yet. Use “Try the demo account” for now." } });
  return respond(req, await startLogin(await readJson(req), serverStore(), mailer, originOf(req)));
}
