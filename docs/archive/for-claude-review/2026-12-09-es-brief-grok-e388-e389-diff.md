# grok brief — adversarial diff review: engine.388 + engine.389 Task 3 (engine-sheet, 2026-12-09)

**READ-ONLY. Do not edit, create, stage or commit any file except the one output file below. Do not run any cron, wake, clasp, sandbox or sheet-writing script. Write to `docs/for-claude-review/2026-12-09-grok-review-e388-e389-diff.md`.**

Diffs (git worktrees on this machine):
- engine.388: `git diff main...e388` (branch head a6a60337e) — `roleSectorCategory_` (`phase05-citizens/generationalWealthEngine.js`) no longer falls to the business Sector word list `sectorCategory_`. Plan `docs/plans/2026-12-09-person-title-never-reads-business-words.md`.
- engine.389 Task 3: `git diff e388...e389` (head 3c7e4232a) — ruled titles as phrase rules first in `ROLE_SECTOR_HINTS_`; D3's in-sector compare (`applyTrackedEmployerFloor_`) and both hire re-role sites (`phase05-citizens/runCareerEngine.js` ~:1973, ~:2048) compare through `skillTagField_` (gap log G-EC55, `output/production_log_run_cycle_c119_gaps.md`). Plan `docs/plans/2026-12-09-people-title-loose-words.md` §Builder rulings R2/R3; the ruled list `output/engine-sheet/2026-12-09-g-ec54-tech-title/recs389.js` (kind `fix` and `class`) and `titlesheet389.md` §Entry jobs.
- Evidence: `output/engine-sheet/2026-12-09-g-ec54-tech-title/dump389-e388-vs-e389.out` and `dump389-main-vs-e389.out` (script `dump389.js`, live C119 snapshot).

Attack:
1. **Overreach of the phrase rules.** Any phrase or anchor in the new block that matches a title it was not ruled for — think about titles the engine can WRITE later: "Retired <title>" (engine.369), "Former …", the settlement roles, intake and mint titles, the `SETTLE_ROLE_*` maps in `educationCareerEngine.js`. Is `^…$` anchoring right for the entry titles when the retirement event prefixes "Retired "?
2. **`2041-Specific` as a returned field.** Every reader of `roleFieldOf_` / `roleSectorCategory_` (grep all of `phase*`, `utilities`, `lib`, `scripts`) — does any index a 12-field table with the result (SETTLE_ROLES_BY_FIELD, hood tallies, business pools, the intake stamp `setCurrentField_`, mint `fieldById`) and break or silently skip on `2041-Specific`?
3. **The G-EC55 compare.** At D3 and the two re-role sites: a null `roleFieldOf_` (now more common after engine.388) — is behavior unchanged for null? Does aliasing change who is re-roled at hire beyond the Trades / The Vulnerable / 2041 labels? Any reader that relied on Trades ≠ Construction?
4. **engine.388's null.** Titles that were placed only by the business list now return null: who prices them now (SkillTags, then each caller's own fallback)? Name any caller whose fallback for null is worse than the old business-list field (a mint with blank tags; the intake door that stamps `roleFieldOf_` before pricing; D2 fill's legacy band).
5. **Tests.** `scripts/hoodIncome.test.js` T11/T12, `scripts/careerStage.test.js` (the engine.389 regex assert): anything that passes without the change, or asserts too little.

Each finding: file:line, concrete input, what breaks. Verdict per branch: SHIP / SHIP-WITH-FIXES / HOLD. Short.
