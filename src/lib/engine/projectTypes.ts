// Project types: common freelance jobs (decision P2, 5 Dec).
// The type decides which of the 11 decisions apply, how some are worded, and the
// "Not included unless you say so" line. Detected from the message with keyword rules;
// the screen shows it as a chip the user can change.

import { jobWords } from "./indic";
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
    notIncluded: "writing the page text, taking photos, logo design, SEO, hosting",
  },
  landing: {
    label: "Landing page", na: ["maintenance"],
    override: {
      scope: {
        desc: "what's in and out (copywriting, ads setup, tracking)",
        options: ["Design + build only", "Include copywriting", "Include ads/pixel setup"],
        question: q(
          ["Which of these should be included: page copywriting, ads setup, analytics or pixel tracking?",
            "Shall we keep copywriting and ads/pixel setup out of scope, and quote them separately if needed?"],
          ["Should I include copywriting, ads setup or tracking pixels, or just design + build?",
            "Shall I do design + build only, with copywriting and ads setup quoted separately?"],
          ["Copywriting, ads setup ya tracking pixel bhi chahiye, ya sirf design + build?",
            "Sirf design + build, copywriting aur ads setup alag se quote karun. Theek hai?"]),
      },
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
    notIncluded: "copywriting, taking photos, ads setup, hosting",
  },
  app: {
    label: "App", na: [],
    override: {
      scope: {
        desc: "what's in and out (admin panel, payments, store publishing)",
        options: ["No admin panel in phase 1", "Include admin panel", "Include store publishing"],
        question: q(
          ["Which of these are in scope for phase 1: an admin panel, payments, publishing to the app stores?",
            "Shall we keep phase 1 to the core user screens, with an admin panel and store publishing quoted separately?"],
          ["For phase 1, do you need an admin panel, payments or store publishing too?",
            "Shall I keep phase 1 to the main user screens, with admin panel + store publishing quoted separately?"],
          ["Phase 1 mein admin panel, payments ya store publishing bhi chahiye?",
            "Phase 1 mein sirf main screens, admin panel aur store publishing alag se. Theek hai?"]),
      },
      done: {
        desc: "what must work for you to sign off (test builds, store approval)",
        options: ["Working test builds on Android + iOS", "Published on the Play Store"],
        question: q(
          ["What must work for you to sign off phase 1: test builds on your phone, or the app published in the stores?",
            "Shall we treat phase 1 as complete when the app works on test builds for Android and iOS, with store publishing as a separate step?"],
          ["What counts as done: working test builds, or published on the stores?",
            "Shall we call phase 1 done once test builds work on Android + iOS, with store publishing as a separate step?"],
          ["Done kab maanoge: test build phone pe chal jaye, ya store pe publish ho?",
            "Android + iOS test build chal gaya toh phase 1 done, store publishing alag step. Theek hai?"]),
      },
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
        reason: { en: "Store accounts should be in your name, and approval takes days.", hi: "Store accounts aapke naam pe hone chahiye, approval mein din lagte hain." },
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
      scope: {
        desc: "what's in and out (logo only, or style guide, social kit, stationery)",
        options: ["Logo only", "Logo + mini style guide", "Full brand kit"],
        question: q(
          ["Is this the logo only, or should it include a style guide, social media kit or stationery?",
            "Shall we keep this to the logo and a one-page style guide, with a social kit and stationery quoted separately?"],
          ["Logo only, or also a style guide, social media kit or stationery?",
            "Shall I do the logo + a 1-page style guide, and quote social kit/stationery separately?"],
          ["Sirf logo chahiye, ya style guide, social media kit, stationery bhi?",
            "Logo + 1-page style guide, baaki social kit/stationery alag se. Theek hai?"]),
      },
      pages: {
        name: "Files and formats", desc: "which logo versions and file formats",
        reason: { en: "The files and formats you need decide how much finishing work there is.", hi: "Kaunse files chahiye, isse finishing ka kaam tay hota hai." },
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
        reason: { en: "The exact name and your references shape every concept.", hi: "Exact naam aur references se hi concepts bante hain." },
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
      scope: {
        desc: "what's in and out (wireframes, prototype, development)",
        options: ["UI design only", "Wireframes + UI", "UI + clickable prototype"],
        question: q(
          ["Should this include wireframes, a clickable prototype or a design system, or high-fidelity screens only?",
            "Shall we keep it to high-fidelity screens in Figma, with development not included?"],
          ["Just final screens, or also wireframes, a clickable prototype or a design system?",
            "Shall I do final screens in Figma only, no coding?"],
          ["Sirf final screens, ya wireframes, prototype ya design system bhi?",
            "Sirf Figma mein final screens, coding nahi. Theek hai?"]),
      },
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
      scope: {
        desc: "what's in and out (keyword research, images, publishing)",
        options: ["Writing only", "Writing + SEO keywords", "Writing + publishing"],
        question: q(
          ["Should I include keyword research, images or publishing, or the writing only?",
            "Shall we keep it to writing and editing, with keyword research and publishing quoted separately?"],
          ["Just the writing, or also keyword research, images or publishing?",
            "Shall I do writing + edits only, and quote SEO research/publishing separately?"],
          ["Sirf writing, ya keyword research, images ya publishing bhi?",
            "Sirf writing aur edits, SEO research/publishing alag se. Theek hai?"]),
      },
      pages: {
        name: "Pieces and length", desc: "how many pieces and roughly how many words",
        reason: { en: "The number and length of pieces decide the price.", hi: "Kitne pieces aur kitne lambe, usi se price tay hota hai." },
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
        reason: { en: "What you share decides how much research I need to quote for.", hi: "Aap kya share karoge, isse pata chalta hai kitni research quote karun." },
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
        reason: { en: "Tone is easier to agree now than to rewrite later.", hi: "Tone abhi tay ho toh baad mein rewrite nahi karna padta." },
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
  video: {
    label: "Video editing", na: ["hosting"],
    override: {
      scope: {
        desc: "what's in and out (scripting, voice-over, thumbnails, motion graphics)",
        options: ["Editing only", "Editing + thumbnails", "Editing + motion graphics"],
        question: q(
          ["Should this include scripting, voice-over, thumbnails or motion graphics, or editing only?",
            "Shall we keep it to editing, colour and captions, with thumbnails and motion graphics quoted separately?"],
          ["Just editing, or also thumbnails, motion graphics or voice-over?",
            "Shall I do editing + captions only, and quote thumbnails/motion graphics separately?"],
          ["Sirf editing, ya thumbnails, motion graphics, voice-over bhi?",
            "Sirf editing + captions, thumbnails/motion graphics alag se. Theek hai?"]),
      },
      pages: {
        name: "Length and versions", desc: "how many videos, how long, and which formats (16:9, 9:16)",
        reason: { en: "Length and number of versions decide the editing time.", hi: "Video ki length aur versions se editing time tay hota hai." },
        options: ["One 60-sec reel, 9:16", "One 8–10 min YouTube video, 16:9", "3 videos, 16:9 + 9:16 cuts"],
        question: q(
          ["How many videos do you need, roughly how long should each be, and in which formats (for example 16:9 for YouTube, 9:16 for Reels)?",
            "Shall we plan one video of about 8–10 minutes in 16:9, with one 9:16 short cut from it?"],
          ["How many videos, how long each, and which format (16:9 YouTube / 9:16 Reels)?",
            "Shall we do one 8–10 min video in 16:9 + one 9:16 short from it?"],
          ["Kitne videos chahiye, har ek kitna lamba, aur kaunsa format (16:9 YouTube / 9:16 Reels)?",
            "Ek 8–10 min ka 16:9 video + usse ek 9:16 short. Chalega?"]),
      },
      content: {
        name: "Footage and assets", desc: "raw footage, music, logos and any stock clips",
        reason: { en: "Waiting for footage is the usual reason edits run late.", hi: "Footage late aaye toh editing late hoti hai." },
        options: ["You send all footage + music", "I source stock footage (extra)"],
        question: q(
          ["Will you provide all the raw footage, music and logos, or should I quote for stock footage and licensed music?",
            "Shall we assume you will send all raw footage and any logos, and I will use royalty-free music?"],
          ["Will you send all the raw footage and music, or should I quote for stock clips?",
            "Shall I assume you send all footage + logos and I use royalty-free music?"],
          ["Raw footage aur music aap bhejoge, ya stock clips main arrange karun (extra)?",
            "Saari footage aur logo aap bhej doge, music royalty-free main daal dunga. Theek hai?"]),
      },
      brand: {
        name: "Style and references", desc: "editing style, captions, music mood, 1–2 reference videos",
        options: ["Fast cuts + captions (Reels style)", "Clean, minimal cuts", "Will share reference videos"],
        question: q(
          ["Could you share one or two videos whose editing style you like, and tell me whether you want captions?",
            "Shall we go with clean cuts and burned-in captions, unless you share a reference video you prefer?"],
          ["Can you share 1–2 videos whose editing style you like? Captions yes or no?",
            "Shall I go with clean cuts + captions, unless you send a reference video?"],
          ["1–2 reference videos bhejo jinki editing pasand hai? Captions chahiye ya nahi?",
            "Clean cuts + captions karun, jab tak aap koi reference na bhejo?"]),
      },
      done: {
        desc: "the final export (resolution, format) and who signs off",
        options: ["1080p MP4, approved after review", "4K master + social cuts"],
        question: q(
          ["What should the final delivery be (resolution and file format), and what do you need to approve it?",
            "Shall we treat the job as done when you approve a 1080p MP4 export?"],
          ["What's the final delivery: resolution, format? When do you call it done?",
            "Shall we call it done once you approve the 1080p MP4?"],
          ["Final delivery kaisi chahiye: resolution, format? Done kab maanoge?",
            "1080p MP4 approve ho gaya toh done. Theek hai?"]),
      },
      maintenance: {
        name: "One-off or series", desc: "a single video or a regular series",
        reason: { en: "A series is priced differently from a one-off video.", hi: "Series ka rate one-off video se alag hota hai." },
        options: ["One-off project", "Weekly or monthly series"],
        question: q(
          ["Is this a one-off video, or will there be a regular series afterwards?",
            "Shall we price this as a one-off, and agree a monthly rate if it becomes a series?"],
          ["Is this one video, or a regular series?",
            "Shall I price it as a one-off, and we agree a monthly rate if it becomes a series?"],
          ["Yeh ek hi video hai ya regular series chalegi?",
            "Abhi one-off ka quote, series bani toh monthly rate tay kar lenge. Theek hai?"]),
      },
    },
    notIncluded: "scriptwriting, voice-over, stock footage and music licences, thumbnails",
  },
  other: {
    label: "Other", na: [], override: {
      scope: {
        desc: "what is in and out of scope",
        options: ["Core task only", "Include extras"],
        question: q(
          ["What exactly is included in this job, and is there anything you would like me to leave out?",
            "Shall we keep this to the core task you described, and quote any extras separately?"],
          ["What exactly should I include, and anything to leave out?",
            "Shall I stick to the core task, and quote extras separately?"],
          ["Exactly kya kya karna hai, aur kya nahi?",
            "Sirf main kaam, extras alag se quote karun. Theek hai?"]),
      },
      pages: {
        name: "Deliverables", desc: "what exactly gets delivered",
        options: ["One deliverable", "A short written list of deliverables"],
        question: q(
          ["What exactly should be delivered at the end?",
            "Shall we agree a short written list of deliverables before I start?"],
          ["What exactly should I deliver at the end?",
            "Shall we agree a short list of deliverables before I start?"],
          ["End mein exactly kya deliver karna hai?",
            "Shuru karne se pehle deliverables ki chhoti list tay kar lein?"]),
      },
      done: {
        desc: "what you need at the end to call it finished",
        options: ["Final files delivered and approved", "Approved in one review call"],
        question: q(
          ["What do you need at the end to consider the job finished?",
            "Shall we treat the job as done when you approve the final delivery in writing?"],
          ["What counts as done for you?",
            "Shall we call it done once you approve the final delivery in writing?"],
          ["Aapke liye done kab maana jaye?",
            "Final delivery aap likh ke approve kar do, tab done. Theek hai?"]),
      },
    },
    notIncluded: "anything not listed above",
  },
};

// Checked in this order; the first match wins.
const RULES: [ProjectType, RegExp][] = [
  ["landing", /\b(landing page|one[- ]page(?:r| site)?|single[- ]page)\b/i],
  ["video", /\b(video edit\w*|video editor|editing (?:videos?|reels?|vlogs?)|reels?|youtube|shorts|vlogs?|premiere pro|after effects|davinci|capcut|footage)\b/i],
  ["design", /\b(ui\s*\/?\s*ux|figma|wireframes?)\b/i],
  ["app", /\b(app|apps|android|ios|iphone|mobile application|web app)\b/i],
  ["branding", /\b(logo|branding|brand identity|visiting card|business card)\b/i],
  ["content", /\b(website copy|copy ?writ\w*|writer|blog ?posts?|blogs|articles?|captions?|scripts?|ghostwrit\w*)\b/i],
  ["website", /\b(website|web ?site|site|web ?page|wordpress|shopify|e-?commerce|online store)\b/i],
];

// A logo job that also mentions a real site ("a website with our logo") is a website job.
const SITE_JOB = /\b(website|web ?site|online store|shopify|e-?commerce|landing page|\d+\s?page site)\b/i;

/** Guesses the project type from the client's message. Defaults to "website". */
export function detectProjectType(message: string): ProjectType {
  const text = `${message} ${jobWords(message)}`;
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
