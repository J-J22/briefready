// GET /api/cron/reminders: daily reminder emails (Vercel cron, see vercel.json).
// Vercel sends "Authorization: Bearer $CRON_SECRET"; anyone else is refused.
import { sendReminders } from "@/lib/api/handleAccount";
import { serverMailer } from "@/lib/server/mail";
import { serverStore } from "@/lib/server/store";
import { originOf } from "@/lib/server/session";

export async function GET(req: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return Response.json({ ok: false }, { status: 401 });
  const r = await sendReminders(serverStore(), serverMailer(), process.env.PUBLIC_ORIGIN ?? originOf(req));
  return Response.json({ ok: true, ...r }, { headers: { "Cache-Control": "no-store" } });
}
