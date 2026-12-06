# Adversarial Diff Review — `pipeline.132` (`scripts/undockedShowRecord.js`, `5a59b0fd1`)

- **Reviewer lane:** `agy` (Antigravity)
- **Target commit:** `5a59b0fd12265da3fcfbbacc40bda27421358819` (`scripts/undockedShowRecord.js`)
- **Plan / brief:** `docs/plans/2026-12-05-a-pilot-remembers-the-whole-night.md`, `docs/for-claude-review/2026-12-06-es-brief-agy-p132-show-reader-diff.md`
- **Verdict:** **SHIP-WITH-FIXES**

Commit `5a59b0fd1` cleanly unifies `nightOwnLog`, preserves `pageText` as the unclipped full-night record, and preserves downstream invariants across `world-view/build.js`, `scripts/worldViewCheck.js`, `scripts/buildNiaSlice.js`, `scripts/cron-undocked-run.js`, `scripts/citizen-wake.js`, and `scripts/citizenVoice.js`. Five concrete defects/gaps remain below (four logic/text edge cases in `scripts/undockedShowRecord.js` plus missing test coverage in `scripts/undockedShowRecord.test.js`).

---

## Findings

### 1. Second-person grammar mismatch in `nightLine` for customs inspections (`scripts/undockedShowRecord.js:116`, `scripts/undockedShowRecord.js:287`)

- **Code:** `combatClauses` (`:116`) pushes `'was stopped for a customs inspection' + ...`. Every clause in `nightClauses` is reused verbatim by three formatters: third-person `pageText` (`:264`), third-person `nightFact` (`:274`), and second-person `nightLine` (`:287`, which prepends `` `${dayName(night)} night, you ` ``).
- **Failure (`input -> wrong output`):**
  - Input: `entries.combat = [{ event_type: 'combat.customs_inspection', data: { system_id: 'sol', outcome: 'clear' } }]`
  - `nightLine(night)` output: `"Wednesday night, you went through Sol; was stopped for a customs inspection at Sol and cleared; ..."` (`"you ...; was stopped"` instead of `"were stopped"` / `"stopped"`).
- **Note:** All other `nightClauses` and battle clauses use past forms invariant between second and third person (`went`, `took`, `finished`, `mined`, `sold`, `fought`, `had`, `earned`, `came out`), or a noun-led clause (`the night's credits never settled`). Using `'got stopped for a customs inspection...'` or `'stopped for a customs inspection...'` (passive-free / person-invariant) fits all three callers, or `nightLine` must conjugate `'was '`.

### 2. `captainsLog` drops the last entry when `first + ' … ' + last > LOG_KEEP` (`scripts/undockedShowRecord.js:221-225`)

- **Code:**
  ```js
  if (own.length > 1) {
    const ends = own[0] + ' … ' + own[own.length - 1];
    if (ends.length <= LOG_KEEP) return ends;
  }
  return all.slice(0, LOG_KEEP).replace(/\s+\S*$/, '') + '…';
  ```
- **Failure (`input -> wrong output`):**
  - Input A (2+ entries exceeding `1500` combined): `own = ['<900 chars of log 1>', '<900 chars of sign-off>']` (or `own[0]` 1,600 chars + `own[last]` 120 chars). Because `ends.length` (`1803`) exceeds `LOG_KEEP` (`1500`), `:223` skips `ends` and falls through to `:225`, returning `all.slice(0, 1500)... + '…'`. Output drops the end of the final entry—or, when `own[0].length >= 1500`, drops `own[own.length - 1]` completely—contradicting the contract at `:212-214` (`"keeps its first and last entries whole with '…' between"`).
  - Input B (single continuous token without spaces >= 1500 chars): `own = ['A'.repeat(1600)]`. `.slice(0, 1500).replace(/\s+\S*$/, '') + '…'` finds no `\s`, returning **1,501 chars** (`> LOG_KEEP`).

### 3. `combatClauses` sums `kills` across all battles regardless of outcome and omits/misattributes kills on non-won battles (`scripts/undockedShowRecord.js:96-111`)

- **Code:** `:98` sums `Number(b.kills) || 0` over every battle in `battles` before outcome branching; `:101` (`won === n`) and `:106` (`if (won) parts.push('won ' + num(won) + killNote)`) are the only branches that print `killNote`.
- **Failure (`input -> wrong output`):**
  - Input A (lost/draw battle with kills): `[{ event_type: 'combat.battle_ended', data: { system_id: 'sol', outcome: 'lost', kills: 2 } }]` -> `"fought a battle at Sol and lost it"` (the 2 kills are silently dropped).
  - Input B (mixed outcome where a lost battle had kills): `[{ event_type: 'combat.battle_ended', data: { system_id: 'sol', outcome: 'won', kills: 1 } }, { event_type: 'combat.battle_ended', data: { system_id: 'sol', outcome: 'lost', kills: 2 } }]` -> `"fought 2 battles at Sol: won 1 (3 kills), lost 1"` (attributes the lost battle's 2 kills to `won 1`).
  - Input C (missing or non-standard single-battle outcome): `[{ event_type: 'combat.battle_ended', data: { system_id: 'sol', outcome: 'fled', kills: 1 } }]` -> `other = 1` enters `:109-110` and emits `"fought a battle at Sol: 1 unsettled"` (discards both the outcome value and the kill count).
  - Minor asymmetry: `won === n` with `kills === 0` (`:101`) says `", with no kills"`, while mixed `won > 0` with `kills === 0` (`:106`) omits any kill count (`"won 1"`).

### 4. Per-entry `cleanLog` exposes leading `/^\s*[-•]\s*/gm` on every entry, reversing leading negative numbers (`scripts/undockedShowRecord.js:197`, `scripts/undockedShowRecord.js:208-209`)

- **Code:** Before `5a59b0fd1`, `nightLogRecord` joined `own.join(' ')` before running `.replace(/^\s*[-•]\s*/gm, '')`, so only the first entry (or lines after an explicit `\n`) sat at `^`. Now `nightOwnLog` maps `cleanLog` per entry before `.join(' ')` (`:209`), and `:197` uses `\s*` (zero or more spaces) after `[-•]`.
- **Failure (`input -> wrong output`):**
  - Input A (entry starting with a negative number, e.g. entry 2 in `captainsLog` or `nightLogRecord`): `"-50 credits on the return trip"` -> `"50 credits on the return trip"` (`"-"` is stripped as if it were a list bullet, reversing the sign).
  - Input B (`NOT_QUOTED` before `cleanLog`, `:208-209`): `"next\\nstep"` does not match `/next step/i` in `NOT_QUOTED` at `:208`, then `cleanLog` (`:196-197`) expands `\\n` -> `\n` -> `' '`, passing `"next step"` through into the quoted log.
  - Input C (minor line-start cleaning order, `:197`): `.replace(/^\s*>+\s*/gm, '').replace(/^\s*[-•]\s*/gm, '')` turns `"> - note"` into `"note"`, whereas `"- > note"` leaves `"> note"`.
  - Input D (mixed `created_at` timezone suffixes, `:204-205`): `Date.parse(r.at.replace(' ', 'T'))` treats bare timestamps (`'2026-12-03 02:44:39'`) as local time while any ISO string ending in `Z` parses as UTC; if mixed in one night, ordering shifts by local UTC offset.

### 5. No regression tests in `scripts/undockedShowRecord.test.js` for any `pipeline.132` behavior (`scripts/undockedShowRecord.test.js:1-137`)

- **Code:** Commit `5a59b0fd1` changed only `scripts/undockedShowRecord.js`. In `scripts/undockedShowRecord.test.js` (`:26-38`, `:72-102`), `busy` has `entries: { value: { mission: [...] } }` with no `entries.combat`, and all `captainsLog` tests check single short entries (`< 300` chars).
- **Failure:** `combatClauses`, `entries.combat` suppression of `combat_results` on sweep-only nights vs missing `entries.combat`, `{ whole: true }` (`pageText` unclipped vs `nightLine` trimmed at `LOG_KEEP`), multi-entry `captainsLog`, and `cleanLog` post-clean dedupe all have zero regression coverage.

---

## Verification Notes (Other Attack Surfaces Checked)

- **Callers & prompt budgets (safe):**
  - `world-view/build.js:783-786,825` & `scripts/worldViewCheck.js:224`: `nightFact` carries no captain's log, and `worldViewCheck.js` checks exact equality `u.fact !== U.nightFact(n, nm)` with no length cap or `"fights"` regex.
  - `scripts/buildNiaSlice.js:234-252,285,362`: `splitNightFact` splits `nightFact` cleanly on `'; '`, `', '`, and `' '` within `FACT_CAP` (500); `nightLogRecord` still emits `<= 500`-char facts via `nightOwnLog`.
  - `scripts/cron-undocked-run.js:331-334` & `lib/citizenPage.js:154-166`: `paged.json` and `pageCustomId_` key by `episodeId` (`pageRefOf(n.episodeId)`), not log text, so already-landed nights remain `landed` without duplicates or rewrites.
  - `scripts/citizen-wake.js:408`, `scripts/citizenVoice.js:229,256,325-326`, `lib/citizenWakePrompt.js:68,92,98`: `showBlock` is injected straight into `system` with no character cap, is excluded from `biasReadback` (`citizenWakePrompt.js:68`) and `OFFERED_FILE` (`citizen-wake.js:494,500`), and stays bounded across at most `DETAIL_NIGHTS` (3) × `LOG_KEEP` (1,500) log chars plus clauses.
- **`entries.combat = []` when `combat_results.events > 0` (`scripts/undockedShowRecord.js:155-160`):**
  - `scripts/undockedEpisodeAdapter.js:298-306,430-436` always populates all seven `entries` categories (initializing empty arrays `[]`), while `deriveCombat` increments `combat_results.events` for every `category === 'combat'` event (including sweeps). On real archives, sweep-only nights carry non-empty `entries.combat` and `combatClauses` returns `[]` as intended; only a truncated or synthetic fixture with `entries.combat: []` and `combat_results.events > 0` would suppress `combat_results`.
- **`placeName` (`scripts/undockedShowRecord.js:77-80`):** Converts all-lowercase IDs such as `'gsc_0046'` to `'Gsc 0046'`; this matches the existing `systems_visited` behavior at `:135`.
