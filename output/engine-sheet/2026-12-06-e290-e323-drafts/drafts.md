# Drafts for the builder — 8 BART crew line marks (engine.290) and pay bands for unplaced titles (engine.323 T5)

2026-12-06, Sonnet agent, read-only; the 8 lines, the three catalog bands and the three titles' absence from the catalog re-read at the source by the session. Nothing written to a sheet.

# JOB 1 — dial marks for the 8 BART crew lines (engine.290)

## Where the lines are and what they carry
`scripts/transitEclPool.js` lines 78-97. All 8 share the same fields:
- Kind=`line`
- PoolKey=`occupation.bartCrew`
- Slot=''
- Weight=`1`
- Tags=`source:occupation,transit:crew` (no `dial:` tag)
- Grain=`citizen`
- Active=`yes`

Each is keyed by its title in Conditions as `occupation=<title>`. Live check: the Event_Content_Ledger has 0 `bartCrew` rows and no BART in Conditions.

## The rule, quoted
- Builder 2026-11-16, plan `docs/plans/2026-11-16-every-saved-word-reaches-the-dials.md` §Rulings (line 121 on). Call 3 as put to him was "Lines move a dial by what they say, down as often as up; before speed", and his answer was "1 yes 2 yes 3 yes 4 middle…". DEPLOY_HISTORY.md:533 repeats the same words.
- Header of `scripts/occupationDialTags.js`: "A line moves a dial by what it says (builder 2026-11-16): each row below carries the one dial it moves and which way, read off its text… null = a bare mention; the row gets no tag and its line is not written."
- Plan line 406, Work built: "a Work line is written only graded, `Work-<Dial>-<Up|Down>-S`, from the entry's own `dial:` tag; with no sign it is not written."
- brainSearch rule hit, 2026-10-18, sl-rules: "a reaction line should move dials by what it says". Same day: "Don't retag texture lines to create dial movement."

## The tag format
- `dial:<dial>:<up|down>`, where the dial is one of drive, sociability, warmth, openness, composure, integrity, family, outabout, fandom (`GRADED_DIALS` in `utilities/citizenDialMap.js:349`).
- The writer reads it as `Work-<Dial>-<Up|Down>-S`, one step (`generateCitizensEvents.js` `gradedTagFor_`, ~1417).
- Signs live in the `SIGNS` list in `scripts/occupationDialTags.js` and are appended to the row's Tags cell.

Live examples (Tags cells from the live tab):
- paramedic "talked someone through the worst five minutes of their week in a calm voice" → `source:occupation,auth:library-s325,dial:warmth:up,act:shift`
- paramedic "restocked the rig at shift change and counted the gauze twice" → `dial:integrity:up`
- elevator-mechanic "traced a rattling car to a worn cable guide two floors up" → `dial:drive:up`
- elevator-mechanic "reset a stuck call button and rode the car down just to be sure" → `dial:integrity:up`
- security-guard "walked the same loop past midnight and noticed the light that was finally fixed" → `dial:composure:up`
- line-cook "burned a thumb on the flat-top and kept plating anyway" → `dial:drive:up`
- transit "waited out the delays with everyone else on the platform" → `source:occupation,transit:disruption,dial:composure:down`

Plain examples in `SIGNS` (null, not written): "restocked the paper towels before the morning rush, like every morning" and "wiped grease off a phone to answer a customer mid-repair".

## Proposed marks
| Line (title) | Proposed mark | Words that justify it |
|---|---|---|
| Conductor: "made the same calm announcement six times on a run that would not stay on schedule" | `dial:composure:up` | "calm announcement six times" on a run "that would not stay on schedule". Same shape as the live "didn't blink until the safety clause held" (composure:up). |
| Conductor: "walked the cars at the end of the line and found a lost lunchbox with a name on it" | NONE by what it says. Stays unwritten unless the owner rewords it. | It stops at the find. No act of care or honesty is stated. It is like the live plain rows ("hung bundles of dried leaves…"). If wanted, add "and set it aside for its owner" → warmth:up or integrity:up. That is the owner's wording call. |
| Operator: "brought the first train of the morning out of the yard right on the minute" | `dial:drive:up` (judgment; integrity:up is the alternative) | "first train of the morning… right on the minute". Close to "hauled rebar across a muddy lot before the crew showed up" (drive:up). The sentence says punctuality, not honesty. |
| Operator: "held the train at the platform an extra beat so a running commuter could make it" | `dial:warmth:up` | "an extra beat so a running commuter could make it". It is an act of care for a stranger. |
| Dispatcher: "spent the rush rerouting trains around a signal fault before most riders noticed" | `dial:drive:up` (composure:up is the alternative) | "rerouting trains around a signal fault". Close to the live fault-tracing rows (drive:up). Nothing in the words says calm or strain. |
| Dispatcher: "watched the whole line on one board and kept it moving through the evening crush" | `dial:drive:up` | "kept it moving through the evening crush", sustained effort. Close to "prepped onions until the eyes gave out, then kept going" (drive:up). |
| Track Maintenance Technician: "worked the overnight window on a stretch of track the morning trains would run on in hours" | `dial:drive:up` | "worked the overnight window… in hours", effort against a deadline. |
| Track Maintenance Technician: "traced a switch fault down to one worn part and had it replaced before the first train" | `dial:drive:up` | "traced a switch fault down to one worn part". Near-twin of the live "traced a rattling car to a worn cable guide two floors up" (drive:up). |

## Notes on Job 1
- 7 of 8 are up and 0 are down. None of the sentences says a down. I did not invent one. The "down as often as up" ruling is about pool balance, and a down line would need a new authored sentence.
- To land them, three things are needed (not done):
  - Add the 8 `['occupation.bartCrew', text, sign|null]` entries to `SIGNS` in `occupationDialTags.js`.
  - Make `crew()` in `transitEclPool.js:51` read `SIGN_BY_TEXT` as `commute()` does. Today it does not.
  - Reach the live tab with `undockedEclPoolApply.js --poolkey occupation.bartCrew` (the file's header says this "waits on the builder's title ruling"), not through `occupationDialTags.js`. The rows are not on the tab yet, so `occupationDialTags.js` would only list them as "listed but not on the tab".
- The crew rows' Conditions are `occupation=<title>`. Live work rows use `lifestate=working; occupation=<title>`. I did not read the loader to see whether that difference matters.

# JOB 2 — pay bands for unplaced titles (engine.323 T5)

## How a title is priced
- `jobReferencePay_` (`generationalWealthEngine.js:967`) takes the exact catalog band, else the field's band.
  - Field band comes from `roleFieldOf_` (`educationCareerEngine.js:978`), else `roleSectorCategory_` (`generationalWealthEngine.js:878`, regex list `ROLE_SECTOR_HINTS_` at :853).
  - Each category band is the median of that category's roles' mins and maxes (`jobPayTable_`, :896).
- Position in the band: `0.6×(1−e^(−years/12))`, plus credential, drive, tier and employer terms, times a seeded ±5%.
- It returns null for a title nothing places, and for student or retired stages.
- Then `lookupIncome_` (`citizenDerivation.js:148`) returns an exact, case-sensitive catalog median, else `FALLBACK_INCOME_` 60000 (:81). That is the flat 60,000.
- The door itself is `checkForPromotions.js:392-397`. It prices from years and tier only, seeded `First|Last|POPID`.
- The catalog is the Economic_Parameters tab. It has 315 rows, equal to `data/economic_parameters.json`. Columns are Role, Category, IncomeMin, IncomeMax, MedianIncome, EffectiveTaxRate, EconomicOutputCategory, HousingBurdenPct, ConsumerProfile, Notes.
- The SETTLE_* tables (`educationCareerEngine.js` ~940) decide a young adult's field at settlement. They do not price arrivals.

## The arrival pool: every title
The title draw is `GC_OCCUPATIONS`, `phase05-citizens/generateGenericCitizens.js:69-87`. Its 32 titles are drawn at :453. The family-lottery adult mints draw from it too, at `processAdvancementIntake.js:2390`. Checked each against the live catalog:

- **Placed, exact catalog row (13):** Barista, Server, Cook, Bartender, Retail clerk, Electrician, Plumber, Construction worker, Warehouse worker, Teacher, After-school program aide, Landscaper, plus Security guard through the catalog (Government & Civic 45-72k).
- **Placed by a catalog row differing only in case or wording (4):** Vertical farm technician, Home health aide, Community health worker, Hair stylist.
- **Placed by field regex, priced at the category-wide band (11):** EV mechanic, Solar panel installer, Fleet dispatcher, Drone logistics coordinator, Port automation monitor, Last-mile delivery driver, Nurse, Pharmacy tech, Data entry specialist, IT support technician, Building maintenance tech, Transit operator.
- **Unplaced (3):** Youth mentor, QA tester, Urban garden worker. These are exactly the three known cases. No other title in the current pool is unplaced.

**Side finding (not asked):** the field-only group is priced at the whole category's band, which is high. At entry level:
- Data entry specialist and IT support technician get about 149,700 (Tech & Innovation band 145-260k).
- Nurse and Pharmacy tech get about 88,800.
- EV mechanic, Solar panel installer and Building maintenance tech get about 89,300.
- The catalog already holds nearer rows: "IT Support Specialist" 65-100k, "Maintenance tech" 52-85k, "Nursing Assistant" 46-70k. That is a separate owner call.

**Outside the current pool:** the live Generic_Citizens tab holds titles the current pool does not draw. "Dental assistant" (4 rows) has no field and would also land at 60,000. The "Founder, Oakmesh Systems / Portside Bio / Tenth Street Digital" rows are authored owner titles and are not arrival draws.

## Proposed mapping (bands copied from existing catalog rows, no new numbers)
Pay is `jobReferencePay_`, tier 4, no credential or drive terms. Entry = 2 years, mid = 12, senior = 25. Today is 60,000 in every case.

| Title | Field | Nearest catalog row + band | Proposed pay (entry / mid / senior) vs 60,000 | Reason |
|---|---|---|---|---|
| Urban garden worker | Food & Culture | Urban Farmer, 38,000-72,000 (median 52,000) | 40,600 / 50,200 / 55,100 | The catalog's own row for city growing: "CSA boxes, farmers market". Alternative: Landscaper, Trades 42,000-70,000, "Grounds and gardens", giving 44,000 / 51,900 / 55,900. |
| Youth mentor | Education | After-school program aide, 38,000-58,000 (median 46,000) | 39,300 / 45,000 / 47,900 | Lowest-credential youth row, and it sits beside the aide in the pool's "Education & community" block. Alternative: Youth Counselor, The Vulnerable 52,000-85,000, which is a credentialed counseling job, giving 54,300 / 63,600 / 68,400. This is the owner's wording call. |
| QA tester | Tech & Innovation | IT Support Specialist, 65,000-100,000 (median 80,000) | 67,300 / 77,200 / 82,300 | Lowest tech row, "Help desk and endpoint support". All other tech rows start at 115,000 or more. Wrong shape for a tester: the engineer rows (155,000-285,000). |

## The three known citizens (live rows)
Status Active, tier 4, ENGINE clock, hs-diploma, EmployerBizId blank, Income 60,000 for all. "Proposed" uses the primary mapping at the door's inputs (years, tier, seed `First|Last|POPID`), which is what an arrival would get.

| POPID | Name | Title | CareerStage | YearsInCareer | Proposed at the door |
|---|---|---|---|---|---|
| POP-01220 | Clara Dubois | Urban garden worker | mid-career | 14.7 | 50,200 (53,400 with her education and drive terms) |
| POP-01233 | Milena Hashimoto | Youth mentor | mid-career | 6 | 43,500 (38,600 with full profile) |
| POP-01252 | Yolanda Ghosh | QA tester | mid-career | 15.6 | 83,800 (72,100 with full profile) |

The live ledger holds 4 more on these titles, all at 60,000:
- POP-01105 Rashida Foster, QA tester, 3.2 years: 67,500.
- POP-01202 Dahlia Cruz, QA tester, 10.2 years, stage "entry-level": 73,800.
- POP-01137 Wren Choi, Youth mentor, 3.7 years: 40,500.
- POP-01222 Astrid Freeman, Urban garden worker, stage retired: no figure, since retired earns nothing in this rule.

## Would the mapping alone change the existing citizens? No, only future arrivals
I read every `jobReferencePay_` caller. None re-prices these seven as they stand:
- `generationalWealthEngine.js:675` (the unseeded fill) only touches Income of 0 or blank.
- `:808` (the employer floor) needs a tracked `BIZ-` employer and is raise-only.
- `applyUntrackedJobReference_` (:1010, called at :138) needs EmployerBizId of `SELF_EMPLOYED` or `UNTRACKED`. These rows are blank, which the function's comment calls unemployed and not in scope.
- The role-change re-prices (`runCareerEngine.js:1986/2055`, `godWorldEngine2.js:1759`, `processAdvancementIntake.js:971/1044/1206`) price the new role, not the old one.

One caveat: if one of them later gets `UNTRACKED` or `SELF_EMPLOYED`, `applyUntrackedJobReference_` would raise (never lower) them to the mapped figure. That would be a description catching up, not a hand edit. Under the primary mapping that would raise only the QA testers: all three QA testers are at 60,000 and every proposed QA figure is above it. A lower band such as Urban Farmer or the aide would not move anyone, since the function never lowers.

## Where the mapping would live (described, not written)
- **Recommended, data route.** Append three rows at the tail of `data/economic_parameters.json` after the last row, "Youth Academy Director", which starts at line 4398. Each row's Role is the pool title in the pool's own casing, copying the category and band of its nearest row.
  - Then run `node scripts/syncEconomicParameters.js`, which is append-only. The tab is the engine's runtime source (`economicParameters_`, `citizenDerivation.js:30`).
  - Precedent: the "working-jobs fill" rows (After-school program aide JSON:3895, Maintenance tech :3139, Landscaper :3181) and the engine.338 tail rows.
  - The exact catalog hit then drives `jobPayTable_.byRole`, `lookupIncome_` and `roleFieldOf_` together, so no engine code changes.
- **Not recommended, code route.** Adding a regex to `ROLE_SECTOR_HINTS_` (`generationalWealthEngine.js:853-876`). It would price at the category-wide band: QA tester as Tech would be about 149,700 at entry and "mentor" as Education about 74,000. That is far above the nearest rows.

## Side effects to know before doing it
- Giving these titles a field changes more than pay. Under `roleFieldOf_`, QA tester becomes Tech & Innovation.
  - `scripts/mintEmployerPick.test.js:134-135` asserts `roleFieldOf_('QA tester') === null` and an UNTRACKED employer. That would flip, so the test needs a new unplaced fixture.
  - `scripts/hoodBlindDoors.test.js:281-284` asserts that QA tester and Youth mentor stay at 60,000 with two log lines.
  - I did not run either test.
- New rows also become canonical roles for intake draws (`canonicalRolesSet_` at `citizenDerivation.js:106`, used by `freqWeightedDrawCanonical_` at :228, called at :248 and :254). That is a small widening of the intake pool.

## Evidence files
- `/tmp/claude-0/-root-GodWorld/9e512763-9b26-4092-bbb9-ff5ec1d91874/scratchpad/pay.js`
- `/tmp/claude-0/-root-GodWorld/9e512763-9b26-4092-bbb9-ff5ec1d91874/scratchpad/pay2.js`
- `/tmp/claude-0/-root-GodWorld/9e512763-9b26-4092-bbb9-ff5ec1d91874/scratchpad/pay3.js`
- `/tmp/claude-0/-root-GodWorld/9e512763-9b26-4092-bbb9-ff5ec1d91874/scratchpad/ep_live.json` (a copy of the live catalog)

All are read-only against live; no hook blocked anything.

## Builder rulings (2026-12-06)

- BART marks: "Approve the seven" (composure up ×1, warmth up ×1, drive up ×5 as drafted). Lunchbox line: "Add 'and set it aside for its owner'" → warmth up. Not yet written to the content tab; the staffing governor not yet armed.
- Pay bands for the three unplaced titles: answered "Keep in mind it's 2042" — NOT an approval. The proposed bands are the catalog's own rows; whether the catalog's figures fit 2042 is his point and is open. Nothing changed.
- The eleven field-priced arrival titles: "Yes, propose all eleven" — not yet drafted.

## The field-priced arrival titles — proposed catalog matches (session draft, 2026-12-06; for the builder)

The agent's group lists 12 titles (it said 11). Calibration found: the catalog states its figures in 2041 dollars (`docs/engine/LEDGER_AUDIT.md` §12: "2026 baseline + ~30% inflation + 15-20% Oakland dynasty-era prosperity premium"; Line Cook note "CA $22/hr minimum by 2041"); the 108 engine.168 working-jobs rows were calibrated to that catalog's own low bands (commit 27f9c6626). The catalog also carries a "2041-Specific" category.

| Pool title | Nearest catalog row | Band |
|---|---|---|
| EV mechanic | Auto Mechanic | 62–105k |
| Solar panel installer | Solar Installer | 72–115k |
| Fleet dispatcher | Transit Dispatcher | 68–98k |
| Drone logistics coordinator | Drone Fleet Operator (2041-Specific) | 82–140k |
| Port automation monitor | Port Worker | 62–105k |
| Last-mile delivery driver | Delivery driver | 38–66k |
| Nurse | Registered Nurse | 115–175k |
| Pharmacy tech | Pharmacy Technician | 55–82k |
| Data entry specialist | Municipal Court Clerk (clerical) | 62–95k |
| IT support technician | IT Support Specialist | 65–100k |
| Building maintenance tech | Maintenance tech | 52–85k |
| Transit operator | Transit Operator (AC Transit) | 68–105k |

Today these price at their whole field's band (data entry / IT ≈ 150k at entry; nurse, pharmacy tech ≈ 89k; EV, solar, building maintenance ≈ 89k). Future arrivals only; route = catalog rows appended (data file + append-only sync), same as the three.

## Builder rulings, second round (2026-12-06) and what landed

- "Keep in mind it's 2042" → "No full-time job under the minimum": Urban garden worker = the Landscaper band floored at a full-time $22/hr (45,800–70,000, median 54,000); Youth mentor = Youth Counselor (52–85k); QA tester = IT Support Specialist (65–100k).
- The twelve field-priced titles: "Approve all twelve", as tabled above.
- LANDED 2026-12-06: 15 rows appended to `data/economic_parameters.json` and to the live Economic_Parameters tab (append-only sync; read-back 330 = 330, 0 drift). Before the append the sync refused on 111 Notes cells that differed (tab text vs a "(working-jobs fill …)" suffix in the JSON; every other field equal) — the JSON took the tab's wording, no tab cell rewritten.
- Effect: future arrivals with these titles are priced by their exact catalog row; nobody on the ledger is re-priced (the 7 on the three titles keep 60,000 unless their job changes). The intake's canonical-role draw widens by these 15 titles.
- Owed at the test unlock: two suites pin QA tester / Youth mentor as unplaced at 60,000 with no field (the mint employer-pick suite, the hood-blind doors suite) — they move to a still-unplaced fixture.
