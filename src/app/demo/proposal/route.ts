// GET /demo/proposal: the proposal the demo's client gets (preview: nothing is recorded).
import { demoJourney } from "@/lib/engine/demo";
import { buildProposalHtml } from "@/lib/engine/proposal";
import { html } from "@/lib/server/pages";

export function GET(): Response {
  const step = demoJourney(new Date()).find((s) => s.key === "deal");
  if (!step || step.key !== "deal") return new Response("Not found", { status: 404 });
  const page = buildProposalHtml(step.deal, { theme: { preset: "midnight" }, hosted: { id: "demo2345", status: { accepted: null, paidByClient: null, received: null }, preview: true } });
  return html(page, 200, "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; form-action 'none'; base-uri 'none'");
}
