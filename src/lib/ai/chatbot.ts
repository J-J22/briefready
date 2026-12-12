// The other side of the blind test: the same Claude model used the way a freelancer would use any
// chatbot, with no rules engine and no quote check. Only scripts/study.ts uses it, never the app.
// It gets a fair chance: a clear request, normal thinking effort, and the same list of decisions.

import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { slotFor } from "@/lib/engine/projectTypes";
import { slotsOf } from "@/lib/eval/study";
import type { ProjectType, SlotId } from "@/lib/types";
import { MODEL } from "./claude";

export const REPLY_ASK = (message: string) =>
  `I'm a freelancer. A client sent me the message below. Write the reply I should send them before I give a quote: confirm what they've told me, and ask about what's still unclear or missing. Keep it short and friendly, in English. Give me only the message to send.\n\nClient's message:\n${message}`;

export const SETTLED_ASK = (message: string, type: ProjectType) =>
  `I'm a freelancer. A client sent me the message below. Which of these decisions has the client already settled in it, clearly enough for me to rely on?\n\n${slotsOf(type).map((id) => `- ${id}: ${slotFor(type, id).name} (${slotFor(type, id).desc})`).join("\n")}\n\nClient's message:\n${message}`;

export function createChatbot(client?: Anthropic) {
  const anthropic = client ?? new Anthropic({ timeout: 90_000, maxRetries: 3 });
  const base = { model: MODEL, max_tokens: 6000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } as const;
  return {
    async reply(message: string): Promise<string | null> {
      const r = await anthropic.beta.messages.create({ ...base, betas: [...base.betas], messages: [{ role: "user", content: REPLY_ASK(message) }] });
      return r.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("\n").trim() || null;
    },
    async settled(message: string, type: ProjectType): Promise<SlotId[] | null> {
      const ids = slotsOf(type);
      const schema = z.object({ settled: z.array(z.enum(ids as [SlotId, ...SlotId[]])) });
      const r = await anthropic.beta.messages.parse({ ...base, betas: [...base.betas], output_config: { format: betaZodOutputFormat(schema) }, messages: [{ role: "user", content: SETTLED_ASK(message, type) }] });
      return r.parsed_output?.settled ?? null;
    },
  };
}
