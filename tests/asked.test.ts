import { describe, expect, it } from "vitest";
import { buildConfirmPayload, clientNotIncluded, clientQuestions, decodeConfirmLink, encodeConfirmLink } from "@/lib/engine/link";
import { buildReadback } from "@/lib/engine/readback";
import { askedFor, buildReview } from "@/lib/engine/review";
import { buildScopeCard } from "@/lib/engine/scope";
import type { Tone } from "@/lib/types";

const out = (request: string, tone: Tone = "casual", style: "open" | "withDefault" = "withDefault") => buildReadback(buildReview({ request }), { format: "plain", tone, style });

describe("what the client asked for is never listed as left out", () => {
  const request = "Need a 4 page website for my shop, plus basic SEO";
  it("in the reply, the client's link and the scope card", () => {
    const r = buildReview({ request });
    expect(out(request)).toContain("Shall I keep a blog and other extras out of phase 1?");
    expect(out(request).match(/Not included.*/)?.[0]).not.toMatch(/SEO/);
    expect(clientNotIncluded(buildConfirmPayload(r))).not.toMatch(/SEO/);
    expect(buildScopeCard(r).notIncluded).not.toContain("SEO");
  });
  it("survives the trip through the client's link", () => {
    const p = decodeConfirmLink(encodeConfirmLink(buildReview({ request }), { base: "https://x.test/c" }));
    expect(clientQuestions(p!).find((q) => q.slot === "scope")?.text).toContain("a blog and other extras");
  });
  it("in every tone and style, for SEO, a blog, or both", () => {
    for (const tone of ["formal", "casual", "hinglish"] as const) for (const style of ["open", "withDefault"] as const) {
      for (const site of ["a website", "a redesign of my old website"]) {
        const scopeLine = (extra: string) => out(`I need ${site} with ${extra}`, tone, style).split("\n").find((l) => /^1\./.test(l))!;
        // SEO is never offered as "left out", and they get a straight question about it.
        const about = /(You also mentioned SEO|Aapne SEO bhi bola tha): .*$/;
        expect(scopeLine("SEO")).toMatch(about);
        expect(scopeLine("SEO").replace(about, "")).not.toMatch(/SEO/);
        expect(scopeLine("a blog")).not.toMatch(about);
        expect(scopeLine("a blog")).not.toMatch(/blog/i);
        expect(scopeLine("SEO and a blog").replace(about, "")).not.toMatch(/SEO|blog/i);
        expect(scopeLine("photos")).toMatch(/SEO.*blog/i);
      }
    }
  });
  it("'no SEO' or 'SEO later' still leaves it out; having a logo isn't asking for one", () => {
    expect(askedFor("5 pages, no SEO for now", "seo")).toBe(false);
    expect(askedFor("SEO baad mein", "seo")).toBe(false);
    expect(askedFor("we have our logo ready", "logo")).toBe(false);
    expect(askedFor("logo bhi banana hai", "logo")).toBe(true);
  });
  it("a list the freelancer wrote stays as written", () => {
    const r = { ...buildReview({ request }), notIncluded: "SEO, ads" };
    expect(buildReadback(r, { format: "plain" })).toContain("SEO, ads");
  });
});
