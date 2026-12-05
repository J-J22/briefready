import { describe, expect, it } from "vitest";
import { buildReview, applyAnswer, applyReply } from "@/lib/engine/review";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { MAX_CHARS as SERVER_MAX } from "@/lib/api/handleReview";
import { MAX_CHARS, SAMPLE_LABELS, briefGroups, riskView, segments } from "@/components/view";

const web = SAVED_SAMPLES[0];
const rules = (request: string) => buildReview({ request });
const withAi = (s: (typeof SAVED_SAMPLES)[number]) => buildReview({ request: s.request, aiItems: s.items });

describe("segments (left pane highlights)", () => {
  it("joins back into exactly the client's words", () => {
    for (const s of SAVED_SAMPLES) {
      const r = withAi(s);
      expect(segments(r).map((x) => x.text).join("")).toBe(r.request);
    }
  });

  it("marks confirmed and vague words with the item they belong to", () => {
    const r = withAi(web);
    const marked = segments(r).flatMap((x) => (x.kind === "plain" ? [] : [x]));
    expect(marked).toContainEqual(expect.objectContaining({ kind: "confirmed", text: "website" }));
    expect(marked).toContainEqual(expect.objectContaining({ kind: "unclear", text: "modern" }));
    for (const m of marked) {
      expect(r.items.find((i) => i.id === m.itemId)?.quote?.text).toBe(m.text);
    }
  });

  it("an empty request gives no segments; plain text gives one", () => {
    expect(segments(rules(""))).toEqual([]);
    expect(segments(rules("hello there"))).toEqual([{ kind: "plain", text: "hello there" }]);
  });

  it("never highlights a quote from a reply or from the user in the request", () => {
    let r = withAi(web);
    r = applyReply(r, "Budget around 40k.");
    const missing = r.items.find((i) => i.label === "missing")!;
    r = applyAnswer(r, missing.id, "2 rounds of changes");
    const ids = segments(r).flatMap((x) => (x.kind === "plain" ? [] : [x.itemId]));
    for (const id of ids) expect(r.items.find((i) => i.id === id)?.quote?.source).toBe("client");
  });
});

describe("briefGroups (right pane)", () => {
  it("orders groups: client said, by you, ask before quoting, starting, launch, other vague words", () => {
    let r = withAi(web);
    const missing = r.items.find((i) => i.label === "missing" && i.slot === "revisions")!;
    r = applyAnswer(r, missing.id, "2 rounds of changes");
    const titles = briefGroups(r).map((g) => g.title);
    const order = ["Client said", "Confirmed by you", "Ask before quoting", "Ask before starting", "Before launch", "Other vague words"];
    expect(titles).toEqual(order.filter((t) => titles.includes(t)));
    expect(titles.slice(0, 3)).toEqual(["Client said", "Confirmed by you", "Ask before quoting"]);
  });

  it("every status has an icon and a word, never colour alone", () => {
    for (const g of briefGroups(withAi(SAVED_SAMPLES[1]))) {
      for (const l of g.lines) {
        expect(l.icon).toMatch(/^[✓✎?!]$/);
        expect(l.statusText.length).toBeGreaterThan(0);
      }
    }
  });

  it("open decisions read [TO BE CONFIRMED — …]; confirmed lines show the claim without 'Deliverable:'", () => {
    const lines = briefGroups(withAi(web)).flatMap((g) => g.lines);
    for (const l of lines.filter((x) => x.open && x.item.slot)) expect(l.text).toMatch(/^\[TO BE CONFIRMED — .+\]$/);
    expect(lines.find((l) => l.status === "confirmed")?.text).toBe("a website");
  });

  it("doesn't repeat the decision's name in its line ('Budget' / 'Budget: 20k tak' → '20k tak')", () => {
    const lines = briefGroups(rules(SAVED_SAMPLES[1].request)).flatMap((g) => g.lines);
    expect(lines.find((l) => l.name === "Budget")?.text).toBe("20k tak");
    expect(lines.find((l) => l.name === "Deadline")?.text).toBe("diwali se pehle");
  });

  it("shows who produced each line, with no percentages", () => {
    const lines = briefGroups(withAi(web)).flatMap((g) => g.lines);
    expect(lines.find((l) => l.item.by === "ai")?.provenance).toBe("AI found, code checked");
    expect(lines.find((l) => l.item.by === "code")?.provenance).toBe("Found by code");
    for (const l of lines) expect(l.provenance).not.toMatch(/%/);
  });

  it("puts every item of the review somewhere (nothing hidden)", () => {
    const r = withAi(SAVED_SAMPLES[2]);
    const shown = new Set(briefGroups(r).flatMap((g) => g.lines.map((l) => l.item.id)));
    const expected = r.items.filter((i) => i.label !== "confirmed" || i.by === "user" || i.claim);
    for (const i of expected) expect(shown.has(i.id)).toBe(true);
  });
});

describe("riskView", () => {
  it("says how many to ask before quoting while P1 decisions are open", () => {
    const v = riskView(rules("Build a modern website quickly"));
    expect(v.level).toBe("high");
    expect(v.text).toMatch(/^High risk: \d+ to ask before quoting$/);
    expect(v.percent).toBeGreaterThanOrEqual(6);
    expect(v.settled).toBeLessThan(v.total);
  });

  it("reaches 'Ready to quote' when every decision is settled", () => {
    let r = rules("Build a website");
    for (const i of r.items.filter((x) => x.slot && x.label !== "confirmed")) r = applyAnswer(r, i.id, "ok");
    const v = riskView(r);
    expect(v).toMatchObject({ level: "ready", text: "Ready to quote", percent: 100 });
  });
});

describe("constants shared with the server", () => {
  it("the paste box limit matches the API's limit", () => {
    expect(MAX_CHARS).toBe(SERVER_MAX);
  });

  it("there is one sample button per saved sample", () => {
    expect(SAMPLE_LABELS).toHaveLength(SAVED_SAMPLES.length);
  });
});
