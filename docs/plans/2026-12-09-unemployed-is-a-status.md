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

**Status: Task 1 read done 2026-12-09; Task 2 rulings next — nothing built, nothing written to the ledger.**

## Where it stands (2026-12-09, live C119 snapshot)

- No Status value means out of work today. A blank EmployerBizId does: the hire matcher's pool is Active adults with a blank employer (`runCareerEngine.js:1795-1810`), a layoff blanks the employer (`careerRecordLayoff_` `:254`), D4 skips a blank employer ("blank employer = unemployed", `generationalWealthEngine.js` D4 comment).
- 73 ENGINE-clock adults have a job title and a blank employer; all are paid (median $60,000). **12** carry a layoff in their life history; **61** never had an employer on record (never placed). 72 citizens carry UNTRACKED (a job at an off-ledger business), 221 SELF_EMPLOYED, 628 a Business_Ledger employer.
- Live Status values: Active 1,043, Retired 41, injured 1 (others in code: traded, pending, detained, hospitalized, recovering, deceased).
- 99 checks across 35 engine files compare Status to `active`; each needs a ruling or a reading of whether an Unemployed citizen counts (most life happens; pay floors and work lines do not).

## Proposed start (from the builder's answer)

- The 12 with a layoff on record → Status Unemployed.
- The 61 never placed → EmployerBizId UNTRACKED (the existing off-ledger marker), pay kept.
- From then: a layoff sets Unemployed; a hire sets Active; the hire matcher hires from Unemployed.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Read: every Status reader (the 99 checks), the layoff and hire writers, the D2/D3/D4 floors, the generators' eligibility, world-view and the desks — classify each: Unemployed counts as active, is skipped, or needs a ruling. | es | done 2026-12-09 — `output/engine-sheet/2026-12-09-e390/status-readers.md` (Sonnet agent, read-only; three rows spot-checked true at the line): 223 sites in 102 files (the 99 counted only `=== 'active'` compares) — counts-as-active 100, skip-ok 47, needs-ruling 57, breaks 19 (each an `=== 'active'` allow-list that drops a living adult, the engine.369 pattern; none throws). The hire pool reads `Status === 'Active'` (`runCareerEngine.js:1799`), so as written an Unemployed citizen is never rehired; the custody dismissal is the one layoff on a non-Active row (its PriorStatus would carry Unemployed). Rulings next (Task 2), asked with the table |
| 2 | Builder rulings: what an unemployed week holds (looking-for-work events, pay — none, savings, a benefit?), how long, how hiring reads them; the 12 / 61 ledger change (a many-row write: explicit go). | builder | not started |
| 3 | Build in a worktree; tests; before/after on live data. | es | not started |
| 4 | Sandbox, agy / grok, PROD; the ledger change replayed on live on the builder's go. | es | not started |

## Acceptance

1. A layoff sets Status Unemployed and a hire sets Active — bench readback.
2. No Status reader treats an Unemployed citizen as dead, retired or gone — the Task 1 table, every row checked.
3. Looking-for-work events land only on Unemployed citizens — readback.

## Open questions

1. Task 2's rulings (above), asked with the Task 1 table.

## Changelog

- 2026-12-09 (engine-sheet, S824) — Opened on the builder's word from engine.380's Q2; facts read on live C119 (73 = 12 laid off + 61 never placed).
