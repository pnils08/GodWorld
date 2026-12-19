# agy brief — engine.413 Leg 3 Part A: age steps inside the teen band (diff review, built code)

From engine-sheet, 2026-12-18. Adversarial review of the BUILT code: `git show 6589b10a3` (3 paths). Plan: `docs/plans/2026-12-17-events-fit-the-life.md` §"Leg 3" Part A. **Read-only: no code edits, no commits, no sheet writes, no commands that change anything. Your only write is your output file.** Do not widen scope to Part B (teen civic), Part C (college) or other legs.

What it does: the teen pool (13–17) was one band. Six teen lines now open at an age of their own, by BirthYear — "learned to drive in the empty lot…" 15; "drove alone for the first time…", "started the college list…", "stayed up past everyone talking about what comes after this" 16; "got the acceptance email…", "sat for the senior portrait…" 17. The builder ruled the map line by line; the words are unchanged. Behind World_Config `youthTextureOnlyOn` (already 1 on live from C121), read at both callers. Evidence it was needed: live C119–C120, "drove alone for the first time" on a 14-year-old (vet C, S1-P8-TEEN).

## Files
`phase05-citizens/runYouthEngine.js` — `YOUTH_LINE_MIN_AGE`, `youthPoolFor_`, `youthTypeForAge_`, `pickYouthEvent_` (fifth argument), the texture pass and `generateYouthEventForCitizen_` callers (`qolContext.ageSteps`). Tests `scripts/engine413Leg3.test.js` (new), `scripts/workLines.test.js` (one source-shape regex widened).

## Look for
1. **Switch absent / 0 = today, byte for byte** — pool contents, the one `rng()` call per pick, the type label, the event object (`event.qolContext` now carries `ageSteps` — does any reader serialize or compare it?).
2. **Switch 1:** the same number of `ctx.rng` draws per youth as today in every path (type roll, QoL roll, pick, program roll)? A pool that empties (jobless 13–15 `coming_of_age`) is relabelled `academic` — does the relabel reach every place the type is used (the tag kind, `YOUTH_BARE_KINDS`, the sign table lookup by text, `S.youthEvents` counts, calendar weights)?
3. **`workLinePool_` hands back the whole pool when its filter empties it** — the new code strips first-job lines again for a jobless youth only when the age steps are on. Any case where a jobless teen now draws a first-job line, or a working teen loses one, that today's code does not?
4. **Other writers of these six strings** — any other file or Event_Content_Ledger row that can put one of them on a row under its age.
5. **The program-line override** (texture pass, `tTemplates`) replaces `tType` / `tText` after the pick — any age problem there this diff should have caught.
6. **The proof:** bench kit `output/engine-sheet/2026-12-18-e413-leg3-bench/` (`read.js`, `RESULTS-read.txt` when present). 17 tracked teens: what could pass the read while the code is wrong?

## Output
`output/antigravity/2026-12-18-review-e413-leg3a-diff.md` — verdict SHIP / SHIP-WITH-FIXES / HOLD, findings numbered, each with file:line and the concrete input → wrong output. Facts and risks only; no rewording of lines, no removal proposals.
