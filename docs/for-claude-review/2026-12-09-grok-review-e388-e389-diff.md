# grok review — engine.388 + engine.389 Task 3 (2026-12-09)

Read-only. Trees: `e388` `a6a60337e`, `e389` `3c7e4232a`, against `main` `9b5021f10`. Fields and prices below are the functions loaded locally against the C119 snap already on disk (`snap389`). No sheet, no wiring card.

**engine.388: HOLD.**
**engine.389 Task 3: SHIP-WITH-FIXES.** The e389 tree still carries 388's nulls, so the stack stays on the hold.

---

## engine.388 — HOLD

`roleSectorCategory_` returns null after the people-title hints (`generationalWealthEngine.js:927` on e388, `:947` on e389). "Elder Tech Liaison" is null and prices from The Vulnerable. Business sectors still go through `sectorCategory_`. That part holds.

The comment says the caller then uses SkillTags. Two callers do not.

### 1. A same-field hire treats the new null as a different field and replaces the title

`runCareerEngine.js:1973-1974` (e388; e389 `:1973-1976`) and `:2046-2047` (e388; e389 `:2048-2050`):

```javascript
var curField = roleFieldOf_(hRow[iRoleM]);
if (curField !== cat) { /* overwrite RoleType from SETTLE_ROLES_BY_FIELD[cat] */ }
```

Null skips the alias (`e389:1975` guards `if (curField && …)`). `null !== cat` is true. SkillTags are not read. A worker whose tags already match the employer is hired as same-field (`tagsInCategory_` at `:1918`) and then re-roled.

Concrete, live, tags and employer field agree, title field was the business word and is now null:

| Title | Was | Blank-tag senior pay, main → e389 | With their own tags |
|---|---|---|---|
| BART Train Conductor (POP-01212), BART Train Operator (POP-01213) | Transit, from `bart` | 85400 → null | 85400, tags already Transit |
| Chief Medical Officer (POP-01171) | Healthcare, from `medical` | 110100 → null | 110100, tags Healthcare |
| Superintendent of Schools (POP-01183), Special Education Director (POP-01187) | Education, from `school` / `education` | 97500 → null | 97500, tags Education |

A BART hire rewrites the conductor to `Train Operator` (`runCareerEngine.js:1979-1981`, the trainee special-case). A hospital hire rewrites the chief medical officer to the Healthcare entry job. D3 does not move them: a null field takes the in-sector branch (`generationalWealthEngine.js:844-850`), and they already were in-sector. The break is the title the next same-field move writes.

Same trap, company-name word was the only field, tags match the employer: Principal, Oakland Tech Collective (POP-01096, `tech`); Principal, Pacific Standard Architecture (POP-01097, `architect`); Co-Founder, Gridiron Analytics (POP-01107 and POP-01108, `analytics`); Principal, Coliseum District Development (POP-01099, `development`).

### 2. Where the tags disagree, the tag band is the price, and one door writes it even when it is lower

`jobReferencePay_` (`generationalWealthEngine.js:1035-1040`) uses SkillTags only when the title places nothing. The intake role-change writes that number (`processAdvancementIntake.js:971-975`; `godWorldEngine2.js:1760-1766`). It is not raise-only.

- Managing Partner, Coastline Construction / Foothill Builders / Northgate Construction (POP-01092, POP-01094, POP-01095). The word `construction` / `builder` placed Construction. Blank-tag senior pay 112700 → null. Their tags are Small Business, so the tagged price is 69800. Employers are construction firms, so D3 stays in-sector and their owner draw does not move. A role change writes the shop band.
- Smart City Infrastructure Planner (POP-00683, UNTRACKED, tags `2041-Specific`). The word `infrastructure` placed Transit (blank-tag 85400). Tagged price is 138500. D4 raises the live income 130600 → 150700 (`dump389-main-vs-e389.out`). The transit reference sat under the current pay, so this raise is the null.
- Translation Services Provider (POP-00354) 76900 → 111200 is the designed case: `services` was the false shop word, tags are Professional.

Mint prices with blank tags before the stamp (`processAdvancementIntake.js:1206`, stamp at `:1321`). "BART Train Conductor" and "Chief Medical Officer" now return null from `jobReferencePay_` there. The door's next step is the salary-pool contains-match (`rederiveIncomeForRole_`, `:330`).

### 3. "Retired " / "Former " on a catalog title drops the field when the trade word lives only on the business list

Catalog exact match is case-insensitive and saves the bare title (`educationCareerEngine.js:1006-1008`). The retirement event writes `Retired <title>` (`phase04-events/generationalEventsEngine.js:1467`). Civic demotion writes `Former <title>` (`updateCivicApprovalRatings.js:1552`). A new spouse at 65+ is stored the same way (`bondEngine.js:617`). The prefixed string is not a catalog key. The people-title hints have no `school`, `bart`, `construction`, `health`, or `coffee`. Main still placed those through `sectorCategory_`. e389 returns null.

23 catalog titles, both prefixes (46 strings). The ones where the lost word is the trade: "Retired School Principal", "Retired BART Station Manager", "Retired Project Manager (Construction)", "Retired Mental Health Counselor", "Retired Coffee Roaster", "Retired Construction laborer". Bare "Construction laborer" stays Construction & Baylight. "Retired Construction Laborer" is null, and the blank-tag senior pay goes 112700 → null.

The retirement event pensions from last pay and sets stage `retired` (`generationalEventsEngine.js:1454-1469`). `jobReferencePay_` returns null for that stage before it reads the field (`generationalWealthEngine.js:1030-1031`), so the event itself does not reprice. What breaks is `roleFieldOf_` of the title now on the row, and any later working-stage price with blank tags.

D2's legacy band (`generationalWealthEngine.js:690`, low = 35000) is the fallback only when the title and the tags both fail, the econ key is blank, and income is 0. No live C119 row in the snap is in that state. The worse live fallbacks are the hire re-role and the tagged price above.

---

## engine.389 Task 3 — SHIP-WITH-FIXES

The ruled unprefixed titles land. e388 → e389 on the snap: 27 ledger titles move, all of them ruled; generic occupations 0; business sectors 0; settlement roles that were off their list are on it. G-EC55 alias holds: a Trades plumber at a construction firm is in-sector (the T12 case, 125000 → 130000). A 2041 title at a tech employer is in-sector (100000 → 260000 on a 200000 average, senior). The Vulnerable at a civic employer is in-sector (40000 → 93600). Alias is identity for the twelve business fields. Null at D3 and at both hire sites behaves as before: D3 takes the employer floor (`:843-850`); hire re-roles (`null !== cat`). Nothing that compared Trades with Construction is left unaliased. `jobReferencePay_` still prices a catalog Trades role on the Trades band.

### 4. The new `^…$` rules miss the prefix the engine writes, and four of them fall through to the loose word the rule was added to beat

Faith was already written as `/^(?:retired\s+)?…/` (`generationalWealthEngine.js:921` on e389) so "Retired Imam" stays faith. The new entry rules are anchored to the whole string (`:908-920`). `roleFieldOf_` prefers that result over SkillTags (`:1035-1039`), so a wrong hit ignores a correct tag.

Working-stage senior pay, no profile, e389:

| Title the engine can write | Field | Pay, even with the ruled field in SkillTags |
|---|---|---|
| Records Clerk | Government & Civic | ruled |
| Retired Records Clerk, Former Records Clerk | Small Business (`clerk` at `:935`) | 69800 |
| Mailroom Clerk | Professional | ruled |
| Retired Mailroom Clerk | Small Business (`clerk`) | 69800 |
| Public Safety | Creative & Arts | ruled |
| Retired Public Safety | Government & Civic (`public safety` at `:924`) | 90900 |
| Owner, Claremont Table (OakHouse, Sunrise Cafe the same) | Food & Culture | ruled |
| Retired Owner, Claremont Table | Small Business (`owner` at `:935`) | 69800 |
| Construction Engineering Trainee | Construction & Baylight | ruled |
| Retired Construction Engineering Trainee | Tech & Innovation (`engineer` inside "engineering", `:926`) | 193000 |

`Ex-` is the same miss. The retirement guard treats `ex-` as already prefixed (`generationalEventsEngine.js:1467`) and will not add "Retired " in front of it.

These prefixed fields match main. The new rules do not reach the string the retirement event stores, so the ruling dies on that write. The event does not reprice (stage becomes `retired`). The next working-stage price of the stored title uses the loose word.

Two exact rules lose a field instead of hitting a loose word. Blank-tag senior pay, main → e389: "Retired Hospital Orderly" Healthcare 110100 → null; "Retired Studio Assistant" Creative & Arts 64800 → null; "Retired Food Bank Helper" Food & Culture 77300 → null. With the right tags, the null falls through to the tags. The bare titles are fixed; the prefixed ones are not.

No unprefixed catalog role changes field (330 checked). No unruled live title moves between e388 and e389. The phrases do not catch a second job on the snap. The hole is the prefix.

### 5. `2041-Specific` does not break a twelve-field table

`roleFieldOf_` returns the label (`educationCareerEngine.js:1010`) because `skillTagField_('2041-Specific')` is Tech (`:985`). Checked readers:

- D3 and both hire sites alias before compare (`generationalWealthEngine.js:843`, `runCareerEngine.js:1975` and `:2049`).
- `pickMintEmployer_` aliases before `byField` (`processAdvancementIntake.js:2085-2093`). `fieldById` is filled from `sectorCategory_` (`:1843`), which never returns `2041-Specific`.
- `setCurrentField_` and the mint stamp store the label (`:1012-1014`, `:1321-1325`). A tag that is already Tech is left alone, because the alias matches (`:1018`). The matcher and `settleField_` alias (`educationCareerEngine.js:1059`).
- `bizRowFields_` aliases before `BIZ_FIELD_BIRTH` (`applyBusinessDynamics.js:127-129`). That map has the twelve fields only (`:102-115`).
- Pay uses `byCat['2041-Specific']`, and `PAY_EXPECTED_CREDENTIAL_` has the key (`generationalWealthEngine.js:982`).

No reader indexes `SETTLE_ROLES_BY_FIELD` or `byField` with the raw label. `cat` at the hire sites is the employer's field.

---

## Tests

`scripts/hoodIncome.test.js` T11: the three Elder Tech asserts fail on main. The other three (Registered Nurse, `sectorCategory_('AI Research')`, the sports title) pass on main. Nothing in T11 is "BART Train Conductor", "Chief Medical Officer", "Superintendent of Schools", or "Retired Construction laborer".

T12 executes the ruled unprefixed strings and the Trades D3 case. `!d3.outOfSector` plus the 130000 check fails if the alias is absent. It does not prefix a `^…$` title, so "Retired Records Clerk" → Small Business stays green. The unruled guard is four titles (`:293` area).

`scripts/careerStage.test.js:263` is a source-text match that the alias assignment sits within 40 / 80 characters of `curField !== cat`. It does not hire anyone. A null `roleFieldOf_` that rewrites a conductor is invisible to it.

---

## Fix before deploy

388: at both re-role sites, a null `roleFieldOf_` has to follow SkillTags (the way `jobReferencePay_` does) before it is treated as a field change. The titles the business word had right — BART conductor and operator, chief medical officer, the school titles, the construction partners — need a people-title phrase or they stay null.

389: the new phrases need the same `Retired ` / `Former ` / `Ex-` prefix the faith rule has, or "Retired Records Clerk", "Retired Public Safety", "Retired Owner, Claremont Table", and "Retired Construction Engineering Trainee" keep the loose word the ruling removed.
