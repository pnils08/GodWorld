# engine.381 D — the move-out hook out (research-build 2026-12-17)

One arm (b = PROD stage 165 + phase05-citizens/migrationTrackingEngine.js at 6a0bf64a8), one live sync, C121.
- Fire PASS 229 s, 0 new Engine_Errors (ee 10 → 10).
- Story_Hook_Deck C121: 47 hooks, 0 MASS_EXODUS, 5 CITIZEN_RELOCATED, 1 MIGRATION_WEEK.
- Planners on the bench ledger after C121: Rockridge 1 (live would not have reached 5 this week; the removal itself is proven by scripts/migrationRelocation.test.js 138/0).
- Base restored (pull-back identical to bench-pushed-base.sha256), final live sync verified, C121 fire record cleared.
PROD stage 166 @301 at 18:08 via prod-push.sh 6a0bf64a8 (staged = bench arm b, pull-back identical to stage166.sha256).
