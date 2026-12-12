// Session cookie helpers for the account routes. Server only.
import { SESSION_COOKIE, SESSION_TTL, sessionAccount } from "@/lib/api/handleAccount";
import type { Store } from "./store";

export function readCookie(req: Request, name = SESSION_COOKIE): string | null {
  const m = (req.headers.get("cookie") ?? "").match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}

/** The signed-in account id, or null. */
export const requestAccount = (req: Request, store: Store) => sessionAccount(store, readCookie(req));

/** "" clears the cookie. HttpOnly (scripts can't read it), Lax (not sent on other sites' form posts). */
export function sessionCookie(token: string, req: Request): string {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return token
    ? `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_TTL}${secure}`
    : `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

/** Turns a handler result into a Response: JSON, or a redirect; sets the cookie when asked. */
export function respond(req: Request, res: { status: number; body: Record<string, unknown>; cookie?: string; redirect?: string }): Response {
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (res.cookie !== undefined) headers.append("Set-Cookie", sessionCookie(res.cookie, req));
  if (res.redirect) {
    headers.set("Location", new URL(res.redirect, req.url).href);
    return new Response(null, { status: 302, headers });
  }
  headers.set("Content-Type", "application/json");
  return new Response(JSON.stringify(res.body), { status: res.status, headers });
}

export const originOf = (req: Request) => new URL(req.url).origin;
