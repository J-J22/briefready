import { describe, expect, it } from "vitest";
import { cleanChat, normalise } from "@/lib/engine/normalise";
import { findQuote } from "@/lib/engine/match";

describe("normalise", () => {
  it("lower-cases and turns runs of spaces and punctuation into one space", () => {
    expect(normalise("Build a  MODERN website, quickly!!").norm).toBe("build a modern website quickly");
  });
  it("drops emoji and folds curly apostrophes", () => {
    expect(normalise("need it ASAP 🙏🙏 pls").norm).toBe("need it asap pls");
    expect(normalise("I’ll send it").norm).toBe(normalise("I'll send it").norm);
  });
  it("keeps money symbols and Devanagari", () => {
    expect(normalise("Budget: ₹20,000").norm).toBe("budget ₹20 000");
    expect(normalise("जल्दी चाहिए").norm).toBe("जल्दी चाहिए");
  });
  it("maps every normalised character back to the original text", () => {
    const src = "  Hi,   Rohit!";
    const { norm, map } = normalise(src);
    for (let i = 0; i < norm.length; i++) {
      if (norm[i] !== " ") expect(src[map[i]].toLowerCase()).toBe(norm[i]);
    }
  });
});

describe("cleanChat", () => {
  it("strips iPhone and Android WhatsApp export prefixes", () => {
    const chat = "[05/12/26, 3:14 PM] Rohit: need a website\n05/12/2026, 15:16 - Rohit Sharma: budget 20k";
    expect(cleanChat(chat)).toBe("need a website\nbudget 20k");
  });
  it("leaves normal text alone, including times inside a sentence", () => {
    const text = "Call me at 3:30 PM tomorrow: we need a logo";
    expect(cleanChat(text)).toBe(text);
  });
});

describe("findQuote (the quote check)", () => {
  const req = "bhai ek website chahiye apne cafe ke liye, modern sa, budget 20k tak, jaldi chahiye diwali se pehle";

  it("finds an exact quote and returns the client's original words and positions", () => {
    const m = findQuote(req, "budget 20k tak")!;
    expect(m).not.toBeNull();
    expect(req.slice(m.start, m.end)).toBe("budget 20k tak");
    expect(m.text).toBe("budget 20k tak");
  });

  it("ignores differences in case, spacing and punctuation", () => {
    const src = "Logo needed. Budget : $50 , thanks";
    const m = findQuote(src, "budget: $50")!;
    expect(m.text).toBe("Budget : $50");
  });

  it("returns null when the quote is not in the message (the claim gets dropped)", () => {
    expect(findQuote("Build a modern website quickly", "five pages")).toBeNull();
    expect(findQuote("Build a modern website quickly", "")).toBeNull();
  });

  it("matches whole words only", () => {
    expect(findQuote("Build a modern website quickly", "web")).toBeNull();
    expect(findQuote("budget is 120k", "20k")).toBeNull();
    expect(findQuote("budget is 120k", "120k")).not.toBeNull();
  });

  it("matches across an emoji between words", () => {
    const m = findQuote("need it ASAP 🙏 please", "asap please")!;
    expect(m.text).toBe("ASAP 🙏 please");
  });

  it("treats curly and straight apostrophes the same", () => {
    expect(findQuote("I’ll send the text and photos", "I'll send the text")).not.toBeNull();
  });

  it("counts repeats and flags a short repeated quote as ambiguous", () => {
    const src = "Logo for the shop, and a logo for the app";
    const m = findQuote(src, "logo")!;
    expect(m.occurrences).toBe(2);
    expect(m.ambiguous).toBe(true);
    expect(findQuote("I need a logo designer", "logo")!.ambiguous).toBe(false);
  });

  it("works on a cleaned WhatsApp export", () => {
    const chat = cleanChat("[05/12/26, 3:14 PM] Rohit: website chahiye, budget 20k tak");
    const m = findQuote(chat, "budget 20k tak")!;
    expect(chat.slice(m.start, m.end)).toBe("budget 20k tak");
  });
});
