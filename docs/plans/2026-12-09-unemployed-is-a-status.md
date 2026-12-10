---
title: Unemployed Is a Status Plan
created: 2026-12-09
updated: 2026-12-09
type: plan
tags: [engine, draft]
sources:
  - docs/plans/2026-12-09-work-lines-know-the-job.md §Builder rulings R2 (where this row came from)
  - output/engine-sheet/2026-12-09-e380/findings.md §1 (who reads a blank employer)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.390"
  - "[[2026-12-09-work-lines-know-the-job]] — engine.380: work lines follow this row's answer for the 73"
  - "[[2026-12-08-retirement-is-a-whole-life-change]] — engine.369: the last Status value added (Retired), the pattern to follow"
---

# Unemployed Is a Status Plan

**Builder's words (2026-12-09):** asked whether the 73 titled adults with a blank employer are unemployed: "they have a job title but are they unemployed ? We don't really have a code that determines who would be unemployed … do we say these are off ledger workers or should engine clock citizens always work at a tracked business". Then: "is there a way to determine the difference between 12 laid off and the 60 that receive the generic off ledger salaries ? My initial thinking is a status change to unemployed, so we would have active , retired , deceased , traded and maybe unemployed as it would fire its own type of "looking for work" events and would let businesses know who is unemployed?" Asked to open it: "Open engine.390, plan first".

**Goal:** being out of work is a state a citizen is in — set by a layoff, cleared by a hire — with its own looking-for-work life, and the place businesses hire from.

**Rows:** engine.390 · **Owner:** engine-sheet

**Status: Task 2 rulings U1–U13 given 2026-12-09 (S828); Task 3 designed, agy HOLD folded, re-review owed — nothing built, nothing written to the ledger.**

## Where it stands (2026-12-09, live C119 snapshot)

- No Status value means out of work today. A blank EmployerBizId does: the hire matcher's pool is Active adults with a blank employer (`runCareerEngine.js:1795-1810`), a layoff blanks the employer (`careerRecordLayoff_` `:254`), D4 skips a blank employer ("blank employer = unemployed", `generationalWealthEngine.js` D4 comment).
- 73 ENGINE-clock adults have a job title and a blank employer; all are paid (median $60,000). **None carries a layoff** (corrected 2026-12-09 S828: the earlier "12 laid off" was a text match of "layoff" inside "Playoff energy increased neighborhood activity" — exactly 12 rows carry that line; live LifeHistory_Log + LifeHistory_Archive hold 0 `Career-Layoff` rows for the 73, read by `scratchpad e390/laid12.js`). By how they came: 53 migration-wave arrivals ("settled … under the citizen floor"), 16 other arrivals with a title and no opening, 3 former MUBA Hall of Famers (POP-00508, 00509, 00510; stage `retired`), 1 "basketball player" on no team (POP-01058). 72 citizens carry UNTRACKED (a job at an off-ledger business), 221 SELF_EMPLOYED, 628 a Business_Ledger employer.
- Live Status values: Active 1,043, Retired 41, injured 1 (others in code: traded, pending, detained, hospitalized, recovering, deceased).
- 99 checks across 35 engine files compare Status to `active`; each needs a ruling or a reading of whether an Unemployed citizen counts (most life happens; pay floors and work lines do not).

## Proposed start (from the builder's first answer — superseded by U9, U10)

- ~~The 12 with a layoff on record → Unemployed; the 61 never placed → UNTRACKED~~ — the 12 did not exist (above). Ruled instead: the 69 arrivals → Unemployed at the switch (U9); the 4 ex-players untouched (U10).
- From then: a layoff sets Unemployed; a hire sets Active; the hire matcher hires from Unemployed.

## Builder rulings (Task 2, asked 2026-12-09 S828 with the Task 1 table)

| # | Asked | His answer | Read as |
|---|---|---|---|
| U1 | Pay while Unemployed (today: the layoff cut, kept indefinitely) | "Benefit, then savings (Recommended)" | a share of last pay for a set number of Cycles, then Income 0; both numbers World_Config dials; savings and the money loop carry them after (debt, default reachable) |
| U2 | The 61 titled, never-placed adults | "Off-ledger, same as the 72 (Recommended)" | **superseded by U9** (asked on the false 12 / 61 split) |
| U3 | Work lines while Unemployed | "Stop; looking-for-work instead (Recommended)" | no work / commute / workplace-accident / career-texture lines; the `unemployed` pressure line is their week, plus new looking-for-work events |
| U4 | Adults who arrive with no opening (no-room 18th-birthday settle, no-room intake mint) | "Yes, they start Unemployed (Recommended)" | Status Unemployed at the write; the hire pool = Status Unemployed, a hire sets Active |
| U5 | The benefit's starting numbers | "40% for 26 Cycles" | World_Config `unemploymentBenefitShare` 0.40, `unemploymentBenefitCycles` 26; then Income 0 |
| U6 | Retirement while Unemployed | "Yes, same odds (Recommended)" | Unemployed 68+ roll the retirement die as Active do; retiring ends the benefit and starts a pension. Put to him as "from their last pay before the layoff" — the benefit overwrites Income, so that pay must be kept somewhere (Open question 1) |
| U7 | What stays open while Unemployed (multi-select) | casino and UNDOCKED bets; household buys a home; reporters can source them — **not** run for office | casino / UNDOCKED eligibility and the home-purchase roll admit Unemployed; desk sourcing and voice packets admit them; the named challenger and candidate pools stay Active-only |
| U8 | New looking-for-work events | "Draft them for my approval (Recommended)" | ECL rows drafted with their dial moves, approved word for word before the live write (the engine.380 Task 5 pattern); the ECL gains an `unemployed` term |
| U9 | Correction put to him: 0 laid off; the 69 arrivals (53 migration wave, 16 others) are the U4 case from before the status | "Unemployed, benefit from the switch" | at the catch-up Cycle: Status Unemployed, benefit = 40% of current Income for 26 Cycles from that Cycle, looking-for-work life, in the hire pool |
| U10 | The 4 ex-players (3 MUBA Hall of Famers 53–60, a basketball player 55; ages given to him one year low, corrected the same turn) | "Leave them as they are (Recommended)" | untouched: Active, blank employer, pay as is; outside the catch-up and outside the hire pool's Unemployed (the sports post-career rules keep them) |
| U11 | agy §5.1: 11 of the 69 are 67–76 (POP-01117, 01119, 01128, 01200, 01207, 01208, 01222, 01229, 01230, 01231, 01234; four staged `retired`), past the hire pool's 64 | "Retire them at the switch (Recommended)" | at the catch-up: Status Retired, "Retired <title>", pension round(Income × `pensionShareFor_`), CareerStage `retired` — the engine.369 path; the other 58 become Unemployed |
| U12 | agy §4.2: a newcomer whose field has no open seat is minted `UNTRACKED` at full pay (`processAdvancementIntake.js:2081, 2094`); "seeking" fires only on an unreadable Business_Ledger | "Yes, Unemployed (Recommended)" | `pickMintEmployer_`'s no-room branches (MEDIA no outlet room, ENGINE/CIVIC field with no room) return seeking → Status Unemployed; a role with no field (`!field`) and a GAME mint stay `UNTRACKED` (not a missing seat) |
| U13 | agy §2.3: a $0-income household is skipped as unknown by rent stress, displacement and fund relief (`householdFormationEngine.js:1437, 1615`, `migrationTrackingEngine.js:258`) | "Weigh them: full stress, can get relief (Recommended)" | a household whose $0 is an Unemployed member's (benefit ended) is weighed at income 0: stress, displacement risk, fund relief eligible |

The 18 BREAKS rows (Task 1 table) are not asked: each is an `active` allow-list that drops a living adult, one answer — Unemployed counts like Active there. The custody-dismissal write (Task 1 `runCareerEngine.js:337`) is a code question, not asked: the dismissal sets the case's PriorStatus to Unemployed so release writes it back, never the live Status mid-case.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read: every Status reader (the 99 checks), the layoff and hire writers, the D2/D3/D4 floors, the generators' eligibility, world-view and the desks — classify each: Unemployed counts as active, is skipped, or needs a ruling. | es | done 2026-12-09 — `output/engine-sheet/2026-12-09-e390/status-readers.md` (Sonnet agent, read-only; three rows spot-checked true at the line): 223 sites in 102 files (the 99 counted only `=== 'active'` compares) — counts-as-active 100, skip-ok 47, needs-ruling 57, breaks 19 (each an `=== 'active'` allow-list that drops a living adult, the engine.369 pattern; none throws). The hire pool reads `Status === 'Active'` (`runCareerEngine.js:1799`), so as written an Unemployed citizen is never rehired; the custody dismissal is the one layoff on a non-Active row (its PriorStatus would carry Unemployed). Rulings next (Task 2), asked with the table |
| 2 | Builder rulings: what an unemployed week holds (looking-for-work events, pay — none, savings, a benefit?), how long, how hiring reads them; the 12 / 61 ledger change (a many-row write: explicit go). | builder | done 2026-12-09 — U1–U10 (§Builder rulings); the 12 / 61 split was a false count, corrected to 69 + 4 |
| 3 | Build in a worktree; tests; before/after on live data. | es | not started |
| 4 | Sandbox, agy / grok, PROD; the ledger change replayed on live on the builder's go. | es | not started |

## Task 3 in detail (design 2026-12-09 S828; agy HOLD folded the same night — §Reviews reconciled)

Every number a World_Config dial seeded by `ensureEngine390Config_` (the engine.369 pattern): `unemploymentBenefitShare` 0.40, `unemploymentBenefitCycles` 26, `unemployedCatchUpCycle` (0 = off until the ship Cycle is set), `unemployedCatchUpSkip` = `POP-00508,POP-00509,POP-00510,POP-01058` (U10). Dials read at the top of each phase that uses them, before any row moves (engine.369 A23).

**Two new ledger columns** (appended; Citizen_Archive gets them before `ArchiveReason`, contract `archiveCitizenExits.js:186-192`): `UnemployedSinceCycle` and `LastPay`. No existing cell can carry them (agy §8: `StatusStartCycle` is cleared by custody release and overwritten by admissions; Income becomes the benefit then 0; the log trims past 12 Cycles). Open question 1.

1. **The status.** `Unemployed`, written capitalised; every reader compares lower-cased and trimmed — including D3 / D4 (`generationalWealthEngine.js:825, :1063`, untrimmed today; agy §2.2).
2. **Starting unemployment — one helper, `beginUnemployment_(row, cols, cycle, payBefore)`:** `LastPay` ← `payBefore`, `UnemployedSinceCycle` ← cycle, Income ← round(`payBefore` × share), Status ← `Unemployed` unless the row is in custody or care (then Status is left to them; see 3), `SkillTags` stamped from the title when blank (`settleSkillTag_`, `educationCareerEngine.js:869`) so the matcher can see them. Callers: all three that cut pay today pass the pay **before** their cut and keep drawing their random number so the stream does not shift — `careerApplyLayoff_` (`runCareerEngine.js:472`), the custody dismissal (`:375-379`, its seeded draw), the headcount reconcile (`:2218`, agy §1.2). `careerRecordLayoff_` also writes `FormerEmployerBizId` ← the employer it clears.
3. **Restores read the row, not PriorStatus (agy §1.1, §1.3).** The custody release (`judicialLifecycle.js:676`), the same-Cycle receipt upgrade (`:599-601`) and the hospital discharge (`generationalEventsEngine.js:454`, `hospitalPriorStatusForDischarge_`) restore `Unemployed`, not `Active`, when the prior Status is active and the row carries `UnemployedSinceCycle` > 0 with a blank employer. Judicial_Ledger and Hospital_Ledger PriorStatus are not touched, so lost-pay settlement (`judicialSettleLostPay_`, `:399-400`) runs as today. (Needs proof N-P2: each restore writer has the ledger row in hand.)
4. **Benefit end.** Wealth income rule (`generationalWealthEngine.js:632-688`): an Unemployed row with `UnemployedSinceCycle` > 0 (a blank or unreadable cell is not 0 — agy §2.2) and cycle − since ≥ `unemploymentBenefitCycles` and Income > 0 → Income 0 and one `[Benefit-Ended]` line (once: the Income > 0 test). An Unemployed row skips D2, D3, D4. **An owner keeps the draw** (the engine.369 ruling 3 reading): a row paid by `applyOwnerDraw_` this Cycle is skipped by benefit end, so the 0 ↔ draw swing agy §2.1 found cannot start (live: 0 of the catch-up rows are on any Key_Personnel). The engine.276 debt note stays.
5. **Households at $0 (U13).** Rent stress (`householdFormationEngine.js:1615`), fund relief (`:1437`) and displacement (`migrationTrackingEngine.js:258`) weigh a household at income 0 when an Unemployed member is why.
6. **Hire.** Matcher pool (`runCareerEngine.js:1795-1822`) = Status `Unemployed`, 18–64, tagged, not GAME / SPORTS_OVERRIDE, and not laid off this Cycle (`UnemployedSinceCycle` ≠ cycle — the file's own "unemployment is a lived state", `:1726-1730`; agy §1.4). The wage is priced as a wage (agy §3.1, engine.369 A17): base `LastPay` when > 0, else `jobReferencePay_` for the title; then today's same- / cross-field multiplier. Hire → Status `Active`, both columns cleared, `FormerEmployerBizId` kept. The intake existing-row door (`processAdvancementIntake.js:1001, 1039-1050`) does the same; an unpriceable role falls back to `LastPay` (agy §3.2). The `unemployed` pressure line (`:2105-2121`) moves to unmatched Unemployed pool members.
7. **No-room arrivals (U4, U12).** The 18th-birthday settle (`educationCareerEngine.js:1350-1379`; Income already priced at `:1292`, agy §4.1) and the intake mint — `pickMintEmployer_`'s no-room branches (`processAdvancementIntake.js:2081, 2094`) now return seeking, and the seeking branch (`:1309`; pay priced at `:1201-1218`) calls `beginUnemployment_` with the priced pay. `MINT_NO_EMPLOYMENT_ROLE`, a role with no field, and GAME mints are unchanged.
8. **The catch-up (U9, U11), one fire** at `unemployedCatchUpCycle`, before the career phase. Selection: ENGINE clock, Status Active, adult, RoleType set and not a no-employment role (`MINT_NO_EMPLOYMENT_ROLE`, `:1933` — student, retired, hall of famer, "…resident"), EmployerBizId blank, not in `unemployedCatchUpSkip`. Live C119: **69 selected — 11 aged 65+ retire** (Status Retired, "Retired <title>", pension round(Income × `pensionShareFor_`), stage `retired`, the engine.369 path), **57 become Unemployed** (`beginUnemployment_` with their Income, one quiet `[Unemployed]` line "Still looking for steady work."), **POP-00972 "Waterfront Resident" is not a job title and is left** (the rule above; agy §9). Repeat-safe. Predicted on live before the bench.
9. **Life state and work lines (U3).** `deriveLifeState_` (`citizenContextBuilder.js:77-139`) returns `working = 'unemployed'` for Status Unemployed **and** for a row in care / custody carrying `UnemployedSinceCycle` > 0, checked before the retired-in-care branch (agy §6.2). Every reader then treats them as not at work: work class, ECL `lifestate` (`loadEventContentLedger.js:86` gains `unemployed`), transit-disruption, workplace accident and commute hit (`chaosCarsEngine.js:143, :278`), `utilities/workLines.js` `workLineFits_` / `worksAtAll_` (and through them the conduct pools `runConductEngine.js:244-246` and the evening pool `generateCitizensEvents.js:3910`). Not through `deriveLifeState_`, so each named: the career texture loop's early skip (`runCareerEngine.js:1477-1478`, tenure / XP / CareerState too — agy §6.1), the occupation pool (`generateCitizensEvents.js:4027`, before its random draw), `detectCareerMobility_` (`educationCareerEngine.js:614`), the education lines that assume a job (`runEducationEngine.js:44, 53, 546-554`, through `workLinePool_`).
10. **Readers.** The 18 BREAKS rows admit Unemployed. Retirement (U6): the die admits Unemployed at both `generationalEventsEngine.js:654` and `:663`; `applyRetirementLife_` is told the row was Unemployed before `:668` overwrites Status, prices the pension from `LastPay`, clears both columns; its employer step already keeps a set former employer (`:1459-1464`). U7: casino and UNDOCKED (`casinoLedgerEngine.js:456, :709`; the Node mirrors `scripts/casinoLedger.js:88`, `scripts/undockedDraw.js:92`) admit them — at Income 0 the stake cap makes no bet (`:446`), which stands; the home roll already admits them (`trackHomeOwnership_` `:2162`); desk sourcing, voice packets, the auditor (`scripts/engine-auditor/resolveAffectedCitizens.js:47`) admit them, and a woken Unemployed citizen is told so (`lib/wakePerception.js`). Office pools stay Active-only. The exit check (`archiveCitizenExits.js:121`) does not flag an Unemployed row's blank employer (agy §8.1). `scripts/applyEconomicProfiles.js:127` and `scripts/linkCitizensToEmployers.js:154` skip Unemployed; `scripts/cascadeAudit.js:261, 271` counts them as out of work, not as a blank-employer defect. world-view shows the Status.
11. **Dial map.** `[Unemployed]` and `[Benefit-Ended]` get named entries in `utilities/citizenDialMap.js` (their moves ruled with the U8 drafts), never left to the free-text rules (agy §5.1.4, §2.2).
12. **Looking-for-work events (U8).** ECL rows drafted with `lifestate=unemployed` and their dial moves, put to the builder word for word; the live write on his go after the bench.

**Bench (Task 4):** live-synced sandbox (the column-add re-run after each resync until live has the columns), three fires: the Cycle before the catch-up (nothing moves), the catch-up Cycle (11 retire, 57 Unemployed = the prediction cell by cell; layoffs write the five cells off the pre-cut pay; no hire of a same-Cycle layoff), the Cycle after (the pass does not run; benefits held; the 57 in the matcher pool). Offline tests with the dials forced: benefit end once, owner skip, rehire priced off `LastPay`, custody and hospital round trips back to Unemployed, retirement out of unemployment, a no-room mint. engine.380's `check.js` rule on each fire: 0 work lines on an Unemployed row.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Status readers | es (Sonnet agent) | `output/engine-sheet/2026-12-09-e390/status-readers.md` | read-only |
| Plan review | agy | [[../../output/antigravity/2026-12-09-review-e390-plan]] · brief `docs/for-claude-review/2026-12-09-es-brief-agy-e390-plan.md` | HOLD — checked 12-09: §1.2 (`:375-379`, `:2218` cut first), §4.2 (`pickMintEmployer_` no-room → `UNTRACKED`), §5.1 (69 selected, 0 with SkillTags, 11 aged 65+), §9 (`:1961` is `collectPropertyTax_`; home roll `trackHomeOwnership_` `:2098`) confirmed at the code / snapshot; 0 of the 69 on Business_Ledger. Sim calls → U11–U13; the rest folded into §Task 3 (steps 2–11). §1.1 / §1.3: the fold drops PriorStatus as the carrier altogether (step 3). Re-review owed |

## Acceptance

1. A layoff sets Status Unemployed and a hire sets Active — bench readback.
2. No Status reader treats an Unemployed citizen as dead, retired or gone — the Task 1 table, every row checked.
3. Looking-for-work events land only on Unemployed citizens — readback.

## Open questions

1. **Two new empty columns on the live ledger and Citizen_Archive** (`UnemployedSinceCycle`, `LastPay`), added early as engine.369 added `FormerEmployerBizId`, so the sandbox keeps them through resyncs. A schema change; the builder's go.
2. The U8 event drafts (word for word), with the `[Unemployed]` and `[Benefit-Ended]` dial entries.

## Changelog

- 2026-12-09 (engine-sheet, S828) — Task 2: rulings U1–U10. The "12 laid off" was "Playoff" matching "layoff" (0 `Career-Layoff` rows for the 73 in log or archive); the 73 = 53 migration wave + 16 arrivals (→ Unemployed at the switch, U9) + 4 ex-players (untouched, U10). Task 3 designed (§Task 3 in detail); agy plan review next.
- 2026-12-09 (engine-sheet, S828) — agy plan review HOLD, every claim checked; sim calls ruled U11 (the 11 aged 65+ retire at the switch), U12 (no open seat → Unemployed), U13 ($0 households weighed); the rest folded (one helper off the pre-cut pay, restores read the row, rehire priced as a wage, owner keeps the draw, skill tags stamped, catch-up 11 / 57 / 1). Re-review next.

- 2026-12-09 (engine-sheet, S824) — Opened on the builder's word from engine.380's Q2; facts read on live C119 (73 = 12 laid off + 61 never placed).
