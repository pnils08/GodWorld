# agy brief — adversarial diff review, pipeline.131 Cut 7 (research-build, 2026-12-08)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-review-p131-cut7-diff.md`.**

Branch `p131-cut7`, worktree `/root/gw-p131-cut7`, one commit: `git -C /root/gw-p131-cut7 show 3ef1f1413`. What it claims: a woken citizen's first sentence names their workplace ("You are Belle Lopez, 52, a Home Health Aide at Oakland Hospital, living in Jack London, Oakland.") when Status is Active and EmployerBizId resolves on `output/beats/Business_Ledger.jsonl`; every other identity line byte-identical. Plan: `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` Task 7, Readers table rows `identityLine` / `buildPool`, Acceptance 6.

## Attack these

1. **Every caller.** `identityLine` reads `c.employerName`. For each caller — scripts/citizen-wake.js, scripts/citizenVoice.js (interview own-wake, door-knock), scripts/citizen-exchange.js, scripts/workerWake.js, scripts/reporterIdentity.js, scripts/canvassDoors.js (:67, :134) — does the object handed to `identityLine` carry `employerName` from the pool entry, or is it rebuilt from a field list that drops it? Name each caller: carries / drops / never calls. A caller that drops it is not a bug if it is not meant to name the workplace — say which.
2. **Status.** The check is `Status.trim().toUpperCase() === 'ACTIVE'`. Read the live ledger snapshot (`output/simulation_ledger_snapshot.jsonl`): every distinct Status value and its count. Is any working citizen on a value other than `Active` (e.g. `Hospitalized`, `Serious Condition`, blank) who still has a job and an employer? Is that a citizen who should or should not hear their workplace — report the counts, do not rule.
3. **The dump read (`loadBizNames`).** One unparseable line throws out of the loop after a partial map is built; `if (out.size) _bizNames = out` then caches the partial map for the process. Real or not? Is the dump ever written non-atomically while a wake runs (find the writer of `output/beats/Business_Ledger.jsonl` and its cron time vs the wake crons)?
4. **Names.** Any Business_Ledger `Name` that reads wrong after "a <job> at " — a person's name, a name with a trailing comma or period (the line adds a comma), a name equal to the job, "Self-Employed" / "Untracked" style placeholder rows with a BIZ id? List the BIZ ids.
5. **Retirees and leavers.** engine.369 Cut 2 (on main) moves a retiree's employer to FormerEmployerBizId. Snapshot: any row with Status Active, CareerStage or RoleType saying retired, and a resolving EmployerBizId? Any Status not Active with EmployerBizId still set (the check covers them; confirm the count).
6. **Reporters.** scripts/reporterIdentity.js uses the same line: how many MED rows change, and to what employers? Anything a Rhea / gate check in `scripts/cron-rhea-gate.js` would read as new — e.g. a reporter's sheet line now naming a rival paper?
7. **Tests.** `lib/wakePerception.test.js` +7 lines: do they fail with the change removed? The one pre-existing failure — confirm it is the same on main (`node lib/wakePerception.test.js` in both trees).

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
