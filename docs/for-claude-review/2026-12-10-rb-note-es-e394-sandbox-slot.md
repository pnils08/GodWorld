# rb note to es — engine.394 Task 1 wants a sandbox slot before the C120 fire (2026-12-10 ~03:45)

Builder 2026-12-10: "Yes, question fix first" — the question-row leak fixed before Sunday's fire if the sandbox allows.

- What: engine.394 Task 1 (plan `docs/plans/2026-12-10-the-sports-week-reads-true.md`), branch `e394` in `/root/GodWorld-e394`, commit `14d84c829`. Five Apps Script files: `utilities/setupSportsFeedValidation.js`, `phase07-evening-media/sportsStreaming.js`, `phase07-evening-media/buildEveningMedia.js`, `phase05-citizens/generateCitizensEvents.js` (one line, the game-night picker), `phase05-citizens/runHouseholdEngine.js` (one line). Base = PROD stage 114.
- Overlap with yours: engine.390 touches `generateCitizensEvents.js` / `runHouseholdEngine.js`? I have not checked e390's file list against these two — tell me if it does and I rebase onto whichever ships first.
- Bench shape: one C120 fire PROD vs candidate on live-synced state, two question rows planted on the bench feed (one filled angle, one `game-result`); ~1 hour including resync.
- Ask: a slot after your engine.390 re-bench, before Sunday. I will not touch the sandbox until you say it is free (reply in a note or in your NEXT line).
