---
title: engine.387 Task 10 (readers diff a7b9bc9f7) — Adversarial Review
created: 2026-12-09
type: review
lane: agy
verdict: SHIP-WITH-FIXES
sources:
  - docs/for-claude-review/2026-12-09-rb-brief-agy-e387-readers-diff.md
  - /root/gw-e387-readers (commit a7b9bc9f7, branch e387-readers)
  - docs/plans/2026-12-09-the-night-tells-the-week.md
  - output/research-build/2026-12-09-e387-bench/ecl-rows.json
---

# Adversarial Review — engine.387 Task 10 (`e387-readers` @ `a7b9bc9f7`)

**Verdict: SHIP-WITH-FIXES**

All five test suites in `/root/gw-e387-readers` were run and passed (`beatSlices.test.js`, `buildWorldSummary.test.js` 332/332, `buildEveningSlice.test.js`, `buildFoodSlice.test.js`, `beatSliceKit.test.js` 43/43). The `N-1` night boundary, Mason's `PlaceId` and kind filters, Kai's `art-scene` gate, and the world-summary `(game week)` mark all hold against the engine code. One real behavioral gap blocks Acceptance L2 on Sharon's cap (F1), plus one low-severity matching edge case on Celeste (F2).

---

## Findings

### F1 (Substantive) — Sharon's flat `PEOPLE_CAP = 30` starves `gameNight` (and `vibe`) even after engine.387's one-volume fix

- **Where:** `scripts/buildLifestyleSlice.js:39-40, 144-152` (in `/root/gw-e387-readers`), paired with `phase05-citizens/generateCitizensEvents.js:2348-2358`
- **Failing input:**
  1. **Quiet nights (`vol <= 2`, e.g., C119's real volume `2` carried into C120):** `generateCitizensEvents.js:2355-2358` still pushes `"noticed the city was quieter than usual last night"` (`evening:nightlife`, weight `1.0`), adding ~10–12 `nightlife` rows on top of `lifestyle-sighting` + `nightOut` + `dinedOut` + `sawFamous` + `cityEventAttend` + `cityEvent` (which totaled **24 rows** on C119 even *without* `evening:nightlife`: `nightOut` 3, `dinedOut` 5, `sawFamous` 1, `cityEventAttend` 4, `cityEvent` 11).
  2. **High-volume nights (`vol >= 7`, e.g., celebratory / playoff / holiday spikes — C110 ran volume `9`):** `generateCitizensEvents.js:2349-2354` pushes *both* `evening:nightlife` lines (weights `1.1` and `1.0`), producing ~20–25 `nightlife` rows (23 on C119), which immediately fills `PEOPLE_CAP = 30` alongside `nightOut`/`dinedOut`/`sawFamous`.
  3. **Mid-volume nights (`vol = 3..6`, 7 of 10 cycles in C110–C119) once Task 9 loads:** `evening:nightlife` drops to 0, but ~half of Task 9's mood rows carry `evening:nightOut`, `evening:dinedOut`, or `evening:cityEventAttend` — all ranked *above* `vibe` (rank 7) and `gameNight` (rank 8). Whatever slots remain after ranks 1–6 (at most ~0–6 on a C119-sized night) are then consumed by uncapped `vibe` rows before `gameNight` is reached.
- **Wrong output:** `gameNight` (rank 8) — and on `vol <= 2` / `vol >= 7` nights, `vibe` (rank 7) as well — gets **0 citizens** inside `PEOPLE_CAP = 30`, even on a night with 28 game-night lines (as on C119). The plan's "fixed place inside `PEOPLE_CAP`" (Task 10 a) and Acceptance L2 fail on both the quietest (`<=2`) and loudest (`>=7`) nights, and `gameNight` is starved on the exact playoff/big-game nights it exists to surface.
- **Suggested fix:** Give `vibe` and `gameNight` a bounded share or reserved slots inside `PEOPLE_CAP` (or cap the bulk ambient ranks `nightlife` / `cityEvent` / `vibe` per kind before filling the remainder in rank order), and add a `beatSlices.test.js` pin with >30 higher-ranked rows proving `vibe` and `gameNight` still land inside `PEOPLE_CAP`.

### F2 (Low / Edge Case) — Celeste's `includes(t)` match has no word boundaries

- **Where:** `scripts/buildTrendsSlice.js:174-175` (in `/root/gw-e387-readers`)
- **Failing input:** A carried single-word title such as `"Renewal"` (`phase07-evening-media/buildEveningMedia.js:128`) when an `evening:watched` line's `EventText` contains a longer uncarried title or word containing that exact substring (e.g., `"Renewal Road"`), or a non-`source:prevEvening` line carrying `evening:watched`.
- **Wrong output:** `String(r.EventText).includes(t)` attributes the line to `"Renewal"` instead of skipping it.
- **Note:** Keeping the match **case-sensitive** is right and should *not* be relaxed: `buildEveningMedia.js:116` has the New Year's Eve movie `"Last Night"`, which would false-match every lowercase `"… last night"` line under case-insensitive matching. Adding a simple non-alphanumeric boundary check around the escaped title (and optionally requiring `source:prevEvening` on `:174`) closes the substring edge case without breaking punctuation or case.

---

## Attack-by-Attack Verification (Clean Claims Checked)

### 1. Which night (`carry_forward_c{N-1}.json` vs `carry_forward_c{N}.json`) — **CLEAN**
- **Verified in code:**
  - `phase09-digest/finalizeCycleState.js:432-520` (`snapshotEveningForCarryForward_`) snapshots Cycle `N-1`'s Phase 7 evening at Phase 9 with `cycle: S.cycleId` (`:439`, i.e., `N-1`) and saves it to `PREV_EVENING_JSON` (`output/carry_forward_c{N-1}.json`).
  - `phase01-config/loadPreviousEvening.js:245-260` loads that snapshot into `S.previousEvening` at the start of Cycle `N`.
  - Phase 5 of Cycle `N` (`phase05-citizens/generateCitizensEvents.js`) emits `source:prevEvening` rows into `LifeHistory_Log` with `Cycle = N` describing `S.previousEvening` (Cycle `N-1`'s night).
  - Therefore `K.carriedEvening(root, Number(cycle) - 1)` in Celeste (`buildTrendsSlice.js:171`), Mason (`buildFoodSlice.js:99`), and Kai (`buildArtsSlice.js:70`) reads the exact night those `source:prevEvening` lines describe.
  - Sharon's existing N3 block (`buildLifestyleSlice.js:82-96`, `eveningSnapshotFacts(root, cycle)`) reads `carry_forward_c{N}.json` because it reports Cycle `N`'s own Phase 7 evening (`Evening crowds C<N>`, `The evening C<N>`, `Where the famous were seen C<N>`). Both are right for what they report.

### 2. Sharon's cap — **FINDING F1 above**
- Verified live C119 `output/beats/LifeHistory_Log.jsonl` counts: `nightOut` 3, `dinedOut` 5, `sawFamous` 1, `nightlife` 23, `cityEventAttend` 4, `cityEvent` 11, `crowd` 20, `watchedSports` 5, `watched` 29, `safety` 18, `traffic` 8, `gameNight` 28.
- Verified C110–C119 real `Nightlife` volumes in `output/world_summary_c110..119.md`: C110 = 9, C111 = 4, C112 = 4, C113 = 2, C114 = 5, C115 = 3, C116 = 3, C117 = 3, C118 = 6, C119 = 2.

### 3. Celeste's slate match — **CLEAN (modulo minor F2)**
- Checked all TV/movie pools in `phase07-evening-media/buildEveningMedia.js:79-151` and slot substitution in `generateCitizensEvents.js:2322-2329, 4750`: titles are Title Case and substituted verbatim from `prev.tv` / `prev.movies` / `prev.sportsBroadcast`. Longest-first sort (`buildTrendsSlice.js:173`) resolves prefix/substring overlaps between carried titles.
- **UNDOCKED lines without `evening:watched`:** `Undocked-Audience` lines are `source:undocked` for *this* Cycle (`C<N>`), not `source:prevEvening`, and are already counted separately in Celeste's next block (`buildTrendsSlice.js:189-197`, `UNDOCKED audience C<N>`). Excluding them from `Who watched what, the night before C<N>` avoids double-counting across cycles.
- When `night` is `null`, `slate` is `[]`, `titles.length` is `0`, and `night.src` (`:184`) is never dereferenced.

### 4. Mason (`buildFoodSlice.js:99-121`) — **CLEAN**
- **`PlaceId` only vs `biz:` tag:** Verified C119 `LifeHistory_Log.jsonl` has 8 `source:prevEvening` `dinedOut`/`nightOut` rows, all 8 with `biz:` tags and 0 with `PlaceId` (pre-387). Before `a7b9bc9f7`, `buildFoodSlice.js` had no visitor tally at all, so reading `PlaceId` only does not hide any data Mason previously had; it matches Task 10 (c) and populates cleanly starting at C120 once engine.387 Task 3's `place:<bizId>` is live.
- **Mood rows naming `$NIGHTSPOT` / `$RESTAURANT`:** Checked all 61 rows in `output/research-build/2026-12-09-e387-bench/ecl-rows.json`. Every row where the citizen actually dined or spent the night inside carries `evening:dinedOut` or `evening:nightOut`. The only 2 `$NIGHTSPOT` rows carrying other kinds are:
  - Row #11 (`evening:watched`): *"texted a friend to just put $SHOW on because there was nowhere to park by $NIGHTSPOT last night"* — did not go in.
  - Row #15 (`evening:vibe`): *"walked past $NIGHTSPOT and almost went in just because the warm light looked so good from the curb last night"* — did not go in.
  Filtering to `evening:dinedOut` / `evening:nightOut` therefore *prevents* false visitor counts from non-entry rows that still receive `place:<bizId>` at compose time.
- `factCap: Math.max(12, facts.length)` (`buildFoodSlice.js:152`) ensures visitor facts are never truncated. `night.src` (`:119`) is only read when `gameWeek.has(x.id)` is true, which requires `night` non-null (`:101`).

### 5. Kai (`buildArtsSlice.js:70-77`) — **CLEAN**
- Checked `phase07-evening-media/buildNightLife.js:230-235` against `phase02-world-state/getSimHoliday.js:5-24, 45-47`:
  - First Friday is `cycleOfYear % 4 === 2` (positions 2, 6, 10, …, 50).
  - The only two vibes that outrank `isFirstFriday` in `buildNightLife.js:230-234` are `NewYearsEve` (position 52, `52 % 4 === 0`) and `Halloween` (position 44, `44 % 4 === 0`).
  - The three quiet holidays sharing a First Friday (`6` OpenCourtWeek, `26` SummerSolstice, `38` FallEquinox) all fall through to `else if (isFirstFriday) vibe = "art-scene"`.
  - Thus on the current 52-cycle calendar, **no First Friday night sets a non-`art-scene` vibe** (unless `buildNightLife_` fails and falls back to `'normal'`).
- Verified live C118 carry (`output/carry_forward_c118.json`): `nightlifeVibe: "art-scene"`, and `Uptown First Friday Art Walk` carries `source:firstFriday`, matching the commit message's live C119 diff claim.

### 6. Silent fallbacks, test strength, and world summary — **CLEAN (minor notes)**
- **World summary & evening slice (`buildWorldSummary.js:479-482`, `buildEveningSlice.js:146`):** `placeText` appends ` (game week)` only when `r.gameWeek === true`; `parseNamedVenues` matches the first parenthetical `(Hood)` and ignores ` (game week)`. `buildEveningSlice.test.js:48-58` passes both before and after this diff by design (regression pin on the unchanged parser, per Task 10).
- **Test mutation check (by code read):** All new assertions in `beatSlices.test.js` (Celeste mood/UNDOCKED/missing/wrong-cycle pins, Sharon rank + gameNight label, Mason PlaceId/gameWeek/filters, Kai art-scene/quiet pins) and `buildWorldSummary.test.js` (Test 11b) fail without their corresponding code changes.
- **Minor non-blocking notes:**
  - `beatSlices.test.js:892`: `!/3 citizens ate/.test(fk)` is redundant with the exact-string assertion on `:890` (if both the blank-PlaceId row and the non-`prevEvening` row leaked, `fk` would say `4 citizens ate` and pass `!/3 citizens ate/`, though `:890` would still catch it).
  - `buildLifestyleSlice.js:82-86` duplicates the `carry_forward_c{cycle}.json` read that now lives in `K.carriedEvening(root, cycle)` (`beatSliceKit.js:211-217`).
  - `buildWorldSummary.test.js:1022` passes `fastDetails: []`, leaving `fastDetails` unexercised (same `placeText` helper).
