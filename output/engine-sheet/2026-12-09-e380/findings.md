# engine.380 read: work lines and the employer of record (G-EC49)

Read-only investigation by a Sonnet agent for engine-sheet, 2026-12-09 overnight (S824); the agent's file write was refused, engine-sheet saved its report here. Tree HEAD 5a1232171. Nothing run against the live sheet, no model call. engine-sheet spot-checked at the line: `CONTENT_ENTITY_SLOTS` (`generateCitizensEvents.js:1532`, no EMPLOYER slot), `deriveLifeState_` working = occupation non-blank (`citizenContextBuilder.js:77-86`), `pickEmployerType_` a dice draw (`runCareerEngine.js:1192`, used `:1531`), the `employer` str condition (`loadEventContentLedger.js:91`), the fellowship-hall row (`scripts/downLinesEclPool.js:259`, `band!=child`). All true.

## Summary

1. The employer is named only where the writer already holds Business_Ledger: promotion die, promotion/layoff, hires (16 of 16 C119 promotion lines name it). The generator that draws ECL rows has no employer slot and no id-to-name map; the employer reaches those lines only as a `place:` tag, so the 34 C119 Work shift lines name a coworker and never the workplace.
2. "Working" in the engine is Occupation (RoleType) non-blank, not "has an employer". No ECL condition says "has an employer of record": the engine.350 `employer` term matches listed ids only, and blank fails every term. 73 adult citizens have a job title and a blank employer, plus 70 UNTRACKED and 222 SELF_EMPLOYED titled rows; all draw boss, coworker and shift lines.
3. Job-start lines that name the employer (Career-Hired / Career-FieldChange) fire only on a real employer write (0 at C118/C119). Others fire without a job change: [Adulthood] "first paycheck in hand" (also written with "seeking work"), the youth "first paycheck" (a 17-year-old student at C119), the ECL "took the job at the back of the fellowship hall" (10 at C119, 2 on blank employers).
4. CareerState `employer=small|large|public` is a dice draw, not the employer of record; the record is in scope and written into the cell line as `|bizId=` (`:1662`) but left off the log line (`:1690`). Nothing reads `employer=` back but the parse at `:1132`.
5. C119 (138 work-flavored lines, 16 families): Status Retired 5, blank employer 3, UNTRACKED 7, SELF_EMPLOYED 33 (18 of them colleague-bond lines). No current ECL copy under output/ — ECL counts are a Nov 16 floor.

## 0. Sources

| source | as of | note |
|---|---|---|
| `output/beats/LifeHistory_Log.jsonl` | C118 (3,490 lines), C119 (3,399) | latest = C119 |
| `output/simulation_ledger_snapshot.jsonl` | 1,085 rows | Active 1,045 / Retired 39 / injured 1; EmployerBizId BIZ-* 656, SELF_EMPLOYED 231, UNTRACKED 74, blank 124 |
| `output/engine-sheet/2026-12-09-g-ec54-tech-title/snap389/*.json` | 2026-12-09 01:03 | Business_Ledger names |
| ECL | no current copy under output/ | `backups/sheets/2026-11-16/Event_Content_Ledger.csv` (991 rows, predates employer-condition rows, es-1124 shift rows, down-lines); es-1124 drafts `output/engine-sheet/2026-11-24-e356p/draft-lines.json`, `…e356o/slot-lines.json`; tag map `…e356j/ecl-act-tags.json` |

## 1. Every path that writes a work-flavored line

Gates: `lifestate=working` = RoleType non-blank (`citizenContextBuilder.js:77-86`), not EmployerBizId. The engine's "work" class (`eventClassFromTags_` `:114`, `source:occupation` only) is gated by `isEventEligible_` (`:132`), applied `generateCitizensEvents.js:4276-4283`; boss/shift lines on other sources take no work gate. EmployerBizId: BIZ-* = employer of record; SELF_EMPLOYED; UNTRACKED (off-ledger job, `runCareerEngine.js:~1800-1806`); blank = no job (hire pool `:1795-1810`); after engine.369 Cut 2 a new retiree's key is blank with `FormerEmployerBizId`. Non-Retired titled rows: BIZ 631, blank 123 (50 students/minors, 73 titled adults), UNTRACKED 70, SELF_EMPLOYED 222.

| # | Writer (file:line) | Tag | Text from | Checks before writing |
|---|---|---|---|---|
| 1 | `applyPromotionDie_` `runCareerEngine.js:539`, S/M lines `:608` via `appendCareerLifeLine_` `:206` | `LifeEvent-Promotion-*` | ECL `lifeEvent.promotion.*` via `eclUrnPick_` (`runCivicRoleEngine.js:263`); fallback `:497-504`; `{employer}`/`{hood}` replaced `:565` | `careerEmployerBook_` `:404-448`: Business_Ledger employer with Growth_Rate, Status active, ENGINE/blank clock, Tier 3–4, not SPORTS_OVERRIDE, Income > 0 |
| 2 | die L band `:599-601` (`careerApplyPromotion_` `:457` → `stampPromotion_` `educationCareerEngine.js:367`; layoff `:471` → `careerRecordLayoff_` `:254`) | `Promotion`, `Career-Layoff` | "Promoted at <name>…"; ECL L-band with `{employer}` | same book |
| 3 | `applyEmployerSuccess_` `:627` | `Promotion`, `Career-Layoff` | `'Promoted at ' + b.name` `:670`; `'Let go as …'` `:683` | same book |
| 4 | hire matcher `:~1790-2090` | `Career-Hired`, `Career-FieldChange` | `'Hired at ' + bizName` `:1996-2007`; civic mover `:2038-2075` | pool Active, not GAME, blank employer, 18–64, SkillTags; employer written `:1965` / `:2041` |
| 5 | career texture loop `:~1415-1700`; pools `:698-790`, `:1226-1400`; sign map `:792-949` | `Career-<Dial>-*-S` (`careerTextureTag_` `:953`) | 146 hardcoded strings, 71 with work/workplace/shift/colleague words, none names a business | ENGINE, Tier 3/4, not UNI/MED/CIV, age ≥ 18, CareerStage ≠ retired, Status not traded/pending/detained/deceased/retired, cap 10. No EmployerBizId, no Occupation read |
| 6 | CareerState marker `:1651-1692` | `CareerState` | §5 | as #5 + 20% roll |
| 7 | ECL pool `generateCitizensEvents.js:4095-4260` (eval `:4213`, scopes `:4107-4195`) | row tags; `source:occupation` → `Work-*` (`:1293`, `:1404`) | ECL `work.*` (92 rows Nov 16, 87 gated `lifestate=working; occupation=<title>`) + es-1124 shift rows | row Conditions + work-class gate; `with:coworker` needs a same-BIZ non-Retired coworker (`withCandidates_` `:3065`) |
| 7a | es-1124 shift rows ("stayed late to finish the count with $CONTACT", "took a break with $CONTACT out back…") | `Work-Drive-Up-M`, `Work-Sociability-Up-M` | `source:occupation,act:shift,place:employer,with:coworker`, Conditions blank | coworker ask + work gate only; no occupation fit |
| 8 | ECL non-work classes with boss/coworker/job/paycheck: down-lines `scripts/downLinesEclPool.js:94,:113,:133,:150,:203` (`lifestate=working`); `econ.tight` "half the paycheck" (`scripts/contentTabReads.js:135`, `wealth<=3`); `family.parenting` "showed up to work with a burp cloth"; `faith.volunteering` "took the job at the back of the fellowship hall" (`downLinesEclPool.js:259`, `band!=child`) | `Daily-*`, `Personal-*`, … | ECL | Conditions only |
| 9 | `previousEveningPool_` `generateCitizensEvents.js:2095`, pushed `:2174` | `PrevEvening-Outabout-Up-S` | "overheard coworkers talking about last night's scene" | Retired skipped since engine.369 Cut 1 (PROD 12-08, `:3695-3696`); no employer read |
| 10 | `occupationPoolFor_` `:2862-2874`, pushed `:3810` | `Work-*` | "had a work moment: <flavor>" | occupation, ENGINE, not retired; 0 lines C118/C119 |
| 11 | `retiredPool` `:3827-3837` | `PostCareer-*` | hardcoded ("the old crew…") | `status === "retired"` — correct |
| 12 | `runConductEngine_` pools `runConductEngine.js:125-135,:157,:166` (coworker credit/blame, office supplies, reimbursement) | `Transgression-*`, `Resisted`, `Boundary*` | hardcoded | `conductCohortRow_` `compressLifeHistory.js:1501-1512`: Retired in on purpose (`runConductEngine.js:186`); no employer |
| 13 | `settleAdulthood_` `educationCareerEngine.js:1147`, line `:1371-1372` | `[Adulthood]` (cell only) | `ADULT_START_BANDS` `:738-757`, "first paycheck in hand" `:751` | age 18 once; employer set `:1346-1360` only if a business has room, else the line gets "— seeking work (no tracked opening)" |
| 14 | `runYouthEngine_` `runYouthEngine.js:263-269`, `:253` ("first paycheck", "first shift at the corner store") | `Personal-*` | hardcoded | age dice; no job read (C119: POP-01002, 17, student, blank employer) |
| 15 | `applyGameNightMoments_` `:166-170`, written `:618-626` ("argued the team's case at work") | `Sports-*` | hardcoded | fandom ≥ 60; no employer/Retired test |
| 16 | `deepenBondToFriendship_` `bondEngine.js:2410-2427` | `Bond` | "became a real friend, not just a colleague" `:2422` | a `professional` bond flip (seeded by Occupation string or a same-BIZ moment `:677-700`) |
| 17 | `mediaFeedbackEngine.js:572,:579` | — | hardcoded | no reader of `effects.eventPools` — not live |

## 2. Which paths can name the employer today

| path | names it? | how |
|---|---|---|
| #1 | yes (16/16 at C119) | `{employer}` ← `bz.name` from `careerEmployerBook_` (`:565`, `:420-436`); only `lifeEvent.promotion.*` rows use it; not a `$SLOT` |
| #2–#4 | yes | `b.name`, `bizName`, old/new names concatenated |
| #5 | no | `iEmployerBizId` in scope (`:988`), no name map |
| #7–#10 | no | entity slots closed (`CONTENT_ENTITY_SLOTS` `generateCitizensEvents.js:1532`; values `:4535-4544`; `composeContentLine_` `:1630`); employer only as tag `place:employer` → `place:<BIZ-id>` (`:4607-4613`). Nearest data: `S.bizIdByName` (`applyBusinessDynamics.js:677,711,897`, read `generateCitizensEvents.js:1894`), `S.bizOpenIds` |
| #12–#16 | no | no employer in scope |

C119: 34 es-1124 shift lines (17 `shared:both` pairs) carry `place:BIZ-…` 34/34, none names the workplace; recipients 27 ENGINE, 6 GAME, 1 CIVIC (four on BIZ-00005 with baseball roster titles).

## 3. ECL condition vocabulary

43 fields, `CONTENT_LEDGER_DSL_FIELDS` `phase02-world-state/loadEventContentLedger.js:71-166`; parser `:172` (`;` AND; ops `<= >= != < > =`; unknown field or enum fails closed); evaluator `generateCitizensEvents.js:1552-1583` (blank scope fails every term incl. `!=`; str `a|b` alternatives, case-insensitive whole token). Fields include `lifestate` (`:84`), `occupation` (`:86`), `employer` (`:91`, scope `:4133` = raw EmployerBizId), `retired`.
- No `employed` / `hasemployer` flag. `employer!=NONE` passes BIZ, SELF_EMPLOYED and UNTRACKED, fails blank; no prefix match.
- Live `employer=` use: two `work.tech` rows (DEPLOY_HISTORY.md:549). `place:employer` tags: 50 rows; `act:shift`: 94.
- Nov 16 backup, 959 active line rows: tight work-word list 14 rows (0 `employer`, 1 `occupation=`, 3 `lifestate=working` only, 10 neither); broad list 39 rows. The live tab adds the es-1124 shift rows (blank Conditions) and the 157 down-lines; the gap log's "~60" needs a live ECL pull.

## 4. Job-start lines

| line | writer | only on a real change? |
|---|---|---|
| `Career-Hired`, `Career-FieldChange` | hire matcher `:1997-2007`, mover `:2071-2075` | yes |
| `[Adulthood]` "first paycheck in hand" | `educationCareerEngine.js:1371` | once at 18; written with "seeking work" too; never names the employer |
| youth "first paycheck", "first shift at the corner store" | `runYouthEngine.js:263,:253` | no |
| "took the job at the back of the fellowship hall" | ECL `downLinesEclPool.js:259` | no — a volunteer chore worded as a job (C119: BIZ 5 / blank 2 / SELF_EMPLOYED 3) |
| promotion L band "Promoted at {employer}" | `:599-600` | a promotion |
| `Career-Layoff` | `:254` | yes |

## 5. CareerState `employer=small|large`

Writer: cell `runCareerEngine.js:1653-1668` (`|employer=` `:1655`, `|bizId=` `:1662`); log `:1685-1692` (`employer=` `:1690`, no bizId). `st.employer` = parse of the last cell line (`:1132`) or `pickEmployerType_` (`:1531`, `:1192-1198`) over `["small","large","public"]` — a size class. Employer of record `row[iEmployerBizId]` (`:988`) is in scope. C119: POP-00671 `employer=small` vs Oakland Hospital; POP-00731 `large` vs Oakland Housing Authority; POP-00801 `small` vs Civis Systems. Only reader of `employer=`: the round-trip at `:1132`.

## 6. C119 counts (3,399 lines; joined to the Dec 6 snapshot)

| family | n | BIZ | blank | UNTRACKED | SELF_EMPLOYED | Retired |
|---|---|---|---|---|---|---|
| Work-* with:coworker (es-1124) | 34 | 34 | 0 | 0 | 0 | 0 |
| Work-* occupation rows | 10 | 4 | 0 | 3 | 3 | 0 |
| LifeEvent-Promotion-* | 16 | 16 | 0 | 0 | 0 | 0 |
| Career-* texture | 5 | 3 | 0 | 0 | 2 | 0 |
| CareerState | 3 | 3 | 0 | 0 | 0 | 0 |
| PostCareer-* | 4 | 1 | 0 | 1 | 2 | 4 |
| Retirement | 1 | 1 | 0 | 0 | 0 | 0 |
| "took the job at the back of the fellowship hall" | 10 | 5 | 2 | 0 | 3 | 0 |
| "overheard coworkers…" | 8 | 6 | 0 | 0 | 2 | 1 (pre-Cut 1) |
| down-lines (boss / coworker) | 12 | 9 | 0 | 1 | 2 | 0 |
| civicNews "Baylight job postings" | 3 | 2 | 0 | 0 | 1 | 0 |
| econ.tight "half the paycheck" | 1 | 0 | 0 | 1 | 0 | 0 |
| family.parenting "burp cloth" | 1 | 0 | 0 | 1 | 0 | 0 |
| youth "first paycheck" | 1 | 0 | 1 | 0 | 0 | 0 |
| fan week "at work" | 1 | 1 | 0 | 0 | 0 | 0 |
| Bond "not just a colleague" | 28 | 10 | 0 | 0 | 18 | 0 |
| total | 138 | 95 | 3 | 7 | 33 | 5 |

Active rows at CareerStage `retired` (65; since moved to `senior` on 12-08 by research-build) drew 10 of the 138 as workers. Titled rows with no BIZ-* employer: up to 365 vs 631 with one.

## Where a fix would go

- `generateCitizensEvents.js` scopes `:4107-4195`, evaluator `:1552`; `loadEventContentLedger.js:71`: a derived `employed` flag (BIZ-* employer of record, Status active).
- `generateCitizensEvents.js:1532`, `:4535-4544`, `:1630`: an EMPLOYER slot from EmployerBizId + a Business_Ledger id→name map; an empty value compose-nulls and drops the row (`:1667`).
- `citizenContextBuilder.js:60-99` `deriveLifeState_`, `:132` `isEventEligible_` (applied `generateCitizensEvents.js:4276`): a stricter employed state or a gate on boss/coworker/shift/pay lines.
- `generateCitizensEvents.js:2174` (+ `:3695`), `:3810`: an employed test beside the retired test.
- Live ECL rows (sheet): the es-1124 shift rows; the fellowship-hall wording (`downLinesEclPool.js:259`); the `lifestate=working` down-lines; 3 `occupation.transit` boss/shift rows.
- `runCareerEngine.js:~1415-1700`: read EmployerBizId before workplace/colleague/shift lines.
- `runCareerEngine.js:1531, 1655, 1690`: CareerState `employer=` from the record, or dropped from the log row.
- `educationCareerEngine.js:738-757, :1371-1372`; `runYouthEngine.js:253, :263`; `runConductEngine.js:125-135, :157, :166`; `applyGameNightMoments.js:169`; `bondEngine.js:2422`.

## Open sim questions for the builder

1. A citizen with a job title and no employer of record (blank 73, UNTRACKED 70, SELF_EMPLOYED 222): no boss/coworker/shift lines, or lines that read as their own work without a named workplace?
2. Blank employer with a title (the 73): unemployed, or a leftover title?
3. Colleague bonds between self-employed citizens (18 of 28 at C119): keep, or does "colleague" need a shared employer?
4. A 17-year-old student's "first paycheck": a first job with none on the ledger, or not until a job exists?
5. The 60 rows moved retired → senior: their work lines stay on the working side? (settled by the 12-08 ruling: they work)
6. Athletes on the es-1124 shift lines (6 GAME-clock recipients): aim "stayed late to finish the count" at the working trades only?
7. Should `[Adulthood]` name the employer once set, and drop "first paycheck in hand" when "seeking work" follows?
