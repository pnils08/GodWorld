# F — agy's Leg 1 plan review, vetted against HEAD (read-only)

Target: `output/antigravity/2026-12-17-review-e413-leg1-plan.md` (28 findings) against `docs/plans/2026-12-17-events-fit-the-life.md` §Leg 1.
Skipped (already confirmed by the caller): 1, 2, 3, 4, the relocation half of 5, 7.
Sources: code at HEAD; live dumps in this folder (`live-Simulation_Ledger.json`, `live-Relationship_Bonds.json`, `live-Household_Ledger.json`, pulled 2026-12-17 20:13, C120 state; `output/beats/Relationship_Bonds.jsonl` and `output/simulation_ledger_snapshot.jsonl` read too and hold the same 11 under-5 bonds with the same numbers); World_Config read once, read-only, for dial and bond values. Sim year 2042 at C120 (`bondEngine.js:664` `2040 + ceil(cycle/52) - 1`); under-5 = BirthYear > 2037 = 13 rows.
Stamp map used: Y3C n = cycle 104 + n (C119 = Y3C15, C120 = Y3C16).

## Verdict table

| # | Verdict | Where |
|---|---|---|
| 5b | CONFIRMED | `phase05-citizens/migrationTrackingEngine.js:420-471` (write 459, log 464) |
| 6 | CONFIRMED (rent path has no age check; hood note correct) | `migrationTrackingEngine.js:224-256` (age-free emit at `:252-254`); `utilities/citizenDialMap.js:596,600-625`; `runNeighborhoodEngine.js:711` before `:746-748` |
| 8 | CONFIRMED (agy's function names `runFameAndTierLadder_` / `decayAttentionAndTier_` do not exist; the code is `applyTierLadderState_` and `decayMediaAttention_`) | `processAdvancementIntake.js:749-807`, `:1795-1815`, `:1860`, `:1950-1992` |
| 9 | CONFIRMED (two non-`appendBondLifeLine_` writes exist, both on freshly minted adult spouse rows) | `bondEngine.js:2264`; `:2951`, `:3163` |
| 10 | PARTLY | `compressLifeHistory.js:723-735, 784, 1970`; live: all 13 under-5 already folded past their birth |
| 11 | CONFIRMED (mechanism); the double/skip result depends on the unwritten Part C structure | `compressLifeHistory.js:751-831, 910-917` |
| 12 | PARTLY — the fold of unstamped legacy lines is real for 2 live under-5 rows (Tunde Nguyen, Amina Pilgrim: 21 lines, one timestamp-era line each); the other 11 hold 1-13 lines and fold nothing | `compressLifeHistory.js:703-711, 833-838, 902-904`; `:1897-1909` |
| 13 | CONFIRMED (mechanism) | `compressLifeHistory.js:1920-1970` |
| 14 | CONFIRMED | `compressLifeHistory.js:526, 655-669`; `scripts/dialMoves.test.js:39, 64, 77` |
| 15 | PARTLY — compare/label mechanism confirmed; "seeded `dialDirectShare = 0`" is the code seed, live World_Config is 0.25 (and `dialLineScale` 2) | `compressLifeHistory.js:326, 359-406`; `:298` |
| 16 | CONFIRMED (mechanism) | `citizenDialMap.js:252-256`; `compressLifeHistory.js:1654-1674`; `applyGameNightMoments.js:618-625` |
| 17 | CONFIRMED (mechanism); live: 0 of the 13 lack `base.fandom` | `citizenMemory.js:80-89, 317-337`; `compressLifeHistory.js:722` |
| 18 | CONFIRMED (the arithmetic is right; the double-scale case needs a collector that reads post-scaled deltas) | `citizenMemory.js:99-112, 120-127` |
| 19 | CONFIRMED (no Status filter); live ledger holds 0 Deceased/Inactive/Traded/Pending rows today | `compressLifeHistory.js:671-675` |
| 20 | CONFIRMED | `citizenMemory.js:157-163, 217-232` |
| 21 | CONFIRMED | `runRelationshipEngine.js:414, 552`; `runNeighborhoodEngine.js:614, 697`; `phase04-events/generateGenericCitizenMicroEvent.js:576`; plus `generateCitizensEvents.js:3633-3634`, `bondEngine.js:571-578` |
| 22 | CONFIRMED (idiom; seed location) | `utilities/archiveCitizenExits.js:57-59`; `compressLifeHistory.js:307`; `phase01-config/engine94SheetContract.js:539, 888`; `godWorldEngine2.js:595-610` |
| 23 | PARTLY — the bond mechanism is exactly as described (yes: with the child out of the active set and no shared moment, the family bond fades, flips dormant, and the parent is written "had not really talked to <child>"); the decay is not new: the same fade and the same line run today and the live under-5 family bonds are already low | `bondEngine.js:719-736, 807-844, 996-1028, 2242-2299` |
| 24 | CONFIRMED for the two readers spot-checked (wake pool, youth engine); the other three (spotlight / anti-inert, contract seeds, citizen cards / coverage report) were not opened, except that the minor skip at `generateCitizensEvents.js:3766` comes before the anti-inert gate at `:3905-3909` | `scripts/citizen-wake.js:90, 281-282`; `runYouthEngine.js:43, 518, 643, 703-706, 734` |
| 25 | CONFIRMED | `generationalWealthEngine.js:3305-4100` (no LifeHistory_Log queue; cell writes at `:3438-3444, 3917-3926, 3985-3991`) |
| 26 | CONFIRMED (mood-only move yields no row); live config makes base move at the carry sizes that matter | `compressLifeHistory.js:373-406` |
| 27, 28 | not checked (proof lists; out of scope per the brief) | |

---

## 5 (second half) — `processSettledInCheck_` — CONFIRMED

`phase05-citizens/migrationTrackingEngine.js:420-471`. Loops every row; the only filters are Status active/unemployed, `MigratedCycle` exactly 10 cycles back, hood still equal to the recorded destination, a trajectory on the hood. No BirthYear read anywhere in the function.

```
:435  if (!/^(active|unemployed)$/.test(... Status ...)) continue;
:436  var migCycle = Number(row[iMigCycle]) || 0;
:437  if (migCycle <= 0 || (cycle - migCycle) !== SETTLED_IN_CYCLES) continue;
:459  row[iLife] = (row[iLife] ? row[iLife] + '\n' : '') + stamp + ' — ' + line;
:464  if (vPop && vm) queueAppendIntent_(ctx, 'LifeHistory_Log', [...], 'engine.384 settled-in verdict', 'citizens', 5);
```
It reaches a child because the relocation loop stamps `MigratedCycle` on every member row (`:853-854`). Live: POP-01114 Marcus Skenes (born 2042, age 0) carries `Y3C14 — [Home-Composure-Up-S] ten weeks in Lake Merritt — the move worked`.

## 6 — rent pressure path — CONFIRMED; hood-order note CONFIRMED

`migrationTrackingEngine.js:224-256`: loop over every ledger row; skips only deceased/traded; for any row whose household is a renter (`hInfo.housingType !== 'owned' && hInfo.rent > 0`), unbuffered, burden over the bar:
```
:224  for (var r = 0; r < simRows.length; r++) {
:227    if (status === 'deceased' || status === 'traded') continue;
:252    if (rentBurden > pressureBar_(ctx, 'dialFrictionRentBurden')) {
:254      emitPressureTag_(ctx, row, iLifeP, String(row[iPopP] || ''), 'rent', pressureText_('rent', cycle + r), { hood: neighborhood });
```
`utilities/citizenDialMap.js:600-625` `emitPressureTag_` has no age read. It writes the DialState pressure record (`:596` `row[iDS] = JSON.stringify(ds)` inside `pressureRunFromState_`), the cell line (`:616` `row[iLife] = row[iLife] ? row[iLife] + '\n' + line : line;`) and the log row (`:620` `queueAppendIntent_(ctx, 'LifeHistory_Log', ...)`). Tag is Friction first, then Strain (ongoing), per cause.
Live state: World_Config `dialFrictionRentBurden` = 50. The 7 renter households holding an under-5 child come out at roughly 5-36% burden (member Income sum from the dump vs Household_Ledger MonthlyRent; approximate), so none crosses the bar now; no under-5 row has a `pressure.rent` record. The path would write on a child the week a renter household crossed the bar.

Hood note: `runNeighborhoodEngine.js:711` `var tintTag = emitPressureTag_(ctx, row, iLife, ..., 'hood', ...)` sits inside `if (rng() < driftChance)` (`:614`) and ahead of the regular line (`:746` `var line = ...`, `:748` `row[iLife] = ...`); on a tag it does `continue` (`:719`) so the regular line is skipped. The loop head with the Status gate is `:508-525`. Live evidence the hood path already lands on under-5 rows: POP-01004 Tunde Nguyen (`Y3C10 — [Friction] the for-rent signs outnumbered...`), POP-01016 Amina Pilgrim (`Y3C11 — [Friction]`), POP-01123 Ravi Reed (`Y3C10 — [Friction] heard the rent talk on the block turn sharp`), each with `DialState.pressure.hood`. (These are C114-C115, older than the plan's C119-C120 window, so the plan's count of 2 per writer does not include them.)

## 8 — `processAdvancementIntake.js` media / fame / decay — CONFIRMED

No age read in `processMediaUsage_` (`:440`), the fame loop and the tier climb (both inside `applyTierLadderState_`, `:1783`; fame `:1795-1815`, `[Media] Updated to Tier` write `:1860-1875`) or decay (`decayMediaAttention_`, `:1893`; demotion line `:1979`). The names in agy's finding are not in the file (grep returns nothing). The only BirthYear reads in the file are for intake rows (`:910, 960, 1136-1138` income, `:1253-1264`, `:1323-1325`, `:1345`). Gates seen: Status (`'deceased'` only on the media-seen line, `:775`; active/unemployed on fame, `:1799`; deceased/traded/pending/inactive on decay, `:1954`) and UsageCount > 0.
```
:757  ' — [Media-Composure-Down-M] Named in a hard light ...'   (hard light)
:775  if (... === 'deceased') { ...no media line }  else if ... { MEDIA_SEEN_TAG_ 'Media-Sociability-Up-S' line, :787-792 }
:1809 var fline = fstamp + ' — [Fame] Assumed fame — ...';  frow[iLife] = ...
:1860 var line = stamp + ' — [Media] Updated to Tier ' + target + ...;  row[iLife] = (row[iLife] ? ...) + line;   (tier climb, UsageCount >= TIER_BAR[3])
:1979 var demLine = ... + " — [Media-Sociability-Down-M] The spotlight moved on ..."
```
Reachability: needs a Citizen_Media_Usage row naming the child (or UsageCount > 0). Live: the 13 have UsageCount 0 or blank.

## 9 — all bondEngine life-line writes through `appendBondLifeLine_` — CONFIRMED

Every write to an existing ledger row's LifeHistory in `bondEngine.js` goes through `appendBondLifeLine_` (`:2264-2299`; 14 call sites: `:1223, 1264, 2097, 2098, 2260 (noteBondConnectionShift_), 2514, 2515, 2615, 2616, 2782, 2783, 3026, 3252, 3253`). Only other LifeHistory writes in the file: `setC('LifeHistory', ...)` at `:2951` and `:3163`, which set the cell of a freshly minted adult spouse row (`ctx.ledger.rows.push(newRow)` follows); `:2268` and `:2522` read. The function also queues the LifeHistory_Log row (`:2288-2297`), so one guard there covers cell and log.

## 10 — `folded` watermark — PARTLY

Mechanism as described. `newEntries` = stamped entries newer than the watermark:
```
:723  var foldedMark = (parsedDial && parsedDial.folded > 0) ? parsedDial.folded : 0;
:735  if (neC != null && neC > 0 && neC > foldedMark && entries[ne].tag !== 'CareerState' && ...) newEntries.push(entries[ne]);
:784  if (c && foldedMark) c.folded = foldedMark;
:1970 c.folded = lastCycle;          // only foldNewEntries_ advances it (`:1920`)
```
`[Birth]` maps to `{ family: 10, warmth: 4 }` (`citizenDialMap.js:106`). So any path that skips `foldNewEntries_` for an under-5 row and does not advance `c.folded` leaves its stamped lines (Birth included) to fold on the first normal pass. The plan section says nothing about the watermark.
Not as described for today's data: all 13 live under-5 rows already carry `folded` at or past their birth cycle (births C106-C117; `folded` 113-120), so their `[Birth]` has folded already (e.g. Theo Bautista born Y3C9 = C113, folded 113; Zora Whitfield born C106, folded 120). The retro-fold hazard concerns births after the build and any pass that holds the watermark back.

## 11 — Pass 1 / Pass 2 double or skipped settle — CONFIRMED (mechanism)

Existing single pass, `compressLifeHistory.js`:
```
:756  var dialRmwNeeded = compressEligible || newEntries.length || moodPending || pending.length || biasPending.length || !!wearMode || fandomSeedDue;
:757  var c = dialRmwNeeded ? deserialize_(parsedDial) : null;
:795  if (dialRmwNeeded) { settleCycle_(c); settled++; }
:722  var fandomSeedDue = !existingDialState;          // blank DialState only
:768  var inherited = inheritFandom_(row, ...);        // inside `if (c && fandomSeedDue)` :761
```
`settleCycle_` runs once per RMW row (flags: compressEligible, newEntries, moodPending, reflections, bias, wear, fandomSeedDue). Grief (`griefPending` / `griefNeedsMaintenance`) is in the skip test (`:751`) but NOT in `dialRmwNeeded`; it runs at `:824-831` and stamps at `:911-917`. `buildFandomDonors_` runs once before the loop (`:666`). A row that a second pass also visits would take `settleCycle_` twice (mood × 0.8 each; fandom 0.9, `citizenMemory.js:37-40`); a row removed from the first pass and not visited in the second would be settled never. Which of these happens depends on the second-pass structure, which the plan does not specify.

## 12 — `compressEligible` on under-5 rows — PARTLY

```
:703  var compressEligible = !!lifeHistory;   (+ cadence guard :704-709)
:711  if (compressEligible && eventEntries.length < 3) compressEligible = false;
:833-838 if (compressEligible) { ... foldAgedOutEntries_(c, entries, KEEP_RAW_ENTRIES, regs, true); }
:904  row[iTraitProfile] = formatDialFace_(c, eventEntries, cycle);   // inside `if (compressEligible)` :902
```
`foldAgedOutEntries_` (`:1897-1909`) returns 0 when the row has 20 or fewer lines (`if (filtered.length <= keepCount) return 0`) and, with `unstampedOnly = true`, skips every stamped line even beyond that. Counted from the live dump (`live-Simulation_Ledger.json`), lines in `LifeHistory` per under-5 row (stamped / unstamped): Jasper Whitfield 11 (10/1), Omar Toto 13 (12/1), Tunde Nguyen 21 (20/1), Layla Scott 10 (9/1), Amina Pilgrim 21 (20/1), Zora Whitfield 7 (7/0), Marcus Skenes 2, Ravi Reed 3, Rosa Zhou 5, Theo Bautista 1, Mateo Salcedo 4, Sofia Nair 1, Ravi Cerrano 2 (all stamped). The one unstamped line on each of the five older children is a timestamp-era line at index 0 (`2026-06-20 23:35 — [...]`). So: 11 of 13 rows hold 20 lines or fewer and fold nothing; Tunde Nguyen and Amina Pilgrim hold 21, with the legacy line at index 0, and `compressEligible` is true for them at the next cadence (TraitProfile `Updated:c116` + `MIN_CYCLES_BETWEEN_COMPRESS` 5 = C121), when `foldAgedOutEntries_` folds that one legacy line. `compressEligible` needs 3 or more event entries: 9 of 13 rows have it; Marcus Skenes, Theo Bautista, Sofia Nair and Ravi Cerrano (1-2 lines) do not, and their TraitProfile cells are blank today. The TraitProfile face is written only under `compressEligible` (`:902-904`), so a pass that skips `compressEligible` leaves it unwritten.

## 13 — lineScale / directShare and catch-up lines — CONFIRMED (mechanism)

`foldNewEntries_` `:1920-1970`: nets per cycle into `byCycle[e.cycle]` from every entry in `newEntries` (not only this cycle's); catch-up gap settles `:1941-1946`; trailing settle `:1962-1968`; the scale block works on a fresh object:
```
:1950 if (lineScale !== 1 || directShare > 0) {
:1953   var scaled = netFx[nd] * lineScale;
:1954   if (directShare > 0 && c.base[nd] != null) c.base[nd] = clamp100_(c.base[nd] + roomScaled_(current_(c, nd), scaled * directShare));
:1955   rest[nd] = scaled * (1 - directShare);
:1958   netFx = rest;  }   then applyCycleEffects_(c, netFx)
```
`byCycle[cy]` itself stays raw (unscaled); only the local `netFx`/`rest` is scaled. So a collector fed the raw `byCycle` nets, then run through this same path, is scaled once; one fed `rest`, or one fed the child's own post-fold DialState deltas, would be scaled twice. `newEntries` includes any line with cycle above the watermark, so catch-up lines are in it (the `e.cycle === cycle` filter the finding asks for does not exist).

## 14 — column lookups — CONFIRMED

`idx()` is `header.indexOf(n)` (`:526`, -1 when the column is absent). `wearCols` is built only when `wearRate > 0` (`:655-657`). BirthYear and HouseholdId indexes are taken unconditionally in `fandomIdx` (`:664-665`: `iHousehold: idx('HouseholdId')` ... `iBirthYear: idx('BirthYear')`), so they exist regardless of wearRate. Live World_Config `integrityWearRate` = 1, so `wearCols` is non-null live; in `dialMoves.test.js` `HEADERS = ['POPID','Name','LifeHistory','TraitProfile','DialState']` (`:39`), `ctx.config` set only `if (opts.config)` (`:64`), so wearRate stays 0 and BirthYear/HouseholdId/Status are -1.
Convention for a missing BirthYear in this file: `conductCohortRow_` `:1540-1541` `if (birthYear > 0 && (simYear - birthYear) < 18) return false` (missing = not minor, i.e. in the adult cohort); `arrivalStartDials_` `:1614-1617` `if (!(by > 1900) || !(simYear > 0)) return null` (missing = no age start).

## 15 — `buildDialMoves_` — PARTLY

Confirmed: it compares base only, against the open-of-Cycle copy, with a 0.05 floor, and `mood` appears only as the last "Felt" column of a row that already passed:
```
:326  var DIAL_MOVE_MIN = 0.05;
:373  var from = copyDialBase_(openDs && openDs.base), to = copyDialBase_(nowDs.base);
:383  var change = to[d] - from[d];
:384  if (Math.abs(change) < DIAL_MOVE_MIN) continue;
:394  if (label === 'lines' && kinds[pop] && kinds[pop][d]) {  ...part += ' (' + ks.join(', ') + ')';
:406  round1_(clamp100_(to[d] + mood)), parts.join('; ')]);
```
`applyEvent_` (`citizenMemory.js:120-141`) moves `c.mood` and touches base only on a 3-in-a-row streak, or via the `directShare` branch in the fold. The kinds in parentheses print for the 'lines' label only; a `noteDialStep_(..., 'household', ...)` label prints as `household +0.8` (`:390-393`).
Not as described: "seeded `dialDirectShare = 0` (`:298`)" is the in-code seed (`DIAL_TUNING_KEYS` `:298`; `ENGINE349_CONFIG_SEEDS` in `engine94SheetContract.js:541`). Live World_Config: `dialDirectShare` = 0.25, `dialLineScale` = 2 (the cells' own descriptions are the seed texts). At those values a carried nudge n puts `roomScaled_(current, 2·n·0.25)` straight on base, so a Dial_Moves row appears once that is 0.05 or more (n about 0.1 at mid-range); the rest (`2·n·0.75`) is mood and shows in no row.

## 16 — fandom mean and `c.fan` — CONFIRMED (mechanism)

- The fold nudges are team-blind: `Sports-Win +2, -Loss -2, -LosingWeek -1, -Run +4, -Title +6` (`citizenDialMap.js:252-256` region), applied through `nudgesForEvent_` by tag only.
- `inheritFandom_` (`compressLifeHistory.js:1654-1674`) returns `{ v: 50, t: null }` with no donor at 60 or above; `c.fan` is set only `if (inherited.t)` (`:780`). Donors are base fans >= 60 (`buildFandomDonors_` `:1591-1604`).
- `applyGameNightMoments.js:618-621`: `if (ds && ds.base && ds.base.fandom >= 60) { var fan = ds.fan || 'as'; ...` — a row at or over 60 with no team is an A's fan.
Live: POP-01004 Tunde Nguyen `base.fandom` 55, no `fan`; POP-01123 Ravi Reed 65, `fan: 'as'`; the other 11 at 50, no `fan`.

## 17 — older DialState without `fandom` — CONFIRMED (mechanism); no live under-5 row is in that state

`newCitizen_` (`citizenMemory.js:80-89`) sets any dial missing from `obj.base` to `MIDPOINT` (50); `deserialize_` (`:317-337`) calls it. `fandomSeedDue = !existingDialState` (`compressLifeHistory.js:722`) is true only for an empty cell, so a non-empty DialState lacking fandom reads 50 and `inheritFandom_` never runs for it (the code comment at `:716-721` says the same). Live: all 13 under-5 DialState cells have `base.fandom`.

## 18 — `roomScaled_` — CONFIRMED (arithmetic)

`citizenMemory.js:99-112`: `r = min(room/50, 1)`, `eff = delta * r`, capped at 95% of the room. `applyEvent_` applies it to the pushed delta at `:126` (`c.mood[d] += roomScaled_(current_(c, d), delta)`). 90 with +5 gives +1.0; 50 with +5 gives +5.0. The fold's `netFx` is raw (pre-room), and the scaling happens inside `applyEvent_` and in the directShare branch (`compressLifeHistory.js:1954`), so a raw collector is scaled once by the child's own position; a collector reading a parent's already-moved deltas would be scaled twice.

## 19 — non-living rows in the 5+ denominator — CONFIRMED (no filter); not live today

The row loop (`compressLifeHistory.js:671-675`) reads only `POPID`; `Status` is read nowhere in the fold except by `conductCohortRow_` for wear (`:656`, `:1533`). Citizen exits leave the ledger at Phase 11 (`godWorldEngine2.js:1002`, `archiveCitizenExits_`) — after Phase 9 compress (`:931`) — and only for deceased/traded (`archiveCitizenExits.js` `CITIZEN_ARCHIVE_REASON_BY_STATUS`). So a citizen who died this Cycle is still a Deceased row at Phase 9; Inactive/Pending never archive. Live ledger status counts (2026-12-17): Active 1037, Retired 43, hospitalized 1, injured 1 — none of Deceased/Inactive/Traded/Pending. World_Config `citizenArchiveEnabled` = 1. Household make-up of the 13: 12 households have exactly one 5+ member, 1 (HH-0102-F053) has two; POP-00125 (parent of POP-01114) is Retired.

## 20 — `settleCycle_` floor and streak reset — CONFIRMED

```
citizenMemory.js:217-232  mood *= 0.8 (fandom 0.9); if (mood !== 0) { room = min((pole distance)/50, 1); if (Math.abs(mood) < 0.5 * room) mood = 0; }
citizenMemory.js:157-163  applyCycleEffects_: if (c.mood[d] === 0 || sign differs) c.streak[d] = 0;
citizenDialMap.js:374     var BAND_DELTA = { S: 1, M: 2, L: 4 };
```
A lone S line over a 3-member 5+ household = mean 0.333: 0.333 × 0.8 = 0.267 < 0.5 at mid-room, so mood zeroes and the next push starts at streak 1. At live config (lineScale 2, directShare 0.25): scaled 0.667, direct 0.167 to base at once, mood part 0.5, next settle 0.4 < 0.5, zeroed.

## 21 — shared `ctx.rng` consumed per citizen — CONFIRMED

`ctx.rng` is one stream per Cycle (`utilities/cycleModes.js:208`, `initializeSeededRng_`); `safeRand_(ctx)` returns it (`utilities/safeRand.js:28-30`).
- `runRelationshipEngine.js:136` `var rng = safeRand_(ctx)`; `:414` one draw for the start row; per eligible citizen `:552 if (rng() < driftChance)`, then further draws `:559-583`; `:605` and `:620` push the citizen into `S.cycleActiveCitizens` on a hit; `:418 if (globalEvents >= LIMIT) break;` at the loop head, so lines written also change where the walk stops.
- `runNeighborhoodEngine.js:308` `var rng = safeRand_(ctx)`; per eligible citizen `:614 if (rng() < driftChance)`, `:697 var picked = eventPool[Math.floor(rng() * ...)]`.
- `generateGenericCitizenMicroEvent.js:54-61` `rng = ctx.rng`, `hit(p) = roll() < p`; per eligible citizen `:576 if (!hit(chance)) continue;` (the thin-history boost at `:537-542` multiplies chance by 5 / 3 / 1.5 for 0-2 / 3-5 / 6-10 lines, cap 0.12).
- `generateCitizensEvents.js:858-860` `roll()` = `rng()`; household moment: `:3633 if (hhIdx.length < 2) continue;` then `:3634 var hhRoll = roll();` per household with two or more present members. The main loop skips minors before any draw (`:3766 if (isMinor) { minorsSkipped++; continue; }`), so minors consume none there today. 12 of the 13 live under-5 households have exactly two members.
- `bondEngine.js:571-578` the active-pool shuffle draws `shuffleRng()` once per pool entry.
A row skipped ahead of its draw removes that draw and shifts every later draw in the Cycle.

## 22 — how switches are read; where keys are seeded — CONFIRMED

Idiom: `Number(ctx && ctx.config && ctx.config.<key>) === 1` — `utilities/archiveCitizenExits.js:57-59` (`citizenArchiveEnabled_`); `lib/civicMolds.js:45` `on: Number(cfg.civicMotionsOn) === 1`. A missing key gives `Number(undefined)` = NaN, not 1, so it reads off and does not throw. Dial reads use `var raw = ctx && ctx.config ? ctx.config[spec[0]] : undefined; ... if (raw === undefined) continue;` (`compressLifeHistory.js:307-309`), with the seed value standing in.
Seeding: self-arming `ensureEngineNNNConfig_(ss)` functions called from `phase01-config/godWorldEngine2.js:595-610`, each over a seed array in `phase01-config/engine94SheetContract.js`, rows `[key, seed, description, min, max, integerOnly]`: `ENGINE349_CONFIG_SEEDS` `:539` (dial keys), a 0/1 switch example `['civicMotionsOn', 0, ..., 0, 1, true]` at `:888`. `citizenArchiveEnabled` is the exception: it is seeded by `scripts/ensureCitizenArchive.js:55` (append 0), not by `engine94SheetContract.js`.

## 23 — active set, bond fade, dormant flip — PARTLY (CRITICAL finding: mechanism right, causation not new)

**How the active set is built.** `S.cycleActiveCitizens` (POPIDs) has these writers in `phase*/ utilities/ lib/ scripts/ dashboard/`:
1. `runRelationshipEngine.js:605` and `:620` — a Tier 3/4 ENGINE non-UNI/MED/CIV citizen whose `rng() < driftChance` roll hits (base 0.02 plus increments, cap 0.15, `:547`) is pushed whether or not a line is written (`:605` is the no-line branch). No age check anywhere in that loop.
2. `generateCitizensEvents.js:3667` — the household shared moment writes the line to every present member and adds each to `activeSetObj` (`hmPop`); minors included. Chance per household with 2+ present members: `HH_QUIET_CHANCE 0.012 + HH_CRISIS_CHANCE 0.0025` (`:3599-3600`).
3. `generateCitizensEvents.js:5183-5184` — the main loop's `emittedAny`; minors never get here (`:3766` skips them first). `:3500` mirror twin: explicitly not added if under 18 (`if (!(oBy > 1900 && simYear - oBy < 18)) activeSetObj[...] = true`). `:942-947` unions what runRelationshipEngine pushed; `:3685`, `:5279` re-publish.
4. `bondEngine.js:393-445` fallback fill, only if the array is empty.
Phase order (`godWorldEngine2.js`): Relationships `:744` → Youth `:761` → CitizenEvents `:768` → Bonds `:778`. `runYouthEngine.js` never writes the set.
`ensureBondEngineData_` (`bondEngine.js:551-566`) turns it into `ctx._bondActivePool` (resolved names, care-group citizens dropped), shuffled (`:571-578`). `updateExistingBonds_` keys `activeCitizens` under both names and POPIDs (`:719-735`).
Pool admission, read this time: `ctx._bondNameLookup` is built from every ledger row except Deceased / Inactive / Traded / Pending that has a First + Last (`bondEngine.js:451-510`, entry at `:492`; no age test); `ctx._bondIdToName` maps POPID to that name (`:505`); `resolveCitizenName_` (`:214-231`) turns a pushed POPID into the name through it; a name enters `_bondActivePool` only if it is in the lookup (`:551-562`), and the only other drop is a care-group Status (`:558-559`). All 13 under-5 rows are Active with names, so a pushed under-5 is admitted. Bond rows hold POPIDs and `activeCitizens` is keyed under both shapes (`:730-735`).
So today an under-5 enters the active set only by (a) a `runRelationshipEngine.js` drift hit — per week base 0.02 plus increments, capped 0.15 (`:547`), times the citizen's sociability band; Tier 3/4 ENGINE non-UNI/MED/CIV, and all 13 under-5 rows are Tier 4 ENGINE with UNI/MED/CIV not 'yes' — or (b) its household drawing a shared moment (0.0145 a week per household with 2+ present members, `:3599-3600`). No weekly rate was computed beyond these bounds. Live proof path (a) reaches under-5 rows: POP-01197 Rosa Zhou and POP-01225 Mateo Salcedo (both born 2042) each hold `Y3C15 — [Relationship-Sociability-Up-S] connected with new people as spring began`.

**What a bond does when a party is not active** (`updateExistingBonds_`):
```
:807-808  var aActive = activeCitizens[bond.citizenA] || false;  var bActive = activeCitizens[bond.citizenB] || false;
:809      if (aActive && bActive) { ... :839 else if (bond.bondType === BOND_TYPES.FAMILY) { intensity += bondDial_('bondWeeklyUpkeep') * bondWarmthFactor_(...) } }
:996      var momentHolds = hadMoment && !(rivalry/tension/sports-rival);
:1002     if (!(aActive && bActive) && !momentHolds && !offRecordHeld397) {
:1003       var fadeRate = (aActive || bActive) ? bondDial_('bondFadeOneAbsent') : bondDial_('bondFadeBothAbsent');
:1004       intensity -= fadeRate * (2 - bondWarmthFactor_(ctx, bond.citizenA, bond.citizenB)); }
:1022     if (intensity <= 1 && bond.status === BOND_STATUS.ACTIVE) { bond.status = BOND_STATUS.DORMANT;
:1024       noteBondConnectionShift_(ctx, bond, 'ConnectionWithdrawn', currentCycle); }
:1025     else if (intensity >= 3 && bond.status === BOND_STATUS.DORMANT) { ... 'ConnectionMaintained' }
```
Live World_Config: `bondFadeOneAbsent` 0.5, `bondFadeBothAbsent` 0.7, `bondWeeklyUpkeep` 0.15, `bondMomentStepFamily` 0.1. Warmth factor = `1 + 0.125 × (average of the two citizens' warmth positions, -2..+2)` (`bondEngine.js:2358-2371`), so 0.75-1.25; fade = rate × (2 − factor): 0.375-0.625 a week with one party absent, 0.525-0.875 with both absent (0.5 each at a neutral pair). Fade is the same whichever one of the two is the absent one.
- Exemptions: none for family bonds or for same-household pairs. The only holds are `momentHolds` (the pair had a shared moment this Cycle: `S.sharedMoments`, built from a line that names its person, `generateCitizensEvents.js:5169`; family step +0.1, no fade that week) and `offRecordHeld397` (a romantic bond to a `GC:` partner).
- `noteBondConnectionShift_` (`:2242-2262`) writes on BOTH parties — `var pair = [[a, b, bId], [b, a, aId]]` (`:2253`) — `had not really talked to <other> in a while` on each, via `appendBondLifeLine_`. So the parent is written the line naming the child, and the child is written the line naming the parent. This already happens now: live POP-00644 Rafael Pilgrim (`Y3C15 — [ConnectionWithdrawn] had not really talked to Amina Pilgrim in a while`) and POP-01016 Amina Pilgrim (`... had not really talked to Rafael Pilgrim ...`); also POP-00833 Kasumi Verma / Amina (friendship), POP-00171 Sofia Jordan / POP-01004 Tunde Nguyen (friendship).
- `bondsFromSharedMoments_` (`:653`) refuses to make a bond for a minor, and "parent and child" is never made from a moment.

**Live under-5 bonds** (`live-Relationship_Bonds.json`, 880 bonds; 5 of the 13 under-5 have any; the 8 born 2042 have none). 11 bonds:

| Bond | Child (born) | Other party | Type | Intensity | Status | Created / LastUpdate |
|---|---|---|---|---|---|---|
| BOND-6F294929 | POP-01016 Amina Pilgrim (2039) | POP-00644 Rafael Pilgrim (2007, her ParentIds) | family | 0.40 | dormant | 102 / 119 |
| BOND-3C5AD2D2 | POP-01011 Layla Scott (2039) | POP-00665 Art Scott (1987, parent) | family | 3.89 | active | 102 / 106 |
| BOND-9D71553B | POP-01004 Tunde Nguyen (2040) | POP-00685 Eliza Nguyen (1987, parent) | family | 1.86 | active | 102 / 102 |
| BOND-E4D9173C | POP-00997 Omar Toto (2039) | POP-00697 Declan Toto (2002, parent) | family | 2.73 | active | 102 / 102 |
| BOND-10574FA9 | POP-00979 Jasper Whitfield (2038) | POP-00732 Deon Whitfield (1988, parent) | family | 1.32 | active | 102 / 118 |
| BOND-14A3382B | POP-01016 Amina Pilgrim | POP-00833 Kasumi Verma (2001) | friendship | 0.21 | dormant | 102 / 119 |
| BOND-97183BF9 | POP-00997 Omar Toto | POP-00999 Yuna Ramas (2033) | friendship | 1.54 | active | 102 / 116 |
| BOND-33D2D740 | POP-01011 Layla Scott | POP-00037 Brenda Okoro (1987) | friendship | 3.08 | active | 102 / 117 |
| BOND-198C013A | POP-01016 Amina Pilgrim | POP-01043 Mei Renteria (2002) | professional | 1.40 | active | 103 / 113 |
| BOND-999D4F41 | POP-00979 Jasper Whitfield | POP-00501 Denise Carter (1991) | friendship | 3.71 | active | 103 / 117 |
| BOND-BAE01D2B | POP-01004 Tunde Nguyen | POP-00171 Sofia Jordan (1990) | friendship | 0.10 | dormant | 103 / 119 |

Counts: family 5 (4 active, 1 dormant); friendship 5 (2 dormant: Kasumi Verma 0.21, Sofia Jordan 0.10; 3 active: Yuna Ramas, Brenda Okoro, Denise Carter); professional 1 (active). By status: dormant 3, active 8. All 11 are origin household or neighbor/random seed rows from C102-C103; none is newer.
Context from the same dump (family bonds, other party's age band): adult-adult 37 bonds, mean intensity 8.66, 0 dormant; one party aged 5-17: 38 bonds, mean 2.38, 8 dormant, 24 at or under 3; one party under 5: 5 bonds, mean 2.04, 1 dormant, 4 at or under 3.

**Plain answer.** Yes: if an under-5 child is never in the active set and no shared moment names the pair that week, the parent-child family bond loses 0.375-0.625 a week (one party absent), flips to DORMANT at 1 or below, and `noteBondConnectionShift_` writes "had not really talked to <child> in a while" on the parent (and "... <parent> ..." on the child). There is no family or household exemption. That is also what the code does now: under-5 children reach the active set only by the two low-chance routes above, and the live family bonds show it — of the 5 under-5 parent bonds, four are active at 1.32 to 3.89 and one went dormant (0.40) at C119 with the line written on both rows, against a mean of 8.66 for adult-adult family bonds. The 5-17 family bonds look the same (mean 2.38), which fits minors being outside the main loop's route into the active set (`generateCitizensEvents.js:3766`); the dump does not show the cause, only the shape. So removing the child from the rel-engine and household-moment routes takes away the few weeks it was in, but does not start the decay; the same weekly fade and the same line already run today. Whether the parent's bond with the child holds depends on the parent drawing a child line (a shared moment) that week, which Part B leaves in place.

## 24 — "safe" readers — CONFIRMED for the two checked (wake pool, youth engine)

- `scripts/citizen-wake.js:90` `const MIN_WAKE_AGE = 7;` `:281-282` `ledgerPool.filter((p) => typeof p.age === 'number' && p.age < MIN_WAKE_AGE && p.popId !== forced)` (unknown age stays in; `--pop` forced bypasses); `buildPool({ shapedMin: 0, lifeMinChars: 0 })` (`:279`) and `lib/wakePerception.js:819` `if (life.length < lifeMinChars && ...)` never trips at 0, so no lines are required.
- `phase05-citizens/runYouthEngine.js:43 MIN_AGE: 5`; `:518 if (ty.age < MIN_AGE || ty.age > 17) continue;`; `:681, 703-706` age from `currentYear - BirthYear`; `:643, 734` age gates. The file reads LifeHistory nowhere to choose or shape a youth line; it only writes (`recordYouthLifeHistory_` `:1191-1233`).

## 25 — `updateHeritage_` writes the cell without a LifeHistory_Log row — CONFIRMED

`generationalWealthEngine.js:3305-~4100`: no `LifeHistory_Log` anywhere in the function; its only `queueAppendIntent_` calls are `'Business_Ledger'` (`:3887`) and `'Cultural_Ledger'` (`:4014`). Cell writes: `:3438-3444` (founding, every `memberRows` row), `:3917-3926` (`lifeAll_`, living members), `:3985-3991` (rise). `living()` (`:3331`) is `Status !== 'deceased'`; no age gate (the `< 18` gates at `:441, 2009, 2286, 2441, 2567, 2718, 2841, 2948, 3073` are in other functions; the `iBirth` read at `:3417` only orders founders).

## 26 — mood-only move produces no Dial_Moves row — CONFIRMED

See 15: row emitted only when `Math.abs(to[d] - from[d]) >= 0.05` on base (`compressLifeHistory.js:373-384`). A move that lands in `mood` only (streak under 3, `directShare` 0) writes nothing. At live config (`dialDirectShare` 0.25, `dialLineScale` 2) part of every carried nudge goes to base immediately, sized by the child's own `roomScaled_(current_(c, d), ...)` (`:1954`), so the child's base change is not the arithmetic mean of members' base changes whenever their `current_` differ (plus each member's own hardening and reflections).
