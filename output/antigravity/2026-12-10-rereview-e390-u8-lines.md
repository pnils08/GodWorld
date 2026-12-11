# Re-Review — engine.390 U8 looking-for-work lines fold (`2026-12-10`)

- **Lane:** agy (Antigravity, read-only)
- **Brief:** [2026-12-10-es-brief-agy-e390-u8-rereview.md](file:///root/GodWorld/docs/for-claude-review/2026-12-10-es-brief-agy-e390-u8-rereview.md)
- **Prior review:** [2026-12-10-review-e390-u8-lines.md](file:///root/GodWorld/output/antigravity/2026-12-10-review-e390-u8-lines.md)
- **Target:** [lines.js](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/lines.js), [reach2.js](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/reach2.js), [ecl-live.json](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/ecl-live.json)
- **Verdict:** **SHIP-WITH-FIXES**

---

## Fold verification

- **F1.1 (`integrity` up/down, `lines.js:48–49`):** Fixed. Neither `"told the truth on an application about what they could and could not do yet"` nor `"padded an application with a skill they had only watched someone else do"` assumes a prior job title or prior work gap; both are true for 18-year-old no-seat arrivals (U4), newcomers, laid-off workers, and 60–67-year-olds.
- **F1.3 (`composure` up, `lines.js:32`):** Fixed. `"cooked a week of dinners from one big pot and called it a win"` assumes no weekly money coming in and is true at `Income = 0`.
- **F2.1 / F2.2 (`drive` down `lines.js:35`, `sociability` down `lines.js:37`, `warmth` down `lines.js:39`, `family` `lines.js:40–43`):**
  - `drive` down (`"meant to call about a posting and let the office close before dialing"`, `when:afternoon`) no longer repeats `down.drive` and uses a valid `WHEN_PARTS_` value.
  - `sociability` down (`"kept the visit with the neighbors short so no one would ask about work"`) drops the `with.person` `"crossed the street rather than..."` frame.
  - `family` (`MARRIED` pair `lines.js:40–41`, `PARENT` pair `lines.js:42–43`) ensures every pool is balanced up/down for every tested family shape (`lines.js:123–133`), and drops `with.child` overlap.
- **F5.3 (`outabout` pair, `lines.js:44–45`):** Both now use `source:homeLife` (`Background` in `primaryFromTags`, `{}` in `DIAL_MAP`), so neither `dm.outabout` nor `archetypeWeights.neighborhood` skews `up` over `down` (`generateCitizensEvents.js:4592, 4622`).
- **F3.1 (`FIXES`, `lines.js:53–60` & `reach2.js`):** All 6 live rows (`214`, `215`, `229`, `255`, `849`, `850`) gain `lifestate=working` cleanly. None drops a working citizen (`deriveLifeState_` sets `working = 'working'` for employed adults across all clocks), and `reach2.js` sweeps `undocked`, `wealth` (`1, 4, 9`), club flags, `transitdisrupted`, `hood`, `occupation`, `season`, family shape, and `age` (`19..60`) cleanly. No remaining live ECL row in `ecl-live.json` about being at work is reachable by an out-of-work adult.
- **F5.1 (`lines.js:9–13`):** Header rate wording matches `balanceContentLedgerPoolWeights_` (`bucketMass = ledgerTotal / K`, `Weight` moves `ledgerTotal`, ~6.5× one key for 8 more keys).
- **F1.2 (hospital / custody):** Deferred by builder/es to `G-EC59` (`output/production_log_run_cycle_c119_gaps.md`); not part of this fold.

---

## Remaining findings on the fold

### 1. `PARENT = 'children>=1; age<=55'` makes lines 42–43 false at both age edges for single parents
- **Where:** `lines.js:30, 42–43` (`"was home when the family came in and heard about everyone's day, for once"`, `"kept the search quiet at home and was short with everyone because of it"`), vs `ecl-live.json` `family.parenting` age bands and `lines.js:124`.
- **Input -> wrong output:**
  1. **Unmarried young parent (`married: false, children: 1, age: 19`):** `ecl-live.json` `family.parenting` puts `age>=18; age<=30` in the infant/baby band (burp cloth, infant fever medicine). A 19-year-old single parent living with one baby has no `"everyone"` and no one coming home to tell `"everyone's day"` (`line 42`), nor `"everyone"` at home to snap at (`line 43`).
  2. **Unmarried 51–55-year-old parent (`married: false, children: 1, age: 54`):** Raising `age<=45` to `age<=55` pushes `PARENT` into `ecl-live.json`'s empty-nest band (`family.parenting` uses `age>=51` for `"walked past the bedroom that stays clean now"`, `"let the phone ring twice before answering"`). With grown kids out of the house and no partner, `"when the family came in and heard about everyone's day"` and `"short with everyone"` at home do not hold.
- **Fix:** Cap `PARENT` at `children>=1; age>=26; age<=50` (matching the school-age + teen-at-home span in `ecl-live.json` `family.parenting`) or rewrite lines 42–43 so they do not require multiple talking people at home (e.g. phone/visit or solo-kid phrasing).

### 2. Line 39 (`warmth` down) closely echoes `PRESSURE_TEXT.unemployed[2]`
- **Where:** `lines.js:39` (`"told a friend everything was fine and changed the subject before they could ask more"`) vs `utilities/citizenDialMap.js:616` (`PRESSURE_TEXT.unemployed[2]`: `"told a neighbor the job search was going fine"`), alongside `lines.js:37` (`"kept the visit with the neighbors short so no one would ask about work"`).
- **Input -> wrong output:** Not an exact string repeat, so `lines.js:117` passes, but an unemployed citizen already draws `"told a neighbor the job search was going fine"` from `PRESSURE_TEXT.unemployed`; adding `"told a friend everything was fine..."` (plus `"kept the visit with the neighbors short so no one would ask about work"`) puts two nearly identical deflection beats in the same week's pool.
- **Fix (recommended):** Swap line 39 to a `warmth:down` beat that is not another "told someone it was fine / dodged questions about the search" line (e.g. pulling back from a friend's own news or favor).

### 3. Minor stale comment (`lines.js:1`)
- **Where:** `lines.js:1` (`"and the one live row they need fixed"` vs `FIXES` at lines 53–60 now fixing 6 rows). Comment-only; no runtime effect.
