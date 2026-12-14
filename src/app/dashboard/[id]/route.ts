// GET /dashboard/:id: the full page for one deal. Signed out: to /login.
import { dealPage } from "@/lib/server/accountPages";
import { requestAccount } from "@/lib/server/session";
import { serverStore } from "@/lib/server/store";

export async function GET(req: Request): Promise<Response> {
  if (!(await requestAccount(req, serverStore()))) return Response.redirect(new URL("/login", req.url), 302);
  return dealPage();
}
