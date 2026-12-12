// GET /login: email sign-in link, or the demo account. Already signed in: straight to the dashboard.
import { loginPage } from "@/lib/server/accountPages";
import { serverStore } from "@/lib/server/store";
import { requestAccount } from "@/lib/server/session";

const ERRORS: Record<string, string> = { link: "That sign-in link has expired or was already used. Ask for a new one." };

export async function GET(req: Request): Promise<Response> {
  if (await requestAccount(req, serverStore())) return Response.redirect(new URL("/dashboard", req.url), 302);
  return loginPage(ERRORS[new URL(req.url).searchParams.get("e") ?? ""] ?? null);
}
