# Decisions

Approved decisions only, newest at the bottom. Format: date · decision · approved by.

- 2026-12-04 · Roles: Jaiwardhan = system architect, research & AI integration; Naman = full-stack developer & testing · both (Round 1 forms)
- 2026-12-05 · Fewer features, top-notch UX; the 60-second judge path is the target · Jaiwardhan
- 2026-12-05 · Rules engine runs in the browser (instant) and on the server (final say); no database · Jaiwardhan
- 2026-12-05 · Source of truth: repo code → this file → spec page → Build Plan → Round 1 · Jaiwardhan
- 2026-12-05 · P1: Gemini cut from Round 2. Claude + templates, rules-only fallback; Sunday 15–22 goes to the reply loop; Gemini → Round 3 roadmap · Jaiwardhan
- 2026-12-05 · P2: Project types = common freelancer jobs: website, landing page, app, logo & branding, UI/UX design, content writing, other. Detected automatically, shown as a chip the user can change · Jaiwardhan
- 2026-12-05 · P3 (default until Briefance's output is tested): say "Briefance's public pages don't show per-item quotes", not "Briefance doesn't do this". Seen on its app 5 Dec: user picks the project type; languages EN/TR/DE/FR/ES/NL/AR (no Hindi/Hinglish); account required · Jaiwardhan
- 2026-12-05 · Tones restored: formal English · WhatsApp English · polite Hinglish; each question has an open and a suggested-default wording (Improvements 2 and 3 as promised in Round 1) · Jaiwardhan
- 2026-12-05 · P3 final wording (from hands-on test, team folder research/briefance-2026-12-05): "In our test, Briefance gave a 0–100 score, a 9-slot checklist and questions, but kept the client's message collapsed at the bottom with no highlights linking items to the client's words. It needs an account and has no Hindi/Hinglish." Don't claim more than that · Jaiwardhan
- 2026-12-06 · From 5 interviews (docs/research/interviews-2026-12-06.md): "Final approval" stays P2 but is always asked (ticked) when open · Jaiwardhan
- 2026-12-06 · New project type "video" (Video editing): length/versions, footage, style references, export specs; hosting doesn't apply · Jaiwardhan
- 2026-12-06 · No dashboard and no accounts: the product is one working screen; history = last 5 checks on the user's device only. Keeps "no sign-up, nothing stored" · Jaiwardhan
- 2026-12-06 · The product gets its own page, `/check` (full width, no marketing copy); the landing page `/` gets shorter (hero with paste box + proof + trust + FAQ) and sends every paste/sample/CTA to `/check` · Jaiwardhan
- 2026-12-07 · `/check` keeps Naman's one-look board layout (message + highlights on top, Said clearly / Unclear / Not mentioned / Your reply columns) · Jaiwardhan
- 2026-12-07 · Fonts: Manrope (headings) + Inter (body); Newsreader for the client's words; Geist Mono for labels · Jaiwardhan
- 2026-12-07 · Landing → product hand-off: pressing Enter in the hero morphs the message box into `/check` (shared-element transition, no reload), URL becomes `/check`, Back reverses it (Q22) · Jaiwardhan
- 2026-12-07 · Deadline extended to Wed 9 Dec 10:00 IST; freeze Tue 8 Dec 22:00 · organisers / Jaiwardhan
- 2026-12-07 · New features: A scope card + "Reply OK" lock + revision counter; B quote-backed change check with 3-option reply; C audio (voice notes, call recordings) via Groq Whisper → same check, "said on the call"; D client tap-to-answer link with state after # (no server, no login). Screenshot input only if time. Payment nudges, stage locks, timelines, evidence pack → Round 3 roadmap · Jaiwardhan
- 2026-12-07 · Channel-neutral wording: requests from anywhere (WhatsApp, Fiverr, Upwork, email, Discord, calls); Hinglish stays the India edge · Jaiwardhan
- 2026-12-08 · Deal page (E): quote + agreement on one page from the locked scope, price/terms typed by the freelancer (never AI), link with state after `#`, Accept → code with a fingerprint of the exact deal; "Save as PDF" via print. Called "Quote", not "contract"; "Not legal advice". AI website mockups rejected (AI would invent a design). Full intermediary platform (accounts, deal history, milestone payments, disputes) = Round 3 roadmap · Jaiwardhan
- 2026-12-08 · Contract (F): the deal page carries numbered agreement clauses and Indian-law checks for the freelancer (clause wording and law rules adapted from an earlier project of Jaiwardhan's, reuse cleared with the organisers); export as .md / .txt alongside Save as PDF; animated HTML presentation only if time · Jaiwardhan
- 2026-12-08 · **No WhatsApp anywhere in the product** (supersedes the 5 Dec tone names and the 7 Dec channel list): tone "Casual" (id `casual`), copy format "chat", "Copy reply" / "Share" (system share sheet) / email; no WhatsApp button, link, colour or wording. Engine rename on branch `no-whatsapp`, merged together with the screens (Q31) · Jaiwardhan
- 2026-12-08 · **Freeze moved:** new features until 07:00 on 9 Dec; 07:00–10:00 only testing, fixes and the README · Jaiwardhan ("we need to be flexible")
- 2026-12-08 · **Web contract platform (lean):** short deal links (`/d/<id>`) and live status (opened / accepted / advance marked paid) through a small server store (free Upstash Redis, deal only, deleted after 30 days, never the chat text); a hash-chained event record and a public "Verify this agreement" page; UPI pay-the-advance button + QR (no payment keys, no fees); a one-tap demo journey. Long `#` links keep working. No email OTP, no paid services · Jaiwardhan
