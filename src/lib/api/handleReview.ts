// The logic behind POST /api/review, kept outside the route file so tests can call it directly
// with a fake Claude. The route only parses JSON and returns what this returns.
//
// Two modes:
//   { mode: "request", request, projectType? }  → a new Review
//   { mode: "reply", review, reply }            → the same Review with the client's reply applied
// The AI only proposes; buildReview / applyReply decide. If the AI is off or fails, the answer is
// still a full rules-only review. Nothing is stored and the client's text is never logged.

import { z } from "zod";
import type { Review } from "@/lib/types";
import { applyReply, buildReview, openDecisions, type AiItem } from "@/lib/engine/review";
import type { Extractor } from "@/lib/ai/claude";
import { findSavedReply, findSavedRequest } from "@/lib/ai/samples";

export const MAX_CHARS = 4000;

const PROJECT_TYPES = ["website", "landing", "app", "branding", "design", "content", "video", "other"] as const;

const Body = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("request"),
    request: z.string().min(1).max(MAX_CHARS),
    projectType: z.enum(PROJECT_TYPES).optional(),
  }),
  z.object({
    mode: z.literal("reply"),
    reply: z.string().min(1).max(MAX_CHARS),
    // The browser sends back the Review it holds (no server storage). Shape-checked loosely here;
    // the engine only reads it and builds a new one.
    review: z.object({
      request: z.string().max(MAX_CHARS),
      replies: z.array(z.string()),
      projectType: z.enum(PROJECT_TYPES),
      items: z.array(z.object({ id: z.string(), label: z.string() }).passthrough()),
      questions: z.array(z.object({ slot: z.string(), included: z.boolean() }).passthrough()),
      log: z.array(z.object({ at: z.string(), question: z.string() }).passthrough()),
    }).passthrough(),
  }),
]);

/** Where the AI part of the answer came from, so the screen can label it honestly. */
export type AiSource = "live" | "saved" | "off" | "failed";

export type ReviewResponse =
  | { status: 200; body: { ok: true; review: Review; ai: AiSource } }
  | { status: 400 | 413; body: { ok: false; error: string } };

export type Deps = {
  extractor: Extractor | null; // null = no API key configured: rules-only
};

export async function handleReview(raw: unknown, deps: Deps): Promise<ReviewResponse> {
  const tooLong = (raw as { request?: unknown; reply?: unknown } | null);
  if (tooLong && [tooLong.request, tooLong.reply].some((t) => typeof t === "string" && t.length > MAX_CHARS)) {
    return { status: 413, body: { ok: false, error: `That message is too long. Please keep it under ${MAX_CHARS.toLocaleString("en")} characters.` } };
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
      : await askAi(deps, (x) => x.extract(body.request));
    return ok(buildReview({ request: body.request, aiItems: items, projectType: body.projectType }), ai);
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

function ok(review: Review, ai: AiSource): ReviewResponse {
  return { status: 200, body: { ok: true, review, ai } };
}
