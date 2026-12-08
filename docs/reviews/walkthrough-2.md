# Chrome walkthrough 2

Live site: https://briefready-indol.vercel.app, tested 9 Dec 2026, about 01:45–02:05 IST, by Claude in Chrome
(driven by Jaiwardhan), after the walkthrough 1 fixes (board Q43). Desktop viewport 1366 × 591. Phone width was again
tested in a 390 px same-origin frame, because the window manager doesn't let Chrome resize (same layout, no touch events).
The browser still had walkthrough 1's locked cafe scope and accepted quote in local storage, which is useful for retesting item 3.

Same input as walkthrough 1: `bhai ek website chahiye apne cafe ke liye, modern sa, menu aur photos daalne hai, budget 20k tak, jaldi chahiye diwali se pehle`.
In the client link I also typed a change in "Is anything above wrong": `budget badha ke 25k kar do`.

## Walkthrough 1 items, rechecked

| # | Item | Now |
| --- | --- | --- |
| 1 | Contract, law checks, Pay advance / QR, presentation, .md | **Still missing on the live site.** Quote form has no "Add terms"; /d has no Pay advance button, no QR, before or after accepting; no download anywhere (held back in a690950, see Q44) |
| 2 | "Watch the whole journey" | **Still missing.** No such button on / or /check |
| 3 | New check of same message mixed in old locked scope | **Fixed.** Clean new check, plus "You already locked a scope for this message. Open it" |
| 4 | Headline counts | **Fixed.** "Ask 5", then "Ask 3 things" with 3 listed; sample call "Ask 4" with 4 listed |
| 5 | Copy reply moved the buttons | **Fixed.** Row becomes [Paste their answer][Send as link][…]; Send as link stays where it was |
| 6 | Toast over Copy reply | **Fixed.** Toasts are at the top now (see new item 6 below) |
| 7 | Third person / labels in client text | **Mostly fixed.** /c chips say "I send text + photos", "Live on my domain"; "Is this extra?" reads well ("…live on your domain, tested on phone, so this would be extra: ₹6,000 and 4 more days"). Remaining: new items 1 and 3 |
| 8 | Photos / logo / hosting contradictions | **Fixed on /check and /d** ("taking photos"; logo and hosting no longer in Not included while open). Still on /c: new item 4 |
| 9 | Over-budget note | **Fixed.** "₹3,000 over the client's budget (25k)." |
| 10 | Add a line focus | **Fixed.** Focus moves to the new line |
| 11 | Long links | **Unchanged.** /c 372 chars; /d 1,061 chars (needs the Upstash switch, Q37) |
| 12 | After acceptance still asks to accept | **Fixed.** "Thanks Test Client! Got your acceptance. Please send ₹14,000 (test@okhdfc) and I'll get started." |
| 13 | Smaller things | Fixed: hero blur, stray "." in call highlights, phone header labels (now "New / Locked / Recent"), acceptance date ("9 Dec 2026"). Transition now goes straight to /check with no flying card. Still: two `<main>` elements, sample call replaces a locked brief with no warning, result below the fold on phones |

Still working: "WhatsApp" appears in no page text and no copied text (checked by script on /, /check, /c, /d and every clipboard write).
Enter submits the name on the Accept bar. The client's budget change was caught ("The client changed something · Budget · ₹20,000 → 25k · Apply").

---

## New findings, ranked from most to least serious

### 1. The "proof" quotes on /check and /d are not what the client wrote
- **Page:** /check, Their answer tab ("Settled by the client's replies"), and /d ("Also agreed", "What you get")
- **Did:** on /c tapped "I send text + photos", "Live on my domain, tested on phone", "I sign off alone", copied the reply, pasted it back, made the quote, opened /d.
- **Saw:** the client's copied reply says `Text and photos: I send text + photos` and `What "done" means: Live on my domain, tested on phone`.
  But the green proof quotes show **"Client sends text + photos"**, **"Live on the client's domain, tested on phone"** and **"Client signs off alone"**.
  On /d the client sees the line "You send text + photos" with a quote under it, in their supposed own words, "Client sends text + photos".
- **Expected:** a quote is the client's exact words from the reply (the product's core rule: if they didn't say it, it isn't quoted). Show
  "I send text + photos" as the quote, or show the settled value without quote marks. Right now the reply code maps the chip back to the neutral
  option label and shows it as a quote. Engine (`applyReply` / answer-code path) or screen: J to check first.
- Status: fixed (J, 022e5a3): the stored reply line and the quote are now the client's own words ("I send text + photos"); the brief line stays neutral

### 2. Contract, Pay advance / QR and presentation are still not on the live site
- Same as walkthrough 1 item 1. With about 5 hours to the 07:00 freeze, this is still the biggest gap between the README and the site. If
  "Add terms" can't go live, the README should say "coming" for these, not describe them as working.
- Status: N (Q44) (N, Q44)

### 3. After the client's answers, "What I heard" is a list of labels
- **Page:** /check, Reply tab, after "Read reply"
- **Saw:** `What I heard: A website for a cafe, showing the menu and photos; Budget: 25k; Before Diwali; What's included: No SEO or blog in phase 1; Text and photos: You send text + photos; What "done" means: Live on your domain, tested on phone; Revision rounds: 2 rounds of changes; Final approval: You sign off alone`
- **Expected:** the same plain style as before the answers ("Budget up to ₹25,000; You send the text and photos; Done means live on your domain and tested on phones; 2 rounds of changes; you sign off"). The labels that were fixed in the scope card came back here.
- Status: engine fixed (J, 022e5a3): `plainLine(review, item)` in readback.ts gives "You send…", "Done means live on your domain…", "Budget ₹25,000". N: the living reply must use it (its test is red until then)

### 4. The client page lists logo and hosting as not included; the freelancer's reply doesn't
- **Page:** /c
- **Saw:** "Not included unless you ask: writing the page text, taking photos, logo design, SEO, hosting". On /check the reply the freelancer copied says "writing the page text, taking photos, SEO" (logo and hosting left out because they're still open questions).
- **Expected:** /c uses the same `notIncludedFor(review)` list as the reply.
- Status: fixed (J, 022e5a3): the link now carries `notIncludedFor(review)`, so /c matches the reply

### 5. An applied budget change shows as "25k", not ₹25,000
- **Page:** /check (reply, scope card, quote form), /d
- **Did:** the client wrote "budget badha ke 25k kar do"; tapped Apply.
- **Saw:** "Budget: 25k" in the reply, "Budget 25k" on the scope card, "Client's budget: 25k" on the quote form, and "₹3,000 over the client's budget (25k)". Before the change it said "Budget up to ₹20,000".
- **Expected:** "Budget up to ₹25,000" everywhere, the same formatting as the original budget.
- Status: engine part fixed (J, 022e5a3): `formatBudget()` (codeFacts.ts) on the reply and the scope card. N: use it on the quote form and the over-budget note

### 6. Toasts at the top cover the headline and content
- **Page:** /check
- **Saw:** after Lock scope the "Scope locked… Undo" toast covers the "Scope locked" badge and the headline. After a chip it covers the "Not included" line. Better than covering the main button, but it sits on the most important text for about 4 s.
- **Expected:** top right corner, or a slimmer toast, clear of the headline.
- Status: N

### 7. React hydration error on the landing page
- **Page:** / (first load, with 2 recent checks in local storage)
- **Saw:** console `Minified React error #418` (text content didn't match the server HTML). Probably the "Recent 2" count or another value read from local storage during the first render.
- **Expected:** no console errors. Read local storage in an effect, after the first render.
- Status: N

### 8. Sample call is tagged "High risk" with nothing vague
- **Page:** /check, sample call
- **Saw:** "High risk · Ask 4 things before you quote" with 7 said clearly, 0 vague, 5 not mentioned, and "Before I quote, could you confirm:", even though the call already agreed a ₹30,000 budget.
- **Expected:** a lower risk level once budget, pages, deadline and approver are all agreed. And after a call, "Before we start, could you confirm:" fits better than "Before I quote".
- Status: "Before we start" after a call fixed (J, 022e5a3). Risk stays high while "what's included" and "done" are open: that is the rule (P1 = ask before quoting)

### 9. Smaller things
- **First paint on /check after Enter:** for about 1 s the reply shows the rules-only version ("Budget: 20k tak; Deadline: diwali se pehle", highlights 1–4), then it switches to the saved example (1–5). The numbers move under the user. It's fine as the "instant, then upgrade" design, but the rules-only wording "Budget: 20k tak" is raw.
- **"Locked scopes 2":** locking the same cafe message again made a second locked scope instead of updating the first. The banner says "You already locked a scope for this message", but nothing stops a duplicate.
- **"Save as PDF" button** has the accessible name "PDFSave as PDF" (icon text read out). It's labelled just "PDF" at phone width.
- **Phone header:** the labels are good now, but the counts ("1", "2") were dropped, so "Locked" and "Recent" don't say how many there are.
- **/d after acceptance in another browser:** opening the same deal link fresh shows "Accept quote" again (acceptance isn't stored until the Upstash switch is on). Expected for now, but worth knowing for the demo.
- Still open from walkthrough 1: two `<main>` elements on /check; sample call replaces a locked brief with no warning; on phones the result headline is below the fold.
- Status: N
