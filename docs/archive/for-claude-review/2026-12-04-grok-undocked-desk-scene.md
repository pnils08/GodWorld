---
title: Undocked desk scene — research
created: 2026-12-04
updated: 2026-12-04
type: research
tags: [research, media, undocked, active]
sources:
  - builder 2026-12-04 — undocked next
  - output/cron-compare/undocked_c118_nia-rook_packet-v2_packet.json
  - output/cron-compare/undocked_c118_nia-rook_packet-v2_story.md
  - output/cron-compare/undocked_c118_nia-rook_packet-v2_openai-gpt-6-luna.md
  - output/spacemolt-show/feed/c118.json
  - output/spacemolt-show/intake/undocked-pop01224-2026-12-03T02-30-32.json
  - output/spacemolt-show/intake/undocked-pop01224-2026-11-30T02-30-22.json
  - output/spacemolt-show/staged/archive/undocked-pop01224-2026-12-03T02-30-32.json
  - output/spacemolt-show/staged/archive/undocked-pop01224-2026-11-30T02-30-22.json
  - output/spacemolt-show/recaps.json
  - output/beats/Oakland_Sports_Feed.jsonl — C114 team-update naming Trevor Henderson
  - output/beats/LifeHistory_Log.jsonl — POP-01224, C118
  - scripts/buildNiaSlice.js
  - scripts/undockedShowRecord.js — nightFact, captainsLog
pointers:
  - "[[2026-12-04-grok-lives-desk-scene]] — the row holds the scene and the packet keeps a sentence"
  - "[[2026-12-04-grok-business-desk-scene]] — colour glued onto the fact, and the wrong week asked"
  - "[[2026-12-04-grok-transit-desk-scene]] — the table is a real week and the worker was handed a title"
  - "[[2026-12-04-grok-health-desk-scene]] — a count with no names, and the quote supplied the names"
---

# Undocked desk scene — research

**What this addresses:** Nia Rook's UNDOCKED desk, read the same way. C118's piece on file is Trevor Henderson's second night in the chair. The night record is already a scene. The quote described his other night.

**Builder's words (2026-12-04):** "undocked next."

## Extraction

**The Wednesday night is a route, a hunt, and a log, and the reporter was handed the route.** Five nights are in the C118 feed. Trevor flew twice, Mason Miller twice, Victor Han once. The draft on file is Trevor's second night, which the packet calls Wednesday. The fact line he was given: through Maplevale, Miaplacidus, Cervantes, Hatysa, Nembus, Ridgecrest, Celaeno and Grumium; mined 12 copper ore, 2 chromium, 2 aluminum, 2 sol alloy and 2 iron; five fights; ten named achievement lines, from First Steps at 5 points down to Jump Master at 0.01; came out even; flew until the show's time ran out. He is the Oaks' center. The career sentence with that is a C114 box score: 14 points in 12 minutes on 7 of 10, and the same sentence goes on to Ty Jerome, Jonas Valanciunas, Gary Trent and Ben Simmons. The board line names only the leader, Marguerite Kimball-Ostrow, 49.08 achievement points, 0 credits, three cycles led, streak 3. His own row is what `standingsLeader` does not read (`scripts/buildNiaSlice.js:69–82`).

The same archive holds his windowed log for that night, and the reporter fact leaves it out on purpose (`scripts/undockedShowRecord.js:169–174`). The log: ship Theoria; copper, iron, sol alloy and aluminum at the Miaplacidus and Cervantes belts; Wanderer at Hatysa; at Nembus he hunted Patina-Grazers, his pulse laser only reaches at inner range, and another pilot's combat drone killed both before he landed a finishing blow; credits still 500. The fact's "five fights" does not say won or lost. Both of those counts are 0, and the line drops the parenthesis when they are (`:115–117`). The drone and the grazers are the scene behind that number.

**The quote is the other night.** His first night this cycle runs Sol, Alpha Centauri, Tau Ceti, Timberline, Arcturus, Ross 154 and Mimosa, no fights, even on credits. Its windowed log is the mast: left Sol with 500 credits, no cargo plan, a derelict sensor mast at Timberline, lithium in Arcturus. That same text sits on the Wednesday archive under `unwindowed`. `captainsLog` reads `entries` only (`:148–150`), so the mast is not Wednesday's sign-off. The question asked whether Wednesday's route was a plan and what part mattered. The quote that landed says he started with 500 credits in "a tin can with a mining laser bolted on," and that the part that mattered was the mast at Timberline. The tin can is not in either kept log. A log write that failed that night named a mining laser, a pulse laser, and a launch from Clearwater; the line that was kept does not. The article then sets the mast on the Maplevale route and prints them as one Wednesday.

His own week off the show is not in the six facts. C118 he watched the tape twice after a loss, and he disagreed with a Tribune column out loud to an empty kitchen. He lives in Lake Merritt.

**One draft slot holds the cycle.** The recap ledger marks four of the five nights filed, and all four point at the same stem. That file now holds the Wednesday piece. Mason's second night is the one not marked: Maplevale through Sol, 1,016 credits up, an open escrow flag. There is no week-in-review key for C118 in that ledger.

The piece also recalls a C114 Oaks line in which he says the crowd was locked-in. That recall is not one of the six facts. The career fact in the packet is the box score.

## Not applicable / hazard

- Do not read the Timberline mast as Wednesday. It is the other night's windowed log. On the Wednesday archive it is `unwindowed`, and the sign-off reader skips that list.
- Do not read "a tin can with a mining laser bolted on" as his log. Neither kept entry says it.
- Do not read five fights as five wins. Won and lost are both zero, so the fact line never says them. The log says a drone killed the grazers.
- "Credits still 500" is a balance in the log. The fact's zero is the night's change, written as even. The flag `credits_delta_windowed` is set on every projected night (`scripts/undockedShowContract.js:81`), not a mark that this zero is unsettled.
- The log is marked interpretation on the archive, not a fact of the same kind as the route. Handing it to the reporter is handing his words. It is not a second ore count.
- His board row was not in the packet. A standings file written after this piece was filed is not the row the desk had. The code that ran names the leader only.
- The C114 locked-in line is a recall of an Oaks piece. It is not this night.
- `buildNiaSlice.js` and `undockedShowRecord.js` are scripts. This note proposes. It does not change them.

## Verdict

**Verdict:** adopt — put that night's windowed log beside the route, the ore, and the fights, and keep the other night's log on the other night. The interview had the route and answered from the other night. His week off the show (the tape, the empty kitchen) belongs on him too. The board line should carry his own row when the sidecar has one. A ship, a mast, or a plan the log does not state is not the interview's to supply.

**Ignited plans:** none. A Claude seat files the row if this is accepted. Guest lanes do not.

## Changelog

- 2026-12-04 (grok) — Created. C118 Wednesday night against its log, the other night's mast, and the one draft slot.
