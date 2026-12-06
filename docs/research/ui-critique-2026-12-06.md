# UI critique of ui-v3 (6 Dec 2026)

Reviewed by J-Claude on Naman's branch `ui-v3` (commit 6bd13b4), built and run locally at 1440 px and 390 px.
Screenshots: team folder `research/ui-v3-preview-2026-12-06/` (01–06). Jaiwardhan's brief: the landing page is good,
but the product should have its own page so nothing feels compact, and the words should be as restrained as
Briefance's (without copying its look).

## Overall
The visual quality is high and the core idea (proof by quote) is shown better than any competitor we've seen.
The biggest opportunity is **less**: the page says the same thing five times, and the product lives inside a
pop-up on a marketing page instead of on its own screen.

## By the numbers
- **971 words** on the landing page, **10 sections**, **65 clickable elements**.
- The Hinglish cafe example appears **6 times** (hero widget, "Sound familiar", How it works, Proof, Features, Before/after).
- The product (Full brief) is a dialog with **~300 words** of UI, reachable only from the landing page; it has no URL of its own.

## Usability
| Finding | Severity | Recommendation |
| --- | --- | --- |
| The hero is a full screen with no input; the checker starts below the fold ("Scroll to try it") | 🔴 Critical for the 60-second judge path | Put the paste box and sample chips in the hero, or make "Check a message" go straight to `/check` |
| The product is a pop-up over a marketing page: no URL, can't be bookmarked or shared, Back doesn't behave like an app | 🔴 | Give it its own page, `/check` (see below) |
| Sample tabs (Hinglish cafe / One-liner / Logo request) sit inside the Full brief, mixing demo controls into the working tool | 🟡 | Keep samples on the landing page and as one small "Try a sample" menu on `/check` |
| "2 of 11 settled" while the brief shows 3 Confirmed lines ("The project" isn't one of the 11 decisions) | 🟡 | Say "2 of 11 decisions settled", or don't count the project line visually with the decisions |
| Phone: the message box clips the text mid-line and the "127 / 4,000" counter wraps onto two lines | 🟡 | Let the box grow with its text on phones; keep the counter on one line (or hide it until 3,500+) |
| Desktop Full brief: the left pane is mostly empty below the client's message | 🟢 | Use it for the reply box and the readback preview, so the right side is just the brief |

## Words ("junky text")
Briefance's strength is that each screen has one job and few words. Ours repeats itself:
- **Cut whole sections that repeat the widget:** "How it works" (the widget already shows it), "Features" (four mini-demos of the same widget), "Before and after" (a third retelling of the cafe example). Keep **one** proof section.
- **Problem cards:** keep one line each, or fold them into a single sentence under the hero.
- **Headings that sell instead of tell:** "Everything a careful freelancer would ask", "Your next client message is already in WhatsApp". Prefer plain labels or drop them.
- **Target:** under ~350 words on the landing page, and under ~120 words of fixed UI text on `/check` (excluding the client's message and the brief itself).

## Proposed structure
1. **`/` (landing, short):** hero with the paste box + 3 sample chips · one proof section ("If the client didn't say it, it isn't in the brief", with the dropped claim) · three trust lines (No sign-up · Nothing stored · Hinglish ready) · 3–4 FAQ · footer. Pasting or tapping a sample sends you to `/check` with that message.
2. **`/check` (the product, full width, no marketing copy):** message box at the top · client's words left, brief right · questions + tone/style switches + "Add reasons" · Copy for WhatsApp · "Client replied?" · a **Recent** list (last 5, on this device only, with Clear). The Full brief dialog becomes this page; the same components, no new logic.
3. **No dashboard, no accounts:** keeps the "no sign-up, nothing stored" promise (decision logged 6 Dec).

## Visual hierarchy
- **What draws the eye first:** the huge "Quote the work. *Not the guess.*" — correct for a landing page, but it costs the whole first screen.
- **Reading flow on the landing page:** hero → widget → strip → problem → how → proof → features → before/after → privacy → FAQ → CTA. Too long for one message; after the proof section the page mostly repeats.
- **Emphasis:** the proof-by-quote section is the strongest part of the page and should sit right under the hero.

## Consistency
| Element | Issue | Recommendation |
| --- | --- | --- |
| Fonts | Jaiwardhan wants the family a little different (Q15) | Two options to pick from; keep the serif only for the client's words |
| The main heading appears twice in the page's text (likely an animation copy) | Screen readers read it twice | Hide the decorative copy with `aria-hidden="true"` |
| Status badges | Good: icon + word + colour everywhere | Keep |

## Accessibility
- **Contrast:** body text and badges look fine; check the small grey labels ("2 of 11 settled", "Phones and emails are hidden…") against 4.5:1.
- **Touch targets:** sample tabs and chips look comfortable on the phone.
- **Motion:** confirm every section shows its content with reduced motion and without scrolling (Q15).

## What works well
- Proof by quote is clear and visual: numbered highlights in the client's words, matching numbers on the brief lines.
- Honest labels: "Saved example", "AI found, code checked", "Found by code", a visible dropped claim.
- The full brief itself is clean: grouped Client said / Ask before quoting, plain words, one clear risk bar.
- It looks like a real product, not a hackathon page.

## Priority recommendations
1. **Make `/check` the product page** and point every "Check a message" / paste / sample there.
2. **Shorten the landing page** to hero + proof + trust + FAQ (under ~350 words); move the paste box into the hero.
3. **Fix the small things:** the settled count, the phone message box, the duplicate heading for screen readers, the fonts.
