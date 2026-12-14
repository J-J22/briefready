// F. Contract: the deal (E) as numbered contract clauses, checked against Indian law.
//
// Clause wording and law checks live in lib/contract (fixed wording, cited sources, plain-English
// lines). This file maps a BriefReady deal onto them. Same deal → same clauses, on the
// freelancer's screen and on the client's deal page, so the client accepts exactly these words
// (the deal fingerprint covers the contract options too). No AI writes or changes a clause.
//
// A template and a record of acceptance, not legal advice.

import type { DealAnswers } from "@/lib/contract/answers";
import { checkDeal, type Finding } from "@/lib/contract/rules";
import { CHECKLIST } from "@/lib/contract/checklist";
import { plainFor } from "@/lib/contract/plain";
import { clausesFor, type Clause, type TermsInput } from "@/lib/contract/terms";
import type { ProjectType } from "@/lib/types";
import { parseRevisions } from "./scope";
import { dealTotals, formatDate, formatINR, type Deal } from "./deal";

/** Standard clauses the freelancer can switch on (fixed, law-checked wording). */
export const OPTIONAL_CLAUSES = ["DSP-ADVANCE", "DSP-CANCEL", "DSP-WRITTEN", "DSP-WORKFILES", "DSP-EXPENSES", "DSP-FEEDBACK", "DSP-PORTFOLIO"] as const;
export type OptionalClause = (typeof OPTIONAL_CLAUSES)[number];
export const DEFAULT_CLAUSES: OptionalClause[] = ["DSP-ADVANCE", "DSP-CANCEL", "DSP-WRITTEN", "DSP-WORKFILES"];

/** Contract choices. Short keys: they travel inside the deal link (Deal.c). */
export type ContractOptions = {
  pd?: number; // payment due within N days (default 15)
  tr?: "d" | "a"; // counted from delivery (default) or from acceptance
  ow?: number; // days the client has to object after delivery (default 15, the MSMED Act's window)
  dd?: string; // delivery date YYYY-MM-DD (the deadline line is often words like "before Diwali")
  ip?: "licence" | "assign"; // freelancer keeps copyright + client licence (default), or agreement to assign once paid
  ay?: number; // assignment: how many years (needed when ip is "assign")
  at?: string; // assignment: territory, e.g. "India" or "worldwide" (needed when ip is "assign")
  ud?: { n: string; c: "micro" | "small" }; // Udyam registration, if any
  x?: OptionalClause[]; // optional clauses switched on (default DEFAULT_CLAUSES)
};

const WORK_TYPE: Record<ProjectType, NonNullable<DealAnswers["workType"]>> = {
  website: "code", landing: "code", app: "code", branding: "design", design: "design", content: "writing", video: "film", other: "other",
};

const LICENCE_TEXT =
  "The Creator keeps the copyright in the work. Once the Client has paid in full, the Client receives a non-exclusive licence to use the work for the purpose described in this agreement. " +
  "The Creator may show the work in the Creator's portfolio.";

const opt = (deal: Deal): Required<Omit<ContractOptions, "dd" | "ud" | "ay" | "at">> & Pick<ContractOptions, "dd" | "ud" | "ay" | "at"> => ({
  pd: deal.c?.pd ?? 15,
  tr: deal.c?.tr ?? "d",
  ow: deal.c?.ow ?? 15,
  ip: deal.c?.ip ?? "licence",
  x: deal.c?.x ?? DEFAULT_CLAUSES,
  dd: deal.c?.dd,
  ud: deal.c?.ud,
  ay: deal.c?.ay,
  at: deal.c?.at,
});

/** Money as whole paise (the contract code's unit). */
const paise = (rupees: number) => Math.round(rupees * 100);

export function milestones(deal: Deal): { position: number; title: string; amountPaise: number }[] {
  const { total, advance } = dealTotals(deal);
  if (!total) return [];
  if (!advance || advance >= total) return [{ position: 1, title: "Full fee", amountPaise: paise(total) }];
  return [
    { position: 1, title: "Advance, before work starts", amountPaise: paise(advance) },
    { position: 2, title: "Balance, on delivery", amountPaise: paise(total - advance) },
  ];
}

/**
 * "The work": the scope lines, plus every priced item that isn't already one of them (a line the
 * freelancer added to the price, such as "Online ordering with Razorpay", is part of what's delivered).
 */
function workItems(deal: Deal): string[] {
  const scope = [deal.p, ...deal.d.map((x) => x.c)].filter((s, i, all) => s.trim() && all.indexOf(s) === i);
  const words = (t: string): string[] => t.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];
  const covered = (label: string) => {
    const w = words(label).filter((x) => !["setup", "page", "pages", "website", "site", "design", "work", "the", "and", "with", "for"].includes(x));
    if (!w.length) return true; // "Website (5 pages)" adds nothing new
    const said = words(scope.join(" "));
    return w.every((x) => said.includes(x));
  };
  return [...scope, ...deal.lines.map((l) => l.label.trim()).filter((l) => l && !covered(l))];
}

/** The deal as the contract code's answers (what the law checks read). */
export function contractAnswers(deal: Deal): DealAnswers {
  const o = opt(deal);
  const ms = milestones(deal);
  const rounds = parseRevisions(deal.rev);
  return {
    dealType: o.ip === "assign" ? "assignment" : "service",
    workType: WORK_TYPE[deal.t],
    ...(o.ud ? { supplier: { udyamRegistered: true, udyamCategory: o.ud.c } } : {}),
    deliverables: workItems(deal),
    ...(o.dd ? { delivery: { date: o.dd } } : {}),
    payment: {
      ...(ms.length ? { totalPaise: ms.reduce((s, m) => s + m.amountPaise, 0) } : {}),
      ...(ms.length > 1 ? { milestones: ms.map((m) => ({ title: m.title, amountPaise: m.amountPaise })) } : {}),
      termDays: o.pd,
      trigger: o.tr === "a" ? "on_approval" : "on_delivery",
      deemedAcceptanceDays: o.ow,
    },
    revisions: rounds ? { included: rounds, changeOrderClause: true } : { changeOrderClause: true },
    ip: { clausePresent: true },
    ...(o.ip === "assign" ? { assignment: { unusedRights: "not_addressed" as const, ...(o.ay ? { durationYears: o.ay } : {}), ...(o.at ? { territory: o.at } : {}) } } : {}),
  };
}

function termsInput(deal: Deal): TermsInput {
  const o = opt(deal);
  const wording = (id: string) => CHECKLIST.find((c) => c.id === id)!.wording.replace("{days}", "5");
  return {
    version: 1,
    title: deal.p,
    creator: { name: deal.from, udyamNumber: o.ud?.n ?? null, udyamCategory: o.ud?.c ?? null },
    client: { name: deal.to ?? null, email: null },
    answers: contractAnswers(deal),
    milestones: milestones(deal),
    addedClauses: [
      ...(o.ip === "licence" ? [{ ruleId: "IP-01", text: LICENCE_TEXT }] : []),
      ...o.x.map((id) => ({ ruleId: id, text: wording(id) })),
    ],
  };
}

/**
 * The contract: numbered clauses (exact wording + a plain-English line each) and the law checks
 * for the freelancer. BriefReady's own lines (also agreed, not included, GST, proof) are added
 * before the closing "How to read" clause.
 */
export function buildContract(deal: Deal): { clauses: Clause[]; findings: Finding[] } {
  const base = clausesFor(termsInput(deal));
  const closing = base.pop()!; // "How to read this agreement"
  // With an advance, it gets its own due rule: before work starts, not "within N days of delivery".
  const { total, advance } = dealTotals(deal);
  const pay = base.findIndex((c) => c.heading === "Payment");
  if (advance && pay >= 0) {
    const o = opt(deal);
    const from = o.tr === "a" ? "acceptance of the work" : "delivery of the work";
    base[pay] = {
      ...base[pay],
      text: advance >= total
        ? `The full fee of ${formatINR(total)} is due before work starts.`
        : `The advance of ${formatINR(advance)} is due before work starts. The balance of ${formatINR(total - advance)} is due within ${o.pd} ${o.pd === 1 ? "day" : "days"} of ${from}.` +
          (o.tr === "d" ? ` If the Client objects in writing under "Accepting the work", the balance is instead due within ${o.pd} ${o.pd === 1 ? "day" : "days"} of the day the work is accepted.` : ""),
    };
  }
  const ctx = { creator: deal.from, client: deal.to ?? "the client", milestoneCount: milestones(deal).length };
  const extra: { heading: string; text: string }[] = [];
  // Brief lines say "Client sends…"; in the agreement the parties are "the Client" and "the Creator".
  const legal = (t: string) => t.replace(/\b(?:the )?[Cc]lient's\b/g, "the Client's").replace(/(^|[^\w])(?:the )?Client\b/g, "$1the Client").replace(/(^|[^\w])(?:the )?Freelancer\b/g, "$1the Creator").replace(/^the /, "The ");
  const sentence = (t: string) => (/[.!?]$/.test(t) ? t : `${t}.`);
  if (deal.a.length) extra.push({ heading: "Also agreed", text: deal.a.map((x) => sentence(legal(x.c))).join(" ") });
  if (deal.ni.length) extra.push({ heading: "Not included", text: `These are not part of the work unless agreed in writing: ${deal.ni.join(", ")}.` });
  if (deal.gst) {
    const { subtotal, gst, total } = dealTotals(deal);
    extra.push({ heading: "GST", text: `The fee of ${formatINR(total)} is ${formatINR(subtotal)} plus GST at ${deal.gst.pct}% (${formatINR(gst)}). Creator's GSTIN: ${deal.gst.id}.` });
  }
  // Always present (a long link may drop the quotes, and the clauses must not change with it).
  extra.push({ heading: "Where the scope comes from", text: "Where an item of the work above comes from the Client's own messages, the deal page shows the Client's exact words next to it." });
  if (advance && pay >= 0) {
    const o = opt(deal);
    base[pay] = {
      ...base[pay],
      plain: advance >= total
        ? `${ctx.client} pays the full ${formatINR(total)} before work starts.`
        : `${ctx.client} pays ${formatINR(advance)} before work starts, and the other ${formatINR(total - advance)} within ${o.pd} ${o.pd === 1 ? "day" : "days"} of ${o.tr === "a" ? "accepting" : "receiving"} the work.`,
    };
  }
  const cr = base.findIndex((c) => c.heading === "Copyright");
  if (cr >= 0 && opt(deal).ip === "licence") {
    base[cr] = { ...base[cr], plain: `${ctx.creator} keeps the copyright. Once paid in full, ${ctx.client} can use the work for this project, and ${ctx.creator} can show it in a portfolio.` };
  }
  const all = [...base, ...extra.map((c) => ({ number: 0, ...c, ...plainFor(c.heading, c.text, ctx) })), closing];
  const findings = checkDeal(contractAnswers(deal)).filter((f) => f.ruleId !== "IP-01");
  return { clauses: all.map((c, i) => ({ ...c, number: i + 1 })), findings };
}

// ---------- export ----------

export type ExportFormat = "md" | "txt";

/**
 * A term as it is shown on screen: each part of a list ("(1) …; (2) …", "in 2 parts: …; …") starts
 * on its own line. Only spaces become line breaks, so the wording stays exactly what was agreed.
 * Show it with `white-space: pre-line`.
 */
export function termLines(text: string): string {
  const numbered = text.replace(/([:;]) (?=\(\d+\) )/g, "$1\n");
  return numbered.replace(/(\d parts:) ([^.]+)/, (_, head: string, parts: string) => `${head}\n${parts.replace(/; /g, ";\n")}`);
}

/** The whole agreement as Markdown or plain text: scope with proof, price, clauses, acceptance. */
export function exportContract(deal: Deal, format: ExportFormat = "md", accepted?: { name: string; at: string }): string {
  const md = format === "md";
  const h = (n: number, s: string) => (md ? `${"#".repeat(n)} ${s}` : n === 1 ? `${s.toUpperCase()}\n${"=".repeat(s.length)}` : `${s}\n${"-".repeat(s.length)}`);
  const b = (s: string) => (md ? `**${s}**` : s);
  const { subtotal, gst, total, advance } = dealTotals(deal);
  const { clauses } = buildContract(deal);
  const out: string[] = [];
  out.push(h(1, `Agreement: ${deal.p}`));
  out.push(`${deal.from}${deal.to ? ` and ${deal.to}` : ""} · made ${formatDate(deal.at)} · valid until ${formatDate(deal.until)}`);
  out.push(h(2, "Scope, in the client's own words"));
  const scope = [{ c: deal.p }, ...deal.d.filter((x) => x.c !== deal.p)];
  out.push(scope.map((x: { c: string; q?: string }) => `- ${x.c}${x.q ? ` (client: "${x.q}")` : ""}`).join("\n"));
  if (deal.open.length) out.push(`${b("Still to confirm:")} ${deal.open.join(", ")}`);
  out.push(h(2, "Price"));
  const rows = [...deal.lines.map((l) => [l.label, formatINR(l.amount)]), ...(deal.gst ? [["Subtotal", formatINR(subtotal)], [`GST ${deal.gst.pct}%`, formatINR(gst)]] : []), ["Total", formatINR(total)], ...(advance ? [[`Advance (${deal.adv}%)`, formatINR(advance)]] : [])];
  out.push(md ? ["| Item | Amount |", "| --- | ---: |", ...rows.map(([a, c]) => `| ${a} | ${c} |`)].join("\n") : rows.map(([a, c]) => `${a.padEnd(32)} ${c}`).join("\n"));
  if (deal.pay) out.push(`${b("Payment:")} ${deal.pay}`);
  out.push(h(2, "Terms"));
  out.push(clauses.map((c) => `${c.number}. ${b(`${c.heading}.`)} ${c.text}`).join("\n\n"));
  out.push(h(2, "Acceptance"));
  out.push(accepted ? `Accepted by ${accepted.name} on ${formatDate(accepted.at)} on the BriefReady deal page.` : "Accepted by: ____________________   Date: ____________");
  out.push(md ? "_A template and a record of acceptance made with BriefReady. Not legal advice._" : "A template and a record of acceptance made with BriefReady. Not legal advice.");
  return out.join("\n\n") + "\n";
}
