---
title: Brief — agy adversarial review of infrastructure.21 plan (model map by wake class)
created: 2026-12-04
type: brief
tags: [infrastructure, models, review, active]
pointers:
  - "[[../plans/2026-12-03-model-map]] — the plan under review"
---

# Brief for agy-rb: infrastructure.21 plan review (read-only)

Plan: `docs/plans/2026-12-03-model-map.md` — read §The map — by wake class, §Tasks, §Acceptance, §Changelog. Do not edit anything. Write findings to `output/antigravity/2026-12-04-review-model-map-plan.md`, each with file:line evidence, a severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK.

Attack the map against the code. Every claim in the class table is a claim; check it:

1. Route precedence: `scripts/cron-desk-run.js` `stageRoute` / `deskRoute` (~:261), `scripts/cron-desk-writer.js` `loadDeskRoute` (~:180) and `--model` flags, `scripts/newsroomWakePackages.js` `routeFor`. Is there any seat whose live model is NOT the one the table names (a flag in crontab, a fallback, a retry model, a reasoning override)?
2. W2 claim: the `report` route's model voices the interviewed citizen's answer (`collectQuoteAsks` ~:574 → `runCitizenQuotePass` → `scripts/citizenVoice.js` `generate`, ~:358). Confirm or break. Does anything else read `models.report`? Would moving the answer onto `lib/citizenModel` (the citizen's own model by POPID) change anything else the packet, gate or grader depends on (temperature 0.25 vs 0.85, evidence-bound mode, the 420-token cap, the woken-citizen branch at ~:358)?
3. W3 claim: wake 1 (`angle`) is the only reporter stage with a research tool loop (`seatMorningPlan`, `SEAT_MORNING_CALLS`). Which seats actually run that loop (seat-file seats only?) — the sports stat seats show no "morning tools" line; is the table's W3 count honest?
4. W5: `scripts/civic-office-map.json` office `model` fields vs anything in `scripts/cron-civic-run.js` that overrides per stage (datawake, worker fill ~:4157, gate, batch). PD-01: does it ever wake? Is the "parties never share a model" rule enforced in code or only by the map?
5. Hard-coded model ids outside the route files (`grep -rnoE "['\"](anthropic|deepseek|meta-llama|google|openai|x-ai|moonshotai|qwen)/" scripts lib dashboard`): any caller the nine classes miss?
6. Task 5 trial design: 4 seats, 7 candidates, C118 inputs, test shell under the write guard. Will the trial measure what the builder asked ("a model that uses tools for the research")? What would make a model look good on the trial and fail live? Is "under $1" plausible from the morning loop's token sizes?
7. Sequencing: Tasks 6–7 touch files engine-sheet has in flight (civic.51, pipeline.110). Any hidden collision with Task 2 or 4?
