# agy review — engine.395 Task 6 chaos lines (grok drafts)

- **Date:** 2026-12-10
- **Drafts reviewed:** `docs/for-claude-review/2026-12-10-grok-chaos-lines.md` (179 lines: 19 life pools × 5 = 95; 21 scene pools × 4 = 84)
- **Brief:** `docs/for-claude-review/2026-12-10-rb-brief-grok-chaos-lines.md`; gates checked against `phase04-events/chaosCarsEngine.js:142-151,256-259` and `utilities/chaosCarsConfig.js:175-365`.
- **Verdict:** **SHIP-WITH-FIXES**

---

## Mechanical & Structural Checks (all 179 lines)

- **Pool completeness:** 19/19 life pools (5 lines each = 95) and 21/21 scene pools (4 lines each = 84) present and keyed to `utilities/chaosCarsConfig.js`.
- **Forbidden words / data numbers:** 0 hits (`chaos`, `car`, `dice`, `roll`, `tier`, `outcome`, `metric`, `guilty`, `will be`/`will close`, digits, real-world Oakland people/places/streets/businesses).
- **Formatting:** All 95 life lines are lowercase verb phrases (`they/them`, no names); all 84 scenes are present-tense one-sentence scenes (no person, no neighborhood); all 4 `block_party_catalyst` scenes contain `"block party"`; all 4 `bart_train` life pools have exactly 2 of 5 lines naming `commute` or `platform`.
- **Opening-word variety:** 0 duplicate opening words within any pool.
- **Engine gate note (`phase04-events/chaosCarsEngine.js:142-151`):** `parking_ticket` and `vital_document_delivered` are currently ungated in `CHAOS_OUTCOME_GATES` (unlike `cop_car.ticket` at `age >= 16`). `parking_ticket` inherently assumes a parked vehicle — recommend adding `parking_ticket: age >= 16` to `CHAOS_OUTCOME_GATES` at build; `bart_train` is already gated to `working` residents in `pickCitizenTarget_` (`chaosCarsEngine.js:256-259`).

---

## Findings & Rewrites

| Pool | Line # | Problem | Rewrite |
|---|---|---|---|
| `chaos.cop_car.ticket` | 3 | Repeats the pocket + paid-it image of line 1 (`in their pocket and paid it` / `in a coat pocket ... and paid it`); finding a ticket the next morning feels detached from a live stop. | `folded the yellow citation into their wallet and cut a planned stop off the week` |
| `chaos.cop_car.helped_by_police` | 5 | Repeats the escorted-home-from-fear image of line 3 (`walked to their building once the fear had left` / `way home with an escort ... had been afraid of`). | `sat under a warm awning while an officer called their family and stayed until the ride arrived` |
| `chaos.oari_van.welfare_check` | 5 | Repeats the `ended` + `steady/steadier` phrasing of line 3 (`were steadier when the visit ended` / `ended the check ... voice steady`). | `took a glass of water at the doorway and let their shoulders drop before the van pulled away` |
| `chaos.mail_truck.vital_document_delivered` | 2 | Ungated outcome (a minor can draw it); standing in line at a counter for urgent paperwork assumes an adult errand. | `opened a sealed envelope from the city and spent the afternoon sorting out what it asked for` |
| `chaos.mail_truck.vital_document_delivered` | 3 | Ungated outcome (a minor can draw it); carrying a stamped form across town assumes an adult bureaucracy errand. | `carried a stamped form back to the porch and left it where the household could not miss it` |
| `chaos.mail_truck.lost_package` | 2 | Ungated outcome (a minor can draw it); `"set the table without the order"` assumes a household adult ordering groceries/dinner. | `checked the porch three times before dusk and had to borrow what the box was meant to bring` |
| `chaos.mail_truck.lost_package` | 3 | Ungated outcome (a minor can draw it); calling and paying over again for a replacement assumes an adult payment method and repeats `"paid"` from line 1. | `heard the parcel was gone for good and had to do without the thing they had been waiting on` |
| `chaos.mail_truck.mail_theft_reported` | 4 | Ungated outcome (a minor can draw it); paying to re-send stolen mail assumes an adult budget/errand. | `picked torn scraps out of the hedge and realized the envelope they waited on was gone` |
| `chaos.mail_truck.mail_theft_reported` | 5 | Ungated outcome (a minor can draw it); `"a missing check they had been counting on"` assumes an adult paycheck/check. | `came home to an open slot and nothing left inside where the week's mail should have been` |
| `chaos.street_sweeper.parking_ticket` | 3 | Wrong mechanism: `"fed the meter too late"` is a parking-meter violation, not a street-sweeper citation. (Also note: `parking_ticket` lacks an `age >= 16` gate in `CHAOS_OUTCOME_GATES`.) | `missed the morning sweeping window by minutes and carried the citation home in their bag` |
| `chaos.street_sweeper.traffic_jam` | 1 | Ungated outcome (a minor can draw it); `"lost light after light while the sweeper held the lane"` assumes driving a car. | `missed the bus connection while the sweeper held the lane and had to tell someone they were stuck` |
| `chaosScene.cop_car.arrested` | 3 | Wrong vehicle cue: `"waiting van"` reads like `oari_van`, not `cop_car`. | `Neighbors watch from stoops as the walk to a waiting cruiser takes the last of the talk.` |
| `chaosScene.ambulance.workplace_accident` | 4 | Repeats `"the aisle"` image from line 2 (`An apron lies in the aisle` / `mark the aisle`). | `Boot prints and a dropped clipboard trail out the back ramp toward the waiting lights.` |
| `chaosScene.oari_van.substance_intervention` | 2 | Repeats the van-for-treatment + street-settling image of line 1 (`ride leaves the curb for treatment ... corner lets its breath out` / `Treatment ... where the van points ... sidewalk settles`). | `Soft talk replaces the siren at the door, and a treatment intake takes the place of a cell.` |
| `chaosScene.building_inspector.code_violation_cited` | 1 | Awkward phrasing: `"A citation holds a notice to the glass"` — tape holds the notice; the citation is the notice. | `Fresh tape holds a citation to the glass, and the listed violation sits right behind it.` |
| `chaosScene.mail_truck.mail_theft_reported` | 3 | Repeats the pried-metal + scattered-paper image of line 2 (`Pried metal and scattered envelopes` / `Bent flaps ... loose pages`). | `Neighbors compare empty slots at the curb while a postal clerk notes the broken locks.` |
| `chaosScene.mail_truck.tax_audit_notice` | 3 | Repeats the `"notice"` + `"the books"` image of line 1 (`audit notice ... books come down` / `notice that asks for the books`). | `Coffee goes cold beside the open folders, and the shop unlocks late around the paperwork.` |
| `chaosScene.mail_truck.lost_contract_notice` | 2 | Vague noun: `"around the ending"` does not name what ended. | `Staff cluster around the cancellation letter before the lunch boards go up.` |

---

## Count

- **Total lines reviewed:** 179 (95 citizen life lines + 84 story scenes)
- **Clean:** 161
- **Flagged:** 18 (11 citizen life lines, 7 story scenes)
