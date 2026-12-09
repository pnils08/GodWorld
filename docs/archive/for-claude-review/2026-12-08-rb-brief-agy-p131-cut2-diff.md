# agy brief — adversarial diff review, pipeline.131 Cut 2 (research-build, 2026-12-08)

**Read-only. Do not edit any file in either tree. Write your review to `output/antigravity/2026-12-08-review-p131-cut2-diff.md`.**

## What to review

Branch `p131-cut2`, worktree `/root/gw-p131-cut2`, two commits on top of main `7c590b409`:

- `5b5c09a1f` Cut 2a — a person's workplace card (`work`) built from their own ledger row and carried through every hand-off from the morning slice to the writer.
- `afb289b08` Cut 2b — the writer (W3) is handed every morning (W1) person as a subject, not only the interviewed and the officials; the Voices seat is held to the old narrow list.

`git -C /root/gw-p131-cut2 diff 7c590b409..afb289b08 -- scripts/` is the whole code change (6 files).

The plan: `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` — Task 2 (Cut 2), §Ground truth G1–G17, §Readers of every changed output, Acceptance 1, 2, 7. The builder's ruling behind 2b is quoted in Task 2 (e) and the plan's changelog (2026-12-06).

## Attack these

1. **A drop point missed.** The plan's G4 lists where a person field can be lost between the slice and the writer (sourcing `frozen()`, the pool, W1 candidate maps, `reporterPickCandidate`, `rowFromPerson`, W2 `buildReportPacket`, W3 subjects + the interviewee fallback, V2 `approvedSubjects`). Grep all five code dirs (`phase* utilities scripts lib dashboard`) for any other place that rebuilds a candidate or subject object field by field and would drop `work`.
2. **The card rule.** `workOf` gives a card only to an Active row whose `EmployerBizId` resolves on `output/beats/Business_Ledger.jsonl`. Find any path where a Retired, SELF_EMPLOYED, UNTRACKED, blank, or MED (Tribune staff) person gets a card, or an Active-BIZ person shown in the morning does not.
3. **Fail-soft.** Every new read (snapshot, Business_Ledger) must never throw into a cron run; `scripts/newsroomSourcing.test.js` asserts three throws in a fixed order (:202-211 on main) on a temp root with no snapshot. Does the new pool attach change that order or throw?
4. **The cache.** `load()` now also requires `cached.kitVersion === KIT_VERSION`. Any seat whose slice is loaded by a path other than `wire().load` that would now rebuild every call, or never rebuild?
5. **Widening (2b).** Who reads `exposure.subjects` / `manifest.approvedSubjects` downstream (cron-desk-writer `renderPacketIntake`, `cron-rhea-gate.js`, the civic run, anything else) — does any of them credit, name, require coverage of, or gate on every subject, so a 1 → 30 list changes what is printed or credited without the writer choosing it? Is `quotationEligible` still true only for a usable quote?
6. **The Voices hold.** `writerSubjects: 'quoted'` rides seat → slice → W1 exposure → W3. Any Voices path (Saturday/Sunday crons, `buildVoicesSlice` exports used by other seats) where the stamp is lost and the 500+ list reaches the writer?
7. **Byte-identity.** The claim: with `work` / `kitVersion` / `writerSubjects` stripped, every slice, pool, W1 packet and the narrow W3 packet equal main's. Proof: `output/research-build/2026-12-08-p131-cut2/harness-2b/` (`harness.js`, `report.txt`). Is the harness testing what it claims?

## Format

Verdict SHIP / SHIP-WITH-FIXES / HOLD. Each finding: file:line, what breaks, a concrete input that breaks it. Mark anything you did not open at the line as unverified. No style notes.
