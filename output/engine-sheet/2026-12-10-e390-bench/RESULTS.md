# engine.390 bench: PROD stage 112 + engine.390 (25 files + utilities/unemployment.js at 7dfb54bd4) on SANDBOX 1004 (2026-12-10, engine-sheet bench runner)

Bench run only. Nothing went to live or to PROD, nothing was committed, and no branch was switched (`/root/GodWorld` stayed on main; `/root/GodWorld-e390` was read, never written). Plan: `docs/plans/2026-12-09-unemployed-is-a-status.md` §Task 3 in detail, §Bench. Kit copied from `output/engine-sheet/2026-12-09-e369-task3-rebench/` and re-pointed; the old folder is untouched.

**Verdict: PASS. Four fires, all PASS, 0 new Engine_Errors. The C122 catch-up equals the prediction made on the bench before the fire: counts line 68 / 11 / 57 / 1 and 544 of 544 cells. C123: the pass did not run again, 27 of the 57 were hired, 30 stayed Unemployed with the benefit unchanged. The one Cycle-C123 layoff matched the five-cell rule. 0 work lines on a citizen who was out of work at the line.**

- C120: no catch-up. C121: engine.369 Task 3 ran, counts as yesterday. C122: engine.390's pass ran once. C123: neither ran.
- No fire checkpointed (no engine.95 marker rows); Engine_Errors 10 before, 10 after every fire.
- Bench code is left at **@328** (the candidate). Bench data was synced back to live C119 at the close.

## Pointer (for DEPLOY.md, not edited)

SANDBOX 1004 web app **@328** = PROD stage 112 + 25 GAS files at `7dfb54bd4` (branch `e390`, worktree `/root/GodWorld-e390`) + one new file `utilities/unemployment.js` (168 files).
- PROD pull = `output/engine-sheet/2026-12-09-e380-prod/stage112.sha256` (167 files). The pull-back equals `bench-pushed.sha256` byte for byte (168 files). By sha256 exactly the 25 listed in `bench-push.sh` differ, plus the one new file; the staged list = the base list + `./utilities/unemployment.js`.
- Each of the 25: PROD's copy equals the branch's merge-base copy (`6445fc9cb`) on 25 of 25, so only the branch's own work lands. Marker `engine.390` is in all 26; `engine.369 Task 3` in the 3 files that carry it.
- Version cut 2026-12-10 00:50:53 CST. @327 (stage 112 + engine.391, research-build's) was the bench before.
- **PROD has moved to stage 113 (@248 "engine.391") since stage112.sha256 was pulled. This candidate is on the stage-112 base; a PROD deploy of engine.390 needs the manifest redone on stage 113** (file overlap with engine.391's 17 files was not checked here).
- Bench data at close: synced back from live (verified); `cycleCount` 119, Engine_Errors 10. **The fire record reads C123 done (finishedMs 1796887044507), so `clearfire cycle=123` is due before the next bench fire.** The guard reads 0 (I ran the `guard0` helper after the sync by mistake; the next bench's prep does the same).

## Sequence

| Step | Result | File |
|---|---|---|
| Sandbox free | no clasp / sync / seed / fire process; bench 119 = live 119; guard 0; checkpoint empty; `clasp deployments` showed @327 | `state.js` |
| Dry run, push | PROD pull = stage112.sha256 (167); 25 differ + 1 new = 168; 25 of 25 PROD = merge-base; @327 to **@328**; pull-back byte-identical | `logs/push-dry.log`, `logs/push.log` |
| Prep | ledger 58 cols, BE `UnemployedSinceCycle` / BF `LastPay`, 0 marked rows; Citizen_Archive carries both; door read **record null** (no clearfire sent); `clearcheckpoint` ok, `triggersDeleted` 0 | `logs/plant.log` |
| Plant | World_Config row 363 `unemployedCatchUpCycle` = **122** (number, read back), 3 columns as `ensureEngine390Config_` writes them; `retireeCatchUpCycle` left absent so engine.369 seeds 121 | `plant.js`, `logs/plant.log` |
| Snapshot pre120 | all tabs incl. Engine_Run_Log | `snaps/pre120` |
| Fire C120 | PASS, 173 s | `logs/run-c120.log`, `logs/check-c120.out` |
| Predict C122 (bench, post-C121) | 68 selected / 11 retire / 57 Unemployed / 1 skipped (POP-01058 present; 508/509/510 fail other filters); the 11 are the plan's 11 ids; equals the live C119 prediction | `predict-bench-c121-for122.json`, `logs/predict-c122.out` |
| Fire C121 | PASS, 224 s, no checkpoint | `logs/run-c121.log`, `logs/check-c121.out` |
| Fire C122 | PASS, 195 s | `logs/run-c122.log`, `logs/check-c122.out`, `logs/catchup-c122.out` |
| Fire C123 | PASS, 177 s | `logs/run-c123.log`, `logs/check-c123.out` |
| Snapshots (trap 9) | `pre120`, `post120` ... `post123`, all taken by fire.sh before the closing sync; Engine_Run_Log included | `snaps/` |
| Close | synced back from live (read-back verified); fire record C123 done | `logs/sync-final.out` |

Predictors: `predict390.js` (the catch-up selection read off runCareerEngine.js:266-330: ENGINE clock, Active, blank employer, a job title not matched by `MINT_NO_EMPLOYMENT_ROLE`, Tier not 1/2, not SPORTS_OVERRIDE, not Former/Ex-, BirthYear > 0, age at the fire's sim year >= 18, not on the skip list). On the fresh C119 bench it gave 68 / 11 / 57, the same as the committed live prediction (`catchupPredict-c119.json`), and on the post-C121 bench again 68 / 11 / 57. The old `catchupPredict.js` lacks the Tier 1-2 / SPORTS_OVERRIDE / Former filters that are now in the code; they remove nobody on this data.

## Check 7a: every fire

| | C120 | C121 | C122 | C123 |
|---|---|---|---|---|
| Verdict | PASS | PASS | PASS | PASS |
| wall | 173 s | 224 s | 195 s | 177 s |
| Engine_Errors | 10 to 10 | 10 to 10 | 10 to 10 | 10 to 10 |
| "engine.390 config ready" | seeded **3** row(s) (benefit share, cycles, skip; the catch-up key was planted) | seeded 0 | seeded 0 | seeded 0 |
| "engine.369 config ready" | seeded 4 | seeded 0 | seeded 0 | seeded 0 |
| engine.369 catch-up line | absent | `{"retired":41,"lines":24,"employers":36,"titles":28,"pensions":33,"kept":3,"archiveRead":true}` | absent | absent |
| engine.390 catch-up line | absent | absent | `engine.390 catch-up C122: {"selected":68,"retired":11,"unemployed":57,"skipped":1}` | absent |
| Thrown engine.390 dial error | none | none | none | none |

World_Config on the bench after C120: `unemploymentBenefitShare` 0.4, `unemploymentBenefitCycles` 26, `unemployedCatchUpSkip` "POP-00508,POP-00509,POP-00510,POP-01058", `retireeCatchUpCycle` 121, `pensionShare` 0.4, `unemployedCatchUpCycle` 122 (number) throughout.

## Check 7g: engine.369 Task 3 at C121

The pass ran once and the counts line equals the prediction made on the post-C120 bench (`predict-full-bench-c120.json`, predictor loaded from `/root/GodWorld-e390` with `utilities/unemployment.js`): 41 / 24 / 36 / 28 / 33 / 3. Cells: 132 of 133 predicted changed cells match on the ledger / archive; the one is POP-00831, who died at C121 after the pass wrote her line and is archived at Income 0 (the death path, the same row as in yesterday's rebench). Retired rows on the ledger 41 to 40 for that reason. `[Retired]` log lines at C121: 24. Story decks "some time back" 0.

## Check 7b: the C122 catch-up, cell by cell

Prediction made on the bench after C121, before the C122 fire. Pre-fire values are the post-C121 snapshot.

| Check | Predicted | Read back |
|---|---|---|
| Counts line | 68 / 11 / 57 / 1 | 68 / 11 / 57 / 1 |
| Retirees: Status Retired, RoleType "Retired <title>", Income = round(pre Income x 0.40) (pension), CareerStage retired, EmployerBizId blank, UnemployedSinceCycle blank, one `[Retired]` line count and its text "Retired from <title>." | 11 rows x 8 checks | 88 of 88 |
| Unemployed: Status Unemployed, Income = round(pre Income x 0.40), LastPay = pre Income, UnemployedSinceCycle 122, employer blank, SkillTags non-blank, one `[Unemployed]` "Still looking for steady work." | 57 rows x 8 checks | 456 of 456 |
| Pay: retirees | sum of pre Income 743,900 | pensions 297,560 (0.40) |
| Pay: Unemployed | sum of pre Income 3,537,100 | benefits 1,414,840 (0.40) |
| Rows moved by the pass that are not predicted (UnemployedSinceCycle 122 or newly Retired off the die) | 0 | 0 / 0 |
| `[Retired]` log lines of C122 / `[Unemployed]` lines | 11 / 57 | 11 / 57, 0 on a row outside the prediction |
| The four skipped (POP-00508, 00509, 00510, 01058) and POP-00972 "Waterfront Resident" | unchanged | all five: Status Active, Income, employer, title, stage, both columns unchanged |
| Status transitions C121 to C122 | Active to Retired 11, Active to Unemployed 57 | exactly those, no other Status transition |
| Ledger Retired / Unemployed after | 40 + 11 = 51 / 57 | 51 / 57; both columns marked on exactly the 57 |
| Late overwrites of the pass's pay (wealth phase, D2-D4, owner draw) | none | none: every pass row's end-of-C122 Income equals the pass's value |

Total 88 + 456 = **544 of 544 matched, 0 mismatched rows** (`reads/catchup-c122.json`, `check-catchup.js`).

## Check 7c: C123 (the pass does not run again; the 57 meet the matcher)

| Check | Result |
|---|---|
| Catch-up line, `[Retired]` / `[Unemployed]` lines of C123 | absent; 0 / 0 |
| C122 Unemployed rows | 57: **27 hired**, **30 still Unemployed** |
| Hired at C122 (UnemployedSinceCycle 122, so they should sit out the matcher at C122) | **0** (all 57 read Unemployed at the end of C122, and the matcher ran after the pass in that Cycle) |
| Hired rows (27): Status Active, EmployerBizId set, UnemployedSinceCycle and LastPay both cleared | 27 of 27 |
| Still Unemployed (30): Income equals the C122 benefit | 30 of 30 unchanged |
| Hire pay, 23 same-title (same-field) hires: Income >= LastPay x 1.05 | 23 of 23 (ratios 1.05 to 2.67) |
| Hire pay, explained: 10 at 1.05-1.10 (the matcher's own `1.05 + roll x 0.05`) | 13 above 1.10 are the engine.135 D3 floor raising a tracked-employer hire to Avg_Salary x 0.75 / 1.0 / 1.3: BIZ-00013 AC Transit Avg_Salary 78,000 gives 78,000 (POP-01245) and 101,400 = 78,000 x 1.3 (POP-01100, 01101, 01115); BIZ-00012 Port 95,000 (POP-01087, 01120); BIZ-00032 Estuary Power 124,345 (POP-01127). Read off `generationalWealthEngine.js:715-735`, `Business_Ledger` Avg_Salary read on the bench |
| Hire pay, 4 hires that changed title (the engine.170 entry job in the new field) | POP-01137 and POP-01233 Youth mentor to Records Clerk (0.98, 1.03 of LastPay), POP-01201 Vertical farm technician to IT Support Technician (1.69), POP-01226 Painter to Apprentice Electrician (1.80); log tag `Career-FieldChange` (4 rows) |
| `FormerEmployerBizId` | kept (blank for the 27: the 57 had none) |
| Hires per field (SkillTags of the hired row) | Transit & Infrastructure 9, Education 4, Port & Labor 2, Government & Civic 2, Healthcare 2, Food & Culture 2, "The Vulnerable" 2, Tech & Innovation 1, Trades 1, Small Business 1, "2041-Specific" 1 = 27. `Career-Hired` 23, `Career-FieldChange` 4 |
| Engine_Errors | 10 to 10 |

The "The Vulnerable" and "2041-Specific" tags are not a field `skillTagField_` knows, so the three rows that changed title (POP-01137, 01233, 01201) kept the tag; the same hire path as before engine.390, noted, not a finding for this row.

## Check 7d: layoffs, new rows, settles

| Cycle | `[Career-Layoff]` rows | New ledger rows | Adult, no employer | 18th-birthday settles |
|---|---|---|---|---|
| C120 | 0 | 0 | none | none |
| C121 | 0 | 5 (POP-01261 age 0; 01262 self-employed; 01263, 01264, 01265 on BIZ keys) | none | none |
| C122 | 0 | 1 (POP-01266 Owner, BIZ-00245) | none | none |
| C123 | **1** | 7 (POP-01267-01273, all with a BIZ employer, incl. POP-01268 age 68 and POP-01272 age 75 working: a seat, so they work, U16) | none | none |

C123 layoff, matched on all five cells plus Status: **POP-00880**, "Laid off from Oakland Hospital when the department was cut." Before: Active, BIZ-00015, Income 127,400. After: Status Unemployed, LastPay 127,400, Income 50,960 = round(127,400 x 0.40), FormerEmployerBizId BIZ-00015, UnemployedSinceCycle 123, EmployerBizId blank. 1 of 1 matched. No custody / care layoff case occurred. No no-room arrival (U4 / U12 / U15 / U16) occurred in these four Cycles, so those paths were not exercised by the fires (offline tests cover them).

Other Status moves C123: one Active to Retired (the die at 68+, engine.369 Task 2 path).

## Check 7e: work lines

Three reads, all on the post-fire snapshots, `utilities/workLines.js` loaded from `/root/GodWorld-e390` (it knows Unemployed):

| | C120 | C121 | C122 | C123 |
|---|---|---|---|---|
| Unemployed rows scanned (end-of-Cycle Status; Career runs before CitizenEvents, `godWorldEngine2.js:747 / :760`) | 0 | 0 | 57 rows, 188 lines | 31 rows, 100 lines |
| boss / coworker / shift / paycheck / workplace lines on them (the rule's regexes, `source:occupation`, `act:shift`, `with:coworker`) | 0 | 0 | **0** | **0** |
| `place:BIZ-` tag on a line | 0 | 0 | 2 (a dry-cleaner and a laundry errand) | 4 (dinner, coffee, a diner booth, a market): customers' errands, none at the row's own former employer |
| Rows hired in the Career phase of C123, lines of that Cycle (employed at event time) | | | | 97 lines on 27 rows, 3 with work tags: allowed, they were hired before the events ran |
| engine.380 rule as is (`check-e380.js`, snaps) | 0 violations | 1 | 7 | 2 |

The engine.380 rule's remaining violations are all off Unemployed rows and none is new: "stayed in and watched Late Shift Live last night" on self-employed rows (the show name matches the rule's "late shift", seen in yesterday's rebench too), POP-01013 and POP-00986 minors "volunteered a shift", and POP-00668, a Retired Muralist who was already Retired before the pass (not a catch-up row), "signed up for the shift and sent word ... that they could not come". Outside this job.

## Check 7f: Story_Seed_Deck / Story_Hook_Deck

| | C120 | C121 | C122 | C123 |
|---|---|---|---|---|
| "Still looking for steady work" in seed / hook rows of the Cycle | 0 / 0 | 0 / 0 | **0 / 0** | 0 / 0 |
| "Retired from " in seed / hook rows | 0 / 0 | 0 / 0 | **0 / 0** | 0 / 0 |

(Seed / hook rows of C122: 51 / 43.)

## Side effects outside this dir
- `output/engine-sheet/2026-10-19-benchfires.jsonl` gained `e390b-c120` ... `e390b-c123`.
- `output/engine-sheet/benchfire-raw/e390b-c12{0,1,2,3}-*.json`.
- Scratchpad: `e390b-*` staging dirs (the dry run and the push), `dep/` (a `.clasp.json` for the bench script, re-used to read the deployment list).
- World_Config row 363 on the bench (the planted key) is gone with the closing sync.
- Worktree `/root/GodWorld-e390` read only (`git show`, `merge-base`, workLines.js and the predictors load from it).
- `.clasp.json` in every staging dir was the bench id with the PROD id absent, checked by the push script before each push.
