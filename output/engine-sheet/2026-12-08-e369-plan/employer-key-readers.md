# engine.369 — every reader of EmployerBizId, and what a blank key on a Retired row does to it (2026-12-08)

Read-only sweep by a Sonnet agent (grep + reads across phase*, utilities, lib, scripts, world-view; dashboard has none), filed by the session.
Spot-checked by the session against the code the same hour: commuteFlowEngine.js:155-170, cascadeAudit.js:270-272,
archiveCitizenExits.js:186-192, educationCareerEngine.js:622-627, lib/nextChapter.js:119-122, citizen-wake.js:512 — all as reported.
Everything else below is the agent's read and is re-read at the cut that touches it.

## Sites that change in engine.369

| site | today | with a blank key on a Retired row | the cut does |
|---|---|---|---|
| phase02-world-state/commuteFlowEngine.js:157-170 | Status skips deceased/inactive/departed/traded; Retired counted; blank or SELF_EMPLOYED → work = home | still counted as a commuter on the home diagonal | Retired skip (Task 1) |
| phase05-citizens/educationCareerEngine.js:608-643 `detectCareerMobility_` | skips deceased only; hook for a `BIZ-` holder at 0.5% (`:626-627`); writes CareerMobility (`:643`) | hook stops (the `&&` short-circuits, so the shared rng stream shifts for `settleAdulthood_` later that Cycle); `stagnant` still written | Retired skip before the write (Task 1); the stream shift stated in the bench result |
| scripts/cascadeAudit.js:270-272 | blank employer → `employment.empty`, no Status test | retirees counted as unemployed | Retired excluded from the blank count (Task 2) |
| scripts/linkCitizensToEmployers.js:146-164, 378 (preview only) | Status skips deceased/inactive/departed; retirement gate is the RoleType regex `/retired/` | a Retired row is caught by the regex once the title is "Retired …"; a retiree whose title was not rewritten would be listed | Status Retired skip (Task 2) |
| scripts/buildCitizenCards.js:662-669 | prints `Employer:` when the key is set | line omitted | prints "Formerly: <name>" from the new field (Task 2) |
| world-view/build.js:107, 141, 222; template.html:2685 | "Works at …"; staff panel lists every row holding the key, non-Active greyed | name gone; retiree gone from the staff panel | person panel says "Formerly at …" from the new field; staff panel unchanged (a retiree is no longer staff) (Task 2) |
| scripts/buildJaxSlice.js:213, scripts/canon-name-check.js:176,198, scripts/queryLedger.js:158, scripts/buildNiaSlice.js:132 | print / carry the raw id | omitted | carry `formerEmployerBiz` beside it (Task 2) |
| lib/wakePerception.js:729, 761 | pool row carries `employerBizId`, no Status test | blank | pool row also carries the former field (Task 2) |
| lib/nextChapter.js:121-122 | blank → DEFAULT_CLUB (BIZ-00005) | a former Oaks man would route to the A's | falls back to the former field before the default. Caller is dead today (`scripts/citizen-wake.js:512 const parsedMove = null`); fixed with the return door (Task 6) |
| phase05-citizens/generateCitizensEvents.js:4128 | content rows with an `employer` term need a key | such a row stops matching retirees | none: a retiree is not at that employer; rows aimed at retirees use `lifestate=retired` |
| phase05-citizens/processAdvancementIntake.js:937-1061 existing-row door | writes a key onto a Retired row; Status never written (only the mint, `:1175`); bumps the business's Employee_Count | a returning retiree stays Retired and is outside every Active-only count | Status → Active, prefix off (Task 6) |
| phase05-citizens/runCareerEngine.js:1799-1810 hire pool | Active gate before the blank test; age 18–64 | not caught | admits a Retired row on the return dial (Task 6) |

## Sites that need no change (Active-only or retired-skipped before the key is read)

updateTransitMetrics.js:180-184 · generateGameModeMicroEvents.js:500-501 · generateCitizensEvents.js:2993-2996 (coworker index), 4604-4608 (place tag; work pool excludes retired `:3805`) · applyBusinessDynamics.js:923-929 · runCareerEngine.js:305-354, 439-441, 1463-1477, 1839-1843, 2184-2186 · educationCareerEngine.js:1183-1342 (settlement) · generationalWealthEngine.js:792, 1028-1033 · casinoLedgerEngine.js:456-461, 709 · processAdvancementIntake.js:1269-1273, 2679 · lib/employmentRoster.js:24-25 · scripts/beatSliceKit.js:276-277 and livedExperiencePacket.js:92, 959 (Active only; research-build's pipeline.131 files, not touched) · cron-undocked-run.js:83-145 (reads Undocked_Draw) · worldViewCheck.js:138 · archiveCitizenExits.js:120 and inventoryCitizenArchiveCandidates.js:80 (deceased / traded only) · preflightInputCheck.js:396-397 (the intake queue's cell) · applyGameNightMoments.js:466-613 and compressLifeHistory.js:644-752 (GAME clock; the sports path).

## Adding the column

- No code-side registry: the engine reads the header row (`phase01-config/initSimulationLedger.js:48-52`) and writes rows back as one range (`phase10-persistence/commitSimulationLedger.js:35`).
- **The one hard contract is Citizen_Archive**: its header = Simulation_Ledger header + 7 meta columns (`utilities/archiveCitizenExits.js:19-20`); Phase 11 throws on a mismatch (`:186-192`); `scripts/ensureCitizenArchive.js` refuses to rewrite an existing archive header. The archive tab gains the column, before its meta columns, in the same step as the ledger. Live value of `citizenArchiveEnabled` not read.
- Simulation_Ledger is A–BC, 55 columns (`schemas/SCHEMA_HEADERS.md:1471-1536`); `buildCitizenCards.js:1009-1010` reads two columns by position — an appended column moves neither.
- Precedent for an add: `scripts/addEducationCareerColumns.js` (+ its rollback script). Docs regenerate from the live sheet (`scripts/regenSchemaHeaders.js`, `scripts/mapSimulationLedgerCols.js`).
