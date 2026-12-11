# Review — engine.390 U8 looking-for-work lines (`2026-12-10`)

- **Lane:** agy (Antigravity, read-only)
- **Brief:** [2026-12-10-es-brief-agy-e390-u8-lines.md](file:///root/GodWorld/docs/for-claude-review/2026-12-10-es-brief-agy-e390-u8-lines.md)
- **Target:** [lines.js](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/lines.js), [ecl-live.json](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/ecl-live.json), [reach.js](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/reach.js), [keys2.js](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/keys2.js), [rate.js](file:///root/GodWorld/output/engine-sheet/2026-12-10-e390-u8/rate.js), and worktree `/root/GodWorld-e390`
- **Verdict:** **HOLD**

---

## Summary

The routing and graded-tag mechanics on the 16 drafts are clean (all 16 resolve to `<Kind>-<Dial>-<Up|Down>-S`, none drop on `S.engine299.noDial`, none hit `CONTENT_RULES`, and none reach working, retired, or student citizens), and sheet row 255 is the right row with the right edit (`lifestate=working`). However, the drafts and live ECL reach checks have concrete failures across four of the six attack vectors:

1. **False premises for U4 / benefit-over / care-and-custody recipients** — two lines assume prior employment (`lines.js:43–44`) that 18-year-old no-seat arrivals never had; one line assumes weekly cash with leftovers (`lines.js:29`) with no `wealth` gate for `Income=0` citizens; `unemployed.family` (`lines.js:37`) puts `"the kids to school"` on `children>=1; age<=45` (matching 1-child parents, 18–23-year-old parents of infants, and 44–45-year-old parents of adults); and `lifestate=unemployed` exposes all 16 outdoor/home/search lines to citizens in hospital or custody (`detained`/`hospitalized` with `UnemployedSinceCycle > 0`).
2. **Direct repeat of live `ecl-live.json` rows** — `lines.js:32` (`unemployed.drive` down) repeats `down.drive`'s alarm-off line on the exact same source and dial; `lines.js:34`, `36`, `37` reuse existing live frames (`with.person`, `down.family`, `with.child`).
3. **Three live ECL work rows still reach out-of-work citizens** through scopes `reach.js` held fixed (`undocked: true` on two `culture.spacemolt-show` rows, and `wealth >= 8` on one `work.tech` row), plus `work.tech` (`wealth<=5`) and `work.hospital` (`""`) carrying `act:shift` without `lifestate=working`.
4. **Rate math inaccuracies** — `balanceContentLedgerPoolWeights_` does not prevent `Weight` from raising a PoolKey's mass (raising `Weight` inflates `ledgerTotal`, with `1/K` staying in the key and `(K-1)/K` spilling to other keys); 8 keys draw ~6.5× one key rather than 8× because adding 8 keys dilutes `bucketMass` (`K` rises from 29 to 37); and `unemployed.family` creates a one-row bucket bias for married-childless or unmarried-parent citizens.

---

## Findings

### 1. True for every recipient

- **F1.1 — Lines 43 & 44 are false for 18-year-olds arriving with no open seat (U4).**
  - **Where:** `lines.js:43` (`"put the gap in work on the application plainly instead of dressing it up"`), `lines.js:44` (`"stretched a past title on an application to sound a step higher"`), `educationCareerEngine.js:1292-1311, 1379`.
  - **Input -> wrong output:** An 18-year-old settles via `settleYoungAdult_` with no open employer (`!settledBiz`): `educationCareerEngine.js:1308-1311` sets `YearsInCareer = 0`, `CareerStage = 'student'`, and `1379` calls `beginUnemployment_` -> Status `Unemployed`, `lifestate=unemployed`. They have never held a job, yet draw lines stating they have a `"gap in work"` or a `"past title"` to stretch. (Line 43 is also strained for someone laid off in the current Cycle with 0 cycles elapsed, or a newcomer just arriving.)

- **F1.2 — `lifestate=unemployed` exposes all physical-mobility, home, and search lines to citizens in hospital or custody.**
  - **Where:** `citizenContextBuilder.js:86-89` (`deriveLifeState_`), `generateCitizensEvents.js:3693, 4352`, `loadEventContentLedger.js:76-195` (`CONTENT_LEDGER_DSL_FIELDS`), `lines.js:29-41`.
  - **Input -> wrong output:** A citizen with `Status = 'detained'` or `'hospitalized'` who carries `UnemployedSinceCycle > 0` passes `generateCitizensEvents.js:3693` (which only skips `deceased`, `traded`, `pending`), gets `working = 'unemployed'` in `deriveLifeState_` (`citizenContextBuilder.js:87-89`), and therefore gets `condScopes.lifestate = 'unemployed'` (`generateCitizensEvents.js:4352`). Because `CONTENT_LEDGER_DSL_FIELDS` (`loadEventContentLedger.js:76-195`) has no `status` field, the 16 `unemployed.*` rows cannot exclude `detained`/`hospitalized`. That citizen then draws `"walked the whole shopping strip..."` (`lines.js:39`), `"asked around at the corner store and came home..."` (`33`), `"crossed the street rather than tell another neighbor..."` (`34`), `"spent a free afternoon helping an older neighbor fix a loose porch step"` (`35`), `"walked the kids to school..."` (`37`), `"snapped at home over dinner..."` (`38`), `"sat in on a free evening class..."` (`41`), `"set an alarm... switched it off without getting up"` (`32`), `"got a polite no by email an hour after the interview..."` (`30`), `"let a friend's call ring out..."` (`36`), and `"made the week's money stretch to Sunday..."` (`29`).

- **F1.3 — Line 29 assumes incoming weekly money with leftovers even when `Income = 0` and `WealthLevel` is low.**
  - **Where:** `lines.js:29` (`"made the week's money stretch to Sunday with a little left over and slept better for it"`, Conditions: `lifestate=unemployed`).
  - **Input -> wrong output:** An out-of-work citizen past the 26-cycle benefit (`Income = 0`) at low means (`WealthLevel <= 3`) draws `"made the week's money stretch to Sunday with a little left over"` because there is no `wealth` gate (unlike `econ.tight` / `econ.comfortable` in `ecl-live.json`).

- **F1.4 — Line 37 (`children>=1; age<=45`) mismatches parent age and child count.**
  - **Where:** `lines.js:37` (`"walked the kids to school, the easiest hour of the week"`, Conditions: `lifestate=unemployed; children>=1; age<=45`), compared with `ecl-live.json` `family.parenting`.
  - **Input -> wrong output:**
    1. **Age 18–23 parent (`children=1`):** `age<=45` has no lower bound, so an 18–23-year-old parent draws walking kids to school when `ecl-live.json` `family.parenting` puts infants/toddlers at `age>=18; age<=30` and school-age children at `age>=31; age<=40`.
    2. **Age 44–45 parent:** `ecl-live.json` puts `age>=41; age<=50` on teenagers walking to school alone (`"watched their teenager walk into school without looking back"`), or adult children by 45.
    3. **Single child (`children === 1`):** `"the kids"` is plural while `children>=1` admits 1-child parents.

- **Places / institutions / real-world Oakland:** Clean. Only generic terms (`corner store`, `shopping strip`, `school`, `porch step`, `email`, `résumé`) appear; no real-world Oakland leakage and no ungrounded city institutions.

---

### 2. Repeats

- **F2.1 — Line 32 (`unemployed.drive` down) directly repeats a live `down.drive` row.**
  - **Where:** `lines.js:32` (`"set an alarm to start the search early and switched it off without getting up"`, `source:reflection`, `dial:drive:down`) vs `ecl-live.json` (`down.drive`: `"promised themselves an early start and turned the alarm off twice"`, `band!=child; band!=teen`, `source:reflection`, `dial:drive:down`).
  - **Input -> wrong output:** Both rows are eligible for the same unemployed adult, share the same `source:reflection` -> `Personal` kind and `dial:drive:down` move (`Personal-Drive-Down-S`), and depict the identical early-start / alarm-off beat.

- **F2.2 — Secondary beat/frame overlaps with live ECL and `PRESSURE_TEXT`:**
  - `lines.js:34` (`"crossed the street rather than tell another neighbor how the search was going"`, `source:communityLife`, `dial:sociability:down`) reuses the `"crossed the street rather than ..."` frame from `ecl-live.json` `with.person` (`"crossed the street rather than pass $CONTACT"`, `source:communityLife`, `dial:sociability:down`), and sits opposite `citizenDialMap.js:616` `PRESSURE_TEXT.unemployed[2]` (`"told a neighbor the job search was going fine"`).
  - `lines.js:36` (`"let a friend's call ring out rather than say there was still no news"`) reuses the `"let [X's] call ring out"` frame from `ecl-live.json` `down.family` (`"let their sister's call ring out and felt lighter afterward"`) and `generateCitizensEvents.js:2720` `DOMAIN_MOMENTS` (`"let the phone ring out..."`).
  - `lines.js:37` (`"walked the kids to school..."`, `source:familyLife`, `dial:family:up`) overlaps `ecl-live.json` `with.child` (`"walked $CONTACT to school and waited at the gate until the bell"`, `source:familyLife`, `dial:family:up`).
  - `lines.js:38` (`"snapped at home over dinner about a callback that never came"`) overlaps `citizenDialMap.js:616` `PRESSURE_TEXT.unemployed[0]` (`"another week of applications and no callback"`), though in a distinct married-dinner scene.

---

### 3. Reach

- **Can any of the 16 reach a working, retired, or student citizen?**
  - **No** (verified against `citizenContextBuilder.js:86-93`, `generateCitizensEvents.js:3730, 4352, 4430-4482`, `loadEventContentLedger.js:89`):
    - Working adults have `working = 'working'`; retired citizens hit `if (statusNorm === "retired") working = "retired"` before `outOfWork390`; minor students are skipped at `generateCitizensEvents.js:3730` and barred at `citizenContextBuilder.js:89`; adult students without `UnemployedSinceCycle` get `working = 'student'`.
    - None of the 16 carry `$CONTACT` or `shared:both`, so `mirrorShared_` (`generateCitizensEvents.js:3431`) cannot copy any of them onto a working/retired/student contact.
    - (They do reach `detained`/`hospitalized`/`recovering` citizens who carry `UnemployedSinceCycle > 0`, as noted in F1.2.)

- **F3.1 — `reach.js` missed two scopes (`undocked` and `wealth`), leaving 3 live work-prose ECL rows reachable by out-of-work citizens.**
  - **Where:** `reach.js:17, 31` (`undocked: false`, `wealth: 4`, neither varied in the loop) vs `ecl-live.json` and `generateCitizensEvents.js:4341, 4387`.
  - **Input -> wrong output:**
    1. **`undocked: true`** (any Cycle UNDOCKED airs): two `culture.spacemolt-show` rows in `ecl-live.json` have `Conditions = "undocked"` (no `lifestate=working`) and `source:undocked` (`eventClassFromTags_` -> `"universal"`, passing `isEventEligible_`):
       - `"put UNDOCKED on at work because a $PILOTROLE was in the chair and that felt like a reason"`
       - `"checked the board on the walk to work and $LEADER was still the name at the top"`
       Both reach every out-of-work adult whenever UNDOCKED airs.
    2. **`wealth >= 8`** (a wealthy laid-off / out-of-work citizen): one `work.tech` row in `ecl-live.json` has `Conditions = "wealth>=8"` (no `lifestate=working`) and `Tags = "source:economy,auth:library-s325,act:shift,when:afternoon"` (`source:economy` -> `"money"`, passing `isEventEligible_` for any adult):
       - `"checked the housing market in Rockridge on their lunch break and realized they could actually afford it"`
       (Note: this row also has no `dial:` or `econ:` sign tag, so if drawn it is dropped at `generateCitizensEvents.js:4938` as `S.engine299.noDial`, after entering the pool and consuming probability mass.)
  - **Additional reach notes:**
    - Two other `work.*` rows in `ecl-live.json` lack `lifestate=working` and carry `act:shift` (`work.tech`: `wealth<=5`, `"watched the morning shuttles roll along the waterfront into the Baylight District and timed their own walk to beat them"`; `work.hospital`: `""`, `"grabbed coffee from the cart outside the hospital before the morning rush hit"`). `reach.js` evaluated both as eligible under `base` and only skipped printing them because neither contains `reach.js:16`'s `WORK` regex tokens.
    - Outside ECL, hardcoded `gameNightPool` (`generateCitizensEvents.js:2956`) emits `"wore the cap to work and got three nods before the first coffee"` on a `winStreak` with no `lifestate=working` or `workLineFits_` guard (reaches Unemployed and Retired alike).

---

### 4. The written tag and move

- **Verified clean on all 16 rows (`lines.js:28-45, 51-54`):**
  - All 8 first tags (`source:economy`, `source:reflection`, `source:communityLife`, `source:familyLife`, `source:neighborhood`, `source:homeLife`, `source:curiosity`, `source:identity`) are in `CONTENT_LEDGER_SOURCE_WHITELIST` (`loadEventContentLedger.js:47-72`).
  - `primaryFromTags` (`generateCitizensEvents.js:1281-1349`) routes them to `Daily`, `Personal`, `Neighborhood`, `Background`, and `Lifestyle`. All 5 map to `{}` in `DIAL_MAP` (`citizenDialMap.js:85, 94, 227-232`).
  - Because `DIAL_MAP.hasOwnProperty(norm)` is `true` (`citizenDialMap.js:422`), `nudgesForEvent_(kind, 1, pick)` returns `{}` at line `432` without ever falling through to `CONTENT_RULES` (`435-439`). Thus `kindMovesNothing_` (`generateCitizensEvents.js:1416-1421`) always returns `true`.
  - `gradedTagFor_` (`generateCitizensEvents.js:1455-1479`) hits step 1 (`/^dial:([a-z]+):(up|down)(?::([SML]))?$/i`) on each row's `dial:<dial>:<up|down>` tag before any `calendarTags` or `whenTagged_` tags interfere, producing `<Kind>-<Dial>-<Up|Down>-S` (`Daily-Composure-Up-S`, `Personal-Composure-Down-S`, `Personal-Drive-Up-S`, etc.).
  - `nudgesForEvent_` resolves `GRADED_RE` via `gradedNudges_` (`citizenDialMap.js:368-374, 420-421`) to `{ [dial]: ±1 }` — one graded step on its own dial, never bare, never `CONTENT_RULES`-matched, and never dropped by `S.engine299.noDial`.
  - `citizenDialMap.js:153-154` holds `Unemployed: {}` and `Benefit-Ended: {}` for the catch-up and benefit-end lines (separate from these 16 ECL rows).

---

### 5. The rate

- **F5.1 — `lines.js:8` overstates `balanceContentLedgerPoolWeights_` (`Weight` CAN raise a PoolKey's share, and 8 keys draw ~6.5× one key, not 8×).**
  - **Where:** `lines.js:7-10` vs `generateCitizensEvents.js:66-106` (`balanceContentLedgerPoolWeights_`).
  - **Mechanism:** In `balanceContentLedgerPoolWeights_`:
    - `ledgerTotal = Σ (g.offered / g.open)` across all `K` eligible PoolKeys (`line 91`).
    - `bucketMass = ledgerTotal / K` (`line 94`), and each PoolKey receives total draw mass `bucketMass * g.open` (`line 102`, summed over its rows).
    - **Raising `Weight` DOES raise a PoolKey's mass**, because `g.offered` enters `ledgerTotal` (`scripts/downLinesEclPool.js:14-15` documents this accurately: `"Weight sets a row's share inside its key and the tab's mass against the coded pools"`). However, `1/K` of the added `Weight` stays in that PoolKey while `(K-1)/K` leaks into every other eligible PoolKey (inflating all ECL pools vs hardcoded pools).
    - **8 keys vs 1 key:** Adding 8 keys to 29 base keys increases `K` from `30` (1 key) to `37` (8 keys) while keeping the sum of `Weight` added at `16`. So 8 keys take `8/37` of `ledgerTotal` vs `1/30` for 1 key (`(8/37) / (1/30) ≈ 6.49×`, not 8× — plus a slight further difference when `unemployed.family` is ineligible for single childless citizens, `K=36`).
  - **Rate & 40-draw cap:** With `ecl-live.json` carrying `baseDaily.rehearsal` (`Weight=60`), `retirement.depth` (`~12.5`), `down.*` (`~8` each), etc. (`ledgerTotal ≈ 168–244`, hardcoded mass `~80–85`), `retirement.depth` sits at `~2.2%` per draw (~1–2 draws per ~40 retirees across 1..4 draws/participating citizen, matching `rate.js`), and the 8 `unemployed.*` keys sit at `~15%` per draw (~13–17 draws/cycle across 57 unemployed citizens, or ~1–2 draws per row). Nowhere near the 40-draw per-row cap (`generateCitizensEvents.js:4445`).

- **F5.2 — `unemployed.family` has a one-row bucket imbalance for married-childless and unmarried-parent citizens.**
  - **Where:** `lines.js:37-38` (`unemployed.family` has `up` conditioned on `children>=1; age<=45` and `down` conditioned on `married`) + `generateCitizensEvents.js:66-106`.
  - **Input -> wrong output:** For a married unemployed citizen with `children=0` (or `age>45`), only the `down` row is eligible; `balanceContentLedgerPoolWeights_` gives that single `down` row the full `unemployed.family` `bucketMass` (`~5–6`, 2× per-row weight vs every other `unemployed.*` row), sending only `family:down` nudges at full bucket rate. The mirror happens for an unmarried parent aged `<=45` (full bucket mass on `family:up` only).

- **F5.3 — `unemployed.outabout` skews up vs down on `dm.outabout` and `archetypeWeights`.**
  - **Where:** `lines.js:39-40`, `generateCitizensEvents.js:4592, 4622, 4717`.
  - **Mechanism:** Line 39 (`up`) uses `source:neighborhood` (multiplied at `4592` by `archetypeWeights.neighborhood` and at `4622` by `dm.outabout`, `0.5..1.5`), whereas line 40 (`down`) uses `source:homeLife` (multiplier `1.0`). Because `balanceContentLedgerPoolWeights_` preserves within-key ratios, high-`outabout` citizens draw the `up` line more often and homebodies draw `down` more often (reinforcing the dial, which aligns with `dialBands`, unlike the other 7 pools whose pairs share equal weights).

---

### 6. The fix row (sheet row 255)

- **Right row:** Verified in `ecl-live.json`: array index `254` = **sheet row 255** is `["line","family.parenting","","showed up to work with a burp cloth still on one shoulder and didn't notice until lunch","1","children>=1; age>=18; age<=30","source:familyLife,auth:library-s356,dial:family:up,act:shift,when:morning","","yes"]`.
- **Right condition:** `children>=1; age>=18; age<=30; lifestate=working`.
- **Anything dropped that it should keep:** No. Across `deriveLifeState_` (`citizenContextBuilder.js:88-93`), `lifestate=working` keeps all employed 18–30 parents (`biz`, `self`, `untracked`, and `GAME`/`CIVIC`/`MEDIA` clocks), and drops `unemployed`, `student`, `retired`, and `none` (no occupation) — none of whom have a job to show up to work at. (Note on `lines.js:20` comment: `lifestate=working` is already a known enum on PROD before e390 lands, so editing row 255 alone would not drop it on PROD; still, waiting for the e390 PROD push before `--apply` is required because `lifestate=unemployed` is new.)

---

## Required before SHIP

1. **Revise the drafted lines for U4 / `Income=0` / `family` / repeats:**
   - Replace `lines.js:43` and `44` so they do not claim a prior job title or prior work gap for 18-year-old no-seat arrivals (or add a condition if the DSL carries career history, otherwise write lines true of first-time job seekers).
   - Replace or wealth-gate `lines.js:29` (`"made the week's money stretch..."`) so an `Income=0`, low-wealth citizen past the benefit does not draw it.
   - Tighten `lines.js:37` (`"walked the kids to school..."`) to `age>=31; age<=40` (matching `ecl-live.json` `family.parenting`) and singular/count-neutral phrasing (`"a kid"` / `"the walk to school"`), or replace with a family line valid across `18..67` and `children>=1`.
   - Replace `lines.js:32` (direct repeat of `down.drive` alarm line) and ideally freshen `lines.js:34, 36` to drop the recycled `with.person` / `down.family` frames.
   - Add a second `up`/`down` pair or make `unemployed.family` conditions symmetrical (e.g., `children>=1` or `married` on both up and down) so married-childless / unmarried-parent citizens do not take a full PoolKey bucket in one direction.
2. **Decide care/custody handling (`detained` / `hospitalized`):** Either exclude `detained`/`hospitalized` from `unemployed.*` ECL injection (e.g. add `status` to `CONTENT_LEDGER_DSL_FIELDS` or gate `unemployed.*` in `generateCitizensEvents.js` when `status` is `detained` or `hospitalized`) or restrict `unemployed.*` prose so it remains true in hospital/custody.
3. **Gate the three live ECL work rows found in §3** (`culture.spacemolt-show` `"put UNDOCKED on at work..."` and `"checked the board on the walk to work..."`, plus `work.tech` `"checked the housing market in Rockridge on their lunch break..."` — and check `work.tech` `wealth<=5` / `work.hospital` `act:shift` / `gameNightPool:2956`).
4. **Update `lines.js` header comments** on `Weight` / `8x` rate (`lines.js:7-10`) and row 255 PROD behavior (`lines.js:20`) to match `balanceContentLedgerPoolWeights_` and `loadEventContentLedger.js`.
