// The 11-decision checklist: one row per decision every project brief needs.
// Priority comes from a fixed Rework impact × Quoting urgency table (ITIL-style), not from the AI.
// Wording and chips match the spec's clickable POC (BriefReady_Round2_Spec.html).

import type { Priority, SlotId } from "@/lib/types";

export type Slot = {
  id: SlotId;
  name: string; // shown as the line's label
  priority: Priority;
  desc: string; // inside "[TO BE CONFIRMED — …]"
  options: string[]; // tap-to-answer chips
  question: { en: string; hi: string }; // template wording (Gemini may reword later)
};

/** Plain words shown on screen instead of P-codes. */
export const PLAIN_PRIORITY: Record<Priority, string> = {
  P1: "Ask before quoting",
  P2: "Ask before starting",
  P3: "Before launch",
};

export const SLOTS: Slot[] = [
  {
    id: "scope", name: "What's included", priority: "P1",
    desc: "what is in and out of scope",
    options: ["No SEO or blog in phase 1", "Include basic SEO"],
    question: {
      en: "To avoid surprises, what should be left out of phase 1 (e.g. SEO, blog, moving old content)?",
      hi: "Phase 1 mein kya nahi chahiye, jaise SEO, blog ya purana content shift karna?",
    },
  },
  {
    id: "content", name: "Text and photos", priority: "P1",
    desc: "who writes the text and sends photos, and by when",
    options: ["You send text + photos", "I write the text (extra)"],
    question: {
      en: "Will you send the final text and photos, or should I quote for writing them?",
      hi: "Text aur photos aap bhejoge, ya main likh doon (extra charge)?",
    },
  },
  {
    id: "pages", name: "Pages and features", priority: "P1",
    desc: "page count, and payments, booking or login",
    options: ["5 pages + contact form", "1-page site", "Online shop"],
    question: {
      en: "Shall we assume 5 pages (Home, About, Services, Work, Contact) with a contact form, or do you need payments, booking or login?",
      hi: "5 pages (Home, About, Services, Work, Contact) + contact form chalega, ya payment, booking ya login bhi chahiye?",
    },
  },
  {
    id: "done", name: 'What "done" means', priority: "P1",
    desc: "what must work for you to sign off",
    options: ["Live on your domain, tested on phone", "Design approved only"],
    question: {
      en: "What must be live and working for you to sign off phase 1?",
      hi: "Kya live aur working hona chahiye taaki aap phase 1 sign off kar sako?",
    },
  },
  {
    id: "revisions", name: "Revision rounds", priority: "P1",
    desc: "how many rounds of changes",
    options: ["2 rounds of changes", "3 rounds of changes"],
    question: {
      en: "Do 2 rounds of changes work, with extra rounds quoted separately?",
      hi: "2 rounds of changes theek hai? Usse zyada alag se charge hoga.",
    },
  },
  {
    id: "deadline", name: "Deadline", priority: "P2",
    desc: "launch date, and whether it is tied to an event",
    options: ["Within 2 weeks", "Within a month", "Fixed event date"],
    question: {
      en: "What date should it go live? Is that a real deadline (an event) or a nice-to-have?",
      hi: "Kis date tak live chahiye? Koi fixed event hai ya thoda flexible chalega?",
    },
  },
  {
    id: "approver", name: "Final approval", priority: "P2",
    desc: "who signs off",
    options: ["You sign off alone", "A partner reviews too"],
    question: {
      en: "Who gives final approval, and does anyone else need to review first?",
      hi: "Final approval kaun dega? Kisi aur ko bhi dikhana hai pehle?",
    },
  },
  {
    id: "budget", name: "Budget", priority: "P2",
    desc: "budget range",
    options: ["under ₹25k", "₹25–60k", "₹60k+"],
    question: {
      en: "Which budget range works: under ₹25k, ₹25–60k, or ₹60k+?",
      hi: "Budget range kya hai: ₹25k se kam, ₹25–60k, ya ₹60k+?",
    },
  },
  {
    id: "brand", name: "Logo and look", priority: "P2",
    desc: "logo, colours, 2 sites you like and 1 you don't",
    options: ["Logo + colours ready", "Need a logo too", "Will share 2 sites I like"],
    question: {
      en: "Do you have a logo and colours? Could you share 2 sites you like and 1 you don't?",
      hi: "Logo aur colours ready hain? 2 websites bhejo jo pasand hain aur 1 jo nahi.",
    },
  },
  {
    id: "hosting", name: "Domain and hosting", priority: "P3",
    desc: "domain and hosting owner",
    options: ["Already own domain + hosting", "Need help buying them"],
    question: {
      en: "Do you already own a domain and hosting?",
      hi: "Domain aur hosting already hai, ya lena padega?",
    },
  },
  {
    id: "maintenance", name: "After launch", priority: "P3",
    desc: "who updates the site after launch",
    options: ["You'll update it yourself", "Monthly maintenance plan"],
    question: {
      en: "Will your team update content after launch, or do you want a maintenance plan?",
      hi: "Launch ke baad updates aap khud karoge, ya maintenance plan chahiye?",
    },
  },
];

export const SLOT_BY_ID: Record<SlotId, Slot> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
) as Record<SlotId, Slot>;
