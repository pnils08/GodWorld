---
title: Brief — agy adversarial review of the engine.377 engine change (retirement sets Status; faith titles)
created: 2026-12-07
type: brief
tags: [engine, review, active]
pointers:
  - "[[../engine/ROLLOUT_PLAN]] — row engine.377"
---

# Brief for agy-rb: engine.377 engine diff (read-only)

The diff is `output/research-build/2026-12-07-e377-review/e377.patch` (91 lines, four engine files + one doc line; `git apply --check` is clean on main). Original commit d1d571925 on branch worktree-agent-a1759121e9085d1b0. Proof the author ran: `harness.js` / `harness.out.txt` (84 pass), `rxSweep.js`, `titles.js` in the same folder. Read the diff, then read every changed function in the live tree and every caller/reader the diff touches. Do not trust the commit message.

Do not edit code. Write findings to `output/antigravity/2026-12-07-review-e377-engine-diff.md`, each with file:line evidence, severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK. Check every number yourself.

What it does (builder rulings 2026-12-05/06):
1. `phase04-events/generationalEventsEngine.js` retirement branch: a [Retirement] event now sets Simulation_Ledger Status to "Retired" (only from blank/Active; RoleType, employer, CareerStage kept). Today it writes the line only, so the citizen stays Active.
2. Faith leaders' RoleTypes become "<Title>, <house>" (Reverend / Bishop / Father / Rabbi / Imam / Pandit / Bhai). Three role-matching rules must keep matching them: `CIVIC_ROLE_RE_` (updateCivicApprovalRatings.js), the faith/sector hints in generationalWealthEngine.js, and the retail job family in bondEngine.js (Bishop must not read as a shop).

Attack:
(a) Status writers and readers: every place that reads Ledger Status — does any reader treat "Retired" in a way the diff did not consider (clock mode, civic seat exit, hospital/detained restore via PriorStatus, intake door, wake/card, dashboards, schemas)? Does a retirement then death or hospital stay in the same Cycle land right?
(b) Money: generationalWealthEngine D5 zeroes a Retired Tier 3–4 citizen's Income at the fire; no pension exists (engine.369 rulings are not built). List every consequence of a newly Retired Tier 3–4 row the same Cycle (income, household income, rent stress, bond index, money loop, owner draw). Report what a real affected row looks like on the live snapshot, not the harness.
(c) The three regexes: can any word in the new titles still miss a rule, or newly match a rule it should not (Bishop, Father, Reverend, Imam ... Center against the sports rule)? Sweep the live RoleType / SkillTags values for collateral matches, not just the 15 leaders.
(d) Other writers of Status (`SIMULATION_LEDGER` doc line): did the diff leave any writer or comment contradicting the new rule?
(e) Anything in the stage 102 files (roleTagFor_, settlement reading the row's title) that the new titles break.
