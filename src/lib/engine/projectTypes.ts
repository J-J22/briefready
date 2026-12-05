// Project types: common freelance jobs (decision P2, 5 Dec).
// The type decides which of the 11 decisions apply, how some are worded, and the
// "Not included unless you say so" line. Detected from the message with keyword rules;
// the screen shows it as a chip the user can change.

import type { ProjectType, SlotId } from "@/lib/types";
import { SLOT_BY_ID, questionText as q, type Slot } from "./slots";

type TypeConfig = {
  label: string;
  na: SlotId[]; // decisions that don't apply
  override: Partial<Record<SlotId, Partial<Omit<Slot, "id" | "priority">>>>;
  notIncluded: string;
};

export const PROJECT_TYPES: Record<ProjectType, TypeConfig> = {
  website: {
    label: "Website", na: [], override: {},
    notIncluded: "writing the page text, photos, logo design, SEO, hosting",
  },
  landing: {
    label: "Landing page", na: ["maintenance"],
    override: {
      pages: {
        name: "Sections and form", desc: "which sections, and what the form collects",
        options: ["Hero + 4 sections + form", "One section + form"],
        question: q(
          ["Which sections should the page have, and what should the form collect?",
            "Shall we plan a hero and four sections with an enquiry form?"],
          ["Which sections do you want, and what should the form collect?",
            "Shall we go with a hero + 4 sections + an enquiry form?"],
          ["Page mein kaun se sections chahiye, aur form mein kya lena hai?",
            "Hero + 4 sections + enquiry form chalega?"]),
      },
    },
    notIncluded: "copywriting, photos, ads setup, hosting",
  },
  app: {
    label: "App", na: [],
    override: {
      pages: {
        name: "Screens and features", desc: "screens, and login, payments or notifications",
        options: ["Up to 8 screens + login", "Web app only", "Payments too"],
        question: q(
          ["How many screens do you expect, and does the app need login, payments or notifications?",
            "Shall we plan for up to eight screens with login, and no payments in phase 1?"],
          ["Roughly how many screens? Need login, payments or notifications?",
            "Shall we start with up to 8 screens + login, no payments in phase 1?"],
          ["Kitni screens chahiye? Login, payment ya notifications bhi?",
            "Phase 1 mein 8 screens tak + login, payment nahi. Theek hai?"]),
      },
      hosting: {
        name: "Store accounts and servers", desc: "who owns the app store accounts and servers",
        options: ["You own the store accounts", "I set them up for you"],
        question: q(
          ["Do you have Google Play / App Store developer accounts and a server?",
            "Shall we assume you will create the store accounts and I will handle the server setup?"],
          ["Do you have Play Store / App Store accounts and a server?",
            "Shall I assume you'll make the store accounts and I set up the server?"],
          ["Play Store / App Store account aur server hai?",
            "Store accounts aap bana loge, server setup main kar dunga. Theek hai?"]),
      },
    },
    notIncluded: "app store fees, server costs, content, marketing",
  },
  branding: {
    label: "Logo & branding", na: ["hosting", "maintenance"],
    override: {
      pages: {
        name: "Files and formats", desc: "which logo versions and file formats",
        options: ["Logo + icon, PNG + SVG", "Full brand kit"],
        question: q(
          ["Which deliverables do you need: logo variations, file formats, a brand guide?",
            "Shall we deliver the logo and an icon version as PNG and SVG files?"],
          ["Which files do you need: logo versions, formats, a brand guide?",
            "Shall I deliver the logo + an icon version as PNG and SVG?"],
          ["Kaunse files chahiye: logo versions, formats, brand guide?",
            "Logo + icon version, PNG aur SVG mein. Chalega?"]),
      },
      content: {
        name: "Name and references", desc: "the exact name or tagline, and logos you like",
        options: ["Name as written, no tagline", "Will share reference logos"],
        question: q(
          ["What exact name and tagline should the logo show, and do you have reference logos you like?",
            "Shall we use your business name exactly as written, without a tagline?"],
          ["What exact name/tagline goes on the logo? Any logos you like?",
            "Shall I use the business name as written, no tagline?"],
          ["Logo pe exact naam/tagline kya hoga? Koi logo pasand hai reference ke liye?",
            "Business ka naam jaisa likha hai waisa hi, tagline ke bina. Theek hai?"]),
      },
      done: {
        desc: "what counts as the final delivery",
        options: ["Approved logo + all final files", "Concepts only"],
        question: q(
          ["What should we treat as the final delivery?",
            "Shall we treat the approved logo with all final files as complete?"],
          ["What counts as done for you?",
            "Shall we call it done once you approve the logo and get all final files?"],
          ["Aapke liye done kab maana jaye?",
            "Logo approve + saari final files mil gayi, tab done. Theek hai?"]),
      },
    },
    notIncluded: "brand guidelines, social media kit, stationery, website",
  },
  design: {
    label: "UI/UX design", na: ["hosting", "maintenance"],
    override: {
      pages: {
        name: "Screens to design", desc: "which screens or pages, and for which devices",
        options: ["Up to 10 screens, desktop + mobile", "Mobile only"],
        question: q(
          ["Which screens need designing, and for which devices?",
            "Shall we design up to ten key screens for desktop and mobile?"],
          ["Which screens need designing, and for which devices?",
            "Shall we do up to 10 key screens, desktop + mobile?"],
          ["Kaunsi screens design karni hain, aur kis device ke liye?",
            "10 tak main screens, desktop + mobile. Chalega?"]),
      },
      done: {
        desc: "what you need handed over (Figma file, prototype)",
        options: ["Figma file + clickable prototype", "Figma file only"],
        question: q(
          ["What should the final handover include?",
            "Shall we hand over the Figma file with a clickable prototype?"],
          ["What do you need at the end: Figma file, prototype, assets?",
            "Shall I hand over the Figma file + a clickable prototype?"],
          ["End mein kya chahiye: Figma file, prototype, assets?",
            "Figma file + clickable prototype de dunga. Theek hai?"]),
      },
    },
    notIncluded: "development, copywriting, stock image licences",
  },
  content: {
    label: "Content writing", na: ["hosting", "maintenance"],
    override: {
      pages: {
        name: "Pieces and length", desc: "how many pieces and roughly how many words",
        options: ["4 articles × 1,000 words", "Website copy, 5 pages"],
        question: q(
          ["How many pieces do you need, and roughly how long should each be?",
            "Shall we plan four articles of about 1,000 words each?"],
          ["How many pieces, and how long each?",
            "Shall we do 4 articles of ~1,000 words each?"],
          ["Kitne articles/pieces, aur har ek kitna lamba?",
            "4 articles, har ek ~1,000 words. Theek hai?"]),
      },
      content: {
        name: "Briefing material", desc: "notes, sources and keywords you'll share",
        options: ["You share notes + keywords", "I research from scratch"],
        question: q(
          ["Will you share notes, sources or keywords, or should I research from scratch?",
            "Shall we assume you will share notes and target keywords before I start?"],
          ["Will you share notes/keywords, or should I research from scratch?",
            "Shall I assume you'll send notes + keywords before I start?"],
          ["Notes/keywords aap doge, ya main khud research karun?",
            "Shuru karne se pehle notes aur keywords bhej doge, theek hai?"]),
      },
      brand: {
        name: "Tone and audience", desc: "who it's for and how it should sound",
        options: ["Friendly, for customers", "Formal, for businesses"],
        question: q(
          ["Who is the audience, and what tone should the writing have?",
            "Shall we write in a friendly, plain tone for your customers?"],
          ["Who's it for, and what tone do you want?",
            "Shall I write in a friendly, plain tone for your customers?"],
          ["Kiske liye likhna hai, aur tone kaisa chahiye?",
            "Customers ke liye friendly, simple tone mein likhun?"]),
      },
      done: {
        desc: "what the final delivery looks like",
        options: ["Google Docs, ready to publish", "Published on your site"],
        question: q(
          ["What does final delivery look like for you?",
            "Shall we deliver final drafts in Google Docs, ready to publish?"],
          ["How do you want it delivered: docs, or published on your site?",
            "Shall I deliver final drafts in Google Docs, ready to publish?"],
          ["Final delivery kaise chahiye: docs mein ya site pe publish?",
            "Final drafts Google Docs mein, publish ke liye ready. Theek hai?"]),
      },
    },
    notIncluded: "images, publishing, SEO tools, translations",
  },
  other: {
    label: "Other", na: [], override: {},
    notIncluded: "anything not listed above",
  },
};

// Checked in this order; the first match wins.
const RULES: [ProjectType, RegExp][] = [
  ["landing", /\b(landing page|one[- ]page(?:r| site)?|single[- ]page)\b/i],
  ["design", /\b(ui\s*\/?\s*ux|figma|wireframes?)\b/i],
  ["app", /\b(app|apps|android|ios|iphone|mobile application|web app)\b/i],
  ["branding", /\b(logo|branding|brand identity|visiting card|business card)\b/i],
  ["content", /\b(website copy|copy ?writ\w*|writer|blog ?posts?|blogs|articles?|captions?|scripts?|ghostwrit\w*)\b/i],
  ["website", /\b(website|web ?site|site|web ?page|wordpress|shopify|e-?commerce|online store)\b/i],
];

// A logo job that also mentions a real site ("a website with our logo") is a website job.
const SITE_JOB = /\b(website|web ?site|online store|shopify|e-?commerce|landing page|\d+\s?page site)\b/i;

/** Guesses the project type from the client's message. Defaults to "website". */
export function detectProjectType(text: string): ProjectType {
  const hasSite = SITE_JOB.test(text);
  for (const [type, re] of RULES) {
    if (!re.test(text)) continue;
    // "a website with a logo" is a website job, not a logo job.
    if (type === "branding" && hasSite) continue;
    return type;
  }
  return "website";
}

/** A decision's wording for a project type (the type's overrides on top of the default). */
export function slotFor(type: ProjectType, id: SlotId): Slot {
  return { ...SLOT_BY_ID[id], ...(PROJECT_TYPES[type].override[id] ?? {}) };
}
