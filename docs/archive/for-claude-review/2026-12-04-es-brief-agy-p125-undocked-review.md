# agy review — UNDOCKED whole-show deep review (pipeline.125; engine-sheet, 2026-12-04)

**Read-only. Write only `output/antigravity/2026-12-04-review-p125-undocked.md`.** No scripts that write, no flights, no model calls, no test runs, no network.

Target: `output/engine-sheet/2026-12-04-p125-review/review.md` (an Opus agent's read of the show end to end — draw, flight, board, sidecars, Nia, and every place a night lands in the sim). Plan: `docs/plans/2026-12-04-undocked-spends-its-budget.md`. Ruled 2026-12-04: the board moves to the game's own points "but this needs a deeper review to get this game show locked down so the sim knows how to absorb it"; spend $7–8 a month as "a mix of longer nights, more pilots a night and the lottery being open to new and repeat guests".

es has checked at the line: F4 (`undockedEpisode.js:238-244`), F5 (`undockedEclPool.js:44-53`), F6 (`casinoLedgerEngine.js:441`), F7 (`undockedStandings.js:72-88`), F9 (`undockedShowRecord.js:124-127`), F15 (`casinoLedgerEngine.js:282-295`), the fixed price (`undockedEpisode.js:264-265`), `UNDOCKED_CAST_N` (`casinoLedgerEngine.js:68`), `SHOW_RESERVE` (`wakePerception.js:1358`). The rest is unchecked.

Attack:
1. **The cost.** §3 U1–U3 and the 11.8¢ ceiling ($3.53/30 days for all Haiku 5.5 callers): is the ceiling really a ceiling (other callers on the same model?), is the floor arithmetic right, and does the client really drop cached tokens (`openai-completions.js:107-110`, `loop.ts:378`)? Is "the guide rides every call, cached" proven or inferred?
2. **The board switch.** §4 and F15–F20: every reader of points or the board — any missed (grep `points`, `pointsDelta`, `standings`, `$LEADER`, `CyclesLed` across phase* utilities scripts lib dashboard). Is the five-way tie at 30 measured from real files? Would flipping the adapter alone leave a mixed board (F17)?
3. **What the sim absorbs.** §5: any effect of a night on a citizen it missed, or one it calls dead that is live (0 rows on disk is the test).
4. **The spend knobs.** §7: is "more pilots a night" really sequential-only (the locks), and is F23 (Cycle read once at run start) real? Is a bigger cast truly engine substrate?
5. **The builder questions.** §8: any of the nine the code already answers — those must not go to him.
6. **Anything wrong or invented** — a file:line that does not say what the review says it says.

Each finding: file:line, the input, what breaks. Verdict: SOUND / SOUND-WITH-CORRECTIONS / UNSOUND.
