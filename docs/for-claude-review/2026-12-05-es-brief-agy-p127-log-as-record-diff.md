---
title: agy brief — pipeline.127 Task 2, the pilot's log reaches Nia as record (diff review)
created: 2026-12-05
type: brief
tags: [pipeline, undocked, nia-rook, review]
pointers:
  - "[[../plans/2026-12-04-nia-covers-undocked-whole]] — pipeline.127, Tasks 2, 2b, §Task 3 read"
---

# agy: adversarial review of one commit, read-only

**Commit:** `5ee1d1b62` (`git show 5ee1d1b62`). Files: `scripts/undockedShowRecord.js` (new `nightLogRecord`), `scripts/buildNiaSlice.js` (new `splitNightFact`, `laneEntryFor` facts), `docs/media/NIA_ROOK_UNDOCKED_BAG.md` (two lines).

**Ruling it implements (builder 2026-12-04):** "Give her the log as record" — Nia reads the night as the pilot logged it and can paint the scene; the pilot is quoted only from the interview.

**What it claims:**
1. `nightLogRecord(night, name)` returns the night's windowed `captains_log.entries`, in the order written (the archive lists newest first; sorted by `created_at`, index descending as the tie/fallback), each entry filtered by the existing `NOT_QUOTED` (handoff, ids, dates, model names), joined, fence tags stripped (`lib/memoryFence.sanitize`), cut on sentence bounds into strings of at most 500 chars, each with a lead-in naming it the record and the interview as the only quote source. `[]` for no night / no log / filtered-only.
2. The packet cuts each fact at 500 chars (`scripts/livedExperiencePacket.js:448-451`, no count cap) — so every lane fact must be <= 500 to survive whole.
3. `splitNightFact` splits the existing night fact (`nightFact`, which ran 505–665 chars on 5 of 7 C118 nights) on `'; '` into <= 500 pieces, later pieces led by "<Name>'s <Day> night on UNDOCKED, continued: ". `nightFact` itself is unchanged because `scripts/worldViewCheck.js:224` compares against it.
4. The gate needs no change: Rhea (`scripts/cron-rhea-gate.js:537-551`, `:564-566`) sees only the interview record (approvedQuotes + page lines), not the packet facts, and flags words in a named ledger citizen's mouth that record lacks — so a quoted log line attributed to the pilot already fails.
5. The weekly digest lane (`buildNiaWeeklySlice`) is deliberately unchanged.

**Attack these:**
- Does any fact in a daily lane still exceed 500? (whoFacts, career lines, the week fact are not split.)
- Sort correctness: mixed / missing `created_at`; equal timestamps; entries already oldest-first.
- `splitNightFact`: a single clause over 500; a clause that itself contains `'; '` inside a contract or place name; does rejoining lose or duplicate text; the final `…` cut path.
- `nightLogRecord` sentence split: abbreviations (`500cr.`, `Sol > Alpha`), a sentence over 500, the `room()` arithmetic for the first vs continued lead-in.
- Prompt-injection surface: the log is model-written; is `sanitize` + the lead-in enough inside a FACT claim, given the wake path fences the same text with `memoryFence.wrap`?
- Gate claim 4: find any path where packet facts DO reach Rhea, or where the advisory lexical audit (`livedExperiencePacketV2.js` ~807-886) would turn a quoted log line into a blocker or, the reverse, bless it.
- Any other caller of `laneEntryFor` / facts consumer (slice JSON written to disk, `undockedRecordLines` in `cron-desk-run.js:1321-1331`, the free-angle path `cron-desk-run.js:2331`) where the new facts change behaviour.
- The bag edit: does anything else in Nia's seat or bag still tell her the log is quotable?

**Proof on file:** offline run of `laneEntryFor` on the seven C118 feed nights — Wednesday (Trevor Henderson) carries the drone and not Monday's Timberline mast; every fact <= 500; the split night facts rejoin to the original exactly. Suites not run (test guard).

**Output:** `output/antigravity/2026-12-05-review-p127-log-as-record.md` — verdict (SHIP / SHIP-WITH-FIXES / HOLD), numbered findings each with file:line and a concrete failing input. Read-only: do not edit code.
