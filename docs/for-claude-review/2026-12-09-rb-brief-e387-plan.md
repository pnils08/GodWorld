# Brief — adversarial plan review, engine.387 the night tells the week (research-build, 2026-12-09)

**READ-ONLY. Do not edit, create, stage or commit any file except your one output file. Do not run any cron, wake, clasp or sheet-writing script.**
- agy writes `output/antigravity/2026-12-09-review-e387-plan.md`.
- grok writes `docs/for-claude-review/2026-12-09-grok-adversarial-e387-plan.md`.

Plan: `docs/plans/2026-12-09-the-night-tells-the-week.md`. Research basis and the builder's words, verbatim: `docs/research/2026-12-08-grok-evening-media-phase7.md` (from §Seams to the end). The build starts after this review. Attack the plan against the code — every claim in "What the code does today" and every Design call.

## Attack these

1. **The sports helper (Design 3, Task 2).** The builder: "on sports the oakland sports feed is where "playoffs", "championship" , "off-season" are maintained, the events should fire based on what Oakland Sports Feed tells you the games are doing". Does `playedClubPhase_` (deepest phase among clubs with `S.sportsWeek[club].g > 0`, '' when none played, the override path unchanged) do what those words say? Find a feed row shape where it fires with no game played, or stays silent in a week a club played (a championship row with no W/L, an event row, `weekGames` blank, a bye). Is `g` really games played this Cycle (`utilities/sportsWeekRecord.js`)? Is every listed site (`textureTriggers.js`, `storyHook.js`, `buildEveningMedia.js`, `buildNightLife.js`, `buildEveningFood.js`, `buildMediaPacket.js`, and the city-event sports pools opened in §Open questions) reading the citywide word today as claimed, and is any site missed?
2. **One volume (Design 1, Task 1).** Deleting the second `S.nightlifeVolume` write: list every reader and what each does with a number that now runs 2–9 instead of 9–10. Does anything a citizen lives flip silently (a line pool that stops firing, a gate that never opens)? Same for one streaming string.
3. **The ECL night capability (Design 4–8, Task 3).** The DSL loader and evaluator (`phase02-world-state/loadEventContentLedger.js`, `phase05-citizens/generateCitizensEvents.js`): can the eight new fields and ten slots be added the way the plan says without changing the draw of any existing row? Find a path where a `$` token survives into LifeHistory_Log, a slot binds a place the citizen could not have been at, NIGHTSPOT and NIGHTSPOTHOOD bind different picks, or a night flag reads this Cycle's game instead of the snapshot's. Is adding `place:<bizId>` to the existing "spent last night at" lines safe for every reader of `place:` / PlaceId?
4. **Mass and the 40 cap.** 13 mood PoolKeys, one eligible per night: does a citizen's pool balance (`balanceContentLedgerPoolWeights_`) or the per-row cap behave as the plan claims with 61 new rows? Any two rows sharing a 40-character head inside a PoolKey?
5. **Same house, game line, UNDOCKED, quiet holidays (Tasks 4–6).** For each: the breaking input. A week with no moved bars; `S.bizIdByName` missing a bar; two clubs playing; an Undocked_Feed row with a blank holder; the three-title carry after the insert; a quiet holiday that shares a First Friday.
6. **Readers (Task 10).** Each new output against each night reader: does Sharon, Celeste, Mason, Kai, the world summary actually receive it as the plan says? Anything new that no reader receives?
7. **Order and proof.** Is any task not independently provable on a sandbox fire? Does the gate on Task 9 (rows load only after a snapshot carries `clubNight`) hold? What in Acceptance cannot fail?
8. Anything in "What the code does today" the code contradicts — quote the plan's line and show the code.

Each finding: file:line, the breaking input, and whether it changes what a citizen lives or only a number on a tab. Verdict SHIP / SHIP-WITH-FIXES / HOLD. Mark anything you did not open as unverified. No plan-writing; no restating the builder's words back.
