import { describe, expect, it } from "vitest";
import { buildReview, applyAnswer, applyReply } from "@/lib/engine/review";
import { buildReadback, notIncludedFor, plainLine } from "@/lib/engine/readback";
import { voice } from "@/lib/engine/voice";
import { SAVED_SAMPLES } from "@/lib/ai/samples";
import { MAX_CHARS as SERVER_MAX } from "@/lib/api/handleReview";
import { MAX_CHARS, NO_CHOICES, SAMPLE_LABELS, SAMPLE_ORDER, applyChoices, briefGroups, lockedVerdict, markNumbers, riskView, segments, slotCells, chatRuns, askedQuestions, mailtoLink, nextStep, replyFrame, saidItems, tally, waitingItems, verdict, whyParts, withoutBold } from "@/components/view";
import { changesIn } from "@/components/replyRead";
import { saveRecent, upgradeDeals, upgradeTone, type SavedDeal } from "@/components/storage";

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

describe("applyChoices (the freelancer's answers and ticks)", () => {
  const base = () => rules(web.request);

  it("an answer turns the open decision into 'Confirmed by you' and drops its question", () => {
    const r = applyChoices(base(), { answers: [{ slot: "revisions", value: "2 rounds of changes" }], ticks: {} });
    const item = r.items.find((i) => i.slot === "revisions")!;
    expect(item).toMatchObject({ label: "confirmed", by: "user", claim: "2 rounds of changes" });
    expect(r.questions.map((q) => q.slot)).not.toContain("revisions");
  });

  it("undo is just dropping the answer: the result equals the untouched review", () => {
    const answered = { answers: [{ slot: "revisions" as const, value: "2 rounds" }], ticks: {} };
    expect(applyChoices(base(), answered)).not.toEqual(base());
    expect(applyChoices(base(), NO_CHOICES)).toEqual(base());
  });

  it("keeps the answer's line id, so the screen can animate the same line moving", () => {
    const before = base().items.find((i) => i.slot === "revisions")!.id;
    const after = applyChoices(base(), { answers: [{ slot: "revisions", value: "2" }], ticks: {} })
      .items.find((i) => i.slot === "revisions")!.id;
    expect(after).toBe(before);
  });

  it("skips an answer once the client's own words settle that decision", () => {
    const r = applyChoices(rules("Build a website, budget 40k"), { answers: [{ slot: "budget", value: "₹25–60k" }], ticks: {} });
    const budget = r.items.filter((i) => i.slot === "budget");
    expect(budget).toHaveLength(1);
    expect(budget[0]).toMatchObject({ by: "code", label: "confirmed" });
  });

  it("ticks override which questions go in the message", () => {
    const q = base().questions;
    const r = applyChoices(base(), { answers: [], ticks: { [q[0].slot]: false, [q[4].slot]: true } });
    expect(r.questions[0].included).toBe(false);
    expect(r.questions[4].included).toBe(true);
  });
});

describe("chatRuns (message preview)", () => {
  it("splits *bold* from plain text and keeps every character", () => {
    const text = "*What I heard:* a site\nReply *YES* if ok";
    const runs = chatRuns(text);
    expect(runs.filter((r) => r.bold).map((r) => r.text)).toEqual(["What I heard:", "YES"]);
    expect(runs.map((r) => (r.bold ? `*${r.text}*` : r.text)).join("")).toBe(text);
  });

  it("leaves a lone asterisk alone", () => {
    expect(chatRuns("5 * 3")).toEqual([{ text: "5 * 3", bold: false }]);
  });
});

describe("saveRecent (recent checks on this device)", () => {
  const check = (id: string, request = id) => ({ id, at: "2026-12-06T00:00:00Z", request, choices: NO_CHOICES });

  it("puts the newest first, updates in place and keeps only the last five", () => {
    let list: ReturnType<typeof saveRecent> = [];
    for (const id of ["a", "b", "c", "d", "e", "f"]) list = saveRecent(list, check(id));
    expect(list.map((c) => c.id)).toEqual(["f", "e", "d", "c", "b"]);
    list = saveRecent(list, check("d", "d edited"));
    expect(list.map((c) => c.id)).toEqual(["d", "f", "e", "c", "b"]);
    expect(list[0].request).toBe("d edited");
  });

  it("doesn't keep two entries for the same message", () => {
    const list = saveRecent([check("a", "same text")], check("b", "same text"));
    expect(list.map((c) => c.id)).toEqual(["b"]);
  });
});

describe("widget helpers", () => {
  const cafe = withAi(SAVED_SAMPLES[1]);

  it("numbers highlighted quotes in reading order", () => {
    const nums = markNumbers(cafe);
    const order = segments(cafe).flatMap((s) => (s.kind === "plain" ? [] : [s.itemId]));
    expect([...nums.keys()]).toEqual(order);
    expect([...nums.values()]).toEqual(order.map((_, i) => i + 1));
  });

  it("gives one readiness block per decision, coloured by where its answer came from", () => {
    const cells = slotCells(cafe);
    expect(cells).toHaveLength(cafe.items.filter((i) => i.slot).length);
    expect(cells.find((c) => c.slot === "budget")?.kind).toBe("client");
    expect(cells.find((c) => c.slot === "scope")?.kind).toBe("missing");
    const answered = applyAnswer(cafe, cafe.items.find((i) => i.slot === "scope")!.id, "No SEO");
    expect(slotCells(answered).find((c) => c.slot === "scope")?.kind).toBe("user");
    const replied = applyReply(cafe, SAVED_SAMPLES[1].replyItems!.reply, SAVED_SAMPLES[1].replyItems!.items);
    expect(slotCells(replied).find((c) => c.slot === "revisions")?.kind).toBe("reply");
  });

  it("splits the reason a word is vague", () => {
    expect(whyParts('"modern": no testable meaning')).toEqual({ word: "modern", reason: "no testable meaning" });
    expect(whyParts("no date given")).toEqual({ word: "", reason: "no date given" });
    expect(whyParts(undefined)).toBeNull();
  });

  it("puts the readiness in a short badge and a detail line", () => {
    expect(riskView(cafe)).toMatchObject({ badge: "High risk", detail: "5 to ask before quoting" });
  });

  it("offers each example exactly once", () => {
    expect([...SAMPLE_ORDER].sort()).toEqual(SAVED_SAMPLES.map((_, i) => i));
  });
});

describe("tally and verdict (the full window's board)", () => {
  it("counts every point once: said + unclear + not mentioned = all points", () => {
    for (const s of SAVED_SAMPLES) {
      const r = withAi(s);
      const t = tally(r);
      const all = briefGroups(r).reduce((n, g) => n + g.lines.length, 0);
      expect(t.said + t.unclear + t.missing).toBe(all);
    }
  });

  it("answering a missing point moves it from not mentioned to said", () => {
    const r = withAi(web);
    const before = tally(r);
    const missing = r.items.find((i) => i.label === "missing" && i.slot)!;
    const after = tally(applyAnswer(r, missing.id, "Yes"));
    expect(after.missing).toBe(before.missing - 1);
    expect(after.said).toBe(before.said + 1);
  });

  it("says what to do next in one plain sentence, matching the risk level", () => {
    const high = withAi(web);
    expect(high.risk.level).toBe("high");
    expect(verdict(high)).toBe(`Ask ${askedQuestions(high).length} things before you quote`);
    let r = high;
    for (const i of r.items.filter((x) => x.slot && x.label !== "confirmed")) r = applyAnswer(r, i.id, "Yes");
    expect(r.risk.level).toBe("ready");
    expect(verdict(r)).toMatch(/^Ready to quote/);
  });
});

describe("chatRuns italics (why-I'm-asking reasons)", () => {
  it("marks _italic_ runs and keeps every character", () => {
    const text = "1. Shall I keep SEO out?\n_Anything not ruled out becomes free work._\nReply *YES*";
    const runs = chatRuns(text);
    expect(runs.filter((r) => r.italic).map((r) => r.text)).toEqual(["Anything not ruled out becomes free work."]);
    expect(runs.map((r) => (r.bold ? `*${r.text}*` : r.italic ? `_${r.text}_` : r.text)).join("")).toBe(text);
  });

  it("leaves underscores inside words alone", () => {
    expect(chatRuns("file_name_v2.png").every((r) => !r.italic)).toBe(true);
  });
});

describe("corrections the client asks for", () => {
  const base = buildReview({ request: "website chahiye, budget 20k, by 20 January" });
  const budget = (r: typeof base) => r.items.find((i) => i.slot === "budget")!;
  const note = "the budget is 25k, not 20k";

  it("offers the change, applies it with the client's words, and drops it on undo", () => {
    expect(changesIn(base, note).map((c) => c.slot)).toEqual(["budget"]);
    const done = applyChoices(base, { ...NO_CHOICES, corrections: [{ slot: "budget", text: note }] });
    expect(budget(done).quote).toMatchObject({ source: "reply" });
    expect(budget(done).quote!.text).toContain("25k");
    expect(changesIn(done, note)).toEqual([]);
    expect(budget(applyChoices(base, NO_CHOICES)).quote!.text).toContain("20k");
  });

  it("can change a point the freelancer had filled in", () => {
    const open = buildReview({ request: "website chahiye" });
    const r = applyChoices(open, { ...NO_CHOICES, answers: [{ slot: "budget", value: "20k" }], corrections: [{ slot: "budget", text: note }] });
    expect(budget(r).quote!.text).toContain("25k");
  });

  it("an answer that settles a point isn't also shown as a correction (all example replies)", () => {
    for (const s of SAVED_SAMPLES) {
      if (!s.replyItems) continue;
      const r = applyReply(buildReview({ request: s.request, aiItems: s.items }), s.replyItems.reply, s.replyItems.items);
      expect(changesIn(r, r.replies.at(-1)!)).toEqual([]);
    }
  });
});

describe("headlines after answers and after locking", () => {
  it("counts down once something was answered, and drops the risk wording when locked", () => {
    const r = buildReview({ request: "website chahiye" });
    expect(verdict(r)).toMatch(/^Ask \d+ things before you quote$/);
    const next = applyAnswer(r, r.items.find((i) => i.slot === "revisions")!.id, "2 rounds");
    expect(verdict(next)).toBe(`${askedQuestions(next).length} left to ask before you quote`);
    expect(lockedVerdict()).toBe("Now make the quote");
    expect(lockedVerdict({ accepted: { name: "Rohit" } })).toBe("Accepted by Rohit");
  });
});

describe("sending without a chat app (Q31)", () => {
  it("email text loses the *bold* marks but never changes a link, a code or a sum", () => {
    expect(withoutBold("*Deadline*: 20 Jan\nReply *OK* to lock this scope.")).toBe("Deadline: 20 Jan\nReply OK to lock this scope.");
    for (const s of ["https://x.app/d#eyJ2_a-_b_-c", "Code: BRD1.ab_cd_-_ef", "5 * 3 * 2", "2*3*4"]) expect(withoutBold(s)).toBe(s);
  });
  it("a message too long for a mail link gives null, so a quote link is never cut off", () => {
    expect(mailtoLink("Your project", "Hi & hello\nthere")).toBe("mailto:?subject=Your%20project&body=Hi%20%26%20hello%0D%0Athere");
    expect(mailtoLink("Your project", "a".repeat(3000))).toBeNull();
  });
  it("a tone saved under the old name becomes casual, in preferences and saved quotes", () => {
    expect(upgradeTone({ tone: "whatsapp" as never, style: "open" })).toEqual({ tone: "casual", style: "open" });
    expect(upgradeTone({ tone: "hinglish" as const })).toEqual({ tone: "hinglish" });
    const saved = { s1: { deal: { tone: "whatsapp", p: "Site" }, form: {} } } as unknown as Record<string, SavedDeal>;
    expect(upgradeDeals(saved).s1.deal).toEqual({ tone: "casual", p: "Site" });
  });
});

describe("the living reply", () => {
  const r = buildReview({ request: "need a website for my cafe, budget 20k" });
  const slot = r.questions[0].slot;
  const answered = applyAnswer(r, r.items.find((i) => i.slot === slot)!.id, "My own answer");

  it("shows exactly the wording that gets copied, in every tone, with and without your own answers", () => {
    for (const review of [r, answered]) {
      for (const tone of ["formal", "casual", "hinglish"] as const) {
        const text = buildReadback(review, { tone });
        const f = replyFrame(review, text);
        const said = saidItems(review).map((i) => voice(plainLine(review, i), "freelancer")).join("; ") || f.fallback;
        const mine = review.items.filter((i) => i.by === "user").map((i) => voice(plainLine(review, i), "freelancer")).join("; ");
        const asked = askedQuestions(review).map((q, i) => `${i + 1}. ${q.text[tone].withDefault}\n`).join("");
        expect(`*${f.heard}* ${said}\n${mine ? `*${f.assumed}* ${mine}\n` : ""}*${f.notIncluded}* ${notIncludedFor(review)}\n\n*${f.confirm}*\n${asked}\n${f.close}`).toBe(text);
      }
    }
  });
  it("a skipped question leaves the message and can be added back", () => {
    const skipped = applyChoices(r, { ...NO_CHOICES, ticks: { [slot]: false } });
    expect(askedQuestions(skipped).some((q) => q.slot === slot)).toBe(false);
    expect(waitingItems(skipped).find((w) => w.item.slot === slot)?.question).toBeTruthy();
  });
  it("walks send, answer, lock, quote", () => {
    const none = { ...r, questions: r.questions.map((q) => ({ ...q, included: false })) };
    expect(nextStep(r, false, false)).toBe("send");
    expect(nextStep(r, true, false)).toBe("answer");
    expect(nextStep({ ...r, replies: ["ok"] }, false, false)).toBe("send"); // still something to ask
    expect(nextStep({ ...none, replies: ["ok"] }, false, false)).toBe("lock");
    expect(nextStep(none, true, false)).toBe("lock");
    expect(nextStep(r, false, true)).toBe("quote");
  });
});
