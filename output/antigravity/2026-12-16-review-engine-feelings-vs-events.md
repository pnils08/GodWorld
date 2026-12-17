# Engine, Wake & ECL Audit: Feelings vs. Events and Unverified Citizen Claims

- **Date:** 2026-12-16
- **Lane:** `agy` (Antigravity — read-only audit, no code changes)
- **Builds on:** `output/engine-sheet/2026-12-16-forced-narrative/FINDINGS.md` (Claude four-lane forced-narrative sweep)
- **Verdict:** **HOLD** (for pre-C121 / next cleanup pass — numerous `LifeHistory`, wake-prompt, and ECL paths currently inject feelings instead of events, or assert false facts that contradict the citizen's own row and push wake crons back onto real-world Oakland priors)

---

## Core Principle Audited Against

- **Event (engine's job):** Something external that happens *to* the citizen (good or bad) → updates state and moves dials.
- **Feeling / Reaction (cron wake's job):** How the event made them feel, or what they said/did *because* of it → expressed when the cron boots as that citizen and answers wake questions.
- **Hardcoded Claim Failure Mode:** When an event asserts a fact about a citizen that contradicts their own ledger row (e.g., tight on rent when wealthy, "kids" when childless, "drove home" when car-free, "at work" when unemployed/retired, "bars/romance" on a 7-year-old), the wake cron sees contradicting state and falls back to its base-model training (real-world Oakland).

## Classification & Disposition Key

- **Class A — Feeling / Reaction (not an event):** Engine or wake builder tells the cron how the citizen feels, thinks, or emotionally reacted.
- **Class B — Hardcoded / Unverified Claim:** Event asserts a citizen fact without gating on the citizen's actual fields (`BirthYear`, `MaritalStatus`, `NumChildren`, `HouseholdId` size, `lifestate`, `WealthLevel`/`DebtLevel`/rent burden, car ownership, church membership, etc.).
- **Class C — Citizen Action / Posture (borderline tier for builder ruling):** Engine decides a citizen's behavioral response, coping choice, moral action, or life posture.
- **Disposition:** `PURE REMOVAL` (no external event underneath) vs. `STRIP TO BARE FACT` / `GATE` (real event exists, strip feelings or add missing gate).

---

## 1. Highest-Risk Findings (Top Blast Radius)

| Priority | Where | Class | Concrete `input -> wrong output` Contradiction | Overlap w/ `FINDINGS.md` |
|---|---|---|---|---|
| 1 | `runRelationshipEngine.js:431-433`, `runHouseholdEngine.js`, `runNeighborhoodEngine.js:519-529`, `generateGenericCitizenMicroEvent.js:503-526` | **B** | **Zero `BirthYear` age gate** in 4 Phase-4/5 texture engines → a 7-year-old draws `"exchanged Valentine's greetings with someone special"`, `"got a stool at the sports bar by the Coliseum"`, `"prepared Thanksgiving meal at home"`, or `"followed playoff updates on their phone"`. | **NEW** |
| 2 | `lib/citizenDials.js:123` (`TAG_WORDS`) + `lib/wakePerception.js:1104-1105` | **B / A** | `friction` → `'a hard squeeze on the money'` on BART/mail/crime-disorder rows; `stumble` → `'a stretch without work'` on employed citizens/CEOs/officials; `strain` → `'the same strain again'` on first-week overwork. | Extends #6 |
| 3 | `lib/resonanceRecall.js:147-172` + `generateCitizensEvents.js:4141-4154` (`biasReadback` / `S.biasIntents`) | **A / B** | 15% chance + 50/50 coin flip on a random public figure writes `MemoryRegisters.biases` without checking `Relationship_Bonds` → wake prompt says `"People you have history with: X, a close friend"` AND `"Opinions you carry: You've never trusted X."` | **NEW** |
| 4 | `phase05-citizens/generateCitizensEvents.js:2680-2794` (`DOMAIN_MOMENTS` `baseDaily`) | **A / B / C** | Universal ungated pools fire on every adult: `"drove the whole way home"` (car-free commuters), `"traded produce over a fence"` (apartment renters), `"checked in with a relative"` (no family), `"felt unexpectedly nostalgic at the smell of rain"` (dry day), plus 100%-feeling `reflection` & `identity` pools. | **NEW** |
| 5 | `phase02-world-state/applyWeatherModel.js:902-1278` & `phase07-evening-media/mediaFeedbackEngine.js:1041-1117` → `generateCitizensEvents.js:4328, 4351` | **A / B** | 25% of citizens per cycle get weather feelings (`"felt unusually short-tempered"`, `"felt a wave of nostalgia"`) or citywide flood/storm claims (`"moved what they could off the ground floor"` on hospitalized/4th-floor residents; `"lost power"` with no outage model). 20% get media feelings (`"felt unsettled by the news"`, `"had crisis fatigue"`). | **NEW** |
| 6 | `phase05-citizens/generateCitizensEvents.js:3992-4004`, `3612-3613`, `2563` | **B** | Solo 1-person `HouseholdId` gets `"the whole household traded theories over dinner"`; roommates get `"an anniversary dinner"`; broke households get `"word of a windfall"` ($0 added); nurses/teachers/mayors (`worksAtAll_`) get `"counted the register twice before closing up"`. | **NEW** |
| 7 | `phase05-citizens/runHouseholdEngine.js:568, 573`, `408-415`, `467-473` | **B / A** | `GAME_NIGHT_HOUSEHOLD_` has no `numKids` gate → single childless adult gets `"let the kids stay up to watch the streak"`; citywide `econMood <= 35` forces millionaire (`WealthLevel=12`) into `"looked for ways to cut household costs"`; orphans get `"spent quality time with father at home"`. | **NEW** |
| 8 | `phase05-citizens/runYouthEngine.js:252, 268, 286-313, 734-745` | **B / A / C** | All 18–22yo (including full-time line cooks & unemployed) draw `"switched majors"` / `"signed the first lease with a co-signer"`; 13-year-olds draw `"drove alone for the first time"` & college acceptance emails; teens fabricate `"spoke for two minutes at the council meeting"` & `"wrote a letter to the Tribune"`. | **NEW** |
| 9 | ECL structural gate bugs (`generateCitizensEvents.js:4511, 3291`; `ecl-live.json`) | **B / A** | 9 of 17 `faith.*` rows omit `$CONGREGATION` and fire on non-churchgoers; all 10 `with.child` rows (`R1209–R1218`) don't filter `$CONTACT` to minors (`"walked [adult spouse/roommate] to school"`); `work.tech`/`work.hospital` (`R214, R215, R229`) & `undocked` (`R849, R850`) fire on unemployed/retired; `economy.rehearsal` (`R3`, weight 60) and `civicRole` `R642` still ON post-12-14. | Extends #8, #9 |
| 10 | `lib/wakePerception.js:337, 1226-1252, 256, 57-80` + `lib/citizenDials.js:22, 26` | **B** | Hospitalized/critical citizens told `"out of work and looking"`; dead `rivalry`/`tension` bond told `"<Deceased>, someone close to you, died"`; Tier-4 `Taqueria Owner` told `"People in this city know your name"`; divorced citizen still fed `"Your life so far: married X"`; retired citizen with `drive >= 80` told `"working themselves thin"`. | **NEW** |

---

## 2. Class B — Hardcoded / Unverified Claims That Contradict the Citizen

### 2.1 Wake-Side Translation & Prompt Layer (`lib/`, `scripts/`)

- **`lib/citizenDials.js:123` (`TAG_WORDS.friction`, `stumble`, `strain`) → `lib/wakePerception.js:1104-1105`** *(extends `FINDINGS.md #6`)*
  - `friction: 'a hard squeeze on the money'` fires on `bart_train` delays, `cop_car` warnings, `mail_truck`, `crime.victim.disorder`, and `hood` safety pressure → wealthy debt-free citizen (`Income $250k, No debt`) told `"What the last stretch threw at you: a hard squeeze on the money."`
  - `stumble: 'a stretch without work'` fires on any work-setback reflection classified as `Stumble` (`lib/reflectionClassifier.js:66`) → employed CEO/official told `"a stretch without work."`
  - `strain: 'the same strain again'` fires on first-week `overwork` (`utilities/citizenDialMap.js:504`) with no prior strain.
  - **Disposition:** `PURE REMOVAL` of `thrown()` / `TAG_WORDS` from `renderStanding()` (the raw `LifeHistory` lines are already in `Real things from your life recently:`).

- **`lib/wakePerception.js:306-310, 337` (`outOfWorkOf390`, `identityLine`)** *(NEW)*
  - Writes `"You are <Name>, <age> a <occ> out of work and looking, living in <nh>, Oakland."` even when `Status` is `'hospitalized'` or `'critical'` (or when the citizen owns a business).
  - **Disposition:** `STRIP TO BARE FACT` — drop `"and looking"` → `"out of work"`.

- **`lib/wakePerception.js:1226-1236, 1251-1252` (`livedEventsFrom`, `renderLivedLine`)** *(NEW)*
  - Scans active `Relationship_Bonds` sorted by `Intensity` without filtering `BondType`, then hardcodes `bond: 'someone close to you'`.
  - `input -> wrong output`: Deceased rival (`BondType: 'rivalry', Intensity: 8`) → wake prompt says `"People you have history with: <Deceased>, someone you butt heads with"` AND `"This week, <Deceased>, someone close to you, died."`
  - **Disposition:** `STRIP TO BARE FACT` — carry `BondType` and render neutral `"someone you knew"` / `BOND_PHRASE`.

- **`lib/wakePerception.js:251-260` (`stationLine`)** *(NEW)*
  - Regex `\b(Mayor|Council|Chief|Director|Deputy Mayor|District Attorney|Founder|Owner|General Manager|Manager|Coach|A's|Oaks)\b` matches Tier-4 `Taqueria Owner`, `BART Station Manager`, `Youth Soccer Coach` → tells ordinary Tier-4 citizen `"People in this city know your name and what you do"`.
  - **Disposition:** `GATE` — remove generic `Owner`/`Manager`/`Director`/`Founder`/`Coach` tokens; gate on `holdsOffice || (tier >= 1 && tier <= 2) || feedNamed`.

- **`lib/wakePerception.js:57-80` (`MILESTONE_TAGS`, `loadLifeArc`)** *(NEW)*
  - `MILESTONE_TAGS` omits `Divorce` → divorced citizen gets `"You're divorced"` (`loadFamily`) alongside `"Your life so far: married X"` (`loadLifeArc`).
  - **Disposition:** `GATE` — include `Divorce` in `MILESTONE_TAGS` (or suppress prior `Wedding` when divorced).

- **`lib/citizenDials.js:22, 26` (`POLES.drive[3]`, `POLES.composure[0]`)** *(NEW)*
  - `drive >= 80`: `"can't switch off, working themselves thin"` fires on `Status = Retired` / `Unemployed` (e.g. `POP-00001` Vinnie Keane, Retired, `drive = 100`).
  - `composure < 20`: `'frayed, feels everything hard and sleeps badly'` asserts sleep state not tracked in the ledger.
  - **Disposition:** `STRIP TO BARE FACT` — pure temperament (`"driven, can't switch off"`, `"frayed, quick to feel strain"`).

- **`scripts/citizen-wake.js:428` (`rippleLine`)** *(NEW)*
  - When `e.affect` is blank, fabricates `; they seemed preoccupied.`
  - **Disposition:** `STRIP TO BARE FACT` — end at `'.'` when `!seemed || seemed === 'flat'`.

- **`lib/provocationBank.js:128, 280-286` (`workOf`, `leisure_spot`)** *(NEW)*
  - `leisure_spot` has no `dayparts` restriction (fires at 7:30 AM: `"After a day as a <Role>..."`) and `workOf` omits `injured`/`recovering` (and hospitalized citizens still get `"where in <nh> do you go to feel like yourself?"`).
  - **Disposition:** `GATE` — restrict to afternoon/evening/night and gate off when `has_(s.healthLine)`.

- **`scripts/work-wake-packages.json:75, 251-252` (`proj-health-center`, `player-mark-aitken`)** *(NEW)*
  - Hardcodes `"A building site treats nobody, and you say so."` (false once `INIT-005` opens) and `"pending free agent"` (false if Aitken re-signs/retires/trades).
  - **Disposition:** `PURE REMOVAL` of hardcoded status claims from static config.

### 2.2 Engine Core (`phase05-citizens/generateCitizensEvents.js` & `phase04-events/`)

- **`phase05-citizens/generateCitizensEvents.js:2680-2794` (`DOMAIN_MOMENTS`)** *(NEW)*
  - All 8 sources map to `"universal"` in `isEventEligible_` (no family, housing, weather, or car gates):
    - `:2788` `"drove the whole way home without remembering a single turn"` → car-free transit commuters / 90-year-old non-drivers.
    - `:2682-2692` (`source:familyLife`) `"checked in with a relative"`, `"played a relative's voicemail"`, `"wrote half a letter to family"` → citizens with zero family/relatives.
    - `:2745` `"traded produce over a fence and came out ahead"` → high-rise apartment renters.
    - `:2698` `"wind rattling the window frame"` & `:2714` `"smell of rain on warm pavement"` → ignores `S.weather`.
    - `:2702` `"unpacked a box that had stayed sealed since the last move"` → citizens who never moved.
    - `:2715` `"realized the week had passed without a single thing worth retelling"` → citizens who had major events that cycle.
  - **Disposition:** `PURE REMOVAL` (no real external event underneath) or strict gating on actual car/family/weather/move fields.

- **`phase05-citizens/generateCitizensEvents.js:2563` & `:3964` (`neighborhoodStatePool_`)** *(NEW)*
  - `"counted the register twice before closing up, just in case"` gated only on `worksAtAll_` → fires on Nurses, Teachers, Mayors, Lawyers whenever hood `crimeByNeighborhood >= 1`.
  - **Disposition:** `GATE` on retail/food/cashier roles or `PURE REMOVAL`.

- **`phase05-citizens/generateCitizensEvents.js:3992-4004` (local chaos household variants)** *(NEW)*
  - `"rode it out together at home..."`, `"the whole household traded theories over dinner..."`, `"checked on each other by text..."` gated only on `if (hhId)` — does **not** check household member count `>= 2` → fires on 1-person `solo` households.
  - **Disposition:** `GATE` on `hhMembers[hhId].length >= 2`.

- **`phase05-citizens/generateCitizensEvents.js:3600-3615` (`HH_QUIET_POOL` / `HH_CRISIS_POOL`)** *(NEW)*
  - Gated only on `hhMembers.length >= 2`:
    - `:3613` `"an anniversary dinner grew past the table..."` → fires on roommates or single parent + child (no `MaritalStatus === 'married'` check).
    - `:3612` `"word of a windfall reached the house..."` → fabricates a windfall with `$0` added to `Income`/`NetWorth`/`HouseholdSavings`.
  - **Disposition:** `GATE` anniversary on married pair; `PURE REMOVAL` of unbacked windfall (or wire to real wealth delta).

- **`phase05-citizens/generateCitizensEvents.js:2624-2652` (`faithPool_`)** *(NEW)*
  - Gated only on `fev.neighborhood === neighborhood` — never checks `congregationFor_(popId)` → non-religious or different-tradition citizens get `"joined the <holyDay> observance at <orgName>"` (and feeds `processFaithJoins_`).
  - **Disposition:** `GATE` attendance on congregation membership; non-members only get external street observation (`"passed <orgName>..."`).

- **`phase05-citizens/generateCitizensEvents.js:2979-2997, 3190-3195` (`gameNightPool`, `sportsSeasonPools`)** *(NEW)*
  - Weighted by `fandom` (`0.5..1.5`) but **not gated out for `fandom = 0`** → non-fans get `"wore the cap on the morning walk"`, `"left the cap at home for the first time in weeks"`, `"watched the finish from a packed bar"`.
  - **Disposition:** `GATE` fan-behavior lines on `fandom >= 60`; keep non-fans strictly to street-level external observations.

- **`phase05-citizens/generateCitizensEvents.js:4209-4212` (`debtLvl >= 4`)** *(NEW)*
  - `"noticed the listing price on a place like theirs and read it twice"` (`econ:tight`) gated only on mint-rolled `DebtLevel >= 4` → fires on wealthy homeowners (`WealthLevel = 9`, `HousingType = owned`).
  - **Disposition:** `PURE REMOVAL` or gate on live rent burden.

- **`phase05-citizens/generateCitizensEvents.js:345` (`service-labor`) & `:4092-4097` (`retiredPool`) & `:3071` (`rivalryPool`)** *(NEW)*
  - `:345` `"caught the early bus with the shift crowd"` fires on retired/unemployed/WFH residents of `service-labor` hoods (`universal`).
  - `:4092` `"took the long morning walk that used to be a commute"` / `:4097` `"old crew"` assumes prior walking commute/crew for all retirees.
  - `:3071` `"noticed subtle friction in professional circles"` fires on unemployed/retired citizens with a rivalry bond.
  - **Disposition:** `STRIP TO BARE FACT` (`"saw the early shift crowd at the bus stop"`) or `PURE REMOVAL`.

- **`phase04-events/generateGenericCitizenMicroEvent.js:503-526` (missing `BirthYear` gate)** *(NEW)*
  - Never reads `BirthYear` → infants and toddlers draw `"stopped by a Temescal cafe"` (`:136`), `"followed playoff updates on their phone"` (`:269`), `"caught playoff highlights at a cafe"` (`:274`).
  - **Disposition:** `GATE` with `age >= 18` exclusion (minors belong in `runYouthEngine.js`).

### 2.3 Phase 05 Subsystems (`phase05-citizens/*.js`)

- **`runHouseholdEngine.js:568, 573, 408-415, 452, 467-473, 515-520`** *(NEW)*
  - **Zero `BirthYear` gate** (6-year-old draws `"prepared Thanksgiving meal at home"` / `"discussed household budget concerns"`).
  - `GAME_NIGHT_HOUSEHOLD_` (`:568, 573`) has **no `numKids > 0` gate** → single 22-year-old draws `"let the kids stay up to watch the streak go on"`.
  - Mother's/Father's Day (`:408-415`) has no living `ParentIds` check; `hospitalStrainPool` (`:515-520`) assumes family/work/school runs; `:170, 452, 569` assume a porch.
  - Macro `econMood <= 35` / `>= 65` (`:467-473, 153`) forces budget-cutting onto `WealthLevel = 12` millionaires and `"felt secure about the household's financial situation"` onto `DebtLevel = 6` unemployed citizens.
  - **Disposition:** `PURE REMOVAL` of macro-econ/porch/ungated-family filler; `GATE` any remaining household lines on `BirthYear`, `HouseholdId` member count `> 1`, `numKids > 0`, and living `ParentIds`.

- **`runRelationshipEngine.js:199-337, 431-433`** *(NEW)*
  - **Zero `BirthYear` gate** and **zero `Relationship_Bonds` / `MaritalStatus` / `ParentIds` gate** → 7-year-old draws `"exchanged Valentine's greetings with someone special"` (`:325`); isolated orphan with 0 bonds draws `"called a parent to express appreciation"` (`:330`) and `"gathered with family for Easter"` (`:303`).
  - **Disposition:** `PURE REMOVAL` (real relationship changes belong in `bondEngine.js`).

- **`runNeighborhoodEngine.js:69, 106-120, 159-161, 180-182, 218, 235-238, 251, 519-529`** *(NEW)*
  - **Zero `BirthYear` gate** in event loop → 7-year-old in East Oakland draws `"got a stool at the sports bar by the Coliseum without trying"` (`:238`); car-free Rockridge resident draws `"circled College Ave twice for parking on a Saturday"` (`:161`).
  - **Disposition:** `GATE` bar/nightlife lines on `age >= 21` and `PURE REMOVAL` of car/parking/office-commute assumptions.

- **`runYouthEngine.js:171, 182, 230, 244, 252, 265-268, 286-313, 734-745`** *(NEW)*
  - `college` pool (`:286-313`) fires on **all** 18–22yo regardless of enrollment/job → 20-year-old Line Cook draws `"switched majors"` / `"signed the first lease with a co-signer"`.
  - `13–17` pool has no sub-age gate → 13-year-old orphan draws `"learned to drive... with a parent gripping the door"` (`:252`), `"drove alone for the first time"` (`:268`), and `"got the acceptance email"` (`:267`).
  - `:171, 182, 244` assume cat, dog, and garage.
  - **Disposition:** `PURE REMOVAL` of ungated college/pet/garage/car lines; sub-gate senior milestones to `17` only.

- **`applyGameNightMoments.js:40-59, 80, 139-232`** *(NEW)*
  - Zero checks on `MaritalStatus`, `NumChildren`, car, or house → single childless staffer draws `"told the kids it was a long season"` (`:164`) or `"told the family the scan looked fine"` (`:139`); car-free apartment renter draws `"sat in the driveway"` (`:54`), `"stood in the yard"` (`:220`), `"drove home with the radio off"` (`:40`); rookie/new-team vet draws `"old photos from the first year with the club"` (`:80`).
  - **Disposition:** `STRIP TO BARE FACT` (game result/trade/injury/award only for named players/staff).

- **`runCareerEngine.js:577-578, 804-838, 1383, 1461`** *(NEW)*
  - `:1461` `"felt the holiday rush in service industries"` fires for all workers (including software engineers); `:577-578` `"floor manager"` / `"shift lead"` fires for paralegals/accountants; `:813, 1383` assume bus/commute.
  - **Disposition:** `STRIP TO BARE FACT` (generic employer promotion/write-up) and `PURE REMOVAL` of sector/commute assumptions.

- **`runEducationEngine.js:42, 46, 55, 374-375, 387`** *(NEW)*
  - Targets all `age >= 15` without student/retiree/parent check → 80-year-old retiree draws `"attended a professional development session nearby"` (`:46`); 60-year-old childless adult draws `"attended a youth program hosted at the arena"` (`:55`) and `"prepared learning materials for the new school year"` (`:387`).
  - **Disposition:** `PURE REMOVAL` of ungated education texture filler.

- **`runCivicRoleEngine.js:65-67, 82-89, 194-208`** *(NEW, parallels `FINDINGS.md #2/#7`)*
  - `civicRoleThirds_` labels the bottom third of a booming city as `"Quiet registers on the {hood} corridor"` / `"slow weeks"`; `safety.down` invents `"damage from a rough night"` with no break-in record.
  - **Disposition:** `GATE` on absolute declines / actual `S.businessClosures` & crime incidents.

- **`generateCivicModeEvents.js:312` & `generateMediaModeEvents.js:152, 179, 250, 275`** *(NEW)*
  - Unmarried childless CIV official draws `"caught up with family after a long day"` (`:312`); car-free reporter draws `"walked home... instead of driving"` (`:275`); data reporter fabricates `"flagged a statistical anomaly in city budget filings"` (`:250`) with zero audit/budget anomaly.
  - **Disposition:** `PURE REMOVAL`.

- **`generationalWealthEngine.js:525, 558` & `householdFormationEngine.js:1683`** *(NEW)*
  - `:525` `"keep the household afloat"` fires on single/unhoused citizens; `:558` `"savings crossed six figures — years of steady weeks did that"` fires even when $100k came from a random windfall (`:514`).
  - `householdFormationEngine.js:1683` writes `'— a partial, money is still tight'` from `HouseholdSavings` alone, ignoring personal `NetWorth`.
  - **Disposition:** `STRIP TO BARE FACT` (`'debt rose'`, `'savings crossed $100,000'`, `'received a $X grant from <program>'`).

- **`migrationTrackingEngine.js:448-467, 1084` & `neighborhoodTrajectoryEngine.js:223-225, 435` & `educationCareerEngine.js:646`** *(extends `FINDINGS.md #2, #12`)*
  - `processSettledInCheck_` (`:455-460`) declares `'same problems, new address'` solely because the destination hood is in the relative bottom third (`decay`), even if the citizen cut their rent burden in half.
  - `educationCareerEngine.js:646` divides `cyclesSincePromotion` by `2` instead of `52` (26× inflation → `"not advanced in 60 years"`).
  - **Disposition:** `STRIP TO BARE FACT` (`'ten weeks in ' + hood`), fix `/ 2` → `/ 52`, gate cooling hooks on absolute declines.

### 2.4 World-State, Weather, Pressure & Hooks (`phase02`, `phase03`, `phase06`, `phase07`, `phase08`, `utilities`)

- **`phase02-world-state/applyWeatherModel.js:1115-1117, 1161-1164` → `generateCitizensEvents.js:4328`** *(NEW)*
  - Pushes `'moved what they could off the ground floor'`, `'waded past a flooded intersection'`, `'lost power for part of the night'`, `'boarded up ahead of the storm'` into citywide `S.weatherEventPools.special` → random 25% of citizens (including hospitalized/hillside/4th-floor residents) get these in `LifeHistory` with no outage or flood-zone model.
  - **Disposition:** `PURE REMOVAL` from citizen `LifeHistory` (real weather observables already live in `S.weatherEvents`).

- **`utilities/citizenDialMap.js:625-644` (`PRESSURE_TEXT`)** *(NEW)*
  - `debt` (`:627`): `'borrowed against next month to close this one'` fires on `debt >= maneuverRetreatDebt` even when the citizen *paid down* debt that cycle.
  - `hood` (`:632-642`): `'brought the folding chairs in off the stoop'`, `'left the porch light on'`, `'saw the patio tables outside the café clear out'` fire on high-rise renters and hoods with no cafés.
  - **Disposition:** `STRIP TO BARE FACT` (underlying state is real: rent burden, debt level, unemployed week, hood crime bar — record bare state or rely on `DialState.pressure` without domestic/porch/new-borrowing fiction).

- **`phase07-evening-media/textureTriggers.js:361-376`** *(NEW)*
  - `neighborhoodTextures` (`'Sidewalk cafes and shops busy'`, `'Dog walkers out in numbers'`, `'Unusually quiet block'`) rolled purely by `rng() < neighborhoodTextureRate` with **zero** weather/business/map check, then promoted to `S.storySeeds` (`applyStorySeeds.js:1394-1411`), which inflates next-cycle `applyCityDynamics_` `COMMUNITY` counts.
  - **Disposition:** `PURE REMOVAL`.

- **`phase07-evening-media/storyHook.js:1094, 1108, 1362` & `phase08-v3-chicago/v3NeighborhoodWriter.js:837`** *(NEW)*
  - `storyHook.js:1362`: `catalystCount >= 5` across static citizen archetypes emits `'Multiple Catalyst personalities active... Watch for disruption'` in a 0-event cycle.
  - `storyHook.js:1094`: senior mortality labeled `'losing senior residents... Where did they go — closer to family?'`
  - `v3NeighborhoodWriter.js:837`: stamps `'Shock event zone'` on any `EmployerCharacter === 'institutional'` hood whenever `S.shockFlag === 'shock-flag'`, even if the shock occurred elsewhere.
  - **Disposition:** `PURE REMOVAL` for `:1362`; `STRIP TO BARE FACT` for `:1094`; `GATE` `:837` on the actual shock neighborhood.

- **`phase06-analysis/economicRippleEngine.js:1089, 1118` & `phase03-population/deriveDemographicDrift.js:87-226`** *(NEW)*
  - `economicRippleEngine.js:1118` claims `'A rough week for the home team leaves sports bars quieter'` without checking nightlife volume.
  - `deriveDemographicDrift.js:176-220` invents group motives (`"Elder outflow (civic strain)"`, `"Family outflow (safety concerns)"`) from macro scalars without checking moves.
  - **Disposition:** `PURE REMOVAL` of unverified narrative/motive strings.

---

## 3. Class A — Feelings & Reactions Fired by the Engine (Not Events)

These tell the cron *how the citizen feels, thinks, or reacted* with no external event — or tack an emotional verdict onto an event so the cron can't form its own reaction.

### 3.1 Wake-Side Prompt Layer
| File:Line | Quoted String / Mechanic | Writes / Reaches | Disposition |
|---|---|---|---|
| `lib/resonanceRecall.js:147-172` + `lib/citizenWakePrompt.js:67-69` | `Opinions you carry: You've never trusted <Name>` / `You don't much care for <Name>` / `You think highly of <Name>` (from 50/50 coin flip in `generateCitizensEvents.js:4141-4154`) | `citizen-wake.js`, `citizenVoice.js` | `PURE REMOVAL` |
| `lib/resonanceRecall.js:120-138` | `Sometimes you still think about the version of you that stayed` / `the life that marriage might have been` | `citizen-wake.js`, `citizenVoice.js` | `PURE REMOVAL` (or bare `"Earlier in your life: <txt>"`) |
| `scripts/work-wake-packages.json:100, 252, 276` | `"quietly frustrated"` (Elena), `"impatient"` / `"who is slow"` (Varek), `"The contract question sits under everything"` (Aitken) | `cron-work-wake.js` | `PURE REMOVAL` (wire `dials.disposition`) |
| `lib/nextChapter.js:81` | `Someone asked you this week, and it has stayed with you: "..."` | `[Question]` wakes | `STRIP TO BARE FACT` (`Someone asked you this week:`) |
| `lib/citizenDials.js:124-128` | `setback: 'a real setback'`, `transgression: 'a line you crossed'`, `resisted: 'a temptation you turned down'`, `money: 'a money week that mattered'` | All citizen wakes via `thrown()` | `PURE REMOVAL` |
| `scripts/cron-work-wake.js:287-293` & `lib/wakePerception.js:697-717` | Injects standing mood/plot lines from `.claude/agents/*/IDENTITY.md` (e.g., Varek `"blunt and impatient"`, retired Vinnie `"Twilight, refused as a verdict"`) | `cron-work-wake.js`, voiced citizen wakes | `STRIP` mood/plot claims |

### 3.2 Citizen `LifeHistory` Writers (`phase02`, `phase04`, `phase05`, `phase07`)
| File:Line | Quoted Feeling / Reaction Strings | Underlying Event? | Disposition |
|---|---|---|---|
| `generateCitizensEvents.js:196-209, 2541-2548` (`HOOD_REACTIONS_`) | `"complained about the neighborhood to anyone who'd listen"`, `"felt quietly lucky to call <hood> home"`, `"vented about <hood> on the walk home"` | None (relative-mean `decay`/`growth`) | `PURE REMOVAL` |
| `generateCitizensEvents.js:152-159, 4729-4734` (`GRIEF_RESPONSE_POOL_`) | `"paused over a small reminder..."`, `"made room for a memory..."`, `"let a call go unanswered..."` | None (death already logged earlier) | `PURE REMOVAL` |
| `generateCitizensEvents.js:1553-1596, 4160-4163` (`unlivedEchoEntry_`) | `"wondered briefly about the life that marriage might have been"`, `"missed the working years for a heartbeat"` | None | `PURE REMOVAL` |
| `generateCitizensEvents.js:1230-1304, 3046-3052` (`TONE_BEATS`, `templatePool`) | `"felt watched near $VENUE"`, `"left $VENUE feeling lighter than expected"`, `"left $VENUE feeling something unnamed"`, `"realized the situation is shifting"`, `", thinking about " + motif` | Bare encounter only (`crossed paths with $CONTACT at $VENUE`) | `STRIP TO BARE FACT` / `PURE REMOVAL` |
| `generateCitizensEvents.js:320-321` (`citizenSpotLines_`) | `"was glad to see <Name> steadier again"`, `"felt a lift at <Name> after the win"` | Yes (spot recovery / post-game crowd) | `STRIP TO BARE FACT` |
| `generateCitizensEvents.js:331-364, 2185-2224, 2605-2608` | ~30 `"felt the neighborhood's..."` / `"enjoyed..."` / `"appreciated..."`, `"felt watched but not necessarily safer"`, `"picked up on a heaviness around <hood>"` | Only observable street/patrol fact | `PURE REMOVAL` / `STRIP` |
| `generateCitizensEvents.js:2709-2792` (`DOMAIN_MOMENTS`: `reflection`, `identity`, `listening`, `curiosity`) | Entire 12-line `reflection` pool, 9-line `identity` pool (`"felt quietly proud"`), `listening` reactions (`"was annoyed, briefly, by the hope in it"`, `"felt weirdly invested"`) | None | `PURE REMOVAL` |
| `generateCitizensEvents.js:2412, 2440, 2809-2810, 2840, 2870, 2905, 2913, 2918, 3012, 3039-3040` | `"still buzzing from last night's celebrations"`, `"felt lucky, this once"`, `"felt a subtle shift in the city's tone"`, `"felt uplifted"`, `"felt unsettled"`, `"sensed optimism"`, `"had opinions about it"` | Only `civicNewsPool` (`iName went down at council`) | `PURE REMOVAL` / `STRIP` |
| `generateCitizensEvents.js:3059-3096, 3112, 3127-3188, 4097-4098, 4233-4307` | Bond/arc/mentor feelings (`"felt reassured"`, `"felt the old edge return"`), `"felt the pressure of being watched"`, all 4 `creationDayTexts`, `"felt grateful..."` holiday lines, `"left work thinking about..."` | None | `PURE REMOVAL` |
| `phase04-events/generateGenericCitizenMicroEvent.js:88-302, 586-595` | `moodPool` (`"felt a moment of nostalgia"`, `"felt a bit restless"`), `creationDayPool`, `neighborhoodPool` (`"felt..."`/`"enjoyed..."`), `holidayPools`, `sportsSeasonPools` | None | `PURE REMOVAL` |
| `phase02-world-state/applyWeatherModel.js:902-984, 1002-1009, 1265-1275` | `"felt unusually short-tempered"`, `"felt a wave of nostalgia"`, `"felt grateful for the gorgeous weather"`, `"felt drained by the heat"`, `"felt the city muffled under fog"` | Real weather lives in `S.weatherEvents` | `PURE REMOVAL` |
| `phase07-evening-media/mediaFeedbackEngine.js:616-624, 1041-1116` | `"felt unsettled by the news"`, `"worried after seeing media coverage"`, `"had crisis fatigue"`, `"felt overwhelmed by breaking news"`, `"felt encouraged"`, `"felt proud seeing Oakland celebrated"` | None (edition sentiment already in `S.mediaEffects`) | `PURE REMOVAL` |
| `phase05-citizens/applyGameNightMoments.js:76-86` (`GAME_NIGHT_MOOD_CLAUSES_`) | `"short with everyone and sorry about it by morning"`, `"feeling like nobody in the league could touch them"`, `"wondering how much longer the role will hold"` | Yes (game result / player stat) | `STRIP TO BARE FACT` |
| `phase05-citizens/runHouseholdEngine.js:147-190`, `runRelationshipEngine.js:55-106`, `runNeighborhoodEngine.js:464-687`, `runCareerEngine.js:800-1507`, `runEducationEngine.js:129-165`, `runAsUniversePipeline.js:157-199, 520-525` | Hundreds of `"felt..."`, `"sensed..."`, `"appreciated..."`, `"enjoyed..."`, `"reflected on..."` lines across all 6 Phase-5 texture engines | None (macro/calendar texture) | `PURE REMOVAL` |
| `phase05-citizens/citizenContextBuilder.js:788-946, 990-999` | Injects `CURRENT MOOD: worried/optimistic` (from citywide sentiment, ignoring citizen's own status/wealth!), `VOICE:` hood stereotypes (`laurel` → `'family-focused'`), `CURRENT CONCERNS:` into Media Room prompts | None | `PURE REMOVAL` |
| `phase05-citizens/bondEngine.js:3252-3253` | `'there is someone else circling <name> — and it stings'` | Yes (triangle rivalry bond created) | `STRIP TO BARE FACT` (drop `'— and it stings'`) |
| `phase05-citizens/generationalWealthEngine.js:523, 2508` | `'— sleep comes harder now'`, `'that felt like it could be home'` | Yes (`debt >= 5` / home market) | `STRIP TO BARE FACT` |
| `phase05-citizens/generateCivicModeEvents.js:153-327`, `generateMediaModeEvents.js:134-283`, `runCivicRoleEngine.js:106-125` | `"felt the weight of multiple civic crises"`, `"thought about whether the work still matters"`, `"{hood} felt on edge"`, `"feels nobody listens"` | None | `PURE REMOVAL` |
| `phase05-citizens/processAdvancementIntake.js:1979`, `checkForPromotions.js:423-482`, `generateGenericCitizens.js:705`, `householdFormationEngine.js:1318` | `'quieter and no less lived'`, `"First Friday's creative energy drew them..."`, `'after a hard stretch'` | Yes (tier change / spawn / divorce) | `STRIP TO BARE FACT` |

### 3.3 World-State, Hooks & Evening Classifiers (`phase02`, `phase03`, `phase06`, `phase07`)
- `phase02-world-state/applyInitiativeImplementationEffects.js:959-961`: `'; the city feels it through these neighborhoods'` *(overlaps `FINDINGS.md #4`)* → `STRIP TO BARE FACT`.
- `phase02-world-state/calendarStorySeeds.js:113-326` & `phase07-evening-media/applyStorySeeds.js:579-1117`: `"Citizens sense something foundational"`, `"New Year optimism shapes early conversations"`, `"Championship fever grips the city"`, `"Wallets tightening"`, `"Officials feeling the heat"` → `PURE REMOVAL`.
- `phase07-evening-media/textureTriggers.js:166-310`: `'City mood is depressed'`, `'Championship fever gripping the waterfront'`, `'Arc at peak tension'` → `PURE REMOVAL` / `STRIP`.
- `phase07-evening-media/storyHook.js:486-814, 1278-1313`: `'Fan fever'`, `'Weather conditions raising tension citywide'`, `'City sentiment notably depressed'`, `'Tensions simmering'` → `PURE REMOVAL` / `STRIP`.
- `phase07-evening-media/buildEveningFood.js:150-186`, `buildNightLife.js:230-272`, `cityEveningSystems.js:266-283`, `sportsStreaming.js:111-312`: `"Comfort-seeking casual dining"`, `"hesitant"`/`"cautious"` movement, `"uneasy"` safety, `"dark-thriller surge"` → `PURE REMOVAL` / replace with bare volume/weather.
- `utilities/chaosCarsConfig.js:276, 280, 319, 368`: `'the owner stops sleeping'`, `'the whole waterfront economy holds its breath'` → `STRIP TO BARE FACT`.
- `phase03-population/generateCrisisBuckets.js:109`: `'Hard Stretch'` crisis name from sentiment dip → `PURE REMOVAL` / rename.

---

## 4. Class C — Citizen Actions & Postures (Borderline Tier for Builder Ruling)

These are systems where the engine decides **what the citizen did or what posture they adopted**, rather than recording an external event happening to them. Grouped here so you can rule case-by-case:

1. **`phase05-citizens/maneuverEngine.js:127-197, 560-605` + `lib/wakePerception.js:1053-1101` + `lib/citizenDials.js:128, 141-146`**
   - Engine mechanically assigns posture (`climb`/`retreat`/`hold`) and life goal (`'the house first'`, `'the money next'`), writes `[Maneuver-Climb] playing to climb — said so out loud, and meant it` (`:162`), and `renderStanding` tells the cron `"Lately you've been playing to climb"` / `"What you're playing for, when the moment comes: the house first"` (even when `drive = 15` `"drifting, no urgency"`).
   - **Ruling needed:** Keep `DialState.maneuver` as silent internal mechanics only, and remove `LifeHistory` proclamations + `renderStanding` / `TAG_WORDS` posture sentences?
2. **`phase05-citizens/runConductEngine.js:224-270, 393-464`**
   - Engine autonomously decides petty/serious/grave transgressions (`"kept the extra change"`, `"took credit for a coworker's idea"`, `"rode transit on an expired pass and shrugged it off"`) and moral resistances (`"found a wallet full of cash and turned it in untouched"`). Also ungated on `"friend"` / `"neighbor"`.
   - **Ruling needed:** Keep crime-mapped serious/grave offenses for `Crime_Metrics`/arrest intake (stripped of `"shrugged it off"` and ungated `"friend"`), or drop non-crime petty/resist moral narration?
3. **`phase05-citizens/casinoLedgerEngine.js:624-626, 1118-1123, 1247-1336`**
   - Engine uses dials (`integrity`, `composure`, `drive`) to autonomously send citizens to the betting window and put them `"on tilt"`, writing `'[Setback] the window took the last of it — borrowed to walk home'`.
   - **Ruling needed:** Keep autonomous betting as sim mechanics (stripping `'borrowed to walk home'` to bare balance/debt fact), or restrict to explicit citizen intent?
4. **`phase05-citizens/bondEngine.js:1264, 2054-2083, 2237-2241`**
   - Engine uses `warmth`/`composure` dials to end feuds (`'called a truce'`, `'cut ties for good'`, `'ended up on the same side'`), narrate `'had it out with <name>, and it did not settle'`, and `'drifted from the congregation..., quietly'`.
   - **Ruling needed:** Keep bond intensity physics (`Relationship_Bonds`) and strip subjective breakup/truce prose?
5. **`utilities/citizenDialMap.js:626-643` (`PRESSURE_TEXT`) & `phase07-evening-media/citizenScandal.js:22-26`**
   - Engine invents coping actions (`'paid the minimum and looked away'`, `'told a neighbor the job search was going fine'`, `'worked through another weekend and called it fine'`, `'heard the Tribune piece come up and let the sentence finish without them'`).
   - **Ruling needed:** Strip to bare state/fact (`fact.text` for scandals; bare pressure state or `DialState.pressure` only)?
6. **`phase05-citizens/applyBusinessDynamics.js:386-388`**
   - On real business closure, writes `'[RoutineRetrenched] watched <biz> close its doors and went back to what they knew'`.
   - **Recommendation:** `STRIP TO BARE FACT` (`'<biz> closed'`).
7. **`phase05-citizens/updateCivicApprovalRatings.js:1579-1580` (`demotionGrudge_`)**
   - Automatically creates a `TENSION` grudge bond against the winner whenever an incumbent loses a seat.
   - **Ruling needed:** Remove automatic grudge bond so the ousted official's wake decides how they take the loss?
8. **`phase05-citizens/generateCivicModeEvents.js:194, 197, 244` & `civicInitiativeEngine.js:3185-3204, 3346-3348`**
   - Pre-empts civic crons with `"pushed back on administration priorities in caucus"`, canned mayoral `vetoReason`s, and `"supporters vow to revive next session"`.
   - **Recommendation:** `PURE REMOVAL` / `STRIP`.
9. **Ambient avoidance/coping postures in `generateCitizensEvents.js:1239-1262, 2181-2184, 2249-2291, 2561-2593, 2703-2779, 2833-2858, 3176-3177` & `applyGameNightMoments.js:166-172`**
   - `"avoided $CONTACT at $VENUE"`, `"let the phone ring out"`, `"left a small local gathering after ten minutes by the side door"`, `"double-checked the locks"`, `"turned the game off before the end and told nobody"`, `"stewed about it"`.
   - **Recommendation:** `PURE REMOVAL` (citizen behavior/coping belongs to the wake).

---

## 5. Event_Content_Ledger (ECL) Audit Summary

- **Snapshot audited:** `output/engine-sheet/2026-12-14-e390-rebench/ecl-live.json` (1,235 active rows; byte-identical to 12-10 dump) cross-checked against 12-12/12-14 live toggle scripts (`ecl-off.js`, `ecl-on.js`, `ecl409.js`) and `scripts/*EclPool*.js`. **Confirm live row IDs on Sheets before writing.**

### Structural Gate Gaps in `loadEventContentLedger.js` & `generateCitizensEvents.js`
1. **No gate fields exist in `CONTENT_LEDGER_DSL_FIELDS`** (`loadEventContentLedger.js:91-218`) for: housing tenure (owner vs. renter / house vs. apartment), actual rent burden or `DebtLevel`, car/vehicle ownership, sibling/living-parent/grandchild existence.
2. **`$CONGREGATION` gate gap (`generateCitizensEvents.js:4511, 2135`):** `congregationFor_(popId)` runs ONLY when `$CONGREGATION` is in `Text`; `rowPlaceId_` ignores `place:congregation` → **9 of 17 `faith.*` rows** (`R195, R238–R243, R1155–R1157`) fire on non-churchgoers.
3. **`with.child` minor gap (`generateCitizensEvents.js:3291`):** `withCandidates_` does NOT restrict `$CONTACT` to minors → **all 10 `with.child` rows** (`R1209–R1218`, e.g., `"walked $CONTACT to school"`) can pick an adult spouse/sibling/roommate.
4. **`eventClassFromTags_` bypass (`citizenContextBuilder.js:114-150`):** Any work-themed row whose first tag is `source:neighborhood`, `source:economy`, `source:familyLife`, `source:age`, or `source:undocked` resolves to `universal`/`money`, bypassing `lifestate=working`.
5. **External urn engine silently drops conditioned rows (`runCivicRoleEngine.js:243`):** `eclPoolLines_` skips any row with non-empty `Conditions` → `lifeEvent.home.up` **R778** (`C:[lifestate=working; employerclass!=self]`) is dead-by-construction.

### ECL Categories Requiring Action (Post-12-14 Active Rows)

| Pool Prefix | Active Affected | Class | Verbatim Examples (Row ID) | Gate Gap / Contradiction | Disposition |
|---|---|---|---|---|---|
| `economy.rehearsal`, `econ.*` | 5 (`R3, R128, R130, R134, R185`) | B / A | **R3** (Weight 60): `"ran the week's numbers again and $MOOD"`; **R128**: `"treated the family to takeout"`; **R130**: `"bigger apartment"` | `R3` still ON on `wealth<=3`; `R128` no family gate; `R130` no renter gate; `R185` `"felt briefly like an adult"` on 65yo | Deactivate `R3, R130, R134`; gate `R128`; strip `R185` |
| `baseDaily.rehearsal`, `$frag.MOOD`, `$frag.VENUE` | ~16 (`R2, R5, R6, R205–R208, R292, R878, R978, R979, R1227, R1230–R1232, R1291`) | A / B | **R2** (Weight 60): `"found a quiet minute at $VENUE and $MOOD"`; **R1291**: `"the lingering tension of last night's argument"`; **R978**: `"after the transformer blew"` | `R1291` (`C:[]`) fires on single/alone + broken grammar in `R2`; `R978` fabricates outage; `R205–R208` missing `hood=`; `R292` (`"$VENUE"`) rejected fail-closed every load | Deactivate mood/broken/unverified fragments & `R2`; add `hood=` to `R205–R208` |
| `civic.*` | ~20 (`R165, R188, R210, R212, R245–R248, R251–R253, R279, R338, R341, R1158–R1159`) | A / B | **R252**: `"West Oakland feels quieter... storefronts less bustling"`; **R246**: `"residents feeling safer"`; **R188**: `"Fruitvale Transit Hub delays"` | Omniscient `auth:auto` summaries contradict live metrics (`FINDINGS.md #9`); `R165/R188/R210/R1158/R1159` missing `hood=` gate; `R279` fires on retirees/single | Deactivate omniscient/unverified rows & `R165, R188, R279`; add `hood=` & strip feelings on `R210, R212, R1158, R1159` |
| `hood.*` | ~12 (`R218, R223, R280, R281, R938, R1162, R1167, R1225, R1285, R1287`) | B / A | **R1285**: `"line at the West Oakland Stabilization Fund office stretches around the block"`; **R280**: `"third storefront this year paper over its windows"`; **R938**: Stabilization Fund office in East Oakland | Unverified hood crisis/protest/closure claims (`R280` has no `hoodclosed` gate; `R938` wrong hood; `R223` `"felt lucky"`) | Deactivate `R218, R223, R281, R938, R1162, R1167, R1225, R1285, R1287`; gate `R280` on `hoodclosed>=3` or deactivate |
| `civicRole.*` | ~20 (`R535–R536, R553, R558, R563, R576, R642, R689–R696, R461, R474, R482`) | B / A | **R642** (`everyday.down.M`): `"A couple in {hood} said they are thinking about leaving the block"` (still ON after R564 off!); **R576**: `"laid off two servers"` | Fires on booming hoods via `civicRoleThirds_`; `R576` fabricates layoffs without reading `Business_Ledger` | Deactivate `R642, R576` + fabricated infrastructure/revolt/mood rows |
| `down.*` | ~30 (6 Class A, ~24 Class B) | A / B | **R1028**: `"felt glad when the kid... got scolded"`; **R1048**: `"felt relief"`; **R1109**: `"felt relieved when their brother cancelled"`; **R1006**: `"stayed in the car"`; **R1131**: `"unlocked the apartment door"` | 6 pure feeling rows (`R1028, R1048, R1057, R1076, R1109, R1150`); 15 ungated sibling/parent/cousin rows; 3 car/apartment rows; 6 coworker rows missing `employerclass!=self` | Deactivate 6 Class A + ungated kin/car rows; add `employerclass!=self` to `R1049, R1055, R1056, R1095, R1096, R1103` |
| `work.*` | 10 (`R161, R168, R173–R175, R214–R215, R227–R229`) | B / A | **R229** (`source:economy`): `"on their lunch break"`; **R168**: `"felt entirely isolated"`; **R227**: `"protestors from last month"` | `R214, R215, R229` bypass `lifestate=working` (fire on unemployed/retired); `R173–R175, R161` hardcode wrong employer/site | Deactivate `R168, R214, R215, R227, R228, R229`; gate/generalize `R161, R173–R175` |
| `with.child`, `family.parenting`, `retirement.depth`, `age.*` | ~29 (`R1209–R1218`, `R232, R254–R255, R259, R266–R269`, `R115, R117`, `R87, R95, R100, R105, R109–R110`) | B / A | **R1209**: `"walked $CONTACT to school"`; **R255**: `"showed up to work with a burp cloth"`; **R266**: `"grandkid height"`; **R117**: `"since the kids left home"`; **R105**: `"bagging groceries and felt rich"` | `with.child` picks adults; `R255` missing `lifestate=working`; `R117` missing `children>=1`; `R266–R269/R115` assume grandkids; `R105` bypasses `work` gate | Fix `with:minor` or deactivate `R1209–R1218`; add gates to `R255, R117`; deactivate grandkid/car/ungated teen-job rows |
| `faith.*`, `community.program` | 13 (`R195, R238–R243, R1155–R1157, R1172`) | B / A | **R242** (`C:[]`): `"felt the tension leave their shoulders"`; **R241**: `"drove the church van"`; **R1172**: `"on the drive home"` | 9 `faith.*` rows omit `$CONGREGATION` → fire on non-churchgoers; `R1172` assumes car | Add `$CONGREGATION` or deactivate `faith.*` rows; deactivate `R242`; strip `"drive"` on `R1172` |
| `culture.spacemolt-*`, `sports.*`, `evening.*`, `tribune.newsroom` | ~24 (`R293–R320, R849–R854`, `R1283, R244, R1160`, `R326, R1224`, `R274, R1153`) | A / B | **R849/R850**: `"at work"` / `"walk to work"` (`C:[undocked]`); **R854**: `"was prouder of $PILOT..."`; **R1283** (`C:[]`): `"debates the A's latest trade"` | `R849/R850` fire on unemployed/retired; `R1283` fires off-season & fabricates trade; `R301/R853/R193/R326` bar lines lack `age>=21`; `R274` `"empty kitchen"` on married | Gate `R849/R850` on `lifestate=working`; `age>=21` on bar rows; deactivate `R854, R1283, R244, R1160, R1224, R1153` |
| `lifeEvent.*`, `memory.*`, `crime.victim.*` (post-12-10) | ~17 (`R712, R726, R771, R774, R778, R789, R796, R803`, `R1255, R1264, R1271`, `crimeVictim` property #4/#7, violent #3/#8) | B / A | **R789**: `"The car needed work"`; **R1264**: `"felt foolish"`; `crimeVictim` #4: `"broken car window"`; #7: `"shed door open and their lawn gear gone"` | Car/shed/lawn/apartment assumptions with no vehicle/tenure gate; `R778` dead-by-construction; `R1264` & violent #3/#8 dictate `"felt foolish"` / `"shaken"` | Deactivate or generalize car/shed/feeling rows; fix/deactivate `R778` |

---

## 6. Verified Clean (No Class A/B/C Narrative Issues Found)

- **Engine (`phase04`, `phase05`, `phase02`, `phase07`, `utilities`):** `buildCityEvents.js`, `careJusticeService.js`, `faithEventsEngine.js`, `worldEventsEngine.js`, `applyNamedCitizenSpotlight.js`, `bondPersistence.js`, `careVisitEngine.js`, `crimeVictimEngine.js` (code; ECL pool rows noted above), `generateMonthlyCivicSweep.js`, `judicialLifecycle.js`, `seedRelationBondsv1.js`, `updateCivicLedgerFactions.js`, `updateTransitMetrics.js`, `applyEditionCoverageEffects.js`, `buildEveningFamous.js`, `buildContractSeeds.js`, `utilities/tier1EssenceEvents.js`, `utilities/workLines.js`.
- **Wake-side (`lib/`, `scripts/`):** `scripts/workerWake.js` (inherits `identityLine` only), `scripts/seatWake.js` (inherits `identityLine` only; data blocks 1–8 clean), `lib/spotPick.js`, `scripts/undockedShowRecord.js`, `lib/citizenWakePrompt.js` (`WAKE_FRAME` and `loadEditionSlice`).

---

## 7. Recommended Execution Order (For Builder Ruling & Claude Landing)

1. **Wave 1 — Stop Direct Citizen Contradictions (Class B, Highest Cron-Drift Risk):**
   - Add `BirthYear` adult gates to `runRelationshipEngine.js`, `runHouseholdEngine.js`, `runNeighborhoodEngine.js`, `generateGenericCitizenMicroEvent.js`; fix `runYouthEngine.js` college/driving gates.
   - Remove `thrown()` / `TAG_WORDS` from `lib/wakePerception.js` + fix `identityLine` (`"and looking"`), `livedEventsFrom` (`"someone close"`), `stationLine` (generic `Owner`/`Manager`), `loadLifeArc` (`Divorce`), `POLES.drive[3]`/`composure[0]`, `rippleLine`, `provocationBank.js`.
   - Fix `generateCitizensEvents.js` solo-household check (`:3993`), `counted the register` (`:2563`), `HH_CRISIS_POOL` anniversary/windfall (`:3612-3613`), `faithPool_` (`:2630`), `gameNightPool` `fandom` gate (`:2979`), and `educationCareerEngine.js:646` (`/ 52`).
2. **Wave 2 — Strip Engine-Fired Feelings (Class A):**
   - Remove `biasReadback` + `S.biasIntents` coin flip, `unlivedCandidates` / `unlivedEchoEntry_`, `HOOD_REACTIONS_`, `GRIEF_RESPONSE_POOL_`, `DOMAIN_MOMENTS` feelings, `applyWeatherModel.js` & `mediaFeedbackEngine.js` citizen `LifeHistory` pools, `GAME_NIGHT_MOOD_CLAUSES_`, `citizenContextBuilder.js` `CURRENT MOOD:`/`VOICE:`, and Phase-5 `"felt/sensed/appreciated/enjoyed"` texture pools.
3. **Wave 3 — ECL Live Sweep (Confirm Live Sheet First):**
   - Deactivate `R3`, `R2`, `R642`, `R576`, ungated `faith.*`, broken `$frag.MOOD`, `civic.*`/`hood.*` omniscient rows, `down.*` feelings/ungated kin, and add `with:minor` + `lifestate=working` gates.
4. **Wave 4 — Builder Ruling on Class C Posture Systems:**
   - Decide per system (`maneuverEngine`, `runConductEngine`, `casinoLedgerEngine`, `bondEngine` feud endings, `PRESSURE_TEXT`, `demotionGrudge_`) which stay silent mechanics vs. which get stripped from `LifeHistory` and wake prompts.
