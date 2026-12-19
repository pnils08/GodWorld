# engine.413 Leg 3 Part A bench — age steps inside the teen band (2026-12-18, engine-sheet)

SANDBOX 1004, one arm, two rounds. Base PROD stage 172; candidate + `phase05-citizens/runYouthEngine.js`
(round 1 `6589b10a3`, arm e; round 2 the agy fold `2bc98e8f9`, arm f). youthTextureOnlyOn = 1 came with the live sync.

- Fires: C121 + C122 each round, all PASS, 0 new Engine_Errors.
- Read (`read.js`, `RESULTS-read-round1.txt`, `RESULTS-read.txt`): READ PASS both rounds, equal line for line.
  17 teens (2×13, 7×14, 1×15, 2×16, 5×17). 0 stepped lines below their age, log and cell. Stepped lines landed:
  C121 acceptance email 17y ×2, college list 16y; C122 college list 16y + 17y, senior portrait 17y.
  20 teen youth lines each week; every pool line tagged with its own pool type; children 5–12: 16 / 27 lines.
- Baseline: the same read on the Leg 2 round-2 snapshots (stage 172, same weeks, arm d) FAILS — C121 a 14-year-old
  "stayed up past everyone talking about what comes after this", C122 a 13-year-old "started the college list…".
  Youth lines, stage 172 vs candidate, same weeks (37 / 37 and 50 / 50 lines): five lines differ, all on teens
  under a step in that pool. Two are the under-age lines themselves (POP-00982 14y coming_of_age -> the academic
  "stayed after class…", tagged Education; POP-00975 13y "college list" -> "crammed for finals…"). Three are the
  same roll over the shorter pool (clubs without the driving lesson: POP-00982, POP-01013 "ran the robotics
  meeting" -> "stayed out until the exact minute of curfew"; academic without the college list: POP-01132 "the
  honors section" -> "studied for the chemistry test"). Every other youth line is identical.
- Attempt 1 (`logs/round1/run-attempt1.log`) stopped before any fire: plantSwitch refused, the switch was already 1.
- Restore: bench = stage 172 (pull-back identical), final live sync verified, C121–C124 cleared.
- PROD: stage 173 @308, pull-back identical to `stage173.sha256` (= round 2's `bench-pushed-cand.sha256`).
