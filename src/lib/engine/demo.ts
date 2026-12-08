// H. "Watch the whole journey": one sample job played end to end, offline and free.
//
// Every step is computed by the real engine from saved data (no AI call, no network), so what the
// demo shows is exactly what the product does. The screens step through `demoJourney()` and show
// each step's caption over the real component for that stage.

import type { ChangeCheck, LockedScope, Review } from "@/lib/types";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { buildReview } from "./review";
import { buildReadback } from "./readback";
import { applyClientAnswers, buildClientReply, clientQuestions, decodeConfirmLink, encodeConfirmLink } from "./link";
import { buildScopeMessage, lockScope } from "./scope";
import { buildChangeMessage, checkChange } from "./change";
import { buildAcceptance, buildDeal, checkAcceptance, encodeDealLink, upiLink, type Deal } from "./deal";
import { buildContract } from "./contract";

export type DemoStep =
  | { key: "brief"; title: string; say: string; review: Review; reply: string }
  | { key: "answers"; title: string; say: string; review: Review; clientReply: string }
  | { key: "lock"; title: string; say: string; locked: LockedScope; message: string }
  | { key: "extra"; title: string; say: string; check: ChangeCheck; message: string }
  | { key: "deal"; title: string; say: string; deal: Deal; link: string; clauses: number; lawFlags: number }
  | { key: "accept"; title: string; say: string; acceptance: string; accepted: boolean; upi: string | null };

const BASE = "https://briefready-indol.vercel.app";

/** The whole sample journey (cafe owner, Hinglish), every step from the real engine. */
export function demoJourney(now = new Date(2026, 11, 8, 12, 0)): DemoStep[] {
  const sample = SAVED_SAMPLES[1]; // the Hinglish cafe request
  const review = buildReview({ request: sample.request, aiItems: sample.items });

  // The client answers the questions on the link: first chip for each.
  const p = decodeConfirmLink(encodeConfirmLink(review, { base: `${BASE}/c` }))!;
  // Chips are written to the freelancer ("You send text + photos"); the client page shows them about
  // the parties ("Client sends…"), and the client's reply then says "I send…".
  const neutral = (o: string) => o.replace(/^You (\w+)/, (_m, v) => `Client ${v}s`).replace(/^I (\w+)/, (_m, v) => `Freelancer ${v}s`).replace(/\byour\b/g, "the client's");
  const answers = Object.fromEntries(clientQuestions(p).map((q) => [q.slot, neutral(q.options[0])]));
  const clientReply = buildClientReply(p, answers);
  const answered = applyClientAnswers(review, clientReply, now)?.review ?? review;

  const locked = lockScope(answered, now);
  const extraAsk = "bhai ek online ordering bhi daal do Razorpay ke saath, aur menu pe prices bhi";
  const check = checkChange(locked, extraAsk);

  const deal = buildDeal(locked, {
    lines: [{ label: "Cafe website", amount: 18000 }, { label: "Menu and gallery setup", amount: 2000 }],
    advancePct: 50, from: "Asha Verma", to: "Rohit", upi: "asha@okhdfc",
    contract: { dd: "2026-12-28" },
  }, { now });
  const { clauses, findings } = buildContract(deal);
  const acceptance = buildAcceptance(deal, "Rohit Mehta", now);

  return [
    { key: "brief", title: "1. A messy request", say: "A cafe owner sends a vague Hinglish message. Every point is checked against their exact words.", review, reply: buildReadback(review, { tone: "hinglish" }) },
    { key: "answers", title: "2. The client taps answers", say: "Instead of a wall of questions, the client gets a link and taps answers. The brief fills in.", review: answered, clientReply },
    { key: "lock", title: "3. Scope locked", say: "Both sides agree on one short scope. The client replies OK.", locked, message: buildScopeMessage(locked.card) },
    { key: "extra", title: "4. \"Can you also…\"", say: "A new ask arrives. BriefReady shows what's extra and drafts a polite reply with options.", check, message: buildChangeMessage(check, locked, { price: "₹5,000", days: 4 }) },
    { key: "deal", title: "5. Quote and agreement", say: "Prices, terms and numbered clauses, checked against Indian law before sending.", deal, link: encodeDealLink(deal, `${BASE}/d`), clauses: clauses.length, lawFlags: findings.filter((f) => f.severity !== "info").length },
    { key: "accept", title: "6. Accepted, advance paid", say: "The client accepts on one page and pays the advance by UPI. The record shows if anything is changed later.", acceptance, accepted: checkAcceptance(deal, acceptance).ok, upi: upiLink(deal) },
  ];
}
