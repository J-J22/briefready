// The five made-up deals in the demo account, one for each stage. Every name, price and quote is
// invented. The first one is late with its balance, so the reminder and the interest show.
import { PROJECT_TYPES } from "./projectTypes";
import type { Deal } from "./deal";
import type { ProjectType } from "@/lib/types";

export type DemoDeal = { deal: Deal; made: Date; delivered?: Date; received?: Date; events: [string, Record<string, unknown>, Date][]; brief: { request: string; replies: string[] } };
const DAY = 86_400_000;
const ymd = (d: Date) => d.toISOString().slice(0, 10);

export function demoDeals(now: Date): DemoDeal[] {
  const ago = (n: number) => new Date(now.getTime() - n * DAY);
  const make = (t: ProjectType, made: Date, validDays: number, x: Pick<Deal, "p" | "to" | "d" | "a" | "ni" | "dl" | "lines" | "c"> & { rev?: string }): Deal => {
    if (!(t in PROJECT_TYPES)) throw new Error("unknown type");
    return { v: 1, t, tone: "casual", at: ymd(made), until: ymd(new Date(made.getTime() + validDays * DAY)), rev: "2 rounds", ap: x.to ?? null, open: [], adv: 50, gst: null, from: "Asha Verma", upi: "asha@okhdfc", ...x };
  };
  return [
    {
      made: ago(40), delivered: ago(25), received: ago(37),
      brief: { request: "Hi, need product photos for my candle shop. 12 candles hain, har ek ki 3 photos chahiye. white background, and 4 styled ones for Instagram. How much will it cost?", replies: ["I will courier the candles to you. 2 weeks is fine, 2 rounds of changes ok. No video needed."] },
      events: [["opened", {}, ago(39)], ["accepted", { name: "Farah Khan" }, ago(38)], ["paid", {}, ago(38)]],
      deal: make("other", ago(40), 10, {
        p: "Product photos for a candle shop", to: "Farah Khan",
        d: [{ c: "12 candles, 3 photos of each", q: "12 candles hain, har ek ki 3 photos chahiye" }, { c: "Plain white background, plus 4 styled photos", q: "white background, and 4 styled ones for Instagram" }],
        a: [{ c: "Farah sends the candles by courier", q: "I will courier the candles to you" }],
        ni: ["models", "video", "printing"], dl: "Within 2 weeks",
        lines: [{ label: "36 product photos on white", amount: 14400 }, { label: "4 styled photos", amount: 5600 }],
        c: { pd: 15, dd: ymd(ago(25)), ud: { n: "UDYAM-MH-00-0000000", c: "micro" } },
      }),
    },
    {
      made: ago(9), received: ago(6),
      brief: { request: "Hello! I'm launching a tea brand and need one page with an order form. most people will open it on mobile. Can it be live before 5 January?", replies: ["I have all the text and photos ready. Payment gateway can wait, just the form for now."] },
      events: [["opened", {}, ago(8)], ["accepted", { name: "Ananya Rao" }, ago(7)], ["paid", {}, ago(7)]],
      deal: make("landing", ago(9), 10, {
        p: "Landing page for a tea brand", to: "Ananya Rao",
        d: [{ c: "One page: hero, 4 sections and an order form", q: "one page with an order form" }, { c: "Works well on phones", q: "most people will open it on mobile" }],
        a: [{ c: "Ananya sends the text and photos", q: "I have all the text and photos ready" }],
        ni: ["ads setup", "payment gateway"], dl: "Before 5 January",
        lines: [{ label: "Page design", amount: 9000 }, { label: "Build and order form", amount: 7500 }],
        c: { pd: 15, dd: ymd(new Date(now.getTime() + 12 * DAY)) },
      }),
    },
    {
      made: ago(3), brief: { request: "bro gym ke liye reels chahiye. 8 reels a month, 30 sec max. budget around 12k", replies: ["raw clips main bhej dunga. captions zaroori hai. 2 reels every week works"] },
      events: [],
      deal: make("video", ago(3), 10, {
        p: "Instagram reels for a gym, 8 a month", to: "Kabir Shah",
        d: [{ c: "8 reels, up to 30 seconds each", q: "8 reels a month, 30 sec max" }, { c: "Captions on every reel", q: "captions zaroori hai" }],
        a: [{ c: "Kabir sends the raw clips", q: "raw clips main bhej dunga" }],
        ni: ["shooting", "paid ads"], dl: "2 reels every week",
        lines: [{ label: "8 edited reels", amount: 12000 }], c: { pd: 7 },
      }),
    },
    {
      made: ago(5), brief: { request: "Hi, I'm opening a yoga studio and need a logo. show me 3 ideas for the logo", replies: ["yes, colours, fonts and a visiting card too. End of the month is fine, I will approve it myself"] },
      events: [["opened", {}, ago(4)]],
      deal: make("branding", ago(5), 14, {
        p: "Logo and brand kit for a yoga studio", to: "Meera Iyer",
        d: [{ c: "One logo, 3 first ideas", q: "show me 3 ideas for the logo" }, { c: "Colours, fonts and a visiting card", q: "colours, fonts and a visiting card too" }],
        a: [], ni: ["website", "printing"], dl: "By the end of the month",
        lines: [{ label: "Logo", amount: 15000 }, { label: "Brand kit and visiting card", amount: 8000 }], c: { pd: 15 },
      }),
    },
    {
      made: ago(6), brief: { request: "bhai cafe ke liye website chahiye. 5 pages, menu aur gallery zaroor. New Year se pehle live ho jaye", replies: ["photos aur text main bhej dunga", "ek contact form bhi. online ordering abhi nahi chahiye"] },
      events: [["opened", {}, ago(5)], ["accepted", { name: "Rohit Mehta" }, ago(4)], ["paid", {}, ago(3)]],
      deal: make("website", ago(6), 10, {
        p: "Website for a cafe, with menu and gallery", to: "Rohit Mehta",
        d: [{ c: "5 pages: Home, About, Menu, Gallery, Contact", q: "5 pages, menu aur gallery zaroor" }, { c: "Contact form", q: "ek contact form bhi" }],
        a: [{ c: "Rohit sends the text and photos", q: "photos aur text main bhej dunga" }],
        ni: ["SEO", "online ordering"], dl: "Before New Year",
        lines: [{ label: "Cafe website, 5 pages", amount: 20000 }, { label: "Menu and gallery setup", amount: 5000 }], c: { pd: 15 },
      }),
    },
  ];
}
