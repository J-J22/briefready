import { describe, expect, it } from "vitest";
import { maskPersonalInfo, maskSummary } from "@/lib/privacy/mask";
import { buildReview } from "@/lib/engine/review";

const mask = (s: string) => maskPersonalInfo(s).text;

describe("maskPersonalInfo: phone numbers are hidden", () => {
  it.each([
    "9876543210",
    "98765 43210",
    "987 654 3210",
    "+91 98765 43210",
    "+91-98000-12345",
    "+919876543210",
    "(+91) 98765 43210",
    "91 98765 43210",
    "91-98765-43210",
    "919876543210",
    "09876543210",
    "0 98765 43210",
    "+1 (555) 123-4567",
    "+44 20 7946 0958",
  ])("%s", (phone) => {
    const r = maskPersonalInfo(`call me on ${phone} today`);
    expect(r.text).toBe("call me on [phone] today");
    expect(r.phones).toBe(1);
  });

  it("finds the phone in a real-looking post and leaves its numbers alone", () => {
    const post = "migrating 450 products across 18 collections, 1200x1200 banners, sale on 25/11. "
      + "Ping me on WhatsApp at +91-98000-12345 to discuss rates.";
    expect(mask(post)).toBe("migrating 450 products across 18 collections, 1200x1200 banners, sale on 25/11. "
      + "Ping me on WhatsApp at [phone] to discuss rates.");
  });

  it("hides several numbers and counts them", () => {
    const r = maskPersonalInfo("me: 9876543210, partner: 8765432109");
    expect(r.text).toBe("me: [phone], partner: [phone]");
    expect(r.phones).toBe(2);
  });
});

describe("maskPersonalInfo: emails are hidden", () => {
  it.each(["rohit.sharma@gmail.com", "a+b@x.co.in", "Hello_World-1@Company.IO"])("%s", (email) => {
    const r = maskPersonalInfo(`mail ${email} please`);
    expect(r.text).toBe("mail [email] please");
    expect(r.emails).toBe(1);
  });

  it("digits inside an email don't count as a phone", () => {
    const r = maskPersonalInfo("rohit9876543210@gmail.com");
    expect(r).toEqual({ text: "[email]", phones: 0, emails: 1 });
  });

  it("leaves social handles and UPI-like ids without a domain alone", () => {
    expect(mask("follow @cafe_mumbai")).toBe("follow @cafe_mumbai");
  });
});

describe("maskPersonalInfo: numbers that are NOT phones stay untouched", () => {
  it.each([
    "order 123456789012", // Q9: long order number
    "order 987654321012", // 12 digits starting like a mobile
    "₹45,000",
    "45000",
    "budget 60000-80000",
    "₹25,000-₹35,000 fixed",
    "₹9876543210",
    "Rs.45,00,000",
    "25/11",
    "2026-12-08",
    "20 March",
    "1200x1200",
    "5 pages",
    "5+ live stores",
    "300+ orders/month",
    "version 9.876543210",
    "",
  ])("%s", (text) => {
    expect(maskPersonalInfo(text)).toEqual({ text, phones: 0, emails: 0 });
  });
});

describe("maskPersonalInfo: safe to run twice", () => {
  it("masking masked text changes nothing", () => {
    const once = mask("call 98765 43210 or mail a@b.com");
    expect(mask(once)).toBe(once);
    expect(maskPersonalInfo(once).phones).toBe(0);
  });
});

describe("masking before the engine", () => {
  it("phone digits never become a fact; real amounts still do", () => {
    const { text } = maskPersonalInfo("need a website, budget 20k, call 98765 43210 or rohit@gmail.com");
    const review = buildReview({ request: text });
    expect(review.request).not.toMatch(/98765|rohit@/);
    const budget = review.items.find((i) => i.slot === "budget");
    expect(budget?.label).toBe("confirmed");
    expect(budget?.quote?.text).toBe("budget 20k");
    for (const i of review.items) expect(i.quote?.text ?? "").not.toMatch(/\d{5}/);
  });
});

describe("maskSummary", () => {
  it("says what was hidden, in plain words", () => {
    expect(maskSummary({ phones: 0, emails: 0 })).toBe("");
    expect(maskSummary({ phones: 1, emails: 0 })).toBe("1 phone number hidden");
    expect(maskSummary({ phones: 2, emails: 1 })).toBe("2 phone numbers and 1 email hidden");
  });
});
