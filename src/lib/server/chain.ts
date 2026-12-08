// The hash chain behind each deal's event record (adapted from a team member's earlier work). Server only.
//
// Every event stores a fingerprint (SHA-256) of itself AND of the event before it. Change one old
// event, even a single letter, and its fingerprint no longer matches, nor does any after it.
// Tamper-evident (edits show), not tamper-proof: events cut off the end still check as valid.
import { createHash } from "node:crypto";

export const GENESIS = "0".repeat(64);

export type ChainEvent = { seq: number; type: string; payload: unknown; at: string; prevHash: string; hash: string };

/** JSON with keys sorted, so the same data always gives the same text (and hash). */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") {
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("cannot hash a non-finite number");
    if (value === undefined) return "null";
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

export function hashEvent(dealId: string, e: Omit<ChainEvent, "hash">): string {
  return createHash("sha256").update(canonicalJson({ dealId, ...e })).digest("hex");
}

export function appendEvent(dealId: string, events: ChainEvent[], type: string, payload: unknown, at: Date): ChainEvent[] {
  const prev = events.at(-1);
  const e = { seq: events.length + 1, type, payload, at: at.toISOString(), prevHash: prev?.hash ?? GENESIS };
  return [...events, { ...e, hash: hashEvent(dealId, e) }];
}

export type ChainCheck = { valid: true } | { valid: false; brokenAtSeq: number; reason: string };

export function verifyChain(dealId: string, events: readonly ChainEvent[]): ChainCheck {
  let prev = GENESIS;
  for (const [i, e] of events.entries()) {
    if (e.seq !== i + 1) return { valid: false, brokenAtSeq: e.seq, reason: "an event is missing or out of order" };
    if (e.prevHash !== prev) return { valid: false, brokenAtSeq: e.seq, reason: "does not link to the event before it" };
    const { hash, ...rest } = e;
    if (hashEvent(dealId, rest) !== hash) return { valid: false, brokenAtSeq: e.seq, reason: "was changed after it was written" };
    prev = hash;
  }
  return { valid: true };
}
