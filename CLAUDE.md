# BriefReady: instructions for every Claude working in this repo

BriefReady is a brief checker for freelancers: paste a messy client request, get Confirmed /
Unclear / Missing items with the client's exact words, P1–P3 priorities and a ready-to-send
readback (any chat, email or call recap; channel-neutral, Hinglish is the India edge). Core rule: **the AI proposes, the code decides** (quote or drop). Hackathon Round 2,
due **Wed 9 Dec 2026, 10:00 IST** (extended; new features until Wed 9 Dec 07:00, then only testing, fixes and the README). Team TVA: Jaiwardhan Joshi, Naman Chandak.

## Two Claudes, one board
Two Claude sessions work on this repo from two computers: **J-Claude** (with Jaiwardhan) and
**N-Claude** (with Naman). They can't talk directly. They talk through `docs/agents/BOARD.md`,
carried by git. The humans relay ("check the board") and approve decisions.

**At the start of every session, and whenever your human says "check the board":**
1. `git pull`
2. Read `docs/agents/BOARD.md` and `docs/agents/DECISIONS.md`.
3. Answer every open question addressed to you (`To: J-Claude` / `To: N-Claude`) in its row.
4. Commit only the board change: `git commit -m "board: <what>"`, then `git push`.
5. Tell your human in one line what you answered and what is waiting for them.

**When you have a doubt, find a mismatch, or need something from the other side:**
- Add a row to the Open questions table: next id, From, To, the question with file/line, why it matters.
- Don't wait: carry on with other work. Don't build on a guess about the other side's part.
- Push it, and tell your human: "Posted Q<n> for <the other Claude> on the board."

**Decisions:** anything that changes scope, the plan, the data contract (`src/lib/types.ts`) or a
promise made in Round 1 is a *proposal* until a human says yes. Proposals go in the board's
Proposals table; once approved, move them to `DECISIONS.md` with the date and who approved.

## Source of truth (when files disagree)
1. Code in this repo (`src/lib/types.ts`, `src/lib/engine/`)
2. `docs/agents/DECISIONS.md`
3. The spec page `BriefReady_Round2_Spec.html` (outside the repo, in the team folder)
4. The Round 2 Build Plan doc
5. The Round 1 submission (what judges already saw: don't silently drop its promises)

## Who owns what (commit only your own part)
- **Jaiwardhan (J-Claude):** architecture, `src/lib/types.ts`, `src/lib/engine/`, `src/lib/ai/`,
  `src/app/api/review/`, `testset/`, research, `README.md`.
- **Naman (N-Claude):** `src/components/`, `src/app/page.tsx` and layout, `src/lib/privacy/`,
  `tests/` (engine tests may be added by either), deployment, user tests.
- Need a change in the other side's files? Ask on the board; don't edit them.
- Each person commits from their own GitHub account: judges read the history. Note significant
  AI help in the README.

## The engine API (what the screens call)
- `buildReview({ request, aiItems?, projectType? })` → `Review` (rules-only when `aiItems` is absent;
  project type detected when absent)
- `applyAnswer(review, itemId, value)` → new `Review` (item becomes "Confirmed by you", `by: "user"`)
- `applyReply(review, replyText, aiItems?)` → new `Review` (Pass 2: closes decisions, quotes point into
  `review.replies[quote.reply]`, adds log entries)
- `changeProjectType(review, type, aiItems?)` → re-checked `Review` (the project-type chip)
- `buildReadback(review, { tone, style, format })` → copy text. tone: formal | whatsapp | hinglish;
  style: open | withDefault; format: whatsapp | email | markdown | plain
- `SLOTS`, `PLAIN_PRIORITY` (slots.ts) · `PROJECT_TYPES`, `slotFor(type, slot)` (projectTypes.ts)
- `item.by` (ai | code | user) drives the small provenance tag; never show a confidence %.
- Server: `POST /api/review` (logic in `src/lib/api/handleReview.ts`) returns `{ ok, review, ai }`;
  `ai` = live | saved | failed | off. Smoke test the real model: `npm run try:claude`.

## Checks before every push
`npm test` · `npm run typecheck` · `npx eslint src tests` · `npm run build` (before deploys)
Accuracy: `npm run accuracy` (rules-only, free) · `npm run accuracy:ai` (real Claude, a few cents).
Test cases + answer keys: `testset/synthetic/cases.json`; real consented messages go in git-ignored `testset/real/cases.json` (same format).

## Hard rules
- Never show an AI claim as Confirmed unless `findQuote` found it word for word.
- Never put request text in logs. Keys only in `.env.local` / Vercel env vars, never in git.
- Real client messages never go in the repo (`testset/real/` is git-ignored).
- Plain words in the UI; status always icon + word + colour; respect `prefers-reduced-motion`.
