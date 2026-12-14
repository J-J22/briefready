// GET /api/me/deals/:id : everything about one deal, for its full page (/dashboard/:id). Only for the
// account the deal is in. `briefing` (the client's first message and replies) is read once, not on
// every refresh: it comes from the briefs saved to the account, or the samples in the demo.

import { DEMO_EMAIL, dealRow, err, loadAccount, type DealRow, type Res } from "@/lib/api/handleAccount";
import { briefingOf, type Briefing } from "@/lib/api/handleWork";
import { buildContract, termLines } from "@/lib/engine/contract";
import { dealTotals, formatDate, formatINR, type Deal } from "@/lib/engine/deal";
import { demoDeals } from "@/lib/engine/demoDeals";
import { formatPaise } from "@/lib/engine/payments";
import type { Store } from "@/lib/server/store";

export type Step = { at: string; text: string; kind: "you" | "client" | "money"; link?: { label: string; href: string } };
export type DealMore = {
  work: { c: string; q?: string }[];
  also: { c: string; q?: string }[];
  notIncluded: string[];
  facts: [string, string][];
  price: [string, string][];
  terms: { heading: string; plain: string }[];
};

/** What happened, oldest first, in plain words. From the deal's own record. */
export function steps(row: DealRow, events: { type: string; payload: unknown; at: string }[]): Step[] {
  const who = row.client?.trim().split(/\s+/)[0] || "The client";
  const amount = (n: number) => row.payments.find((p) => p.n === n)?.amount ?? "A payment";
  const part = (n: number) => (row.payments.length < 2 ? "" : n === 1 ? " advance" : " balance");
  let delivered = 0;
  return events.flatMap((e, i): Step[] => {
    const p = (e.payload ?? {}) as { n?: number; number?: string; amountPaise?: number; via?: string; name?: string };
    const n = p.n ?? 1;
    if (i === 0) return [{ at: e.at, kind: "you", text: "You sent the proposal", link: { label: "Open proposal", href: row.editLink } }];
    switch (e.type) {
      case "opened": return [{ at: e.at, kind: "client", text: `${who} opened it${row.status.opens > 1 ? ` (${row.status.opens} times so far)` : ""}` }];
      case "accepted": return [{ at: e.at, kind: "client", text: `${p.name || who} accepted the agreement`, link: { label: "Verify record", href: `/v/${row.id}` } }];
      case "paid": return [{ at: e.at, kind: "client", text: `${who} said ${amount(1)} is paid` }];
      case "received": return [{ at: e.at, kind: "money", text: `${amount(1)}${part(1)} received` }];
      case "payment": return [{ at: e.at, kind: "money", text: `${p.amountPaise ? formatPaise(p.amountPaise) : amount(n)}${part(n)} received${p.via === "razorpay" ? " through Razorpay" : ""}` }];
      case "delivered": return [{ at: e.at, kind: "you", text: delivered++ ? "You delivered the work again" : "You delivered the work" }];
      case "invoice": return [{ at: e.at, kind: "you", text: `You made ${p.number ?? "an invoice"}`, link: { label: "Open", href: `/i/${row.id}/${n}` } }];
      default: return [];
    }
  });
}

function more(deal: Deal): DealMore {
  const t = dealTotals(deal), opt = (k: string, v: string | null | undefined): [string, string][] => (v ? [[k, v]] : []);
  return {
    work: deal.d, also: deal.a, notIncluded: deal.ni,
    facts: [...opt("Delivery", deal.c?.dd ? formatDate(deal.c.dd) : deal.dl), ...opt("Changes", deal.rev), ...opt("Approved by", deal.ap), ...opt("Still open", deal.open.join(", "))],
    price: [...deal.lines.map((l): [string, string] => [l.label, formatINR(l.amount)]), ...(deal.gst ? [[`GST ${deal.gst.pct}%`, formatINR(t.gst)] as [string, string]] : []), ["Total", formatINR(t.total)]],
    terms: buildContract(deal).clauses.map((c) => ({ heading: c.heading, plain: termLines(c.plain) })),
  };
}

export async function getDealPage(store: Store, uid: string | null, id: string, origin: string, withBriefing: boolean, now = new Date()): Promise<Res> {
  const a = uid && (await loadAccount(store, uid));
  if (!uid || !a) return err(401, "Please sign in.");
  const mine = a.deals.find((d) => d.id === id);
  const found = mine && (await dealRow(store, mine, origin, now));
  if (!found) return err(404, "This deal isn't in your account, or it has expired.");
  const demo = a.email === DEMO_EMAIL;
  let briefing: Briefing | null | undefined;
  if (withBriefing) {
    const sample = demo ? demoDeals(now).find((x) => x.deal.p === found.deal.p) : undefined;
    briefing = sample
      ? { ...sample.brief, call: false, quotes: [...found.deal.d, ...found.deal.a].flatMap((x) => (x.q ? [x.q] : [])), lockedAt: null, revisions: null, open: null }
      : await briefingOf(store, uid, id);
  }
  return { status: 200, body: { ok: true, email: a.email, demo, deal: found.row, more: more(found.deal), steps: steps(found.row, found.events), ...(withBriefing ? { briefing } : {}) } };
}
