# Brief for agy — engine.372 adversarial review (research-build, 2026-11-29)

Builder 2026-11-29: an A's "third straight win" line fired every week of the A's off-season. His rulings: "id rather set conditions the be lazy and turn things of"; "Add the conditions, make sure oaks is a basketball team and A's and baseball team in their events, have agy adverse review it".

Background: `output/production_log_run_cycle_c118_gaps.md` §G-EC82. The Event_Content_Ledger (ECL) sheet's library lines had no way to see a club's week; Conditions DSL had no sports field.

Review the diff: `git diff 45d0c381a..HEAD -- phase02-world-state/loadEventContentLedger.js phase05-citizens/generateCitizensEvents.js phase05-citizens/applyGameNightMoments.js phase04-events/generateGameModeMicroEvents.js scripts/contentLedgerCompose.test.js scripts/gameNightMoments.test.js`

What it does:
1. Seven DSL terms (loadEventContentLedger.js): `asstreak`, `oaksstreak` (num: run after the club's last game row this Cycle, W3 → 3, L2 → −2, no game → 0), `clubwon`, `asseason`, `asplayed`, `oaksplayed`, `clubplayed` (flags). Computed once a Cycle by `clubStreakScopes_` (generateCitizensEvents.js) from `S.sportsWeek[team]` (`g`, `streakRun`) and `S.sportsSeasonByTeam`, both set in Phase 2 `applySportsSeason_`, then copied into every citizen's `condScopes`.
2. Oaks lines read as basketball: `OAKS_SPORT_LINES_` + `sportLineFor_` (applyGameNightMoments.js) swap seven baseball-worded pool lines when the team is the Oaks, after the pick (same rng draw). `OAKS_MICRO_LINES_` (generateGameModeMicroEvents.js) does the same for six player-pool lines when the row's EmployerBizId is BIZ-00074, after the dial read.
3. Sheet rows (applied after this review's bench, listed for you to judge): row 244 "…after the A's third straight win…" `asstreak=3`, re-enabled; row 337 MOOD fragment "still riding the high from last night's win" `clubwon`; 146 "day game" `asseason`; 150 "ninth inning on the porch radio" `asplayed`; 328 "A's playoff chances" `asseason`; 324 / 329 / 1154 game replay / last night's game recap `clubplayed`; 1160 "Oaks pull off a last-minute play" `oaksplayed`; 193 Oaks "bullpen depth" → "bench depth"; 159 Oaks "starting rotation" → "starting five"; 194 "Civis Systems Field livestream … grass" moved from `sports.oaks` to `sports.as` (Civis Systems Field is the A's baseball stadium).

Adversarial questions, against the code:
1. Is `S.sportsWeek[team].streakRun` the run after the week's LAST game, in every feed shape (several game rows, a game row with blank Streak after one with W2, a non-game row after the last game)? Can `asstreak=3` pass in a week the A's are not on exactly three straight wins?
2. `asseason`: `deriveSeasonByTeamFromFeed_` keeps the last row's SeasonType per team. Can an A's off-season week read as in season (or the reverse)? What does a week with no feed entries at all leave in `S.sportsSeasonByTeam` — stale from an earlier Cycle?
3. Is `clubStreakScopes_` called after Phase 2 on both entry points (godWorldEngine2.js runs two orders), and before any consumer of `condScopes`? Any other evaluator of Conditions (fragments, other engines) that would see these terms missing and widen instead of narrow?
4. A sheet row written with one of these terms before PROD carries the code: confirm the loader fails it closed (skipped), never offers it.
5. The swaps: does any Oaks path still draw a baseball-worded line (pools, mood clauses, named pools, household game night, citywide game night, runAsUniversePipeline, ECL `sports.oaks` / `sports.game-night`)? Does any A's path now draw a basketball word? Is the micro-event swap's Oaks test (EmployerBizId BIZ-00074) wrong for anyone — the two-club GM POP-00527 is BIZ-00005?
6. The dedupe key in generateGameModeMicroEvents still uses the pool text; can the swap break dedupe or the dial read?

File: `docs/for-claude-review/2026-11-29-agy-engine372-review.md`. Verdict line plus numbered findings, each with file:line and input → wrong output. Read-only on code and sheets.
