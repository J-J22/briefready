// POST /api/auth/logout: ends this session.
import { logout } from "@/lib/api/handleAccount";
import { serverStore } from "@/lib/server/store";
import { readCookie, respond } from "@/lib/server/session";

export async function POST(req: Request): Promise<Response> {
  return respond(req, await logout(serverStore(), readCookie(req)));
}
