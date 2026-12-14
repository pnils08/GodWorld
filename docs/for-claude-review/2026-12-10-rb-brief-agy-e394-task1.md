# agy brief — plan + diff review, engine.394 Task 1: question rows off the night (research-build, 2026-12-10)

**Read-only. Do not edit any file. Do not run any cron, wake or sandbox script. Write to `output/antigravity/2026-12-10-review-e394-task1.md`.**

Plan: `/root/GodWorld/docs/plans/2026-12-10-the-sports-week-reads-true.md` (Task 1, §Ground truth G1–G8). Research behind it: `/root/GodWorld/docs/research/2026-12-09-grok-sports-system.md`. Diff: worktree `/root/GodWorld-e394`, branch `e394`, one commit `14d84c829` (`git -C /root/GodWorld-e394 show 14d84c829`). Bound ruling: engine.338 — an Oakland_Sports_Feed row with EventTrigger `question` is the builder's private word to the citizen(s) in NamesUsed; the newsroom and city hear nothing until they answer. Live fact: all 8 live question rows (C116–C119) carry a filled StoryAngle, and C118's is in that week's Riley_Digest Sports cell.

## Attack these

1. **Every reader of `S.sportsFeedEntries` and of `S.eveningSports` / `S.eveningSportsDetails` / the carry-forward `eveningSports` across `phase*`, `utilities`, `lib`, `scripts`.** Is there a path left where a question row's StoryAngle, Notes, NamesUsed, Streak or PlayerMood reaches a city record, a hook, a citizen line other than the asked citizen's own `[Question]` line, the TV / movie slate, the media packet, or the newsroom? The plan calls casino, transit and the phase / lens reads non-leaks (G8) — check that.
2. **Does the filter remove anything it must not?** `applyGameNightMoments_` must still write the question line; `feedMoments_` unchanged; the week fold, phase and casino unchanged. A row whose trigger is a public word must never be dropped. The trigger is canonicalised in `readOaklandFeedEntries_` (applySportsSeason.js ~:266-271) — is `isCitizenOnlyFeedEntry_` reading the same value every caller sees (aliases, case, a non-club team)?
3. **Game night:** both pickers now skip a question row typed `game-result`. Any reader that indexes the list by position or compares its length to another list that still includes question rows?
4. **Global scope:** `isCitizenOnlyFeedEntry_` / `publicSportsFeedEntries_` live in `utilities/setupSportsFeedValidation.js`; callers use a `typeof` guard. Any Apps Script name collision, load-order problem, or a caller that runs where that file is absent (a Node script that loads these phase files)? Is the fallback (list unchanged) a silent fail-open anywhere that matters?
5. **Name split** (`buildEveningMedia.js` regex `/[,;](?![^(]*\))/`): any live NamesUsed shape that now splits worse (unbalanced bracket, nested, a semicolon list)? Compare `lib/wakePerception.js:193`.
6. **Tests:** run `node scripts/engine394QuestionOffTheNight.test.js` in the worktree (node_modules is linked). Does it fail on main's code for the right reason? What would a wrong build still pass? The pickers have no suite — the bench fire is their proof; name what that bench must plant and read.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
