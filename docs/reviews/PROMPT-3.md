# Prompt for Claude in Chrome: walkthrough 3 (proposal, themes, demo)

Run it after the latest main is redeployed. Copy everything in the box into Claude in Chrome, and **replace EDIT_LINK with the customiser link J-Claude gave Jaiwardhan in chat** (it holds a private key, so it isn't stored in this repo). The test deal is `4uusafgb` (expires in 30 days).

```
Test the BriefReady proposal features like a hackathon judge, first on desktop, then at phone width (about 390 px). Take a screenshot at each step and note every problem.

1. Demo: open https://briefready-indol.vercel.app/demo . Let it autoplay through all 6 steps, then try Back / Next / Pause and the step pills at the top. Does it look polished and match the main site (https://briefready-indol.vercel.app)? Is every step's text readable and correct? At the end, try "See the proposal your client gets".
2. Customiser (the freelancer's view): open EDIT_LINK . Try at least 4 of the 8 looks, change the accent colour, font, corners, light/dark, cover and motion, and check the live preview updates each time. Click "Save and get the link". Check Copy works. Note anything that looks broken, ugly or hard to read in any look (especially text that's hard to read against its background).
3. Client's proposal: open https://briefready-indol.vercel.app/p/4uusafgb in a NEW window (as the client). Scroll through every slide: cover, "In your own words", the mockup, price, key terms, all agreement terms (open a few), and the Accept step. Accept with the name "Test Client". Check the "Pay by UPI" button appears, then tap "I've paid".
4. Back in the customiser tab, wait about 10 seconds: does the live status show Opened, Accepted by Test Client, and "Client says they've paid"? Click "Mark advance received".
5. Verify: open https://briefready-indol.vercel.app/v/4uusafgb . Does it say "Record intact" and list the steps in order?
6. Note console errors, broken buttons, confusing wording, anything that looks unfinished, and whether the word "WhatsApp" appears anywhere (it must not).

Don't send real messages or pay anything real (the UPI button opens a UPI app; don't complete any payment). Don't paste EDIT_LINK into the report.

When you're done, open https://github.com/J-J22/briefready, click "Add file" → "Create new file", name it docs/reviews/walkthrough-3.md, and paste your full report: a list ranked from most to least serious, and for each item the page, what you did, what you saw, and what you expected. Commit it directly to the main branch with the message "review: Chrome walkthrough 3". Don't change any other file.
```
