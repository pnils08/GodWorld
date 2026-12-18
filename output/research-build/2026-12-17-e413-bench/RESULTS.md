# engine.413 spike-line triggers (research-build 2026-12-17)
One arm: b = PROD stage 166 + phase05-citizens/generateCitizensEvents.js at 1adbbb51f, one live sync, C121.
- PASS 231 s, 0 new Engine_Errors (ee 10 → 10).
- LifeHistory C121 3,490 rows; chaos-pool lines (storefront, shift-cut, money talk, moving trucks, mailbox, block turning over, subtle shift): 0. Same 0 in the e381d arm's C121 (old triggers, the same live week) — no spike reached chaosReaction_ that week. The run proves the file runs clean; the narrowing is two regexes, read in the diff.
- Restored, final sync verified, C121 record cleared.
PROD stage 167 @302 at 20:14 (prod-push.sh 1adbbb51f; staged = arm b; pull-back identical to stage167.sha256).
