---
title: Broken Code Sweep Plan
created: 2026-12-13
updated: 2026-12-13
type: plan
tags: [infrastructure, tests, code-health, draft]
sources:
  - output/research-build/2026-12-13-sweep/runSuites.js (the runner; skips any test whose code can reach a paid model client)
  - output/research-build/2026-12-13-sweep/main-suites.json (the first full run on main)
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — row infrastructure.22"
  - "[[../reference/overnight_autonomy_session]] — the gate this sweep runs under"
---

# Broken Code Sweep Plan

**Builder's words (2026-12-13):** asked "Chase bugs and broken code all night?" → **"Yes and use as many agents as needed"**.

**Goal:** every test suite on main passes or is fixed, and every bug the sweep finds is fixed or filed — a code bug fixed, a stale test brought to what the code is meant to do, a question about the sim queued for the owner, never guessed.

**Rows:** infrastructure.22 · **Owner:** research-build · **Base:** main.

## Rules for the sweep

1. **Triage before touching.** Each failing suite gets one verdict, read at the line: CODE (the code is wrong), TEST (the test pins old behaviour the code deliberately changed — git log and the plan that changed it say so), ENV (the test leans on a file that is not in git, a path, a clock), or SIM (the right behaviour is a call about the sim) → morning list, untouched.
2. **A test is never weakened to pass.** No loosened assert, no skipped case, no fallback that hides a failure. A TEST verdict cites the commit and plan that changed the behaviour.
3. **Engine substrate** (`phase*/`, `utilities/`, `lib/`, `schemas/`) fixes follow the engine rules: sandbox proof on the exact candidate before PROD, one unproven change on the sandbox at a time (engine.398 holds it first). Node-only fixes (`scripts/`, tests) land on main after the suites pass.
4. **Agents** (builder: as many as needed): one bounded job each — one suite or one cluster — in its own worktree; rb verifies every diff at the line before it lands. Paid model calls stay off (the runner and every agent skip code that reaches a paid client).
5. **Found, not in scope:** a bug outside a failing suite is fixed here when it is code-only and small, else filed as its own row.

## Known at open (rb, 2026-12-12/13)

| # | Item | Where seen |
|---|---|---|
| K1 | wakeHealthPerception.test.js fails on main: "unexpected require in wakePerception: ./nextChapter" | rb sweep 2026-12-12 |
| K2 | testNeighborhoodLoop.js fails 2 on main (C2g3 suffixed reaction lines; C8f one-sided reaction) | rb sweep 2026-12-12 |
| K3 | maraM1 fails 8 on the base | pipeline.133 changelog 2026-12-11 |
| K4 | employerSuccess, loreWriter, notebooklmSourceInventory, personaProviderBrief, undockedMintAccount pass on main and fail in any other checkout — they read files not in git | rb sweep 2026-12-12 (e400 worktree) |
| K5 | The citizen card classes a `Setback` row (a ticket, a mail theft, a lost package) as an ordinary line: `kindOf` has no Setback branch and falls to `['p', 6]` | world-view/build.js:24-53 (read 2026-12-13) |

## Tasks

| # | Task | Owner | Status |
|---|------|-------|--------|
| 1 | Full run on main (runner), triage list | rb | done 2026-12-13 — 357 pass, 4 fail (lib/mags.searchDisk, lib/wakePerception, scripts/testNeighborhoodLoop, scripts/wakeHealthPerception), 38 skipped because their code reaches a paid client (maraM1 among them: unverified, not run) |
| 2 | Agents fix by cluster in worktrees; rb verifies each diff | rb · agents | 5 dispatched 2026-12-13: wakePerception pair (K1), neighborhood loop (K2), mags search leak, the five untracked-file tests (K4), card tag classes (K5) |
| 3 | Engine-substrate fixes benched after engine.398 frees the sandbox | rb | not started |
| 4 | Re-run the full suite on main; close | rb | not started |

## Acceptance

1. The runner on main: every suite PASS, or each remaining failure carries a SIM verdict on the morning list or a filed row.
2. Every fix is a committed change with its verdict in the commit message; no assert loosened.

## Reviews reconciled

| Review | Lane | File | Result |
|---|---|---|---|

## Changelog

- 2026-12-13 (research-build) — Opened on the builder's word; runner written (skips paid-client code); first full run on main.
- 2026-12-13 (research-build) — Full run on main: 357 pass, 4 fail, 38 skipped (paid-client reach). Five agents dispatched, one cluster each, own worktrees.
