# grok brief — scandal lines and their home, engine.391 (research-build, 2026-12-09)

**READ-ONLY. Do not edit, create, stage or commit any file except the one output file below. Do not run any cron, wake, clasp or sheet-writing script. Write to `docs/for-claude-review/2026-12-09-grok-e391-scandal-lines.md`.**

Plan: `docs/plans/2026-12-09-who-the-night-sees.md` §D3. The builder ruled: any citizen can draw a scandal, weighted by their dials (integrity, outabout), 2–3 a month citywide, pillars exempt. It rests only on a fact already on their record this Cycle:
- **lapse:** a graded `*-Integrity-Down-*` line, e.g. "promised to return the borrowed tool and left it in the drawer another month";
- **setback:** a `Setback` line (a ticket, a casino loss that took most of what they had) or a `Transgression-*` line (a court case opened);
- **bad press:** the paper named them in a negative light this Cycle.

A hit writes one line on the citizen's life, tagged `Scandal-Composure-Down-M` (composure −2). It also raises a newsroom lead and takes −2 fame if they have a fame row. The builder wants variety and asked whether the Event_Content_Ledger (ECL) is the right home for these lines.

## Three draft lines (one per fact)

- lapse: "found out the whole block had heard about it before they'd told anyone"
- setback: "heard their own name in a conversation at the counter and walked back out"
- bad press: "had three people bring up the Tribune piece before lunch"

## Answer these

1. **Grade each draft.** Does it read as this citizen's lived week, in the voice of the existing life lines? For tone, see `output/beats/LifeHistory_Log.jsonl` EventText and the hardcoded life-event lines in `phase05-citizens/runCareerEngine.js` (`LIFE_EVENT_PROMOTION_TEXT_`). Does it stay true when the underlying fact is small (a lapse) as well as when it is large (a court case)? Does it invent a charge, a victim, a crime, a real place or person, or a build word? Rewrite what fails.
2. **Is the ECL the right home?** Read the shared picker `eclUrnPick_` / `eclPoolLines_` (`phase05-citizens/runCivicRoleEngine.js:234-290`), which the career and wealth engines already use outside the Phase-5 generator. Note what it takes:
   - only slot-free, unconditioned lines (no `$SLOT`, no `Conditions`);
   - one urn per pool per Cycle, so there are no repeats until the pool empties;
   - hardcoded fallback lines in code when the pool is empty.

   The loader is `phase02-world-state/loadEventContentLedger.js:257-380`. Is a pool per fact kind (e.g. `scandal.lapse.down`, `scandal.setback.down`, `scandal.badpress.down`) on that picker the right shape? Or does a scandal need what the picker cannot give: a slot naming the fact, or a dial condition? Name the cost of each option.
3. **Variety.** Draft 6–8 lines per fact kind, slot-free, in the same voice, each true for anyone who has that fact. At 2–3 a month a pool of 6 will not repeat for months. Say whether that is enough.
4. **Anything in §D3 that makes a scandal read false on the page.** For example, the line lands the same Cycle as the fact line, or the newsroom lead names something the life line does not.

Each item: what you checked (file:line), your call, and why. Mark anything you did not open as unverified.
