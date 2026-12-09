---
title: Brief — agy adversarial review of the pipeline.131 plan
created: 2026-12-06
type: brief
tags: [newsroom, slices, review, active]
pointers:
  - "[[../plans/2026-12-06-reporters-get-what-the-sheets-hold]] — the plan under review"
---

# Brief for agy-rb: pipeline.131 plan (read-only)

Read `docs/plans/2026-12-06-reporters-get-what-the-sheets-hold.md`, then the code it cites (scripts/beatSliceKit.js, scripts/seedRecord.js, scripts/newsroomSourcing.js, scripts/livedExperiencePacket.js, scripts/livedExperiencePacketV2.js, scripts/cron-desk-run.js, the slice builders, lib/wakePerception.js for cut 7). Your earlier review of the fix map is `output/antigravity/2026-12-05-review-grok-scene-fixmap.md`; the plan claims three of its points were wrong at the line (factCap on seat-file mornings; the business-mint path is manual-only; worldViewCheck reads no slice) — check each.

Do not edit code. Write findings to `output/antigravity/2026-12-06-review-p131-plan.md`, each with file:line evidence, severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK. Check every number yourself.

Attack: (1) the new person fields `work` / `week` — every place the plan says they drop today: is the list complete, and does any reader choke on an extra field (validators, packet asserts, JSON schemas)? (2) Cut 1's route changes — seeds lost per route C115–C118 before and after. (3) Cut 4's guard — does it block a real new business a reporter legitimately names? (4) Cut 5's share counts — any path where "N citizens in M neighborhoods" reaches a printed article as a fact the gate rejects? (5) Cut 7 touches lib/ shared with the daily citizen wake — blast radius, and whether it belongs in a sandbox-proven engine change. (6) Anything the plan drops from the fix map §1/§7 or the three cards without saying so.
