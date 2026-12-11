# grok brief — draft chaos-car lines for the line library (research-build, 2026-12-10, engine.395 Task 6)

**Write ONE file only: `docs/for-claude-review/2026-12-10-grok-chaos-lines.md`. Edit no other file, run no sheet write, no cron, no commit of code.** These are drafts; the builder approves every line word for word before anything loads.

Builder 2026-12-10: "ECL is a great place for variety , agy and grok are good at providing lines". Plan: `docs/plans/2026-12-10-chaos-reaches-the-right-desk.md` Task 6. Today a citizen hit by a chaos car gets `Street sweeper: parking ticket.` and every story scene is one fixed sentence (`utilities/chaosCarsConfig.js`, `narrativeSeed`) reprinted every week.

## What to draft

**A. Citizen life lines — pool `chaos.<vehicle>.<outcome>`, 5 lines each,** for every outcome in `utilities/chaosCarsConfig.js` that has a `lifeHistoryTag` on a vehicle whose scopes include `citizen` (19: cop_car ticket / pulled_over_warning / helped_by_police / arrested; ambulance minor_injury / medical_emergency / workplace_accident; oari_van welfare_check / deescalated / substance_intervention; mail_truck vital_document_delivered / lost_package / mail_theft_reported; street_sweeper parking_ticket / traffic_jam; bart_train signal_failure / door_fault_holds_the_line / platform_overcrowding / medical_hold_on_board). Shape: the house style of a LifeHistory line — a lowercase verb phrase about the person, no name, they/them ("came back to a ticket under the wiper and paid it before lunch"). Match the outcome's severity and its dial tag (`lifeHistoryTag`): a `Setback` line costs them something; `Recovering` / `Stabilized` ends better; `Transgression-Serious` (arrest) is serious, states no charge (the record holds none) and never says guilty. Two of the five for the train lines say the commute or the platform.

**B. Story scenes — pool `chaosScene.<vehicle>.<outcome>`, 4 lines each,** for every outcome with a `narrativeSeed` (20) plus ice_cream_truck `block_party_catalyst` (21 total). Shape of today's seed: one sentence, present tense, a scene a reporter can stand in ("A transformer blows — a block goes dark, freezers thaw, registers go cold."). The scene names no person and no neighborhood (the engine adds them). The block-party lines contain the words "block party". The ship lines are about the port and the work it brings or holds up.

## Rules

- Prosperity-era Oakland of this sim only. No real-world Oakland people, crime, politics, businesses or reputations; no real street names. Read `CLAUDE.md` §What GodWorld is.
- No engine words: no "chaos", "car", "dice", "roll", "tier", "outcome", "metric", no numbers that look like data.
- Nothing that sets what happens next (no "will be charged", "will close"); what happened, and how it felt.
- Variety: no two lines in a pool share an opening word or the same image.

## Format

One section per pool, a markdown table: `| # | Text |`. Put the pool key as the heading (`### chaos.street_sweeper.parking_ticket`). At the end, one line per pool you thought was hard and why.
