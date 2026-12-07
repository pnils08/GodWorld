# agy brief — engine.379 diff (engine-sheet, 2026-12-07)

One review. Read-only, run nothing. Write to `output/antigravity/2026-12-07-review-e379-archived-mention.md`.

**Diff:** `git diff d5e17e9af~1..7d500123a -- phase05-citizens/processAdvancementIntake.js scripts/preflightInputCheck.js` (commits d5e17e9af and 7d500123a).

**The case:** an Advancement_Intake1 row whose name is not on Simulation_Ledger reaches the new-citizen branch of `processAdvancementRows_` and, lacking BirthYear / Neighborhood / RoleType, is held with an IntakeStatus "waiting —" line every Cycle. Since f3de557aa the pre-fire check fails on any held row. The diff clears instead of holding when the row is a media-usage row (Notes `Media usage C…`), has no BirthYear and no Neighborhood, carries no MatchPopId / MatchName / HouseholdKey / OwnerOfBizId, and its normalized name is in Citizen_Archive. Pre-flight mirrors the rule.

Attack these:
1. **The routing end.** `phase07-evening-media/mediaRoomIntake.js` `routeCitizenUsageToIntake_` (~:389–540): which rows reach Advancement_Intake1 with `Media usage C` Notes, which go to Intake, and whether a name that is archived can reach either queue by another path the diff does not cover.
2. **Name collisions.** An archived name (traded, deceased, migrated) shared with a living citizen, a Generic_Citizens row, or a new person the press names. Can the diff clear a row that belongs to someone still here? Can it fail to clear one it should (the archive keyed newest exit per POPID, reshaped to the ledger header — `utilities/archiveCitizenExits.js` `citizenArchiveLatestByPop_`)?
3. **Authored return.** A row meant to bring an archived citizen back (ReturnEligible). Does anything still route it to the hold?
4. **Clear mechanics.** The row joins `rowsToClear`; check the clear pass, the household / family pre-pass (`queueHouseholdIntake_`, the first-pass refusals ~:851–874) and whether two identical rows in one pass behave.
5. **Pre-flight parity.** `scripts/preflightInputCheck.js` mint-queue block vs the door, line for line: the predicate, the Citizen_Archive read (failure = NOT READY), the counts line.
6. Apps Script: the nested `advArchivedByName_` and global name collisions; `ctx.ss` / `ledgerHeaders` / `lFirst` / `lLast` in scope.

Each finding: file:line, failure scenario, severity. Verdict line: `**Verdict:** SHIP / SHIP-WITH-FIXES / HOLD`.
