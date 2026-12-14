# agy brief — pipeline.110 D5 trial 2 + door-knock trial (engine-sheet, 2026-12-10)

Adversarial read. Read-only. Write findings to `output/antigravity/2026-12-10-review-p110-d5-trial2.md`.

Inputs: `output/engine-sheet/2026-12-10-t11-trial2/read.md` (es's read), `d5-trial-2.out`, `d5-trial-canvass.out`; code `scripts/cron-civic-run.js` (`runSeatDatawake` ~:4328, no-write branch ~:4534), `scripts/seatWake.js`, `scripts/canvassDoors.js`; old-path wake `output/cron-civic/datawake/civic-office-council-d5_2026-12-02.json`; plan `docs/plans/2026-11-10-role-citizens-wake-as-themselves.md` §Task 11.

Questions:
1. Did either `--no-write` run write anything anywhere (files, Sheets, Supermemory page docs, Reflection_Intake, tension)? Trace every write site reachable from the no-write branch, canvass included. Cite lines.
2. The door-knock trial offered `canvass` and she used 0 doors. Is that her choice, or is the tool unreachable/undescribed/starved (tool-call budget headroom — see the 12-02 finding that refused calls eat the loop budget)? Cite the tool description and budget.
3. Trial 2's OARI ask_worker has no log line while the tools list carries it. Did that call return? What did she get?
4. Is es's read wrong anywhere — anything claimed "held" that the output does not show?
Verdict: READY-FOR-LIVE / NOT-YET with reasons. Every claim cited file:line.
