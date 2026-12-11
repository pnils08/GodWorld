---
title: engine.391 Scandal Lead → Celeste Tran (b30a75fac) — Diff Review
created: 2026-12-10
type: review
lane: agy
verdict: SHIP
sources:
  - docs/for-claude-review/2026-12-10-rb-brief-agy-e391-celeste-scandal-diff.md
  - commit b30a75fac (scripts/buildTrendsSlice.js, scripts/beatSlices.test.js)
  - scripts/beatSliceKit.js
  - phase07-evening-media/citizenScandal.js
  - phase07-evening-media/storyHook.js
  - phase08-v3-chicago/v3StoryHookWriter.js
  - phase07-evening-media/mediaRoomIntake.js
---

# Adversarial Diff Review — engine.391 Scandal Lead → Celeste Tran (`b30a75fac`)

**Verdict: SHIP** (one minor non-blocking cap-ordering note, F1)

Ran `node scripts/beatSlices.test.js` — **PASS**. All five attack points hold at the line; the only edge case is `PEOPLE_CAP = 40` tail-position starvation on a busy week (F1).

---

## Findings

### F1 (Minor / non-blocking) — Scandal `add(pop, ...)` runs last, after up to ~40 people already fill `PEOPLE_CAP = 40`

- **Where:** `scripts/buildTrendsSlice.js:47, 245-254` and `scripts/beatSliceKit.js:502`
- **Breaking input:** A busy Cycle where `talkedAbout` (up to 3) + `who watched what` (up to ~6) + `UNDOCKED audience` (up to 12) + `game-night-texture` (up to 8) + `shared` (up to 8) + `pulse` (up to 3) reach 40 distinct citizens before line 245. (On live C119, `SEAT.build(119)` already has **35 / 40** people before line 245, leaving only 5 slots.)
- **Wrong output:** `K.personAdder` (`beatSliceKit.js:502`) hits `people.length >= cap` and returns `false`; the scandal fact still lands in `facts` (`factCap: Math.max(12, facts.length)`), but the scandal citizen is silently dropped from Celeste's `people` list.
- **Suggested fix (optional):** Run the `scandals` block (at most 2 citizens) before the bulk `undocked` / `shared` / `pulse` loops so a scandal citizen is never crowded out by ambient shared-line rows.

---

## Attack-by-Attack Verification

### 1. Hook filtering, columns, and `HookText` shape — **CLEAN**
- **Cycle & type filter:** `K.receiptHookFacts(hookDeck, cycle, /^CITIZEN_SCANDAL$/, ...)` (`scripts/beatSliceKit.js:1071-1079`) checks `Number(r.Cycle) === Number(cycle)` and `/^CITIZEN_SCANDAL$/.test(String(r.HookType || '').toUpperCase())`. Never admits a prior Cycle's row, `CITIZEN_TRANSGRESSION`, or any other hook type.
- **End-to-end column & text proof:**
  1. `phase07-evening-media/citizenScandal.js:128-139` pushes `{ hookType: 'CITIZEN_SCANDAL', description: name + ' — ' + text + ' (on the record this week: ' + fact.text + ')', ... }`.
  2. `phase07-evening-media/storyHook.js:1434` copies `ch.description` into `ch.text` when `ch.text` is unset.
  3. `phase08-v3-chicago/v3StoryHookWriter.js:72-80` writes col B `Cycle`, col D `HookType` (`h.hookType`), and col H `HookText` (`h.text`).
  4. Verified `output/beats/Story_Hook_Deck.jsonl` headers: `Cycle`, `HookType`, `HookText`.
  5. Therefore `HookText` is verbatim `<Name> — <sentence> (on the record this week: <fact>)`, and `buildTrendsSlice.js:250` (`/^(.+?) — (.+?) \(on the record this week: /`) matches it cleanly.

### 2. Name → POPID join & media staff guard — **CLEAN**
- **Name parity:** Checked all 1,085 rows of `output/simulation_ledger_snapshot.jsonl` — `0` rows have `Name !== (First + ' ' + Last).trim()`, so `citizenScandal.js:121` (`First + ' ' + Last`) matches `profiles`'s `p.Name` (`beatSliceKit.js:187-198`) across the entire ledger.
- **Duplicate names:** `byName` (`buildTrendsSlice.js:247`) sets any name held by ≥2 profiles to `null` (6 duplicate-name pairs exist in the live snapshot); those resolve to `null` and never guess.
- **Media staff & self:** `add` (`K.personAdder`, `beatSliceKit.js:499-509`) checks `id === seat.popid || isMediaStaff(profiles, id)` (`:502`), keeping Celeste (`POP-00164`) and all `MED (y/n)` staff off her people list.

### 3. Gates & doctrine — **CLEAN**
- **File provenance:** Every scandal fact carries `src: 'output/beats/Story_Hook_Deck.jsonl @C<N> CITIZEN_SCANDAL ...'` (`beatSliceKit.js:1077`), tracing to a file on disk.
- **No engine-token leakage into `HookText`:** Checked `describeUsageContext_` (`phase07-evening-media/mediaRoomIntake.js:577-584`, turns `sports_c113_p-slayer` into `a Bay Tribune sports desk piece, C113`), `chaosCarsEngine.js:1146-1151`, and `judicialLifecycle.js:490-498` (`[Fine J...]` stays on the cell, not in `text`).
- **Contamination / gates:** Grepped `scripts/auditArticle.js` and `lib/` for `on the record`, `talk of the week`, and `CITIZEN_SCANDAL` — no gate flags them. Adding the citizen to `people` hands Celeste the citizen as an interview candidate (consistent with interviewing impacted citizens or none). *(Full Rhea prompt prose and `docs/media/` doctrine files were not opened — marked unverified.)*

### 4. No version bump (`TRENDS-SLICE-8` kept) — **CLEAN**
- Checked `beatSliceKit.js:735-742` (`load()`): cache is per-cycle (`output/cron-compare/trends_slice_c{cycle}.json`), keyed by `version === seat.version`.
- C119 has `0` `CITIZEN_SCANDAL` hooks, so C119's cached output is byte-identical old vs new; C120 has no cached file yet and will build fresh after the C120 dump. (Only a manually pre-built `trends_slice_c120.json` created before `b30a75fac` would be served stale.)

### 5. Test pin & mutation check — **CLEAN**
- Ran `node scripts/beatSlices.test.js` — **PASS**.
- Verified `scripts/beatSlices.test.js:587-611`: asserts `sc.length === 2` on `CITIZEN_SCANDAL` facts and `POP-90004` in `x.citizens` with `/the talk of the week, C\d+: let a question go by/`. Removing the `buildTrendsSlice.js` block drops `sc.length` to `0` and omits `POP-90004`, so the pin fails without the change.
