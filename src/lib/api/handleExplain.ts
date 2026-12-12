// POST /api/deals/:id/explain { lang } → the agreement's plain lines in the client's language.
// Made once per deal and language, then kept with the deal's terms as the key: a changed deal never
// gets an old translation. `missing` = clause numbers that stay in English.

import { err, load, validId, type Res } from "@/lib/api/handleDeals";
import type { Explainer } from "@/lib/ai/explain";
import { isLang, linesOf, type Line } from "@/lib/engine/explain";
import { createHash } from "node:crypto";
import type { Store } from "@/lib/server/store";

const KEEP = 60 * 24 * 3600;

export async function explainDeal(id: string, raw: unknown, store: Store, explainer: Explainer | null, limited: () => Promise<boolean> = async () => false): Promise<Res> {
  const lang = (raw as { lang?: unknown } | null)?.lang;
  if (!isLang(lang)) return err(400, "Pick a language from the list.");
  if (!validId(id)) return err(404, "This deal link has expired or doesn't exist.");
  const s = await load(store, id);
  if (!s) return err(404, "This deal link has expired or doesn't exist.");
  const en = linesOf(s.deal);
  const key = `explain:${lang}:${createHash("sha256").update(JSON.stringify(en)).digest("hex").slice(0, 32)}`;
  const answer = (lines: Line[]): Res => ({ status: 200, body: { ok: true, lang, lines, missing: en.filter((l) => !lines.some((x) => x.n === l.n)).map((l) => l.n) } });
  const had = await store.get(key);
  if (had) return answer(JSON.parse(had) as Line[]);
  if (!explainer) return err(503, "Translation isn't available right now. The English version is below.");
  if (await limited()) return err(429, "Too many translations right now. Try again in a minute.");
  const lines = await explainer.explain(en, lang, [s.deal.from, s.deal.to ?? ""].filter(Boolean));
  if (!lines) return err(502, "Couldn't translate this right now. Try again in a minute.");
  // Mostly complete: keep it. Otherwise the next visit tries again.
  if (lines.length >= en.length * 0.8) await store.set(key, JSON.stringify(lines), KEEP);
  return answer(lines);
}
