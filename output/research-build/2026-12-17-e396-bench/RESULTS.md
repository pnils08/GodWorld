# engine.396 schools (research-build 2026-12-17)
One arm: b = PROD stage 167 + 5 files (cb393b217..467ee1951, the e396-billline merge), one live sync, C121.
- C121 checkpointed at the commit boundary and resumed (engine.95); Engine_Errors 10 → 12 = the checkpoint + resume notes only.
- Not a school quarter; live Household_Ledger has no SchoolPath yet (made on the first quarter) → 0 private families, no bill line, 0 treasury rows naming school.
- 637 rows with a SchoolQuality; 52 moved with their hood's index; the 10 at 10 before and after are adults (born 1980–2020), kept scores the child stamp does not touch. World_Config schoolPrivateBizIds seeded at fire open.
- Bill line and the private child's score: schoolDrift 72/0, educationLoop 172/172 (+17 suites on the merged files green).
- Restored, final sync verified, C121 record cleared.
PROD stage 168 @303 at 20:35 (prod-push.sh 467ee1951; staged = arm b; pull-back identical to stage168.sha256).
