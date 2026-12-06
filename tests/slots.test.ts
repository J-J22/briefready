import { describe, expect, it } from "vitest";
import { SLOTS, SLOT_BY_ID } from "@/lib/engine/slots";
import { PROJECT_TYPES, detectProjectType, slotFor } from "@/lib/engine/projectTypes";

describe("11-decision checklist", () => {
  it("has 11 unique slots", () => {
    expect(SLOTS).toHaveLength(11);
    expect(new Set(SLOTS.map((s) => s.id)).size).toBe(11);
  });
  it("has 5 P1, 4 P2 and 2 P3 decisions", () => {
    const count = (p: string) => SLOTS.filter((s) => s.priority === p).length;
    expect([count("P1"), count("P2"), count("P3")]).toEqual([5, 4, 2]);
  });
  it("gives every slot chips, 3 tones and both question styles", () => {
    for (const s of SLOTS) {
      expect(s.options.length).toBeGreaterThan(0);
      for (const tone of ["formal", "whatsapp", "hinglish"] as const) {
        expect(s.question[tone].open).not.toBe("");
        expect(s.question[tone].withDefault).not.toBe("");
        expect(s.question[tone].withDefault).not.toBe(s.question[tone].open);
      }
      expect(SLOT_BY_ID[s.id]).toBe(s);
      expect(s.reason.en.length).toBeGreaterThan(10);
      expect(s.reason.hi.length).toBeGreaterThan(10);
    }
  });
});

describe("project types", () => {
  it.each([
    ["Build a modern website quickly", "website"],
    ["need a landing page for my course launch", "landing"],
    ["client wants entire redesign of website ui ux", "design"],
    ["Need an android app for my gym", "app"],
    ["I am looking for a logo designer. The logo will be simple & minimal.", "branding"],
    ["a website with our logo on top", "website"],
    ["need 4 blog posts on fitness", "content"],
    ["help me with something", "website"],
    ["need a video editor for my youtube channel", "video"],
    ["bhai 3 reels edit karne hai, capcut ya premiere pro", "video"],
  ])("%s → %s", (text, type) => {
    expect(detectProjectType(text)).toBe(type);
  });
  it("type-specific reasons where the default wouldn't fit", () => {
    expect(slotFor("video", "pages").reason.en).toMatch(/editing time/);
    expect(slotFor("website", "pages").reason.en).toMatch(/price/);
  });
  it("overrides wording for a type and keeps the default elsewhere", () => {
    expect(slotFor("branding", "pages").name).toBe("Files and formats");
    expect(slotFor("branding", "pages").priority).toBe("P1");
    expect(slotFor("website", "pages").name).toBe("Pages and features");
  });
  it("every type has a 'not included' line, and overrides have full wording", () => {
    for (const cfg of Object.values(PROJECT_TYPES)) {
      expect(cfg.notIncluded).not.toBe("");
      for (const o of Object.values(cfg.override)) {
        if (o?.question) expect(o.question.hinglish.withDefault).not.toBe("");
      }
    }
  });
});
