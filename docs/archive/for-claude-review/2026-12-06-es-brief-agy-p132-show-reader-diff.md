---
title: agy brief — pipeline.132, the shared UNDOCKED show reader (diff review)
created: 2026-12-06
type: brief
tags: [pipeline, undocked, review]
pointers:
  - "[[../plans/2026-12-05-a-pilot-remembers-the-whole-night]] — pipeline.132 (Faults, Wiring map, Tasks 1–3, Open questions with the builder's rulings in the Changelog)"
---

# agy: adversarial review of one commit, read-only

**Commit:** `5a59b0fd1` — `git show 5a59b0fd1 -- scripts/undockedShowRecord.js`.

**Builder rulings it implements (2026-12-06):** a pilot carries the whole night's log in written order; a log over ~1,500 chars keeps its first and last entries; past nights read whole from the change on; written pages stay as written. Fights: battles only, with outcome; a customs stop said as one; sensor sweeps are not fights.

**What it claims:**
1. `nightOwnLog(night)` is the one reader of a night's own log: windowed `captains_log.entries` in written order (all dated -> by parsed time, else index descending), `NOT_QUOTED` filter, each entry cleaned by `cleanLog`, an exact repeat (after cleaning) said once.
2. `captainsLog(night, {whole:true})` (the page, `pageText`) never trims; without it (wake `nightLine` / `showBlock`, interview via `showBlockFor`) a log over `LOG_KEEP` 1500 keeps first + ' … ' + last entry, else one entry is cut on a word with '…'. `LOG_CAP` is gone.
3. `nightLogRecord` (Nia's fact, pipeline.127) now builds on `nightOwnLog`; identical output on 105 of 106 real nights.
4. `combatClauses(list)` reads `facts.entries.value.combat`: `combat.battle_ended` (data.outcome won/lost/draw, data.kills, data.system_id), `combat.customs_inspection` (data.outcome, system_id); sweeps and hold events say nothing. `combat_results` is used only when the night has no `entries.combat` array.
5. Offline on all 106 nights: cut logs 21 -> 0; no POPID / episode id / date in any page text; longest wake line 1,307; world-view check PASS C118.

**Attack these:**
- Every caller of `captainsLog`, `nightClauses`, `nightFact`, `pageText`, `nightLine`, `showBlock(For)`, `nightLogRecord` across scripts, lib, phase*, utilities, dashboard, world-view (incl. `world-view/build.js` ~785, `scripts/worldViewCheck.js:224`, `scripts/cron-undocked-run.js` page stage, `scripts/citizen-wake.js` ~408, `scripts/citizenVoice.js` ~224-256): does any rely on the old 300 cap, the single-entry shape, or "fights" wording (regex, length budget, dedupe key, page idempotency key in `paged.json` / `scripts/citizenPage.js`)?
- A night whose `entries.combat` is an empty array but `combat_results.events > 0`; a battle with outcome missing or unexpected; mixed outcomes; kills on a lost battle; `placeName` of an unknown system id.
- `cleanLog` per entry vs the old join-then-clean: a later entry starting with `>` or `-` now drops it; any other behaviour change.
- The trim: two entries whose first + last exceed 1500; one entry with no spaces; the '…' joins.
- Prompt growth: is any wake/interview prompt budgeted by characters where +1–3k breaks a cap or a model limit?
- The third-person / second-person fit of the new fight clauses in `nightLine` ("Wednesday night, you fought 2 battles…"), `pageText`, `nightFact`.

**Output:** `output/antigravity/2026-12-06-review-p132-show-reader.md` — verdict (SHIP / SHIP-WITH-FIXES / HOLD), numbered findings each with file:line and a concrete failing input. Read-only: do not edit code.
