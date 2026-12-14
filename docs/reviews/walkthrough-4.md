# Chrome walkthrough 4

> **Follow-up, 14 Dec, about 21:00 IST.** The status lines below are updated; the findings are kept as written.
> - **Item 1** came from a demo copy made before that day's update (a browser kept its copy for 7 days). In a new demo account, opened on the live site at 20:50, the proposal matches Farah's messages, and the five deals have different prices. Fixed in code: an older copy is no longer opened, so everyone gets the current deals.
> - **Items 2 and 3** are fixed in code: the reply asks about SEO directly, and the interest line names the rate it used.
> - **Item 4:** the menu has a "Deals" item, the sample Udyam number looks like a real one, and the customiser's Live status shows "Delivered". It still doesn't show the late balance there.

Live site: https://briefready-indol.vercel.app, tested 14 Dec 2026, about 20:15–20:45 IST (after the Q71 redeploy), by Claude in Chrome.
It reran the Round 3 judge prompt (`round3-chrome-dry-run.md`) and rechecked every item in `round3-dry-run-report.md`.
Desktop about 1366×591. Phone width was tested in 390 px same-origin frames.
As the prompt says, I didn't press Mark received, It's paid, Delivered again, Issue invoice, Accept or Pay, and didn't sign in with an email.
In the customiser I tried one look and didn't save.

## Summary

Most of the dry-run report is fixed, and the new dark dashboard is the most striking screen on the site.
One serious problem is left: **the client's proposal for the candle-shop deal is still the cafe-website copy**, and it now shows a made-up client quote.

## Dry-run items, rechecked

| # | Item | Now |
| --- | --- | --- |
| 1 | Candle-shop demo deal copied from a cafe website | **Half fixed.** The deal page (`/dashboard/mv8sc45p`) now has Farah's real messages ("12 candles hain, har ek ki 3 photos chahiye…"). The proposal `/p/mv8sc45p` (client view and the customiser preview) is unchanged: see new item 1 |
| 2 | Home page shows only the checker | **Fixed, but low on the page.** New section "From the first message to the last payment." with 4 cards (deals, payments and invoices, call recordings, ten Indian languages) and "Try the demo account". It starts about 2,600 px down, 4–5 screens in |
| 3 | /check skips what the client was vague about | **Mostly fixed.** Question 5 is now "Shall we aim for about 4 weeks after I get your content? Tell me if there's a fixed event date." The SEO question is still not answered (new item 2), and "modern look" is still under "Not asked" |
| 4 | Login, dashboard and invoice look like another product | **Mostly fixed.** Dashboard and deal page are dark and on-brand, with "← All deals" and "Next: Rohit Mehta →". The invoice page has a dark header with "← Your deals", but its body is still light with a system font. Not rechecked: `/login`, which the home page's "Try the demo account" skips |
| 5 | Invoice doesn't say late or how to pay | **Fixed.** "Overdue: this was due on 3 Dec 2026 · How to pay: UPI: asha@okhdfc · Udyam registration: UDYAM-MH-00-0000000. Interest on late payment may be due under the MSMED Act, 2006." |
| – | Dashboard buttons shifting during the auto-refresh | Not seen this time |
| – | Same-looking irreversible buttons on a shared demo | **Fixed by design.** "This is your own demo copy with made-up deals, so try any button." |
| – | All demo deals ₹20,000 | **Still there.** All 5 are ₹20,000, and the deal map shows "₹20,000" on every line |
| – | React error #418 | **Not seen.** No console errors this run |

## New findings, ranked from most to least serious

### 1. The candle-shop proposal shows a quote the client never wrote
- **Page:** `/p/mv8sc45p` (the client's view) and the customiser preview behind the deal page's "Open proposal" (`/p/mv8sc45p/edit`)
- **Did:** opened the proposal from the late deal and scrolled the slides, in the Clean and Midnight looks.
- **Saw:**
  - Slide 2 "In your own words" ("Where we quote you, it's word for word") shows **"5 pages + contact form"** with the quote mark used for the client's words.
  - "Also agreed: Client sends text + photos; Live on the client's domain, tested on phone".
  - "Still to confirm: Revision rounds, Logo and look, Domain and hosting, After launch".
  - Slide 3 is a website mockup. The price is "Cafe website ₹18,000 · Menu and gallery setup ₹2,000".
  - Clause 2 reads "(1) Product photos for a candle shop; (2) 5 pages + contact form; (3) Cafe website; (4) Menu and gallery setup". The Hindi version says the same.
- **Expected:** 12 candles × 3 white-background photos + 4 styled Instagram shots, courier by the client, 2 weeks, 2 rounds, no video, matching Farah's messages now shown on the deal page.
  A made-up quote is the one thing the product promises never to show, and this is the deal the judge prompt points to.
- **Likely cause:** the deal page reads the new demo messages, but the stored proposal for `mv8sc45p` (or the demo copy's proposal) wasn't regenerated.
- Status: an older demo copy; older copies are no longer opened

### 2. /check still doesn't answer the client's SEO question
- **Page:** /check, with the prompt's cafe message
- **Saw:** "What I heard: … Asks whether SEO can be done". Question 1 is "Shall I keep a blog and other extras out of phase 1?", and "Not included" lists only "writing the page text, taking photos".
- **Expected:** a direct line, such as "SEO isn't in this quote; I can add basic SEO for ₹X or in phase 2", or SEO named in question 1.
- Status: fixed in code

### 3. The interest line quotes a different rate from the one it uses
- **Page:** dashboard and `/dashboard/mv8sc45p`
- **Saw:** "About ₹52 interest so far: 3 times the RBI bank rate (now 18.75% a year)". 18.75% of ₹10,000 for 11 days is about ₹56.
- **Cause:** `src/lib/engine/payments.ts` uses the bank rate on the due date (5.75% from 7 Oct, so 17.25%, about ₹52). `looseEnds.ts:49` prints today's rate (6.25% from 4 Dec).
- **Expected:** print the rate that was used ("17.25% a year, the rate when it fell due"), or note the rate change.
- Status: fixed in code

### 4. Smaller things
- **The home page's nav pill shows "Proof" while the "after the brief" section is on screen.** It probably needs its own pill, or a "Deals" item.
- **The Udyam number is a placeholder** ("UDYAM-MH-00-0000000"). That's fine for made-up deals, but a judge may read it as a bug. "UDYAM-MH-00-1234567 (sample)" would read better.
- **The customiser's Live status for the late deal** lists Sent, Opened, Accepted, Client says they've paid and Advance received, but not "Delivered" or "Balance 11 days late", which the deal page shows.
- **Phone (390 px):** home, dashboard and the deal page fit with no sideways scroll. The deal map shrinks well, and the late-payment box and buttons are easy to tap.
- "WhatsApp" appears nowhere on the home page HTML.

## What I couldn't test
- Signing in with an email.
- It's paid, Mark received, Delivered again, Issue invoice, Accept and Pay (as instructed).
- Saving a look in the customiser.
- `/login` (not reached this time).
- The call-recording upload.
