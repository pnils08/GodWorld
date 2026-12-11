---
title: Brief — agy adversarial review of the grok desk-scene fix map
created: 2026-12-05
type: brief
tags: [newsroom, slices, review, active]
pointers:
  - "[[../../output/research-build/2026-12-05-grok-scene/fix-map]] — the map under review"
---

# Brief for agy-rb: the grok desk-scene fix map (read-only)

Read `output/research-build/2026-12-05-grok-scene/fix-map.md`, then the three agent cards beside it (`group-a-work.md`, `group-b-community.md`, `group-c-culture.md`), then the code each seam cites. The source notes are `docs/for-claude-review/2026-12-04-grok-*-desk-scene.md`.

Do not edit code. Write findings to `output/antigravity/2026-12-05-review-grok-scene-fixmap.md`, each with file:line evidence, severity (blocker / fix / note) and a concrete failure scenario. Verdict line at the top: SHIP / SHIP-WITH-FIXES / REWORK. Check every number yourself; do not repeat them.

Attack specifically:
1. §0 premise: is it true that every seat-file interview on C117–C118 ran own-wake (`scripts/cron-desk-run.js` ~:545-556, `scripts/citizenVoice.js:359`)? Is there any interview path (street interview, non-seat desk, door-knock, `--test-assignment`) where `packet.known` IS what the citizen sees? If so, which grok findings come back to life?
2. S1 employer card: is `wire().build` (beatSliceKit.js ~:316-322) really the one place every slice person passes through? Which builders bypass `wire`? Does a VERSION bump break any reader of cached slices (cron-desk-run, livedExperiencePacket, worldViewCheck)? Does the 300-char profile clip or the W1/W3 fact budget make the card a net loss?
3. S2 share counter and S3 life-line helper: would a share count or a place name reach a printed article in a way the gate (Rhea / fact check) or the canon door then rejects? Any risk a field sentence label leaks engine words into a published piece?
4. S4 seedRecord route fixes: does tightening `traffic` / `market` / `nightlife` drop a seed a seat relies on today (count C115–C118 seeds per route before and after)?
5. §2 rulings: are the four "withheld by builder ruling" items really ruled (open the commits / plan lines), or is any one an unruled code comment?
6. Anything the map misses that the cards found, or that it files in the wrong bucket (especially §4 items that are actually stored data).
