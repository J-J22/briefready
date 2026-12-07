// The shared contract between the engine (lib/engine, lib/ai, api) and the screens (components).
// Both sides code against these types only. Changes are proposed on docs/agents/BOARD.md first.

export type Label = "confirmed" | "unclear" | "missing";
export type Priority = "P1" | "P2" | "P3";
/** Where a fact's words came from. "user" = the freelancer filled it in ("Confirmed by you"). */
export type Source = "client" | "reply" | "user";
/** Who produced an item: shown as a small tag so people see "AI proposes, code decides". */
export type By = "ai" | "code" | "user";

/** Question wording styles (Improvement 3). */
export type Tone = "formal" | "whatsapp" | "hinglish";
/** Open question, or one that proposes a sensible default (Improvement 2). */
export type QuestionStyle = "open" | "withDefault";

/** Common freelance jobs; decides which decisions apply and the "Not included" line. */
export type ProjectType = "website" | "landing" | "app" | "branding" | "design" | "content" | "video" | "other";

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
  start: number; // character offsets into the source text (-1 when source is "user")
  end: number;
  source: Source;
  reply?: number; // when source is "reply": index into Review.replies
};

export type Item = {
  id: string;
  slot: SlotId | null; // null = a fact that isn't one of the 11 decisions (e.g. "a website")
  claim: string; // the brief line, e.g. "A website"
  label: Label; // set by code, never by the AI
  by: By; // who produced it (the label is still decided by code)
  quote?: Quote;
  vagueWords?: string[]; // e.g. ["modern", "jaldi"]
  why?: string; // e.g. "no date given"
  priority?: Priority; // open (unclear / missing) items only
};

export type Question = {
  slot: SlotId;
  priority: Priority;
  text: Record<Tone, Record<QuestionStyle, string>>;
  options: string[]; // tap-to-answer chips, ranges for money and time
  reason: { en: string; hi: string }; // "why I'm asking": shown under the question, optional in the readback
  included: boolean; // ticked to send
  aboutQuote?: string; // the client's words this question is about
  wordedBy: "template" | "claude";
};

export type Review = {
  request: string; // the client's words after masking phones/emails; the left pane shows this
  replies: string[]; // client replies pasted later (Pass 2, 3, …), masked the same way
  projectType: ProjectType;
  notIncluded: string; // "Not included unless you say so" line for this project type
  items: Item[];
  dropped: { claim: string; quote: string }[]; // AI claims that failed the quote check
  notUsed: string[]; // meaningful phrases no item used (shown, never silently dropped)
  questions: Question[]; // P1 first, at most 5
  risk: { p1Open: number; level: "high" | "medium" | "ready" };
  mode: "claude" | "rules-only"; // shown in the top bar
  log: { at: string; question: string; answer?: string }[];
  origin?: "message" | "call"; // "call" = transcribed audio: facts are "said on the call"
};

// ---------- A. Scope card and lock ----------

export type ScopeCard = {
  project: string; // e.g. "A website for a cafe" (or the project type when nothing was stated)
  projectType: ProjectType;
  deliverables: { claim: string; quote?: Quote; by: By }[]; // settled facts other than the fields below
  alsoAgreed: { claim: string; quote?: Quote; by: By }[]; // settled terms that aren't deliverables: content, brand, hosting, maintenance
  notIncluded: string[];
  revisions: string | null; // null = still to be confirmed
  approver: string | null;
  deadline: string | null;
  budget: string | null;
  open: { slot: SlotId; name: string; priority: Priority }[]; // decisions still to confirm
};

export type LockedScope = {
  id: string;
  lockedAt: string; // ISO time
  request: string; // the original (masked) message the quotes point into
  card: ScopeCard;
  items: Item[]; // confirmed items at lock time (with their quotes)
  revisionsAllowed: number | null; // parsed from the revisions line ("2 rounds" → 2)
  revisionsUsed: number;
};

// ---------- B. Change check ----------

export type ChangeVerdict = "in-scope" | "new-work" | "unclear";

export type ChangeItem = {
  ask: Quote; // the new ask, quoted from the new message (source "reply")
  claim: string; // the ask in plain words, e.g. "Online ordering with Razorpay"
  kind: "addition" | "change" | "clarification";
  verdict: ChangeVerdict;
  agreed?: { claim: string; quote?: Quote }; // what the locked scope says about it
  why: string;
  by: By;
};

export type ChangeCheck = {
  ask: string; // the new message (masked)
  items: ChangeItem[];
  verdict: ChangeVerdict; // overall: new-work if any item is new work
  dropped: { claim: string; quote: string }[];
  mode: "claude" | "rules-only";
};
