# Chrome walkthrough 1

Live site: https://briefready-indol.vercel.app, tested 9 Dec 2026, about 00:00–00:20 IST, by Claude in Chrome
(driven by Jaiwardhan). Desktop viewport 1366 × 591. For phone width the window manager would not let Chrome resize,
so the site was loaded in a 390 px wide same-origin frame (same layout as a 390 px phone; no touch events).

Input used in step 1: `bhai ek website chahiye apne cafe ke liye, modern sa, menu aur photos daalne hai, budget 20k tak, jaldi chahiye diwali se pehle`

**What works:** landing → /check transition, the saved-example result, answer chips, Copy reply, the client
`/c` link (all 5 chips + copy), pasting the client's reply back (all 5 points closed, each quoting the reply),
lock scope, "Is this extra?" (said new work, drafted a reply with go ahead / swap / phase 2, filled in ₹6,000 and +4 days),
Make the quote (two lines, total ₹21,000, 50% = ₹10,500), the deal page `/d`, Accept as "Test Client", and pasting the
acceptance back ("Accepted by Test Client on 9 Dec 2026"). Sample call works and opens with "Here's what we agreed on the call".
The word "WhatsApp" appears nowhere: not in any page's text or HTML, and not in any copied text (checked with a script
on /, /check, /c and /d and on every clipboard write). No console errors on any page.

Ranked from most to least serious.

---

### 1. Contract, law checks, Pay advance / UPI QR, presentation and .md export are not on the live site
- **Page:** /check (Quote tab) and /d
- **Did:** made a quote with two lines, 50% advance and `test@okhdfc` as How to pay, clicked Make the quote, opened the deal page, accepted it.
- **Saw:** the quote form has only price lines, advance, names, How to pay, Valid for and GSTIN. No contract clauses, no Indian-law
  warnings, nowhere to download a presentation or a .md file. The deal page shows `Payment: test@okhdfc` as plain text: no
  Pay advance button and no QR code, before or after accepting. A script search of the /check page found no text for
  contract, clause, agreement, law, presentation, download or Markdown.
- **Expected:** what the README promises ("Contract and law checks", "Proposal presentation with a website mockup", UPI advance).
  In the repo these exist only in the engine (`src/lib/engine/contract.ts`, `proposal.ts`, `deal.ts`, which has the `upi://`
  link). No component in `src/components` uses them (board Q34, Q37 are still open to N). A judge who reads the README and
  then opens the site will notice. Either wire them in before the freeze or cut them from the README.
- Status: README now marks these "screens in progress" (J); screens are N (board Q32, Q34, Q37)

### 2. "Watch the whole journey" does not exist on the site
- **Page:** / and /check
- **Did:** looked for it on the landing page, the checker, the header and menus.
- **Saw:** no such button or link anywhere (`grep "whole journey" src` finds nothing either). Commit 682ab5f "Demo journey"
  added the engine side only.
- **Expected:** a visible "Watch the whole journey" entry, or drop it from the demo script.
- Status: N (board Q37 part 4); engine `demoJourney()` is ready

### 3. A new check of the same message shows the old locked scope and accepted quote
- **Page:** /check (seen at phone width, after the desktop run)
- **Did:** after locking the scope and getting the quote accepted on desktop, went to / in another tab, pasted the same cafe message and pressed Enter.
- **Saw:** a fresh brief (5 unanswered questions, Reply "To send", Their answer "Nothing yet", "Not in this message: Revision rounds…")
  but with "Scope locked", the headline **"9 points still to confirm"**, the Scope tab "✓ Locked", the Quote tab "✓ Accepted" and the main
  button "Open the quote". Revision rounds were settled in the locked scope, but the fresh brief lists them as not mentioned.
- **Expected:** either a clean new check, or the saved locked brief with its answers. Not a mix of the two. "9 points" also
  doesn't match anything on screen.
- Status: fixed (N, 110b1a8)

### 4. Headline counts disagree with what's on screen
- **Page:** /check
- **Did / saw:**
  - After the client's reply: badge "Almost there" with a warning icon, headline "Safe to quote. Ask 1 thing before you start". After
    Lock scope the headline is "3 points still to confirm", and the lock note says "3 points still to confirm". 1 or 3?
  - Sample call: headline "Ask 2 things before you quote", but the reply lists **4** numbered questions. It's also tagged "High risk" with
    7 said clearly and 0 vague.
- **Expected:** one count used everywhere, matching the numbered list.
- Status: fixed (N, a8ce477)

### 5. Copy reply moves the buttons, so the next tap hits the wrong button
- **Page:** /check, Reply tab
- **Did:** tapped Copy reply, then tapped where "Send as link" had been.
- **Saw:** after copying, the button row changes from [Copy reply][Send as link][…] to [Paste their answer][Copy reply][…].
  The second tap copied the reply again. "Send as link" is now hidden inside the "…" menu.
- **Expected:** buttons don't move under the finger. Keep Send as link in place, or change the row only after a short delay
  with a clear cue.
- Status: fixed (N, a8ce477)

### 6. The toast covers the Copy reply button
- **Page:** /check, Reply tab
- **Did:** tapped the "5 pages + contact form" chip, then tapped Copy reply straight away.
- **Saw:** the toast "Pages and features: 5 pages + contact form. Added to the brief as your assumption. [Undo]" sits on top of
  the left half of Copy reply. The tap landed on the toast, so nothing was copied. While the pointer rests on the toast it stays up
  (more than 5 s), and the main action stays blocked.
- **Expected:** toasts sit clear of the sticky action bar (top of the screen, or above the bar).
- Status: fixed (N, a8ce477): toasts sit at the top

### 7. Messages to the client talk about "the client" in third person, and show internal labels
- **Page:** /c (client page), the client's copied reply, "Is this extra?" reply, scope card, /d
- **Saw:**
  - Client page chips: "Client sends text + photos", "Freelancer writes the text (extra)", "Live on the client's domain, tested on phone",
    "Client signs off alone". The client's own copied reply then says "Text and photos: Client sends text + photos".
  - Sample call recap to the client: "Client sends the photos and menu text this week".
  - "Is this extra?" draft: "Our agreed scope covers a website for a cafe…; 5 pages + contact form; what "done" means: Live on the
    client's domain, tested on phone, so this would be extra: ₹6,000 and +4 days." The label `what "done" means:` leaks into the sentence,
    "the client's domain" is said to the client, and "+4 days" reads like a code.
  - Scope card and /d: `Deliverables: 5 pages + contact form; What "done" means: Live on…` and `Also agreed: Text and photos: Client sends text + photos` (double label, double colon).
- **Expected:** on client-facing text, "you / I" ("You send the text and photos", "Live on your domain"), and labels kept out of sentences
  ("…and it's done once it's live on your domain and works on phones. This would be extra: ₹6,000 and 4 more days.").
- Status: engine part fixed (J, 47cff3f): `voice(text, "freelancer" | "client")` in the readback, scope message, change reply, client-link "What I heard" and the client's copied reply; labels stripped on the scope card; "4 more days". Remaining for N: chip wording on /c (`neutralOption`) and the /d lines can use `voice()` too. /c options and /d lines fixed (N, 0b748e4)

### 8. Scope contradicts itself on photos, logo and hosting
- **Page:** /check Reply and Scope, /d
- **Saw:**
  - "What I heard: A website for a cafe, showing the menu and photos" next to "Not included unless you say so: … photos …". Read
    quickly, the client asked for photos and is told photos aren't included. (It means *taking* photos, but it doesn't say so.)
  - "Not included: … logo design, hosting" and at the same time "Still to confirm: Logo and look, Domain and hosting".
  - On the first reply, "Not in this message: Logo and look", even though the client wrote "modern sa" (marked vague, #2).
  - Done means "Live on the client's domain", while domain and hosting are still to confirm.
- **Expected:** say "photography" (or "taking new photos") in Not included. Don't list a topic as both not included and still to confirm.
  Look was mentioned (vaguely), so call it vague, not "not in this message".
- Status: fixed (J, 47cff3f): "taking photos"; logo / hosting are left out of Not included while they are still open questions (`notIncludedFor(review)` in readback.ts). "Not in this message: Logo and look" is the screen's label (the engine marks "modern sa" as Unclear, brand): N. the label now says "Not asked in this reply" (N, 0b748e4)

### 9. No warning when the quote is over the client's budget
- **Page:** /check, Quote tab
- **Did:** two lines, ₹15,000 + ₹6,000.
- **Saw:** "Client's budget: Up to ₹20,000" at the top and "₹21,000 total" at the bottom, with no remark. The deal page shows ₹21,000 with no note either.
- **Expected:** a small note, e.g. "₹1,000 over the budget they gave ('budget 20k tak')". This is exactly the kind of thing the product is about.
- Status: fixed (N, a8ce477)

### 10. Keyboard: "Add a line" keeps focus on the button
- **Page:** /check, Quote tab
- **Did:** clicked "Add a line" and started typing the description.
- **Saw:** focus stays on the button, so each space typed pressed it again: 3 empty lines were added (5 lines in total) and the text went nowhere.
- **Expected:** focus moves to the new line's "What it's for" field.
- Status: fixed (N, a8ce477)

### 11. Deal and client links are very long
- **Page:** /check → Send as link, Make the quote → Copy link only
- **Saw:** the `/c#…` link is 372 characters and the `/d#…` deal link is **1,140** characters of base64. The send-as-link panel shows it in full
  and fills the panel. The README says "Short deal links" (commit 76f913f).
- **Expected:** short links on the live site, as the README says, or remove the claim. Long base64 links look like spam in chat apps and
  some apps cut them.
- Status: needs the Upstash switch on Vercel (N, board Q37 human step); README now says so

### 12. After acceptance the quote panel still asks the client to accept
- **Page:** /check, Quote tab after "Check acceptance"
- **Saw:** "Accepted by Test Client on 9 Dec 2026" ✓, but just below it the same message to send: "If it looks right, tap Accept and send me the reply 🙂", plus Copy message / Share / Email as the main actions.
- **Expected:** after acceptance, show the next step (advance due ₹10,500, start date, save a copy) instead of the pre-acceptance message.
- Status: fixed (N, a8ce477)

### 13. Smaller things
- **Landing → /check transition (desktop):** halfway through, the white message card flies to the top left over the hero heading, and its text is
  cut off ("…modern sa, menu aur photos daalne hai, budget 20k tak, ja"). It's brief, but it looks glitchy.
- **First load of /:** the hero heading stays blurred for about 1 second before it sharpens. A judge's first screenshot can be blurry.
- **Sample call highlights:** each highlighted sentence ends with a "." on its own line between the green blocks (left panel), which looks broken.
- **Sample call replaces the locked brief** with no warning (it's still under Recent, but the user isn't told).
- **Copied reply uses `*bold*` asterisks** by default ("*What I heard:*"). Fine in chat apps, but in email it shows as literal asterisks. Check that the Email action uses plain text.
- **Two `<main>` elements** on /check (the hidden landing page stays in the DOM). Screen readers may land in the wrong one.
- **Dates:** the acceptance code text says "Test Client, 2026-12-09"; everywhere else says "9 Dec 2026".
- **Phone header (/check):** three icons with bare numbers ("🔒 1", "🕘 2") and no labels; it's unclear what they count.
- **Phone layout:** no horizontal scroll at 390 px on /, /check or /c (only the decorative ticker overflows, which is clipped). The /check result
  starts below the fold: the first phone screen is the client's message and the counts, and the "Ask 5 things" headline needs a scroll.
- Status: acceptance date in words fixed (J, 47cff3f); the rest N. shorter hero blur (N, 0b748e4), stray "." in highlights (N, a8ce477), words under the phone header icons (N, 7579d1a). Still open: landing transition, sample call replacing a locked brief, two `<main>` elements, result below the fold on phones
