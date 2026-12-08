// The logic behind POST /api/review, kept outside the route file so tests can call it directly
// with a fake Claude. The route only parses JSON and returns what this returns.
//
// Three modes:
//   { mode: "request", request, projectType?, origin? }  → a new Review ("call" = transcribed audio, up to 20,000 chars)
//   { mode: "reply", review, reply }            → the same Review with the client's reply applied
//   { mode: "change", locked, ask }             → a ChangeCheck: is the new ask in the agreed scope?
// The AI only proposes; buildReview / applyReply decide. If the AI is off or fails, the answer is
// still a full rules-only review. Nothing is stored and the client's text is never logged.

import { z } from "zod";
import type { ChangeCheck, LockedScope, Review } from "@/lib/types";
import { checkChange, type AiChangeItem } from "@/lib/engine/change";
import { applyReply, buildReview, openDecisions, type AiItem } from "@/lib/engine/review";
import type { Extractor } from "@/lib/ai/claude";
import { findSavedReply, findSavedRequest } from "@/lib/ai/samples";
import { MAX_CALL_CHARS } from "./handleTranscribe";

export const MAX_CHARS = 4000;
export { MAX_CALL_CHARS }; // a transcribed call is longer than a typed message

const PROJECT_TYPES = ["website", "landing", "app", "branding", "design", "content", "video", "other"] as const;

const Body = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("request"),
    request: z.string().min(1).max(MAX_CALL_CHARS), // MAX_CHARS unless origin is "call" (checked below)
    projectType: z.enum(PROJECT_TYPES).optional(),
    origin: z.enum(["message", "call"]).optional(),
  }),
  z.object({
    mode: z.literal("reply"),
    reply: z.string().min(1).max(MAX_CHARS),
    // The browser sends back the Review it holds (no server storage). Shape-checked loosely here;
    // the engine only reads it and builds a new one.
    review: z.object({
      request: z.string().max(MAX_CALL_CHARS),
      replies: z.array(z.string().max(MAX_CHARS)).max(30),
      projectType: z.enum(PROJECT_TYPES),
      items: z.array(z.object({ id: z.string(), label: z.string() }).passthrough()).max(200),
      questions: z.array(z.object({ slot: z.string(), included: z.boolean() }).passthrough()).max(20),
      log: z.array(z.object({ at: z.string(), question: z.string() }).passthrough()).max(200),
    }).passthrough(),
  }),
  z.object({
    mode: z.literal("change"),
    ask: z.string().min(1).max(MAX_CHARS),
    // The locked scope the browser saved (no server storage).
    locked: z.object({
      request: z.string().max(MAX_CALL_CHARS),
      card: z.object({ project: z.string(), projectType: z.enum(PROJECT_TYPES) }).passthrough(),
      items: z.array(z.object({ id: z.string(), claim: z.string(), label: z.string() }).passthrough()),
    }).passthrough(),
  }),
]);

/** Where the AI part of the answer came from, so the screen can label it honestly. */
export type AiSource = "live" | "saved" | "off" | "failed";

export type ReviewResponse =
  | { status: 200; body: { ok: true; review: Review; ai: AiSource } }
  | { status: 200; body: { ok: true; check: ChangeCheck; ai: AiSource } }
  | { status: 400 | 413; body: { ok: false; error: string } };

export type Deps = {
  extractor: Extractor | null; // null = no API key configured: rules-only
};

export async function handleReview(raw: unknown, deps: Deps): Promise<ReviewResponse> {
  const tooLong = (raw as { request?: unknown; reply?: unknown; ask?: unknown; origin?: unknown } | null);
  // The longer cap is only for a call transcript checked as a new request; replies and asks stay at 4,000.
  const cap = tooLong?.origin === "call" ? MAX_CALL_CHARS : MAX_CHARS;
  const tooBig = (t: unknown, max: number) => typeof t === "string" && t.length > max;
  if (tooLong && (tooBig(tooLong.request, cap) || tooBig(tooLong.reply, MAX_CHARS) || tooBig(tooLong.ask, MAX_CHARS))) {
    const max = tooBig(tooLong.request, cap) ? cap : MAX_CHARS;
    return { status: 413, body: { ok: false, error: `That message is too long. Please keep it under ${max.toLocaleString("en")} characters.` } };
  }
  const parsed = Body.safeParse(raw);
  if (!parsed.success) {
    return { status: 400, body: { ok: false, error: "Paste a client message to check." } };
  }
  const body = parsed.data;

  if (body.mode === "request") {
    const saved = findSavedRequest(body.request);
    const { items, ai } = saved
      ? { items: saved, ai: "saved" as const }
      : await askAi(deps, (x) => x.extract(body.request, body.origin === "call" ? { call: true } : undefined));
    return ok(buildReview({ request: body.request, aiItems: items, projectType: body.projectType, origin: body.origin }), ai);
  }

  if (body.mode === "change") {
    const locked = body.locked as unknown as LockedScope;
    try {
      const scope = locked.items.map((i) => ({ id: i.id, claim: i.claim, quote: i.quote?.text }));
      const extractChange = deps.extractor?.extractChange?.bind(deps.extractor);
      const { items, ai } = extractChange
        ? await askAiChange(() => extractChange(body.ask, scope))
        : { items: undefined, ai: "off" as const };
      return { status: 200, body: { ok: true, check: checkChange(locked, body.ask, items), ai } };
    } catch {
      return { status: 400, body: { ok: false, error: "Couldn't read the locked scope. Please lock it again." } };
    }
  }

  // Reply mode
  const review = body.review as unknown as Review;
  try {
    const openSlots = openDecisions(review.items).map((i) => i.slot as string);
    const saved = findSavedReply(review.request, body.reply);
    const { items, ai } = saved
      ? { items: saved, ai: "saved" as const }
      : openSlots.length === 0
        ? { items: undefined, ai: "off" as const }
        : await askAi(deps, (x) => x.extract(body.reply, { openSlots }));
    return ok(applyReply(review, body.reply, items), ai);
  } catch {
    return { status: 400, body: { ok: false, error: "Couldn't read the current brief. Please check the request again." } };
  }
}

async function askAi(deps: Deps, call: (x: Extractor) => Promise<AiItem[] | null>): Promise<{ items: AiItem[] | undefined; ai: AiSource }> {
  if (!deps.extractor) return { items: undefined, ai: "off" };
  const items = await call(deps.extractor);
  return items ? { items, ai: "live" } : { items: undefined, ai: "failed" };
}

async function askAiChange(call: () => Promise<AiChangeItem[] | null>): Promise<{ items: AiChangeItem[] | undefined; ai: AiSource }> {
  const items = await call();
  return items ? { items, ai: "live" } : { items: undefined, ai: "failed" };
}

function ok(review: Review, ai: AiSource): ReviewResponse {
  return { status: 200, body: { ok: true, review, ai } };
}
