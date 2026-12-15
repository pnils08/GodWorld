# agy brief — diff review: D5 steer in the seat wake (engine-sheet, 2026-12-14, pipeline.110)

**Read-only on code. Write ONE file only: `output/antigravity/2026-12-14-review-p110-d5-steer.md`, committed alone. No sheet read or write, no cron, no paid call.** Advice, not a gate (live on commit for her Tue 05:45 wake).

## The diff
`git -C /root/GodWorld show 92494f8cd -- scripts/seatWake.js scripts/seatWake.test.js`. The words in `jobSentence` were approved word for word by the builder — attack the code, not the wording.

## What to attack — each finding with file:line and the input that breaks it
1. Block 5b 'Your initiatives' (`seatWake.js`, the `add('Your initiatives'` block): which rows count as hers — ProposingOffice = her officeId, her `work` moves by POPID, LastWorkSeat naming her agentDir. A row missed or wrongly included; LastWorkSeat spacing / casing.
2. The World_Config read: the first two keys of each row object as key / value — does `getSheetAsObjects('World_Config')` give that shape; a header change; a dial blank or 0.
3. The stall clock call: `lib/initiativePhaseContract.js` stallClock inputs vs the engine's `civicStallClock_` (`phase05-citizens/civicInitiativeEngine.js` ~4359): same cycle, same fields; `k.limit - k.elapsed` at the edge; a Proposed row; a row with Stage but a down ImplementationPhase.
4. Unreadable handling: a tracker read fault, a moves-folder fault — said in the block and in `unreadable`, never silent.
5. Tests: does each new assertion fail when its piece is removed.

## Form
A table: # · severity (HOLD / FIX / NOTE) · file:line · the input · what happens · the smallest fix. Then clean checks. Then one line: HOLD or PASS.
