# agy brief — adversarial diff review, pipeline.131 Cut 6 second batch (research-build, 2026-12-08)

**Read-only. Do not edit any file. Write to `output/antigravity/2026-12-08-review-p131-cut6b-diff.md`.** Your first Cut 6 review was folded in `dd89a29d9`.

Branch `p131-cut6`, worktree `/root/gw-p131-cut6`. Review three desk commits: `27beca4c0` (lifestyle: every evening kind ranked, a named room first), `d60013a0d` (liaison data: Neighborhood_Map row per hood, planning-to-leave residents by name, unemployed / sick on the population line, a hood whose only move is unemployed / sick no longer skipped; the map read fail-soft), `0b1673df0` (trends: who watched which show the night before, seniors in movement, last-cycle-only baseline). Each message states what changed at C119 vs Cut 5.

## Attack these

1. Rebuild each seat at C119 against `/root/gw-p131-cut5` and check every claim in the messages.
2. Liaison: naming the residents the ledger marks "planning-to-leave" (MigrationIntent) on Maria's morning — any row whose Name is a placeholder, a minor, a deceased citizen, or Tribune staff (MED)? Any hood mismatch between the snapshot and Neighborhood_Map?
3. Liaison: Neighborhood_Map is read fail-soft by file. Could it be a different Cycle's file (no meta check)? The filter keeps `Cycle === cycle` — any hood missing at C119?
4. Trends: the watched-title parse (`watched (.+?) last night|had (.+?) on last night`) — any line it mis-reads, or a show name that is a citizen's or business's name?
5. Lifestyle: is the new ranking anywhere else read (another builder or test that uses EVENING_RANK)?
6. Anything any of the three put into a FACT that the Rhea gate would read as a count off from canon (`cron-rhea-gate.js` class 2)?

Verdict SHIP / SHIP-WITH-FIXES / HOLD; file:line + a breaking input per finding; mark anything unverified.
