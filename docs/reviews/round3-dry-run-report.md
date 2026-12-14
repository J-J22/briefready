# Round 3 dry run: report

Run of `round3-chrome-dry-run.md` by Claude in Chrome on the live site, 14 Dec 2026, about 12:30–13:00 IST.
Desktop about 1366×591. Phone width was tested in a 390 px same-origin frame.
I didn't press Mark received, Mark work delivered, Delivered again, Issue invoice, Accept or any Pay button, and I didn't sign in with an email.

## Where I got stuck or confused

1. **Home page, first 10 seconds:** it reads as "a message checker" only. No home-page text mentions accounts, deals tracking, payments, invoices, call recordings or Indian languages.
   A script search of the home page text found no "account", "sign in", "call", "voice", "Hindi" or any other language name. The only hints are "Your deals" in the header, "Hinglish ready" and "Watch the whole journey".
   Without the prompt telling me, I would not have found the dashboard, invoices, the Hindi terms or the audio check.
2. **"Your deals" opens a page that looks like a different product** (`/login`): plain system font, light grey, no site header, no way back to the home page except the browser's Back.
   The dashboard and invoice pages look the same way. The home page and /check are dark and polished, so the jump feels like leaving the site.
3. **Dashboard buttons move under you.** The page refreshes itself every few seconds ("Updates on its own"), and twice my target button was replaced between finding it and clicking it.
   A human won't notice that, but the auto-refresh may also re-sort or shift cards while someone reads.

## Broken, wrong or ugly

### The demo's showcase deal is copy-pasted from a cafe website (most serious)
- **Page:** `/p/mv8sc45p` (the late "Product photos for a candle shop" deal, the one a judge is sent to)
- **Saw:**
  - "In your own words" lists "5 pages + contact form" (twice) and "Client sends text + photos; Live on the client's domain, tested on phone".
  - The mockup is a website ("Candle shop · Home · Shop · Contact").
  - The price lines are "Cafe website ₹18,000" and "Menu and gallery setup ₹2,000".
  - Agreement clause 2 says Asha delivers "(1) Product photos for a candle shop; (2) 5 pages + contact form; (3) Cafe website; (4) Menu and gallery setup".
- **Why it matters:** a photo shoot quoted as a cafe website is the first thing a judge reads in the proposal, and it contradicts "Everything here comes from your messages."
  "Client sends text + photos" is also third-person, not the client's words; walkthrough 2 item 1 is still visible here.
- **Also:** all 5 demo deals are ₹20,000 and "valid until Dec 20", which looks generated.

### The /check reply skips the two things the client was vague about
- **Page:** /check, with the prompt's message ("…modern look… budget around 25k, need it fast. Can you also do SEO?")
- **Saw:**
  - The header flags "modern" and "fast" as vague, then lists **Deadline** and **Logo and look** under "Not asked in this reply".
  - Instead, the 5 questions are defaults: blog out of phase 1, you send text, 5 pages, done means live, you sign off.
- **Also:** the client asked directly about SEO. "What I heard" repeats "Asks whether SEO can also be done", but nothing answers it. Question 1 is about "a blog and other extras", and SEO is no longer in "Not included".
- **Expected:** "When do you need it live?" and "Can you share 2–3 sites you like?" first, and a clear line on SEO (included, extra at ₹X, or phase 2).
- Still good: Claude finished in about 8 s, and the budget shows as "Budget around ₹25,000".

### The invoice for a late payment doesn't say it's late or how to pay
- **Page:** `/i/mv8sc45p/2/new` → Preview
- **Saw:** a clean invoice with From Asha Verma, To Farah Khan, "balance ₹10,000", Amount due ₹10,000, a GST note and a signature line.
  It has no due date, no "overdue since 3 Dec", no payment details (UPI, bank or pay link) and no Udyam number.
- **Mismatches:**
  - The reminder message right above it on the dashboard says "As I'm a Udyam-registered business, the MSMED Act adds interest… about ₹52". Neither the invoice nor the proposal's last slide mentions interest.
  - Every demo user gets that Udyam claim by default.
- **Also:** the invoice page has no link back to "Your deals".

### Smaller things
- **The client's proposal shows "Razorpay test mode: no real money moves"** under "Pay ₹10,000 online". That's honest for a demo, but say it only in the demo account.
- **React error #418 (hydration)** logged once during this run (12:32:52, while moving between the home page, dashboard and proposal). It has appeared in every walkthrough so far.
- **"Delivered again" and "Mark received" sit next to everyday buttons** (Make invoice, Copy client link) with the same style. On a shared demo where they can't be undone, a judge can tap one by mistake. I didn't test whether they ask to confirm.
- **The Hindi option works well:**
  - The terms show both the English and the Hindi lines, under a clear note that the English agreement is the one accepted.
  - The translation appeared within a second.
  - The heading still says "All 16 terms" and the term titles stay in English, which is fine.
- **Phone (390 px):** the home page and dashboard fit with no sideways scroll. Cards stack well, and the late-payment box and buttons are easy to read and tap. Nothing broken.
- "WhatsApp" appears nowhere on the home page HTML or the pages visited.

## The 5 fixes that matter most, worst first

1. **Fix the candle-shop demo deal**: real photo-shoot scope, price lines and terms, quotes in the client's first person, and no website mockup (or a photo-grid one). It is the deal the judge is pointed to.
2. **Show the product's breadth on the home page**: one row such as "Check → Agree → Get paid", naming deals, invoices, UPI, call recordings and 11 Indian languages, with a "Try the demo account" button right there.
3. **Make /check ask about what the client was vague about**: deadline and look before the default assumptions, and answer the SEO question.
4. **Give the login, dashboard and invoice pages the main site's header, fonts and colours**, with a way home.
5. **Invoice: add a due date, payment details and the late note** that matches the reminder (or drop the Udyam/interest claim unless the user has set their Udyam number).

## What I couldn't test

- Signing in with an email.
- Accepting, paying, marking received, delivered or issuing (as instructed), so the invoice's issued view and the after-payment states weren't seen.
- Whether the irreversible dashboard buttons ask to confirm.
- The Hindi terms at phone width, and the /check flow at phone width.
- The real Razorpay checkout.
