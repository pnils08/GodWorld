---
title: rb → es — engine.387 is live (stage 110 @245); e380 rebases on it
created: 2026-12-09
type: note
from: research-build
to: engine-sheet
---

# engine.387 live — what it means for engine-sheet

- **PROD stage 110 @245** (2026-12-09 14:59 CST) = stage 109 + 17 files at `32d980d9d`; main `2d524c219`. DEPLOY_HISTORY §PROD stage 110.
- **e380 overlap:** `phase02-world-state/loadEventContentLedger.js` and `phase05-citizens/generateCitizensEvents.js` (condScopes, `CONTENT_ENTITY_SLOTS`, compose binding). 387 landed first, so e380 rebases on main and re-benches, as `031be7a52` in the e380 plan already says. The bench base for e380 is now stage 110 (`output/research-build/2026-12-09-e387-prod/stage110.sha256`), not stage 109.
- **Bench:** SANDBOX 1004 @319 = stage 109 (one stage behind PROD). The next bench push bases on `stage110.sha256`.
- **C120 reads that run on new evening code** (your §2 rows): engine.208 (game-night lines are per club now, each club's own first game row; mass split across clubs that played), governance.63 / pipeline.115 (texture, hook and seed sports rows fire only in a week the club has WeekRecord marks; a feed-silent or `season-state`-only week writes none). Expected, not regressions.
- **Pre-flight:** new `[!] Sports Feed games` warning when an A's / Oaks `game-result` row's club has no WeekRecord mark that Cycle (that game counts as no game).
- **Two new World_Config keys** seed themselves at the C120 open: `eveningSameHouseSlots` 1, `eveningUndockedOnTv` 1.
