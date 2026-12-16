---
title: A Person's Title Never Reads the Business Word List Plan
created: 2026-12-09
updated: 2026-12-09
type: plan
tags: [engine, draft]
sources:
  - output/production_log_run_cycle_c119_gaps.md G-EC54
  - output/engine-sheet/2026-12-09-g-ec54-tech-title/findings.md (read-only investigation; harness.js, sim.js, trace.json, sim.json)
  - docs/plans/2026-12-08-retirement-is-a-whole-life-change.md rulings 16, 17
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — engine.388"
  - "engine.389 — the people-title table's own loose words (engineer / technician / developer …), its own row"
---

# A Person's Title Never Reads the Business Word List Plan

**Builder's words (2026-12-09):** asked whether to open the fix — "Yes, open it (Recommended)"; the two raises — "Keep them (Recommended)". Earlier the same morning, ruling 16 (engine.369): Cathy Skeet keeps "$74,360, how the engine prices her title".

**Goal:** a citizen's job title is priced by the catalog, then the people-title table, then their SkillTags — never by the Business_Ledger sector word list; every business's field unchanged.

**Rows:** engine.388 · **Owner:** engine-sheet

## Where it stands (read 2026-12-09, C119)

- `jobReferencePay_` (`phase05-citizens/generationalWealthEngine.js:979`) → `roleFieldOf_` (`educationCareerEngine.js:1001`) → `roleSectorCategory_` (`generationalWealthEngine.js:890`): the people-title table `ROLE_SECTOR_HINTS_` (`:861-889`), a sports-word null, then **`sectorCategory_(t, true)` (`:897`) — the business word list** (`runCareerEngine.js:76`). That tail prices 25 of 1,085 ledger titles; "Elder Tech Liaison" (POP-00308) reads "tech" → Tech & Innovation.
- Every other `sectorCategory_` caller passes a business Sector (`runCareerEngine.js:1896`, `generationalWealthEngine.js:791`, `applyBusinessDynamics.js:151`, `processAdvancementIntake.js:1834`, `educationCareerEngine.js:825`) — untouched by this plan.
- Fix shapes compared in the findings: word boundaries (0 titles move), a pay-only reorder (misses the intake doors that stamp the field before pricing), a catalog row (a sheet write, a band to rule). This plan is the one-line shape (F2).

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | `generationalWealthEngine.js:897` — `roleSectorCategory_` returns null where it called `sectorCategory_(t, true)`; comment names G-EC54 and this row. Re-pin any suite line that asserted the old tail. Build in a worktree (`git worktree add -B e388 /root/GodWorld-e388 main`). | es | done 2026-12-09 on branch `e388` (worktree /root/GodWorld-e388) — the tail returns null; hoodIncome T11 |
| 2 | Suites that load these files on the branch (hoodIncome, retirementLife, mintEmployerPick, intakeExistingRowDoor, educationLoop, careerStage, applyBusinessDynamics, retireeCatchUp …); the findings' `testlits.js` shows 0 quoted-title flips. | es | done 2026-12-09 — 32 suites identical main vs branch, all green; T11's three change asserts fail on main |
| 3 | Re-predict on the live state after the C121 fire: Income moves at the next fire vs the engine as is (C119 read: POP-00354 76,900 → 111,200, POP-00683 130,600 → 150,700, 0 lowered, 0 businesses). State it before the bench. | es | not started |
| 4 | Sandbox fire from a live sync taken after C121; read back the prediction, Engine_Errors, 0 Business_Ledger field changes. agy on the diff. | es | not started |
| 5 | PROD only after the engine.369 Task 3 catch-up has fired on live C121 (else POP-00308's pension prices 28,360, against ruling 16); DEPLOY_HISTORY entry and smoke note. | es | not started |

## Acceptance

1. Live Income moves at the first fire = the Task 3 prediction exactly — proven by the sandbox readback and the live read.
2. "Elder Tech Liaison" priced at a door that carries her tags lands in The Vulnerable band — proven by the harness on the deployed tree.
3. Every Business_Ledger row's `sectorCategory_` (strict and loose) unchanged — before/after dump.

## Not this row

| Item | Where |
|---|---|
| The people-title table's own loose words (Fire Engineer 195,900, BART Track Maintenance Technician 214,800, Real Estate Developer in Tech, "shop", "anchor", "community", "center") — each title's field is the builder's call | engine.389 |
| D3 compares an unaliased catalog label to the business field (37 Trades, 9 The Vulnerable read out-of-sector) | gap log G-EC55 |
| Pensions already set (event and catch-up) never re-price | — |

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| G-EC54 investigation | es (Opus agent) | `output/engine-sheet/2026-12-09-g-ec54-tech-title/findings.md` | read-only; the fall-through (`:897`), the people-table tech rule and D3's label compare checked at the code by es |

### Needs proof

| # | Claim | Held by | Proof that settles it | Sources |
|---|---|---|---|---|
| P1 | Suites stay green | es | Task 2 | `testlits.js` (literals only) |
| P2 | Two raises, 0 lowered, on the post-C121 state | es | Task 3 | `sim.js` on C119 |
| P3 | The 25 titles' null field changes only pricing and the hire/mint field reads named in the findings (re-role at a hire, UNTRACKED at a mint with no employer) | es | Task 4 readback | findings §Fix shapes |

## Open questions

None — the builder ruled the shape and the raises 2026-12-09.

## Changelog

- 2026-12-16 (engine-sheet, S865) — main at PROD stage 160 (engine.369 Task 3 in, stage 148) merged into `e388b` (`06d0b8b51`), no conflict; the branch's diff from main is the four 388 files. The 36 suites that load `generationalWealthEngine.js` / `runCareerEngine.js`: 35 green on the branch and all 36 on main; red only employerSuccess's two engine.286 wake asserts, the known worktree-only pair. Next unchanged: Task 3 re-predict after the C121 fire, then the bench.
- 2026-12-11 (engine-sheet, S830, overnight) — main at PROD stage 114 (engine.391 + engine.392) merged into `e388b` (`1b9f19ca7`), no conflict; 53 suites that load the career / wealth / education / intake / work-line files: the same two worktree-only reds. 369 Task 3 is not on main yet: merge again after it ships. Next unchanged.
- 2026-12-09 (engine-sheet, S828, night) — main (stage 112, engine.380) merged into `e388b` (`0157ef4d3`), no conflict. 51 suites that load the career / wealth / education / intake / work-line files: 49 green; the two red are worktree-only (employerSuccess, the known pair; popIdAllocator, no `googleapis` in the worktree) — both green on main. Next unchanged: Task 3 re-predict after C121, bench on `stage112.sha256`.
- 2026-12-09 (engine-sheet, S827, evening) — engine.380 (live stage 111) changed `runCareerEngine.js`, which this branch also edits: merge main into the branch before its bench; the bench bases on `output/engine-sheet/2026-12-09-e380-prod/stage112.sha256`.
- 2026-12-09 (engine-sheet, S824, overnight, later) — Fold done on branch **`e388b`** (worktree /root/GodWorld-e388b; supersedes `e388`): main (stage 109) + d79b032aa (the 388 change) + 2807253cb (`hireRoleInField_`, careerStage +4). 32 pay suites by name green (employerSuccess's known worktree pair). Dump main vs e388b (`dump388-main-vs-e388b.out`): next-fire Income differs on exactly the two ruled raises (POP-00354, POP-00683), 0 businesses. Next: Task 3 re-predict after C121, bench.
- 2026-12-09 (engine-sheet, S824, overnight) — grok review (`docs/archive/for-claude-review/2026-12-09-grok-review-e388-e389-diff.md`) **HOLD**, checked at the line (`grokcheck.js`): titles the business list placed right now return null (BART Train Conductor / Operator, Chief Medical Officer, Superintendent of Schools, Special Education Director, the construction Managing Partners, "Retired School Principal"), and both hire re-role sites (`runCareerEngine.js` ~:1973, ~:2048) read null as a field change — the next same-field hire or civic move would overwrite the title. **Fold (owed):** rebuild on a fresh branch from main (stage 109; cherry-pick a6a60337e, no merge); one helper for both sites — an unplaced title is the same field when the citizen's SkillTags stand in the hiring field (`tagsInCategory_`), as `jobReferencePay_` already falls to tags; a behavioral test that hires a BART conductor at BART and keeps the title. Pricing of those titles already falls to their tags (same price); mint with blank tags falls to the salary-pool match (noted, not changed).
- 2026-12-09 (engine-sheet, S824, overnight) — Tasks 1–2 on branch `e388`. Rebase note: engine.386 (research-build) goes PROD before C120 and edits this file's `collectPropertyTax_`; engine.389's hold (stage 108) is on main. This row's bench (Task 4) is stage 108 + engine.386 + this file, from a post-C121 live sync.

- 2026-12-09 (engine-sheet) — Created from the G-EC54 investigation and the builder's word (open it; keep the two raises).
