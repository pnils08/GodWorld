# D5 trial 2 + door-knock trial — read (pipeline.110 Task 11; engine-sheet, S834, 2026-12-10)

Builder's go 2026-12-10 ("Run both now") + spend unlock. C119 state, deepseek-v4.1-flash, `--no-write`.
- Trial 2: `node scripts/cron-civic-run.js --stage=datawake --office=COUNCIL-D5 --no-write --seat-template` → `d5-trial-2.out`
- Door-knock: same + `--canvass` → `d5-trial-canvass.out`
- Nothing written: `git status --short` before/after identical (`status-before.txt`, `status-after.txt`); `find output docs archive lib scripts -newer .marker` = 0 files outside this folder.
- Old-path wake beside them: `output/cron-civic/datawake/civic-office-council-d5_2026-12-02.json` (0 tools).

| | Old path, Wed 12-02 | Trial 2 (seat template) | Door-knock trial |
|---|---|---|---|
| Tools | 0 | 11 offered; memory_recall, record_read ×2, sheet_read ×2, ask_worker ×2 (Clerk, OARI) | 12 offered (canvass among them); record_read, memory_recall, ask_worker ×2 (OARI, Clerk), answer |
| Moves | answer + work INIT-007 | answer + work INIT-007 | answer + work INIT-007 |
| Doors knocked | — | — | **0** (`grep -c canvass` on the output = 0) |
| Figures not handed or read | — | none | none |
| What she told Mara (CONF-118 / -119) | "the contribution **is filed** with its submission record attached" — no such filing on any record | cannot produce the receipt; her own record holds four Cycles describing a filing and no document; withdraws the C118 claim | Clerk says no filing from her office; C118 "filed" described a packet on her desk; corrects it, commits to file with the Clerk this Cycle |

## What held
1. **Trial 1's answer fault is gone:** both trials file her reply through `answer` (Mara's record gets it), where trial 1 put it in her statement.
2. **She checks before she claims:** the old path asserted a filing that exists nowhere; both trials read her own record, ask the Clerk, and correct the claim on the record. Engine output stands (the old wake's claim is history; she owns it in-world).
3. Every figure handed or read.

## Misaligned
1. **Still all paperwork.** Mara's C119 question to D5 is again the receipt (trial 1's finding: the job comes from the directive, not the seat). Her district's life — storefronts, neighbors, the apprentices — appears only as a closing line.
2. **The door-knock was offered and not used.** 0 doors; acceptance for cut 2 unproven. With the week's question a paperwork question, nothing in her pack pulls her to the street.
3. **Speech, not gated (known, recorded 12-01):** "the D5 contribution goes to the City Clerk this cycle" — a promise no move files.
4. Trial 2's OARI ask has no log line — **settled (es, at the line):** it was her 7th read; `seatWake.js:42` READS_PER_WAKE = 6 (memory_recall, record_read ×2, sheet_read ×2, ask_worker CLERK = 6), so the seat executor refused it before `workerAsk.askExecutor` (`workerAsk.js:96-104`, which logs every ask it runs). Her "I didn't get a clean answer back" is true. Budget working, no fault.
