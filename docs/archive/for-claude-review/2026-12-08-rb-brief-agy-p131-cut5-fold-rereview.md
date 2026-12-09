# agy brief — re-review of the fold, pipeline.131 Cut 5 (research-build, 2026-12-08)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-rereview-p131-cut5-fold.md`.** The one re-review; what is left after it goes to the builder.

Your review `output/antigravity/2026-12-08-review-p131-cut5-diff.md` (HOLD) was folded in `ea14d55c3` on branch `p131-cut5` (worktree `/root/gw-p131-cut5`). `git -C /root/gw-p131-cut5 diff 0bafd638b..ea14d55c3 -- scripts/` is the fold. Harness: `output/research-build/2026-12-08-p131-cut5/harness-fold/` (`h5.js`, `report.txt`).

## Check

1. F1–F8 each closed at the line? Re-run your F1 and F2 breaking inputs against the worktree (Voices pick / fallback / worker answer; POP-01260, POP-00024, the CareerState rows) and report the counts.
2. The fold moved Lives' `BOOKKEEPING` into the kit (`buildLivesSlice.js` now reads `K.BOOKKEEPING`). Anything in Lives that behaves differently?
3. F5 deletes `work` / `week` from `exposure.subjects` in V2 `buildWritePacket` after the manifest is built. Any reader of `exposure.subjects.work` / `.week` after that point (the writer, `renderPacketIntake`, Rhea, `appendWorkerQuotes`, the civic run)?
4. The `writerSubjects: 'quoted'` stamp now rides the W3 packet (`exposure.writerSubjects`). Anything that validates the exposure shape and would refuse an extra key?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
