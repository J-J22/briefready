// POST /api/payments/webhook: Razorpay says a payment link was paid. Checked against the raw body.
import { paymentWebhook } from "@/lib/api/handlePayments";
import { serverStore } from "@/lib/server/store";
import { json } from "../../deals/http";

export async function POST(req: Request): Promise<Response> {
  return json(await paymentWebhook(await req.text(), req.headers.get("x-razorpay-signature"), process.env.RAZORPAY_WEBHOOK_SECRET, serverStore()));
}
