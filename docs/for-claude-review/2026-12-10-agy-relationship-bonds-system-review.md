---
title: Relationship Bonds System Review — Engine, Cron Wakes, City-View, Dials & ECL
created: 2026-12-10
author: agy (Antigravity)
type: review
status: ready-for-claude
verdict: HOLD
scope: Relationship_Bonds, bondEngine, bondPersistence, runRelationshipEngine, householdFormationEngine, generateCitizensEvents, loadEventContentLedger, compressLifeHistory, wakePerception, citizen-wake, citizen-exchange, mintCanonBonds, buildCitizenBondGraph, world-view
---

# Relationship Bonds System Review — End-to-End Audit & Design Proposal

**Verdict: HOLD** (on current bond-system health before expanding).
Read-only review of the full Relationship Bonds stack at HEAD (`PIN: S833 | Canon C119 | PROD @251`), grounded in source code, live C119 local snapshots (`output/beats/Relationship_Bonds.jsonl`, `output/citizen-bond-graph.json`, `output/beats/Reflection_Intake.jsonl`), and two Haiku 5.5 engine-wiring cards. No code files were modified.

---

## 1. End-to-End System Map & Live C119 Baseline

### 1.1 Pipeline Flow (Engine → Cron Wakes → City-View)

```text
Phase 5 (godWorldEngine2.js:731-776)
  Phase5-EnsureBonds     -> ensureRelationshipBondSchemas_ (utilities/ensureRelationshipBonds.js:216)
  Phase5-LoadBonds       -> loadRelationshipBonds_ (phase05-citizens/bondPersistence.js:135)
  Phase5-SeedBonds       -> seedRelationshipBonds_ (phase05-citizens/seedRelationBondsv1.js:43) [inert >= 500]
  Phase5-Relationships   -> runRelationshipEngine_ (phase05-citizens/runRelationshipEngine.js:134)
  ...
  Phase5-CitizenEvents   -> generateCitizensEvents_ (:3174-3465) [$CONTACT, with:*, bondCallsFor_, S.sharedMoments]
  Phase5-Bonds           -> runBondEngine_ (phase05-citizens/bondEngine.js:293)
                              1. updateExistingBonds_ (:696)
                              1.5 bondsFromSharedMoments_ (:647)
                              2-3. detectNewBonds_ (:1286)
                              3.5 processRomanceAndMarriage_ (:2434), processGCCourtship_ (:2717),
                                  processFaithJoins_ (:1148), detectTriangleRivalries_ (:3111)
                              4. checkConfrontationTriggers_ (:1662)
                              5. applyAllianceBenefits_ (:1725)
                              6. generateBondSummary_ (:1780)
  Phase5-HouseholdForm.  -> processDivorces_ (phase05-citizens/householdFormationEngine.js:1066)

Phase 9 (godWorldEngine2.js)
  Phase9-Compress        -> compressLifeHistory_ (utilities/compressLifeHistory.js:850-860)
                            drains Reflection_Intake col I (BondTarget) -> nudgeBondIntensity_

Phase 10 (godWorldEngine2.js:937, :975)
  Phase10-Bonds          -> saveRelationshipBonds_ (bondPersistence.js:263, queueReplaceIntent_)
                         -> saveV3BondsToLedger_ (bondEngine.js:3184, append history)

Cron Wakes & Exchanges (24/7)
  Read side  -> lib/wakePerception.js:376-431 (loadBonds, top 3 active -> BOND_PHRASE)
             -> scripts/citizen-wake.js:421-443 (bondsLine + T4 ripple register)
             -> scripts/citizen-exchange.js:116-140 (ripple-triggered bonded pair conversation)
  Return     -> scripts/bondTargetMatch.js -> Reflection_Intake col I (BondTarget)
             -> scripts/extractBondsFromWakes.js + scripts/mintCanonBonds.js (canon mint)

City-View & Dashboard
  world-view/build.js:619-666        -> active POP-to-POP ties + latest output/exchanges/*_conversation.md
  world-view/life-people.js:162-215  -> good ties stop & talk; bad ties (rivalry/tension/sports_rival) shun
  world-view/template.html:277-306   -> tieWords() + citizen card "People they know" (:2703-2725)
  scripts/buildCitizenBondGraph.js   -> output/citizen-bond-graph.json -> dashboard/server.js:1882
```

### 1.2 Live C119 Snapshot (`output/beats/Relationship_Bonds.jsonl`)

| Metric | Measured Value (C119) | Diagnostic Signal |
|---|---|---|
| Total rows | **848** (761 unique active endpoints) | Graph covers ~75% of ledger |
| Status | `active: 810`, `dormant: 36`, **`ended: 2`** | 2 rows carry non-enum status (`engine.344`) |
| Bond types | `friendship: 443` (52.2%), `neighbor: 133`, `professional: 104`, `family: 80`, `rivalry: 53`, `alliance: 13`, **`romantic: 9`** (1.1%), `sports_rival: 6`, `tension: 6`, **`mentorship: 1`**, **`festival: 0`** | Romance, mentorship, and festival are starved; friendship dominates |
| Intensity ceiling | **137 rows at 10**, 308 rows at 8–10; **219 friendships >= 8** | Severe upward compression |
| Rivalries | **33/53 rivalries (62%)** and **4/6 sports_rivals** at intensity 10; **54/65** have `[Confrontation]` notes | Rivalries pin at 10 and loop confrontations forever |
| Romantic breakdown | 3 married (`Married C117/C119`), 5 dating (`Grew from friendship`), **1 `GC:` courtship** (`POP-01233 <-> GC:Xavier Johnson`, decayed 5.5 → **3.5**) | 2 of 5 dating flipped in C119 at I=8.05 and I=8.88 (auto-marry C120) |
| Non-POPID rows | 2 bare names (`POP-00172 <-> Jacob Perez`, `POP-01188 <-> Bruce Wright`) + 1 `GC:` | Ambiguous names passed through `normalizeBondCitizenId_` (`engine.344`) |
| Bond graph (`citizen-bond-graph.json`) | 778 nodes, 846 links: `active: 810`, **`dormant: 36`** | All 36 dormant bonds leak as live edges in dashboard |

---

## 2. Broken, Drifted, and Misaligned Code Findings

### P1 — High-Impact Functional Bugs

1. **Organic friendship→romantic flip skips courtship and marries in 1 Cycle**
   - **Where:** `phase05-citizens/bondEngine.js:2493-2515` vs `:2523-2531`
   - **Failure:** When an active `friendship` flips to `BOND_TYPES.ROMANTIC`, `bond.intensity` is **not reset** to `bondRomanceAt` (5.5). Because 219 live friendships are already `>= 8` (`bondMarriageAt`), any such pair flips to `romantic` on Cycle N (`continue` blocks same-cycle marriage) and **immediately marries on Cycle N+1** after 1 week of dating.
   - **Live proof:** C119 contains `BOND-BC715A61` (`POP-00121 <-> POP-00842`, I=8.05, `Grew from friendship (C119)`) and `BOND-3209495C` (`POP-00264 <-> POP-00317`, I=8.88, `Grew from friendship (C119)`). Both will bypass the intended ~10-week courtship (`engine94SheetContract.js:859`) and marry on C120.

2. **`GC:` courtship bonds structurally bleed out every cycle**
   - **Where:** `phase05-citizens/bondEngine.js:801-802`, `:979-982`, `:2909-2911`
   - **Failure:** `processGCCourtship_` creates a `romantic` bond at intensity `5.5` with `citizenB = 'GC:<Name>'`. In `updateExistingBonds_`, `bActive = activeCitizens['GC:<Name>']` is **permanently `false`** (off-camera GC citizens never enter `cycleActiveCitizens` and cannot draw `$CONTACT` shared moments because `withCandidates_` requires `ix.live[pop]` at `generateCitizensEvents.js:3262`). Consequently `!(aActive && bActive) && !momentHolds` is **always true**, applying `bondFadeOneAbsent`/`bondFadeBothAbsent` every week while only rolling the slower `bondRomanceStepChanceApart`.
   - **Live proof:** The sole live GC courtship (`4us7um5g`, `POP-01233 <-> GC:Xavier Johnson`, created C115 at 5.5) has bled down to **3.5** by C119 and is trending toward `dormant` instead of `bondMarriageAt (8)`.

3. **Wake-to-bond return edge (`nudgeBondIntensity_`) has inverted sign on rivalries, ignores `status`, and causes ledger bloat**
   - **Where:** `utilities/compressLifeHistory.js:455-478`, `:850-860`
   - **Failure (3 defects in one seam):**
     - **Sign inversion:** `nudgeBondIntensity_` applies `valence * BOND_NUDGE` (`±0.25`) regardless of `bond.bondType`. When a citizen reflects angrily (`Angry` / `Resentful`, `valence: -1`) about a `rivalry`, `tension`, or `sports_rival`, intensity **drops** by 0.25 (cooling the feud). Reflecting calmly (`valence: +1`) **raises** rivalry intensity by 0.25 (escalating the feud).
     - **No status guard:** Lines `:461-465` do not check `bond.status === 'active'`, so `dormant` or `ended` bonds can be nudged without reactivating status.
     - **Ledger bloat:** Line `:473` unconditionally sets `bond.lastUpdate = cycle` on every ±0.25 nudge, bypassing `bondEngine.js:1028`'s v2.7 guard (`intensityDelta >= 2.0`), causing `saveV3BondsToLedger_` (`:3235`) to append a history row on every minor reflection tick.

4. **Cron wakes mislabel `sports_rival` and `tension` as `"someone close to you"`, miss 5 bond types, and hide dating/tensions behind top-3 intensity**
   - **Where:** `lib/wakePerception.js:376-386`, `:420`, `:424-428`
   - **Failure:**
     - `BOND_PHRASE` only defines 7 keys (`family`, `friendship`, `professional`, `alliance`, `rivalry`, `romantic`, `marriage`). Missing: **`sports_rival`, `tension`, `neighbor`, `mentorship`, `festival`**.
     - Line `:420` falls back to `intensity >= 5 ? 'someone close to you' : 'someone you know'`. All 6 live `sports_rival` bonds sit at intensity 9–10 and 2 `tension` bonds sit at 5 — **every one of them is handed to the citizen's cron voice as `"someone close to you"`**!
     - `romantic` at `intensity >= 5` renders as `"your partner in life"` (same bug in `world-view/template.html:289`) even for a brand-new dating couple at 5.5 who are not married.
     - `mine.slice(0, 3)` sorted strictly by intensity hides new courtships (5.5) and simmering tensions (4–5) whenever a citizen holds 3 older friendships/family bonds at 7–10.

5. **`resolveRivalry_` is dead code and `pendingConfrontations` is orphaned — rivalries loop confrontations forever**
   - **Where:** `phase05-citizens/bondEngine.js:360-361`, `:1662-1718`, `:2010-2042`
   - **Failure:** `resolveRivalry_(ctx, bondId, outcome)` (`continued`, `truce`, `alliance`, `severed`) has **zero callers** across the entire repository. `ctx.summary.pendingConfrontations` is only counted in `generateBondSummary_` (`:1807`) and printed as a single count line in `buildCyclePacket.js:335`. No story hook, ripple, ECL event, or resolution ever consumes it. Rivalries climb `+1.5/cycle` (`bondWeeklyRival`) against `-2` per confrontation every 7 cycles (`CONFRONT_ADAPT = 6`), pinning 62% of live rivalries at intensity 10 indefinitely.

### P2 — Phase-Order Dead Code & Cross-Layer Drift

6. **`applyAllianceBenefits_` runs AFTER its sole consumer `runRelationshipEngine_`**
   - **Where:** `phase01-config/godWorldEngine2.js:736` vs `:770`; `phase05-citizens/runRelationshipEngine.js:488, 681`; `phase05-citizens/bondEngine.js:364, 1725-1773`
   - **Failure:** `runRelationshipEngine_` (`Phase5-Relationships`, `:736`) reads `ctx.summary.allianceBenefits`, which is not computed until `Phase5-Bonds` (`:770`). `allianceBoost` is therefore **always `1.0`** in production. No other file reads `allianceBenefits`. (Additionally, `applyAllianceBenefits_` excludes `friendship` — 52% of all bonds — and `romantic`/`family`.)

7. **Phase 5 bond & relationship engines read `S.eventArcs` before Phase 8 loads it**
   - **Where:** `phase01-config/godWorldEngine2.js:755`; `phase05-citizens/runRelationshipEngine.js:501, 693`; `phase05-citizens/bondEngine.js:412, 952, 1582, 1977`; `phase08-v3-chicago/v3preLoader.js:234`
   - **Failure:** `S.eventArcs` is not populated until Phase 8 (`v3preLoader.js`). Every Phase 5 read of `eventArcs` sees `[]`, making `ARC_PROXIMITY` bond formation (`bondEngine.js:1585`), shared-arc intensity boosts (`:955`), and `runRelationshipEngine_` arc pools (`:501-510, :564-566`) permanently dead.

8. **Cross-layer status, schema, and summary drift**
   - **`ended` status leaks into engine updates (`engine.344`):** `bondPersistence.js:191` and `bondEngine.js:778` only skip `resolved`/`severed`, so the 2 live `Status=ended` rows (`BOND-A340C5E4`, `BOND-32221306`) are still loaded and ticked.
   - **Bond graph leaks `dormant` (and would leak `resolved`/`severed`):** `scripts/buildCitizenBondGraph.js:8-22` omits `'dormant'`, `'resolved'`, and `'severed'` from `INACTIVE_STATUSES`. Verified in `output/citizen-bond-graph.json`: all 36 `dormant` bonds are served as live edges on `/api/world/bond-graph`.
   - **`mintCanonBonds.js` drift:** `scripts/mintCanonBonds.js:87` still blocks `'retired'` in `NON_BONDING_STATUS` (contradicting `engine.369 Cut 3` at `bondEngine.js:480, 2362`), and `AUTO_RETYPE_TYPES` (`:70`) omits `neighbor`/`professional`/`festival` (which now auto-deepen to `friendship` at `bondEngine.js:1015-1022`) and `friendship` (which flips to `romantic`).
   - **`Reflection_Intake` header truncation:** Live `output/beats/Reflection_Intake.jsonl` only has 8 header columns (`Timestamp`..`Affect`), so local dumps and any `getSheetAsObjects('Reflection_Intake')` caller drop cols `I–K` (`BondTarget`, `Tension`, `Resolves`) even though 5 writers append 11 columns.
   - **`generateBondSummary_` omits `family`:** `bondEngine.js:1794-1834` counts 10 bond types but omits `BOND_TYPES.FAMILY` (80 active bonds, 9.4% of live graph).
   - **`diagnoseBondEngine()` broken:** `bondEngine.js:3297` reads column index 5 (`Status`) as `BondType`, and `:3306` references undeclared `dirSheet` (`ReferenceError`).
   - **City-view `tieWords()` gaps:** `world-view/template.html:281-295` has no phrases for `tension`, `mentorship`, or `festival` (renders raw enum words) and shares the dating-as-`"their partner in life"` conflation.

---

## 3. Making Bonds Deeper & Connecting the World

Per `docs/ENGINE_CRON_LOOP.md`, the engine owns the cheap, deterministic causal layer; crons own judgment, voice, and magnification; ledgers persist state, not meaning. None of the proposals below require adding columns to `Relationship_Bonds` (stays 17 cols, two POPIDs).

### 3.1 Using All 9 Citizen Dials for Matches, Chemistry & Rivals

Today `bondEngine.js` only reads **3 of 9 dials** (`warmth`, `sociability`, `family`), and `contestRoll_` is only used in romantic triangles (`:852`). The other 6 dials (`drive`, `openness`, `composure`, `integrity`, `outabout`, `fandom`) are completely idle in bond physics. All 9 are already readable via `bondDialPos_(ctx, popId, dial)` (`-2..+2`).

| Bond Mechanism | Current Inputs | Proposed Dial-Driven Physics (no schema change) |
|---|---|---|
| **Meeting / Exposure (`detectNewBonds_`)** | `sociability` only (`:1334`) | Combine `sociability` + `outabout` for encounter chance; high `openness` (`>= +0.5`) raises cross-hood and cross-job-family encounter weight so adventurous citizens bridge neighborhoods. |
| **Friendship & Chemistry (`bondCompatibility_`)** | Hood, job family, age, `warmth` | Add **dial resonance**: `openness` similarity (`|posA - posB| <= 1` → `+1`), `fandom` affinity (both `>= +1` → `+1` instant sports-bar click; opposite extremes during high/top sports week → `sports_rival` candidate). |
| **Rivals & Fighting (Friction Lane)** | `sharedDomains >= 2` or compat 3–5 proximity | Add **three dial-driven clash triggers** in `detectNewBonds_` and `bondsFromSharedMoments_`: (1) **Ambition clash** — both high `drive` (`>= +1`) in same `jobFamily` or `BIZ-` employer → `tension`; (2) **Integrity clash** — `|integrityA - integrityB| >= 2.0` among coworkers/civic peers → `tension`; (3) **Hot-head escalation** — low `composure` (`< 0`) lowers `tension → rivalry` escalation bar (`6 → 5`) and confrontation threshold (`8 → 6.5`). |
| **Mentorship Revival** *(1 live!)* | `|tierA - tierB| >= 2 && sharedDomains >= 1` | Replace/supplement with **craft mentorship**: same `jobFamily` or same `BIZ-` employer, `ageGap >= 12`, older has `warmth >= 0` or `integrity >= +0.5`, younger has `drive >= +0.5` or `openness >= +0.5`. Unlocks mentorship across Tier 3–4 working citizens. |
| **Dating & Courtship Chemistry** | `warmth` + `family` + tier/fitness/housing | Factor `integrity` alignment into courtship stability (large integrity gap adds breakup risk) and `composure` into volatility (low composure = bigger swings up *and* down, enabling passionate courtships and sudden breakups). |
| **Rivalry Resolution (`resolveRivalry_`)** | Dead code (0 callers) | On confrontation, run `contestRoll_` (`composure` + `drive` for who holds the room; `warmth` + `composure` for de-escalation) to route into `continued` / `truce` / `alliance` / `severed` — with `recordRipple_` + `CONFRONTATION` storyHook so the newsroom and crons see the fight. |

### 3.2 Full Relational Lifecycle (Dating, Breakups, Fighting, Marriage, Divorce)

1. **Real Dating Phase & Breakups:**
   - On `friendship → romantic` flip (`bondEngine.js:2499`), cap/reset `bond.intensity = bondDial_('bondRomanceAt')` (5.5) so every couple actually experiences courtship (~10 weeks via `bondMomentStepPartner` + `bondRomanceStep`) before hitting `bondMarriageAt (8)`.
   - Fix `GC:` courtship maintenance: treat `GC:` partner as present whenever `aActive` is true (or apply `bondRomanceStepChance` instead of fading on `bActive === false`) so off-camera courtships can actually mature.
   - **Breakups:** If an unmarried `romantic` bond fades to `<= 2.5` (or loses a high-friction `TrustGuarded` / integrity-gap roll), resolve it (`status = 'resolved'` or flip to `tension` if low `composure`), append `[Breakup]` LifeHistory lines on both citizens, and emit a low-magnitude ripple.
2. **Fighting & Confrontations That Matter:**
   - Wire `checkConfrontationTriggers_` to emit `recordRipple_` (`effectType: 'confrontation'`, `magnitude: 0.03`) and a `BOND_CONFRONTATION` storyHook (above intensity 8 or involving Tier 1–2 / CIV / MED).
   - Call `resolveRivalry_` probabilistically after a confrontation (weighted by pair `composure` + `warmth`): high-composure pairs can reach `truce` (`tension` @ 3) or `severed` (clean cut), rare shared-crisis pairs can flip to `alliance`, and hot-headed pairs stay `continued` (intensity 5, resting `CONFRONT_ADAPT` cycles).
3. **Divorce Connected Back to Bonds & Fallout:**
   - Today `processDivorces_` (`householdFormationEngine.js:1041-1064`) only counts economic/health/bereavement crises (`DIVORCE_CRISIS_COUNT = 3`). Add **relational strain** as a valid crisis kind: if the couple's `romantic` bond has decayed to `<= 2.5` or is `dormant`, or either spouse has low `warmth` + low `composure` with recent `TrustGuarded`, count `relationalStrain` toward the divorce threshold.
   - On divorce, instead of always silently setting the bond to `resolved`, roll on pair `composure` + `warmth`: calm/warm exes resolve cleanly (`status = 'resolved'`), while frayed/cold exes (especially with contested custody/household split) transition the bond to `tension` (`[Divorced — bitter split C<N>]`) — creating real ex-spouse drama for wakes, exchanges, and city-view!

### 3.3 Deep Event Variety via Event Content Ledger (ECL)

`generateCitizensEvents.js` (`engine.356`) **already has the plumbing** for bond-driven ECL variety: `$CONTACT`, `with:<kind>` tags (`partner`, `friend`, `family`, `neighbor`, `mentor`, `rival`, `colleague`, `acquaintance`, `coworker`, `housemate`), `shared:both` twin mirroring, `bondCallsFor_`, and soft dial conditions (`dial: true` in `loadEventContentLedger.js`). Today, however, `generateCitizensEvents.js:1173-1203` only has ~12 hardcoded `$CONTACT` lines, and `CONTENT_LEDGER_DSL_FIELDS` only exposes 4 of 9 dials (`warmth`, `drive`, `fandom`, `outabout`) and 1 bond flag (`rival`).

**Recommended small ECL loader extensions (`phase02-world-state/loadEventContentLedger.js`):**
- Expose the remaining 5 dials with `dial: true`: `sociability`, `openness`, `composure`, `integrity`, `family`.
- Add 4 relational DSL flags (read from `S.relationshipBonds` + ledger `MaritalStatus`, zero schema change):
  - `dating` (active `romantic` bond & `MaritalStatus !== 'married'`)
  - `divorced` (`MaritalStatus === 'divorced'`)
  - `hasfriend` (active `friendship` or `alliance`)
  - `hasmentor` (active `mentorship`)
- Add `'source:bond': 1` to `CONTENT_LEDGER_SOURCE_WHITELIST` (with matching `primaryFromTags` branch in `generateCitizensEvents.js`) so bond-called moments can draw from dedicated `bond.*` ECL pools without competing with generic neighborhood filler.

**Authorable ECL Pool Matrix (lives in `Event_Content_Ledger`, tunable without deploys):**

| Pool / Theme | `Tags` (examples) | `Conditions` (examples) | Variety Unlocked |
|---|---|---|---|
| **Friendship (`bond.friend`)** | `source:bond, with:friend, shared:both, act:hangout, dial:warmth:up` | `hasfriend; warmth>=50` | Porch talks, borrowing tools, late-night diner booth at `$VENUE`, watching the game (`fandom>=60; clubplayed`), small falling-out (`dial:warmth:down`, `composure<=45`), making up after a rough week |
| **Dating (`bond.dating`)** | `source:bond, with:partner, shared:both, act:date, dial:warmth:up` | `dating` | First-date nerves at `$VENUE`, walking the lake at dusk, introducing `$CONTACT` to neighbors (`sociability>=60`), cold feet / awkward silence (`composure<=40`, `dial:composure:down`), spontaneous cross-town night (`outabout>=60`) |
| **Marriage (`bond.marriage`)** | `source:bond, with:partner, shared:both, act:home, dial:family:up` | `married` | Anniversary dinner at `$VENUE`, quiet morning coffee, kitchen-table money stress (`displacement>=60`, `dial:composure:down`), backing each other up at a civic meeting |
| **Fighting & Rivals (`bond.rival`)** | `source:bond, with:rival, shared:both, act:clash, dial:composure:down` | `rival` | Sharp words at `$VENUE` (`composure<=50`), cold shoulder in line at `$INSTITUTION`, workplace turf clash (`with:rival`), grudging nod during a city storm (`season=Winter`, `dial:composure:up`), heated playoff argument (`clubplayed; fandom>=65`) |
| **Divorce / Exes (`bond.divorce`)** | `source:bond, act:errand, dial:composure:down` | `divorced` | Spotting an ex across `$VENUE`, sorting boxes/paperwork, friends navigating the split, first real night out again (`outabout>=55`, `dial:openness:up`) |
| **Mentorship (`bond.mentor`)** | `source:bond, with:mentor, shared:both, act:work, dial:drive:up` | `hasmentor` | Showing the ropes at `$EMPLOYER`, candid feedback after a tough shift, passing along a contact at First Friday |

### 3.4 Closing the Cron Wake & City-View Loop

- **Cron Wakes (`lib/wakePerception.js`, `scripts/citizen-wake.js`, `scripts/citizen-exchange.js`):**
  - Complete `BOND_PHRASE` for all 11 types (`sports_rival` → `'a sports rival you trade barbs with'`, `tension` → `'someone things are tense with'`, `neighbor` → `'a neighbor you know'`, `mentorship` → `'a mentor or protégé'`, `festival` → `'someone you met at a city festival'`).
  - Distinguish **dating vs married** in `loadBonds` (`romantic` + matches `SpouseId` or `Married C` note → `'your spouse'`; otherwise → `'someone you're seeing'` / `'someone you're getting close to'`).
  - Replace blind `mine.slice(0, 3)` intensity sort with **role-diverse selection** (up to 4–5 bonds: always include active `romantic` if present, hottest `rivalry`/`tension` if active, then strongest remaining).
  - Fix `nudgeBondIntensity_` sign inversion on `rivalry`/`tension`/`sports_rival` and add `BondTarget`, `Tension`, `Resolves` headers to `Reflection_Intake` row 1.
  - Extend `citizen-exchange.js` trigger router so `conversation` can also fire on **fresh confrontations** (two rivals hashing it out) and **new courtships** (`ROMANCE_BEGUN`), not only T4 ripples.
- **City-View (`world-view/build.js`, `life-people.js`, `template.html`) & Dashboard:**
  - Sync `tieWords()` (`template.html:281-295`) with the fixed `BOND_PHRASE` (all 11 types + dating vs married).
  - In `life-people.js`, give **romantic** ties slightly closer standing distance / longer linger, and when a rivalry tie carries `[Confrontation C<CYCLE>]` for the dumped cycle, render a brief tense face-off gesture before shunning.
  - Fix `scripts/buildCitizenBondGraph.js:8-22` (`INACTIVE_STATUSES`) to exclude `'dormant'`, `'resolved'`, `'severed'` so the dashboard graph reflects active ties cleanly.

---

## 4. Recommended Implementation Order (for Claude Planning)

1. **Fix Pack (P1s + P2s, zero behavior creep):**
   - Reset intensity to `bondRomanceAt` on `friendship → romantic` flip; fix `GC:` courtship absence fade; fix `nudgeBondIntensity_` rivalry sign + active guard + `lastUpdate` bloat; fix `loadBonds` `BOND_PHRASE` + dating/married wording + diverse slice; fix `buildCitizenBondGraph.js` `INACTIVE_STATUSES`; clean `engine.344` (`ended` status + 2 bare names); fix `mintCanonBonds.js` `retired` + `AUTO_RETYPE_TYPES`; add `BondTarget`/`Tension`/`Resolves` headers to `Reflection_Intake`; fix `diagnoseBondEngine` & `generateBondSummary_` (`family`).
2. **Phase-Order & Lifecycle Pack:**
   - Wire `resolveRivalry_` + confrontation ripples/hooks; add dating breakups; add relational-strain divorce input + bitter-divorce `tension` option; either move `applyAllianceBenefits_` before `runRelationshipEngine_` (or read previous-cycle / retire dead boost) and clarify `S.eventArcs` carry-forward in Phase 5.
3. **Dial-Pairing & Mentorship Pack:**
   - Wire the 6 unused dials (`drive`, `openness`, `composure`, `integrity`, `outabout`, `fandom`) into `bondCompatibility_`, friction-lane clashes, mentorship formation, and confrontation `contestRoll_`.
4. **ECL Bond Variety & City-View Polish Pack:**
   - Extend `CONTENT_LEDGER_DSL_FIELDS` (+5 dials, +4 relational flags) + `source:bond` whitelist; author initial `bond.*` ECL pools; sync `world-view/template.html` `tieWords()` and `life-people.js` confrontation/romance cues.

---

## 5. Attached Wiring Cards (Haiku 5.5, 2026-12-10)

Both cards generated via `node scripts/runEngineAgent.js --agent engine-wiring --model anthropic/claude-haiku-5.5`:

1. **`Relationship_Bonds` (tab)** — full report: `output/agent_engine-wiring_2026-12-10T16-57-54.md`
   - **Writers:** `ensureRelationshipBondSchemas_` (DIRECT, `Phase5-EnsureBonds` @ `godWorldEngine2.js:731`), `saveRelationshipBonds_` (INTENT `queueReplaceIntent_` prio 50, `Phase10-Bonds` @ `:937` / `:2659`, applied at `Phase10-ExecuteIntents` @ `:975` / `:2684`), `createRelationshipBondsSheet_` (DIRECT, `seedRelationBondsv1.js:400`), `upgradeBondSheetSchema_` (DIRECT, uncalled dead code @ `bondPersistence.js:754`), `scripts/mintCanonBonds.js:413` (script-side append).
   - **Readers:** `loadRelationshipBonds_` (`Phase5-LoadBonds` @ `:733`), `diagnoseBondEngine` (`bondEngine.js:3283`), `lib/wakePerception.js:392`, `scripts/buildCitizenBondGraph.js`, `world-view/build.js:628`.
   - **Open ROLLOUT:** `engine.344` (Bond tab loose ends — 2 bare-name rows + 2 `ended` rows, `ready`, `research-build`).
2. **`runBondEngine_` (function)** — full report: `output/agent_engine-wiring_2026-12-10T16-59-09.md`
   - **Definition:** `phase05-citizens/bondEngine.js:293` (header v2.7 vs Logger v2.4 drift; no collision).
   - **Phase position:** `Phase5-Bonds` @ `godWorldEngine2.js:770` (prod) / `:2501` (cycle-phases), BEFORE `Phase10-ExecuteIntents` (`:975` / `:2684`).
   - **Key `S.` fields:** `S.relationshipBonds` (connected across 20+ readers/writers), `S.pendingConfrontations` (written `:361`, read only by `generateBondSummary_` and `buildCyclePacket.js:335`).
   - **Stale plan pointer flagged by card:** `docs/plans/2026-12-06-leadership-succession.md:99` cites old line numbers (`:767/:2488` vs current `:770/:2501`).
