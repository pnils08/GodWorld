# agy brief — civic.51 motion build: attack the plan before the engine cut (engine-sheet, 2026-11-30)

**Read-only. Write only `output/antigravity/2026-11-30-review-civic51-motion-plan.md`.** No scripts that write, no sheet writes.

Plan: `docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md` — sections "The dig, 2026-11-30", "The connected flow", "The build — motions" (tasks M1–M10). Nothing is built. The builder's direction is quoted in the plan; do not redesign it (no gap boards, evidence files, repair levers — he ruled the real-city mimicry out). Attack whether M1–M10 does what it says against the code.

Attack:
1. **Every reader that would still act on a `Type = motion` row** (Stage, ImplementationPhase, PolicyDomain, LeadFaction all blank; Status proposed → pending-vote → passed / failed → resolved). Walk the engine side line by line: `phase05-citizens/civicInitiativeEngine.js` row loop (:321-760, the renewal loop :764-862, stage helpers), `phase02-world-state/applyInitiativeImplementationEffects.js`, `phase05-citizens/updateCivicApprovalRatings.js`, `runCareerEngine.js`, `householdFormationEngine.js`, `careJusticeService.js`, `applyBusinessDynamics.js`, `casinoLedgerEngine.js`, `applySportsSeason.js`, `finalizeCycleState`. Then the Node side: `scripts/cron-civic-run.js` (prep routing, sweeps, fold), `applyTrackerUpdates.js`, `validateTrackerUpdates.js`, `cron-civic-gate.js`, `buildCivicOfficeSlice.js`, `scripts/engine-auditor/*`, `preflightInputCheck.js`. For each: what it does to such a row today, with file:line. Name any that would throw on an unknown Type or a blank cell.
2. **Any path by which dice, a faction block, the veto or the school board can still decide a motion row** under M3 as written.
3. **Timing.** Trace one proposal filed in a weekday wake through the move ledger, the Sunday prep → hearing → close after the next fire, the mint, and the fire after that. Where can it fall out: `moveWeekForClose`, the chain's guards, a two-pass Sunday (C118 had one), a tick-launched close, a re-run that mints twice or rewrites ballots after the vote.
4. **M8's claim** that ballot writes can be kept clear of the clerk / sanity-read block and `--exclude`. Is there a place they must pass through anyway.
5. **M4.** The per-hood bus and its fold (`applyCityDynamics.js:1465-1660`): does a delta added in Phase 2 by a motion reach the hood's `Neighborhood_Map` row, at what size after momentum / clamps, and is `schoolQuality` on the same path. Treasury: what the one-time charge has to call, and what a short treasury does.
6. Anything in M1–M10 that cannot be proven by M9 as written.

Each finding: file:line, the input, what breaks. Verdict: BUILD / BUILD-WITH-CHANGES / HOLD.
