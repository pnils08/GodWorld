# agy brief — diff review, engine.398 crime has victims (research-build, 2026-12-13)

**Read-only. Do not edit any file. Do not run any cron, wake, sandbox or sheet script (node test files under scripts/ that the spend guard allows are fine). Write to `output/antigravity/2026-12-13-review-e398-diff.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-13-crime-has-victims.md` (Design 1–8 as folded after your plan review, the approved lines). Code: worktree `/root/GodWorld-e398`, branch e398; the diff is `git -C /root/GodWorld-e398 diff main...e398`. Rulings and the 24 lines are settled.

## Attack only these

1. **`phase05-citizens/crimeVictimEngine.js`** — the draw on its own stream (does anything on the path touch `ctx.rng` or `Math.random`?), eligibility (each exclusion against the code), the per-Cycle urn over conditioned rows (`crimeVictimLine_` — can it loop, starve, or pick a row the citizen does not fit?), the scopes it builds versus the generator's own (`generateCitizensEvents.js` condScopes) — a term a victim row could carry that this pass builds differently.
2. **The lift of `evalContentConditions_` / `contentDialTermShare_` / `CONTENT_DIAL_RAMP` to top level in `generateCitizensEvents.js`** — byte-for-byte the same behaviour? Any closure variable the nested version used that the top-level one no longer sees? Any name collision in the Apps Script global scope (grep all phase*/utilities for the same names)?
3. **Writes** — property money (guards: 0, GAME clock, null NetWorth, missing fine keys), the money line wording against the plan, violent: the hook shape against `storyHook.js` carried hooks, `S.careVisitSources` and `careVisitEngine.js`'s source handling (does `ambulance` still mean what every reader expects?), LifeHistory_Log row shape (7 columns as the other writers).
4. **The generator skip and the source whitelist** — can any `crime.victim.*` row still reach Phase5-CitizenEvents or another ECL reader (grep every `S.contentLedger.lines` reader)?
5. **Readers added** — the Lives slice's LIFE_TAGS (scripts/buildLivesSlice.js), the citizen wake's SALIENT_TAG (lib, wakePerception), world-view/build.js kindOf: right, and anything that lists tags still missing `Crime-Hurt` (TAG_REGISTRY, citizenDialMap consumers, deadBranchScan)?
6. **Phase wiring** in both entry points of `phase01-config/godWorldEngine2.js`.
7. Anything else wrong at the line: trick code, weakened asserts, silent fallbacks.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
