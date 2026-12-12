// GET /dashboard: the freelancer's deals with live status and nudges. Signed out: to /login.
import { dashboardPage } from "@/lib/server/accountPages";
import { serverStore } from "@/lib/server/store";
import { requestAccount } from "@/lib/server/session";

export async function GET(req: Request): Promise<Response> {
  if (!(await requestAccount(req, serverStore()))) return Response.redirect(new URL("/login", req.url), 302);
  return dashboardPage();
}
