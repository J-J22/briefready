// The shape of a deal's terms, as the rules engine sees them.
//
// The deal wizard fills this in from the creator's answers, and (later) the
// AI contract import fills in the same shape from a client's contract. One
// shape means the rules don't care where the terms came from.
//
// A field left out = "not answered yet / the contract doesn't say". Rules
// about *missing* terms (no amount, no deliverables...) treat that as missing;
// rules about *bad* terms (a non-compete...) only fire on an explicit answer.
//
// Zod checks every request against this, so typos and wrong types are
// rejected with a 400 before any rule runs. strictObject = unknown keys are
// an error too, which catches misspelt field names.

import { z } from "zod";

// Whole paise. Capped at ₹1,000 crore per amount, so even 100 of them add up
// exactly (JavaScript counts whole numbers exactly only up to about 9×10^15).
const paise = z.int().positive().max(100_000_000_000);
const days = z.int().min(0).max(3650);

export const DealAnswersSchema = z.strictObject({
  // service = you do work for a client (design, writing, code).
  // assignment = you transfer copyright in a work (a script, lyrics, a song).
  dealType: z.enum(["service", "assignment"]),

  // What you're making. Matters for copyright: for paid, commissioned
  // photographs, paintings, portraits, engravings and films, the client owns
  // the copyright by default (Copyright Act s.17(b)).
  workType: z
    .enum(["writing", "music", "code", "design", "photograph", "painting", "portrait", "engraving", "film", "other"])
    .optional(),

  supplier: z
    .strictObject({
      udyamRegistered: z.boolean().optional(),
      udyamCategory: z.enum(["micro", "small", "medium"]).optional(),
    })
    .optional(),

  deliverables: z.array(z.string().trim().min(1).max(500)).max(100).optional(),

  // When and in what form the work is handed over (Q3, critic round three).
  // The one-line start fills these by code from the owner's own text ("by 15
  // Dec", "SVG and PNG"); the owner can change them in Edit details' work part.
  //   date: YYYY-MM-DD. formats: "SVG and PNG" (plain words, no braces).
  delivery: z
    .strictObject({
      date: z.iso.date().optional(),
      formats: z.string().trim().min(1).max(100).regex(/^[^{}]*$/).optional(),
    })
    .optional(),

  payment: z
    .strictObject({
      totalPaise: paise.optional(),
      milestones: z.array(z.strictObject({ title: z.string().trim().min(1).max(200), amountPaise: paise })).max(100).optional(),
      // Days the client has to pay, counted from the trigger event: from
      // delivery (on_delivery) or from approval (on_approval). Not used for
      // fixed_date or on_release.
      termDays: days.optional(),
      // What starts the payment clock.
      trigger: z.enum(["on_delivery", "on_approval", "on_release", "fixed_date"]).optional(),
      // "If the client doesn't object within N days of delivery, the work counts as accepted."
      deemedAcceptanceDays: z.int().min(1).max(365).optional(),
    })
    .optional(),

  revisions: z
    .strictObject({
      unlimited: z.boolean().optional(),
      // Rounds of revisions included in the fee (FLOW §18, 3.7). Ignored when unlimited.
      included: z.int().min(1).max(20).optional(),
      changeOrderClause: z.boolean().optional(), // extra work beyond scope is paid extra
    })
    .optional(),

  nonCompete: z
    .strictObject({
      afterContractEnds: z.boolean(),
      saleOfGoodwill: z.boolean().optional(), // you're selling a business's goodwill (s.27 Exception 1)
    })
    .optional(),

  penalty: z.strictObject({ fixedPenaltyOrLiquidatedDamages: z.boolean() }).optional(),

  indemnity: z
    .strictObject({
      creatorIndemnifiesClient: z.boolean(),
      capped: z.boolean().optional(),
    })
    .optional(),

  ip: z.strictObject({ clausePresent: z.boolean() }).optional(),

  assignment: z
    .strictObject({
      durationYears: z.number().positive().max(200).optional(),
      territory: z.string().trim().min(1).max(200).optional(),
      // What the assignment says about rights the buyer never uses.
      // not_addressed = silent (the law's 1-year lapse then protects you);
      // returned_to_you = they come back to you; never_lapse = the buyer keeps them anyway.
      unusedRights: z.enum(["not_addressed", "returned_to_you", "never_lapse"]).optional(),
    })
    .optional(),

  royalties: z
    .strictObject({
      creatorRole: z.enum(["lyricist", "composer", "other"]),
      workUsedIn: z.enum(["film", "sound_recording", "other"]),
      waivesRoyalties: z.boolean(),
    })
    .optional(),

  credit: z.strictObject({ atProducerDiscretion: z.boolean() }).optional(),

  // What a client's contract says, read by the contract import (K2). The
  // wizard never asks these, so its steps never overwrite them; a one-tap fix
  // sets one to false and adds the agreed clause.
  //   ipBeforePayment: the client owns the work before it has paid in full
  //     ("vest in the Company ... whether or not payment has been made").
  //   withholdAtDiscretion: the client may withhold payment at its discretion.
  //   terminationWithoutPayment: the client may end the deal without paying
  //     for work done or in progress.
  //   noInterest: the contract says no interest is payable on late payment.
  contractClauses: z
    .strictObject({
      ipBeforePayment: z.boolean().optional(),
      withholdAtDiscretion: z.boolean().optional(),
      terminationWithoutPayment: z.boolean().optional(),
      noInterest: z.boolean().optional(),
    })
    .optional(),
});

export type DealAnswers = z.infer<typeof DealAnswersSchema>;
