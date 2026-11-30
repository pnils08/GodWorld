# agy brief — civic.51 Task 0 adversarial diff read (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-civic51-vote-at-its-date.md`.**

Commit `9bdb1a971` — one hunk, `phase05-citizens/civicInitiativeEngine.js` (the `civic.51` block ahead of `engineWillAct` in `runCivicInitiativeEngine_`). Plan: `docs/plans/2026-11-27-initiatives-propose-vote-pass-fail.md` Task 0. Bench: `output/engine-sheet/2026-11-29-c51/` (`read.js`, `run.sh`, `read-base.out`; `read-full.out` when it lands). The candidate for PROD is stage 91 + this one file; the C118 live fire is today.

What changed: a row with Status `proposed`, VoteCycle > 0 and VoteCycle = the firing Cycle is set to `pending-vote` just before the vote trigger, so the vote resolves at that fire. Before, the trigger took only `active` / `pending-vote`; the proximity ladder at the bottom of the loop turned the row `active` on its vote date and the date was behind it for good.

The live case: INIT-009 — Type vote, Status proposed, VoteCycle 118, Stage Proposed, ImplementationPhase vote-scheduled, LeadFaction IND, OppositionFaction blank, VoteRequirement blank, PolicyDomain economic, MayoralAction none, Budget $2.5M. Base bench leg (PROD code): proposed -> active, no vote, "Votes: 0".

Attack:
1. Every path a `proposed` row with VoteCycle = cycle now takes that it did not take before: `resolveCouncilVote_` on an IND-led row with blank opposition and blank VoteRequirement (civic.49 `f99ad848a`), `checkMayoralVeto_`, `applyCivicStageStep_` on the signed pass (Proposed -> Funded), `applyInitiativeConsequences_`, budget / fund columns. Does any of them assume the row was `active` or `pending-vote` for a fire first (a stamp, a baseline, a LastUpdated, a prior-phase carry)?
2. Types: the block has no Type test. A `proposed` grant / external / visioning row dated for the fire now resolves too (`resolveExternalDecision_`, `resolveVisioningPhase_`). Is that right, wrong, or unreachable on the live tracker?
3. The local `status` after the block and after the vote result: can the proximity ladder at the bottom of the loop, the `engineWillAct` clock hold, or the override / renewal loops below act on the same row a second time in the fire?
4. The staged-row top of the loop: `applyCivicStageStep_` runs before the block on the pre-flip row. Can the stall entry or revival stamp a Proposed row the same fire it is voted?
5. The rng: the vote now draws from `safeRand_(ctx)` at a fire where it drew nothing. What else reads that stream after Phase 5, and is a moved week the only effect?
6. Readers of Status `pending-vote` / `active` / `passed` / `failed` downstream in the same fire and at the Sunday chain (`applyInitiativeImplementationEffects.js`, `updateCivicApprovalRatings.js`, `cron-civic-run.js`, `applyTrackerUpdates.js`): does a row that skips `active` break one?
7. `read.js`: does it prove what it says — a weak check, a pass it would give on a row that did not vote, a compare that hides a difference.
8. Anything that is a silent fallback or a second way the same date can still be missed (a VoteCycle written as text, a date in the past on a `proposed` row).

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
