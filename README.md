# BriefReady

**Paste a messy client request. See what the client actually said, what they left open, and the 3–5 questions that change the quote.**

BriefReady is a brief checker for freelancers. Every point is labelled **Confirmed**, **Unclear** or **Missing**, and nothing counts as Confirmed unless its exact words are found in the client's message. The AI reads and proposes; plain code checks every quote and sets every label.

- Live link: _coming soon_
- Team TVA (Tech Variant Authority): Jaiwardhan Joshi, Naman Chandak

## Architecture

![BriefReady architecture](docs/architecture.png)

- **Browser:** masks phone numbers and emails, runs the rules engine instantly, shows the two-pane workspace and the WhatsApp readback.
- **Server (`/api/review`):** length cap, saved results for the demo samples, Claude (Sonnet 5.5) proposes facts with exact quotes, then the rules engine has the final say. If Claude is off or fails, the answer is a rules-only review. Cost is guarded by the Anthropic spending cap; the client's text is never logged or stored.
- **No database.** Nothing about the client's message is stored on the server.

## Run locally

```bash
cp .env.example .env.local   # add your Claude key (optional: without it, rules-only)
npm install
npm run dev                  # http://localhost:3000
npm test                     # unit tests
npm run typecheck
```

## Folders

| Folder | What | Owner |
| --- | --- | --- |
| `src/lib/types.ts` | Shared data contract | Jaiwardhan |
| `src/lib/engine/` | Rules engine: normalise, match, vague words, checklist, priority, questions, readback | Jaiwardhan |
| `src/lib/ai/` | Claude extractor, prompt + examples, Zod schema, saved demo results | Jaiwardhan |
| `src/app/api/review/` + `src/lib/api/` | Server route: input checks, Claude call, quote gate, rules-only fallback | Jaiwardhan |
| `src/components/` | Two-pane workspace, chips, risk meter, questions, copy, reply box | Naman |
| `src/lib/privacy/` | Phone and email masking before any AI call | Naman |
| `tests/` | Vitest unit tests, trap test, accuracy script | Naman |
| `testset/` | Public posts, synthetic cases (separate), answer keys | Jaiwardhan |

## Progress against the Round 1 plan

_To be filled in with each promise and its final status before submission._

## Disclosures

- **AI assistance:** Claude (Anthropic) is used as a coding assistant and as the product's language model (Claude Sonnet 5.5). Question wording comes from fixed templates, not AI. Gemini (Google) was used only for desk research (pattern analysis behind the synthetic test set); it is not part of the product. Significant AI-generated code is noted in commits and here.
- **Prior work:** team members have worked on earlier projects involving AI text extraction. BriefReady reuses ideas only; any helper code copied from earlier work will be listed here as prior code.
- **Open source:** Next.js, React, Tailwind CSS, Zod and Vitest, used under their licences.

Not legal advice: briefs are drafts for discussion with the client.
