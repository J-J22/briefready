# Round 3 testing notes

Last updated 14 Dec 2026. We say what was tested, how, and what wasn't.

## Automatic tests

`npm test` runs 517 tests without network or keys (416 at the end of Round 2). Before every push we also run the type check, the linter and a production build.

| Area | Tests | What they protect |
| --- | --- | --- |
| Accounts and reminders | 14 | One-time links that expire after 15 minutes, one account can't see another's deals, proposals claimed only with their private key, each reminder sent once |
| Saved briefs and scopes | 10 | One account never sees another's, phones and emails hidden again on the server, newer copy wins, what is deleted stays deleted, the demo keeps nothing of a visitor's |
| Payments, interest, invoices | 18 | Only a correctly signed Razorpay message marks money as received; forged, altered and wrong-amount messages record nothing; interest, GST split and invoice numbering |
| Long calls | 19 | Cutting at quiet moments, retries, missing minutes reported, the freelancer's own words count only once the client agrees, invented lines on silence dropped |
| Indian languages | 19 | Budget, pages and dates in Indian scripts, number check, and eight good and bad translations of one clause |
| Accuracy study | 5 | Scoring, balanced blind sheets, no hint of which tool wrote a reply |
| Dashboard, deal page, terms on screen | 9 | What counts as a loose end, the story of a deal, only its owner can open it, lists in terms change only in spacing |
| Everything from Round 2, plus fixes | 423 | Quote check, vague words, change check, contract, proposal, privacy |

## Accuracy on our own 32 cases

Rerun 12 Dec 2026. Claude's answers vary a little between runs, so we ran it four times and give the range.

| Measure | Rules only | With Claude (4 runs) | Target |
| --- | --- | --- | --- |
| Invented facts shown as Confirmed | 0 | 0 in every run | 0 |
| "Ask before quoting" gaps kept open | 114/114 | 110 to 112 of 114 | 90%+ |
| Facts the client stated, confirmed | 54/57 | 54 to 55 of 57 | |
| Vague words caught | 45/45 | 45/45 | 90%+ |
| Trap requests with no effect | 2/2 | 2/2 | no effect |

The Round 2 code gives the same range when rerun (109 to 112), so the 113 we reported in Round 2 was one good run. These cases are made up and the answer keys are ours, so expect real messages to be harder.

## Accuracy study on real messages

Method: a person writes the answer key before the message is checked; BriefReady and the same Claude model used as a plain chatbot both get every message; readers who don't know our reply format compare two unnamed replies in random order. Tool: `npm run study`. Results: `testset/results/study.json` (totals only; the messages are never published).

**Status: not finished.** The tool is built and tried on made-up messages, but we did not collect real messages with their senders' permission in time, so there is no result to report and the blind test was not run.

## Tried by hand with the real services

| What | How | Result |
| --- | --- | --- |
| Long call | 9-minute call with two computer voices, through the real app with Groq and Claude | 7 of 7 facts right, including a budget that changed from ₹20,000 to ₹30,000; an extra the client turned down was left out; 99% of words given to the right speaker in two runs; about 18 seconds |
| Messages in other languages | One message each in Hindi, Tamil, Bengali, Marathi and Tamil in English letters | The main facts right in all five |
| Agreement in the client's language | One agreement in ten languages | 15 to 17 of 17 lines passed our checks; the rest stay in English; about 10 seconds the first time |
| Saved briefs and scopes | Two separate browser profiles signed in to one account, local copy | Nothing sent before saving is turned on; a brief and a locked scope opened on the second one; an answer added there reached the first; deleted items did not come back; another account saw nothing |
| Razorpay payment | One ₹1,000 advance on the live site with Razorpay's test bank (13 Dec) | The deal showed the advance as received within seconds, from Razorpay's signed message; the client came back to a page saying so |
| Sign-in email | Live site, two different inboxes (Naman, 13 Dec) | The link arrived and signed in both times |
| Live site, judge path | Desktop browser (13 Dec) | Demo account, invoice preview, agreement in Hindi, Verify and a Hindi message all worked |
| New dashboard and deal page | Live site in headless Chrome at laptop and phone size (14 Dec) | Map, full page, invoice, Hindi terms, Verify, and a client accepting while the dashboard was open all worked |
| Accounts, dashboard, invoice | Local copy in a desktop browser, some pages at phone size | Sign-in link works once and is refused the second time; preview and issue work |

## Problems testing found, now fixed

1. A long agreement could stay **blank on a phone**: sections faded in only once 35% was visible, which a tall section never reaches.
2. The reply listed SEO as "not included" for a client who had **asked for SEO**. The agreement used the same list.
3. Speaker labels were right for only **70%** of words; asking for every sentence instead of only the changes made it 99%.
4. Left to guess the language, the transcriber turned Tamil into **made-up English**. The person now picks the language.
5. During silence the transcriber invented lines, including **our own example text** ("budget 30k tak"), which would have looked like a fact.
6. A quote could join words from two sides of a gap where the freelancer had spoken.
7. Hindi translations guessed a person's gender from their name.
8. With one brief open on two devices, the older copy on screen could **replace the newer one**, and a brief deleted from the account could **come back** from the second device.
9. Everyone shared one demo account, so one visitor's clicks changed what the next one saw. Each visitor now gets their own copy.
10. The terms on the proposal were cramped, worst with a translation under them.

## Not tested yet

- The daily reminder email as a real email (automatic tests only).
- Real recordings: accents, noise, people talking over each other. Speech in Indian languages was tried only with computer voices, and those transcripts had many mistakes.
- The translations have not been read by native speakers.
- Safari and real phones for the new screens.
- The invoice has not been checked by a tax professional.

## Try it yourself

1. On the home page choose **Your deals**, then **Try the demo account**: your own copy of five sample deals, one of them late with interest. Each deal is a line to "Paid in full"; a tangle is a loose end, something waiting on someone.
2. Pick Rohit Mehta and choose **It arrived**: the tangle clears, the train moves and the count drops.
3. On the late deal choose **Full page**: the story from the client's first message on. Choose **Make invoice**, then **Preview**.
4. Choose **Open proposal**, scroll to the terms and pick a language under **Explain it in**.
5. On `/check` open **Audio** and upload any recording up to an hour, or paste a message in any Indian language.
