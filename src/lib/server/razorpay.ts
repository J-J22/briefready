// Razorpay Payment Links over REST. Server only. TEST MODE ONLY for now: every payment goes to the
// one Razorpay account whose keys are set (the team's), so a live key is refused. Paying each
// freelancer directly needs Razorpay Route or each freelancer's own account.
import { createHmac, timingSafeEqual } from "node:crypto";

export type PayLink = { id: string; url: string };
export type Razorpay = { create(p: { amountPaise: number; description: string; reference: string; back: string }): Promise<PayLink | null> };

export function createRazorpay(keyId: string, secret: string, fetchImpl: typeof fetch = fetch): Razorpay {
  return {
    async create(p) {
      try {
        const res = await fetchImpl("https://api.razorpay.com/v1/payment_links/", {
          method: "POST",
          headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${secret}`).toString("base64")}`, "Content-Type": "application/json" },
          body: JSON.stringify({ amount: p.amountPaise, currency: "INR", description: p.description.slice(0, 200), reference_id: p.reference, callback_url: p.back, callback_method: "get" }),
          signal: AbortSignal.timeout(8000),
        });
        if (!res.ok) {
          console.error(`razorpay ${res.status}`); // the status only: never deal contents or keys
          return null;
        }
        const b = (await res.json()) as { id?: unknown; short_url?: unknown };
        return typeof b.id === "string" && typeof b.short_url === "string" && b.short_url.startsWith("https://") ? { id: b.id, url: b.short_url } : null;
      } catch {
        return null;
      }
    },
  };
}

export function serverRazorpay(): Razorpay | null {
  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  // Without the webhook secret a payment could never be recorded, so don't offer to take one.
  return id?.startsWith("rzp_test_") && secret && process.env.RAZORPAY_WEBHOOK_SECRET ? createRazorpay(id, secret) : null;
}

/** X-Razorpay-Signature = HMAC-SHA256 (hex) of the exact body text with the webhook secret. */
export function webhookSignatureOk(body: string, signature: string | null, secret: string): boolean {
  if (!signature || !/^[a-f0-9]{64}$/.test(signature)) return false;
  return timingSafeEqual(createHmac("sha256", secret).update(body).digest(), Buffer.from(signature, "hex"));
}
