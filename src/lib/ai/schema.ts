// What Claude must return: a list of proposed facts, each with the client's exact words.
// Claude never labels anything. The engine (lib/engine/review.ts) checks every quote and decides.

import { z } from "zod";
import type { SlotId } from "@/lib/types";
import type { AiItem } from "@/lib/engine/review";
import type { AiChangeItem } from "@/lib/engine/change";

const SLOT_IDS = [
  "scope", "content", "pages", "done", "revisions",
  "deadline", "approver", "budget", "brand", "hosting", "maintenance",
] as const satisfies readonly SlotId[];

export const ExtractionSchema = z.object({
  items: z.array(z.object({
    slot: z.enum([...SLOT_IDS, "none"]),
    claim: z.string(), // short brief line in plain English, e.g. "Budget up to ₹20,000"
    quote: z.string(), // the client's exact words, copied character for character
  })),
});

export type Extraction = z.infer<typeof ExtractionSchema>;

/** Converts Claude's answer into engine input ("none" → null), dropping empty rows. */
export function toAiItems(x: Extraction): AiItem[] {
  return x.items
    .filter((i) => i.claim.trim() && i.quote.trim())
    .map((i) => ({ slot: i.slot === "none" ? null : i.slot, claim: i.claim.trim(), quote: i.quote }));
}

// ---------- B. Change check ----------

export const ChangeSchema = z.object({
  items: z.array(z.object({
    quote: z.string(), // exact words from the NEW message
    claim: z.string(), // what is being asked, plain English
    slot: z.enum([...SLOT_IDS, "none"]),
    coveredBy: z.string(), // id of the agreed item that already covers it, or "none"
    kind: z.enum(["addition", "change", "clarification"]),
  })),
});

export type ChangeExtraction = z.infer<typeof ChangeSchema>;

export function toAiChangeItems(x: ChangeExtraction): AiChangeItem[] {
  return x.items
    .filter((i) => i.claim.trim() && i.quote.trim())
    .map((i) => ({
      quote: i.quote, claim: i.claim.trim(), slot: i.slot === "none" ? null : i.slot,
      coveredBy: i.coveredBy === "none" || !i.coveredBy.trim() ? null : i.coveredBy.trim(), kind: i.kind,
    }));
}
