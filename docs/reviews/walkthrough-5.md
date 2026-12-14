# Chrome walkthrough 5

> **Follow-up, 14 Dec, about 21:20 IST.** The findings are kept as written.
> - **Item 1:** `2a35a09` went live between 21:02 and 21:04, so this was most likely seen just before. At 21:04 a demo session from 20:50 was signed out on the live site, as intended.
> - **Items 2 and 3** are fixed in code: an accepted proposal's cover says "Accepted 6 Nov 2026", and "Deals" lands on its section on phones, opened directly or tapped in the menu.
> - **Item 4:** "Also agreed" shows the client's words, and the sign-in page has the site's fonts and dark look. The customiser's Live status also shows how late a payment is (left over from walkthrough 4).

Live site: https://briefready-indol.vercel.app, tested 14 Dec 2026, about 21:05–21:30 IST, after `2a35a09` (Walkthrough 4 fixes) was live.
It reran the Round 3 judge path and rechecked every walkthrough 4 item, by Claude in Chrome.
Desktop about 1366×591. Phone width was tested in 390 px same-origin frames.
I didn't press It's paid, Mark received, Delivered again, Issue invoice, Accept or Pay, and didn't sign in with an email.
I did press Sign out once, on the demo account, to get a fresh demo copy (see item 1).

## Summary

Every walkthrough 4 finding is fixed on a fresh demo copy. The candle-shop proposal now has the real scope and Farah's exact words.
Nothing serious is left. The items below are small.

## Walkthrough 4 items, rechecked

| # | Item | Now |
| --- | --- | --- |
| 1 | Candle-shop proposal was the cafe copy, with a made-up quote | **Fixed** (fresh copy `dqq7ktdt`). Details are below the table |
| 2 | /check didn't answer SEO | **Fixed.** Question 1: "…You also mentioned SEO: should I include the basics in this quote, or price it separately?" |
| 3 | Interest rate in the text didn't match the amount | **Fixed / consistent.** "About ₹51 … (now 18.75% a year)": 18.75% × ₹10,000 × 10/365 ≈ ₹51 |
| 4 | "Proof" highlighted in the new section | **Fixed.** The header has a "Deals" item (desktop and the phone menu), and it's highlighted at `#after` |
| 4 | Placeholder Udyam number | **Fixed.** "UDYAM-MH-00-1234567" |
| – | All demo deals ₹20,000 | **Fixed.** ₹20,000 · ₹25,000 · ₹23,000 · ₹12,000 · ₹16,500. The totals read ₹18,250 received, ₹33,250 to come, ₹10,000 late |
| – | Invoice | **Still good.** It shows "Overdue: this was due on 4 Dec 2026 · How to pay: UPI: asha@okhdfc · Udyam registration…" and has "← Your deals" |
| – | React error #418 | **Not seen.** No console errors this run |

Details for item 1:
- Slide 2 quotes Farah word for word: "12 candles hain, har ek ki 3 photos chahiye" and "white background, and 4 styled ones for Instagram".
- The price is "36 product photos on white ₹14,400 · 4 styled photos ₹5,600".
- "Not included" is "models, video, printing".
- There's no website mockup now; the deck has 6 slides.
- Clause 2 lists the photos, and the Hindi version matches.

## New findings, ranked from most to least serious

### 1. An older demo session still opens the old demo copy
- **Page:** home → "Open the demo account" → /dashboard
- **Did:** opened the demo from the home page in the same browser that used it in walkthrough 4.
- **Saw:** the old copy again: deal `mv8sc45p`, all ₹20,000, and the cafe-copy proposal with the made-up "5 pages + contact form" quote. Only after Sign out → "Try the demo account" did I get a new copy (`dqq7ktdt`).
- **Expected:** `2a35a09` says older copies are signed out (`sessionAccount` returns null for a `demo-` id without `v2-`). Either this session wasn't caught, or the page came from the browser's cache.
- **Who it affects:** only people who opened the demo before tonight's deploy (us and any testers), not new judges.
- Status: already fixed by `2a35a09`

### 2. The accepted proposal's cover shows a validity date a month in the past
- **Page:** `/p/dqq7ktdt`, cover slide (desktop and phone)
- **Saw:** "Valid until 14 Nov 2026" next to the price. The proposal was accepted on 6 Nov, and today is 14 Dec.
- **Expected:** once accepted, show "Accepted 6 Nov" instead of the validity, or hide it. A judge sees an expired-looking quote on the deal they're sent to.
- Status: fixed in code

### 3. On phones, the home page's "Deals" link lands about 1,500 px too early
- **Page:** `/#after` at 390 px
- **Saw:** the page stopped at y = 1,860 ("Proof by quote" section); the `#after` section starts at y = 3,348.
- **Likely cause:** the live example above it grows after the jump.
- **Not checked:** whether tapping "Deals" in the phone menu (rather than loading `/#after`) has the same problem.
- Status: fixed in code

### 4. Smaller things
- **"Also agreed: Farah sends the candles by courier"** shows no quote, though the demo data has one ("I will courier the candles to you"). The other items on that slide do show quotes. Farah's "2 weeks is fine, 2 rounds of changes ok" isn't shown on that slide either.
- **`/login` is still light with a system font** under the dark header. Judges skip it, because the home page's demo buttons go straight to the dashboard.
- **Phone (390 px):** the home page, the deal page and the proposal fit with no sideways scroll. The phone menu lists See it work, Proof, Deals, FAQ, Check a message and Your deals.
- "WhatsApp" appears nowhere.

## What I couldn't test
- Signing in with an email.
- It's paid, Mark received, Delivered again, Issue invoice, Accept and Pay.
- Saving a look in the customiser.
- The call-recording upload.
