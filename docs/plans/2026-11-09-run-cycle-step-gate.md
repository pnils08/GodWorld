---
title: Run-Cycle Step Gate Plan
created: 2026-11-09
updated: 2026-11-09
type: plan
tags: [governance, run-cycle, hooks, active]
sources:
  - .claude/skills/run-cycle/SKILL.md — each step's gate, now enforced
  - output/production_log_run_cycle_c115_gaps.md — C115: Step 5.6 ran before 5.5 and 5.58 (codex run, 2026-11-09)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — governance.59"
---

# Run-Cycle Step Gate Plan

**Builder's words (2026-11-09):** "Hook every step of the run-cycle skill to where you can't advance until the step right before is completed"

**Goal:** no session — Claude or codex — can run a /run-cycle step before every step ahead of it has passed the skill's own gate for that step.

**Rows:** governance.59 · **Owner:** engine-sheet

## Design

| Piece | What it does |
|---|---|
| `scripts/runCycle.js` | The step runner. `step <id> <XX>` refuses unless every earlier step passed; runs the step's script(s); checks the gate written in SKILL.md; records `output/run-cycle/c<XX>.json`. `status <XX>` prints the chain and the next command. |
| `scripts/runCycleGuard.js` | PreToolUse hook. Blocks `node … scripts/<step>.js` (or a require of it) while that cycle's chain is not closed, or — with no cycle in the command — while any chain is open. Exit 2 + reason on stderr. |
| `.claude/settings.json` | Guard on Claude Code's Bash tool. |
| `~/.codex/hooks.json` | Guard on every codex tool (codex passes shell commands inside code-mode JS, so the guard scans the whole input). Codex runs a new hook only after the builder trusts it. |
| SKILL.md v1.2 | Enforced-order section; each step's command is the runner; Steps 3.5 and 5.6 now block (were non-blocking). |

Order: `1 → 2 → 2.5 → 3 → 3.5 → 4 → 4.1 → 5 → 5.56 → 5.5 → 5.55 → 5.58 → 5.6 → 5.7 → 5.8 → 5.85 → 6 → 6.1`. 5.56 sits right behind 5 because the civic chain's tick waits on the beat dump (skill §What Happens After, G-EC44). Cycles before C116 carry no record and are never blocked.

Steps with no script: 3 confirms the builder's fire on the live sheet; 4.1 checks the engine review file is newer than the audit; 6.1 checks the `[judgment]` entries, the HIGH pointer, and `docLoopStatus --due` = 0 reads at C<XX>.

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Runner + guard + tests (`scripts/runCycle.test.js`, 36 checks) | es | done |
| 2 | Live checks: steps 1, 2.5, 3 for C116 against the live sheet; 4.1 and 6.1 against the C115 files (scratch record) | es | done |
| 3 | Wire the Claude hook; confirm it blocks in-session | es | done |
| 4 | Wire the codex hook; builder trusts it in codex; confirm a blocked call | es + builder | wired, trust pending |
| 5 | First real chain: C116 runs start to finish through the runner | es | done 2026-11-15 (research-build ran it) |

## Acceptance

1. A step run out of order is refused by the runner (exit 2) and a step script run by hand during an open chain is blocked by the hook — proven by `runCycle.test.js` and the in-session block 2026-11-09.
2. The C116 chain closes through the runner with every step recorded — proven at C116 by `node scripts/runCycle.js status 116`.

## Reviews reconciled

| Review | Lane | Pointer | Result |
|---|---|---|---|
| advisor | in-session | 2026-11-09 | design read before the build |

### Agreed

| # | Item | Held by | Sources |
|---|---|---|---|
| A1 | One chain table, reused by the runner and the hook | es · advisor | `scripts/runCycle.js` STEPS |
| A2 | Scan the whole tool input for codex, not one field | es · advisor | codex code-mode transcript 2026-11-09 |
| A3 | SKILL.md changes in the same commit; tell the builder which steps now block | es · advisor | SKILL.md §Enforced order |

### Needs proof

| # | Claim | Proof that settles it |
|---|---|---|
| N1 | codex's PreToolUse reaches commands run from code-mode `tools.exec_command` | a blocked codex call after the builder trusts the hook |
| N2 | Step 2.5 can only run before the fire. If the builder fires before Steps 1–2.5 ran, the chain cannot pass 2.5 and stays open all week | builder's call: strict as built, or a recorded "fired before the check" arm for 2.5 only. A stuck chain's only exit today: delete `output/run-cycle/c<XX>.json` by hand |
| N3 | The codex guard scans every tool's input, so a codex edit whose text contains `node scripts/<step>.js` (this plan's tests, SKILL.md) is blocked while a chain is open | accepted for now; narrow to codex's exec tools once N1 shows the tool names |

### New concepts

| # | Idea | Status |
|---|---|---|
| C1 | Advisor's per-script receipts (civisJournal outcome file, drafter receipt, ingest script) | held — the runner records outcomes centrally, so the step scripts other pipelines run stay untouched |

## Changelog

- 2026-12-06 (engine-sheet, S815) — agy review Part C SHIP-WITH-FIXES: C1 folded (SKILL.md Step 2.5 gate names the fired-before-check pass). Left, pre-existing: C2 a re-run of 2.5 after Step 4 wrote this Cycle's audit fails, and `--rebase` after a fire fails before the late arm; C3 suite cases with the test unlock.
- 2026-12-05 (engine-sheet, S815) — N1: the hook trust is recorded (codex config trusted_hash for hooks.json pre_tool_use, set 11-13 after hooks.json last changed 11-09); the blocked-call proof stays organic (no codex lane running). N2 ruled (builder: "Allow, recorded"): a fire before Step 2.5 ran passes the step as `fired-before-check`, the record saying the prior close was not checked (`scripts/runCycle.js` step 2.5; SKILL.md §Hand writes). Not run live (running 2.5 now would be Sunday's own pre-fire check).
- 2026-11-23 (engine-sheet) — governance.62 (builder "Go on 11"): `scripts/draftEngineReview.js` drafts the engine review at Step 4 (fire, Engine_Errors, Step 2.5, scoreboard, every finding by its `finding C{XX}-<i>` id, improvements, anomalies, briefs); Step 4.1 refuses while `CALLS-PENDING` stands; a re-draft never overwrites written calls. Checked on C117: a re-run kept the written review byte-identical. runCycle tests owed at the test unlock.
- 2026-11-23 (engine-sheet) — Builder "go on 9": Step 5.56 builds and checks the Oakland week page (not gating, noted on the step's line); the skill's page section says publish any time after 5.56 PASS.
- 2026-11-23 (engine-sheet) — Builder "go on 8": a Sheets read-quota hit in a read-only step (1, 2.5, 3.5, 4, 5.56, 5.55, 5.7, 5.8, 5.85, 6) waits 65 s and reruns, twice at most; 5, 5.5, 5.58, 5.6 never retry (post / spend / publish / append). Checked with a stand-in script: 1 hit → 1 retry → pass; 3 hits → 2 retries → fail; Step 5.5 → no retry (C117 G-EC42d).
- 2026-11-23 (engine-sheet) — Builder "go on 7": Step 2 passes the pre-mortem `--since=<previous chain's Step 3 time>` (C117 G-EC42a); `8d9c9d1eb`.
- 2026-11-22 (engine-sheet) — C117 closed through the runner, all 18 steps recorded (`output/run-cycle/c117.json`). One retry: Step 5.55 hit the Sheets read-per-minute quota twice, passed on a 45 s retry; the runner has no retry (C117 gap log G-EC42d). Row → needs-info: only the codex hook trust is left, his.
- 2026-11-15 (research-build) — Task 5: C116 closed through the runner, every step recorded. Step 3.5 passed a wrong Drive file once (C116 gap log G-EC38). Row re-dated to C117 for the codex hook trust.
- 2026-11-10 (engine-sheet) — The six pipeline.100 files this row's `17e5405fb` carried by accident (a staged undo) were put back to the builder-approved version under pipeline.100 (`5caa1cb0e`). No change to the step gate.
- 2026-11-09 — Plan written and built on the builder's order the night codex ran C115 out of order. Runner, guard, tests, Claude hook live; codex hook wired, awaiting trust.
