# agy brief — governance.63 Task 5: the two detectors that read a false finding every fire (engine-sheet, 2026-11-29)

**Read-only. Write only `output/antigravity/2026-11-29-review-g63-task5-detectors.md`.** No step scripts, no sheet writes.

Commits `ddf199be9` (`scripts/engine-auditor/detectMathImbalances.js`, `detectProductionImbalance.js`) and `6b00690fd` (their suites). Builder 2026-11-29: "1 - fix the detectors" — no filter between the audit and its readers. Plan Task 5. (Your fold / Task 4 read is folded in `748a664ca`, `4c656ced4`, each claim vetted — plan §Vetting.)

What changed:
- Coverage gap (`production-without-consumption`): an event domain is asked for under `coverageWordFor(domain)` — the domain itself when `rateEditionCoverage.js` `DOMAIN_TRACKER_COLUMNS` has it (regex-read off the file), else `FILED_UNDER = { faith: 'community' }` (the engine's `CONTRACT_SEED_DOMAIN['faith-event']`), else no finding. `evidence.fields.coverageDomain` added; `domain` unchanged.
- `migration-without-economic-cause`: removed, with the reason in the file.
- On C118's dumped events and C117's live rows: no finding from either. Faith fires again with the COMMUNITY row removed.

Attack:
1. The premise, against data: `output/engine_audit_c*.json` back as far as they go — every Cycle these two fired, and whether any firing was a true one (a week with no COMMUNITY row at all; a week where an economic-domain event existed). `WorldEvents_V3_Ledger` domains over the dumps on disk: is there ever an `econom*` Domain or an `EconomicFlag` column (the tab's writers: `phase04-events/*`, `worldEventsEngine`).
2. `FILED_UNDER`: is COMMUNITY where a faith piece's rating really lands — `rateEditionCoverage.js` (section headers, `persona-map.json` beatDomain for the faith seat, the letters default). Other event domains with no column that the engine files somewhere (`traffic` → TRANSIT? `celebrity`, `general`, `business` vs BUSINESS / ECONOMIC) — read the event writers' Domain vocabulary and say which need a line in the map and which are rightly unmeasurable. A domain that now silently raises nothing forever: is that worse than the false finding for any of them.
3. The regex read of `DOMAIN_TRACKER_COLUMNS`: fails closed to an empty set → then EVERY domain is "no word" unless in FILED_UNDER → the whole sub-check goes quiet with no line anywhere. Should an unreadable list say so (the auditor's `detectorNotes`)?
4. COMMUNITY is the rater's catch-all (letters, opinion default, features). Does asking faith under COMMUNITY make the gap unfalsifiable — a COMMUNITY row exists every week (check the rows on `output/beats` or past audits' snapshots), so faith can never fire again?
5. Readers of the two types: `scripts/civisJournal.js:90-104`, `buildJaxRecordSlice.js`, `recommendRemedy.js:89-140`, `generateBaselineBriefs.js`, `buildWorldSummary.js` (desk signal civic lane), `engineCycleAudit.js`, `draftEngineReview.js`, `measureRemedies.js` (a remedy opened against the faith gap at an earlier Cycle — does its measurement now read "closed" because the detector changed, not the city?), `detectRepeatingEvents` / cyclesInState carry-over keyed on description text.
6. What else in `scripts/engine-auditor/` is the same class — a detector whose finding is fixed by how something is counted, firing every Cycle: grep the audits on disk for descriptions that repeat verbatim (numbers aside) across 4+ Cycles and name the detector and why.

Each finding: file:line, the input, what breaks. Verdict: SHIP / SHIP-WITH-FIXES / HOLD.
