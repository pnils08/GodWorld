---
title: Work Lines Only for Workers Plan
created: 2026-12-14
updated: 2026-12-14
type: plan
tags: [engine, lines, work, active]
sources:
  - read-only sweep 2026-12-14 (scratch /tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/sweep/)
  - output/engine-sheet/2026-12-14-e390-rebench/RESULTS.md (the register line on an Unemployed barista)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.409"
  - "[[2026-12-09-unemployed-is-a-status]] — engine.390, whose bench found the first one"
---

# Work Lines Only for Workers Plan

**Builder's words (2026-12-14):** "always chase the code when you come across misaligned, so we can do the reword"; then, on the twelve lines and two rows found: only workers draw them, keep the words (ruled in the session's question); both line-library rows working citizens only.

**Goal:** no line that says or implies being at work reaches a citizen with no job (out of work, retired, a teen without one, a titled adult with no employer).

**Rows:** engine.409 · **Owner:** engine-sheet

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Gate the twelve coded lines on the two work rules (`worksAtAll_` own work; `workLineFits_` a workplace with coworkers), one roll kept at each site: A crime carry register (act:shift) `generateCitizensEvents.js`; B game-week 'to work' / 'with coworkers' (media line, same file); C education night class / on the job / commute `runEducationEngine.js`; D youth campus job `runYouthEngine.js`; E conduct take-credit `runConductEngine.js`; F household hospital shift / work lines `runHouseholdEngine.js` (a household where someone works); G 'a workplace accident' injury cause `generationalEventsEngine.js` | es | done `b84416362` — suite 18/18, 51 suites pass |
| 2 | Event_Content_Ledger rows 1107 ('signed up for the shift …', lifestate=retired) and 1605 ('locked the work door early … coworkers', employerclass=biz\|untracked): working citizens only (`lifestate=working`) — bench plant, then the live write after PROD | es | done — bench plant in arm b; live write 19:0x after PROD, read back exact |
| 3 | agy diff review | es | done — HOLD, FIX #1–#3 folded `6d12ca35d`; test B follows engine.393 `36f3c31a9` (23/23) |
| 4 | Bench after engine.393's: a = PROD, b = candidate (+ the two rows on the bench tab), C121: none of the twelve texts on a row without work; 0 new Engine_Errors; then PROD | es | done — rerun 17:33–18:15 PASS (a / b / c, `output/engine-sheet/2026-12-14-e409-bench/RESULTS.md`); PROD stage 153 @288 19:03 |

## Acceptance

1. On the bench C121 (and the first live Cycle): 0 lines with the twelve texts on a citizen without work / workplace; the two rows only on working citizens.
2. Working citizens still draw them — the suite's with-job cases.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| Work-line sweep | Sonnet subagent | in-session 2026-12-14 (scratch above) | read-only — every site and gate checked in code; one claim taken back after reading (the hospital lines are not drawn from the household mood list, which only tags them) |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | No filter reads the tag `act:shift` as a job gate (only the athlete-coworker check at `generateCitizensEvents.js:3284`) | sweep · es | the line |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|

### New concepts

| # | Concept | Origin | What it adds | Status |
|---|---|---|---|---|
| N1 | Borderline, not ruled: conduct 'was offered an under-the-table cut and walked away'; game-night staff 'went quiet at home after a bad week at work' (GAME clock, no Unemployed / Retired staff today); ECL row 105 'bagging groceries' (unreachable: minors skip the ECL) | sweep | — | held — to him if they reach a life |

## Open questions

- None.

## Changelog

- 2026-12-14 (engine-sheet) — Bench rerun 17:33 on his go after the 13:21 run was stopped: PASS; a code-only arm c showed the code keeps the draw count (one life line apart from a), the a/b cascade is the row-1107 plant. PROD stage 153 @288; live rows 1107 / 1605 written. Read C121.
- 2026-12-14 (engine-sheet, S861) — Created on his ruling; Task 1 built on `e409-work-lines` (`b84416362`).
