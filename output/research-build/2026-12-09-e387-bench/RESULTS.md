# engine.387 Task 8 — sandbox proof, SANDBOX 1004, 2026-12-09 (research-build, S823)

Bench only. PROD script was pulled (read) and never pushed. Every sheet write targeted the bench sheet (`1tByPpT8…8YcA`, the
target printed before each write: `logs/run-*.log`). No commit.

**Verdict: PASS.** Every sandbox Acceptance item (1, 2, 3, 4, 5, 7, 8, 9) passed on real bench rows. The one half the bench
could not show is item 3's cross-hood half: fire 1 carried night spots in only one hood. As the plan provides, that half
was read from `contentLedgerCompose.test.js` instead (143/143).

## What ran

PROD pull = `stage109.sha256` (166 files; PROD stage 109 @244). In all 17 engine.387 files, PROD = `5ba1a017b`. So each
arm = PROD plus exactly that arm's diff (`push.sh`: file list, marker and pull-back checks).

| Arm | Code | Bench version | Fires |
|---|---|---|---|
| (i) baseline `t12` | PROD + Tasks 1–2 = the 12 engine files at `7b9736ee0` | @308 | C120 PASS, 282 s |
| (i) candidate `t123` | PROD + Tasks 1–3 = the 14 engine files at `a46cb8596` | @309 | C120 PASS |
| (ii) candidate `cand` | PROD + Tasks 1–6 = the 17 engine files at `32d980d9d` | @310 | C120 checkpointed at 215 s, then resumed (engine.95, 133 s); C121 PASS |
| (ii) baseline `base` | PROD stage 109 as is | @311 | C120 PASS; C121 PASS |

**Part (i) is PROD + T1–3 against PROD + T1–2, not PROD + T3 against PROD.** Task 3 cannot stand alone:
`finalizeCycleState.js` (Task 3) calls `playedClubPhase_` and reads `gamePhase`, and Task 2 adds both
(`utilities/sportsWeekRecord.js`, `applySportsSeason.js`). The two arms differ in exactly Task 3's three files:
`loadEventContentLedger.js`, `generateCitizensEvents.js` and `finalizeCycleState.js`.

**Per arm:**
1. push, pull back byte-identical, cut a version, wait at least 335 s;
2. `syncSandboxFromLive.js` (read-back verified), guard 0, clearfire, clearcheckpoint (`reset.sh`);
3. all-tab snapshot (`snap.js`; 92 tabs, full copies in the session scratchpad, hashes in `snaps/`);
4. seed and fire (`fire.sh`), with a post-fire snapshot after each fire.

**Calendar (from the code):** `cycleOfYear = ((C-1) % 52) + 1`. C120 = position 16: no holiday, and 16 % 4 = 0, so not
First Friday. C121 = position 17. Fire 1 is a week with no calendar vibe. The run log confirms "Calendar: none (none) |
FirstFriday: false".

**Feeds, identical on every arm (`feed.js`, then `scripts/seedSandboxFeeds.js`):**
- Fire 1: one Oaks `game-result`, SeasonType `playoffs`, WeekRecord `H:W`, Team Record 16-4, Streak W1.
- Fire 2: one Oaks `season-state`, SeasonType `playoffs`, WeekRecord `none`.
- The seeder skipped the Oaks on every fire ("Oaks: sandbox has a C12x row, skipped"). It added an A's off-season
  `season-state none` row plus the ratings and byline rows.

Live already carried two things the plan names, so the bench added neither:
- **A C120 Oaks `rumor` row** (early-season, blank WeekRecord, trade-rumor). It rides every sync and stays: it is no game.
- **Three aired Undocked_Feed rows at TargetCycle 120.**

Run log, fire 1: `sportsWeek Oaks: g 1 h 1 w 1 l 0 lens playoffs`. Fire 2: `Oaks: g 0`.

**Task 9 content (bench only, `ecl.js`, loaded before fire 2 on both pair arms so the inputs match):**
- 61 mood rows plus rows 335 and 1166 set to the plan's conditions and Active yes.
- Preflight through the real loader at HEAD: skipped +0, lines +63, 0 shared 40-character heads, one `dial:` tag each,
  tokens ⊂ slots. Read back: 61 `auth:agy-1209` rows, both rows' cells as written.
- **This is a bench draft, not the approved Task 9 load.** The plan fixes the words, PoolKeys, base and fixed conditions,
  the left-out five and worked rows 1–6. Every other row's `dial:` tag, evening kind and voice condition is this bench's
  reading of agy's annotation against the plan's voice table (`ecl-rows.json`). One judgment: community-pride #4 is the
  "annoyed" voice, so it gets no `fandom<=40` term; the diner rule is applied to the sports diner line only.
- Arts hood from the bench Neighborhood_Map: KONO.

**Bench ECL rows with an enum `|` term before part (i): 0** (`logs/enumcount-before-i.out`). The PROD and HEAD loaders
agree on it: 1,171 lines, 1 skipped.

## Acceptance (candidate unless named)

| # | Result | Evidence (bench rows) | Input that would have failed it |
|---|---|---|---|
| 1 | PASS | Riley NightLife `volume` = snapshot `nightlifeVolume`: C120 4/4, C121 3/3. Riley T = EveningMedia `streaming`: C120 "reality-show bump" both, C121 "city-impact livestream spike" both. Baseline: Riley 4 vs carried **10** (C120), 3 vs **10** (C121); EM "indie film showcase" vs T "reality-show bump" | the second volume write (`cityEveningSystems.js:261`) or `buildEveningMedia`'s own stream pick, i.e. PROD |
| 2 | PASS | **Fire 1:** Texture_Trigger_Log `playoff_energy@Jack London`, `watch_party_crowds@Downtown`, `playoff_buzz` (once each); one hook "PLAYOFFS: Championship stakes…"; story seeds SPORTS@Jack London and NIGHTLIFE@Jack London (`t: sports` on `PREV_STORY_SEEDS_JSON`); "Oakland Sports Tonight - Playoff Special"; vibe `game-night`. **Fire 2:** 0 SPORTS texture rows, 0 phase hooks, 0 sports seeds, "Oakland Sports Tonight", vibe `quiet`, none of the 6 Playoffs / SportsBase event names in Riley CityEvents | baseline fire 2, the same feed on PROD: all three playoff textures, the PLAYOFFS hook, both seeds, "Playoff Special" and vibe `game-night`, with Oaks g 0 |
| 3 | PASS (cross-hood half from the Node test) | Fire-1 snapshot: `clubNight` {A's: played false, Oaks: played true / playoffs}, `nightClubPhase` "playoffs"; gameWeek on Dockside Comedy Club (BIZ-00195) and Jack London Square Markets (BIZ-00033). Fire 2 Content_Telemetry: only `evening.mood.game-night` has eligible > 0. NIGHTSPOT row "watched the whole room…" eligible 81, draws 1; BROADCAST row "had to mute the group chat…" eligible 852, draws 6; "got pulled out…" eligible 58, draws 0; composeNull 0 on every mood row. 7 mood lines written; the one with PlaceId is POP-00318 Carter Harris (home Downtown, current outabout 63.8 on the post-C120 ledger fire 2 started from, so a traveler): "watched the whole room at Dockside Comedy Club go dead quiet on a free throw…", PlaceId BIZ-00195, `nh:Jack London`. The other 6 are `$BROADCAST` lines ("…to watch Oakland Sports Tonight - Playoff Special without spoilers last night"), no PlaceId. Fire 1 carried one night-spot hood only (Jack London), so "a non-traveler binds only their own hood's spot" is read from `contentLedgerCompose.test.js`: "two spots in two hoods: a Jack London resident under the traveler bar binds only Harbor Tap, in the words and in PlaceId" ok, 143/143 | another vibe's PoolKey eligible; composeNull > 0; a PlaceId not a carried bizId, or a non-resident under the bar |
| 4 | PASS | Fire 1 log: "game-week bars 14 at 0.08pp", "0 closing now". First night spot: Dockside Comedy Club (Jack London, gameWeek). First restaurant: Jack London Square Markets (gameWeek), then MacArthur Kitchen (Laurel, plain). Both are on Business_Ledger, neither archived. Sighting venues: SpeedyBurger West Oakland (Fast Food & Quick Service), Lakeshore Cafe (Cafe / dining), Dragon Gate Lounge (Nightlife & Entertainment). Baseline sighting venues for contrast, sectors from Business_Ledger: C120 Golden Lotus Market (Retail); C121 Basin Grocer (Retail) and Adams & Daughters Antiques (Antiques Shop), all outside the evening index. Candidate C121: Dockside Comedy Club (Comedy Club), Prescott Natural Foods (Natural Foods Grocery, inside the index by its `food` pattern), Parkedge Diner (Restaurant & Dining) | no moved id leading a list; a Retail or Antiques venue |
| 5 | PASS | Riley EveningMedia tv = ["UNDOCKED","Cultural Spotlight","Late Shift Live"]; snapshot tv the same. Baseline, same three aired rows: ["Cultural Spotlight","Late Shift Live","Spring Lineup"] | PROD |
| 7 | PASS | Content_Telemetry Skipped 1 → 1, LineCount 1171 → 1234 (C120 → C121). Rows 335 / 1166: eligible 64 each on fire 2, draws 0. PROD's loader on the same tab: skipped 64, lines 1171, so it fails the new rows closed. The negative half (no `clubNight` / played false gives 0) is a Node pin ("a snapshot without clubNight … never draw" ok) | a skipped count that moved |
| 8 | PASS | Candidate new Engine_Errors: 2, both engine.95 info rows at C120 (`Phase10-Checkpoint` at 215 s, `Phase11-CheckpointResumed`). C121: 0. Baseline: 0 | any other new row |
| 9 | PASS | t12 vs t123, C120 LifeHistory_Log, 3,518 rows. POPID, Name, EventText, Neighborhood, Cycle and WithPopId are equal row for row; EventTag is equal once `place:` tags are removed. PlaceId differs on 6 rows, all evening dinedOut / nightOut / sawFamous (e.g. POP-00318 "grabbed a late bite at SpeedyBurger last night" "" → BIZ-00051). rngDraws are 37,316 in both arms (`logs/compare-i.out`) | any other difference |

Items 6 and L1–L3 are not sandbox items (Node tests and live reads).

## Tabs, arm against arm

**Part (i), t12 vs t123 at C120:**
- 82 tabs IDENTICAL. 5 are equal except LastUpdated / Timestamp / run record: Citizen_Archive, Engine_Run_Log,
  Initiative_Tracker, Simulation_Ledger, WorldEvents_Ledger.
- 5 tabs differ:
  - **Carry_Forward_Store:** PREV_EVENING_JSON gains `clubNight` / `nightClubPhase`, and city-event tags are reordered
    source first (Task 3).
  - **LifeHistory_Log:** 6 PlaceIds (Task 3).
  - **Riley_Digest:** an embedded `timestamp` inside WorldEvents only.
  - **Story_Hook_Deck:** HookId, a fresh `Utilities.getUuid()`, on 63 rows.
  - **World_Config:** `lastRun`.

**Part (ii), base vs cand at C120:** 75 tabs IDENTICAL, including Business_Ledger, City_Treasury, Simulation_Ledger (all
but LastUpdated), Household_Ledger, Neighborhood_Map, Dial_Moves, Event_Content_Ledger, Oakland_Sports_Feed,
Undocked_Feed, WorldEvents_V3_Ledger and Content_Telemetry. Each of the 14 that differ is named to a task; the Texture_Trigger_Log row is named by arm only:

- **Carry_Forward_Store:** the evening snapshot (Tasks 1, 3, 4, 6) and the story / contract seed carries (the city events
  and the game-night ripple below).
- **LifeHistory_Log:** 39 game-night rows gain `club:Oaks` (Task 5); 6 rows gain `place:` / PlaceId (Task 3). Texts are
  identical.
- **Media_Ledger:** NightlifeVolume 10 → 4 on 3 rows (Task 1).
- **WorldEvents_Ledger:** the volume column 10 → 4 (Task 1).
- **Riley_Digest:** EveningMedia, EveningFood, NightLife and CityEvents (Tasks 1, 2, 4, 6).
- **City events, and the Ripple_Ledger and Story_Seed_Deck rows that follow them:** Task 2 opens the Playoffs / SportsBase
  pools in a played week, which changes the weighted draw. The candidate drew no sports event. Baseline drew East Oakland
  Stabilization Panel / Uptown Outdoor Gallery / Downtown Noon Music / Fruitvale Bloom; candidate drew Uptown Outdoor
  Gallery / Lake Merritt Book Market / Fruitvale Bloom / KONO Arts.
- **Ripple_Ledger game-night text:** "The town watched the Oaks" (Task 5).
- **Texture_Trigger_Log:** one extra COMMUNITY `foot_traffic@Temescal` (run log "Textures: 16" base vs 17). It is present in t12,
  t123 and cand and absent in base, so Tasks 1–2 introduce it. **Not traced to a line.** The run logs differ in nothing
  else before Phase 6 (`textureTriggerEngine_`, `godWorldEngine2.js:810`). The hood textures after it are identical, so
  the stream did not shift wholesale. Total draws are equal (37,316), which fits one draw fewer before Phase 6 and one
  more here, but that is not proven. **Unexplained at the line.**
- **World_Config:** `lastRun`, plus the two seeded dials `eveningSameHouseSlots` 1 and `eveningUndockedOnTv` 1 (Task 4,
  "engine.387 config ready: seeded 2 row(s)").
- **Cycle_Packet:** the C120 packet's EVENING lines, Nightlife, Restaurants, CrowdHotspots and CrowdMap: the same-house picks (Task 4) and the crowd map that follows the city events and spots (Tasks 2, 4).
- **Engine_Errors / Engine_Run_Log / _CycleCheckpoint:** the candidate's checkpoint and resume.

**At C121** the two arms start from different C120 worlds. The candidate also draws the Task 9 rows, which PROD skips. Each
arm carries its own volume, stream, city events and snapshot, so rng diverges from Phase 5 (C121 draws: base 39,033, cand
37,825), and 34 tabs differ. Those cells are not attributed one by one; no acceptance item reads C121 identity.

## Surprises / notes
- **Story seeds are not on Story_Seed_Deck.** `applyStorySeeds_`'s list has not reached the deck since saveV3Seeds v4.0
  (`applyStorySeeds.js:1416-1417`). Item 2's seed half is read from the `PREV_STORY_SEEDS_JSON` carry
  (`compactStorySeeds_`). The plan's "story seed" means that list.
- **The candidate's fire 1 checkpointed and the baseline's did not.** The candidate resumed cleanly. The e386 kit saw the
  same split the other way round. This is not a code difference under test.
- **Plan wording, item 3:** "fire 1's synced snapshot carries ≥2 night spots in two hoods". The snapshot that matters is the
  one fire 1 writes, which fire 2 reads. It carried one spot, so the cross-hood half went to the Node test, as the plan
  allows. Business_Ledger was not seeded: it is outside this run's allowed bench data.
- **The kit fixes I made are bench tooling only:** cycle parsing of `~`-prefixed Engine_Run_Log cells, and the A7 key
  match.

## Bench state after (read back, `logs/final-code.out`, `logs/verify-final.out`, `logs/reset-final.out`)
- **Code:** bench pulled = `stage109.sha256` (166 files). Deployment @311 "bench = PROD stage 109".
- **Data:** synced from live C119. 89 of 91 live tabs are byte-equal. World_Config differs from live in
  `fireGuardMinutes` only (bench 0, live 60), and the engine.387 dial rows are gone. Media_Briefing differs by the sync's
  documented long-cell truncation. Spot_Diag is bench-only (present before this run).
- **Guard and checkpoint:** cycleCount 119 (a number); fire record for C121 cleared, and a second clearfire afterward reads
  "no readable fire record"; clearcheckpoint returned nothing held; checkpointForce 0 (never touched).
- **Versions:** the bench is at @311. DEPLOY.md §Current state still says @307; that file is not edited here.

## Not done
- Pre-mortem 1's per-reader counts before and after one volume (buzz lines, micro-event, drift labels): not counted.
  Two readers' records do show 10 → 4: Media_Ledger NightlifeVolume and WorldEvents_Ledger.
- P2 (lift ids ⊂ sportsWeekBars ids): not counted. The bench log gives only N = 14.
- C121 differences between arms: attributed as a class (different C120 starting world, rng diverged), not cell by cell.

## Files
`push.sh` `reset.sh` `fire.sh` `run-arm.sh` `benchfire.js` (copy, logs repointed here) `snap.js` `feed.js` `ecl.js`
`ecl-rows.json` `enumcount.js` `tabdiff.js` `compare-i.js` `compare-ii.js` `verify-final.js` `predictions.md` (written
before the fires) `logs/` `snaps/` (per-tab hashes) `evidence/<snapshot>/` (gzip JSON for Riley_Digest, Carry_Forward_Store,
Content_Telemetry, Texture_Trigger_Log, Engine_Run_Log, Engine_Errors, Story_Hook_Deck, Event_Content_Ledger,
Oakland_Sports_Feed, Undocked_Feed, Cycle_Packet, and the LifeHistory_Log C120–C121 rows; kept because the closing sync wiped
the bench, Engine_Run_Log included) `bench-pushed-*.sha256` `stage109.sha256`. The full 92-tab snapshots are in the session
scratchpad only. The compare scripts read them there.

## The Temescal texture row: what is proven, what is not (read-only follow-up, no fires)

`rngscan.js` (`logs/rngscan.out`) replays the C120 `ctx.rng` stream. That stream is `seededRng_(120)`, mulberry32 seeded
by the Cycle, from `utilities/cycleModes.js`. The replay runs `textureTriggers.js`'s hood loop (rate 0.25, six textures)
over the 22 core hoods in CoreSimRank order, Temescal first, from every start index.

**Proven:**
- **One draw fewer before the loop.** Base's hood rows are reproduced only from draw **37199**. The t12, t123 and cand
  rows (identical to each other) are reproduced only from **37198**. All four loops end at 37226, and every run totals
  37,316 draws, so 90 draws follow the loop in each arm. The Task 1–2 arms made exactly one fewer `ctx.rng` draw before
  `Phase6-Textures` (`godWorldEngine2.js:810`).
- **How the offset produces the row.** In those arms, draw 37198 (< 0.25) admits Temescal and draw 37199 picks
  `foot_traffic` (index 2). In base, 37199 is Temescal's rate draw: it lies in [2/6, 3/6), which is ≥ 0.25, so it fails.
  From Downtown on, both arms read the same draws.
- **Rate, list, cap and cooldown are not the cause.** The hood list, rate, 45 cap and COMMUNITY cooldown are equal in
  both arms: recoveryLevel is `none` in all, and the other COMMUNITY rows were pushed in all.
- **Nothing else a citizen lives at C120 moved.** Base vs t12 differ in no tab produced before Phase 6: LifeHistory_Log,
  bonds, households, ledgers and Ripple / Story rows from Phase 5–6 are all identical
  (`logs/tabdiff-base-post120-vs-t12-post120.json`). The stream realigns after the loop. The other C120 differences
  come from Phase 7 and onward and keep their Task attributions.

**Not proven: where the missing draw is.**
- **Code read.** The Task 1–2 code that runs before Phase 6 draws nothing different at C120:
  - `generateCitizensEvents.js`: the vibe block and the stream block take the same branch on the C119 snapshot
    (`quiet`, "crime-drama rotation").
  - `applySportsSeason.js` and `sportsWeekRecord.js` (`gamePhase`, `playedClubPhase_`) have no rng use.
  - The sports branch in `textureTriggers.js` has no rng use; the loop is the file's only draw.
  - No engine code iterates a `S.sportsWeek` entry's keys.
- **The arms are confounded.** Base is the only arm fired after a C121 run: its script properties were stamped 121; the
  others' were stamped 120. The carry loader ghost-skips both stamps the same way, and no property read before Phase 6
  that I could find explains it.
- **Settling it needs one more bench fire,** for example the t12 code fired straight after a C121 run. That was not
  run here (read-only).
- **Defect in the change: not shown.** No Task 1–2 line is found to add or remove a draw before Phase 6.

## Control fires (base code, no push), 2026-12-09 12:35–12:48

The bench code was verified by pull-back (stage 109, @311), and nothing was pushed. `run-control.sh` ran two fires, each
from a fresh resync with the same feed seeding as the t12 arm, each a C120 fire, both PASS with 0 new Engine_Errors:
- **ctlA** fired straight after the base arm's C121 run.
- **ctlB** fired straight after ctlA's C120 run, which is t12's precondition.

Afterwards the bench was resynced, and read back: equal to live but `fireGuardMinutes`, fire record empty
(`logs/verify-final2.out`).

**ctlA against ctlB:** identical in every tab except per-run HookId UUIDs, timestamps and `lastRun`. Both hood loops
start at draw **37175** (`logs/rngscan-ctl.out`).
- **The preceding run is not the cause.** Whether a C121 or a C120 run came first changes neither the outcome nor the
  stream. The script-property stamp hypothesis is refuted.
- **Noise floor between two fires of the same code on the same input: 0** (ids and timestamps aside). So no earlier
  difference in this file is fire-sequence noise.

**The controls do not share base's input.** Live moved between the arms (11:12–12:15) and the controls (12:35). The new
resync carries 1 new Reflection_Intake row and 3 changed Simulation_Ledger rows: `ctlA-pre` vs `base-pre` differ in
exactly those two tabs, while `t12-prefire120` and `base-prefire120` are identical in all 92 tabs. That input change
moves the hood loop by 24 draws (37175 against 37199) and changes 23 tabs from the first base fire. So the controls
cannot replay base's 37199 draw for draw. A same-input base control is no longer possible: live has moved, and the bench
cannot be edited back.

**What this settles:**
- Same input, different code: base 37199 against t12, t123 and cand 37198.
- Same code, same input, different preceding run: no difference.
- Therefore the one-draw gap is attributable to the Tasks 1–2 code, not to the fire sequence.

**What it does not settle:** which line.
- The static read finds no `ctx.rng` consumer before `Phase6-Textures` that Tasks 1–2 changed. Every changed function
  outside Phase 2, 5 and 6 is called only in Phase 7 (`godWorldEngine2.js:839-858`). `applySportsSeason.js`,
  `sportsWeekRecord.js` and textureTriggers' sports branch draw nothing. `generateCitizensEvents.js`'s two changed
  blocks take the same branch on the C119 snapshot.
- No engine helper defined in a changed file is reached before Phase 6 with a changed body.
- There is no Node harness for the full pre-Phase-6 pipeline in the repo, so the Node bisect asked for was not
  possible as scoped.
- The decisive next step: fire the t12 code on the controls' input, then restore stage 109. It answers on one input:
  37174 means the change removes a draw; 37175 means the original gap was not code. It needs a bench push, which was
  refused for this follow-up and not run.

**Citizen impact at C120 is unchanged from the section above.** Every tab produced before Phase 6 is identical between
base and t12. The texture row moves only S.textureTriggers and its downstream counts.

## Bisect (bench), 2026-12-09 13:09–14:32: the cause is a second texture pass after Phase 7

**Correction to the two sections above:** the logged texture rows are not drawn in Phase 6.
- `Phase8-V3Integration` (`godWorldEngine2.js:900`) re-runs `textureTriggerEngine_` (`v3Integration.js:139`), which
  overwrites `S.textureTriggers` (`textureTriggers.js:378`).
- `Phase10-Textures` (`godWorldEngine2.js:938`) writes that set to Texture_Trigger_Log.
- The run record's executed order: Phase6-Textures 82, first Phase 7 85, Phase7-StorySeeds 96, Phase 8 98,
  Phase10-Textures 118.
- So every "draw before the hood loop" figure in this file counts the draws before the **Phase 8** pass, and Phase 7's
  draws are included.

**Arms, each fired at C120 with the same seeded feeds** (`run-bisect.sh`, `run-bisect2.sh`, `logs/rngscan-bisect.out`).
Pairs are trusted only where the `-prefire120` snapshots are identical in all 92 tabs.

| Input | Arm | Code over stage 109 | Hood loop start |
|---|---|---|---|
| Y | armG | `generateCitizensEvents.js` at 7b9736ee0 | 37175 |
| Y | bisB | base | 37175 |
| Z | armS | `applySportsSeason.js` + `sportsWeekRecord.js` | 37175 |
| Z | t12c | all 12 Task 1–2 files (coordinator's fire) | 37168 |
| V | armSGT | the 4 files that run before Phase 7 | 37175 |
| V | armP7 | `sportsWeekRecord.js` + the 8 Phase-7 files | 37177 |
| V | bisB2 | base | 37175 |

**Readings:**
- The four pre-Phase-7 files move nothing: SGT = base on identical input.
- The Phase-7 files alone move the loop by 2 draws; all of Tasks 1–2 move it by 7 on input Z, and by 1 on the morning's
  input W (base 37199, t12 37198).
- The plan's Design 13 states these Phase-7 draw changes ("Tasks 1, 2, 4, 5 and 6 add or remove draws"). Two are visible
  in the diff:
  - Task 1 removes `buildEveningMedia`'s own streaming picks: `pickRandom(streamingCozy / Chaos / Budget / Base)`, which
    draw whenever no earlier branch has set the stream.
  - Task 2 changes the fast-food pick count (`buildEveningFood.js`, `playedPhase` instead of `sportsSeason`). armP7, with
    no `gamePhase`, drew 1 fast pick against base's 2.
  - Task 2 also changes the city-event and night branches that follow the played phase.
- **The per-line draw ledger is not done.** P7's net +2 despite one fewer fast pick shows that more than one Phase-7
  consumer moved. Naming each line needs a counting-rng replay of the Phase 7 chain on captured C120 state, and the repo
  has no harness for that.

**Defect?** **No defect in engine.387.** The change alters Phase-7 draws, as declared. The Temescal row moves because a
second texture pass, already in PROD, draws after Phase 7. In a general week, whenever Tasks 1–2 change Phase 7's draw
count, the hood-level texture rows shuffle: which hoods log "foot traffic", "dog walkers" and so on. So does every later
`ctx.rng` consumer (Phase 8–11). Citizens' Phase 5 lives, ledgers, bonds and households do not move. In the identical-input
pairs above, no citizen tab moved before the texture rows did.

**Found along the way, already in PROD, not engine.387:** Phase 7's story seeds read the Phase-6 texture set
(`applyStorySeeds.js:1397`), but Texture_Trigger_Log is written from the Phase-8 re-run. The seeds and the log can name
different hood textures in the same Cycle. This is a candidate new row.

**Bench after (read back):**
- Code pulled = `stage109.sha256`, deployment @319 "bench = PROD stage 109".
- Data equal to live except `fireGuardMinutes` (bench 0) and the Media_Briefing truncation.
- Fire record empty, `checkpointForce` 0, cycleCount 119 (`logs/final-code5.out`, `logs/verify-final5.out`).
- armS and armSGT checkpointed at C120 and resumed cleanly (engine.95 info rows only).
