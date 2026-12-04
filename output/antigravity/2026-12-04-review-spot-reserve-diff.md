# Adversarial Review — Owed Spot Ask Reserved Wake (`spot-reserve.diff`)

- **Reviewer:** Antigravity (agy)
- **Date:** 2026-12-04
- **Brief:** `docs/for-claude-review/2026-12-04-es-brief-agy-spot-reserve-diff.md`
- **Scope:** `output/engine-sheet/2026-12-04-e356-spot-reserve/spot-reserve.diff` (commit `d2470c434` on `worktree-agent-a311077a0481a09ee` — `lib/spotPick.js`, `lib/spotPick.test.js`, `lib/wakePerception.js`, `lib/wakePerception.test.js`, `scripts/citizen-wake.js`)
- **Mode:** Read-only code & diff inspection (no scripts run, no wake/cron runs, no model calls, no test runs)

---

## Verdict: `SHIP-WITH-FIXES`

The off-path parity, selection order (`forced → show → owed → spot → rotation`), separate `spotWakes` counter, fail-closed ask-file reading, and puppet hygiene are all clean. Two concrete bugs can cause a citizen to burn all 3 reserved spot wakes in a Cycle without asking anything (case/whitespace mismatch between `owedAsks` and `askOwed`, and `prepare()` failing/returning no ask on a `slot: 'spot'` wake), plus three minor findings (same-Cycle re-naming id collision, duplicate `vm` work per wake, and test gaps).

---

## Findings

### 1. [BUG — Medium] `owedAsks` normalizes keys with `.trim().toUpperCase()`, but `askOwed` / `prepare` looks up raw `st[popId]` — a non-canonical key causes an infinite reserve-eating loop

- **Location:** `lib/spotPick.js:15-20` (`owedAsks`) vs `lib/spotPick.js:106, :139` (`askOwed`, `prepare`), `scripts/citizen-wake.js:426-429` (`spot-reserve.diff:361-365`)
- **Input:** An entry in `logs/citizen-spot-ask-state.json` whose key is lowercase or has whitespace (e.g. `"pop-00859"` or `" POP-00859 "`), with `asked: 0`.
- **What breaks:** `owedAsks` normalizes `pop = String(k).trim().toUpperCase()` → `'POP-00859'` and checks `askOwed(asks, k)` using the raw key `k` (returns `true`). `spotCandidates` matches `'POP-00859'` against the pool and marks them ready; `selectWakeCitizen` picks them in `slot: 'spot'`. Then `prepare(c)` calls `askOwed(asks, c.popId)` with uppercase `'POP-00859'`, which misses `asks['pop-00859']` and returns `ask: false`. Because `spot.ask` is `false`, `shownSpot` is `[]` (no journal receipt), `settle` does not set `asked`, and `owedLine` writes `{ slot: 'spot', ids: [] }` — burning 1 of the 3 reserved wakes. On the next wake, `POP-00859` is still `spotReady[0]` and burns the remaining reserved wakes (and 3 more every Cycle after) without ever asking.
- **Fix:** Normalize key lookup in `askOwed` (or skip/normalize keys consistently in `loadAsks` / `owedAsks` so `owedAsks` and `prepare` can never disagree on whether a citizen is owed an ask).

---

### 2. [BUG — Medium] If `prepare()` throws or returns no ask on a `slot: 'spot'` wake, the wake burns a reserved slot without receipting the mark, so the same citizen re-reserves on the next wake

- **Location:** `scripts/citizen-wake.js:426-429, :508-511` (`spot-reserve.diff:361-365, :383-386`)
- **Input:** `selectWakeCitizen` picks `POP-00859` in `slot: 'spot'`, and `spotPick.prepare(c)` at `:426` throws (e.g., beat dump unreadable between `:345` and `:426`, or `loadAsks` fails) or returns `null`/`ask: false` (e.g., Finding 1, or a dump change mid-run).
- **What breaks:** `spot` is `null` (or `spot.ask` is `false`), so `shownSpot` is `[]`, `receipted` is `[]`, and `owedLine` logs `{ slot: 'spot', ids: [] }`. `owedStateFrom` increments `spotWakes[cycle]` (burning 1 of the 3 reserved wakes on a wake that never asked), while `'spot:POP-00859:c117'` is **not** added to `owedSpent` and `settle` leaves `asked: 0` in the ask file. On the very next wake of the same Cycle, `POP-00859` is immediately selected again as `spotReady[0]` — repeating until all 3 reserved wakes of the Cycle are consumed if the fault persists.
- **Fix:** Pass the already-built `rules`/`byHood` (or `spots`) from `:345` into `prepare` so a candidate marked ready by `hoodHasSpots` cannot diverge from `prepare` on a re-read, and consider treating a `slot: 'spot'` wake whose `prepare` unexpectedly failed as `slot: 'rotation'` (or receipting/holding back appropriately) rather than silently looping on the same citizen.

---

### 3. [MINOR] Re-naming a second spot in the same Cycle an ask was spent collides on `id`, delaying the new ask from the reserve for `OWED_WINDOW` (2 Cycles)

- **Location:** `lib/spotPick.js:19` (`owedAsks`), `lib/spotPick.js:103` (`noteNamed`), `lib/wakePerception.js:1148, :1362-1368` (`OWED_WINDOW`, `owedStateFrom`)
- **Input:** `POP-00266` is owed from C118 (`id: 'spot:POP-00266:c118'`), gets asked and receipted in C118 (`owedSpent['spot:POP-00266:c118'] = 118`, `asked: 118`), then wakes again later in C118 (e.g., rotation or forced) and names a second, different spot `BIZ-00999`.
- **What happens:** `noteNamed` writes `{ cycle: 118, named: ['BIZ-00038', 'BIZ-00999'], asked: 0 }`. `owedAsks` regenerates the exact same id `'spot:POP-00266:c118'`, which is already in `owedSpent` for C118 and C119 (`OWED_WINDOW = 2`). `spotCandidates` suppresses the new ask from the reserve for C118 and C119 (not lost — rotation still asks via `prepare`, and the reserve picks it up at C120 — just a 2-Cycle delay). Including `named.length` (e.g., `spot:<POP>:c<cyc>:n<len>`) in the id would avoid the collision.

---

### 4. [MINOR — Load] `hoodHasSpots()` and `prepare()` each spin up a fresh `vm` context and re-read both beat dumps on every wake with owed asks

- **Location:** `lib/spotPick.js:39-43` (`hoodHasSpots`), `lib/spotPick.js:135-136` (`prepare`), `scripts/citizen-wake.js:345, :426` (`spot-reserve.diff:345, :362`)
- **Input:** Any wake where `spotOpen.length > 0`.
- **What happens:** Both `hoodHasSpots()` (`:345`) and `prepare()` (`:426`) read `output/beats/Neighborhood_Map.jsonl` (19 KB) and `output/beats/Business_Ledger.jsonl` (64 KB) and execute `phase05-citizens/applyBusinessDynamics.js` (63 KB) + `phase01-config/canonNeighborhoodLoader.js` (21 KB) in a fresh `vm.createContext` — **twice** per wake. Zero Google Sheets reads (strictly local files, fast), so non-blocking, but caching or passing the built `{ rules, byHood }` from `:345` into `prepare` avoids the duplicate `vm` run and keeps both steps reading the exact same snapshot.

---

### 5. [TEST GAPS — Minor] Off-path test compares new code with itself; `citizen-wake.js` wiring is source-text only

- **Location:** `lib/wakePerception.test.js:254-265`, `lib/wakePerception.test.js:285-292` (`spot-reserve.diff`)
- **What's unproven:**
  - `lib/wakePerception.test.js:254-265` compares `selectWakeCitizen(p, before)` (with `spot*` deleted) against `selectWakeCitizen(p, { ..., spotReserve: 0 / spotReady: [] })` — both calls run the new code rather than pinning a golden output vector from before the diff. (Code inspection confirms exact parity because the only addition is `if (spotRes > 0 && ...)` ahead of the unchanged `_hash53` draw, so a golden vector is nice-to-have rather than blocking.)
  - `lib/wakePerception.test.js:285-292` checks `scripts/citizen-wake.js` wiring only via `w.includes(...)` / regex source-text assertions (matching the file's IIFE structure, though it cannot catch runtime wiring bugs).
  - Neither test file covers Finding 1 (non-canonical key in `asks`) or Finding 2 (`prepare` returning `null`/`ask: false` on a `slot: 'spot'` wake).

---

## Brief Checklist — Verified Clean

1. **Off is off + live effect on `main` (`scripts/citizen-wake.js:58-61, :325-356`, `lib/wakePerception.js:1066-1074`):**
   - With no ask file, `--spot-reserve=0`, or no owed asks: `SPOT_RES = 0` or `spotOpen = []`, `hoodHasSpots()` is never called, `shownSpot` is `[]`, `journalOn` and `wakeAdmission` sum are unchanged, `selectWakeCitizen` skips the `spotRes > 0` block, and journal + log lines are byte-identical.
   - **What changes on the next live wake once merged to `main`:** `logs/citizen-spot-ask-state.json` exists today with 3 entries, all `asked: 0`:
     - `POP-00859` (Tatiana Flores, KONO, c117, `BIZ-00156`)
     - `POP-00266` (Priya Marchetti, Temescal, c118, `BIZ-00038`)
     - `POP-01020` (Dr. Brenner, Uptown, c118, `BIZ-00211`)
     All 3 are Active adults with `DialState` and `LifeHistory` (2,400–3,000 chars). As soon as show and owed reserves are clear or full, the next 3 live wakes will reserve `POP-00859` (oldest naming cycle c117), then `POP-00266` (`spot:POP-00266:c118` < `spot:POP-01020:c118` by `id`), then `POP-01020`, serving all 3 within the current Cycle's 3-wake reserve.
2. **Selection order and counting (`lib/wakePerception.js:1066-1074, :1362-1371`, `scripts/citizen-wake.js:507-511`):**
   - Order is `forced → show → owed → spot → rotation`. When show (3) and owed (6) are full, `spot` takes up to 3; with >3 owed asks, oldest naming Cycle first then `id` takes 3 and the 4th+ waits for next Cycle (rotation runs once `spotUsed >= 3`).
   - `owedStateFrom` counts `k.slot === 'spot'` into `st.spotWakes[k.cycle]` separately from `owedWakes` and `showWakes`.
   - When `pageTaken` is true, `slot` is `'repeat'` and `receipted` is `[]`, so `spotWakes` is not incremented (and `settle` still marks `asked` after the page lands).
3. **Spending — page failure and rotation (`scripts/citizen-wake.js:522-525, :593`):**
   - Spot-slot wake whose page fails (`appended.error`): `pending` stands in journal (`spotWakes` incremented, mark in `owedSpent` for `OWED_WINDOW = 2` Cycles), process exits `1` before `settle`, so `asked` stays `0` in the ask file (re-reservable once the 2-Cycle journal window passes).
   - Rotation wake with an ask owed (when `spotRes > 0`): `shownSpot` receipts the mark under `slot: 'rotation'` (uses 0 of the 3 spot-reserve wakes), and `settle` marks `asked: cycle`.
4. **Candidates & logging (`lib/spotPick.js:12-28`, `lib/wakePerception.js:1320-1346`, `scripts/citizen-wake.js:341-353`):**
   - `loadOwedAsks` returns `null` if file is absent, throws on unreadable/corrupt JSON or non-object (`[]`, `null`), never overwrites the file; missing/non-numeric `cycle` normalizes to `0`.
   - `spotCandidates` enforces one entry per citizen, sorts oldest naming cycle first then `id`; `citizen-wake.js:348-349` logs every `notInPool` and `noSpots` entry (never silent).
   - `hoodHasSpots` uses the exact same `Neighborhood_Map.jsonl` + `Business_Ledger.jsonl` dumps and `engineRules`/`hoodSpots`/`spotsFor` functions as `prepare`.
5. **Puppet check (`scripts/citizen-wake.js:426-429`):**
   - Zero new prompt text handed to the citizen beyond the existing `spot.block` from `spotPick.prepare`.
