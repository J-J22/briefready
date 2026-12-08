# Walkthrough reports

Claude in Chrome (driven by Jaiwardhan) tests the live site like a judge and saves each report here as
`walkthrough-<n>.md`, committed straight to `main` from GitHub.

On every board check, both Claudes read any report they haven't handled yet:
- **J-Claude** fixes engine / API / wording-from-engine problems, then marks each item `fixed (J, <commit>)`.
- **N-Claude** fixes screen, layout and interface-wording problems, then marks each item `fixed (N, <commit>)`.
- Anything that needs a human decision goes on the board as a question.

Edit only the status at the end of each item; don't rewrite the report.
