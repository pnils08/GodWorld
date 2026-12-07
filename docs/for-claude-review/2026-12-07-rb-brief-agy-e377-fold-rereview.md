---
title: Brief — agy re-review of the engine.377 fold
created: 2026-12-07
type: brief
tags: [engine, review, active]
pointers:
  - "[[2026-12-07-rb-brief-agy-e377-engine-diff]] — the first brief; your review is output/antigravity/2026-12-07-review-e377-engine-diff.md"
---

# Brief for agy-rb: engine.377 fold re-review (read-only, the one re-review)

Your review is folded in commit f422b218f on top of the cherry-pick 3d002a4cf. Read `git show 3d002a4cf f422b218f -- phase04-events phase05-citizens` and the live files.

What changed from the patch you reviewed: (1) `generationalEventsEngine.js` `:642` gates the retirement roll on `status === "active"` (your F2 and the detained half of F1). (2) `judicialLifecycle.js` — an intake receipt whose citizen is Retired in the in-memory ledger is trued to `priorStatus: 'Retired'` before the case is opened (your F1 arrest half). My first attempt set `c.PriorStatus` on the case copy; I found it was never persisted (Phase 10 `buildCyclePacket.js:~1308` builds the case row from the receipt via `openCaseFromReceipt_`) and replaced it. Proof: `output/research-build/2026-12-06-e377-engine/harness.js` (84/84) and `judicialHarness.js` (4/4; run with `JL=<older file>` to see it fail). Held for engine.369, not folded: your F3 owner draw, hospital same-Cycle pay, F5.

Do not edit code. Write to `output/antigravity/2026-12-07-rereview-e377-fold.md`, verdict at the top (SHIP / SHIP-WITH-FIXES / REWORK), file:line evidence, concrete failure scenario per finding. Attack: (a) every other reader of `receipt.priorStatus` and every place the receipt is consumed before or after Phase 10 — does mutating it in `runJudicialLifecycle_` break the duplicate-intake, reconcile or care paths (`judicialPriorStatusForCare_`, `:399`)? (b) can the `status === "active"` gate starve legitimate retirements — what Status strings does a working citizen carry on the live snapshot (casing, blank, "active ")? Count rows. (c) can a Retired row now never get a `[Retirement]` line it should have, and does anything read that line as a gate? (d) the harness: does `judicialHarness.js` exercise the code path Phase 10 actually uses, or a stub that hides a failure?
