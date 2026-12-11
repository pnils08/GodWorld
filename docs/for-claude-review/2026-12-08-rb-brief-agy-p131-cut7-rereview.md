# agy brief — re-review, pipeline.131 Cut 7 fold + builder rulings (research-build, 2026-12-08 night)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-rereview-p131-cut7.md`.**

Worktree `/root/gw-p131-cut7`, two commits after your review: `b6f5db428` (your F1 / doubled employer / F3 folded) and `d2a237dc9` (the builder's 12-08 rulings: a club title is never followed by the franchise employer; every owner's wake says what they own). `git -C /root/gw-p131-cut7 show <sha> -- lib/`. Your first review: `output/antigravity/2026-12-08-review-p131-cut7-diff.md`.

Context: tonight the live ledger also changed on the builder's word — 62 stale "retired" stamps settled (`output/research-build/2026-12-08-stale-retired/plan.json`), Winston Clarke's title, and 19 player cells (`output/research-build/2026-12-08-player-titles/plan.json`: one title shape "Position, Team", "Legend" kept, Aitken and Conrad employer UNTRACKED).

## Attack these

1. Did the fold close F1, the doubled employer and F3 without a regression? Any non-owner, non-employer line no longer byte-identical to main's `identityLine`?
2. Club rule (`clubTitle`): `CLUBS` from lib/nextChapter.js + a comma in the title. Who on the live ledger is on a franchise employer with a comma title that is NOT a club role (e.g. a front-office or venue job that should still say "at Oakland Athletics")? Who is on a franchise with no comma (still gets "at Oakland Athletics")? List both.
3. Owners: `loadBizOwners` loads `parseKeyPersonnelOwners_` from phase05-citizens/generationalWealthEngine.js in a vm. Is `ownedBy` faithful to the engine's `resolveOwnerRow_` (id + name must agree; name-only by exact name)? Any Business_Ledger row where the wake now tells the wrong citizen they own it, or misses an owner the engine pays? Compare against the engine's own owner list if you can derive it.
4. Cost / failure: the vm load runs once per process per wake; any top-level code in generationalWealthEngine.js that throws or is slow in node (timeout 2000 ms)? What happens to the wake when it does?
5. The two dry wakes on this code: `/tmp/claude-0/-root-GodWorld/75f3c2a8-5930-43a2-9b51-7d7513303ac2/scratchpad/wake7/vinnie.log`, `stanley.log` — the identity line and whether the voiced page invents anything about the businesses that the record does not hold.

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
