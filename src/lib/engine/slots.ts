// The 11-decision checklist: one row per decision every project brief needs.
// Priority comes from a fixed Rework impact × Quoting urgency table (ITIL-style), not from the AI.
// Every question has 3 tones (Improvement 3) and an open + a suggested-default wording (Improvement 2).
// Project types (projectTypes.ts) can rename a slot, change its chips and wording, or hide it.

import type { Priority, QuestionStyle, SlotId, Tone } from "@/lib/types";

export type QuestionText = Record<Tone, Record<QuestionStyle, string>>;

export type Slot = {
  id: SlotId;
  name: string; // shown as the line's label
  priority: Priority;
  desc: string; // inside "[TO BE CONFIRMED — …]"
  options: string[]; // tap-to-answer chips
  question: QuestionText;
};

/** Plain words shown on screen instead of P-codes. */
export const PLAIN_PRIORITY: Record<Priority, string> = {
  P1: "Ask before quoting",
  P2: "Ask before starting",
  P3: "Before launch",
};

const q = (
  formal: [string, string],
  whatsapp: [string, string],
  hinglish: [string, string],
): QuestionText => ({
  formal: { open: formal[0], withDefault: formal[1] },
  whatsapp: { open: whatsapp[0], withDefault: whatsapp[1] },
  hinglish: { open: hinglish[0], withDefault: hinglish[1] },
});

export const SLOTS: Slot[] = [
  {
    id: "scope", name: "What's included", priority: "P1",
    desc: "what is in and out of scope",
    options: ["No SEO or blog in phase 1", "Include basic SEO"],
    question: q(
      ["Which items should be excluded from phase 1 (for example SEO, a blog or moving existing content)?",
        "Shall we keep SEO, a blog and content migration out of phase 1, and quote them separately if needed?"],
      ["To avoid surprises, what should be left out of phase 1? (e.g. SEO, blog, moving old content)",
        "Shall I keep SEO, blog and moving old content out of phase 1? We can add them later."],
      ["Phase 1 mein kya nahi chahiye, jaise SEO, blog ya purana content shift karna?",
        "SEO, blog aur purana content shift karna phase 1 mein nahi rakhte, baad mein add kar sakte hain. Theek hai?"]),
  },
  {
    id: "content", name: "Text and photos", priority: "P1",
    desc: "who writes the text and sends photos, and by when",
    options: ["You send text + photos", "I write the text (extra)"],
    question: q(
      ["Will you provide the final text and photos, or would you like me to quote for writing them?",
        "Shall we assume you will provide the final text and photos before design starts?"],
      ["Will you send the final text and photos, or should I quote for writing them?",
        "Shall I assume you'll send the text and photos before I start design?"],
      ["Text aur photos aap bhejoge, ya main likh doon (extra charge)?",
        "Text aur photos aap design shuru hone se pehle bhej doge, theek hai?"]),
  },
  {
    id: "pages", name: "Pages and features", priority: "P1",
    desc: "page count, and payments, booking or login",
    options: ["5 pages + contact form", "1-page site", "Online shop"],
    question: q(
      ["How many pages do you need, and does the site need payments, booking or a login?",
        "Shall we plan for 5 pages (Home, About, Services, Work, Contact) with a contact form, and no payments or login?"],
      ["How many pages do you need? Any payments, booking or login?",
        "Shall we go with 5 pages (Home, About, Services, Work, Contact) + a contact form? Payments or login would change the quote."],
      ["Kitne pages chahiye? Payment, booking ya login bhi chahiye?",
        "5 pages (Home, About, Services, Work, Contact) + contact form chalega? Payment ya login ho toh quote badlega."]),
  },
  {
    id: "done", name: 'What "done" means', priority: "P1",
    desc: "what must work for you to sign off",
    options: ["Live on your domain, tested on phone", "Design approved only"],
    question: q(
      ["What must be live and working for you to sign off on phase 1?",
        "Shall we treat phase 1 as complete once the site is live on your domain and tested on mobile?"],
      ["What needs to be live and working for you to sign off phase 1?",
        "Shall we call phase 1 done once it's live on your domain and works on phones?"],
      ["Kya live aur working hona chahiye taaki aap phase 1 sign off kar sako?",
        "Site aapke domain pe live aur phone pe sahi chal rahi ho, tab phase 1 done maanein?"]),
  },
  {
    id: "revisions", name: "Revision rounds", priority: "P1",
    desc: "how many rounds of changes",
    options: ["2 rounds of changes", "3 rounds of changes"],
    question: q(
      ["How many rounds of revisions would you expect?",
        "Would two rounds of revisions per stage work, with further rounds quoted separately?"],
      ["How many rounds of changes do you expect?",
        "Do 2 rounds of changes work? Extra rounds quoted separately."],
      ["Kitne rounds of changes chahiye honge?",
        "2 rounds of changes theek hai? Usse zyada alag se charge hoga."]),
  },
  {
    id: "deadline", name: "Deadline", priority: "P2",
    desc: "launch date, and whether it is tied to an event",
    options: ["Within 2 weeks", "Within a month", "Fixed event date"],
    question: q(
      ["What is your target launch date, and is it tied to a fixed event?",
        "Shall we aim to launch within four weeks of receiving your content, unless there is a fixed event date?"],
      ["What date should it go live? Is that a real deadline (an event) or a nice-to-have?",
        "Shall we aim for about 4 weeks after I get your content? Tell me if there's a fixed event date."],
      ["Kis date tak live chahiye? Koi fixed event hai ya thoda flexible chalega?",
        "Content milne ke 4 hafte baad live karein? Koi fixed event date ho toh batao."]),
  },
  {
    id: "approver", name: "Final approval", priority: "P2",
    desc: "who signs off",
    options: ["You sign off alone", "A partner reviews too"],
    question: q(
      ["Who will give final approval, and does anyone else need to review the work first?",
        "Shall we assume you will give final approval, with no other reviewers?"],
      ["Who gives final approval? Anyone else who needs to review first?",
        "Shall I assume you're the one who signs off, with no one else reviewing?"],
      ["Final approval kaun dega? Kisi aur ko bhi dikhana hai pehle?",
        "Final approval aap hi doge na, aur koi review nahi karega?"]),
  },
  {
    id: "budget", name: "Budget", priority: "P2",
    desc: "budget range",
    options: ["under ₹25k", "₹25–60k", "₹60k+"],
    question: q(
      ["What budget range are you working with?",
        "Which budget range suits you: under ₹25,000, ₹25,000–60,000, or above ₹60,000?"],
      ["What budget range are you working with?",
        "Which range works: under ₹25k, ₹25–60k, or ₹60k+?"],
      ["Budget kitna socha hai?",
        "Budget range kya hai: ₹25k se kam, ₹25–60k, ya ₹60k+?"]),
  },
  {
    id: "brand", name: "Logo and look", priority: "P2",
    desc: "logo, colours, 2 sites you like and 1 you don't",
    options: ["Logo + colours ready", "Need a logo too", "Will share 2 sites I like"],
    question: q(
      ["Do you have a logo and brand colours, and could you share some websites whose style you like?",
        "Could you share your logo and colours, plus two sites you like and one you don't, so we can define the look?"],
      ["Do you have a logo and colours? Any sites whose style you like?",
        "Could you share your logo + colours, and 2 sites you like and 1 you don't?"],
      ["Logo aur colours ready hain? Koi websites pasand hain jaisi chahiye?",
        "Logo aur colours bhej do, aur 2 websites jo pasand hain aur 1 jo nahi."]),
  },
  {
    id: "hosting", name: "Domain and hosting", priority: "P3",
    desc: "domain and hosting owner",
    options: ["Already own domain + hosting", "Need help buying them"],
    question: q(
      ["Do you already own a domain and hosting?",
        "Shall we assume you already own the domain and hosting, and I will set them up?"],
      ["Do you already own a domain and hosting?",
        "Shall I assume you already have the domain + hosting and I'll set it up?"],
      ["Domain aur hosting already hai, ya lena padega?",
        "Domain aur hosting aapke paas hai na? Setup main kar dunga."]),
  },
  {
    id: "maintenance", name: "After launch", priority: "P3",
    desc: "who updates the site after launch",
    options: ["You'll update it yourself", "Monthly maintenance plan"],
    question: q(
      ["Who will update the content after launch?",
        "Shall we assume your team will update content after launch, with a maintenance plan available if needed?"],
      ["Who'll update the content after launch?",
        "Shall I assume your team updates content after launch? I can offer a monthly plan if you want."],
      ["Launch ke baad content kaun update karega?",
        "Launch ke baad updates aap khud karoge na? Chaho toh monthly plan bhi hai."]),
  },
];

export const SLOT_BY_ID: Record<SlotId, Slot> = Object.fromEntries(
  SLOTS.map((s) => [s.id, s]),
) as Record<SlotId, Slot>;

export { q as questionText };
