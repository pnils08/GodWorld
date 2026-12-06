---
title: Grok desk-scene reviews — verified fix map
created: 2026-12-05
type: working-note
tags: [newsroom, slices, review, active]
sources:
  - docs/for-claude-review/2026-12-04-grok-*-desk-scene.md (14) + 2026-12-04-grok-weather-desk-climate.md
  - output/research-build/2026-12-05-grok-scene/group-a-work.md (business, food, health, transit, public-safety)
  - output/research-build/2026-12-05-grok-scene/group-b-community.md (faith, education, liaison, lives, opinion)
  - output/research-build/2026-12-05-grok-scene/group-c-culture.md (arts, lifestyle, trends, undocked, weather)
pointers:
  - "[[../../../docs/plans/2026-11-26-city-feed]] — pipeline.118 (the seat's builder still supplies the people; the feed wraps it)"
---

# Grok desk-scene reviews — verified fix map (research-build, 2026-12-05)

Three Sonnet agents read every grok claim at the line (cards above). research-build re-opened the load-bearing ones: `scripts/citizenVoice.js:359` (`system = woke ? woke.system : …`), `scripts/beatSliceKit.js:172-184` (`person` / `personFromProfile`, no employer), `scripts/buildFaithSlice.js:84-86` + `7109f6cf7` (programs → sheet tool, builder 2026-11-23). All three hold.

**Builder's calls (2026-12-05, picked from the options put):** the seams are a new job (pipeline.131); the citizen's own wake names their workplace — yes; new engine data — weather by neighborhood (engine.374), a business's week (engine.375), crime and hospital detail (engine.376). §2 rulings stand; §3 not taken.

## 0. Premise correction (applies to all 15)

Grok reads `packet.known` as what the interviewee knows. Since `c4260bb48` (11-25) a seat-file interview wakes the citizen through `lib/citizenWakePrompt` (own record with income/rent, family, bonds, week; whole Cycle since pipeline.124 `1650b3fac`, 12-04, after the C118 runs). `known` is audit only. So the thin data hurts the **reporter** side — W1 candidate profile (300-char clip), the angle/question, the W3 writer — not the citizen's answer.

Citizen-side gap that is real: the wake never renders the employer (`identityLine`, `lib/wakePerception.js:304-313`; `employerBizId` pooled :760-761, unused). `lib/` shared with the daily citizen wake → its own job.

## 1. Script seams (bucket a/b — reporter side, scripts/ only, slices read output/ only)

| # | Seam | What it carries | Desks reached | Evidence |
|---|---|---|---|---|
| S1 | Employer card on every slice person: post-pass in `wire().build` (beatSliceKit.js:316-322, after `leadWithSeeds`) — `EmployerBizId` → Business_Ledger (output/beats) name, stated headcount, employer-average pay (labelled: Ron Income 140,024 vs employer avg 66,868) | where a person works | ~20 builders; seed-led people, `K.person` roster people (transit :169, safety :68), health | EmployerBizId on 886/1,084 snapshot rows; SELF_EMPLOYED / UNTRACKED / blank print nothing (design). Profile clip 300 (livedExperiencePacket.js:403,:517) → card in a fact line, not `profile`. Slice VERSION bump (cache) |
| S2 | Shared-sentence counter in the kit: per C<N> sentence, how many citizens drew it; a field sentence labelled as such | "food pantry serves neighbors" ×29, hymn ×14, catch ×80, OARI waves ×26 | arts, lifestyle, trends, faith, schools, liaison, lives, opinion, safety, food | only trends:185-196 counts (≥5, top 12) |
| S3 | One life-line helper: a person's whole week (not `life.find` first row), PlaceId → business/program name, WithPopId, part of day, share count | the week and the room | every desk (faith :125, schools :149, opinion :94, liaison :99, lives :259, arts :43, lifestyle :51, trends :167) | PlaceId on 490 of 3,490 C118 lines, read by no slice (grep 0); WithPopId on 800 |
| S4 | `seedRecord.js` | route false hits (`traffic` :24 hits "foot traffic down"; `market` :30 hits the art market; `nightlife` :31 hits a coverage tally); seed business card (headcount, pay) :64-66; colour glued to the employment sentence :60-66 labelled; roster join on seed `Businesses` :80-95 | 14 routed seats | seeds 633fd806, d3f37ee4, 71ad314b |
| S5 | Business row returned, not just its name: `rosterAtSectors` (beatSliceKit.js:110-120); `Avg_Salary` printed | pay, staff, growth | transit, safety, health, economy, food, economic | none prints `Avg_Salary` today |
| S6 | `censusTrail` / `TRAIL_WORDS` (beatSliceKit.js:525-563) | intake kind; opening occupancy; hood exits; "7 charges" is the incident count (Judicial_Ledger 0 rows) | health, safety | :526, :528-538, :551 |
| S7 | `K.calendarContext` (beatSliceKit.js:711-717) drops "First Friday: true" | the week's city flag | faith, liaison, all packet users | world_summary_c118 line 6 |
| S8 | Prior-night evening rows labelled "C118 evening" / "this cycle" | last night is C117's | lifestyle :88, trends :195 | carry_forward_c117 PREV_EVENING_JSON |
| S9 | Chaos-table parser shared (transit has it inline :108-123; safety/health read `- ` bullets only) | OARI van at Fruitvale, tickets, fire engines | safety, health, business | world_summary_c118.md:399-409 |
| S10 | Reuse `initiativeRecordFacts` (buildCivicDomainSlice.js:328) | vote 5-4, who voted no, proposer, Notes; pipeline stalled / $12.5M unspent | opinion, schools | INIT-009, INIT-007 |

Single-desk fixes (a): transit prints station Notes (`causeOf = Factors || Notes`, :52); safety prints prior clearance/response/violent and pressure, drops "ticket stub" false match (:102); schools prints grad/college/teacher deltas (:71) and district pay; opinion opens the 200-char statement cut (:81, 27 of 80 longer); faith leader titles (Rabbi/Imam/Bhai read "Senior Pastor") and "no event this window" houses (15 of 35 dropped); liaison texture reader stops at next heading (:35-46, copy in buildEnvironmentSlice.js:76-84) and prints Neighborhood_Map rent/income/migration; economy "down" means growth rate (:84-88); environment keyword filter pulls "cold on the porch" (:29, :86-90); arts two-line cap (:29, :44); lifestyle ranks a named room over a mood (:32-33, :86-88). Dead code: `schoolHooks`, `faithHooks` never called.

## 2. Withheld by an earlier builder ruling (grok re-proposes — not ours to reopen)

- Community programs on the faith / liaison / lives morning → "his sheet tool" (builder 2026-11-23, `7109f6cf7`).
- Nia's windowed captain's log withheld from the reporter (buildNiaSlice.js:20-23); her pack is the feed only (:6-10).
- Pulse slice "words, never counts" (buildPulseSlice.js:23).
- Seeds go to their own slice, not the trends audience (builder 11-27).

## 3. Bucket d — what a citizen may say

Every verdict ends "do not ask the interview to supply a room / wife / crowd / count". Builder 2026-12-04: a woken citizen's invented everyday detail grounded in a true record is their life, not flagged, not filtered. Not taken.

## 4. Bucket c — new engine data or numbers (builder's)

Weather per hood (zones exist: 22 hoods / 10 zones; `neighborhoodWeather` never reaches recordCycleWeather.js) + the 2042 climate ranges; a business week's cause and spot card stored (applyBusinessDynamics.js:416-524, computed not stored); clearance numerator (updateCrimeMetrics.js:667-695); hospital intake cause (`IntakeType` blank); service record / shifts (no column); the month on an output file; evening snapshot keeps 3 TV / 2 movies vs texture 7 / 5 (finalizeCycleState.js:452-453); a playoff sentence in a non-playoff week (pool).

## 5. Grok wrong or stale (e)

Packet-as-knowledge (above); bet POPID in text (fixed `f6d8e114c` 12-02); Marisol's void settled C116 not C118; "no pay" — Income on the wake; Rick Walker's flyer is on his ledger cell (Y3C11 = C115); Lives note's An Lopez packet superseded (Sabah Cruz); Manfred has a ledger row (POP-00028); fame card, both roles, one gained mention already on the arts/trends slice; Monday's mast already windowed right in the archive (conflation at the answer); pulse counts drifted; engine line cites ~17 off.

## 6. Overlap

UNDOCKED board line carrying the pilot's own row = engine-sheet pipeline.129 Task 3 (in flight). Not mapped here.

## 7. agy review reconciled (2026-12-05, `output/antigravity/2026-12-05-review-grok-scene-fixmap.md`, REWORK) — every claim read at the line; this section overrides §0–§4 where they differ

- **B1 held, §2 corrected.** (1) Nia's log: the builder reversed the withholding 2026-12-04 — "Give her the log as record" (`docs/plans/2026-12-04-nia-covers-undocked-whole.md:19`, Task 2 :30, pipeline.127, engine-sheet). Not withheld; overlap, not ours. (2) Lives programs: no ruling — `buildLivesSlice.js:38` simply omits the tab (`git log -S Community_Programs` on it: none). Lives → bucket (a). Faith (`7109f6cf7`) and liaison (`d504b94cd`) rulings stand. (3) Trends: grok asked that a sports `watched` seed (4be1c5fe) not lead the audience — a route false hit for S4, not a reversal of "seeds go to their slice" (`7fd9b881f`). (4) Pulse "words, never counts" stands.
- **B2 held, S1 redesigned.** `facts` is cut at `prewrite.factCap || 12` (`livedExperiencePacket.js:211`); health / safety / transit / oaks_beat leave the cap unset with 28–47 facts, so an appended card is cut; voices carries 532 people. Count trued: 655 of 1,084 snapshot rows resolve to a BIZ employer (231 SELF_EMPLOYED, 74 UNTRACKED, 124 blank) — "886" was BIZ + SELF_EMPLOYED. The card rides a person field the W1 / W3 packets render (not `facts`, not the 300-char `profile`), for the first `peopleCap` people only; a kit-level version on `wire().load` (like `SEEDS.VERSION`) instead of 24 seat bumps (the slices suite asserts TRANSIT-SLICE-3 at :259). 14 builders bypass `wire()` (Nia, Tanya, Simon, Economic, Anthony, CivicDomain, CivicOffice, Evening, Hal, Jax, PSlayer, Pulse, SeasonFeel, sportsRecord) — the plan names which get the card by hand.
- **F1 held, §0 narrowed.** Own-wake is seat-file only (`cron-desk-run.js:557`). Tanya and Simon C118 asks: 0 of 4, 0 of 1 own-wake — for non-seat desks `packet.known` IS what the citizen sees, so S1 / S3 / S7 reach their citizens too. Two C118 runs (Ines, Nia weekly, 12-05 09:15) ran after pipeline.124.
- **F2 held, gates on S2 / S3.** A share count prints as "N citizens in M neighborhoods" (the trends form, `buildTrendsSlice.js:194`), never a bare number a writer can read as a headcount; no label carries "simulation" or tag tokens (Rhea fourth-wall, `cron-rhea-gate.js:208-209`). A program name surfaced to a writer can be minted as a new business at the canon door: `ingestPublishedEntities.js:767` reads Business_Ledger only, no Community_Programs — the plan closes that path before S3 names programs.
- **F3 held, S4 narrowed.** Tighten, never delete: `traffic` keeps "traffic index", drops "foot traffic" and the coverage tally; `market` keeps "spotted at … Market" (deleting it zeros Mason C115 and C118); `spotted at` on Sharon's route drops non-night places. The seed `Businesses` join is struck — those are the hood's businesses, not the event's (`seedRecord.js:17-18`; 19bd3864 carries a restaurant and a gurdwara on the transit hub). Before/after seed counts per route C115–C118 in the plan.
- **F4 held, §4 trued.** Hospital intake kind is stored (Care_Justice_Census, six typed rows per hood; C118 hospital: illness 68 = all 68) and Hospital_Ledger.Cause is filled for tracked patients (3 of 3) — the slice drops the kind (S6, bucket a). The engine question left: every intake draws illness (C110–C118). The month is derivable from the cycle (`advanceSimulationCalendar.js:55-99`) → bucket (a). World-summary wind / humidity / visibility → bucket (a).
- **F5 held.** The three cards are the backlog; this map is their index, not a replacement. Items the map left out (all in the cards): roster own-week lines (transit, safety, health); carry_forward evening fields (hotspots, safety, traffic, food trend, famous seen); C118 Oaks results on lifestyle; trends watchers, seniors / sick / unemployed, the S6 name-in-line resolver; the copied `add()` closures; faith MembersList names, the church's business row, Interfaith Council with no org row; schools hood numbers on the person, the superintendent's prior baseline; liaison MigrationIntent names, sick / unemployed, the Rockridge skip; lives household rent / income; opinion mayor's two passes, an official's decision as their week; the S3 join back from seed CitizenEvents by POPID + text.
- **N1, N2** noted (dead hooks safe to retire; EBMUD stays grounded only inside the write packet).

## 8. A citizen's record disagrees with itself (builder 2026-12-05) → engine.377

**Builder's words:** "rows and canon aren't always agreeing and often don't agree" · "this is going to be a huge issue as all citizens can search their memory now as well. The crons aren't going to understand how to live a life when the code doesn't tell it the life it's waking into."

Found on the two citizens the agents called contradictions — both answered from their own record:
- Maren Johns (POP-00470): Status Active, RoleType Psychotherapist; LifeHistory `C111 — [Retirement] transitioned into retirement` then `Y3C9 — [Promotion] Promoted at Oakland Hospital after 49 years`; card built 12-05 (dry run) reads "Work: retired, promoted C113", "Gender: male"; canon C113 (Tamsin) prints both the retirement and the promotion and calls her "she". A retirement event wrote the line and the career field, not the status.
- Celo Patel (POP-00678): MaritalStatus married, SpouseId blank — his "wife" is on the row.
- Card daemon (`scripts/wdCardsDaemon.js`, pm2): rebuilds a citizen's card within one 5-minute tick of a row change (318 citizens since 11-02). A stored fact's date is its first extraction, not the card's last build. Unchecked: whether an extracted fact stays `isLatest` after a rebuilt card drops it. Also seen: a Maren fact filed under POP-00795's metadata.

Measurement first, no edits to any life (Rule 4: engine output is the world; a bug is an event — a fix stops new splits, it never rewrites old ones). Every tracked citizen: Status vs career field vs LifeHistory events vs card vs canon vs marital / spouse vs gender in print; counts per kind of split; the event that caused each; the stale-fact test. pipeline.131's person card reads from what this finds.

**Builder's bio agent, the same pattern (relayed 2026-12-05), read against the snapshot:**
- Employer: all 16 faith-leader rows carry `EmployerBizId` BIZ-00028 = West Oakland Community Center (Community Services) — 47 citizens on it in all; none on their own house (New Covenant is BIZ-00082).
- Family: Eunice Marston (POP-00753), Ophelia Brenner (00754), Antoine Vermeer (00755), Ramon Solano (00756) — single, 0 children on the row. Context: 481 of 523 married rows name no spouse — a spouse off the ledger is design (the tracked ~0.25%), not a split; a split is the row vs what canon or the card says.
- Title: canon prints Dr. / Bishop / Senior Pastor; the row's RoleType is "Senior Pastor / Faith Leader" for 15 of 16 leaders, the title lives in Faith_Organizations.Leader; one row carries the title as a first name ("Dr. Brenner", POP-01020, social worker).
- Age: Supermemory ages vs the row's BirthYear — not yet checked here.
The daemon's run of single rebuilds today (POP-00753 → 00760) is the bio agent's writes landing.

**The bio agent is the builder's Claude duet (phone, Drive connector).** Its per-citizen split notes land in Drive doc "Citizen record splits — bio notes (engine.377)", id `1NLYvUXRqibm2DTj5gr4_2GugFL6ULB6_824dxUBNcmY` (created 2026-12-05, seeded with Idris Karim). engine.377 reads it first; each line is a lead, checked against the rows before use.

**Faith leaders' employer corrected (builder 2026-12-05: "The 16th faith leader just need their employer changed to the correct business").** Live Simulation_Ledger `EmployerBizId`, 15 cells, in place by POPID, each checked BIZ-00028 + faith role before the write, read back 15 of 15 (`faithEmployerFix.js` beside this file): Marston → BIZ-00093, Brenner → 00078, Vermeer → 00088, Solano → 00081, D. Han → 00061, Jaston → 00082, Sterling → 00085, Bauer → 00092, Karim → 00080, Rahimi → 00079, Tanaka → 00290, Krishnamurthy → 00291, Singh → 00292, Goldstein → 00293, Bishop → 00084 (Faith_Organizations.Leader → Organization → Business_Ledger.Name, each unique). A wrong link, not a life change — no LifeHistory line. Untouched: "Rev. Han" (POP-00954, born 2003, Adams Point, no house; Daniel Han leads Adams Point United Methodist) — the builder's call. No engine step re-assigns them: the career engine moves an employer only on a real transition, the job matcher takes only the jobless (`runCareerEngine.js:1806`). The card daemon rebuilds the 15 cards on its next tick.

**Builder on the bios (2026-12-05):** the duet writes bios that do not repeat the row ("a citizen already sees where they work"); it chases canon, and what it finds "is likely the amount of changes we have made to a citizen's life over time — as we stand here today it acts more as contamination." Standing rule for the split: ADR-0007 — the ledger is authoritative for structured fields (employer, role, birth year, neighborhood, LifeHistory); canon is authoritative for appearances, published narrative role, named relationships, and is never edited backward.

**Builder's ruling (2026-12-05, after the lore grades):** "canon has a record of people the sheets arent supporting, if stories ran and suggested things about people my strict 'sheets is truth' cant be an absolute anymore, updating sheets is alot easier than rewriting canon. this starts te become high priority". engine.377 is now the next job after the Pulse read. Third witness, the lore gate: Marcus Osei's piece (held) stands on the "City Council Member" title repaired 11-14 and on C91's printed reassignment; Brenda Okoro's row holds Deputy Mayor at the City and a Y3C5 line leaving it; every lore age reads on the 2042 basis while older canon reads on 2041. Not yet ruled: the tie-break between an old printed fact and a later engine event. ADR-0007 (the ledger wins on structured fields) is amended by this ruling when the plan is written — its rule 2 already corrects the ledger forward for a published name form.

**Builder's ruling, two kinds of fact (2026-12-05):** "a citizens story is alway being written and a lore piece capturing its current state is its job,(it important Lore are filed by which cycle it ran in for this purpose), so newest wins in a case where a storyline current state is the newest, but whats the bigger issue is things that shouldnt change, marriage or children in canon but the sheet counts at 0, saying they were Orgin is xx and the sheet say oakland, saying they work at xx and the sheet is completly wrong. So the intergrity of who the citizen is and the intergrity of the sims canon playing true. the only way to build this is brick by brick and the world cant move if the crons cant connect what brick its building on ... these cant stack they can only spread, so until the facts stack the sim gets harder build".
- Story state: newest dated fact wins. Lore is filed by the cycle it ran in (checked: Keisha Ramos written 11-27 → Lore 117; Brenda Okoro written 11-20 → Lore 116).
- Who the citizen is (marriage, children, origin, employer): the first target of engine.377 — every place canon states one and the sheet holds 0, blank or a different value.
- Osei's lore piece rejected on it (`_rejected.log`): it stood on a bug-value title and a superseded standing; redo from his current state.

**Builder on the cause (2026-12-05):** step "write a canon fact to the sheet at publish" struck — "youre inviting crons to rewrite facts the engine may not support". His read: the splits are original published canon and old citizen cards holding data later redacted; "the fixes were short sided in that life history consumed alot of what we may have redacted, so citizens think they have marriages and kids their row very well may have seeded that"; the bio writer's splits were mostly households.

**First count, households, inside the ledger (snapshot, 1,084 rows; no canon read yet):**
- married 523 — 481 name no spouse (SpouseId blank); 405 of the married live in a household of one (Household_Ledger Members).
- NumChildren > 0 on 510 — 450 of them name no child (ChildrenIds empty); 0 rows with ids and a zero count.
- The engine is not writing new family splits: LifeHistory_Log C117–C118 (6,189 lines) — 33 own-child lines, 0 on a citizen with 0 children; 36 own-spouse lines, 0 on a citizen not married. (Older: POP-00126 Y3C10 "watched their kid strike out", NumChildren 0.)
- So the row seeds a family as a count with nobody in it; every bio, lore piece and interview that needs the wife or the kids names its own. Owed: the canon side — per citizen, each spouse / child / origin / employer canon has named, by cycle, against the row.

**Correction (builder 2026-12-05: "you have a marriage status and a childeen count , has nothing to do with a household ledger literally").** The "First count, households" block above is struck: Household_Ledger members, a blank SpouseId and empty ChildrenIds are not the measure — an off-screen spouse or child is design (standing ruling 2026-10-20). The family on a citizen is two cells: MaritalStatus and NumChildren. The split is those two cells against what canon, the cards and life history say.

**The two cells, Aug 12 ledger (`fb377ffed`) vs today, 880 citizens in both:** NumChildren > 0 then, 0 now: 76 (21 still carry kids in LifeHistory; e.g. POP-00078 Sergio Aybar 1 → 0). MaritalStatus changed on 187: blank → single 79, partnered → married 41, single → youth 40, blank → married 13, single → married 5, widowed → married 3, others 6; married → not married 0. Also changed under them: BirthYear 158 (by +10 on 26, +20 on 19), EmployerBizId 119, RoleType 49.

**Further back (builder 2026-12-05: "the project goes back alot farther than that") — the Jan 19 export, Cycle 75 (`ledgers/cycle-75/Simulation_Ledger_Cycle_75.txt`, 512 rows, no marriage or children columns then) vs today:**
- 458 POPIDs exist in both. The same name on 128. Same last name, first name changed on 90. **A different person on the POPID: 240** — 233 of those January people are on no ledger row today, 7 sit under another POPID (Mark Aitken POP-00020 → POP-00003; POP-00020 is now Elena Vásquez). By January tier: 205 tier 4, 23 tier 3, 4 tier 2, 5 tier 1. Examples: POP-00023 Peter Busch (RF) → Gregory Mims; POP-00030 Buford Park (SP) → Derek Simmons; POP-00057 David Sennett (SS) → Rachel Torres; POP-00045–00049 were five boards and commissions, now five people. List: `jan19-popid-different-person.json`.
- Among the 458: BirthYear changed on 225 (+15 on 43, +20 on 18, +10 on 17, +25 on 13); RoleType 358; Neighborhood 158; OrginCity 37 (players: Oakland → their state).
- 54 January POPIDs are not on today's active snapshot.
- So anything keyed by POPID or written before the change — a citizen's page, a card, a memory, an edition's names index — can hold another person's life. Oldest ledger copy on this machine; `backups/sheets/2026-11-16/` and git Aug 12 are the others.

**Correction to the Jan 19 count + the Supermemory timeline (2026-12-05).** The "240 different person" figure over-counts: 121 of the 240 keep the same initials (Carlos Jackson → Carlo Jist, Marcus Nguyen → Melton Neilon) — the builder's duplicate-name cleanup ("early build gave duplicate names (20 Marcuses); most renamed, so Simulation_Ledger POPID+First/Last is truth", `9dfd74ca7`, 06-22, which re-stamped 2,447 LifeHistory_Log rows on 223 POPIDs and touched no canon). 12 were institutions (POP-00045–49) and players moved off the citizen ledger (S68 Phase 13, `6a2b05e7e`, 02-28: "18 NBA players removed, POP-IDs backfilled", "4 institution entries replaced with citizens"). About 110 have neither initials nor first name in common — a different person on the ID. Reused IDs carry the old person's LifeHistory on 2 of 240 rows only.

Supermemory layers by start date: editions to bay-tribune — `ingestEdition.js` 02-18, earliest ingest stamps seen 03-22 (E83, E86), older editions back to at least C40 loaded later (E40 stamped 08-03); citizen cards (`wd-citizens`) — `buildCitizenCards.js` 04-08; citizen pages (`citizen-pages`, `cp-POP-…`) — 06-16 (`274d70775`). Ledger rewrites: S68 audit 02-28 (roles, +15 birth years on 55, institutions and NBA IDs refilled), duplicate-name renames before 06-22, Aug 12 → today (children counts 76, marital 187, birth years 158). So canon predates every rewrite; cards start after the S68 audit; pages start after it and around the renames; the Aug → Dec changes land after all three.

Reached canon (on-disk editions C78–C102 only; C40–C77 are in bay-tribune and not on disk): 27 of the 233 January names off the ledger are printed; 6 printed beside their ID (POP-00193 Elena Lewis → Elena Leon; POP-00219 Tyrone Baker → Tyrone Bennington; POP-00224 Dante Turner → Dillon Trevor; POP-00314 Lorenzo Nguyen → Lemante Naruto; POP-00319 Marcus Carter → Marquis Cale; POP-00458 Ramon Brown → Riley Boon). bay-tribune check: "Buford Park" returns E86 (03-22) and E99 as an A's prospect — POP-00030 has been Derek Simmons since 02-28.

**Scope set by the builder (2026-12-05):** "the citizens can now search their entire memory so the job is likely smaller than I first anticipated, its really about tracing the citizen contained that are made and not all of them have one, as long as the memory container and the sheet agree whats been published can be incorrect and lore writers can self correct, there are just some cases where published canon is uncovering unexplainable scenarios."
- The measure is each citizen's own page (`citizen-pages`, `cp-POP-…`) against their row. Canon is not swept; a wrong printed fact is left to the lore writers; the unexplainable cases come to the builder one by one (the duet's Drive doc is where they surface).
- Pages exist for 572 of 1,084 rows (`SMPageId` set): tier 1 29, tier 2 57, tier 3 116, tier 4 370; 344 of them married or with a child count on the row.
- What a wake reads (checked, `lib/citizenWakePrompt.js`, `lib/wakePerception.js`): the row (identity, family, own record), the card built from the row ("Who you are": bio, marital, fame, 3 newest canon appearances by current name), the last ~5 LifeHistory lines, the page (recent reflections + this Cycle whole), and `search_my_memory` over the whole page.

**Page sweep result (2026-12-05, four Sonnet agents over `2026-12-05-pages/_chunk1-4.json`, results `_result1-4.json`; sharpest quotes re-read from the dumps).** 572 pages read; 253 state who the citizen is; 233 agree or only add; **20 conflict**:
- Retirement line, row still working — Maren Johns, Elle Lilo, Toto Foto (+ Xing Patel: Status Retired, RoleType still "Ship Repair Foreman"). Ledger-wide: 10 rows carry a [Retirement] line; 5 keep an active RoleType and Status with CareerStage "retired" (Johns, Lilo, Foto, Jessie Berry, Antoine Vermeer). The retirement event sets CareerStage only.
- Page has a child, row has none (8): Elias Varek T1 ("my daughter", 3 reflections, 10-02 / 10-13), Dax Monroe T2, Calvin Turner T2 (grandkids), Bea Cartier, Rigo Ryno, Victor Alize, Cooper Erazmo, Luca Petrov.
- Spouse: Funmi Shah — "after my husband passed" (eight sentences, 07-23); row married.
- Age: Tomas Renteria (born 2007) writes as a teen ("almost old enough to drive", 07-23); Lucia Polito "sixty-four years in Fruitvale", row 55.
- Origin: Ernesto Quintero T1 "I grew up in West Oakland" (11-25); row Pennsylvania.
- Work: Rick Walker T1 "working doubles at the diner" (row K-8 teacher, formerly line cook); Irene Fay "I run a coffee shop" (row barista); Yuki Ji another bar; Enzo Walker "I work at Oakmesh" (row plumber).
- By month written: June 1, July 6, Aug 1, Sept 2, Oct 4, Nov 5, Dec 1.

**Builder's rulings on the page sweep (2026-12-05, verbatim):** "1. Yes if they retire their events should fire as a retired citizen, 2. The child counts should likely return as they remember their children, 3. Yes, 4. We should fix these".
**Written to live Simulation_Ledger, 12 cells, each checked against its current value and read back 12/12** (`2026-12-05-pages/applyPageFixes.js`): Status → Retired for Maren Johns, Elle Lilo, Toto Foto, Jessie Berry (their own [Retirement] lines; the form the existing retired rows carry — Status Retired, role and employer kept); NumChildren back to the Aug 12 value for Bea Cartier 2, Rigo Ryno 3, Cooper Erazmo 1, Dax Monroe 2, Elias Varek 1; Funmi Shah widowed; Lucia Polito BirthYear 1977 (Aug value, fits "sixty-four years in Fruitvale"); Ernesto Quintero OrginCity Oakland (Jan + Aug value).
**Cause, read at the line:** `checkRetirement_` → `applyMilestone_` writes the [Retirement] line only; the death branch sets `row[iStatus] = "deceased"` (generationalEventsEngine.js ~:642-660), retirement sets nothing. Engine fix owed (Status Retired on the event) — sandbox, after the C119 fire. No live engine path zeroes NumChildren (writers only +1 at a birth, 0 at a mint), so the restored counts hold.
**Held for the builder:** Antoine Vermeer (retired C112 on his line, still the Cathedral's leader on Faith_Organizations); Tomas Renteria (writes as a teen, row born 2007; the open Renteria family ages); Calvin Turner, Victor Alize, Luca Petrov (children on the page, no count ever on the row — how many); the four work cases (Rick Walker and Enzo Walker: the row's job is newer than the page; Irene Fay, Yuki Ji: the page goes past the row).

**Two of the 12 were wrong (builder 2026-12-05: "Ernesto Quintero is not from Oakland , and Lucia polito is 80 now").** Corrected on the live sheet and read back 2/2 (`applyPageFixes2.js`): Quintero OrginCity back to Pennsylvania; Polito BirthYear 1962 (80 in 2042; the Jan 19 value). The mistake: an earlier row value was taken as the one the memory was written against, without asking which was true — the Jan / Aug "Oakland" was the early default every player carried, and the Aug 1977 was a later shift. An older cell is not truer for being older; the builder's word decides identity facts. Quintero's "I grew up in West Oakland" stays on his page as his own words.

**Lucia Polito restored (builder 2026-12-05: "restore hers back and the others seem fine").** BirthYear back to 1987 (her value before this session), read back 1/1 (`applyPageFixes3.js`). Her only line — "you don't live sixty-four years in Fruitvale…" (07-23 interview answer) — is a figure of speech, not a fact about her age; years lived in a place say nothing about a birth year. Net change to her row today: none. The other eleven stand.

**Builder 2026-12-05: "Antoine did the engine retire him ? / Tomas is a teenager / Add the children counts to their row / Leave 4 work cases alone".**
- Child counts written, read back 3/3 (`applyPageFixes4.js`), each the fewest the citizen's own words allow: Luca Petrov 1 ("my son's voice on the phone"), Victor Alize 2 ("the kids are keeping us busy"), Calvin Turner 1 ("my grandkids").
- Antoine Vermeer: yes, the engine retired him — his line "C112 — [Retirement] announced their retirement after a long career" is one of `checkRetirement_`'s three sentences (generationalEventsEngine.js ~:1392; born 1971). Row still Active; Faith_Organizations still lists "Bishop Antoine Vermeer" as the Cathedral's leader. Asked.
- Tomas Renteria a teenager: birth year not yet written — asked (his own 07-23 line, in sim year 2041: "almost old enough to drive").
- Work cases left alone.
- Tomas Renteria BirthYear 2007 → 2026 (builder: "Ok to set 2026"), read back 1/1 (`applyPageFixes5.js`).
- Faith leader succession, read at the line: no engine path writes Faith_Organizations.Leader / LeaderPOPID — only hand-run setup scripts (`scripts/integrateFaithLeaders.js`, `scripts/applyFaithCanonSubsP3.js`). A retirement fires `triggerRetirementCascade_` (generationalEventsEngine.js): a 30% chance of a "power-vacuum" arc ("<name>'s retirement leaves a void in leadership"), no successor named, no sheet write. Retirement and death both reach faith leaders (only the CIV flag excludes). So a retired or dead leader stays the house's leader.
- Antoine Vermeer Status → Retired (builder: "Yes"), read back 1/1 (`applyPageFixes6.js`); the Cathedral keeps him as its named leader until succession exists. **engine.378 filed:** leadership succession for faith houses (who, when; whether businesses and offices share the gap — council seats already change hands through the civic engine).
- Owed in engine.377: the retirement event sets Status Retired (generationalEventsEngine.js retirement branch, as the death branch sets deceased) — sandbox after the C119 fire, then PROD.
