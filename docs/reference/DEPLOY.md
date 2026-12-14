# Deploy to Apps Script

**Deploys are the engine-sheet terminal's function (S282).** The full checklist (pre-flight,
verification, bookkeeping) lives in `.claude/skills/deploy/SKILL.md` — this file is the
minimal manual procedure plus CURRENT state. Full proving/deploy history: [[DEPLOY_HISTORY]].

**Deploy gate (S282):** `clasp push` is blocked unless `CLAUDE_CTL=1` is set — an opt-in
speed bump so other agents can't deploy to the live engine (same pattern as the S274 git
control-plane gate). `npm install` re-arms the gate automatically via `postinstall`.

## From this repo (usual path)

```bash
cd /root/GodWorld
CLAUDE_CTL=1 npx clasp push
```

**`push` alone does NOT change what a fire runs.** The web-app deployments are
pinned to a script VERSION, so `clasp push` updates the project's files while the
`/exec` URL keeps serving the old version. A pull-back can verify byte-identical
and the next fire still runs the previous code — engine.188 (S443) burned two
bench cycles that way, and the result looked like the fix had failed rather than
like it had never been loaded. Always check, then cut a version:

```bash
npx clasp deployments                     # "@12" = pinned; "@HEAD" = follows push
CLAUDE_CTL=1 npx clasp deploy -i <deploymentId> -d "<what changed>"
npx clasp deployments                     # read back: the id should now say @13
```

Only a deployment listed as `@HEAD` picks up a bare push.

**After a version cut, wait ~5 min before the fire.** The `/exec` URL keeps serving the previous version for a propagation window: C120 on 0908 ran @20 after @21 was cut, and C112 on 1004 (2026-10-16) ran @32 when fired ~30 s after @33 — a clean `ok`, the old code's output, no error. The fire's own readback must show the new code's effect; a fire inside the window is a wasted bench cycle, not a failed fix.

## From Cloud Shell (manual fallback)

```bash
cd ~/GodWorld
git pull
npm install          # also re-arms the deploy gate
CLAUDE_CTL=1 npx clasp push
```

## First time setup (only once)

```bash
cd ~
git clone https://github.com/pnils08/GodWorld.git
cd GodWorld
npm install
npx clasp login
CLAUDE_CTL=1 npx clasp push
```

## If Cloud Shell resets

Cloud Shell sometimes clears installed packages. If clasp fails, run `npm install` first.

## Current state

**Bench (2026-12-13 19:03 – , research-build, infrastructure.22 media-seen line re-based on stage 146 + pipeline.134 Task 4 dead storyline types out — SANDBOX 1004 BOOKED):** a = PROD stage 146, b = + 2 files at `89a9b8efe` (media-seen, `ca9ea7160` merged onto main), c = b + 3 files (branch i22-seen-p134 head: `applyStorySeeds.js`, `storyHook.js`, `bylineEngine.js` lose the storyline-* types; `mediaRoomIntake.js` loses `setupStorylineValidation_`). One C121 fire each from a fresh live sync (live C120) with the same bench-only plant (six Citizen_Media_Usage rows, Context `I22D-BENCH NON-CANON plant`). Pass rule (`read.js`, written before the fire): all PASS, 0 new Engine_Errors; b vs a: exactly three media-seen lines (Amara Osei featured, Harry Hayward profiled, Austin Reaves featured once for two rows), none for the hard-light row or the unmatched name, fame and usage marks identical, outcome tabs not different; c vs b: nothing beyond clock / random ids. Kit `output/research-build/2026-12-13-i22d-bench/`.

**Bench (2026-12-13 17:46 – 18:10, engine-sheet, engine.379 a press note for a departed citizen lands on his record — done, SANDBOX 1004 FREE):** a = PROD stage 145, b = + 1 file at `3b832c9ef`; one C120 fire each from a fresh live sync, both PASS, 0 new Engine_Errors, `read.js` PASS 9/9 (a holds Carmen Mesa's two rows; b clears both, two lines under POP-00081, no mint, archive row equal; Leo Valdez Lake Merritt 28,500,000 in both). Bench restored to stage 145 (one behind PROD), resynced to live C119, cleared. PROD stage 146 @281 at 18:11. Kit `output/engine-sheet/2026-12-13-e379-bench/`.

**Bench (2026-12-13 15:31 – 16:09, engine-sheet, engine.405 a paper mention restarts the fame fade — done, SANDBOX 1004 FREE):** a = PROD stage 144, b = + 2 files at `d86339fc6`; each arm C120 then C121. Four fires PASS, 0 new Engine_Errors, no Phase7-FameFade row. C120: the night's sightings equal in both arms; `Cultural_Ledger.FameScore` differs on exactly the 12 predicted rows, +1 each in b (the fade not taken: POP-01057, -00543, -00790, -00533, -00597, -00599, -00025, -00003, -00033, -00018, -00019, -00527); the never-sighted rows and every other row equal; other differing tabs are the clock and random ids only. C121: sightings equal; 11 of the 12 hold a second point; POP-00599 fades in b — traded and archived at C120's close, so his name resolves to no ledger citizen and his row keeps the sighting clock (as designed). Bench restored to stage 144 (one behind PROD), resynced to live C119, cleared. Kit `output/engine-sheet/2026-12-13-e405-bench/`.

**Bench (2026-12-13 14:16 – 14:53, engine-sheet, legends pool + retired player keeps fame — done, SANDBOX 1004 FREE):** a = PROD stage 143, b = + 1 file at `da48878e5` (`phase07-evening-media/buildEveningFamous.js`); each arm C120 then C121. Four fires PASS, 0 new Engine_Errors. Read by the rule written before the fire (`read.js` head): arm a never sees POP-00001; arm b sees him at C121 (Neon Alley Cocktails; status retired, fame row athlete 57 → 58, LastSeenCycle 115 → 121); every id seen in b is active or a retired player at the bar. The arms differ from the night's draw on, as expected (C120: b drew POP-00545 where a drew POP-00546): Carry_Forward_Store, Cultural_Ledger, Media_Ledger, Ripple_Ledger, Riley_Digest, Story_Hook_Deck, Story_Seed_Deck, World_Config.lastRun; the other 85 tabs equal. **Ordinary weeks: the legends half (a legend must be living) was not exercised by a fire and rests on its unit tests (114/114).** Bench restored to stage 143 (one behind PROD), resynced to live C119, cleared. Kit `output/engine-sheet/2026-12-13-legends-bench/`.

**Bench (2026-12-13 13:22 – 13:58, engine-sheet, infrastructure.19 who was seen — done, SANDBOX 1004 FREE):** a = PROD stage 142, b = + 3 files at `f672681bb` (`phase05-citizens/generateCitizensEvents.js`, `phase07-evening-media/buildEveningFamous.js`, `phase09-digest/finalizeCycleState.js`); each arm C120 from a fresh live sync, then C121 on its own C120. Four fires, all PASS, 0 new Engine_Errors. b vs a, every tab: identical but for the clock (`World_Config.lastRun`, the event timestamps inside `Riley_Digest.WorldEvents`), the random ids (`Story_Hook_Deck.HookId` and `Cultural_Ledger.CUL-ID` are `Utilities.getUuid()` slices) and the carried night — `PREV_EVENING_JSON` equal once the `pop` keys are taken off; b carries one per sighting (C120 POP-00011 / POP-00537 / POP-00546, C121 POP-00598 / POP-00051 / POP-00527, each on the ledger under the sighting's name). LifeHistory_Log row for row equal at C120 and C121. **No resident drew a sighting line at C121 in either arm, so the fires wrote no `seen:` tag.** The tag was shown on the bench's own carried nights through the real `generateCitizensEvents_` (`RESULTS-benchcarry.txt`): 94 sighting lines over 40 seeds × 2 nights, each tagged with the id of the person its sentence names, 0 wrong, 0 self-sightings, head tag and WithPopId as before; arm a's nights give the same 94 sentences with no tag. The loader is a plain `JSON.parse` of the stored string on both branches (`phase01-config/loadPreviousEvening.js:159-250`). Bench code restored to **stage 142** (`bench-pushed-base.sha256`; now one behind PROD), data resynced to live C119, guard 0, fire records and checkpoint cleared. Kit `output/engine-sheet/2026-12-13-i19-seen/` (`RESULTS-tabdiff.txt`, `RESULTS-read.txt`, `RESULTS-benchcarry.txt`).

**Bench (2026-12-13 12:07 – ~12:35, research-build, infrastructure.22 media-seen candidate — done, SANDBOX 1004 FREE):** a = PROD stage 142, b = + 2 files at `ca9ea7160`; one C120 fire each, both PASS, 0 new Engine_Errors. 5 unprocessed C119 featured rows → 5 lines "saw themselves featured in the Bay Tribune" on each citizen's record and in LifeHistory_Log; Citizen_Media_Usage and Cultural_Ledger (fame) identical; census, crime, ledgers, treasury, households, seeds, map identical; Dial_Moves differ by the +1 sociability landing. **Not yet on PROD — push after the live C120** (`output/research-build/2026-12-13-i22c-bench/prod-push.sh ca9ea7160`, dry run clean). Bench code restored to stage 142, data resynced.

**Bench (2026-12-13 09:26 – ~09:55, research-build, infrastructure.22 swallowed-error candidate — done, SANDBOX 1004 FREE):** a = PROD stage 141, b = + 12 files at `92c206134`; one C120 fire each. a checkpointed at the commit boundary and resumed (engine.95; a timing event of the base arm); b PASS, 0 new Engine_Errors — none of the newly logged catches fired. Every outcome tab identical (LifeHistory, census, crime, ledgers, treasury, households, world events, media, map, seeds, Simulation_Ledger). Bench code restored to stage 141, data resynced (`output/research-build/2026-12-13-i22b-bench/`).

**Bench (2026-12-13 04:49 – ~05:15, research-build, infrastructure.22 sweep candidate — done, SANDBOX 1004 FREE):** a = PROD stage 140, b = + 22 files at `e3c698c84`; one C120 fire each, both PASS, 0 new Engine_Errors. Simulation_Ledger differs only in LastUpdated (1,077 cells; b: 1,078 in-world, 0 blank; no deceased row re-stamped); every other outcome tab identical. **Not yet on PROD.** Bench code restored to stage 140, data resynced (`output/research-build/2026-12-13-i22-bench/`).

**Current (2026-12-13 18:11, engine-sheet):** PROD = **stage 146 @281** (stage 145 + engine.379, 1 file at `3b832c9ef`: `phase05-citizens/processAdvancementIntake.js` — a press note for a name off the ledger held by one archived citizen is logged under his POPID and cleared; manifest `output/engine-sheet/2026-12-13-e379-bench/stage146.sha256`). Before it: stage 145 @280 (stage 144 + engine.405, 2 files at `d86339fc6`: `phase05-citizens/processAdvancementIntake.js` builds `S.paperLastCycleByPop` in the whole-record pass; `phase07-evening-media/culturalLedger.js` `decayCulturalFame_` starts a row's ten-Cycle quiet clock at the later of LastSeenCycle and the citizen's last printed naming, on the paper-credit target row; never-sighted rows unchanged; map absent → no fade + one Engine_Errors row `Phase7-FameFade`; a fade-loop error now reaches Engine_Errors.) Manifest `output/engine-sheet/2026-12-13-e405-bench/stage145.sha256` = bench arm b; pull-back byte-identical; landed on main by fast-forward. agy diff review PASS, 1 FIX folded. **Smoke:** the bench above. **Watch on the first live fire: a `Phase7-FameFade` row in Engine_Errors means the paper record was not read and no fade was taken.** **SANDBOX 1004 holds stage 144 — one behind.** research-build: the media-seen push shares `processAdvancementIntake.js` — re-base it on main / `stage145.sha256` and re-bench before pushing.

**Previous (2026-12-13 15:00, engine-sheet):** PROD = **stage 144 @279** (stage 143 + 1 file at `da48878e5`: `phase07-evening-media/buildEveningFamous.js` — the A's legends pool takes an MLB-origin citizen only when retired, or active with "legend" in RoleType (G-EC66); a ledger citizen at the fame bar joins the everyday night pool when active, or retired with a fame row in athlete / sports-figure (ruled 2026-12-13: a retired player keeps his fame).) Manifest `output/engine-sheet/2026-12-13-legends-bench/stage144.sha256` = bench arm b; pull-back byte-identical; landed on main by fast-forward (`3aad35ffc`). agy diff review PASS, 4 NOTE, tests folded. **Smoke:** the bench above. **SANDBOX 1004 holds stage 143 — one behind.** research-build: the media-seen push script now needs `stage144.sha256` as its base.

**Previous (2026-12-13 14:05, engine-sheet):** PROD = **stage 143 @278** (stage 142 + infrastructure.19 who was seen, 3 files at `f672681bb`: `phase05-citizens/generateCitizensEvents.js`, `phase07-evening-media/buildEveningFamous.js`, `phase09-digest/finalizeCycleState.js` — a night sighting keeps its entry's citizen id (`S.famousSightings[].pop`), the evening snapshot carries it (`PREV_EVENING_JSON.famousSeen[].pop`), and next Cycle the sighter's line carries `seen:<POPID>` after its other tags — only a `POP-<digits>` id on the ledger under exactly the sentence's name; nobody draws a sighting of their own id. Never the head tag, never `contactPopId:`.) Manifest `output/engine-sheet/2026-12-13-i19-seen/stage143.sha256` = the bench's arm b tree; pull-back byte-identical; landed on main by fast-forward (`9fab4bda3`), main's three files = the manifest. agy diff review PASS, folded; re-review PASS, 3 NOTE, no fold (live ledger: 0 First/Last with stray spaces, 0 fame-row names differing from the ledger name). **Smoke:** the bench above (same state as live). **First live tagged lines: one fire after the first fire on this code** — the C120 fire saves the ids, the C121 fire writes the tags (ROLLOUT §2 infrastructure.19). **SANDBOX 1004 holds stage 142 — one behind.** **research-build: `output/research-build/2026-12-13-i22c-bench/prod-push.sh` (media-seen `ca9ea7160`) is built on stage 142 and now stops at its first check; its two files do not overlap these three — re-base it on `stage143.sha256` and re-cut the bench manifest before pushing.**

**Previous (2026-12-13 09:56, research-build):** PROD = **stage 142 @277** (stage 141 + infrastructure.22 swallowed-error pass, 12 files at `92c206134` — the Phase-10 state saves, the V3 modules and the carry-forward loaders log their failures to Engine_Errors; five tabs read through requireTab_ (all present live); a corrupt ChildrenIds / Members list is kept, not overwritten; the aim guard logs a PropertiesService failure; manifest `output/research-build/2026-12-13-i22b-bench/stage142.sha256`; landed on main by fast-forward). **A push based on stage 141 is stale: rebase on stage 142.**

**Previous (2026-12-13 06:23, research-build):** PROD = **stage 141 @276** (stage 140 + infrastructure.22, 22 files at `e3c698c84` — Simulation_Ledger.LastUpdated stamped in-world by every engine writer; 14 functions refuse a missing column by name instead of losing the write; the intake's LastUpdated lookup fixed; the weekly updater skips 'deceased' in any case; manifest `output/research-build/2026-12-13-i22-bench/stage141.sha256` = the bench's arm b tree, pull-back byte-identical; landed on main by fast-forward; DEPLOY_HISTORY §PROD stage 141). **A push based on stage 140 is stale: rebase on stage 141.**

**Previous (2026-12-13 03:41, research-build):** PROD = **stage 140 @275** (stage 139 + engine.398, 8 files at `5458eb470`, one new: `phase05-citizens/crimeVictimEngine.js`; changed `phase01-config/godWorldEngine2.js`, `phase02-world-state/loadEventContentLedger.js`, `phase05-citizens/careVisitEngine.js`, `phase05-citizens/generateCitizensEvents.js`, `phase05-citizens/runConductEngine.js`, `utilities/citizenDialMap.js`, `utilities/compressLifeHistory.js` — a followed citizen can be the victim of one of the week's crimes, by kind; manifest `output/research-build/2026-12-13-e398-bench/stage140.sha256` = the bench's arm b tree, pull-back byte-identical; landed on main by fast-forward `d6d972f0d`; the 24 approved lines appended to the live Event_Content_Ledger (`undockedEclPoolApply.js --pool crimeVictim`, written + verified); DEPLOY_HISTORY §PROD stage 140). **A push based on stage 139 is stale: rebase on stage 140.**

**Bench (2026-12-13 03:06 – 03:39, research-build, engine.398 — done, SANDBOX 1004 FREE):** a = PROD stage 139, b = + 8 files at `5458eb470`, c = b + bench plant (the 24 lines on the bench ECL, careJusticeExposureDial 40); one C120 fire each from a fresh live sync, all PASS, 0 new Engine_Errors. b vs a: no victim (no pool on the bench); LifeHistory_Log, Simulation_Ledger (time stamps only), census, Crime_Metrics, Judicial / Hospital ledgers, treasury, Chaos_Cars identical (differences: random hook ids, Riley digest and lastRun stamps). c: 14 victims (property 2, violent 1, disorder 11), every line approved word for word, one a person, eligible, no offender, work lines only to workers, money at the ticket scale ($500 cap after an in-week income rise; $324), the violent victim's hook and clinic visit counted. Bench code restored to **stage 139** (one behind PROD), data resynced to live C119, guard 0, fire record cleared (`output/research-build/2026-12-13-e398-bench/RESULTS.md`). (The booking line said 02:20; the run started 03:06.)

**Previous (2026-12-13 01:42, engine-sheet):** PROD = **stage 139 @274** (stage 138 + engine.403, 4 files at `fdc094064`: `phase01-config/engine94SheetContract.js`, `phase03-population/updateNeighborhoodDemographics.js`, `phase03-population/updateCrimeMetrics.js`, `phase05-citizens/generateCitizensEvents.js` — the housing number out of school drift (and the `schoolPressureWeight` seed) and out of the quality-of-life score (and its three housing lines); manifest `output/engine-sheet/2026-12-13-e403-school/stage139.sha256` = the bench's arm s tree; landed on main by fast-forward `bd043ae5d`; DEPLOY_HISTORY §PROD stage 139). **A push based on stage 138 now has a stale base — rebase on `stage139.sha256`.** First live fire C120 Sun 2026-12-13.

**Bench (2026-12-13 01:29 – 01:41, engine-sheet, engine.403 schools + quality of life — done, SANDBOX 1004 FREE):** one arm, s = PROD stage 138 + 4 files at `fdc094064`, one C120 fire: PASS, 0 new Engine_Errors; 14 quality-of-life lines, 0 housing ones; school quality C119 → C120 Downtown 7.04 → 7.10, Jack London 7.14 → 7.20, Fruitvale 7.02 → 7.03, Uptown 6.85 → 6.87. Bench code restored to **stage 138** (`bench-pushed-base.sha256`; one behind PROD), data resynced to live C119, guard 0, fire record cleared.

**Previous (2026-12-13 00:33, research-build):** PROD = **stage 138 @273** (stage 137 + engine.400, 8 files at `e6c392628`: `phase01-config/godWorldEngine2.js`, `phase03-population/updateCrimeMetrics.js`, `phase04-events/careJusticeService.js`, `phase05-citizens/judicialLifecycle.js`, `phase05-citizens/runConductEngine.js`, `phase10-persistence/buildCyclePacket.js`, `utilities/careJusticeAccounting.js`, `utilities/ensureCrimeMetrics.js` — crime kinds, a followed citizen's own crime counted, unnamed charges fined by kind, the census short-week column, six dead crime helpers out; manifest `output/research-build/2026-12-12-e400-bench/stage138.sha256` = the bench's arm b tree, pull-back byte-identical; landed on main by fast-forward `9f353730b`; DEPLOY_HISTORY §PROD stage 138). **A push based on stage 137 is stale: rebase on stage 138.**

**Bench (2026-12-13 00:00 – 00:31, research-build, engine.400 — done, SANDBOX 1004 FREE):** a = PROD stage 137, b = + 8 files at `e6c392628`, c = b + a bench-only plant (874 Tier 3/4 ENGINE citizens at integrity 5, carried clearance 0.7); one C120 fire each from a fresh live sync, all PASS, 0 new Engine_Errors. b vs a: Crime_Metrics first 16 columns, census C120 in its 22 shared columns, Judicial_Ledger identical; kinds sum in 22/22 hoods (135 = 46 / 33 / 56); census column self-armed on the live tab; COURT $125,272 → $321,916 = Σ charges × Σ(share × fine). c: three citizen crimes counted (+1 each in its hood), all three cleared exactly where the seeded draw fell under the hood's clearance → three conduct cases, Status detained. Other differences explained (live reflections between syncs, random hook ids, timestamps). Bench code restored to **stage 137** (one behind PROD), data resynced to live C119, guard 0, fire record cleared (`output/research-build/2026-12-12-e400-bench/RESULTS.md`).

**Previous (2026-12-12 23:55, engine-sheet):** PROD = **stage 137 @272** (stage 136 + engine.403, 1 file at `c9bb6f43b`: `phase05-citizens/generationalWealthEngine.js` — the housing number out of `creditFactorFor_`; manifest `output/engine-sheet/2026-12-12-e403-credit/stage137.sha256` = the bench's arm o tree; landed on main by fast-forward `7ddc7ebb6`; DEPLOY_HISTORY §PROD stage 137). **A push based on stage 136 now has a stale base — rebase on `stage137.sha256`.** First live fire C120 Sun 2026-12-13.

**Bench (2026-12-12 23:41 – 23:54, engine-sheet, engine.403 debt cost — done, SANDBOX 1004 FREE):** one arm, o = PROD stage 136 + 1 file at `c9bb6f43b`, one C120 fire: PASS, 0 new Engine_Errors. Bench code restored to **stage 136** (`bench-pushed-base.sha256`; one behind PROD), data resynced to live C119, guard 0, fire record cleared.

**Previous (2026-12-12 23:36, engine-sheet):** PROD = **stage 136 @271** (stage 135 + engine.403, 1 file at `b673b42ad`: `utilities/citizenDialMap.js` — ten approved neighborhood-crime lines in the hood Friction pool; manifest `output/engine-sheet/2026-12-12-e403-crimelines/stage136.sha256` = the bench's arm n tree; landed on main by fast-forward `543cc456e`; DEPLOY_HISTORY §PROD stage 136). **A push based on stage 135 now has a stale base — rebase on `stage136.sha256`.** First live fire C120 Sun 2026-12-13.

**Bench (2026-12-12 23:22 – 23:35, engine-sheet, engine.403 crime lines — done, SANDBOX 1004 FREE):** one arm, n = PROD stage 135 + 1 file at `b673b42ad`, one C120 fire: PASS, 0 new Engine_Errors; pool not drawn (no hood over the crime bar). Bench code restored to **stage 135** (`bench-pushed-base.sha256`; one behind PROD), data resynced to live C119, guard 0, fire record cleared.

**Previous (2026-12-12 23:14, engine-sheet):** PROD = **stage 135 @270** (stage 134 + engine.403, 1 file at `411ae0c50`: `utilities/citizenDialMap.js` — the hood Friction pool draws no rent line; manifest `output/engine-sheet/2026-12-12-e403-crimepool/stage135.sha256` = the bench's arm m tree; landed on main by fast-forward `6bcaec5ae`; DEPLOY_HISTORY §PROD stage 135). **A push based on stage 134 now has a stale base — rebase on `stage135.sha256`.** First live fire C120 Sun 2026-12-13.

**Bench (2026-12-12 23:00 – 23:13, engine-sheet, engine.403 crime pool — done, SANDBOX 1004 FREE):** one arm, m = PROD stage 134 + 1 file at `411ae0c50`, one C120 fire: PASS, 0 new Engine_Errors; 0 hood-pressure lines (no hood over the crime bar), 0 retired rent lines, ordinary neighborhood lines 50. Bench code restored to **stage 134** (`bench-pushed-base.sha256`; one behind PROD), data resynced to live C119, guard 0, fire record cleared.

**Previous (2026-12-12 22:55, research-build):** PROD = **stage 134 @269** (stage 133 + engine.399, 6 files at `07f6c793d`: `phase03-population/updateCrimeMetrics.js`, `phase04-events/careJusticeService.js`, `phase07-evening-media/applyStorySeeds.js`, `phase10-persistence/buildCyclePacket.js`, `utilities/ensureCrimeMetrics.js`, `utilities/exportCycleArtifacts.js` — Crime_Metrics saves reported incidents, the reporting rate and arrests ÷ reported; the cycle packet and export show the reported pair; manifest `output/research-build/2026-12-12-e399-bench/stage134.sha256` = the bench's arm b tree; landed on main by fast-forward `924f09c22`, readers with it; DEPLOY_HISTORY §PROD stage 134). **A push based on stage 133 now has a stale base — rebase on `stage134.sha256`.** First live fire C120 Sun 2026-12-13.

**Previous (2026-12-12 22:19, engine-sheet):** PROD = **stage 133 @268** (stage 132 + engine.403, 1 file at `73b5f1f26`: `phase05-citizens/runNeighborhoodEngine.js` — the housing number no longer tints a resident's hood line to Friction; manifest `output/engine-sheet/2026-12-12-e403-friction/stage133.sha256` = the bench's arm k tree; landed on main by fast-forward `cda2567b6`; DEPLOY_HISTORY §PROD stage 133). **A push based on stage 132 now has a stale base — rebase on `stage133.sha256`.** First live fire C120 Sun 2026-12-13.

**Bench (2026-12-12 22:24 – 22:54, research-build, engine.399 the reported crime count — done, SANDBOX 1004 FREE):** a = PROD stage 133, b = + 6 files at `07f6c793d`, c = b with Temescal's Crime_Metrics row taken off the bench tab; one C120 fire each, all PASS, 0 new Engine_Errors. The arms started from one state (0 of 93 tabs differ before the fires); after, the engine's 13 crime columns, the census, the treasury and the ledgers are identical, the three new columns are on 22 of 22 rows, and the appended hood carries all 16 cells (`output/research-build/2026-12-12-e399-bench/RESULTS.md`). Bench code restored to **stage 133** (`bench-pushed-base.sha256`; one behind PROD), data resynced to live C119, guard 0, fire record cleared.

**Bench (2026-12-12 21:54 – 22:18, engine-sheet, engine.403 Friction tint — done, SANDBOX 1004 FREE):** j = PROD stage 132, k = + 1 file at `73b5f1f26`, one C120 fire each; both PASS, 0 new Engine_Errors. Read by counts: hood-pressure lines 34 → 0, ordinary neighborhood lines 35 → 50, rent-cause lines 3 → 2 (`output/engine-sheet/2026-12-12-e403-friction/RESULTS.md`). The live Simulation_Ledger differed between the syncs again. Bench code restored to **stage 132** (`bench-pushed-base.sha256`; one behind PROD), data resynced to live C119, guard 0, fire record cleared.

**Previous (2026-12-12 21:45, engine-sheet):** PROD = **stage 132 @267** (stage 131 + engine.403, 1 file at `3c92d3c30`: `phase03-population/generateCrisisBuckets.js` — the housing number is out of the crisis channels; manifest `output/engine-sheet/2026-12-12-e403-crisis/stage132.sha256` = the bench's candidate tree; landed on main by fast-forward `47bac7365`; DEPLOY_HISTORY §PROD stage 132). **A push based on stage 131 now has a stale base — rebase on `stage132.sha256`.** First live fire C120 Sun 2026-12-13.

**Bench (2026-12-12 20:51 – 21:41, engine-sheet, engine.403 crisis sign — done, SANDBOX 1004 FREE):** two runs of base (stage 131) and candidate (+ 1 file at `3c92d3c30`), one C120 fire each. Candidate PASS, 0 new Engine_Errors (run 2); run 1's candidate arm logged a bench Sheets service error in Phase 11 that did not recur. **Neither run is a tab-by-tab comparison: the LIVE Simulation_Ledger changed between the two syncs both times (17 rows, then 50)** — a two-arm bench that syncs each arm from live is not comparable while that goes on. No arm had a crisis row (`output/engine-sheet/2026-12-12-e403-crisis/RESULTS.md`). Bench code restored to **stage 131** (`bench-pushed-base.sha256`), data resynced to live C119, guard 0, fire record cleared.

**Bench (2026-12-12 20:24 – 20:36, research-build, engine.404 rebased — done, SANDBOX 1004 FREE):** g = PROD stage 130 + the 15 engine.404 files at `79d96441e`, dial 0.001 + 50 lines, C120 — PASS, 0 new Engine_Errors, same week as the stage 129 arm c (416 visits, 1 walk-in + 1 small call, hospital 308 / 614 / 613). Bench restored to **stage 130**, resynced, cleared.

**Bench (2026-12-12 19:03 – 19:37, research-build, engine.404 — done, SANDBOX 1004 FREE):** a = PROD stage 129, b = + 15 files at `b994ebeea` dial 0, c = cand dial 0.001 + 50 lines on the bench ECL, d = cand C121 on c's state — all PASS, 0 new Engine_Errors (`output/research-build/2026-12-12-e404-bench/RESULTS.md`). Bench code restored to **stage 129**, data resynced to live C119, fire record cleared. Not on PROD yet.

**Previous (2026-12-12 20:37, research-build):** PROD = **stage 131 @266** (stage 130 + engine.404 small visits to care, 15 files at `79d96441e`: 13 changed — `phase01-config/engine94SheetContract.js`, `godWorldEngine2.js`, `loadPreviousEvening.js`, `phase02-world-state/loadEventContentLedger.js`, `phase04-events/careJusticeService.js`, `chaosCarsEngine.js`, `phase05-citizens/generateCitizensEvents.js`, `phase09-digest/finalizeCycleState.js`, `phase10-persistence/buildCyclePacket.js`, `utilities/careJusticeAccounting.js`, `chaosCarsConfig.js`, `citizenDialMap.js`, `compressLifeHistory.js` — and 2 new: `phase05-citizens/careVisitEngine.js`, `utilities/careVisitConfig.js`; manifest `output/research-build/2026-12-12-e404-bench/stage131.sha256` = the bench's arm g tree; DEPLOY_HISTORY §PROD stage 131). The 50 approved lines are on live Event_Content_Ledger (rows 1535-1584, `source:careVisit`). **A push based on stage 130 now has a stale base — rebase on `stage131.sha256`.**

**Previous (2026-12-12 19:38, engine-sheet):** PROD = **stage 130 @265** (stage 129 + engine.403 Task 13, 1 file at `90abdd1ba`: `phase05-citizens/migrationTrackingEngine.js`; manifest `output/engine-sheet/2026-12-12-e403-lines/stage130.sha256` = the bench's arm e tree; landed on main by fast-forward `f1c87a3bc`; DEPLOY_HISTORY §PROD stage 130). **A push based on stage 129 now has a stale base — rebase on `stage130.sha256`** (engine.404's 15 files do not include this file; its bench base was stage 129). 38 `lifeEvent.move.*` rows on the live Event_Content_Ledger since 19:26. First live fire C120 Sun 2026-12-13. Pushed after research-build's engine.404 bench ended (19:37) and restored the bench to stage 129.

**Bench (2026-12-12 18:37 – 19:01, engine-sheet, engine.403 Task 13 — done, SANDBOX 1004 FREE):** d = PROD stage 129, e = stage 129 + 1 file at `90abdd1ba` (move lines from the line library), one C120 fire each with the 38 approved rows on the bench tab; both PASS, 0 new Engine_Errors; same five movers, only the words differ (`output/engine-sheet/2026-12-12-e403-lines/RESULTS.md`). Bench code restored to **stage 129** (`bench-pushed-base.sha256`), data resynced to live C119, guard 0, fire record cleared. The candidate is not on PROD.

**Previous (2026-12-12 16:23, engine-sheet):** PROD = **stage 129 @264** (stage 128 + engine.403, 3 files at `bf0bfc9c7`: `phase05-citizens/migrationTrackingEngine.js`, `phase05-citizens/neighborhoodTrajectoryEngine.js`, `phase05-citizens/generateCitizensEvents.js`; manifest `output/engine-sheet/2026-12-12-e403-entry/stage129.sha256` = the bench's arm c tree; landed on main by fast-forward `57976f174`; DEPLOY_HISTORY §PROD stage 129). **A push based on stage 128 now has a stale base — rebase on `stage129.sha256`.** First live fire C120 Sun 2026-12-13.

**Bench (2026-12-12 15:19 – 16:15, engine-sheet, engine.403 — done, SANDBOX 1004 FREE):** nine fires, all PASS, 0 new Engine_Errors: a = PROD stage 128 and b = + entry-only (1 file at `00b552588`), C120–C123 each from a fresh live sync; c = + the two ruled wordings (3 files at `bf0bfc9c7`), one C120 fire (`output/engine-sheet/2026-12-12-e403-entry/RESULTS.md`). Bench code restored to **stage 128** (`bench-pushed-base.sha256` — one stage behind PROD: the next booking pushes its own base), data resynced to live C119, guard 0, fire record cleared.

**Previous (2026-12-12 15:02, research-build):** PROD = **stage 128 @263** (stage 127 + engine.286 N31, 6 files at `becb5668f`: `phase04-events/generationalEventsEngine.js`, `phase05-citizens/bondEngine.js`, `phase05-citizens/generationalWealthEngine.js`, `phase05-citizens/maneuverEngine.js`, `phase05-citizens/runCareerEngine.js`, `utilities/compressLifeHistory.js`; manifest `output/research-build/2026-12-12-e286-bench/stage128.sha256` = the bench's arm g tree; DEPLOY_HISTORY §PROD stage 128). **A push based on stage 127 now has a stale base — rebase on `stage128.sha256`** (engine.403's two waiting branches: `migrationTrackingEngine.js` is not in this set, the base manifest is). The aim is inert on live until a wake writes the word in Reflection_Intake col L (engine.286 Task 7, not built). Bench SANDBOX 1004 code is at stage 127 — the next bench pushes its own stage 128 base.

**Previous (2026-12-12 14:06, research-build):** PROD = **stage 127 @262** (stage 126 + pipeline.133, 4 files at `50dfb2b21`: `phase03-population/updateNeighborhoodDemographics.js`, `phase03-population/applyDemographicDrift.js`, `phase05-citizens/judicialLifecycle.js`, `utilities/careJusticeAccounting.js`; manifest `output/research-build/2026-12-12-p133-bench/stage127.sha256` = the bench's arm b / c tree; DEPLOY_HISTORY §PROD stage 127). **A push based on stage 126 now has a stale base — rebase on `stage127.sha256`** (engine.286's merged tree is six other files on stage 126: no file overlaps, the base manifest does). First live fire C120 Sun 2026-12-13: the hood table steps to the city figure that Cycle (k about 9.2), hospital census on `cj-3`.

**Previous (2026-12-12 11:46, research-build):** PROD = **stage 126 @261** (stage 125 + engine.295, 2 files at `4d3d64a6d`: `phase05-citizens/generationalWealthEngine.js`, `phase05-citizens/applyBusinessDynamics.js`; manifest `output/research-build/2026-12-12-e295-bench/stage126.sha256` = the bench's arm 5 tree; DEPLOY_HISTORY §PROD stage 126). **A push based on stage 125 now has a stale base — rebase on `stage126.sha256`** (engine.286's bench candidate and engine.403 step 2's are both on stage 125; `generationalWealthEngine.js` is in engine.286's set — its merged tree is `stack-e295-e286`). Two live cells went with it: Business_Ledger!G71 (Oaks Annual_Revenue) 63,068,535 → 278,529,984; World_Config row 366 `clubRunningCosts_BIZ-00074` = 105,000,002.

**Bench (2026-12-12 14:17 – 14:40, research-build, engine.286 arm g — done, SANDBOX 1004 FREE):** g = PROD stage 127 + the merged tree's six files at `becb5668f`, 72 rows with the aim word, C120 from a fresh sync (`output/research-build/2026-12-12-e286-bench/run-g127.sh`, `logs/run-g127.out`, `logs/fire-g.out`). The pushed tree = `bench-pushed-127-cand.sha256` = the stage 128 candidate (`prod-push.sh` dry run matched it; **not pushed to PROD yet**). Bench code restored to **stage 127** (`bench-pushed-127-base.sha256`), data resynced to live C119, guard 0, fire record cleared.

**Bench (2026-12-12 12:30 – 13:23, research-build, pipeline.133 + engine.286 wide arms — done):** five fires, all PASS, 0 new Engine_Errors. pipeline.133 (12:30–13:00): a = PROD stage 126, b = stage 126 + 4 files at `50dfb2b21` (C120), c = a second fire on b's state (C121) — `output/research-build/2026-12-12-p133-bench/RESULTS.md`. engine.286 wide arms (13:03–13:23): the merged tree's six files at `becb5668f` on stage 126, 72 rows without and with the aim word — `output/research-build/2026-12-12-e286-bench/RESULTS.md` §Wide arms. Bench code restored to **stage 126** (pull-back = `output/research-build/2026-12-12-e286-bench/bench-pushed-126-base.sha256`), data resynced to live C119, guard 0, fire record cleared. The bench script's old versions were cleared 12-12 — the 200-version cap line below no longer holds.

**SANDBOX 1004 FREE, but its script project is at Apps Script's 200-version cap (2026-12-12 10:22, research-build):** `clasp deploy` on the bench refuses ("Script has reached the limit of 200 versions") — a push lands on HEAD, no new version is cut, and the web-app deployment stays at @398. No bench fire of new code is possible until old versions are cleared on the bench script's project history page (a browser action on the owning account; the same was done for PROD on 2026-11-21). State now, checked: bench HEAD = stage 125 (pull-back byte-equal to `stage125.sha256`), deployment @398 = stage 125 (cut 10:13 by the last restore), live resync verified 10:21, fire guard 0. The two engine.286 wide arms booked at 10:20 did not fire (the candidate push landed, the deploy refused, the restore push put HEAD back); their harness waits: `output/research-build/2026-12-12-e286-bench/run-wide.sh`. engine-sheet's engine.403 re-run needs the same clearing first.

**Bench (2026-12-12 01:55 – 10:14, research-build, engine.295 + engine.286 — done, SANDBOX 1004 FREE):** ten C120/C121 fires, 9 PASS + one checkpointed and resumed (engine.95), 0 new Engine_Errors beyond that checkpoint pair. engine.295 (02:00–03:05, `output/research-build/2026-12-12-e295-bench/RESULTS.md`): 1 = PROD stage 125; 2 = + club books `5b2703dca` (= 1); 3 = + the loss rule `498031d53`; 4 = tip `e38e2a8e4` with the bench copy's Oaks takings cell and running-costs dial; 5 = review fixes `2dc5f20e9` (= 4). engine.286 (03:05–03:41, `output/research-build/2026-12-12-e286-bench/RESULTS.md`): a = stage 125 + twelve planted wake rows; b = candidate `1d4dd1c34` + the same rows (= a); c = + the aim words; d = a second fire C121. Combined (10:00–10:14): s = stage 125 + both branches merged (`becb5668f` on `stack-e295-e286`, 7 files) with the aim rows and the two cells — the aims as arm c, the owner and the club as arm 5. After: bench code back to stage 125 (pull-back byte-equal to `stage125.sha256`), live resync verified 10:14, fire guard 0, C120 record and checkpoint cleared. Nothing of either build is on PROD. (The booking line first carried a wrong 02:25 stamp; it began 01:55. The session was suspended 03:50–10:00, the sandbox held and idle through it.)

**Bench (2026-12-11 23:03 – 12-12 00:22, engine-sheet, engine.403 step 2 — done, SANDBOX 1004 FREE):** a = PROD stage 125 (@385), b = stage 125 + 7 files at `c9e8efdbc` (@386, branch e403-s2), c = b with bench-only test rows; C120–C123 each: 12 fires, 11 PASS + c120 checkpointed and resumed (engine.95), 0 new Engine_Errors beyond its two checkpoint rows (`output/engine-sheet/2026-12-11-e403-s2/RESULTS.md`). Code restored to **stage 125 (@387 = PROD)**, pull-back byte-identical to `bench-pushed-base.sha256` there; data synced to live C119 (read-back verified, the test rows gone), guard 0, fire record C123 cleared. Script properties keep a `PREV_COST_MOVES_JSON` stamped 123 (base code never reads it). Free for the next user.

**Current (2026-12-11 22:30, engine-sheet):** PROD = **stage 125 @260** (stage 124 + engine.403 step 1, 1 file at `792f947a6`: `phase05-citizens/migrationTrackingEngine.js`; manifest `output/engine-sheet/2026-12-11-e403-s1/stage125.sha256`; DEPLOY_HISTORY §PROD stage 125). **A push based on stage 124 now has a stale base — rebase on `stage125.sha256`.** SANDBOX 1004 is FREE: code **@387 = stage 125** (= PROD, since the engine.403 step 2 bench 12-12 00:22), data synced to live C119, guard 0, fire record cleared.

**Bench (2026-12-11 21:25–22:18, engine-sheet, engine.403 step 1 — done, SANDBOX 1004 FREE):** arm a = PROD stage 124 (@382), arm b = stage 124 + `phase05-citizens/migrationTrackingEngine.js` at `792f947a6` (@383, branch e403-s1), each from a fresh live sync, C120–C123 in a row: eight fires PASS, 0 new Engine_Errors (`output/engine-sheet/2026-12-11-e403-s1/RESULTS-compare.txt`; the 20:29 run's files are in `void-2026-12-11-2029/` there). Code restored to **stage 124 (@384 = PROD)**, pull-back byte-identical to `bench-pushed-base.sha256`; data synced to live C119 (read-back verified), guard 0, fire record C123 cleared. Free for the next user.

**Bench (2026-12-11 20:29–20:48, engine-sheet, engine.403 step 1 — VOID, collision):** research-build booked the sandbox at 20:36 for the engine.375 final candidate while this run was live; both C120 arms HALT (bench World_Config and four other tabs emptied mid-run), the final sync failed read-back. engine-sheet is off the sandbox; it is research-build's until marked free. Note `docs/for-claude-review/2026-12-11-es-note-rb-sandbox-collision.md`. Re-run after.

**Current (2026-12-11 21:20, research-build):** PROD = **stage 124 @259** (stage 123 + engine.375, 1 file at `94bbce781`; manifest `output/research-build/2026-12-11-e375-bench/stage124.sha256`; DEPLOY_HISTORY §PROD stage 124). **A push based on stage 123 now has a stale base — rebase on `stage124.sha256`.** **SANDBOX 1004 is FREE:** code = stage 123 (one behind PROD; pull-back = `bench-pushed-base.sha256` there), data synced to live C119, guard 0, fire record C120 cleared. The 20:36 research-build run was void (booked over engine-sheet's engine.403 bench); the clean a3/b3 rerun ended 21:16.

**Bench (2026-12-11 19:36, research-build, engine.375 draft):** two C120 arms PASS, 0 new Engine_Errors (`output/research-build/2026-12-11-e375-bench/RESULTS.md`). SANDBOX 1004 code restored to **stage 123** (pull-back = `bench-pushed-base.sha256` there), data synced to live C119, guard 0, fire record C120 cleared. Free for the next user.

**Current (2026-12-11 17:51, research-build):** PROD = **stage 123 @258** (stage 122 + engine.394 Task 4, 3 files at `cb457dd0f`; manifest `output/research-build/2026-12-11-e394t4-bench/stage123.sha256`; DEPLOY_HISTORY §PROD stage 123). **A bench or PROD push based on stage 122 now has a stale base — rebase on `stage123.sha256`.** Bench SANDBOX 1004 = stage 123 (the candidate), data synced to live C119, guard 0, fire record C120 cleared. Free for the next user. Bench finding: between two live syncs ten minutes apart (17:28, 17:38) 41 CitizenBio cells changed on live — a bench diff in CitizenBio is drift unless the pre-fire snapshots agree.

**Current (2026-12-11 17:20, engine-sheet):** PROD = **stage 122 @257** (stage 121 + engine.381 A + the week count, 1 file at `d4738cc95`: `phase05-citizens/migrationTrackingEngine.js`; manifest `output/engine-sheet/2026-12-11-e381-ac/stage122.sha256`; DEPLOY_HISTORY §PROD stage 122). **A bench or PROD push based on stage 121 now has a stale base — rebase on `stage122.sha256`.** Bench SANDBOX 1004 **@368 = stage 121** (one behind PROD; restored after the three arms, pull-back = `bench-pushed-base.sha256` there), data synced to live C119, guard 0, fire record C120 cleared, checkpoint cleared. Free for the next user; the next push bases on stage 122.

**Current (2026-12-11 16:16, research-build):** PROD = **stage 121 @256** (stage 120 + engine.402, 2 files at `53c0372bf`: `phase05-citizens/processAdvancementIntake.js`, `phase05-citizens/migrationTrackingEngine.js`; manifest `output/research-build/2026-12-11-e402-bench/stage121.sha256`; DEPLOY_HISTORY §PROD stage 121). **A bench or PROD push based on stage 120 now has a stale base — rebase on `stage121.sha256`; engine.381's edit to `migrationTrackingEngine.js` (processRelocations_ reason block) merges clean with engine.402's (`git merge-tree` e402 × e381-two clean 12-11).**

**Bench (2026-12-11 15:58, research-build, engine.402):** SANDBOX 1004 code **@360 = PROD stage 120 + engine.402** (2 files at `53c0372bf`, manifest `output/research-build/2026-12-11-e402-bench/bench-pushed-cand.sha256`; @359 = stage 120), data synced to live C119, guard 0, fire records cleared. Arms a/b/c/d PASS, 0 new Engine_Errors (`RESULTS.md` there). Free for the next user; the next push bases on PROD.

**Bench (2026-12-11 15:16, engine-sheet, engine.381 A + B):** SANDBOX 1004 code **@358 = PROD stage 120** (restored, pull-back = `output/engine-sheet/2026-12-11-e381-two/bench-pushed-base.sha256`), data synced to live C119, guard 0, fire record C120 cleared. Arms a3/b3 (neutral) and a4/b4 (six flagged rows' Income planted past the bar, bench only) PASS, 0 new Engine_Errors from the candidate (`RESULTS-compare-final.txt`, `RESULTS-compare-plant.txt`). Free for the next user.

**Bench (2026-12-11 11:38, engine-sheet, engine.381 — run stopped by the builder):** SANDBOX 1004 code **@347 = PROD stage 120 + engine.381's three engine files at `83577367a`** (manifest `output/engine-sheet/2026-12-11-e381-bench/bench-pushed-cand.sha256`). Arm a (PROD @346) fired C120 PASS 163 s, 0 new Engine_Errors. Arm b never fired: the run was stopped as its live resync began (`logs/sync-b.out` holds only the env line). Bench data = arm a's post-C120 state, fire record C120 done; research-build's e396-nopay run before it also ended without its final sync. **Next bench user: resync from live, `clearfire cycle=120`, guard 0, then push their own base.**

**Current (2026-12-11 04:46, research-build):** PROD = **stage 120 @255** (stage 119 + the engine.396 Task 4 fix, 2 files at `3938f844d`; manifest `output/research-build/2026-12-11-e396-task4c/stage120.sha256`; DEPLOY_HISTORY §PROD stage 120). Bench SANDBOX 1004 **@343** = stage 120's tree, data synced to live C119, guard 0, fire record C120 cleared, no trial tab or plant left. **Bench finding (gap G-EC63):** a tab created inside a Cycle — by a phase or by an ensure intent — timed out every later save, three fires of three; make a new tab before the fire. Next bench user: engine-sheet engine.390 after Sun 2026-12-13, basing on `stage120.sha256` or what follows it here.

**Current (2026-12-11 03:32, research-build):** PROD = **stage 119 @254** (stage 118 + engine.396 Task 4, 2 files at `79c37d279`; manifest `output/research-build/2026-12-11-e396-task4/stage119.sha256`; DEPLOY_HISTORY §PROD stage 119). Bench SANDBOX 1004 **@341** = stage 119's tree, data synced to live C119, guard 0, fire record C120 cleared, the trial `School_Roll` tab deleted. Next bench user: engine-sheet engine.390 after Sun 2026-12-13, basing on `stage119.sha256` or what follows it here.

**Current (2026-12-11 02:41, research-build):** PROD = **stage 118 @253** (stage 117 + engine.396 Task 2a + 2b, 5 files at `7690dfb4c`; manifest `output/research-build/2026-12-11-e396-task2/stage118.sha256`; DEPLOY_HISTORY §PROD stage 118). Bench SANDBOX 1004 **@339** = stage 118's tree, data synced to live C119, guard 0, fire record C120 cleared, no trial plants left (checked: no `SchoolPath` column, no `School_Roll` tab). Next bench user: research-build engine.396 Task 4 (branch e396-4); engine-sheet engine.390 after Sun 2026-12-13, basing on `stage118.sha256` or what follows it here.

**Current (2026-12-11 01:44, research-build):** PROD = **stage 117 @252** (stage 116 + engine.396 Task 1, 4 files at `861f4f405`; manifest `output/research-build/2026-12-11-e396-task1/stage117.sha256`; DEPLOY_HISTORY §PROD stage 117). Bench SANDBOX 1004 **@337** = stage 117's tree (the e396 candidate), data synced to live C119, guard 0, fire record C120 cleared. Next bench user: research-build engine.396 Task 2a / 2b (tonight); engine-sheet engine.390 after Sun 2026-12-13, basing on `stage117.sha256` or what follows it here.

**Current (2026-12-10 10:41, research-build):** PROD = **stage 116 @251** (stage 115 + engine.395, 8 files at `eaa89d007`; manifest `output/research-build/2026-12-10-e395-prod/stage116.sha256`; DEPLOY_HISTORY §PROD stage 116). The builder's 179 chaos lines on live Event_Content_Ledger (rows 1318–1496, read back exact). Bench SANDBOX 1004 = stage 116's tree, data synced to live C119, fire record C120/C121 cleared. Next bench user: engine-sheet engine.390 (after the 369 Task 3 push, Sun 2026-12-13).

**Current (2026-12-10 09:04, research-build):** PROD = **stage 115 @250** (stage 114 + engine.394 Task 1, 6 files at `50f6669c5`; manifest `output/research-build/2026-12-10-e394-prod/stage115.sha256`; DEPLOY_HISTORY §PROD stage 115). Bench SANDBOX 1004 = stage 115's tree (the e394 candidate), data synced to live C119, guard 0, fire record C120 cleared. Next bench user: engine-sheet engine.390 (after the 369 Task 3 push, Sun 2026-12-13); research-build engine.395 when built.

**Bench (2026-12-10 ~02:30, engine-sheet):** SANDBOX 1004 **@329 = PROD stage 113 + engine.369 Task 3** (3 files at `d7b465f73`; manifest `output/engine-sheet/2026-12-10-e369-task3-s113/bench-pushed.sha256`) — the Task 3 PROD candidate; C120–C122 PASS, data synced back to live C119 (guard 60 after the sync); fire record C122 done — `clearfire cycle=122` first.

**Bench (2026-12-10 ~01:40, engine-sheet):** SANDBOX 1004 **@328 = PROD stage 112 + engine.390** (25 files + `utilities/unemployment.js` at `7dfb54bd4`, branch `e390`, which carries engine.369 Task 3; manifest `output/engine-sheet/2026-12-10-e390-bench/bench-pushed.sha256`); four fires C120–C123 PASS, then data synced back to live C119; fire record C123 done — `clearfire cycle=123` first. One stage behind PROD (113). Next bench push bases on `output/research-build/2026-12-10-e391-prod/stage113.sha256`.

**Current (2026-12-10 02:32, research-build):** PROD = **stage 114 @249** (stage 113 + engine.392, `culturalLedger.js` at `53467fae3`; manifest `output/research-build/2026-12-10-e392-prod/stage114.sha256`; DEPLOY_HISTORY §PROD stage 114). Bench SANDBOX 1004 **@331** = stage 114's tree (the engine.392 candidate), data synced to live C119, guard 0, fire record C120 cleared.

**Previous (2026-12-10 00:55, research-build):** PROD = **stage 113 @248** (stage 112 + engine.391, 17 files at `ca539ce6c`; manifest `output/research-build/2026-12-10-e391-prod/stage113.sha256`; DEPLOY_HISTORY §PROD stage 113). Bench as below, then taken by engine-sheet for engine.390 (expect @328).

**Previous (2026-12-10 00:43, research-build):** PROD = **stage 112 @247** (unchanged). Bench: SANDBOX 1004 **@327 = stage 112 + engine.391** (17 files at `a262be8f7`, one new — `phase07-evening-media/citizenScandal.js`; manifest `output/research-build/2026-12-10-e391-bench/bench-pushed-cand.sha256`), data synced to live C119, guard 0, fire record C120 cleared (no clearfire owed). Three C120 fires PASS (@326 PROD, @327 neutral, @327 scandals forced) — DEPLOY_HISTORY §Current sandbox. Next bench user: engine-sheet engine.390.

**Previous (2026-12-09 22:19, engine-sheet):** PROD = **stage 112 @247** (unchanged). Bench: SANDBOX 1004 **@325 = stage 112 + engine.369 Task 3** (3 files at `968f16029`; manifest `output/engine-sheet/2026-12-09-e369-task3-rebench/bench-pushed.sha256`), data synced to live C119 (58-column ledger: engine.390's `UnemployedSinceCycle`, `LastPay` added empty on live 2026-12-09; one C120 fire on it PASS, `output/engine-sheet/2026-12-09-e390/cols-bench/`); fire record reads C120 done — `clearfire cycle=120` before the next bench fire. Next bench push bases on `stage112.sha256`.

**Previous (2026-12-09 20:32, engine-sheet):** PROD = **stage 112 @247** (stage 111 + engine.380 R5: no athlete as the coworker on a shift line, `generateCitizensEvents.js` at `d54298608`; manifest `output/engine-sheet/2026-12-09-e380-prod/stage112.sha256`; DEPLOY_HISTORY §PROD stage 112). Bench: SANDBOX 1004 **@324 = stage 111** (one behind), data synced to live C119. Next bench push bases on `stage112.sha256`.

**Previous (2026-12-09 18:37, engine-sheet):** PROD = **stage 111 @246** (stage 110 + engine.380: work lines know the job, 8 files at `b478eb422`, one of them new — `utilities/workLines.js`; manifest `output/engine-sheet/2026-12-09-e380-prod/stage111.sha256`; DEPLOY_HISTORY §PROD stage 111). Bench: SANDBOX 1004 **@322 = stage 110** (one stage behind PROD; engine.380's arms ran there and were restored), data synced to live C119. Next bench push bases on `stage111.sha256`.

**Previous (2026-12-09 14:59, research-build):** PROD = **stage 110 @245** (stage 109 + engine.387: the night tells the week, 17 files at `32d980d9d`; DEPLOY_HISTORY §PROD stage 110). Bench: SANDBOX 1004 **@319 = stage 109** (one stage behind PROD; engine.387's arms ran there and were restored), data synced to live C119.

**Previous (2026-12-09 02:59, research-build):** PROD = **stage 109 @244** (stage 108 + engine.386: the business tax leaves the firm on tax day, three files at `b48da66e8`; DEPLOY_HISTORY §PROD stage 109). Bench: SANDBOX 1004 **@319 = stage 109** (engine.387's Task 8 arms pushed and restored, 2026-12-09 14:40), data synced to live C119.

**Previous (2026-12-09 01:46, engine-sheet):** PROD = **stage 108 @243** (stage 107 + engine.389's pay-floor hold; DEPLOY_HISTORY §PROD). Bench: SANDBOX 1004 **@305 = stage 108** (manifest `output/engine-sheet/2026-12-09-e389-hold/bench-pushed.sha256`), data synced back to live C119; fire record reads C121 done — `clearfire cycle=121` before the next bench fire. engine.369 Task 3 (benched @304 on stage 107, three disjoint files) stacks on stage 108 at its PROD push. Older pointers below are history.

**Current bench pointer (2026-10-20, engine.214 8a Cut B):** SANDBOX 1004 web app **@70 = stage 15** = stage 14 + `phase05-citizens/generateCitizensEvents.js` at `3ed34b61` (manifest `output/engine-sheet/stage15-e214b.sha256`), at C113 after the Cut B pair's leg B; **@69 = stage 14** (= PROD @151, rebuilt by the e305 bench push at `ea777cae`, manifest checked against `stage14-e305.sha256`) fired leg A. Each leg from `BASELINE-1004-C112b` + the bench MaritalStatus migration + the Generic_Citizens M–O header. Push `output/engine-sheet/2026-10-20-push-e214b-bench.sh <commit> <manifest> "<files>" ea777cae`; pair `2026-10-20-e214b-pair.sh`, receipt `2026-10-20-e214b-receipt.js`. Detail: plan engine.214 step 8 §Cut B bench. **Previous bench pointer (2026-10-19 late, engine.305):** SANDBOX 1004 web app **@68 = stage 13** (rebuilt by the bench push from `ac5acf2a`, = `output/engine-sheet/stage13-e304.sha256`), at C113 after the engine.305 pair's leg-A re-fire; **@67 = stage 14** (stage 13 + 2 engine.305 files at `ea777cae`, manifest `output/engine-sheet/stage14-e305.sha256` = PROD @151) fired leg B. Each leg from `BASELINE-1004-C112b` + the bench MaritalStatus migration + the Generic_Citizens M–O header. Push `output/engine-sheet/2026-10-19-push-e305-bench.sh <commit> <manifest> "<files>" ac5acf2a`; pair `2026-10-19-e305-pair.sh`, re-fire `2026-10-19-e305-legA2.sh`, receipt `2026-10-19-e305-receipt.js`. Detail: [[DEPLOY_HISTORY]] §PROD stage 14. **Previous bench pointer (2026-10-19 night, engine.304):** SANDBOX 1004 web app **@66 = stage 13** = stage 9 + 9 engine.304 Apps Script files at `ac5acf2a` (manifest `output/engine-sheet/stage13-e304.sha256` = the PROD candidate; at C123 after the cut 4 sitting + the D11 probe). Before that: @64 = stage 11 = stage 9 + 8 files at `fc89b332` (manifest `output/engine-sheet/stage11-e304.sha256`; push `output/engine-sheet/push-e304-bench.sh <commit> <manifest> "<files>" 25ee233c^`), at C133 after the 20-Cycle sitting from `BASELINE-1004-C112b` + MaritalStatus migration + the Generic_Citizens M–O header, and the arrival probe. Bench-only state: the M–O header and two probe rows. Detail: [[../plans/2026-10-08-engine-286-game-of-life-events]] §engine.304 Bench. **Previous bench pointer (2026-10-19, engine.302):** SANDBOX 1004 web app **@61 = stage 9** = stage 5 + the 8 engine.302 Apps Script files at `90eccf6e` (manifest `output/engine-sheet/stage9-e302.sha256`), at C114 after a 2-Cycle smoke from `BASELINE-1004-C112b` + the bench MaritalStatus migration. Push = `output/engine-sheet/push-e302-bench.sh <commit> <manifest>`; soak loop `output/engine-sheet/2026-10-19-e302-soakloop.sh`; readback `2026-10-19-e302-soakread.js` / `-smokeread.js`. Detail: [[DEPLOY_HISTORY]] §SANDBOX 1004 @58–@61. **Previous bench pointer (2026-10-19, engine.214 PROD wave):** SANDBOX 1004 web app **@57 = stage 5 = the PROD candidate** (stage 4p + 10 files at `81bca5ba`; manifest `output/engine-sheet/stage5-e214.sha256`), running the engine.300 soak from `BASELINE-1004-C112b` (sitting 1 C113–C122 PASS). **PROD @148 = stage 5** (pushed 2026-10-19 on the builder's go, see Live below). Soak done: C113–C132 20/20 PASS, bench at C132 on @57. Pair legs @54 (A) / @55 (B) / @56 (C). Resynced from live C112 2026-10-19 (84/84 tabs; World_Config 249 keys = live by key; guard 0), frozen as Drive copy `BASELINE-1004-C112` (`1orX0qlIQloaM5gqCRJa3LHdkwajIufmcbCTHUWHda4E`, builder's Drive via the Drive connector, service account reader; typed compare 0 diffs). Reset = `output/engine-sheet/2026-10-19-reset-from-baseline-c112.js` (titles asserted before the sync loads). Aim proven by a checkpoint-cell marker read through the bench script (`output/engine-sheet/2026-10-19-aimcheck.js`). Procedure: [[../plans/2026-10-10-engine-214-mood-per-hood]] §PROD wave procedure. **Previous (2026-10-18, engine.299 Task 13):** SANDBOX 1004 web app **@54 = stage 4p = PROD @147**; at C112 after the fire (resynced from live C111 13:40, guard 0, clearfire 112, clearcheckpoint, fired 13:49 `&expect=111`). Resync from live (and set fireGuardMinutes 0) before the next fire. Previous: @53 = 4o + caps + agy fold (no GameNight suffix, no least-used repeat); @49 = PROD 4o. Bench identifiers, so nobody digs again: spreadsheet `1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA` ("Sandox_104_c109-live_Simulation_Narrative", 84 tabs), script `1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2`, web app `AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC`. A resync from live copies live's `fireGuardMinutes` 60 — set it to 0 on the bench before `clearfire` / `clearcheckpoint`, or both are refused. @42 (11334296) fired C112 on live-C111 state: ok 131 s, persist 714/0, EE 4 → 4, LifeHistory_Log C112 1,658 lines / 1,136 graded / 139 inert (`docs/plans/2026-10-18-event-engines-move-dials.md` §Changelog).

**This file is protocol + CURRENT pointers only.** Per-wave proving narrative and bench-write logs go to the wave's own plan doc (builder rule 2026-08-30) or to [[DEPLOY_HISTORY]] — a session that finds itself writing a paragraph here is writing in the wrong file.

**Previous bench pointer (2026-10-17, engine.197 + engine.296 fix):** SANDBOX 1004 @40 = PROD 4l + `compressLifeHistory.js` (113e78aa) + `buildEveningFamous.js` (01ea836f); C112 ok 253 s (`output/engine-sheet/2026-10-17-engine197-bench-c112-@40.md`).

**Previous bench:** `SANDBOX 0908` (`1FFpUs98L0wrEcfAaQy6-Ir2xYiCq9baCc0SzqzAMrtM`) — RETIRED 2026-10-04: its script project hit Apps Script's 200-version cap (push lands, no new deployment; web app frozen @200 = `d7ac5fff`, C119). Full trail: [[DEPLOY_HISTORY]] §Retired sandboxes.


**Live (2026-11-19, 09:00 CST):** PROD = **stage 59** = stage 58 + `phase05-citizens/civicInitiativeEngine.js` at `f99ad848a` (an IND-led initiative can pass — the council vote counts each seat once, civic.49), web app **@194** — DEPLOY_HISTORY §PROD stage 59. Bench: SANDBOX 1004 **@215 = stage 59**, data synced back to live C116.

**Previous live (2026-11-19, 02:01 CST):** PROD = **stage 58** = stage 57 + the middle counts: every reader of a dial band reads the number (thirteen files, `a8f4ebe23`, engine.349 Task 14), web app **@193** — DEPLOY_HISTORY §PROD stage 58. Bench: SANDBOX 1004 **@214 = stage 58**, data synced back to live C116. No sheet write goes with it. Committed and not in this tree: engine-sheet's `phase05-citizens/civicInitiativeEngine.js` (civic.49, `f99ad848a`), benched and pushed by its own lane on top of stage 58.

**Previous live (2026-11-18, 21:58 CST):** PROD = **stage 57** = stage 56 + the other engines write a line by what it says (six files, `5c0c090bd`, engine.350 Task 7), web app **@192** — DEPLOY_HISTORY §PROD stage 57. Bench: SANDBOX 1004 **@212 = stage 57**, data synced back to live C116. The content tab is written and the speed keys set (`dialLineScale` 2, `dialDirectShare` 0.25) on live, by the builder the same night.

**Previous live (2026-11-18, 20:40 CST):** PROD = **stage 56** = stage 55 + the down side of the coded pools (one file, `176bd116f`), web app **@191** — DEPLOY_HISTORY §PROD stage 56.

**Previous live (2026-11-18, 15:37 CST):** PROD = **stage 55** = stage 54 + a coming-of-age line is not a graduation, the `employer` content condition (three files, `8252c6f57`, engine.350), web app **@190** — DEPLOY_HISTORY §PROD stage 55. Bench: SANDBOX 1004 **@210 = stage 55**, data synced back to live C116.

**Previous live (2026-11-18, 03:48 CST):** PROD = **stage 54** = stage 53 + engine.350 (lines move a dial by what they say — Career, Education, youth, Work, Media, Money; bets by size; eleven files, `0c85bcd03`), web app **@189** — DEPLOY_HISTORY §PROD stage 54. Bench: SANDBOX 1004 **@209 = stage 54**, data synced back to live C116.

**Previous live (2026-11-17, 18:52 CST):** PROD = **stage 53** = stage 52 + the Sad mood and the retirement echo (`utilities/citizenDialMap.js`, `utilities/compressLifeHistory.js` at `623bc326a`, engine.347 Tasks 12 and 13), web app **@188** — DEPLOY_HISTORY §PROD stage 53. Bench: SANDBOX 1004 **@208 = stage 53**, data synced back to live C116.

**Previous live (2026-11-17, 03:20 CST):** PROD = **stage 52** = stage 51 + the Flat affect key (`utilities/citizenDialMap.js`, `utilities/compressLifeHistory.js` at `b426c40c8`, engine.347 Task 4), web app **@187** — DEPLOY_HISTORY §PROD stage 52. Bench: SANDBOX 1004 **@207 = stage 52**, data synced back to live C116.

**Previous live (2026-11-17):** PROD = **stage 51** = stage 50 + engine.349 (dial speed keys, Dial_Moves / Dial_Pulse, wrong reads; nine files, `5da47216d`), web app **@186** — DEPLOY_HISTORY §PROD stage 51. Bench: SANDBOX 1004 **@206 = stage 51**, data synced back to live C116.

**Previous live (2026-11-16):** PROD = **stage 50** = stage 49 + the build-note writer fix (`bondEngine.js` at `9c3996a58`, `processAdvancementIntake.js` = `86174e9db` + the `9c3996a58` hunks only), web app **@185** — DEPLOY_HISTORY §PROD stage 50. Bench: SANDBOX 1004 **@202 = stage 50**, data synced back to live C116.

**Previous live (2026-11-16, 20:30 CST):** PROD = **stage 49** = stage 48 + engine.289 (`applyStorySeeds.js`, `v3NeighborhoodWriter.js`, `applyCityDynamics.js` at `9740bb3ef`), web app **@184** — DEPLOY_HISTORY §PROD stage 49. Bench: SANDBOX 1004 **@201 = stage 49** (versions cleared by the builder 2026-11-16), data synced back to live C116 after two proving fires.

**Previous live (2026-11-15, 18:47 CST):** PROD = **stage 48** = stage 45 + the feed word `off-season` (three files, `ccf50997b`) + `clearFireRecordAfterRollback` (`c4c929b40`), web app **@183** — stages 47 and 48 had no sandbox fire (bench at the 200-version cap); DEPLOY_HISTORY §PROD stages 46 → 48. Bench: SANDBOX 1004 @200 = stage 46 (`news`), behind PROD.

**Previous live (2026-11-08, 12:42 CST):** PROD = **stage 45** = stage 44 + `phase07-evening-media/buildContractSeeds.js` at `e15eb443f` (engine.334: story seeds add magnitudes only within one unit), web app **@180** — DEPLOY_HISTORY §PROD stage 45. SANDBOX 1004 @197 = stage 45 = PROD, data = live C114.

**Previous live (2026-11-08, 02:41 CST):** PROD = **stage 44** = stage 42 + the six engine.338b files at `e078c8b33` (the `question` trigger — the builder asks one citizen, privately; the intake door moves an existing citizen's employer / clock / key; the six post-sports jobs in the catalog; the wake files his answer), web app **@179** — DEPLOY_HISTORY §PROD stage 44. SANDBOX 1004 @196 = stage 44, data = live C114. Live Economic_Parameters 315 rows. Dashboard restarted. Builder re-runs Setup Sports Feed Validation for the dropdown word.

**Bench (2026-11-08, afternoon, engine-sheet):** SANDBOX 1004 **@197 = stage 45** = stage 44 + `phase07-evening-media/buildContractSeeds.js` at `e15eb443f` (engine.334; manifest `output/engine-sheet/stage45-e334.sha256`), data = live C114 after the final sync; C115 + C116 PASS, 0 Engine_Errors, deck = candidate 98/98 — DEPLOY_HISTORY §Current sandbox. = PROD since the engine.334 push (@180).

**Previous bench (2026-11-08, later, research-build):** SANDBOX 1004 **@196 = stage 44** = stage 42 + the six engine.338b files at `86174e9db` (the codex fold; manifest `output/engine-sheet/stage44-e338b2.sha256`), data = live C114 after the final sync; three fires PASS, 25/25 door checks twice — DEPLOY_HISTORY §Current sandbox. This is the PROD candidate's engine tree (`e078c8b33` adds Node files only).

**Previous bench (2026-11-08, research-build):** SANDBOX 1004 **@195 = stage 43** = stage 42 + the six engine.338b files at `506ca6b28` (the `question` trigger, the intake door whole, the pool; manifest `output/engine-sheet/stage43-e338b.sha256`), data = live C114 after the final sync; three fires PASS — DEPLOY_HISTORY §Current sandbox. Ahead of PROD (stage 42) until the fold candidate benches as stage 44 and ships.

**Previous bench (2026-11-07 night, research-build):** SANDBOX 1004 **@194 = stage 42** = stage 41 + `engine94SheetContract.js`, `godWorldEngine2.js`, `applyGameNightMoments.js` at `323311fc4` (engine.338 Task 2a; manifest `output/engine-sheet/stage42-e338a.sha256`), data = live C114 after the final sync — DEPLOY_HISTORY §Current sandbox.

**Live (2026-11-07, night):** PROD = **stage 42** = stage 41 + the three engine.338a files at `323311fc4` (post-career Income by Tier at the sports retirement flip: Tier 1 250,000 · Tier 2 120,000 from World_Config, the `[Retirement]` line names it, Tier 3–4 untouched), web app **@178** — DEPLOY_HISTORY §PROD stage 42. SANDBOX 1004 @194 = stage 42, data = live C114.

**Previous bench (2026-11-07, engine-sheet):** SANDBOX 1004 **@191 = stage 41** = stage 40 + `runHouseholdEngine.js` and `citizenDialMap.js` at `3184f9f50` (engine.335; manifest `output/engine-sheet/stage41-e335.sha256`), data = live C114 after the final sync — DEPLOY_HISTORY §Current sandbox.

**Live (2026-11-07, evening):** PROD = **stage 41** = stage 40 + `runHouseholdEngine.js` and `citizenDialMap.js` at `3184f9f50` (engine.335: a family's game-night line moves the fan dial one step by the night's result, on top of family), web app **@177** — DEPLOY_HISTORY §PROD stage 41. SANDBOX 1004 @191 = stage 41, data = live C114.

**Live (2026-11-07, afternoon):** PROD = **stage 40** = stage 39 + `applyEditionCoverageEffects.js`, `buildContractSeeds.js`, `applyStorySeeds.js`, `finalizeCycleState.js` at `c47769766` (engine.332: a coverage rating of ±3+ lands one lead seed on its beat's desk; the reaction row stays off next Cycle's seed gates), web app **@176** — DEPLOY_HISTORY §PROD stage 40. SANDBOX 1004 @189 = stage 40, data = live C114.

**Live (2026-11-07, later):** PROD = **stage 39** = stage 38 + `phase05-citizens/applyGameNightMoments.js` at `d9f6a7dfa` (engine.333: feed triggers to life history — retirement leaves the sports layer, injury fills the bed, 39-word routes), web app **@175** — DEPLOY_HISTORY §PROD stage 39. SANDBOX 1004 @187 = stage 39, data = live C114.

**Live (2026-11-07):** PROD = **stage 38** = stage 37 + the seven engine.331 files at `f82f19c72` (sports moments are this Cycle's rows; hot/cold at the streak bar; cold set, moods, fan sign), web app **@174** — DEPLOY_HISTORY §PROD stage 38. Stage 37 = stage 36 + `civicInitiativeEngine.js` at `2fc359eb4` (@173). SANDBOX 1004 @184 = stage 38, data = live C114.

**Live (2026-10-31):** PROD = **stage 35** = stage 34 + `runNeighborhoodEngine.js`, `processAdvancementIntake.js`, `mediaRoomIntake.js` at `57cef469` (engine.316 + pipeline.99), web app **@171** — DEPLOY_HISTORY §PROD stage 35. PROD = **stage 34** = stage 33 + `utilities/webTrigger.js` at `5043d7f6` (engine.317: the door takes the read key by fingerprint), web app **@170** — DEPLOY_HISTORY §PROD stage 34. PROD's Script Properties page keeps nothing it saves: a PROD value goes in by code. Before that: **stage 33** = stage 32 + `utilities/webTrigger.js` at `eb1ed5fa` (engine.317 read-only fire-record door), web app **@169**. Before that: PROD engine files = **stage 32** = stage 31 + `loadEventContentLedger.js` + `casinoLedgerEngine.js` at `7b0a93f5` (research.31: `$LEADER` and the night bet follow the points board), web app **@168** — DEPLOY_HISTORY §PROD stage 32. Earlier pointer: **Live:** PROD engine files = **stage 15** = stage 14 + `phase05-citizens/generateCitizensEvents.js` at `3ed34b61` (engine.214 8a Cut B: the hood trajectory reaches a citizen as a dial-gated reaction — brag / humble / complain / defend, 2:1 with the hood at neutral dials — not a fact about the hood; the storefront, new-spot and block's-energy lines are gone). Web app **@152**, pushed 2026-10-20 ~11:55 CDT by `bash output/engine-sheet/2026-10-20-push-e214b-prod.sh 3ed34b61 output/engine-sheet/stage15-e214b.sha256` (fresh PROD pull = stage 14; manifest pinned; the pinned deployment lists @152; pull-back 167 js + manifest byte-identical). Bench proof: 1004 pair C113 @69 (A) / @70 (B) + five-Cycle replicate + the draw probe (DEPLOY_HISTORY §PROD stage 15). Codex final gate 3 SHIP: `docs/research/2026-10-20-codex-engine214-cutB-final-gate3.md`. First live fire: C113, Sun 2026-10-25, stacked on stages 5, 9, 13 and 14. Rollback: `phase05-citizens/generateCitizensEvents.js` from `ea777cae` + version cut. Previous: **stage 14** = stage 13 + the 2 engine.305 files at `ea777cae` (`phase05-citizens/generateCitizensEvents.js`, `utilities/neighborhoodPulseMap.js`: a Neighborhood-kind line graded Down pulses its hood −1 instead of +1 — the crime-watch, rent, decay and down lines had been lifting their hoods). Web app **@151**, pushed 2026-10-19 ~21:55 CDT by `bash output/engine-sheet/2026-10-19-push-e305-prod.sh ea777cae output/engine-sheet/stage14-e305.sha256` (no sheet precondition; fresh PROD pull = stage 13; pull-back 167 js + manifest byte-identical). Bench proof: 1004 pair C113 @68/@66 (A) vs @67 (B), line sets identical, saved hood Sentiment B − A 15 hoods −0.01…−0.07, mean −0.026. Codex SHIP: `docs/research/2026-10-19-codex-engine305-recheck2.md`. First live fire: C113, Sun 2026-10-25, stacked on stages 5, 9 and 13. Rollback: the 2 files from `ac5acf2a` + version cut (DEPLOY_HISTORY §PROD stage 14). Previous: **stage 13** = stage 9 + the 9 engine.304 files at `ac5acf2a` (the family lottery: 1% tier-weighted draw links a background spouse / child / parent, the link waits in Generic_Citizens until usage brings it on wired; kids + women into the pool; the wake names linked family; own words are usage; the dead keep their family, the household declares a dead parent). Web app **@150**, pushed 2026-10-19 ~19:50 CDT by `bash output/engine-sheet/push-e304-prod.sh ac5acf2a output/engine-sheet/stage13-e304.sha256` (builder go; live Generic_Citizens M–O header written and read back first; fresh PROD pull = stage 9; pull-back 167 js + manifest byte-identical). Bench proof: 1004 @64 20/20 + @65 10/10 + probes, @66 = this tree. First live fire: C113, Sun 2026-10-25, stacked on stages 5 and 9. Rollback: data first (`output/engine-sheet/2026-10-19-e304-rollback-data.js --target live --apply --go`), then the 9 files from stage 9 + version cut (DEPLOY_HISTORY §PROD stage 13). Previous: **stage 9** = stage 5 + the 8 engine.302 files at `90eccf6e` (the bond system: five marital statuses, divorced + widowed court, widowing on death, no hood gate, no bond cap, deepening, wedding window 24–58, GC courtship, divorce on stacked crisis). Web app **@149**, pushed 2026-10-19 ~11:20 CDT by `bash output/engine-sheet/push-e302-prod.sh 90eccf6e output/engine-sheet/stage9-e302.sha256` (builder go; fresh PROD pull = stage 5 first; pull-back 167 js + manifest byte-identical). Live MaritalStatus migration landed first the same session (156 cells, backup `output/engine-sheet/2026-10-19-engine302-marital-backup-live.json`, read back clean). Bench proof: 1004 @58 soak 20/20 + @61 smoke = this tree. First live fire: C113, Sun 2026-10-25. Rollback: the eight files from `0125b59a^` + version cut (DEPLOY_HISTORY §PROD stage 9). Previous: **stage 5** = stage 4p + 10 files at `81bca5ba` — the engine.214/287/288 stack (mood per hood, the clusters gone, crime floor + half share, both seed lists into the mood gates) with the agy fold (holiday blocks before the Scenes boosts; carried seeds read the Cycle's calendar), and the engine.299 main-only three (unsigned chaos line out of the pool, rb's 22 bespoke up lines, the Estuary truck). Web app **@148**, pushed 2026-10-19 ~03:40 CDT by `bash output/engine-sheet/push-stage5-prod.sh` (builder go; fresh PROD pull matched 4p 168/168 first; pull-back 167 js + manifest = `output/engine-sheet/stage5-e214.sha256`). Live sheet the same session: `Advancement_Intake1!L3` `Lake Merrit` → `Lake Merritt`; the five `clusterAnchors_*` World_Config rows deleted (`output/engine-sheet/2026-10-19-delete-cluster-rows-live.js`, 252 → 247 rows, no other key changed — the 16 rows below shifted up, so the next bench resync needs the World_Config display check). Bench proof: SANDBOX 1004 @57 = this tree, the pair on live-C112 state and the engine.300 20-Cycle soak, 20/20 PASS (DEPLOY_HISTORY §SANDBOX 1004 @54–@57). First live fire: C113, Sun 2026-10-25 — first adoption of the two seed carry keys (`missing`, graceful), city sentiment steps down while the hoods rise. Rollback: clasp push from `output/engine299/prod-stage-4p-8acd5f30` + version cut. Previous: **stage 4p** = stage 4o + the 4 engine.299 Task 13 files in `output/engine299/stage4p-files.txt` at `8acd5f30` (the citywide EVENT_LIMIT caps gone from the neighborhood (6), generic (25) and game-mode (15) engines — SIM_DOCTRINE §1; the neighborhood pool holds only writable lines; the generic engine prefers a line no one drew this Cycle and repeats the least-used, never nothing; `GameNight` is a texture suffix). Web app **@147**, pushed 2026-10-18 14:07 CDT by `output/engine299/push-prod-4p.sh --go` from `output/engine299/prod-stage-4p-8acd5f30` (168/168 = `output/engine-sheet/stage4p-e299.sha256`, differs from 4o in exactly the 4 files, pull-back byte-identical). Review: agy `output/antigravity/2026-10-18-engine299-task13-caps-read.md` — builder 2026-10-18 13:30 "agy is enough, push the caps". Bench proof: SANDBOX 1004 @54 C112 on live-C111 state — ok 192 s, persist 747/0, EE 4 → 4, 2,344 lines, 0 inert, offender scan acceptanceEmpty true (`output/engine299/offenders-bench-c112-at54.json`). First live fire: C112, Sun 2026-10-18. Rollback: clasp push from `output/engine299/prod-stage-4o-c8235de3` + version cut (`push-prod-4o.sh` STOPs on HEAD drift by design). Previous: **stage 4o** = stage 4n + the 18 engine.299 files in `output/engine299/stage4o-files.txt` at `c8235de3` (every hardcoded event that fires moves a dial: each writer logs `<Kind>-<Dial>-<Up|Down>-<Band>` by what the line says or skips and counts; hood texture lines carry their own direction; moves graded on the citizen's record; mode writers graded; real-Oakland premise text out of the migration engine; the authored crime table emptied — builder 2026-10-18). Web app **@146**, pushed 2026-10-18 12:20 CDT from `output/engine299/prod-stage-4o-c8235de3` (168/168 = `output/engine-sheet/stage4o-e299.sha256`, pull-back byte-identical). Codex: `docs/archive/for-claude-review/2026-10-18-codex-engine299-rereview-2.md` (engine code SHIP). Bench proof: SANDBOX 1004 @49 C112 on live-C111 state — 2,249 lines, 0 inert, offender scan acceptanceEmpty true. engine.214/288/290 files on main are NOT in this stage. First live fire: C112, Sun 2026-10-18. Previous: **stage 4n** = stage 4m + `utilities/citizenDialMap.js` + `phase05-citizens/generateCitizensEvents.js` at `2854dc10` (engine.299 Task 1: every event that fires moves a dial — the graded form `<Kind>-<Dial>-<Up|Down>-<S|M|L>`, admission before any effect, a line with no signed fact is not written; bare `{}` kinds stay history). Web app **@145**, pushed 2026-10-18 05:19 CDT from `output/engine299/prod-stage` (168/168 = `output/engine-sheet/stage4n-e299.sha256`, pull-back byte-identical). Codex SHIP: `docs/archive/for-claude-review/2026-10-18-codex-engine299-task1-diff-review-4.md`. Bench proof: SANDBOX 1004 @44 C112 on live-C111 state. First live fire: C112, Sun 2026-10-18 (the Sunday cron). Previous: **stage 4m** = stage 4l + `utilities/compressLifeHistory.js` at `113e78aa` (engine.197: a LifeHistory line stamped past the current Cycle never folds or moves `DialState.folded`) + `phase07-evening-media/buildEveningFamous.js` at `01ea836f` (engine.296: a legend is MLB-origin and retired OR named a legend on RoleType) — **PROD web app @144**, pushed 2026-10-17 ~01:20 CDT by engine-sheet (`output/engine197/push-prod.sh --go`; fresh PROD pull matched 4l 168/168 first), pull-back 168 = `output/engine-sheet/stage4m-e197.sha256`. Stage 4l = 4k + `buildEveningFamous.js` at `173b9e49` (@143, `stage4l-e296.sha256`). Rollback: `output/engine296/prod-stage` (= 4l) push + version cut.

**Recent PROD bumps** (last 5 — older → [[DEPLOY_HISTORY]] §PROD deploy log):

| PROD | Date | Wave | Plan |
|---|---|---|---|
| @151 | 2026-10-19 | engine.305 hood pulse follows the line's sign — a Down-graded Neighborhood line pulses −1 (was +1) — 2 files over stage 13 (stage 14); bench 1004 pair C113, line sets identical, 15 hoods −0.01…−0.07 | [[../plans/2026-10-10-engine-214-mood-per-hood]] |
| @150 | 2026-10-19 | engine.304 family lottery — 1% tier-weighted links, kids + women into the pool, the wake names family, own words are usage, the dead keep their family — 9 files over stage 9 (stage 13); live Generic_Citizens M–O header first; bench 1004 @64 20/20 + @65 10/10 + probes | [[../plans/2026-10-08-engine-286-game-of-life-events]] |
| @149 | 2026-10-19 | engine.302 bond system — five marital statuses, courting widened, no bond cap, deepening, window 24–58, GC courtship, divorce on stacked crisis — 8 files over stage 5 (stage 9); live MaritalStatus migration first (156 cells); bench 1004 @58 soak 20/20 + @61 smoke | [[../plans/2026-10-08-engine-286-game-of-life-events]] |
| @148 | 2026-10-19 | engine.214 wave — mood per hood + 287/288 + agy fold, engine.299 main-only three — 10 files over stage 4p (stage 5); bench 1004 @57 pair + engine.300 soak 20/20 | [[../plans/2026-10-10-engine-214-mood-per-hood]] |
| @147 | 2026-10-18 | engine.299 Task 13 — the citywide event caps gone (neighborhood 6, generic 25, game-mode 15), generic variety (least-used repeat), GameNight suffix — 4 files over stage 4o (stage 4p); bench 1004 @54 C112 acceptance clean, 192 s | [[../plans/2026-10-18-event-engines-move-dials]] |
| @146 | 2026-10-18 | engine.299 Tasks 3/4/7 — every hardcoded event moves a dial; crime table reset — 18 files over stage 4n (stage 4o); bench 1004 @49 C112 acceptance clean | [[../plans/2026-10-18-event-engines-move-dials]] |
| @145 | 2026-10-18 | engine.299 Task 1: every event that fires moves a dial — graded tags, admission first, no unsigned line written — 2 files over stage 4m (stage 4n); bench 1004 @44 C112 | [[../plans/2026-10-18-event-engines-move-dials]] |
| @144 | 2026-10-17 | engine.197 a LifeHistory line stamped past the current Cycle never folds (13 spouses' Y3C29 counted, not repaired) + engine.296 Davis legend predicate — 2 files over stage 4l (stage 4m) | ROLLOUT engine.197, engine.296; codex `docs/archive/for-claude-review/2026-10-17-codex-dial-fixes-review.md` |
| @143 | 2026-10-16 | engine.296 the sports-legend sightings read the ledger's retired MLB-origin citizens, no hardcoded names — 1 file over stage 4k (stage 4l); 3 template Cultural_Ledger rows → Inactive | ROLLOUT engine.296; [[../plans/2026-10-16-celeste-dead-slice-legends-and-interview-guards]] |
| @142 | 2026-10-16 | engine.98 step 1 a household animal survives every dial rewrite (`DialState.pet`) — 2 files over stage 4j (stage 4k); Scout, Mags's cat, stamped on live POP-00005 | ROLLOUT engine.98; [[../plans/2026-09-26-future-build-ideas]] §engine.98 |
| @141 | 2026-10-16 | engine.285 (2–6) a fire killed mid-write no longer doubles or strands records — 6 files over stage 4i (stage 4j) | ROLLOUT engine.285; [[../research/2026-10-16-codex-engine285-hazards2-6-review]] |
| @140 | 2026-10-16 | engine.285 (1/6) the LifeHistory trim writes kept rows first, clears the tail after — `archiveLifeHistory.js` over stage 4h (stage 4i) | ROLLOUT engine.285; `docs/research/2026-10-08-codex-engine95-design.md` §7 |
| @139 | 2026-10-16 | engine.293 (1) the promotion door prices arrivals by the job — `checkForPromotions.js` over stage 4g (stage 4h) | ROLLOUT engine.293; [[../plans/2026-08-10-economy-native-rebuild]] §Read 2026-10-16 |
| @138 | 2026-10-16 | engine.291 fixes + engine.294 — `$LEADER` self-exclusion, a/an before `$PILOTROLE`, no raw-token fragment (2 files over stage 4f; stage 4g) | ROLLOUT engine.291, engine.294 |
| @137 | 2026-10-16 | engine.291 the city names who is flying UNDOCKED — 2 files over stage 4e (stage 4f) | ROLLOUT engine.291; [[../plans/2026-10-16-undocked-crossover-the-city-knows-its-pilots]] §Move 4 |
| @136 | 2026-10-16 | engine.292 a zero night pushes — `casinoLedgerEngine.js` over stage 4d (1 file; stage 4e) | ROLLOUT engine.292; agy `output/antigravity/2026-10-16-review-research29-undocked-crossover.md` §Hunt 3 |
| @64 | 2026-09-06 | engine.163 `describeUsageContext_` — packet stem stops at the ops key (1 file) | gap log G-EC57 (`output/production_log_run_cycle_c105_gaps.md`) |
| @63 | 2026-09-06 | engine.90 C8 ArchiveNote at exit + Traded gate in the migration engine | [[../plans/2026-08-21-citizen-archive]] |
| @62 | 2026-09-06 | engine.90 C6 heritage archive resolve + C12 GAS half | [[../plans/2026-08-21-citizen-archive]] |
| @61 | 2026-09-06 | engine.90 Citizen Archive code — allocator, resolver, Phase-11 mover (flag 0), restore planner | [[../plans/2026-08-21-citizen-archive]] |
| @58 | 2026-09-05 | engine.148 P3 door guard — Intake folds/refuses an authored hood | [[../plans/2026-09-05-hood-blind-engines-plan]] |
| @57 | 2026-09-05 | engine.148 P3 texture by place label + `Scenes` column | [[../plans/2026-09-05-hood-blind-engines-plan]] |
| @53 | 2026-09-05 | engine.99 #9 child areas are ledger truth | [[../plans/2026-08-02-neighborhood-truth-source-migration]] |
| @52 | 2026-09-05 | engine.131 T7 lit (option 2) + engine.134 T2–3 | [[../plans/2026-08-27-sports-coupling-restore]] |
| @51 | 2026-09-05 | engine.134 T4–8 + civic.18 4c/4d | [[../plans/2026-08-30-hood-identity-remainder-plan]] |
| @50 | 2026-09-04 | engine.109 household door | [[../plans/2026-08-16-new-life-intake]] |
| @49 | 2026-09-04 | engine.141 tracker readers retired | [[../plans/2026-08-31-c105-chase-sessions]] |

**Retired / contaminated sandboxes — never target these IDs** (full trail per ID: [[DEPLOY_HISTORY]] §Retired sandboxes):

| Sandbox | Spreadsheet ID | Why retired |
|---|---|---|
| `SANDBOX 0908` | `1FFpUs98L0wrEcfAaQy6-Ir2xYiCq9baCc0SzqzAMrtM` | Superseded by 1004 (2026-10-04): script project at the 200-version cap; carries bench-only synthetic BOARD-OUSD rows (A41:V47) and C118/C119 feed rows |
| `SANDBOX 0831` | `18BOJmzlO7EoaEhvUsUaqLIZvgrTC1yltUYk_Gz3I3W8` | Superseded by 0908 (2026-09-08). Carries BENCH-ONLY state that never replays: `Undocked_Draw` tab (18 rows, casts for c120–c122), 4 seeded `Undocked_Feed` rows at TargetCycle 121, the engine.175 C119–C121 proof slips; C107–C121 drift past live |
| `SANDBOX 0827` | `14-dUy_Uz_B90bKidZeBL-WHzhJ828kTpf24Lebu9GXA` | Superseded by 0831 (predates C105) |
| `SANDBOX 0814` | `1j1Xj6dcpxMImqz079w7bEf4N58R-ct_lOmVO2imEmsQ` | Superseded by 0827; drifted a cycle past live |
| `SANDBOX 0720` | `1SHlquj9iLCK129SQEcXcvFCNkuGMgwLItDPj_ERiofI` | Gone 2026-08-11, superseded |
| `SANDBOX 0717` | `1ZP9kiwjXngDNqOtnRby9jGxFZnSahpP3T9SLnJoTwS8` | Groundhog-era bench, superseded S328 |
| `SANDBOX 0716c` | `1erYtwSm8s6TczRTiLFbUQ302viC_MmVULWScITKRues` | **CONTAMINATED** — heritage/marriage bug, void canon |
| `SANDBOX 0716b` | `1reNGLnvimH5vmMs2opPylA1QRpNDKwiVRiN8aYXeAVU` | **CONTAMINATED** — same class as 0716c |
| `SANDBOX 0716` | `13Ri5mujcno19KGp4yF19ojQ8-TIVeATRWrxcfBnJJPw` | Superseded post-S320 |
| `SANDBOX 0715` | `1HgJPjcS4t6a5CGSOgDuQoRr8tTTc1OQfGfSS1wuuxgA` | Superseded post-S320 |
| `SANDBOX 0714` | `1wmZTGqIbYL7eVYCplq3iCb2oOGDZ0Inq-pWCtnD1lzc` | Superseded post-go-live copy |
| `SANDBOX_0702` | `1syShVWfudY0eCC9rnR7AWZ8-b-fs5RpJW2bhn6nZtzs` | Broken col-Q incident, do not deploy or write |

## Sandbox doctrine (vetting environment — Mike-direct 2026-07-06)

**All upgrades are vetted on the sandbox before a new live cycle runs.** If something
accidentally deploys to live, Mike can cycle live back via its version history — but the
sandbox is the intended target for anything unverified.

**Bench proof IS the gate (Mike-direct S328):** nothing is gated on a live run — the synced
bench is the same state as live, so the bench fire + sheet verify is the smoke. Live runs
clear whenever Mike fires them; they confirm, they don't gate.

### Groundhog proving loop (Mike-direct S328 — how engine waves ship)

The trigger token exists so the TERMINAL runs the proving loop itself, no Mike in the loop until the live fire:

1. **Build** on main, commit as-you-go.
2. **Push to bench** via the temp-dir route (sandbox `.clasp.json` written LAST, ID grep-verified — S316 gotcha).
3. **Bump the deployment** — `CLAUDE_CTL=1 npx clasp deploy --deploymentId AKfycbztm3… --description "<change>"`. **⚠️ `clasp push` alone does NOT change what the web-app fires (S325 incident)** — the deployment serves a PINNED version.

   **RELEARNED 2026-08-27, in a shape the S325 note did not cover — a deployment created BEFORE the script was authorized stays pinned to an unauthorized version, and bumping is what releases it.** The tell is that the failure *moves* instead of clearing, and neither code looks like an auth problem:

   | Response | Means | Fix |
   |---|---|---|
   | `403` + Drive "You need access" HTML | fresh script never granted OAuth consent | Mike opens the script, runs any function, accepts (standup step 3b) |
   | `404` + "Sorry, unable to open the file at this time" | deployment pinned to a pre-authorize version | **bump the deployment** — authorizing does NOT retroactively fix an existing one |
   | `200` + JSON | engine code reached | read `ok` / `error` |

   Both non-200s return **Drive-branded HTML, not JSON**, so they read as sharing or URL mistakes rather than deployment-version state — which is why S325's lesson did not transfer on sight. A 404 here does not mean the URL is wrong. The rule generalizes: **any time the served version could predate the current script state — new deployment, fresh authorize, new copy — bump before concluding anything from the response.** Curl with `-w "HTTP %{http_code}"` and read the code first; the HTML body is noise.
3b. **Seed the feeds** before every fire: `node scripts/seedSandboxFeeds.js --sheet-id <sandboxSheetId> --apply` (engine.330). Writes `SANDBOX-GENERIC` rows for the Cycle about to fire — coverage ratings and byline usage at N-1, one sports week per team at N — and skips a feed that already has its rows. `--check` exits 1 when a feed is still empty. Sandbox 1004 only; live and the baselines are refused.
4. **Fire:** GET `https://script.google.com/macros/s/<deploymentId>/exec?token=<CYCLE_TRIGGER_TOKEN>&expect=<cycleCount now on the bench sheet>` (engine.275: `expect` is mandatory; a repeated call is refused because the counter has moved). **After a reset, clear first** — the guard's admission record survives the sheet sync (trap 6): `clearfire cycle=<the Cycle it names>`, then `clearcheckpoint force=1`, then fire. Returns `{ok, ranMs, diag…}` JSON. **WARNING: any valid-token GET fires a FULL cycle — no ping mode.** Ask Mike for the Apps Script execution log when the JSON isn't enough.
5. **Verify** against the sandbox sheet via service account (explicit sheet ID — env default points at PROD). Run as many groundhog cycles as the change needs; repeat 2–5 until clean.
6. **Deploy proven code to live** (repo-root `CLAUDE_CTL=1 npx clasp push`, /deploy pre-flight).
7. **Terminal syncs the bench from live** for the next build wave: `node scripts/syncSandboxFromLive.js <sandboxSheetId> --apply` (S328, Mike-approved — replaces the manual version-history revert, which lost any direct writes postdating the sandbox's copy snapshot; live is the complete truth since every sheet write replays there). Values-only, batched under API write quota, oversized Media_Briefing cells truncated (regenerated display artifacts), read-back verified on the 5 biggest tabs. Dry-run without `--apply`. Refuses to run against the live ID. Bench 0720 is the PERMANENT bench under this model — no more per-wave sandbox stand-ups.

**The bench runs cold unless seeded (Mike 2026-11-01; engine.330):** the newsroom and the sports desk write `Edition_Coverage_Ratings`, `Citizen_Media_Usage` and `Oakland_Sports_Feed` on live only (measured at bench C130: ratings stop C111, sports stop C113). Step 3b fills them with generic rows before each fire: ratings = the median of each domain live rates in ≥4 of its last 8 rated Cycles, usage = live's latest published week of bylines, sports = an even week (`H:W A:L`, record +1-1) in each team's last live phase, `season-state` / `none` in off-season. `Advancement_Intake1` gets no rows; the media route fills it from the usage rows. A resync from live removes every seeded row. The rows are generic: they keep the reading paths warm, they are not the city. Bench world numbers are never quoted as the city.

**Sheet writes are a different animal (Mike-direct S328): anything not in CODE does not carry over.** A `clasp push` to live carries code only. Schema changes, new tabs, column adds, data migrations, backfills — anything written to the SANDBOX SHEET during proving — must be **replayed against the live sheet explicitly** (dry-run → apply → read-back verify, per protocol step 5). Track every bench-side sheet write during a wave and replay it at the live deploy, or live runs new code against old schema. Self-arming schema code (ensure*Schema_ patterns) re-arms itself on live's first fire and needs no replay — everything else does. **QUALIFIED 2026-08-15: only if the ensure fn actually has a cycle-path caller.** `ensureCrimeMetricsSchema_` does (`updateCrimeMetrics.js:122`); `ensureNeighborhoodDemographicsSchema_` does not, so nothing about it re-arms and its changes need an explicit replay like any other data migration. Verify the caller before relying on this sentence.

**PropertiesService is per-script (S328 finding):** prev-cycle state (PREV_EVENING_JSON etc.) does not copy with the sheet. A fresh bench's FIRST fire is a cold start — carry-dependent channels (hospital→crisis detection, streak-gated weather alerts, prevRate) only prove from the SECOND bench fire on. Don't read a quiet first fire as a failed channel.

**Cold starts must be declared (engine.122, 2026-08-19):** past cycle 1, `assertCarryForwardPresent_` ABORTS any fire that finds no carry-forward in script properties OR the `Carry_Forward_Store` tab — a missing memory is fatal, never a silent "first cycle" line (the C104 incident class). For a legitimate fresh-bench cold start, set script property `CARRY_FORWARD_COLD_START_OK=1` before the first fire; the override is consumed on use. (If the bench sheet was synced from live, the tab rides the sync and no override is needed.)

**No property wipe, ever again (engine.119 T3, 2026-09-06, PROD @59):** each carry-forward blob is cycle-stamped (`<key>_CYCLE` beside it) and `Carry_Forward_Store` is a 3-slot ring per key. A prop stamped at or past the cycle about to run is a self-ghost — a crashed run's, or a stale bench's after a re-sync — and the loader steps back to the ring's newest lower row on its own, reporting it as `carryForward` in the fire JSON. Recovery from a mid-Phase-10 crash is: re-fire. A bench re-sync no longer needs the three blobs deleted first (there are six props now: the three blobs + their `_CYCLE` stamps); a stale set is skipped and re-seeded from the synced tab.

### Verified bench run — exact sequence + the traps that bit (2026-08-15)

A full proving run executed end-to-end this session (4a + E2 → SANDBOX 0814 → fire
C109 → verify). The steps above are correct but under-specified in five places that
each cost a failure or a near-miss. This is the sequence that actually worked.

```bash
# 1. STAGE — fresh dir every time. Do NOT `rm -rf` a previous one; the rm-guard
#    hook blocks it and the run dies mid-setup.
STAGE=<scratchpad>/bench-s1 ; mkdir -p "$STAGE"
git archive HEAD | tar -x -C "$STAGE"        # HEAD, so commit first

# 2. CONFIRM THE HAZARD IS REAL, then overwrite LAST
grep -o '"scriptId": *"[^"]*"' "$STAGE/.clasp.json"   # => PRODUCTION id. Every time.
#    ...write the sandbox .clasp.json now, as the final setup step...
grep -q "$SANDBOX_ID" "$STAGE/.clasp.json" && echo OK    # must pass
grep -q "$PROD_ID"    "$STAGE/.clasp.json" && echo FAIL  # must NOT match

# 3. Confirm the staged copy carries the change you think it does (grep for a
#    marker from THIS commit — a stale staging dir looks identical otherwise)

# 4. PUSH + BUMP. `clasp push` alone changes nothing the web app fires (S325).
cd "$STAGE" && CLAUDE_CTL=1 npx clasp push -f
CLAUDE_CTL=1 npx clasp deploy --deploymentId <sandbox-deployment> --description "<change>"

# 5. SHEET WRITES — target explicitly, dry-run first, READ THE PRINTED TARGET ID
node scripts/<seeder>.js --sheet-id=<SANDBOX_SHEET_ID>            # dry
node scripts/<seeder>.js --sheet-id=<SANDBOX_SHEET_ID> --apply

# 6. FIRE — takes ~125s, which EXCEEDS a 120s default timeout. Background it or
#    raise the timeout, or the run reports failure on a cycle that succeeded.
```

**Traps, each one hit or narrowly avoided this session:**

| # | Trap | What happens | Guard |
|---|---|---|---|
| 1 | **`GODWORLD_SHEET_ID=<sb> node …` does not redirect** | `lib/env` loads dotenv with `override: true`, so the `.env` PRODUCTION id wins. The write lands on **LIVE**, silently, with correct-looking output. Caught by probe seconds before a 14-cell seed. | Script-level `--sheet-id=` set **after** the `lib/env` require; print the resolved id before writing; dry-run and read it |
| 2 | **`git archive` lands the PRODUCTION `.clasp.json`** | The S316 incident, still live — confirmed again this run. A staging dir looks ready but points at prod. | Write sandbox `.clasp.json` LAST; grep-verify sandbox present **and** prod absent |
| 2b | **`GODWORLD_SHEET_ID=<bench> node …` silently reads PRODUCTION** | `lib/env.js` loads the env file with `override: true`, so a shell-prefixed sheet ID is replaced by the prod ID at `require('./lib/env')`. Every read looks like the bench and is live. Caught 2026-08-29: a C108 bench fire appeared to have written nothing because all four verification reads were prod. | Set `process.env.GODWORLD_SHEET_ID` AFTER the `require`, or pass `--sheet-id` to a script that applies it itself. Confirm by reading a value that differs between bench and live (e.g. `Riley_Digest` last cycle). |
| 3 | **`ensure*` prefix ≠ self-arming** | `ensureCrimeMetricsSchema_` IS called each cycle (`updateCrimeMetrics.js:122`) so literal edits self-heal. `ensureNeighborhoodDemographicsSchema_` has **zero** cycle-path callers — an identical-looking edit is completely inert. | Before claiming a schema fix self-heals on live, `grep` for an actual caller. The naming convention is not evidence |
| 4 | **Verifying against a guessed column name** | Read `Cycle` on `Crime_Metrics`; the column is `LastUpdated`. `findIndex` returned −1, every row read as blank, and the run looked like a total failure when it had fully succeeded. | Dump the header row before asserting on any column. A uniform-blank result means suspect the index, not the data |
| 5b | **An HTTP 404 on a fire can mean the Cycle ran twice** | 2026-09-30: one GET answered 404 and the bench advanced two Cycles (C113 and C114); S509's C128 404 was the same shape. | After any non-200, read `World_Population` / `Cycle_Packet` for the last cycle before anything else; never re-fire to "retry" |
| 5 | **Fire exceeds the default command timeout** | 125s against a 120s default — the cycle succeeds, the caller reports timeout. | Background it or raise the timeout; then read the JSON, don't re-fire (a second GET runs a whole second cycle) |
| 6 | **After a bench RESET, the fire guard still remembers the last admitted Cycle** | 2026-10-10: the sheet synced back to C110 but the script property `FIRE_ADMISSION_JSON` still said "Cycle 112 admitted (done)". The first `&expect=110` was refused (engine.275) AND logged a `Phase1-FireGuard` row to Engine_Errors — a clean bench picks up a false error row. The record is one slot naming one Cycle; `clearfire` with a different `cycle=` is refused and names the right one. | **Reset → `clearfire cycle=<the Cycle the record names>` → `clearcheckpoint force=1` → fire.** Both clears are form-encoded POSTs with the token (a JSON body reads as `bad token`). If a refusal row landed anyway, name it in the readback — it is the guard working, not a cycle defect |
| 7 | **A long fire can return Google's HTML wrapper page instead of JSON** | 2026-10-10: C111 (207 s) and C112 (176 s) came back HTTP 200 with an HTML page (`ppConfig`, no `{ok:…}`); both Cycles had run to completion. Grepping the body for `"ok":true` reads a false negative — and a chained script that keys the next step on it stops (or, worse, re-fires). | Truth is the sheet: read `World_Config.cycleCount` and the last Riley_Digest row, then the Engine_Errors count. Never re-fire on an HTML body. Key a chain on the sheet state, not the response |
| 8 | **A `values.append` with `INSERT_ROWS` on World_Config shifts its cell formats one row** | 2026-10-30: after engine.206's bench appended a `sportsStreakHeadline` row, B24 (`lastRun`) and B25 (`cycleCount`) had traded number formats on SANDBOX 1004. A reset rewrites values, not formats, so `cycleCount` 112 read as the date 4/21/1900 and engine.275 refused the fire (one `Engine_Errors` row, bench advanced 0). | Before a bench run, compare World_Config `FORMATTED_VALUE` bench vs baseline; copy the baseline's `numberFormat` onto any differing cell (`updateCells`, fields `userEnteredFormat.numberFormat`). Format fixes survive later resets |
| 9 | **A second bench fire of a Cycle the bench already ran is not a controlled repeat** | 2026-12-08: C120 fired twice on SANDBOX 1004 from the same synced data. The carry-over values held in script properties were stamped 120 by the first fire, so the second skipped all 12 and recovered them from the sheet; one run also took the on-clock checkpoint. Outcomes differed (Status changes 2 vs 0, mints 2 vs 0) with no code cause shown. The closing sync also wipes `Engine_Run_Log`. | Prove a claim by a figure predicted before the fire, not by diffing two fires. Snapshot `Engine_Run_Log` after the fire and before the sync |

**What a clean proof looks like** — for reference, the C109 run: `{ok:true}`, 128
phases, then a per-claim read-back against the sandbox sheet with the *specific*
before/after numbers predicted in advance (District 22/22 not 8/22; Coliseum frozen
at 108 while Montclair moved to 109). Predicting the numbers before the fire is what
turned a passing cycle into a proof — and it is what exposed trap 3, since the
demographics prediction failed while the others held.

### Standing up a NEW sandbox (protocol, S318)
1. **Mike:** in Drive, File → Make a copy of the live spreadsheet (the bound Apps
   Script copies with it — automatically bound to the copy).
2. **Mike:** open the copy → Extensions → Apps Script → Project Settings → copy the
   **Script ID** to the terminal.
3. **Mike (REQUIRED — every new copy):** same Project Settings page → **Script
   Properties** → Add script property: `SIM_SSID` = the copy's own spreadsheet ID.
   Script Properties do NOT copy with the spreadsheet; without this the script
   falls back to the hardcoded LIVE id (`DEFAULT_SIM_SSID`,
   `utilities/utilityFunctions.js:182`) and the AIM-GUARD blocks every run.
   (S319 incident: SANDBOX 0714's first C102 fire died on exactly this — step was
   missing from the S318 protocol.)
3b. **Mike (REQUIRED — every new copy, added 2026-08-27):** open the bound script
   in the Apps Script editor, run any function once, and accept the
   authorization prompt. The manifest is `executeAs: USER_DEPLOYING` with zero
   declared `oauthScopes`, so a fresh copy has never granted consent and every
   web-app GET returns **HTTP 403 "You need access"** — which reads like a
   permissions/sharing problem and is not one. `clasp deploy` creates the
   deployment but cannot grant consent. (SANDBOX 0827's first fire died on
   exactly this — the same shape as the S319 `SIM_SSID` omission: a manual step
   the protocol did not name, found only at a first fire.)
3c. **Check `Carry_Forward_Store` FIRST (corrected 2026-08-31, SANDBOX 0831 finding)
   — only set `CARRY_FORWARD_COLD_START_OK` if it's actually empty.**
   `assertCarryForwardPresent_` reads two layers: script properties AND the
   `Carry_Forward_Store` sheet (`loadCarryForwardBlob_` falls back to it,
   `loadPreviousEvening.js:88-98`). That sheet copies with the spreadsheet — a
   copy made from a live sheet that already had carry-forward rows is NOT a
   cold start, even though script properties never carry over. Read the sheet
   before assuming. If and only if it's genuinely empty: Script Properties →
   `CARRY_FORWARD_COLD_START_OK` = `1` — the carry-forward gate would otherwise
   correctly abort the first fire (*"The world must not run without
   yesterday"*). **The override is one-shot, consumed on use** — setting it
   when the sheet already has data wastes it against a real cold start later.
   **Order matters: authorize (3b) BEFORE bumping the deployment**, or the
   deployment pins an unauthorized version and every GET 404s.
4. **Isolation is by construction** — verified S318: the engine contains zero
   `openById` calls; the bound script only ever touches its own container. No
   wrapper needed. (Node scripts are the only cross-container access and take
   explicit sheet IDs — never rely on env default when targeting a sandbox.)
5. **Terminal:** update THIS file's §Current state (new IDs, retire the old ones
   into the table above), then clasp push via the temp-dir route below, then
   replay any pending data migrations against the new sheet ID (dry-run → apply
   → read-back verify).
6. Triggers do NOT copy — sandbox cycles are Mike-fired from the sheet, which is
   the intended mode.

### Does a bench cycle contaminate the crons? No — verified empirically 2026-08-27

A bench fire runs the FULL engine, including packet builders, so the question
"is the sandbox updating cron packets?" is the right one to ask. It is not, and
here is the evidence rather than the reasoning:

**Live sheet after two bench cycles (C105, C106) — every value unchanged:**

| | before bench | after |
|---|---|---|
| `cycleCount` / `lastRun` | 104 / 8/19/2026 | 104 / 8/19/2026 |
| `Neighborhood_Map` max cycle | C104, `SportsSeason` off-season x22 | identical |
| `Cycle_Packet` | 63 rows, max C104 | identical |
| `Carry_Forward_Store` | 0 rows | 0 rows |

**Cron output after an overnight run:** 81 files touched in `output/`, and every
cycle-tagged cron artifact is `c104` — 56 of 56. The bench sheet id appears in
**zero** files under `output/`. No crontab entry sets a sheet id, so all 28 jobs
resolve `GODWORLD_SHEET_ID` to live from the env file.

**Why it holds structurally:**
- The cycle-path packet builders write only through `ctx.ss` — `buildCyclePacket_`
  uses `ensureSheet_(ctx.ss, 'Cycle_Packet', …)`, `buildMediaPacket_` likewise. On
  a bench fire `ctx.ss` IS the bench, so packets land on the bench sheet.
- The Drive exporters that *would* be shared — `cycleExportAutomation.js`,
  `exportCycleArtifacts.js`, `exportCitizensSnapshot.js`, `textCrawler.js` — are
  **not on the cycle path**; zero `safePhaseCall_` sites in `godWorldEngine2.js`.
  They are operator/trigger-fired. This matters because they resolve folders by
  NAME (`DriveApp.getFoldersByName('exports')`), and bench and live run as the
  same Google account, so they would collide. **Any future work that puts one of
  these on the cycle path breaks bench isolation** — that is the thing to guard.
- No outbound calls on the cycle path. The lone `UrlFetchApp` mention in
  `applyInitiativeImplementationEffects.js` is a comment; the code uses
  `require('fs')`, undefined in Apps Script, inside a try/catch.
- Crons are Node scripts reading live by env default; they never learn a bench id.

### Pushing to the sandbox

- **Sandbox clasp deploy:** copy repo to a temp dir, drop a `.clasp.json` with the sandbox
  Script ID + the project `.claspignore`, `CLAUDE_CTL=1 npx clasp push -f`. The production
  `.clasp.json` at repo root is never touched. (Route defined in
  [[../plans/2026-07-04-ripple-ledger-attribution]] §Sandbox identity.)
  **⚠️ `.clasp.json` is GIT-TRACKED with the PRODUCTION script ID** — any repo-copy step
  (`git archive | tar -x`, `cp -r`, `rsync`) lands the production ID in the staging dir.
  Writing the sandbox `.clasp.json` must be the LAST step before push, and every sandbox
  push is preceded by verifying the staged file carries the sandbox ID
  (`grep 1bT3o5r6 .clasp.json`). S316 incident: a re-extract over an existing staging dir
  silently restored the production ID and one sandbox-intended push landed on the
  production script.
- **Node scripts against the sandbox:** `GODWORLD_SHEET_ID` in the env points at
  **production** — always pass the sandbox explicitly.

  **⚠️ A SHELL VARIABLE DOES NOT WORK, AND FAILS SILENTLY TO LIVE (verified
  2026-08-15).** `lib/env` loads dotenv with `override: true`, so the `.env` file's
  production `GODWORLD_SHEET_ID` clobbers anything exported into the shell. Running
  `GODWORLD_SHEET_ID=<sandbox> node scripts/foo.js --apply` resolves straight back to
  the production id and **writes to LIVE** with no warning — confirmed by probe
  before a seed write, which would otherwise have landed on production. Any script
  that does `require('lib/env')` is affected, which is all of them.

  The target must be set **after** the loader runs — a `--sheet-id=<id>` flag that
  assigns `process.env.GODWORLD_SHEET_ID` post-require (see
  `scripts/seedNeighborhoodDistrict.js`, which also prints the resolved id before
  writing). **Before any sandbox `--apply`, dry-run first and read the printed target
  id.** Example of the pattern to follow, not to trust blindly:
  `node scripts/draftContentRows.js --cycle {XX} --apply --sheet-id 1wmZTGqIbYL7eVYCplq3iCb2oOGDZ0Inq-pWCtnD1lzc`
- Cycle runs are Mike-fired from the sandbox sheet.

### Sandbox sync value types

`scripts/syncSandboxFromLive.js` reads underlying values (`UNFORMATTED_VALUE`, date serials) and writes them with `RAW`. Formatted display strings are not a valid transport: percentages, currency, dates and booleans can change meaning when stored as text. Before declaring a proving reset equivalent, compare underlying values and types in World_Config, Carry_Forward_Store and the affected ledgers; matching row counts or displayed text alone is insufficient. The existing 49,900-character truncation remains limited in the verified C107 source to 11 historical Media_Briefing cells. D7 proving evidence: [[../plans/2026-08-29-employment-system-cascade]].

## Changelog

- 2026-09-14 (codex) — Sandbox sync preserves source value types; regression fails before the correction and passes 4/4 afterward. Critical-tab typed readback is part of reset acceptance.

- 2026-09-04 (S418, research-build) — Restructured to protocol + current-state only, per Mike-direct ("deploy.md needs to be a MD that is clear and concise + a changelog that serves it"). Full per-wave proving narrative (was ~250 lines of stacked history) relocated verbatim to new [[DEPLOY_HISTORY]]; added a §Current state section (bench/live one-liners + a 5-row recent-bumps table) and a retired-sandbox ID table replacing the full retired-sandbox prose. 366 lines → ~185 lines.
