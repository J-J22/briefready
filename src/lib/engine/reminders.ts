// Who needs a nudge, and what to say. Pure: same answer for the dashboard and the daily email.
//
// One reminder per stage of a deal, in order:
//   unopened    sent 2+ days ago, client never opened it
//   undecided   opened 3+ days ago, not accepted
//   expiring    not accepted and the quote ends within 2 days
//   unpaid      accepted 3+ days ago, advance not paid
//   unconfirmed client says they paid a day ago, the freelancer hasn't confirmed it arrived
// `message` is a ready-to-send line for the client (none for "unconfirmed", which is for the freelancer).

import type { DealStatus } from "@/lib/api/handleDeals";
import type { Deal } from "./deal";

export type NudgeStage = "unopened" | "undecided" | "expiring" | "unpaid" | "unconfirmed";
export type Nudge = { stage: NudgeStage; title: string; message: string | null };

const DAY = 24 * 3600 * 1000;
const days = (from: string, now: Date) => (now.getTime() - new Date(from).getTime()) / DAY;

function firstName(deal: Deal): string {
  return (deal.to ?? "").trim().split(/\s+/)[0] ?? "";
}

/** The next reminder for this deal, or null when nothing is waiting. `sentAt` = when the link was made. */
export function nextNudge(deal: Deal, status: DealStatus, sentAt: string, link: string, now = new Date()): Nudge | null {
  const hi = firstName(deal) ? `Hi ${firstName(deal)}` : "Hi";
  const project = deal.p.length > 60 ? `${deal.p.slice(0, 57)}…` : deal.p;
  const advance = deal.adv ? `the ${deal.adv}% advance` : "the advance";

  if (status.paidByClient && !status.received) {
    return days(status.paidByClient, now) >= 1
      ? { stage: "unconfirmed", title: "Client says they paid. Check your account and mark it received.", message: null }
      : null;
  }
  if (status.received) return null;
  if (status.accepted) {
    return days(status.accepted.at, now) >= 3
      ? { stage: "unpaid", title: `${status.accepted.name || "The client"} accepted but hasn't paid ${advance} yet.`, message: `${hi}, thanks again for accepting the ${project} proposal. Could you send ${advance} when you get a moment, so I can start? The pay button is here: ${link}` }
      : null;
  }
  const endsIn = (new Date(`${deal.until}T23:59:59`).getTime() - now.getTime()) / DAY;
  if (endsIn >= 0 && endsIn <= 2) {
    return { stage: "expiring", title: `The quote ends on ${deal.until} and isn't accepted yet.`, message: `${hi}, a quick note that my quote for ${project} is valid until ${deal.until}. If it looks good, you can accept it here: ${link}` };
  }
  if (status.opened) {
    return days(status.opened, now) >= 3
      ? { stage: "undecided", title: "The client opened it but hasn't decided.", message: `${hi}, did you get a chance to look at the ${project} proposal? Happy to change anything or hop on a quick call. ${link}` }
      : null;
  }
  return days(sentAt, now) >= 2
    ? { stage: "unopened", title: "The client hasn't opened your proposal yet.", message: `${hi}, sharing the proposal for ${project} again in case it got buried: ${link}` }
    : null;
}
