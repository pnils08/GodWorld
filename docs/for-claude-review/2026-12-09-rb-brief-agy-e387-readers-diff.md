---
title: rb → agy — engine.387 Task 10 built diff (the night's readers), adversarial review
created: 2026-12-09
type: brief
from: research-build
to: agy
---

# Brief: review the engine.387 reader diff

**Diff:** `git -C /root/gw-e387-readers show a7b9bc9f7` (branch `e387-readers`, worktree `/root/gw-e387-readers`; read the files there, not in /root/GodWorld). Six code files: `scripts/buildLifestyleSlice.js`, `buildTrendsSlice.js`, `buildFoodSlice.js`, `buildArtsSlice.js`, `beatSliceKit.js` (`carriedEvening`), `buildWorldSummary.js`; tests in `beatSlices.test.js`, `buildWorldSummary.test.js`, `buildEveningSlice.test.js`.

**Spec:** `docs/plans/2026-12-09-the-night-tells-the-week.md` Task 10 (a)–(e) and Acceptance L2. Engine side (what writes the data these read): `phase09-digest/finalizeCycleState.js` (snapshot, `eveningCarryPlaces_` gameWeek, `eveningCarryEventTags_`), `phase05-citizens/generateCitizensEvents.js` (PlaceId from `place:` tags; game-night tags `source:sports|gameNight|club:`), `phase07-evening-media/buildEveningFood.js` `eveningSameHouseDraw_`.

**Attack these:**
1. **Which night.** Each reader takes the night before Cycle N from `carry_forward_c{N-1}.json` (snapshot `cycle === N-1`); Sharon's existing N3 block reads `carry_forward_c{N}`. Is N-1 right for `source:prevEvening` lines at Cycle N? Prove it from the code that writes and reads PREV_EVENING_JSON.
2. **Sharon's cap.** On live C119, 32 lines of kinds ranked above `vibe` / `gameNight` (nightOut 3, dinedOut 5, sawFamous 1, nightlife 23) fill PEOPLE_CAP 30 before them, so the 28 C119 game-night lines never reach her list. Does the plan's "fixed place inside PEOPLE_CAP" (Task 10 a, Acceptance L2) hold after engine.387 lowers the nightlife volume, or does it need a share per kind? Read `generateCitizensEvents.js` for what writes `evening:nightlife` and how engine.387's one volume changes its count.
3. **Celeste's slate match.** Longest carried title the line contains. False matches (a short title inside a longer word or another title), titles with odd case, an UNDOCKED line that does not carry `evening:watched`/`watchedSports`?
4. **Mason.** PlaceId only (not the older `biz:` tag): on C119 there are 0 visitor facts because pre-387 rows have blank PlaceId. Is that right, or does it hide data the readers had? Kinds counted: only `evening:dinedOut` / `evening:nightOut` — do the 56 mood rows that name `$RESTAURANT`/`$NIGHTSPOT` carry one of those (`output/research-build/2026-12-09-e387-bench/ecl-rows.json` `.rows`, Tags column)?
5. **Kai.** Gate is `nightlifeVibe === 'art-scene'`; carried city-event tags keep `source:firstFriday` (engine.387). Any First Friday night that is not art-scene?
6. Silent fallbacks, tests that pass without the change, weakened asserts.

**Rules:** no edits, no commits. Each finding: file:line, the failing input, the wrong output. Say which "clean" claims you checked.

**Write to:** `output/antigravity/2026-12-09-review-e387-readers-diff.md`.
