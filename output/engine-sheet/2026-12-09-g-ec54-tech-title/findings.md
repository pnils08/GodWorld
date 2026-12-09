# G-EC54 — a person's title read by loose words: findings (engine-sheet, 2026-12-09)

Read-only investigation by an Opus agent; the harness refused the agent's own file write, so engine-sheet saved its report here. Live state C119. Scripts in this folder (`harness.js` reproduces POP-00308's 185,900 → pension 74,360; `sim.js` runs each fix shape in memory; `snap/` is the live-tab snapshot, not committed). Code claims checked by engine-sheet: `generationalWealthEngine.js:897` (`roleSectorCategory_` tail → `sectorCategory_(t, true)`), `:879` (people-table tech rule `developer|…|engineer|technician|…`), `:815` (D3 compares the unaliased catalog label).

## How a title becomes a price

`jobReferencePay_` (gWE:979): (1) catalog exact title; (2) `roleFieldOf_` (educationCareerEngine.js:1001) → catalog again, then `roleSectorCategory_` (gWE:890) = the people-title table `ROLE_SECTOR_HINTS_` (gWE:861-889), a sports-word null, then the **business** word list `sectorCategory_` (runCareerEngine.js:76; tech rule :81); (3) SkillTags.

Ledger (1,085): catalog 574 · people table 302 · sports rule → tags 49 · business list 25 · no rule → tags 135. Generic_Citizens (446): 394 catalog, 1 people table, 2 business list (right). Business_Ledger (292): the business tech rule places 14, all tech.

## Callers

`sectorCategory_` is called with a business Sector at runCareerEngine.js:1896 (hiring field), gWE:791 (D3 business field), applyBusinessDynamics.js:151, processAdvancementIntake.js:1834 (mint employer pool), educationCareerEngine.js:825 (settlement pool) — and with a **person's title** only at gWE:897 (G-EC54). `roleFieldOf_` feeds D3 (gWE:812/815), pay (gWE:985), hire/move re-role (runCareerEngine.js:1973, :2046), heritage field (applyBusinessDynamics.js:127), the intake and role-change doors that **stamp SkillTags with it before pricing** (processAdvancementIntake.js:952, godWorldEngine2.js:1753), mint tag and employer (processAdvancementIntake.js:1321, :2085). `jobReferencePay_` runs every fire in D2 fill (gWE:678), D3 floor (:816, raise-only), D4 self-employed/untracked (:1044, raise-only), and at events (hire, intake, role change, week-1, challenger, emergence, spouse mints, 65+ retired mint, the Task 3 catch-up).

## The 25 the business list places — wrong or arguable

| POPID | Title | Word | Placed | Income → price |
|---|---|---|---|---|
| 00308 Cathy Skeet | Elder Tech Liaison | tech | Tech 145–245k (tags: The Vulnerable 55–90k) | 0 → 185,900 (pension 74,360, ruling 16) |
| 00030 Derek Simmons | A's Marketing Director | market | Food & Culture | 85,480 → 87,700 |
| 00001 Vinnie Keane | Former Designated Hitter | design | Creative & Arts | Tier 1, no pay effect |
| 00354 Illy Jile | Translation Services Provider | services | Small Business | 76,900 |
| 00554 Patricia Nwosu | Deputy Health Officer | health | Healthcare | 123,500 → 110,100 |
| 01049 Sarah Huang | Healthcare Director, Atlas Bay Architects | healthcare | Healthcare | 110,000 → 100,100 |
| 00683 Mark Fisher | Smart City Infrastructure Planner | infrastructure | Transit | 130,600 → 96,400 |

The other 18 read right (Principals, Managing Partners at construction firms, BART conductor/operator, Chief Medical Officer …). Settlement title Food Bank Helper → Food & Culture is wrong.

## The other layer — the people table (not G-EC54's line)

23 candidate rows, among them: Fire Engineer (01155) Tech 195,900; BART Track Maintenance Technician (01215) Tech 214,800; Real Estate Developer ×2 Tech 200,200 / 176,100; waterfront developer (00737) Tech; Climate Adaptation Engineer, Vertical Farm Systems Engineer; **POP-00594 "Retired Estuary Power & Gas Engineer" — catch-up price 202,000 → pension 80,800 (from her tags 36,800); POP-00310 "Immigrant Legal Aid Worker" — "legal" → Professional, pension 46,120 (from tags 29,040)**; Sea Level Monitoring / Algae Biofuel Technicians, Biotech roles (arguable, 2041-Specific); "shop", "anchor", "community", "center" hits. Settlement titles too: Construction Engineering Trainee → Tech, Biotech Lab Assistant → Tech.

## Fix shapes (in memory on C119, diffed against the next fire's own baseline)

| Shape | Titles changed | Businesses | Live Income next fire | A new "Elder Tech Liaison" |
|---|---|---|---|---|
| F1 word boundaries on the business tech rule | 0 ("Tech" is a whole word) | 0 | 0 | still Tech |
| **F2** gWE:897 returns null (a person's title never reads the business list) | field → null for 25; price changes for 9 | 0 | +2 raises, 0 lowered | priced from tags at doors that have them; blank-tag doors fall to their own fallback |
| F3 pay order catalog → people table → tags → business list | same 9 prices | 0 | same +2 | still Tech at intake (tag stamped first) — old rows only |
| F4 catalog row for her title (sheet write) | 1 | 0 | 0 | every door; band is the builder's number |

F2's raises: POP-00354 Illy Jile 76,900 → 111,200; POP-00683 Mark Fisher 130,600 → 150,700. Price-only (no live move): POP-00030 87,700 → 114,100; POP-00554 110,100 → 92,800 (floors only raise); three Managing Partners ~110–127k → 73–88k (owner draws dominate); POP-01098 69,600 → 77,900. Field-only: those 25 titles read as cross-field at a hire (re-role), a mint with such a title and no employer goes UNTRACKED. 39 quoted test titles flip 0 results (suites not run).

## Pensions

Set pensions never re-price (event: last pay × share; Retired skipped by D2/D3/D4). The catch-up prices the Income-0 retirees once at C121: **F2 landing before C121 moves Cathy Skeet 74,360 → 28,360, against ruling 16 — deploy after the C121 catch-up.** F2 does not touch POP-00594 / POP-00310 (people table).

## Recommendation

F2: one line, no sheet write, 0 businesses, fixes new pricing too, lowers nobody, raises 2. It leaves the people-table loose words (a separate row, field per title is a sim call).

## Side finding (gap log G-EC55)

D3's in-sector test (gWE:815) compares `roleFieldOf_`'s catalog label (e.g. "Trades") to the business field without the alias: 37 Trades workers at construction firms and 9 The Vulnerable workers are floored as out-of-sector.

## Questions for the builder

1. Open a row for F2 (a person's title is priced from skills, never from business words), landing after the C121 catch-up?
2. F2's two raises (Illy Jile, Mark Fisher): keep?
3. POP-00594 (80,800) and POP-00310 (46,120) at the C121 catch-up: keep the engine's title price, as ruling 16?
4. A row for the people-table loose words (Fire Engineer, BART technician, Real Estate Developer …), each title's field ruled?
