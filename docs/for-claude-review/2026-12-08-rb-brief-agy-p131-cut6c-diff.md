# agy brief — adversarial diff review, pipeline.131 Cut 6 last desks (research-build, 2026-12-08)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-review-p131-cut6c-diff.md`.**

Branch `p131-cut6`, worktree `/root/gw-p131-cut6`. Review four commits (`git -C /root/gw-p131-cut6 show <sha> -- scripts/`): `067150634` (lives N8: a new household's rent and income), `b3f74822a` (opinion N9: the mayor's opening agenda vs gavel; an office holder's decisions on their line), `97a6dd2b2` (lifestyle N3: the engine's evening snapshot — crowds, safety / traffic, where the famous were seen), `140e92d5e` (refactor: `K.personAdder` replaces three copied closures, claimed byte-identical). Each message states what changed at C119. Plan: `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md` Task 6, rows N3 / N8 / N9.

## Attack these

1. Rebuild each seat at C119 (`require('<worktree>/scripts/beatSliceKit').wire(require('<worktree>/scripts/<builder>').SEAT).build(119, { root: '/root/GodWorld' })`) against the parent commit and check every claim. Lives needs a temp root with an empty `output/cron-compare/lives_covered.json` — every C119 event is already covered on the live file, and `buildLivesSlice` writes that file (never point it at the live root's cron-compare).
2. Lives: an owned home prints no rent (its `MonthlyRent` is not what the owner pays) — is that right? Find the engine writer of `MonthlyRent` on an owned row. Is `HouseholdIncome` ever stale for a row formed this Cycle?
3. Opinion: `mayor_open` = the opening agenda before the hearings, `mayor_gavel` = the gavel after (scripts/assembleDecisions.js). Confirm the order from the civic run code. Officials join speaker → `Civic_Office_Ledger.Holder` → `PopId` by lowercase name — any holder whose name differs between the civic-voice file and the ledger?
4. Lifestyle: `carry_forward_c<N>.json` `PREV_EVENING_JSON` — is the snapshot in `carry_forward_c119.json` the C119 evening (the same evening as `world_summary_c119.md` ## Evening Texture), or the evening before? Who writes the file and when relative to the weekday crons? `eveningTraffic` "gridlock" beside the summary's "movement restricted" — two readings of one thing, or two things?
5. Refactor: any input on which `personAdder` behaves differently from the closure it replaced (arts / lifestyle compared POPIDs case-sensitively and did not check the POP- shape)?
6. Anything any of the four puts into a FACT that `cron-rhea-gate.js` class 2 would read as a count off from canon.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
