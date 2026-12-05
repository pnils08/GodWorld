# Group C (culture) — grok notes vs code/data, 2026-12-05
Buckets: (a) stored data the slice/packet drops, script fix · (a)* same, but withheld by a standing builder decision, so moving it is the builder's call · (b) shared sentence needs label/share count · (c) needs new engine data or numbers · (d) constrains a citizen's answer (no design) · (e) grok wrong/stale.
Read-only. Local data: output/beats C118, output/cron-compare, output/carry_forward_c11[78].json. Packet code is scripts/livedExperiencePacket.js (+V2), not lib/. Nia/undockedShowRecord line numbers are working tree (other terminal's uncommitted pipeline.129 diff).

## Premise (touches all four desks)
Grok treats `packet.known` as what the interviewee knows. As a CODE PATH (no prompt is on disk; the wake readers hit live sheets) it is not:
- cron-desk-run.js:545-556 builds `ownWake` for seat-file interviews; every grok-cited run has it (C117 Kai asks.json, mtime Nov 27; C118 Sharon/Celeste/Nia asks, Dec 4 13:15-13:18). Code dates: wakeForInterview c4260bb48 (Nov 25), before both.
- citizenVoice.js:359-382 on an own-wake run: `system = woke.system`, `user = woke.user` (the question under a day-part frame); the PACKET_JSON ask is not sent. newsroomInterviewContract.js:146-148 trims `known` but it is unused there.
- The wake prompt (lib/citizenWakePrompt.js:89-100) carries family (loadFamily: spouse/children/parents/roof-sharers), own record (renderOwnRecord, wakePerception.js:834-861: income, savings, rent, household income), bonds, co-residents, page memory, show block. The whole-week block is pipeline.124, LIVE Dec 4 15:29, AFTER those runs; they had the life tail.
- Does not guarantee grounding: Maren (ledger: psychotherapist) answered as retired and denied her own game-off line; Kaila dated a C118 line "weeks back".
- Grounded on rows: Mei (Celo ChildrenIds POP-01007), household HH-0084-461 (3 members, rent 2,956, income 171,500). Not on any row: Celo's "wife" (SpouseId blank, household member Xing Patel is ledger-male), "free pass", A's on screens; Maren's husband (SpouseId blank, HH-0084-317 lists only her). Ruling of 12-04 applies; not flagged.
- Real interview-side gaps: employer never rendered (identityLine, wakePerception.js:304-313 prints occupation; `employerBizId` on pool entry :760 unused) and shared-line share counts. Both lib/ (shared with the 24/7 cron) = heavier job, marked.
- Place cards must ride inside `person.profile` (kept as FACT "profile for POP", livedExperiencePacket.js:932) or in a fact whose text names the citizen. Profile is clipped at 300 (livedExperiencePacket.js:403,:517); today's max is 255, so any lengthening needs a budget.

## ARTS
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Kai angle returned no JSON, no C118 piece | fact | fanout-2026-12-04.angle.results.json `ok:false` | angle stage, out of group |
| Fame card on the named person | e (done) | arts:57-62; C117 known[0]=fame card | - |
| Show card role and citizen job (Obi, Webb) | e (done) | arts:58 card role, :64 ledger role + "on the culture record" | - |
| Two-line cap drops Marin #3, Jade meal, Mei line | a | arts:29,:44; rows verified | arts constant (reporter side only) |
| Shared lines: art-walk 5, tickets 4, catch 80, coffee 40 | b | verified; `grain` can't carry it: art-walk/coffee rows have none, tickets row is `grain:citizen` yet 4 share | S2 |
| Place on the person who was there (Shawn dinner BIZ-00064, Dyami BIZ-00179, Charolette BIZ-00211) | a | PlaceId filled on those rows; PlaceId on 490/3490 C118 rows; arts:43-44 reads EventText only | S4 |
| Headcount+pay for Night Walk Records, 19th St Gallery, Art Walk Cafe | a | on seeds d40ef461 / dfd2ff93; Business_Ledger 6/53,000, 9/55,000, 30/48,000; seedRecord.js:64,:66 prints names only | S3. Seed businesses are the hood's, not who was there (seedRecord.js:17-18) |
| Seed people (plumber, game-off) lead artists | b label | seedRecord.js:83-95 | S3 label |
| ...the draw itself is a same-hood fill, one line each | c | buildContractSeeds.js:86,:369-381,:778 | engine, builder's 07-06 ruling |
| Workplace on the figure | a | EmployerBizId: Marin = BIZ-00015 Oakland Hospital (card: Musician); Jade, Mei, Shawn, Dyami, Charolette SELF_EMPLOYED (print nothing, not a gap) | S1 |
| Vinnie's sports row off the list | e (design) | arts:28,:47,:75 | - |
| "Do not ask for a crowd/stage/greyhound/street" | d | ask says "waterfront or up on 23rd" | none |

## LIFESTYLE
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Prior-night lines labelled `C118 evening` | b | lifestyle:53,:88; carry_forward_c117 PREV_EVENING_JSON (Estuary Oyster House, New Bloom...) is their source | label at :88 (S5) |
| Hotspots/safety/traffic absent from slice | a | in output/carry_forward_c117.json | lifestyle one-desk |
| Snapshot keeps 3 TV/2 movies; texture 7/5 | c | finalizeCycleState.js:452-453 | substrate |
| Two volumes (texture 6, snapshot 10); buzz line at >=7 | c | buildNightLife.js:298 vs cityEveningSystems.js:261; finalizeCycleState.js:408; generateCitizensEvents.js ~2152 | substrate |
| Named room ranked under mood; cap 30 cuts it | a | lifestyle:32,:33,:86-88. From the slice json: 29 evening people = 17 nightlife (16 name no room) + 7 cityEventAttend + 4 crowd + 1 watchedSports; no dinedOut/nightOut/sawFamous/watched person; `cityEvent` (night market) not in the rank at all | lifestyle one-desk; rank by `place:`/`biz:` tag |
| Celo's brewery card (11, 48,000, 724,579, 6.43%) | a | BIZ-00196, place tag on the row | S4 |
| Loss sentences name no club (13 / 8 rows) | b | counts verified (+3 "early and stewed") | S2 |
| ...keep the game on the feed's game | a | Oakland_Sports_Feed C118: 3 Oaks game-results in output/beats | lifestyle one-desk |
| ...playoff sentence in a non-playoff week | c | pool text, generateCitizensEvents.js ~2728 | substrate |
| Seed #1 matches on "nightlife" in the coverage tally | a | seedRecord.js:31; seed 633fd806 | Sharon route regex |
| Market/clinic "spotted at" seeds are not the night | a | seedRecord.js:31 | same |
| Page-write failures (AW466/AW68) | fact | sharon packet.json | page writer |
| "Do not ask for a screen/wife/playoff/bar" | d | | none |

## TRENDS
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| 62 lines / 32 wordings / 19 hoods / 22,19,10,10,1 / 0 place | fact; empty place = design | LifeHistory C118 Undocked-Audience | - |
| Share count + grain on audience lines | b | grain on all 62 (city 45, citizen 17); credits line 5 sharers, Helena's 2, Brianna's 3; existing counter trends:185-196 only prints >=5 and top 12 (all >=16) so it never shows them | S2; consumer trends:175 |
| Slot name on the person it names (David Okonkwo POP-00957) | a | name unique; WithPopId empty on all 62 (writing the slot POPID = engine c) | S6 |
| Manfred "stays a name until a row says who" | e | First=='Manfred' is unique: POP-00028 Manfred Owens, "Booky", Jack London. Whether undockedEclPool.js:114 means him is unconfirmed | S6 |
| Title needs its watcher | a | C118 rows evening:watched 16 / watchedSports 5 (New Bloom 5, Bay Area Alert 4, Oakland Sports Tonight 5); header trends:22-23 "no row says who watched" is stale; titles are C117's slate | trends one-desk + S5 |
| Hood move = adults + students | a | trends:137,:143; Piedmont +15/+3, Downtown/Temescal/East Oakland +11; Seniors/Sick/Unemployed on same rows | trends one-desk |
| One gained mention (Duval) | e (done) | trends:106 | - |
| Seeds should not lead the audience | a* | seedRecord.js:32; builder 11-27 "They go to their slice" | builder |
| Page counts beside words | a* | pulse_c118.json holds counts; buildPulseSlice.js:23 "words, never counts" | builder |
| Quotes build bar/block party/port | d | | none |

## UNDOCKED (overlap with pipeline.125/.129: note only)
| claim / proposal | bkt | evidence | seam |
|---|---|---|---|
| Night fact: route, ore, five fights, even; no won/lost | fact | feed e2; archive events 5, kills 0, deaths 0; undockedShowRecord.js:120-121 | - |
| Hand the reporter the night's windowed log | a* | withheld on purpose: buildNiaSlice.js:20-23, undockedShowRecord.js ~176 ("no captain's log") | builder |
| Mast belongs to Monday; Wed `unwindowed` holds it | e (record already right) | Dec 3 archive: entries = Wed log, unwindowed = Nov 30 mast; captainsLog reads entries only (:153-160); nightLine labels each night with its own log. Conflation is at answer/article. Trevor's piece is now only in prior-1796343843413.md | - |
| Board line should carry his own row | a, OVERLAP | standingsNote leader only (buildNiaSlice.js:99-107); standings.json has his row; weekFact = pipeline.129 Task 3 | engine-sheet |
| His off-show week (tape, empty kitchen) | a* | lines verified (POP-01224 C118); Nia reads feed pack only (buildNiaSlice.js:6-10) | builder |
| One draft slot per cycle | fact, OVERLAP | current story = Mason Thursday | cron-desk-run write stem |

## Cross-desk seams (all in scripts/)
- S1 `K.personFromProfile`/`person` (beatSliceKit.js:172-184): `business` param exists (safety/transit fill it from Employment_Roster); personFromProfile never does. EmployerBizId on 886/1084 snapshot rows (74 UNTRACKED, 124 blank). Business_Ledger (292 rows, output/beats) is absent from arts:22, lifestyle:25, trends:39 tabs. Arts+lifestyle+trends; 20 builders call it, so widest blast radius.
- S2 Shared-line counter. Only trends:185-196 has one. Needed at arts:44/64/68, lifestyle:56/88, trends:175/182/195. Normalise " near ..." (trends:187) and name slots via WithPopId (80/80 catch rows have it). Arts+lifestyle+trends.
- S3 seedRecord.seedText/leadWithSeeds (seedRecord.js:60-98): business headcount/pay join, hood-draw label (:89), route regexes :29/:31/:32. Arts+lifestyle+trends (14 routes).
- S4 Life-line reader: every desk reads `EventText` only (arts:43-44, lifestyle:51-60, trends:167). PlaceId, WithPopId, `place:`/`biz:`, grain dropped. One helper returning {text, placeId, withPopId, grain, shareCount} plus a Business_Ledger join beside rosterAtSectors (beatSliceKit.js:109-119) serves all three.
- S5 prevEvening rows are the C117 night, shown as "C118 evening" (lifestyle:88) / "this cycle" (trends:195). carry_forward_c{N-1}.json has the matching names. Lifestyle+trends.
- S6 Name-in-line -> ledger resolver (lifestyle:71-72 ad hoc; trends needs it). 6 duplicate names in 1084 rows: refuse ambiguity.
- The `add()` closures are copies (arts:36-42, lifestyle:75-81, trends:149-156); one kit helper makes S1/S2/S4 a single edit.

## Broken claims (e)
1. Premise above (ownWake, not `known`; whole-week came after the runs).
2. Arts: "cultural activity" on 17 rows; actual 14.
3. Trends: pulse counts 74/37/38/15/26; pulse_c118.json now 76/44/40/15/28.
4. Fame card, both roles, "say one gained mention": already on the slice.
5. Lifestyle "mood lines fill the cap": 7 named city events and the brewery line are in.
6. Manfred has a ledger row (above).
7. Engine cites drifted ~17 lines (previousEveningPool_ :2079; energy ~2152; vibe ~2165; loss ~2728); content right. Undocked "Victor once / four of five marked / no week key" was true Dec 4; feed now 6 events, weekly-c118 filed.

## Weather (classify only)
Not all (c). Verified: Cycle_Weather C111-C118 mild/clear/breeze 48-60F, no alerts; WeatherZone 22 hoods/10 zones; `neighborhoodWeather` never reaches recordCycleWeather.js (11 columns, :89-102); world_summary_c118 line 3 holds wind/front/humidity/visibility.
- (c): per-hood sky record, 2042 climate numbers, persisting humidity/wind/front columns (engine substrate; builder's numbers).
- (a): buildEnvironmentSlice.js:29,:86-90 keyword filter pulls non-weather lines. C118: 49 rows match, incl. "case of something cold on the porch", "board like weather", a `source:neighborhood` fog line in a clear week. Script fix, no new data.
- (a, tiny): read the world_summary header's extra city fields (grok: not this finding).
- (d), (e): none.
