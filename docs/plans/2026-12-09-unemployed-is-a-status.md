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

**Status: Task 2 rulings U1–U10 given 2026-12-09 (S828); Task 3 designed, under review — nothing built, nothing written to the ledger.**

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

The 18 BREAKS rows (Task 1 table) are not asked: each is an `active` allow-list that drops a living adult, one answer — Unemployed counts like Active there. The custody-dismissal write (Task 1 `runCareerEngine.js:337`) is a code question, not asked: the dismissal sets the case's PriorStatus to Unemployed so release writes it back, never the live Status mid-case.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read: every Status reader (the 99 checks), the layoff and hire writers, the D2/D3/D4 floors, the generators' eligibility, world-view and the desks — classify each: Unemployed counts as active, is skipped, or needs a ruling. | es | done 2026-12-09 — `output/engine-sheet/2026-12-09-e390/status-readers.md` (Sonnet agent, read-only; three rows spot-checked true at the line): 223 sites in 102 files (the 99 counted only `=== 'active'` compares) — counts-as-active 100, skip-ok 47, needs-ruling 57, breaks 19 (each an `=== 'active'` allow-list that drops a living adult, the engine.369 pattern; none throws). The hire pool reads `Status === 'Active'` (`runCareerEngine.js:1799`), so as written an Unemployed citizen is never rehired; the custody dismissal is the one layoff on a non-Active row (its PriorStatus would carry Unemployed). Rulings next (Task 2), asked with the table |
| 2 | Builder rulings: what an unemployed week holds (looking-for-work events, pay — none, savings, a benefit?), how long, how hiring reads them; the 12 / 61 ledger change (a many-row write: explicit go). | builder | done 2026-12-09 — U1–U10 (§Builder rulings); the 12 / 61 split was a false count, corrected to 69 + 4 |
| 3 | Build in a worktree; tests; before/after on live data. | es | not started |
| 4 | Sandbox, agy / grok, PROD; the ledger change replayed on live on the builder's go. | es | not started |

## Task 3 in detail (design, 2026-12-09 S828 — before review)

Every number a World_Config dial seeded by an `ensureEngine390Config_` (the engine.369 pattern): `unemploymentBenefitShare` 0.40, `unemploymentBenefitCycles` 26, `unemployedCatchUpCycle` (0 = off until the ship Cycle is set), `unemployedCatchUpSkip` = `POP-00508,POP-00509,POP-00510,POP-01058` (U10). Dials read at the top of each phase that uses them, before any row moves (engine.369 A23).

**Two new ledger columns** (appended; Citizen_Archive gets them before `ArchiveReason`, the archive contract `archiveCitizenExits.js:186-192`): `UnemployedSinceCycle` (the Cycle the status began; the benefit ends 26 Cycles later — the life-history log trims past 12 Cycles, so the start cannot be read back from it) and `LastPay` (the wage before the job ended; the benefit's base and, by U6, the pension's base if they retire out of work). Open question 1.

1. **The status.** `Unemployed`, written capitalised like `Active` / `Retired`; every reader compares lower-cased and trimmed (engine.369 A24).
2. **Layoff** (`careerRecordLayoff_`, one writer for all four callers): Status → `Unemployed`, `UnemployedSinceCycle` ← cycle, `LastPay` ← Income before any cut, `FormerEmployerBizId` ← the employer being cleared (the column engine.369 added; the display already reads "formerly at"), Income ← round(LastPay × share). `careerApplyLayoff_`'s −12–20% cut is replaced by the benefit; its `roll()` is still drawn so the shared stream does not shift. **Custody dismissal** (`:380`, the row is `detained` or in care): the live Status is left to custody; the case's `PriorStatus` becomes `Unemployed` so release writes it back (`judicialLifecycle.js:676`); the columns and benefit are written at the dismissal.
3. **Benefit end.** Wealth phase income rule (`generationalWealthEngine.js:632-688`): an Unemployed row with cycle − `UnemployedSinceCycle` ≥ `unemploymentBenefitCycles` → Income 0, once, with one `[Benefit-Ended]` line; an Unemployed row skips the wage fallback (D2) and both floors (D3, D4) — a benefit is never re-priced as a wage. The engine.276 job-loss debt note stays.
4. **Hire.** The matcher pool (`runCareerEngine.js:1795-1810`) = Status `Unemployed`, 18–64, tagged, not GAME / SPORTS_OVERRIDE — no longer "Active + blank employer". A hire sets Status `Active`, clears `UnemployedSinceCycle` and `LastPay`, keeps `FormerEmployerBizId`. The intake existing-row door (`processAdvancementIntake.js:1001`) does the same when it hands an Unemployed row an employer. The `unemployed` pressure line (`:2105-2121`) moves to every unmatched Unemployed pool member.
5. **No-room arrivals (U4).** The 18th-birthday settle with no opening (`educationCareerEngine.js:1372`) and the intake mint with no opening (`processAdvancementIntake.js:1309`; Status written at `:1175`) write Status `Unemployed`, `UnemployedSinceCycle` ← cycle, `LastPay` ← the Income the writer priced for the job sought, Income ← round(LastPay × share). (Needs proof N-P1: where each writer sets Income for a no-room row.)
6. **The catch-up (U9), one fire** at `unemployedCatchUpCycle`, before the career phase: every row ENGINE clock, Status Active, RoleType set and not `student`, adult, EmployerBizId blank, not in `unemployedCatchUpSkip` → Status `Unemployed`, `UnemployedSinceCycle` ← that Cycle, `LastPay` ← Income, Income ← round(Income × share), one quiet `[Unemployed]` line "Still looking for steady work." (dial entry ruled with the U8 drafts). Repeat-safe (a re-fire finds Status Unemployed). Predicted on live before the bench: 69 rows.
7. **Readers.** The 18 BREAKS rows admit Unemployed. By U3: `deriveLifeState_` (`citizenContextBuilder.js:81-85`) gains `working = 'unemployed'`, so the work class, the occupation texture pool (`generateCitizensEvents.js:3996`), the transit-disruption line (`:4269`), workplace accident and commute-train hit (`chaosCarsEngine.js:143, :278`), the career texture loop (`runCareerEngine.js:1472`), the evening pool's worker flag (`generateCitizensEvents.js:3882`), CareerMobility (`educationCareerEngine.js:608`) and the engine.380 work-line rule (`utilities/workLines.js`) all read them as not at work; the ECL gains the term `unemployed` (`loadEventContentLedger.js:78-93`). By U6: the retirement die (`generationalEventsEngine.js:654`) admits Unemployed; the Task 2 event prices the pension from `LastPay` for an Unemployed row and clears both columns. By U7: casino and UNDOCKED eligibility (`casinoLedgerEngine.js:456, :709`, `undockedDraw.js:92`), the home-purchase roll (`generationalWealthEngine.js:1961`), desk sourcing and voice packets (Task 1 §Media) admit them; the challenger and candidate pools (`updateCivicApprovalRatings.js:1495, :1715, :1855`) stay Active-only. world-view shows the Status. The rest of the 57 needs-ruling sites follow from U1–U10 and are listed in the build's reader table.
8. **Looking-for-work events (U8).** ECL rows drafted with `unemployed` conditions and their dial moves, put to the builder word for word; the live write on his go after the bench.

**Bench (Task 4):** live-synced sandbox, three fires: the Cycle before the catch-up (nothing moves), the catch-up Cycle (69 rows = the prediction, cell by cell; layoffs that fire write the five cells; hires out of the pool flip to Active), the Cycle after (the pass does not run; benefit held). Benefit end and the retirement-from-Unemployed path by offline tests with the dials forced. engine.380's `check.js` rule on each fire: 0 work lines on an Unemployed row.

## Acceptance

1. A layoff sets Status Unemployed and a hire sets Active — bench readback.
2. No Status reader treats an Unemployed citizen as dead, retired or gone — the Task 1 table, every row checked.
3. Looking-for-work events land only on Unemployed citizens — readback.

## Open questions

1. **Two new empty columns on the live ledger and Citizen_Archive** (`UnemployedSinceCycle`, `LastPay`), added early as engine.369 added `FormerEmployerBizId`, so the sandbox keeps them through resyncs. A schema change; the builder's go.
2. The U8 event drafts (word for word).

## Changelog

- 2026-12-09 (engine-sheet, S828) — Task 2: rulings U1–U10. The "12 laid off" was "Playoff" matching "layoff" (0 `Career-Layoff` rows for the 73 in log or archive); the 73 = 53 migration wave + 16 arrivals (→ Unemployed at the switch, U9) + 4 ex-players (untouched, U10). Task 3 designed (§Task 3 in detail); agy plan review next.

- 2026-12-09 (engine-sheet, S824) — Opened on the builder's word from engine.380's Q2; facts read on live C119 (73 = 12 laid off + 61 never placed).
