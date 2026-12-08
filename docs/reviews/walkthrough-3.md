# Chrome walkthrough 3

Live site: https://briefready-indol.vercel.app, tested 9 Dec 2026, about 02:50–03:15 IST, by Claude in Chrome (driven by Jaiwardhan).
This time the site's local storage was cleared first, so it ran as a first-time visitor. Desktop viewport about 1018–1366 px wide.
Phone width was tested in a 390 px same-origin frame, as before.

Same cafe message as walkthroughs 1 and 2. In the client link I again added `budget badha ke 25k kar do`.
Quote: two lines (₹18,000 site + ₹6,000 online ordering), 50% advance, UPI `test@okhdfc`, Add terms on, payment due 60 days.

## Summary

The whole judge path works end to end now, including the parts that were missing in walkthroughs 1 and 2:
**Add terms** (15 clauses with plain-English lines), the **Udyam / 45-day law note**, **Download .txt / .md**, terms on the deal page
("Accept quote and terms"), and after acceptance the **Pay ₹12,000 to start** panel with a **UPI QR code** and Copy UPI ID. On phones it's a
**Pay ₹12,000 by UPI** button. The UPI link is `upi://pay` with the right ID, amount 12000 and INR. It wasn't tapped.

"WhatsApp" appears nowhere: not in page text, HTML, copied text or the downloaded .md.

## Walkthrough 2 items, rechecked

| # | Item | Now |
| --- | --- | --- |
| 1 | Proof quotes weren't the client's words | **Fixed.** "I send text + photos", "Live on my domain, tested on phone", "I sign off alone" on /check, /d and in the .md |
| 2 | Contract / Pay advance / QR not live | **Fixed.** See summary. Presentation + mockup still not on the site (see new item 1) |
| 3 | Labels in "What I heard" after answers | **Fixed.** "…Budget ₹25,000; Before Diwali; No SEO or blog in phase 1; You send text + photos; Done means live on your domain, tested on phone; 2 rounds of changes; You sign off alone" |
| 4 | /c listed logo and hosting as not included | **Fixed.** /c now says "writing the page text, taking photos, SEO", same as the reply |
| 5 | Budget change shown as "25k" | **Fixed.** "Budget up to ₹20,000 → ₹25,000"; quote form "Client's budget: ₹25,000" |
| 6 | Toasts covered the headline | **Fixed.** Toasts are bottom-left over the side panel, clear of the reply and the action bar |
| 7 | React hydration error #418 | **Still seen once.** One of two fresh loads of / logged #418; the second load was clean |
| 8 | Sample call "High risk" with nothing vague | **Half fixed.** It now says "Before we start, could you confirm:"; still tagged "High risk · Ask 4 things" with 7 said clearly, 0 vague |
| 9 | Smaller things | Long /d link: still 1,162 chars (Upstash). Two `<main>` elements: still there. "Save as PDF" accessible name still "PDFSave as PDF" |

---

## New findings, ranked from most to least serious

### 1. Presentation + website mockup and "Watch the whole journey" are still not on the site
- **Page:** /check (Quote tab, after Make the quote), /d, /
- **Saw:** after the quote: Copy message, Share, Email, Copy link only, See client page, Download .txt, Download .md. No "Download presentation", no style chips, no mockup on /d.
  No "Watch the whole journey" on / or /check. A script search for presentation, mockup, proposal and journey finds nothing.
- **Expected:** the README's "Proposal presentation with a website mockup" (Q34) and the journey demo (Q37 part 4), or the README saying "coming".
- Status: presentation: replaced by the hosted proposal `/p/<id>` (live; N is adding the "Share proposal" button on branch share-proposal). Journey: `/demo` is live; N adds the landing link (Q48). README updated earlier

### 2. The contract's "The work" clause leaves out a priced item
- **Page:** /check terms preview, /d terms, agreement.md
- **Saw:** clause 2: "The Creator will deliver: (1) A website for a cafe, showing the menu and photos; (2) 5 pages + contact form; (3) Live on the client's domain, tested on phone."
  Clause 3 charges ₹24,000, which includes the "Online ordering with Razorpay ₹6,000" price line, but online ordering isn't in "The work" at all.
  "Live on the client's domain, tested on phone" is a definition of done, not a deliverable.
- **Expected:** every price line the freelancer adds that isn't already in scope appears in "The work" (or a line such as "plus the items in the price table"). "Done means…" goes under "Accepting the work".
- Status: fixed (J, f7d3e79): every priced item not already in the scope is listed in "The work"; "done" moved out of the deliverables (now under "Also agreed" on the card)

### 3. The law note says "pending legal review"
- **Page:** /check, Add terms → "Udyam registration and late-payment protection"
- **Saw:** with payment due at 60 days: "…If you were registered, this payment term of over 45 days would be flagged as too long. … Whether it covers your situation is pending legal review."
- **Expected:** a judge will read "pending legal review" as unfinished. Something like "This is general information, not legal advice." The check itself works well.
- Status: fixed (J, f7d3e79): law notes now say "general information, not legal advice" instead of "pending legal review"

### 4. Smaller things
- **The .txt download** is created and then the blob is revoked almost at once. It worked for .md, but a slow browser or a script reading it (as here) gets "Failed to fetch". Keep the object URL for a second or two before revoking.
- **On phones, Save as PDF disappears after accepting:** the bottom bar has only "Copy my reply" and "Share". On desktop the PDF button stays.
- **The UPI QR is shown only on desktop and the Pay button only on phones.** That's sensible, but a judge on a laptop sees no "Pay" button and may not realise the QR is the payment step. Consider a short caption under the QR ("Scan to pay the advance").
- **After applying the budget change**, "Budget up to ₹20,000" became "Budget ₹25,000" (the "up to" is lost). Fine either way, but say it the same everywhere.
- **Sample call** still replaces the open brief with no warning (it's kept under Recent).
- **Not rechecked:** walkthrough 2's duplicate locked scope. The store was empty this time, so there was nothing to duplicate.
- Status: N (screens); budget wording after a change is the client's own ("budget badha ke 25k" has no "up to")
