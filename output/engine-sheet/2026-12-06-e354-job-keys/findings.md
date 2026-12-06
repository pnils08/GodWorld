# engine.354 — what the job tag (EconomicProfileKey, column AR) is, and what the 331 measure

2026-12-06, engine-sheet S815, read-only (no sheet write, no test, no model call). Measured by an Opus agent on the builder's word to close open work; its two load-bearing claims re-read at the line by the session (`educationCareerEngine.js:1179` settlement skips a tagged row; `generationalWealthEngine.js:1031` reads the tag's words only when RoleType is blank).

**Sources.** Live reads 2026-12-06: Simulation_Ledger (1,084 rows), Economic_Parameters (315), LifeHistory_Log (29,832). The 32 committed copies of `output/simulation_ledger_snapshot.jsonl` (2026-08-12 → 11-26). The 11-20 before-copies (`2912d6ae4:output/engine-sheet/2026-11-20-e354/keys-before.json`, `7cf5f1494:.../civic-keylist-before.json`). The C75 ledger export (2026-01-19). The March map and catalog (`b4a8b9c6b:data/role_mapping.json`, `:data/economic_parameters.json`).

## 1. What the tag is

**Key space.** Economic_Parameters: 315 job rows, the engine's only catalog (`utilities/citizenDerivation.js:30-71`). `data/role_mapping.json`: 297 entries mapping a job to its nearest catalog row or `SPORTS_OVERRIDE` (Node scripts only). `catalogRoleKey_` (`phase05-citizens/educationCareerEngine.js:928-939`): a trainee title gives its profile (:761, :909); else a job that is exactly a tab row gives that row; else `''`.

**Writers — the rules disagree.**

| Writer | What it writes | Where |
|---|---|---|
| March seeder (hand-run) | the map's entry for the job; an unmapped job skipped | `scripts/applyEconomicProfiles.js:177` |
| Adulthood settlement | `catalogRoleKey_(job) \|\| job` | `educationCareerEngine.js:1267` |
| Field-change hire (stage 62) | keyed row: `catalogRoleKey_(new) \|\| new`; unkeyed stays blank | `runCareerEngine.js:1984`, `:2052` |
| Intake existing-row door | `catalogRoleKey_(new)` or blank | `processAdvancementIntake.js:1026-1037` |
| Sports retirement | clears `SPORTS_OVERRIDE` | `applyGameNightMoments.js:335` |
| One-off hand scripts | civic tags; athlete blanks and re-keys | `applyCitizenBios.js:92-99`, `prepAthleteIntegration.js`, `integrateAthletes.js:281` |

RoleType changes that leave the tag: named-citizen intake edit (`godWorldEngine2.js:1738-1759`), civic seat turnover (`updateCivicApprovalRatings.js:1531-1548`), sports retirement "Former <role>" (`applyGameNightMoments.js:337`).

**Readers.**
- Tag present or blank (three gates): money-loop fill — an untagged adult with Income 0 gets a job price, a tagged one is skipped (`generationalWealthEngine.js:653`); settlement — a tagged 18-year-old is skipped (`educationCareerEngine.js:1179`); hospital pay cut — tagged rows only (`runCareerEngine.js:1488-1490`).
- `SPORTS_OVERRIDE` sentinel: `isSportsLayerRow_`, `runCareerEngine.js:348/446/1808/1841`, and nine Node readers.
- The tag's words: only `generationalWealthEngine.js:1031`, only when RoleType is blank — 0 living rows. Pay is computed from RoleType (`jobReferencePay_`).
- Stale doc: `docs/SIMULATION_LEDGER.md:277` points at lines that no longer read the tag.

## 2. Live counts (living 1,084: Active 1,044, Retired 40)

| Class | Count | By clock |
|---|---|---|
| (a) blank | 292 | ENGINE 275, CIVIC 9, MEDIA 3, GAME 5 |
| `SPORTS_OVERRIDE` (guardrail) | 57 | GAME 57 |
| (b) not a tab row | 56 | CIVIC 43, ENGINE 13 |
| (c) job has its own catalog key; the tag is a different one | 100 | ENGINE 98, MEDIA 2 |
| (c′) a tab row no rule gives this job | 60 | ENGINE 26, MEDIA 34 |
| (d) matches the map entry or the catalog key | 520 | — |

(b): 41 hold the job's own text (settlement/hire fallback + the 38 civic cells of 11-20); 15 are off-list words (Casino ×3, Model, Mayor, Deputy Mayor, City Council President, Manager, Retired ×4, Community_Programs, Software / Data Analyst, student).

**The 11-21 "331" re-run today = 331 (ENGINE 283, MEDIA 44, CIVIC 4).** It compares tag text to job title: 256 hold exactly what their writer (the March map) set; 60 are (c′); 15 are off-list words.

Examples of (c) — job / tag now (band) / engine rule's tag (band) / Income: POP-00315 Hair Stylist / Barbershop Owner (52–120k) / Hair Stylist (42–80k) / 82,875 · POP-00543 IT Support Specialist / Software Engineer (General) (155–285k) / IT Support Specialist (65–100k) / 199,525 · POP-00556 Pharmacist / Pharmacy Technician (55–82k) / Pharmacist (135–185k) / 98,000 · POP-00630 Bookkeeper / Accountant / CPA / Bookkeeper / 164,634 · POP-00753 Senior Pastor / Faith Leader / Nonprofit Executive Director / itself / 132,824 · POP-00174, -00181, -00633, -00015, -00490 likewise.

Examples of (c′): POP-00002 Pianist, Philanthropist → Veterinarian · POP-00364 Retired → Corner Store / Bodega Owner · POP-00520 Grocery Store Owner → Electrician · POP-00538 Athlete → Graphic Designer (Freelance) · POP-00554 Deputy Health Officer → Municipal Court Clerk · POP-00589 Writer → Sports Analytics Engineer (Gridiron) · POP-00634 Artist/Muralist → Freight Broker · POP-00748 Software engineer → Parks & Recreation Director · POP-00316 Grade Schooler (born 2037) → Ceramicist / Studio Artist · POP-00008 → Journalist / Reporter (33 of 34 MEDIA rows).

## 3. Does a mismatch change a life?

- Engine-computed pay: identical under the current tag and the rule's tag for all 160 rows in (c) and (c′).
- Current Income of 93 Active paid (c) rows: 20 inside the tag's band but outside the job's; 55 inside both; 16 above the job's band (mostly a tracked employer's floor). No March Income copy exists to show whether the seeding priced them from the map profile.
- Tag present vs blank: 3 tagged minors will be skipped at the 18th-birthday settlement — POP-00316 (born 2037), POP-00743 (born 2030, tag `student`), POP-00744 (born 2026). One tagged Active adult at Income 0 (POP-00239) is the owner's draw, which runs after the fill — the tag does not decide it. Hospital cut: 0 of the 160 hospitalized; the 292 untagged can never take it.

## 4. Cause

Shown: (c) 100 rows are two code rules disagreeing, no event — 99 hold the March map's entry; 85 of those jobs joined the catalog 09-07 (`27f9c6626`, engine.168); the 15 pastors' map choice (`8290bfe94`); job and tag unchanged on every snapshot since 08-12. (c′) 60 rows are retitles after tagging — 14 carry the March map's entry for their C75 job; dated retitles that left the tag: POP-00317 (`31c5cc4d6`), POP-00636 (`6494d155f`) on the builder's word; unattributed POP-00127, -00737, -00591/-00592, -00198. Engine instances: civic demotion "Former Deputy Mayor (Econ Dev)" on POP-00036 left the tag; field-change hire left the old tag on POP-00168, -00184 (stage 62 now covers that path).

Not found: the writer of the old unrelated tags (e.g. POP-00199 Nurse aide → Glazier, POP-00200 Bus driver → HVAC Technician; no row shift on the 08-12, 11-19, 11-26 snapshots); the 08-22 MEDIA fills; the 09-20/09-26 tags on 9 rows. Snapshot `f270182a0` (11-21) is a git revert of the snapshot file only; the live sheet holds the 11-20 values.

## 5. Open

- The tag's words decide no one's pay. The 331 is 256 tags their writer intended, 60 that mostly predate any record, 15 off-list words.
- The tag's lived effects come only from having one or not: 3 children will be passed over at 18; the untagged never take the hospital cut.
- Code options for future events (not built, no sheet write): one rule for every writer (catalog key, else blank) in the settlement, hire, civic turnover and intake edit; the settlement skip could check the child's own history instead of the tag.
- Question for the builder: did "331 job tags are wrong" mean the tag's words don't match the job title (true for 331, read by no pay), or that someone is paid or treated wrong because of the tag (today: three children skipped for a first job at 18)?

## Builder ruling (2026-12-06)

Asked what "wrong" meant; answered "The kids; fix future paths": the 18th-birthday settlement checks the child's own record, not the tag, so POP-00316, -00743, -00744 get a first job; every tag writer (settlement, field-change hire, civic turnover, intake edit) follows one rule from now on (catalog key, else blank). No sheet edits. Engine substrate: plan, one codex/agy review, sandbox proof on the exact candidate, then PROD.

## Re-read at the line before the plan (2026-12-06, session, read-only) — three corrections

1. **The tag is the only once-only guard the settlement has.** `settleAdulthood_` skips on the `[Adulthood]` LifeHistory marker (`educationCareerEngine.js:1171`) and on a non-blank tag (`:1179`). Live: 0 of 1,084 LifeHistory cells and 0 of 29,832 LifeHistory_Log rows carry `[Adulthood]` (history is compressed, `utilities/compressLifeHistory.js`; the line is written to the cell only, `:1323`). simYear at C118–C156 is 2042 (`advanceSimulationCalendar.js:331`), so the nine ENGINE rows born 2024 (POP-00980, -00984, -00991, -00996, -01003, -01008, -01010, -01017 + one) are 18 now, hold their settled jobs, and are kept from a second settlement every Cycle by the tag alone. Dropping the tag test without a replacement re-settles them weekly.
2. **POP-00744 is not a child waiting for a first job.** Tomas Renteria: BirthYear 2026 since 12-05 (`ebb33e7d6`, research-build, builder's word; 2007 before), MEDIA clock, Podcast Host / Line Cook at BIZ-00044, Income 50,000, mid-career. Age 16 at C119: the money loop zeroes a minor's Income (`generationalWealthEngine.js:639`, sports rows only exempt) and the stage reader returns `student` (`educationCareerEngine.js:440`). At 18 the settlement skips him (tag) and the money loop skips him (tag) — Income stays 0 with a job and an employer. The true children are two: POP-00316 (2037), POP-00743 (2030).
3. **"Catalog key, else blank" changes lives; it is not a tidy-up.** The non-blank fallback is a stated contract (`educationCareerEngine.js:757-760`): a tag marks an adult whose pay is managed. 14 of the settlement's 43 first jobs have no catalog row (Office Assistant, IT Support Technician, Data Entry Clerk, Station Attendant, Teaching Assistant, Youth Program Aide, Parks Maintenance Aide, Outreach Assistant, Food Bank Helper, Studio Assistant, Gallery Attendant, Mailroom Clerk, Assistant Store Manager, Sales Associate). Blank for those = no hospital pay cut ever (`runCareerEngine.js:1488`), the legacy band fill if Income reaches 0 (`generationalWealthEngine.js:653-662`), and no key follow on a later field change (`runCareerEngine.js:1984`).

**Standing for the plan:** the 12-06 ruling was given on a brief that said three children and "else blank" as neutral. Both re-put to the builder before any code.

## Builder rulings on the re-put (2026-12-06, after the three corrections)

Asked: (1) Tomas Renteria's 50,000 goes to zero at the C119 fire as a 16-year-old — right for a working teen? (2) the 18th-birthday settlement skips only a row that already holds a real job; an off-catalog job keeps the job's own name as its tag (one rule for every writer). Answered: "1. Ok 2. Both".

- A minor earns nothing, a working one included (the existing rule stands; no exception). Put with it and not objected to: at 18 the settlement gives a row that already holds a job its pay for that job (keeps job and employer).
- Settlement skip = already holds a real job (not the tag; the `[Adulthood]` line does not survive). POP-00316, -00743 get the draw at 18; the nine born 2024 are left alone.
- Tag rule, every writer: catalog key, else the job's own title. Never blank on a settled or hired adult. Supersedes "else blank" (the first 12-06 ruling).

## Build (2026-12-06, candidate — not on PROD; review, suites and sandbox next)

- `educationCareerEngine.js`: `roleTagFor_` (catalog key, else the title; blank title → blank) and `isChildRole_` (blank, `student`, `…schooler`); `settleAdulthood_` skips a tagged row only when its title is not a child's; a tagged 18-year-old holding a job and a BIZ- employer with Income 0 is paid `jobReferencePay_` at entry-level, job and employer kept (`results.keptJobPaid`, one log line); the settlement writes its tag through `roleTagFor_`.
- `runCareerEngine.js` (both field-change hires), `processAdvancementIntake.js` (existing-row door: was catalog key or blank), `updateCivicApprovalRatings.js` (`civicRetag_`: successor's title, a demotion's `Former <Title>`), `godWorldEngine2.js` (named-citizen intake edit): the tag follows the title by `roleTagFor_`. A row with no tag keeps none (the field-change convention, builder 11-20); `SPORTS_OVERRIDE` is never touched.
- Offline replay on the live ledger (read-only, the real `roleTagFor_` / `isChildRole_` in a vm): the 9 born 2024 → 8 left alone, 1 sports; minors born 2025–2042 at their 18th year → 51 take the draw (POP-00316, -00743 among them), 1 paid for the job held (POP-00744), 1 sports. Tag rule: Office Assistant → itself; Junior Software Developer → Software Engineer (General); blank → blank.
- Not changed: no sheet write; sports retirement still clears the sentinel to blank (R2, by ruling); the 331 existing tags stand.

## agy review (HOLD) — each finding checked at the line, fold

Review: `output/antigravity/2026-12-06-review-e354-job-tags.md`.
1. **The intake existing-row door suite, 65 pass / 4 fail** — real. Its vm sandbox exports no `roleTagFor_`, and its Tests 1/2/3/4b/4c pin the old "catalog key or blank" contract, which the builder re-ruled ("catalog key, else the job's own title"). Updated to the ruling at the test unlock (guarded; not touched here): off-catalog `Neighborhood Historian` → tag `Neighborhood Historian`; the GAME exit of the GM row → his title.
2. **Owner draw cut to $0 overwritten** — real (`applyOwnerDraw_` runs in Phase5-GenerationalWealth before Phase5-EducationCareer; Key_Personnel owner rows keep a BIZ- employer at $0). Fixed: the pay branch runs only in week 1 of the sim year (`(cycle-1)%52 === 0`, the week `simYearFromCycle_` flips the age), the one week a zero on a tagged 18-year-old is still the minor's zero.
3. **Stage stays `student` 18–21; first week's wealth runs on 0** — by design and not new: the ordinary settlement writes `CareerStage = 'student'` too (engine.62b note: "writing 'entry-level' here would just flip-flop") and also lands Income after the wealth phase. No change.
4. **Blank title counted a child** — fixed: `isChildRole_` no longer treats blank as a child; a tagged row with no title stays skipped, as before (0 live rows either way).
5. **GAME exit with a blank key now re-prices an off-catalog title** — the ruled behaviour: every writer tags by catalog key else title, and a key change re-prices (the same path a catalog title already took on that exit; SPORTS_OVERRIDE → anything already did). No change.
6. **Hire re-key has no inline sentinel guard** — added `!== 'SPORTS_OVERRIDE'` at both hire sites (unreachable today; the pool and civic-mover loops already exclude it).
