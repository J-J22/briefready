// The one place the app talks to Claude. Everything else asks an `Extractor` and never sees the
// provider, so tests use a fake and the model can be swapped behind this interface.
//
// Claude only proposes items. Any failure (timeout, refusal, bad shape, no key) returns null,
// and the engine falls back to rules-only: the user always gets a review.
// Never log the client's text here: only status and token counts.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { AiItem } from "@/lib/engine/review";
import { ExtractionSchema, toAiItems } from "./schema";
import { SYSTEM_PROMPT, userMessage } from "./prompt";

export type ExtractOptions = { openSlots?: string[] }; // present = reply mode

export interface Extractor {
  extract(text: string, opts?: ExtractOptions): Promise<AiItem[] | null>;
}

export const MODEL = "claude-sonnet-5-5"; // as named in the Round 1 plan
const TIMEOUT_MS = 10_000;

export function createClaudeExtractor(client?: Anthropic): Extractor {
  const anthropic = client ?? new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 1 });
  return {
    async extract(text, opts) {
      try {
        const res = await anthropic.beta.messages.parse({
          model: MODEL,
          max_tokens: 4000,
          // A refusal on Sonnet 5.5 is re-run on a fallback model inside the same call.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
          output_config: { effort: "low", format: betaZodOutputFormat(ExtractionSchema) },
          system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: userMessage(text, opts?.openSlots) }],
        });
        if (res.stop_reason === "refusal" || !res.parsed_output) {
          console.warn(`[ai] no usable output (stop_reason=${res.stop_reason})`);
          return null;
        }
        console.info(`[ai] ok in=${res.usage.input_tokens} cached=${res.usage.cache_read_input_tokens ?? 0} out=${res.usage.output_tokens}`);
        return toAiItems(res.parsed_output);
      } catch (err) {
        if (err instanceof Anthropic.RateLimitError) console.warn("[ai] rate limited");
        else if (err instanceof Anthropic.APIConnectionTimeoutError) console.warn("[ai] timed out");
        else if (err instanceof Anthropic.APIError) console.warn(`[ai] API error ${err.status}`);
        else console.warn("[ai] failed:", err instanceof Error ? err.name : "unknown");
        return null;
      }
    },
  };
}

/** For tests and offline demos: returns fixed items, or simulates a failure. */
export function createFakeExtractor(answer: AiItem[] | null | ((text: string, opts?: ExtractOptions) => AiItem[] | null)): Extractor {
  return {
    async extract(text, opts) {
      return typeof answer === "function" ? answer(text, opts) : answer;
    },
  };
}
