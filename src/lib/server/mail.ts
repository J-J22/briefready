// Sends email through Resend's REST API (free tier). Server only.
//
// Needs RESEND_API_KEY and MAIL_FROM (a sender on a domain verified in Resend). Without them nothing
// is sent: in development the message is printed in the terminal so sign-in still works; on the
// live site the caller is told mail is off (the "Try the demo account" button still works).

export type Mail = { to: string; subject: string; text: string; html: string };
export type Mailer = { enabled: boolean; send(m: Mail): Promise<boolean> };

export function createResendMailer(apiKey: string, from: string, fetchImpl: typeof fetch = fetch): Mailer {
  return {
    enabled: true,
    async send(m) {
      try {
        const res = await fetchImpl("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({ from, to: [m.to], subject: m.subject, text: m.text, html: m.html }),
          signal: AbortSignal.timeout(8000),
        });
        return res.ok;
      } catch {
        return false;
      }
    },
  };
}

/** Development only: prints the email instead of sending it. */
export function createConsoleMailer(): Mailer {
  return {
    enabled: false,
    async send(m) {
      console.log(`\n[mail, not sent: no RESEND_API_KEY] to ${m.to}\n${m.subject}\n${m.text}\n`);
      return true;
    },
  };
}

export function serverMailer(): Mailer {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.MAIL_FROM;
  return key && from ? createResendMailer(key, from) : createConsoleMailer();
}

/** Mail can reach real people (live site) or the terminal (development). */
export const mailWorks = (m: Mailer) => m.enabled || !process.env.VERCEL;
