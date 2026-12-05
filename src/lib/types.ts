// The shared contract between the engine (lib/engine, lib/ai, api) and the screens (components).
// Both sides code against these types only. Spec: BriefReady_Round2_Spec.html, section 7.

export type Label = "confirmed" | "unclear" | "missing";
export type Priority = "P1" | "P2" | "P3";
/** Where a confirmed fact came from. "user" = the freelancer filled it in ("Confirmed by you"). */
export type Source = "client" | "reply" | "user";

/** The 11 decisions every brief needs (the "Missing" checklist). */
export type SlotId =
  | "scope"
  | "content"
  | "pages"
  | "done"
  | "revisions"
  | "deadline"
  | "approver"
  | "budget"
  | "brand"
  | "hosting"
  | "maintenance";

export type Quote = {
  text: string; // exactly as it appears in the source text
  start: number; // character offsets into the source text
  end: number;
  source: Source;
};

export type Item = {
  id: string;
  slot: SlotId | null; // null = a fact that isn't one of the 11 decisions (e.g. "a website")
  claim: string; // the brief line, e.g. "A website"
  label: Label; // set by code, never by the AI
  quote?: Quote;
  vagueWords?: string[]; // e.g. ["modern", "jaldi"]
  why?: string; // e.g. "no date given"
  priority?: Priority; // open (unclear / missing) items only
};

export type Question = {
  slot: SlotId;
  priority: Priority;
  text: { en: string; hi: string };
  options: string[]; // tap-to-answer chips, ranges for money and time
  included: boolean; // ticked to send
  aboutQuote?: string; // the client's words this question is about
  wordedBy: "template" | "gemini" | "claude";
};

export type Review = {
  request: string; // the client's words, untouched (after masking phones/emails)
  items: Item[];
  dropped: { claim: string; quote: string }[]; // AI claims that failed the quote check
  notUsed: string[]; // meaningful phrases no item used (shown, never silently dropped)
  questions: Question[]; // P1 first, at most 5 included
  risk: { p1Open: number; level: "high" | "medium" | "ready" };
  mode: "claude" | "gemini" | "rules-only"; // shown in the top bar
  log: { at: string; question: string; answer?: string }[];
};
