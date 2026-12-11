# Brief to agy — engine.394 Task 3 diff (adversarial, read-only)

**Diff:** `git -C /root/GodWorld-e394t3 show d51f9b194` (branch `e394-task3`, two files: scripts/sportsRecord.js, scripts/buildAnthonyRecord.js).
**Plan:** docs/plans/2026-12-10-the-sports-week-reads-true.md, Task 3.
**Proof on file:** output/research-build/2026-12-10-e394-task3/proof.js + proof.log (four records rebuilt main vs branch on output/sports/feed_live.json, C119 and C120).

## Claim

Each Oakland_Sports_Feed row on the four live sports seats' records (Anthony Raines, Hal Richmond, P Slayer, Talia Finch) now ends with `| Moment: <EventTrigger>` and `| Mood: <PlayerMood>` when the cell is non-blank; nothing else in any record changes. Question rows never reach these records (scripts/sportsFeedLive.js drops them via lib/feedPrivacy.js before the copy is written).

## Attack these

1. Is there a sports seat or record builder that reads feed rows and was missed (Selena Grant, Simon Leary, Tanya Cruz, Elliot Marbury, anything else calling `rowText` or building its own row line)? The plan records Selena's clock only, not a change.
2. Can a private question row reach any of the four records by any path (the copy, `filedThisCycle`, people lists)?
3. Does adding the fields break any downstream reader of these records: fact char caps (`factChars: 6000`), the audit's NEW_NUMBER / sourcing checks, the fan-out's ref de-dup, the gate? Name file:line.
4. Engine.331 re-fires the last EventTrigger/PlayerMood for a blank cell inside the engine. The record prints the sheet cell as typed (blank → nothing). Is that a mismatch a reporter would be misled by?
5. Anything in the proof that does not prove what it says.

Write your review to `output/antigravity/2026-12-10-review-e394-task3.md`: verdict SHIP / SHIP-WITH-FIXES / HOLD, each finding with file:line. Read-only on code.
