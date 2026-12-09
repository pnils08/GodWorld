---
title: Brief — agy adversarial review of pipeline.128 plan (Mags looks things up before the Pulse)
created: 2026-12-05
type: brief
tags: [pipeline, mags, review, active]
pointers:
  - "[[../plans/2026-12-05-mags-pulse-lookups]] — the plan under review"
---

# Brief for agy-rb: pipeline.128 plan review (read-only)

Plan: `docs/plans/2026-12-05-mags-pulse-lookups.md`. Do not edit anything. Findings to `output/antigravity/2026-12-05-review-pulse-lookups-plan.md`, each with file:line evidence, severity (blocker / fix / note) and a concrete failure scenario. Verdict line: SHIP / SHIP-WITH-FIXES / REWORK. Do not run anything that calls a model or writes.

Attack:
1. Rule 3 (the Pulse is published canon): can anything that names or implies the builder reach the model through `search_my_memory` as designed (D2)? Read `lib/magsIdentity.js` rule3Re / dropPaulson, `lib/memoryFence.js`, `lib/personaProvider.js` storeHits_ (:354) and pageRecallText_. Are "Talk with Mike" documents reliably identifiable by title or metadata? What else in her store (Pulses, reflections) could carry a builder reference the regex misses?
2. Past coverage (D2): the `bay-tribune` container's `cycle` metadata — is it on every doc type (sweep, daily ingest `--step daily`, edition-ingest, retractions)? Can a canon-violation retracted later, or a this-Cycle weekday piece, still come back at narrate time (narrate runs before the sweep: `main` order in `scripts/cron-saturday-run.js`)?
3. The seam with engine-sheet's pipeline.100 Task 3 (`output/engine-sheet/2026-12-04-p100-task3/opus-plan-mags-narrator.md`, and the Saturday run's test suite, `scripts/cronSaturdayRun` test file): does adding a look phase and a findings block on the user side break any of its tests or claims? `freezeModelFitInputs.js` and the suite's charge slice (~:473) read the charge.
4. D1/D5: is the two-phase shape right (compare `scripts/discord-reflection.js` 241–312)? Can the look phase fail in a way that stops the edition, or run past the delivery cron (16:30)? Does a dial of 0 really produce a byte-identical request?
5. D4: World_Config read from the Saturday script — does anything else in that script read World_Config, and what does `lib/sheets` cost in time and quota there? Is "missing key = off" consistent with how other cron scripts treat World_Config dials?
6. Cost: two to five extra Sonnet calls each re-sending the nine (~13k tokens) — estimate per Pulse.
7. Anything the plan claims about today's code that is wrong.
