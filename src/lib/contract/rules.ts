// The rules engine: reads a deal's terms and returns plain-language flags.
//
// Each rule is a small function that looks at the answers and either returns
// a finding or null ("nothing to say"). Findings are written to the creator
// (the app's user), so "you" = the freelancer or creator.
//
// Severity:  red   = void, ineffective, illegal, or a missing essential
//            amber = risky or unfair, worth negotiating
//            info  = good to know
//
// Basis:     statute       = straight from an Act (cited in ./sources.ts)
//            case_law      = an Act as read by the courts; we say so in the UI
//            good_practice = not a legal requirement, just protects you
//
// The code decides every flag. The AI layer (later) may explain a flag in
// simpler words or in Hindi, but never adds, removes or changes one.
//
// Not legal advice.

import type { DealAnswers } from "./answers";
import { LAW_SOURCES, type LawSourceId } from "./sources";

export type Severity = "red" | "amber" | "info";
export type Basis = "statute" | "case_law" | "good_practice";

export type Finding = {
  ruleId: string;
  severity: Severity;
  title: string;
  message: string; // what's wrong and why, in plain words
  fix?: string; // what to do about it
  basis: Basis;
  citations: readonly LawSourceId[];
  legalReviewPending: boolean; // true while any cited source is unverified
};

// A hit may name its own basis and citations when only part of the rule's
// message rests on a statute (PAY-04's 45-day sentence, MSMED s.15).
type Hit = { severity: Severity; message: string; fix?: string; basis?: Basis; citations?: readonly LawSourceId[] };

type Rule = {
  id: string;
  title: string;
  basis: Basis;
  citations: readonly LawSourceId[];
  check: (a: DealAnswers) => Hit | null;
};

// Copyright Act s.17(b): for these, made for pay at the client's request, the
// client is first owner unless the contract says otherwise.
const CLIENT_OWNS_BY_DEFAULT = new Set(["photograph", "painting", "portrait", "engraving", "film"]);

// PAY-02's statement of the 45-day limit (MSMED s.15), law-checked with the rule.
// Exported so the invoice check (src/ai/invoiceCheck.ts) reuses it word for word.
export const PAY_45_DAY_LIMIT = "For a registered micro or small enterprise, the law says a written payment period can't be longer than 45 days from acceptance.";

const MSE = (a: DealAnswers) =>
  a.supplier?.udyamRegistered === true &&
  (a.supplier.udyamCategory === "micro" || a.supplier.udyamCategory === "small");

/**
 * The longest the client could take to pay, counted from delivery.
 * null = no limit at all (paid "on release", or "on approval" with no
 * deadline to approve), or not knowable (fixed date, no term given).
 */
function worstCaseDaysFromDelivery(a: DealAnswers): number | null {
  const p = a.payment;
  if (p?.termDays === undefined) return null;
  switch (p.trigger) {
    case undefined:
    case "on_delivery":
      return p.termDays;
    case "on_approval":
      return p.deemedAcceptanceDays === undefined ? null : p.deemedAcceptanceDays + p.termDays;
    default:
      return null;
  }
}

export const RULES: readonly Rule[] = [
  {
    id: "PAY-01",
    title: "No amount or payment schedule",
    basis: "good_practice",
    citations: [],
    check: (a) =>
      a.payment?.totalPaise === undefined && !a.payment?.milestones?.length
        ? {
            severity: "red",
            message: "The deal doesn't say how much you'll be paid. Without an amount, there's nothing to invoice or claim.",
            fix: "Add a total fee, or a list of milestones with an amount for each.",
          }
        : null,
  },
  {
    id: "PAY-02",
    title: "Payment term longer than 45 days",
    basis: "statute",
    citations: ["MSMED-15", "MSMED-16"],
    check: (a) => {
      const worst = worstCaseDaysFromDelivery(a);
      if (worst === null || worst <= 45) return null;
      const registered = a.supplier?.udyamRegistered === true;
      const categoryUnknown = registered && a.supplier?.udyamCategory === undefined;
      if (!MSE(a) && !categoryUnknown) return null;
      const span =
        a.payment?.trigger === "on_approval"
          ? `up to ${worst} days after delivery (${a.payment.deemedAcceptanceDays} days to approve + ${a.payment.termDays} days to pay)`
          : `${worst} days after delivery`;
      return {
        severity: categoryUnknown ? "amber" : "red",
        message:
          (categoryUnknown ? "If you're a micro or small enterprise: the" : "The") +
          ` client could pay as late as ${span}. ${PAY_45_DAY_LIMIT} Our reading is that the client must still pay by day 45, and owes interest at 3 × the RBI bank rate after that.`,
        fix: "Make sure the client pays within 45 days of delivery in total.",
      };
    },
  },
  {
    id: "PAY-03",
    title: "Udyam registration and late-payment protection",
    basis: "statute",
    citations: ["MSMED-2n"],
    check: (a) => {
      if (a.supplier?.udyamRegistered === true && a.supplier.udyamCategory !== "medium") return null;
      if (a.supplier?.udyamCategory === "medium") {
        return {
          severity: "info",
          message:
            "The late-payment protections (45-day limit, 3 × bank-rate interest, MSME council complaints) only cover micro and small enterprises, not medium ones.",
        };
      }
      const longTerm = (worstCaseDaysFromDelivery(a) ?? 0) > 45;
      return {
        severity: "info",
        message:
          "The late-payment protections (45-day limit, 3 × bank-rate interest, MSME council complaints) only cover micro and small enterprises that are registered." +
          (longTerm ? " If you were registered, this payment term of over 45 days would be flagged as too long." : ""),
        fix: "Udyam registration is free and online at udyamregistration.gov.in, using your Aadhaar. Whether it applies to you depends on your situation: this is general information, not legal advice.",
      };
    },
  },
  {
    id: "PAY-04",
    title: "The client controls when your payment clock starts",
    basis: "good_practice",
    citations: [],
    check: (a) => {
      const p = a.payment;
      const sevenDays = "Add: \"If the client doesn't raise a written objection within 15 days of delivery, the work counts as accepted.\"";
      if (p?.trigger === "on_release") {
        // A deemed-acceptance window doesn't help here: the client can still never release.
        return {
          severity: "amber",
          message: "You only get paid when the client releases or publishes the work, so if it's shelved, you may never be paid.",
          fix: "Tie payment to delivery or approval instead, with a fixed deadline that doesn't depend on release.",
        };
      }
      if (p?.trigger !== "on_approval") return null;
      if (p.deemedAcceptanceDays === undefined) {
        // PAY-02 can't count a worst case here (no deadline to approve), so the
        // 45-day point is made on this flag instead (critic K2, 19 Nov). The
        // MSMED Act's 45 days protect registered micro and small enterprises
        // only (s.2(n), s.15), so others get it as an "if".
        const term = p.termDays;
        const tooLong =
          term === undefined || term <= 45
            ? ""
            : MSE(a)
              ? ` And ${term} days to pay is longer than the 45 days from acceptance (or deemed acceptance) that the MSMED Act allows as a payment term for a registered micro or small enterprise (s.15).`
              : ` And if you're a registered micro or small enterprise, ${term} days to pay is longer than the 45 days from acceptance (or deemed acceptance) that the MSMED Act allows as a payment term (s.15).`;
        return {
          severity: "amber",
          message: `You only get paid once the client approves the work, but nothing says how long they have to approve. They can delay payment just by not replying.${tooLong}`,
          fix: sevenDays,
          ...(tooLong ? { basis: "statute" as const, citations: ["MSMED-15"] as const } : {}),
        };
      }
      if (p.deemedAcceptanceDays > 15) {
        return {
          severity: "amber",
          message: `The client has ${p.deemedAcceptanceDays} days to approve before the work counts as accepted. That's a long wait before your payment clock even starts (the MSMED Act uses 15 days).`,
          fix: sevenDays,
        };
      }
      return null;
    },
  },
  {
    // The objection window written into the contract (FLOW §18, 3.1).
    id: "ACC-01",
    title: "Shorter than the MSMED Act's window to object",
    basis: "statute",
    citations: ["MSMED-2b", "MSMED-2b-expl"],
    check: (a) => {
      const d = a.payment?.deemedAcceptanceDays;
      // Only where acceptance moves the payment clock (law-checker, 18 Nov).
      if (d === undefined || d >= 15 || a.payment?.trigger === "on_release" || a.payment?.trigger === "fixed_date") return null;
      return {
        severity: "info",
        message: `The client has ${d} days to object to a delivery. That's shorter than the 15 days the MSMED Act uses to decide whether a delivery counts as accepted for late-payment interest. Whether a contract can shorten it is an open legal question, so for late-payment interest the Act's 15 days may still apply.`,
        fix: "Use 15 days to match the Act, or keep the shorter window knowing it may not hold for interest.",
      };
    },
  },
  {
    id: "PAY-05",
    title: "Milestones don't add up to the total",
    basis: "good_practice",
    citations: [],
    check: (a) => {
      const total = a.payment?.totalPaise;
      const ms = a.payment?.milestones;
      if (total === undefined || !ms?.length) return null;
      const sum = ms.reduce((s, m) => s + m.amountPaise, 0);
      if (sum === total) return null;
      const rupees = (p: number) => "₹" + (p / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      return {
        severity: "red",
        message: `The milestones add up to ${rupees(sum)}, but the total fee says ${rupees(total)}. Invoices will be raised per milestone, so one of them is wrong.`,
        fix: "Fix the milestone amounts or the total so they match.",
      };
    },
  },
  {
    // Contract import (K2): "may withhold payment at its sole discretion".
    // No statute bans the words; for a registered micro or small enterprise,
    // s.15 and s.16 (which applies "notwithstanding anything contained in any
    // agreement") mean, in our reading, the clause can't remove the right to be
    // paid on time with interest. Pending legal review, so Risky, not Void.
    id: "PAY-06",
    title: "The client can withhold payment at its discretion",
    basis: "statute",
    citations: ["MSMED-15", "MSMED-16"],
    check: (a) => {
      if (a.contractClauses?.withholdAtDiscretion !== true) return null;
      return {
        severity: "amber",
        message: MSE(a)
          ? "The contract lets the client hold back your payment whenever it decides to. For a registered micro or small enterprise, the MSMED Act says the client must pay by the agreed date, which can't be more than 45 days from acceptance (s.15), and owes interest if it pays late, \"notwithstanding anything contained in any agreement\" (s.16). Our reading is that this clause can't take that away (general information, not legal advice), but it invites delay."
          : "The contract lets the client hold back your payment whenever it decides to, so the payment date may mean little. If you're a registered micro or small enterprise, the MSMED Act caps the payment term at 45 days (s.15), and late-payment interest applies \"notwithstanding anything contained in any agreement\" (s.16), in our reading (general information, not legal advice).",
        fix: "The client may withhold only the part of a payment for work it objected to in writing within 15 days of delivery, and only until that objection is resolved.",
      };
    },
  },
  {
    // Contract import (K2): "No interest shall be payable on delayed payment".
    // Only for registered micro and small enterprises: s.16 is their right.
    id: "PAY-07",
    title: "The contract says no interest on late payment",
    basis: "statute",
    citations: ["MSMED-16"],
    check: (a) => {
      if (a.contractClauses?.noInterest !== true) return null;
      const categoryUnknown = a.supplier?.udyamRegistered === true && a.supplier.udyamCategory === undefined;
      if (!MSE(a) && !categoryUnknown) return null;
      return {
        severity: "amber",
        message:
          (categoryUnknown ? "If you're a micro or small enterprise: the" : "The") +
          " contract says no interest is payable on late payment. The MSMED Act says a client that pays late owes interest \"notwithstanding anything contained in any agreement\" (s.16). Our reading is that this clause doesn't take your interest away (general information, not legal advice), but it's better removed so there's nothing to argue about.",
        fix: "Remove the no-interest clause.",
      };
    },
  },
  {
    id: "SCOPE-01",
    title: "No deliverables defined",
    basis: "good_practice",
    citations: [],
    check: (a) =>
      !a.deliverables?.length
        ? {
            severity: "red",
            message: "The deal doesn't list what you're delivering. That makes it hard to prove the work is done, and easy for the client to keep asking for more.",
            fix: "List each deliverable: what it is, the format, and how many.",
          }
        : null,
  },
  {
    id: "REV-01",
    title: "Unlimited revisions or no change-order clause",
    basis: "good_practice",
    citations: [],
    check: (a) => {
      const r = a.revisions;
      if (!r) return null;
      if (r.unlimited === true) {
        return {
          severity: "amber",
          message: "The deal allows unlimited revisions, so the project may never officially end, and neither does your wait for payment.",
          fix: "Limit revisions (e.g. 2 rounds), with extra rounds charged separately.",
        };
      }
      if (r.changeOrderClause === false) {
        return {
          severity: "amber",
          message: "Nothing says work beyond the agreed scope is paid extra.",
          fix: "Add: \"Work outside this scope will be quoted and agreed in writing before it starts.\"",
        };
      }
      return null;
    },
  },
  {
    // Contract import (K2): "may terminate ... without payment for work in progress".
    id: "TERM-01",
    title: "The client can end the deal without paying for work done",
    basis: "good_practice",
    citations: [],
    check: (a) =>
      a.contractClauses?.terminationWithoutPayment === true
        ? {
            severity: "amber",
            message: "The contract lets the client end the deal without paying for work you've already done or started. A project cancelled halfway could leave you with nothing for it.",
            fix: "If the client cancels after work starts, they pay what's already due, plus a share of the next payment for the work done so far.",
          }
        : null,
  },
  {
    id: "NC-01",
    title: "Non-compete after the contract ends",
    basis: "case_law",
    citations: ["ICA-27"],
    check: (a) =>
      a.nonCompete?.afterContractEnds === true && a.nonCompete.saleOfGoodwill !== true
        ? {
            severity: "red",
            message:
              "The deal stops you working for others after it ends. s.27 of the Contract Act makes agreements restraining a lawful profession, trade or business void to that extent, and the Supreme Court has held that a restraint running beyond the contract's term is void and unenforceable (Percept D'Mark v Zaheer Khan, 2006). So this clause is likely void, but it's still better removed. (Limits that apply only while the contract runs can be valid.)",
            fix: "Delete the post-contract non-compete. A confidentiality clause is a fair alternative for the client.",
          }
        : null,
  },
  {
    id: "PEN-01",
    title: "Fixed penalty or large liquidated damages",
    basis: "case_law",
    citations: ["ICA-74"],
    check: (a) =>
      a.penalty?.fixedPenaltyOrLiquidatedDamages === true
        ? {
            severity: "amber",
            message:
              "The deal names a fixed amount you'd pay if you breach it. Under s.74 of the Contract Act, as the Supreme Court read it in Kailash Nath Associates v DDA (2015), that amount is a ceiling, not an automatic entitlement: the client can recover only reasonable compensation for loss actually caused, up to that amount. Even so, a large number is a pressure tactic.",
            fix: "Ask for the amount to be removed, or capped at a small share of your fee.",
          }
        : null,
  },
  {
    id: "LIAB-01",
    title: "Uncapped indemnity",
    basis: "good_practice",
    citations: [],
    check: (a) =>
      a.indemnity?.creatorIndemnifiesClient === true && a.indemnity.capped !== true
        ? {
            severity: "amber",
            message: "You promise to cover the client's losses (indemnity) with no upper limit. One claim could cost far more than the whole fee.",
            fix: "Cap your total liability at the fee paid under this deal.",
          }
        : null,
  },
  {
    id: "IP-01",
    title: "Service deal with no IP clause",
    basis: "statute",
    citations: ["CRA-17"],
    check: (a) => {
      if (a.dealType !== "service" || a.ip?.clausePresent === true) return null;
      // An imported "vests in the client before payment" clause IS an IP clause:
      // IP-02 speaks for it, and the two fixes must never both apply.
      if (a.contractClauses?.ipBeforePayment === true) return null;
      if (a.workType && CLIENT_OWNS_BY_DEFAULT.has(a.workType)) {
        return {
          severity: "amber",
          message: `The deal doesn't say who owns the work. For a paid, commissioned ${a.workType}, the Copyright Act makes the client the first owner by default (s.17(b)), not you. Without a clause, you may not even be able to show it in your portfolio.`,
          fix: "If you want to keep the copyright, or at least portfolio rights, say so in writing.",
        };
      }
      return {
        severity: "info",
        message:
          "The deal doesn't say who owns the work. By default, the author is the first owner of the copyright (s.17); as a freelancer (not an employee) that's normally you, and the client may only get an implied right to use it. Unclear ownership often leads to disputes." +
          (a.workType ? "" : " (Exception: for paid, commissioned photographs, paintings, portraits, engravings and films, the client owns by default.)"),
        fix: "Say clearly what the client gets (a licence, or an assignment once paid in full) and what you keep.",
      };
    },
  },
  {
    // Contract import (K2): "shall vest in the Company ... whether or not
    // payment has been made". Not illegal; a bad bargain. The fix's clause is
    // pending legal review (FLOW §17.5).
    id: "IP-02",
    title: "The contract gives the client ownership from the start, even if they never pay",
    basis: "good_practice",
    citations: [],
    check: (a) =>
      a.contractClauses?.ipBeforePayment === true
        ? {
            severity: "amber",
            message: "The contract makes the client the owner of the work as soon as it's made, whether or not you've been paid. If they never pay, the contract still says they own what you made, and you're left chasing the fee.",
            fix: "Ownership passes to the client only when you've been paid in full.",
          }
        : null,
  },
  {
    id: "ASG-01",
    title: "Assignment without a duration",
    basis: "statute",
    citations: ["CRA-19-5"],
    check: (a) =>
      a.dealType === "assignment" && a.assignment?.durationYears === undefined
        ? {
            severity: "red",
            message: "The assignment doesn't say how long it lasts. The Copyright Act then treats it as 5 years from the date of assignment (s.19(5)).",
            fix: "State the duration. If you want the rights back sooner, say so.",
          }
        : null,
  },
  {
    id: "ASG-02",
    title: "Assignment without a territory",
    basis: "statute",
    citations: ["CRA-19-6"],
    check: (a) =>
      a.dealType === "assignment" && a.assignment?.territory === undefined
        ? {
            severity: "red",
            message: "The assignment doesn't say where it applies. The Copyright Act then presumes it covers India only (s.19(6)).",
            fix: "State the territory (e.g. India, or worldwide), and price it accordingly.",
          }
        : null,
  },
  {
    id: "ASG-03",
    title: "Rights the buyer doesn't use",
    basis: "statute",
    citations: ["CRA-19-4"],
    check: (a) => {
      if (a.dealType !== "assignment") return null;
      const u = a.assignment?.unusedRights;
      if (u === "returned_to_you") return null;
      if (u === "never_lapse") {
        return {
          severity: "amber",
          message:
            "The assignment says the buyer keeps the rights even if they never use them. Without that clause, rights not exercised within one year from the date of assignment would lapse back to you (s.19(4)).",
          fix: "Remove that clause, or add a clause that returns unused rights to you.",
        };
      }
      return {
        severity: "info",
        message:
          "The assignment doesn't say what happens to rights the buyer never uses. That's fine for you: by default, rights not exercised within one year from the date of assignment lapse (s.19(4)). Watch for a clause that removes this.",
      };
    },
  },
  {
    id: "ROY-01",
    title: "Lyricist or composer waives royalties",
    basis: "statute",
    citations: ["CRA-18-1-provisos", "CRA-19-9-10"],
    check: (a) => {
      const r = a.royalties;
      if (!r?.waivesRoyalties) return null;
      if (r.creatorRole === "other" || r.workUsedIn === "other") return null;
      return {
        severity: "red",
        message:
          r.workUsedIn === "film"
            ? "The deal has you, as a lyricist or composer, give up royalties for a film. Since 2012 the Copyright Act says you can't assign or waive your right to an equal share of royalties for any use of your work other than screening it with the film in a cinema hall (TV, streaming and so on), except to your legal heirs or a copyright society. Any agreement to the contrary is void (s.18(1), s.19(9))."
            : "The deal has you, as a lyricist or composer, give up royalties for a sound recording (not part of a film). Since 2012 the Copyright Act says you can't assign or waive your right to an equal share of royalties for any use of your work, except to your legal heirs or a collecting society. Any assignment to the contrary is void (s.18(1), s.19(10)).",
        fix: "Remove the royalty waiver. Royalties are usually collected through a copyright society such as IPRS.",
      };
    },
  },
  {
    id: "CRD-01",
    title: "Credit at the producer's discretion",
    basis: "good_practice",
    citations: [],
    check: (a) =>
      a.credit?.atProducerDiscretion === true
        ? {
            severity: "amber",
            message: "Your credit is left to the producer's discretion, so they can drop it.",
            fix: "Spell out the credit: the exact wording and where it appears.",
          }
        : null,
  },
];

const ORDER: Record<Severity, number> = { red: 0, amber: 1, info: 2 };

/** Run every rule. Red flags first, then amber, then info. */
export function checkDeal(answers: DealAnswers): Finding[] {
  const findings: Finding[] = [];
  for (const rule of RULES) {
    const hit = rule.check(answers);
    if (!hit) continue;
    const citations = hit.citations ?? rule.citations;
    findings.push({
      ruleId: rule.id,
      severity: hit.severity,
      title: rule.title,
      message: hit.message,
      ...(hit.fix ? { fix: hit.fix } : {}),
      basis: hit.basis ?? rule.basis,
      citations,
      legalReviewPending: citations.some((id) => !LAW_SOURCES[id].verified),
    });
  }
  return findings.sort((x, y) => ORDER[x.severity] - ORDER[y.severity]);
}
