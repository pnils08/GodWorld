# agy brief — attack the diff: engine.380 Task 3 (a)(b), employer class + $EMPLOYER slot (engine-sheet, 2026-12-09)

**Read-only. Write only `output/antigravity/2026-12-09-review-e380-task3-diff.md`.** No scripts, no sheet reads, no tests, no network.

Diff: `git diff main...e380` (branch head 7165c1e6f; worktree /root/GodWorld-e380). Plan: `docs/plans/2026-12-09-work-lines-know-the-job.md` Task 3. Findings it rests on: `output/engine-sheet/2026-12-09-e380/findings.md`.

What it does: `phase02-world-state/loadEventContentLedger.js` — a new enum condition field `employerclass` (biz / self / untracked / none). `phase05-citizens/generateCitizensEvents.js` — `employerClassOf_` (top level) feeds the scope; `$EMPLOYER` joins `CONTENT_ENTITY_SLOTS`; `employerNameOf_` inverts `S.bizIdByName` once per run; `contentSlotsFillable_` refuses a row with `$EMPLOYER` for a citizen with no named employer; the composer gets `EMPLOYER`. Claim: no live row uses either, so nothing draws differently.

Attack:
1. The claim "nothing draws differently": any path where adding a scope key, a slot name or the fillable check changes which rows are offered or composed today (e.g. a row whose text already contains `$EMPLOYER`, slot-token parsing of `$EMPLOYER…` neighbors, telemetry counts).
2. `S.bizIdByName`: when is it written relative to `generateCitizensEvents_` in the phase order (both entry points, a checkpoint resume, the dry-run / replay path)? Is it all businesses or only open ones; same-name businesses; a name with trailing spaces. What does a citizen at a closed business get?
3. The cache `bizNameById_` lives inside `generateCitizensEvents_`: any second call in one run that would see a stale map?
4. The enum: does the loader's enum check (case, unknown value) behave for `employerclass=BIZ` vs `biz`; does `!=` with a blank scope still fail as documented (the scope is never blank here — is that a change in meaning for `!=`)?
5. Tests in `scripts/employerCondition.test.js` (the engine.380 block): anything that passes without the change, or asserts too little.

Each finding: file:line, input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD. Short.
