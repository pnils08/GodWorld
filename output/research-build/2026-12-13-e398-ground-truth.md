# engine.398 — crime victim path: ground truth (2026-12-13)

Read-only map. Trees: **[both]** = file identical on main and e400 (chaosCarsEngine.js, chaosCarsConfig.js, citizenDialMap.js, citizenMemory.js, applyInitiativeImplementationEffects.js, generationalWealthEngine.js, generationalEventsEngine.js, careVisitEngine.js, careVisitConfig.js, runNeighborhoodEngine.js, generateCitizensEvents.js, applyCityDynamics.js, engine94SheetContract.js, worldEventsEngine.js, applyGameNightMoments.js, citizenScandal.js, runCareerEngine.js, cycleModes.js). **[e400]** = line numbers from /root/GodWorld-e400 (careJusticeService.js, updateCrimeMetrics.js, runConductEngine.js, godWorldEngine2.js, buildCyclePacket.js differ from main). engine.400 (kinds, crimeAddCitizenIncident_) is **not on PROD** (no DEPLOY_HISTORY entry).
Data vintage: C110–C119 ran on pre-engine.395 code (C119 log startedAt 2026-12-06T21:46Z; engine.395 PROD stage 116 = 2026-12-10; engine.404 stage 131 = 2026-12-12). So no recorded hit has used a line-library line or the `chaosOutcome:` tag yet; every recorded named call reads the fallback text ("Cop car: helped by police.").

## 1. Named police calls, end to end

| # | Fact | Source |
|---|---|---|
| G1 | Phase 4 order: `Phase4-CareJusticeDemand` (runCareJusticeDemand_) then `Phase4-ChaosCars` (runChaosCarsEngine_). | godWorldEngine2.js:713-714 and :2446-2447 [e400] |
| G2 | S.careJusticeDemand.hoods[h]: charges = Crime_Metrics incidentCount (whole number), clearance, judicialIntakes (arrest carry), sick, hospitalIntakes, oari*, careVisits, kindShares (engine.400), trackedResidents, tablePopulation, ratePopulation, trackedShare. | careJusticeService.js:279-329 [e400] |
| G3 | tablePopulation = Students+Adults+Seniors (Neighborhood_Demographics); ratePopulation = tablePopulation / Σtable × S.worldPopulation.totalPopulation; trackedShare = trackedResidents / ratePopulation. | careJusticeService.js:235-238, :313, :327 [e400] |
| G4 | trackedResidents = ledger rows by Neighborhood, excluding Status deceased / inactive / traded / pending / detained (careJusticeResidentIndex_). No Tier, ClockMode or age exclusion. In-care statuses (hospitalized, critical, injured…) are NOT excluded. | careJusticeService.js:158-187 [e400] |
| G5 | careJusticeExposureDial read from World_Config; missing → throw; must be finite ≥0. Stored as demand.exposureDial. | careJusticeService.js:209-216, :261 [e400] |
| G6 | Vehicles with `namedCallsField` (cop_car 'charges', ambulance 'hospitalIntakes', oari_van 'oariEligible') have their citizen scope removed from the random 3–15 event loop; all their citizen hits come from the named pass. | chaosCarsConfig.js:179, :206, :223; chaosCarsEngine.js:157-169 [both] |
| G7 | Named pass, per vehicle, per hood (sorted): n = record[field]; p = trackedShare × exposureDial (throws if p>1); k = chaosBinomial_(rng, n, p) — exactly one rng draw per hood even at n=0. | chaosCarsEngine.js:987-1019, :964-985 [both] |
| G8 | Each of the k hits picks a resident uniformly from the hood's index **with replacement** (same person can be hit twice a week), then runChaosEvent_(…'citizen'…). Log line `careJusticeNamed C<n> <vehicle> dial= calls= expected= named= [hood:POPID]`. | chaosCarsEngine.js:1021-1033 [both] |
| G9 | Outcome roll: weighted over citizen-tagged outcomes; age gates — ticket / pulled_over_warning ≥16, arrested not minor. cop_car weights: ticket 0.40 [Setback], pulled_over_warning 0.20 [Friction], helped_by_police 0.25 [Recovering], arrested 0.15 [Transgression-Serious]. `role` field: ticket victim, warning subject, helped victim, arrested agent. | chaosCarsEngine.js:191-220; chaosCarsConfig.js:177-185 [both] |
| G10 | `role` has no engine reader: config doc calls it "Documentation of intent; the actual dial is the lifeHistoryTag→DIAL_MAP delta"; untruncated grep of `.role` across phase* utilities scripts lib dashboard finds no reader of an outcome's role (only unrelated role fields, e.g. lib/nextChapter.js:189). | chaosCarsConfig.js:122-123; grep [both] |
| G11 | Text: fallback `chaosEventText_` = "<displayName>: <outcome with spaces>."; for citizen scope replaced by an Event_Content_Ledger urn pick from pool `chaos.<vehicle>.<outcome>` when the pool has lines. | chaosCarsEngine.js:1249-1254, :829, :70-78 [both] |
| G12 | writeCitizenEvent_: appends `<stamp> — [<tag>] <text>` to the LifeHistory cell; LastUpdated; ledger dirty; one LifeHistory_Log append intent `[stamp, POPID, name, "<tag>|chaos_cars|<vehicle>|chaosOutcome:<outcome>[|chaos:wary/trauma]", text, hood, cycle]`. | chaosCarsEngine.js:492-516, :546-548, :648-668 [both] |
| G13 | Dial effect = DIAL_MAP[tag]: Setback composure −5, Friction −2, Recovering **+2**, Transgression-Serious integrity −8 composure −2. | citizenDialMap.js:135, :213, :150, :157 [both] |
| G14 | Every chaos citizen hit also accrues DialState chaosExposure (accrueChaos_, severity low=1/high=2); count ≥2 → one-time "wary" (composure −4, openness −2); count ≥3 with a high → "traumatized" (composure −8, openness −4). | chaosCarsEngine.js:558-566; citizenMemory.js:347-374 [both] |
| G15 | Ticket money: cityFine_(Income,'ticket') = min(Income×fineRateTicket, fineCapTicket), skipped for GAME clock and under-18; charged by cityChargeNetWorth_; second line `[Money] the ticket cost $N[ — … borrowed to cover it]`; posted to City_Treasury as TICKETS revenue. | chaosCarsEngine.js:98-112, :530-545 [both]; applyInitiativeImplementationEffects.js:1410-1441, :1453-1470 [both] |
| G16 | Ticket or Transgression-* hit records a scandal fact (noteScandalFact_ 'setback'); mail-truck Setback explicitly does not. | chaosCarsEngine.js:518-523 [both] |
| G17 | Arrest: story hook CITIZEN_ARRESTED (severity 6, SAFETY); judicial receipt (intakeType arrest, sourceSystem 'patrol', chargeGravity from tag) unless citizen is in a health state; Status → detained, StatusStartCycle = cycle (not for GAME clock / health state / deceased). | chaosCarsEngine.js:617-639, :881-894 [both] |
| G18 | Ripple (story seed) only for CHAOS_RIPPLE_OUTCOMES: medical_emergency, workplace_accident, arrested, substance_intervention, deescalated, mail_theft_reported. Ticket / warning / helped_by_police make no ripple, hook, receipt or Status change. | chaosCarsEngine.js:33-42, :910-926 [both] |
| G19 | Chaos_Cars row per hit (source of truth) + S.chaosCarsEvents; Tier-1 + high severity flags tier1ChaosEvents. | chaosCarsEngine.js:839-880 [both] |
| G20 | World_Config live (read 2026-12-13): careJusticeExposureDial 1; careJusticeAdmitPerSick 0.02; careJusticeOariEligibleShare 0.25; fineRateTicket 0.005; fineCapTicket 500; fineRateMinor 0.05 / cap 5000; fineRateSerious 0.1 / cap 25000; fineRateGrave 0.25; transitChaosWeight 0.5; chaosShipChancePerCycle 0.18; illnessFallbackRate 0.05; dialHoodCrimeBar 1.45 (multiple of the city median CrimeIndex; G36). careVisitPerResident absent on the tab (self-armed at fire open, seed 0.001). | live World_Config via lib/sheets read; engine94SheetContract.js:1006-1008, godWorldEngine2.js:607 [e400] |

## 2. The helped-by-police and mail-theft lines (live Event_Content_Ledger, Active=yes, Tags source:chaos)

| # | Fact | Source |
|---|---|---|
| G21 | `chaos.cop_car.helped_by_police` (5): "locked themselves out after dark, and an officer stayed until the door opened and they were safe inside" / "got their wallet back at the desk and walked home with their shoulders down" / "asked for help at the corner and were walked to their building once the fear had left" / "stopped shaking when someone in uniform waited with them until they could stand on their own" / "sat under a warm awning while an officer called their family and stayed until the ride arrived". None names a crime; line 2 implies a lost-or-taken wallet; lines 3-4 describe fear/shaking with no stated cause. Tag Recovering (composure +2). | live ECL tab; chaosCarsConfig.js:183 |
| G22 | `chaos.mail_truck.mail_theft_reported` (5): "found the mailbox door bent back and the letter they needed already gone" / "reported the pried box and spent the day replacing papers that were no longer theirs" / "stood over a ripped envelope on the step and felt their trust in the slot go" / "picked torn scraps out of the hedge and realized the envelope they waited on was gone" / "came home to an open slot and nothing left inside where the week's mail should have been". All name a theft from the citizen's own mail. Tag Setback (composure −5); no money moves; ripple + scene pool `chaosScene.mail_truck.mail_theft_reported` (4 lines). | live ECL tab; chaosCarsConfig.js:268-269 |
| G23 | Live ECL sweep (victim/robbed/stolen/theft/burglar/break-in/mugg/assault/scam/fraud/wallet/injur/hurt/attack/pried): only the two pools above plus civicRole.safety.down "A resident in {hood} stopped them about break-ins on their street." and unrelated idioms. No pool exists for a citizen being robbed, burgled, assaulted or scammed. | live ECL tab (1,583 rows) |
| G24 | The draft doc differs from the live tab (e.g. helped_by_police line 5, mail theft lines 4-5). Live tab is authoritative. | docs/for-claude-review/2026-12-10-grok-chaos-lines.md:27-35, :127-135 |

## 3. Existing paths where a followed citizen is harmed or loses money involuntarily

| # | Path | Trigger / odds | Writes | Scales with hood crime? | Source |
|---|---|---|---|---|---|
| G25 | Named cop_car call | per hood Binomial(incidents, trackedShare×dial) | G12-G18 | **Yes** — n = incidentCount | chaosCarsEngine.js:987-1035 |
| G26 | Mail theft (mail truck) | loop: 3–15 events (mean 9); mail weight 1.0 of total loop weight 7.65 (cop .6, fire .8, amb .45, oari .5, insp .7, garbage 1.1, mail 1.0, ice .5, sweeper .8, pge .7, bart .5); citizen scope ½; pool weight 0.15 → 9 × 0.1307 × 0.5 × 0.15 ≈ **0.088/week**. Target uniform over all eligible ledger rows, no age gate. | Setback line, LifeHistory_Log, ripple + scene, Chaos_Cars row | **No** (pickCitizenTarget_ citywide uniform) | chaosCarsEngine.js:153-178, :298-335; chaosCarsConfig.js:262-269 |
| G27 | Lost package (mail truck) | same, weight 0.35 → ≈0.206/week | Setback line; no money | No | chaosCarsConfig.js:267 |
| G28 | Parking ticket (street sweeper) | sweeper .8/7.65 × ½ × .35/.60 (untagged beautification excluded) × 9 ≈ 0.27/week | Setback + fine via cityFine_ ticket | No | chaosCarsConfig.js:300-307; chaosCarsEngine.js:98 |
| G29 | Named ambulance | per hood Binomial(hospitalIntakes, trackedShare×dial); minor_injury .55 [Care-Visit, −2], medical_emergency .25 [Critical, −8 out −1, Status critical], workplace_accident .20 working only [Hospitalized, −6 out −1, Status hospitalized] | Status/StatusStartCycle/HealthCause, hospital receipt → S.hospitalEvents, CITIZEN_HOSPITALIZED hook, ripple | No (sick count) | chaosCarsConfig.js:204-215; chaosCarsEngine.js:576-616 |
| G30 | Health engine injury | checkHealthEvent_ chance scaled by hood Sick rate; moderate → 30% admit → 'injured' (if <60 and not 35% serious) with lines "was injured and is recovering under medical care" etc., cause "a fall at home / a workplace accident / a bicycle accident / an accident that required treatment" | Status injured, receipt intakeType injury sourceSystem health-engine | No | generationalEventsEngine.js:700-765, :1635-1640, :1545-1561 |
| G31 | Heat wave | salient heat_wave → 1-2 seniors 70+ hospitalized | Status, receipt | No | generationalEventsEngine.js:305-330 |
| G32 | Sports injury | feed row 'injury' → Status injured, receipt sourceSystem sports-feed | | No | applyGameNightMoments.js:365-398 |
| G33 | Small care visits (engine.404) | per hood Binomial(careVisits, trackedShare×dial), kinds migraine…splinter; no Status/receipt | Care-Visit line + log row | No | careVisitEngine.js:1-17, :142-150; careVisitConfig.js:19-30 |
| G34 | Money shock | per adult per week SHOCK_EXPENSE_P 0.004: $1,500–$8,000 out of NetWorth, else NetWorth 0 + DebtLevel +1; line `[Money-Composure-Down-S] an unplanned $N week — savings took the hit` (or -M borrowed) | NetWorth, DebtLevel, LifeHistory | No | generationalWealthEngine.js:274, :486-505 |
| G35 | Debt default, layoffs, school bill, property tax | default 1/debtDefaultCycles (live 12) at top debt; layoff via careerApplyLayoff_; private-school bill and tax-day property tax both via cityChargeNetWorth_ | NetWorth/Debt/Income | No | generationalWealthEngine.js:525-544, :2098-2101, :2259, :2288/:2359; runCareerEngine.js:698-705 |
| G36 | Hood crime pressure line | hood Neighborhood_Map crimeIndex ≥ hoodCrimeBar_ → one [Friction] line from PRESSURE_TEXT.hood (11 lines, watchfulness, no harm) | Friction −2 + outabout −1 | Yes — **CrimeIndex**, not incidentCount | runNeighborhoodEngine.js:701-709, :263; citizenDialMap.js:620-630 |
| G37 | Crime-carry texture | S.crimeByNeighborhood (prev-cycle crime spikes/waves) ≥1 → pool entries "took a different route home after the recent break-ins…", "swapped stories with a neighbor about what got taken up the block" | texture line, no dial tag | Yes — **S.crimeByNeighborhood** | generateCitizensEvents.js:2519-2530; applyCityDynamics.js:248-260 |
| G38 | World events "petty theft", "car break-in attempt", "porch piracy attempt" | Phase 4 domain SAFETY | hood/world record only; no POPID named | n/a | worldEventsEngine.js:116 |
| G39 | Scandal | facts from tickets/charges/casino losses; reputational line only; no NetWorth write | | No | citizenScandal.js:32-121 |
| G40 | Conduct (agent, not victim) | a citizen's own crime: line → kind (property/violent/disorder) incl. "got into a confrontation that left someone hurt" (violent) — the hurt party is unnamed | crimeAddCitizenIncident_ +1 to hood; clearance draw on ctx.rngFor salt | n/a | runConductEngine.js:61-80, :91-130 [e400] |

## 4. Tags a victim event could reuse; how a tag is registered

| # | Fact | Source |
|---|---|---|
| G41 | Existing negative tags: Setback (composure −5), Friction (−2), Strain (−1), Stumble (−2, drive −1), Care-Visit (−2), Health (−2), Hospitalized (−6, outabout −1), Critical (−8, outabout −1), Anxious/Frustrated (−3), Angry (−4, warmth −2), TrustGuarded (warmth −1). | citizenDialMap.js:128-135, :187-191, :213-216, :266 |
| G42 | Graded form `<Kind>-<Dial>-<Up|Down>-<S|M|L>` moves one dial ±1/±2/±4 with no DIAL_MAP entry (e.g. `Money-Composure-Down-S` used by the money loop). | citizenDialMap.js:357-375; generationalWealthEngine.js:499 |
| G43 | Bare `[Money]` has no DIAL_MAP key; it routes by CONTENT_RULES text; run: `nudgesForEvent_('Money',1,'the ticket cost $436')` → `{}` (moves nothing); `nudgesForEvent_('Setback',1,…)` → `{composure:-5}`. | citizenDialMap.js:312-345, :414-440; node run |
| G44 | A chaos outcome's `lifeHistoryTag` must be a literal DIAL_MAP key or validateAllChaosConfigs_ throws at load — a graded tag would fail there. | chaosCarsConfig.js:484-492 |
| G45 | Registration recipe (Care-Visit precedent, engine.404) — every non-output file naming the tag: DIAL_MAP key utilities/citizenDialMap.js:129-132; utilities/compressLifeHistory.js; emitters utilities/chaosCarsConfig.js:210, phase05-citizens/careVisitEngine.js:20; readers world-view/build.js:33-35, scripts/beatSliceKit.js:1087-1093; tests scripts/chaosCarsCitizenDial.test.js:214-219, careVisitEngine.test.js, careVisitReaders.test.js, worldViewCardLead.test.js; docs TAG_REGISTRY.md:44, ENGINE_COUPLING_MAP.md, SHEETS_MANIFEST.md (+ plan/deploy notes). | `grep -rln "Care-Visit"` excl. output/, archive/, .claude/ |
| G46 | LifeHistory_Log EventTag carries provenance after the tag (`|chaos_cars|<vehicle>|chaosOutcome:<o>`); readers parse the outcome from the tag, not the text. | chaosCarsEngine.js:652-654 |

## 5. Money

| # | Fact | Source |
|---|---|---|
| G47 | Ledger money columns: Income, NetWorth, SavingsRate, DebtLevel (0–6), WealthLevel, InheritanceReceived. No cash/savings column separate from NetWorth. | output/simulation_ledger_snapshot.jsonl keys |
| G48 | cityChargeNetWorth_(row,iNW,iDebt,amount): NetWorth ≥ amount → subtract; else NetWorth 0 and DebtLevel +1 (cap 6); blank NetWorth stays blank; unreadable → null. Returns {paid, borrowed}. No treasury side effect. | applyInitiativeImplementationEffects.js:1427-1441 |
| G49 | cityFine_(income, level, cfg) sizes by World_Config rate×Income with cap; levels ticket/minor/serious/grave only (unknown level throws). | applyInitiativeImplementationEffects.js:1410-1421 |
| G50 | Precedent for money leaving a citizen with no treasury row: private-school bill. Treasury post is a separate call (postTreasuryRevenue_). | generationalWealthEngine.js:2098-2101; applyInitiativeImplementationEffects.js:1453 |

## 6. Injury → hospital

| # | Fact | Source |
|---|---|---|
| G51 | Receipt shape: {popId,name,neighborhood,cause,from,to,cycle,priorStatus,kind:'intake',intakeType,sourceSystem,sourceEventId} pushed to S.hospitalEvents; Phase 10 persistHospitalLedger_ writes Hospital_Ledger; intake needs SourceEventId; intakeType ∈ injury / illness / heat / mental-health-crisis / substance-treatment / unclassified (else throw). sourceSystem is free text (no enumeration found). | chaosCarsEngine.js:602-610; buildCyclePacket.js:832-840, :865-935 [e400] |
| G52 | Health statuses in use: active, hospitalized, critical, recovering, injured, serious-condition, deceased. Chaos admits only from ''/active/recovering/retired. | generationalEventsEngine.js:97-125; chaosCarsEngine.js:590 |
| G53 | HEALTH_TRANSITIONS: injured → active .50–.85 / hospitalized .05; hospitalized → critical .10–.20; critical → deceased .40–.60. The chaos no-death floor checks outcome words only, so a Critical or injured admission can still end in death through the lifecycle. | generationalEventsEngine.js:106-125; chaosCarsConfig.js:36-71 |
| G54 | Care_Justice_Census rows carry per-hood hospital IntakeType injury. C119: 2 tracked injury intakes = the two Hospital_Ledger rows H-C119-POP-01223 / H-C119-POP-01024, "injured playing for the Oaks", SourceSystem sports-feed. The C119 ambulance minor_injury hits filed no receipt (only medical_emergency / workplace_accident do, chaosCarsEngine.js:582-583). | output/beats/Care_Justice_Census.jsonl; output/beats/Hospital_Ledger.jsonl |

## 7. Numbers (C119, engine's own Phase 4 log; city pop 410,451 from World_Population)

| # | Fact | Source |
|---|---|---|
| G55 | Followed eligible residents C119 = 1,084 (log) vs 1,085 on the post-cycle snapshot; 410,451/1,084 = 1 in 379. The "~1:448" figure is a code comment. | execution_log_c119.txt:271 + careJusticeDemand lines; engine94SheetContract.js:221 |
| G56 | Σ incidents (charges) C119 = 134; Σ tablePopulation 44,781. Crime_Metrics IncidentCount = charges in every hood. | log; output/beats/Crime_Metrics.jsonl |

Per hood (Inc = IncidentCount; trk log / snapshot; share = trackedShare; kind shares = Property/Violent/Qol level ÷ sum; E = Inc × share × dial 1):

| Hood | Inc | trk log/snap | ratePop | share | p/v/d share | E | E_p | E_v | E_d |
|---|---|---|---|---|---|---|---|---|---|
| Adams Point | 9 | 13/13 | 22,496 | .000578 | .369/.221/.410 | .0052 | .0019 | .0012 | .0021 |
| Baylight District | 2 | 12/12 | 4,847 | .002476 | .333/.260/.407 | .0050 | .0016 | .0013 | .0020 |
| Brooklyn | 6 | 12/12 | 20,053 | .000598 | .346/.256/.397 | .0036 | .0012 | .0009 | .0014 |
| Chinatown | 6 | 67/67 | 20,551 | .003260 | .360/.239/.400 | .0196 | .0070 | .0047 | .0078 |
| Dimond | 6 | 13/13 | 20,302 | .000640 | .363/.245/.392 | .0038 | .0014 | .0009 | .0015 |
| Downtown | 8 | 87/88 | 25,961 | .003351 | .366/.208/.426 | .0268 | .0098 | .0056 | .0114 |
| East Oakland | 9 | 17/16 | 22,108 | .000769 | .342/.280/.378 | .0069 | .0024 | .0019 | .0026 |
| Eastlake | 5 | 12/12 | 21,159 | .000567 | .360/.239/.400 | .0028 | .0010 | .0007 | .0011 |
| Fruitvale | 6 | 107/106 | 21,814 | .004905 | .342/.269/.389 | .0294 | .0101 | .0079 | .0115 |
| Glenview | 7 | 12/12 | 20,634 | .000582 | .355/.256/.389 | .0041 | .0014 | .0010 | .0016 |
| Grand Lake | 6 | 13/13 | 21,832 | .000595 | .359/.240/.401 | .0036 | .0013 | .0009 | .0014 |
| Ivy Hill | 6 | 12/12 | 19,620 | .000612 | .360/.242/.398 | .0037 | .0013 | .0009 | .0015 |
| Jack London | 9 | 69/70 | 24,108 | .002862 | .375/.194/.431 | .0258 | .0097 | .0050 | .0111 |
| KONO | 2 | 25/25 | 5,087 | .004914 | .370/.221/.408 | .0098 | .0036 | .0022 | .0040 |
| Lake Merritt | 2 | 103/103 | 5,677 | .018144 | .360/.219/.421 | .0363 | .0131 | .0079 | .0153 |
| Laurel | 7 | 56/56 | 20,616 | .002716 | .360/.239/.400 | .0190 | .0068 | .0046 | .0076 |
| Piedmont Ave | 5 | 76/78 | 20,846 | .003646 | .351/.236/.413 | .0182 | .0064 | .0043 | .0075 |
| Rockridge | 5 | 85/86 | 20,542 | .004138 | .358/.229/.413 | .0207 | .0074 | .0047 | .0086 |
| San Antonio | 7 | 12/12 | 20,809 | .000577 | .362/.254/.385 | .0040 | .0015 | .0010 | .0016 |
| Temescal | 10 | 59/57 | 25,656 | .002300 | .395/.208/.397 | .0230 | .0091 | .0048 | .0091 |
| Uptown | 3 | 84/84 | 5,889 | .014264 | .364/.218/.418 | .0428 | .0156 | .0093 | .0179 |
| West Oakland | 8 | 138/138 | 22,081 | .006250 | .345/.253/.402 | .0500 | .0172 | .0127 | .0201 |

| # | Fact | Source |
|---|---|---|
| G57 | Σ E = **0.364 victims/week** citywide (property 0.131, violent 0.084, disorder 0.149) ≈ 18.9/year (6.8 / 4.4 / 7.7). Identical to the engine's own C119 cop_car `expected=0.3640886624713781` — a victim draw on the same Binomial is the same size as today's named police calls. | arithmetic above; execution_log_c119.txt |
| G58 | Per followed person the weekly chance is incidents/ratePopulation, independent of how many are followed: Uptown highest 0.000509 (1 in ~1,963 weeks), Eastlake lowest 0.000236 (1 in ~4,232). Big-ledger hoods dominate the count because they hold the followed people, not because they have more crime. | arithmetic (Inc ÷ ratePop) |
| G59 | Named police calls C110–C119 (logs): cop_car named 1,0,0,0,0,0,2,0,1,0 = **4 observed** vs Σ expected 4.64 (0.482,0.444,0.423,0.468,0.637,0.468,0.471,0.481,0.401,0.364). Outcomes (Chaos_Cars tab): helped_by_police C110 (POP-00518), ticket C116 ($436) and C118 ($500), warning C116. ambulance named: 2 (C119, minor_injury); oari: 0. Tracked arrests C110–C119: 0 (Care_Justice_Census judicial TrackedIntakes). | output/execution_log_c11{0..9}.txt; live Chaos_Cars; Care_Justice_Census.jsonl |
| G60 | Other chaos citizen hits C110–C119 (live Chaos_Cars): mail_theft_reported 2 (C110, C112), lost_package 1, vital_document 4, parking_ticket 5, bart 2. | live Chaos_Cars tab |
| G61 | In e400 each hood's whole kind counts are on S.crimeMetrics.byNeighborhood[h].kinds (and reportedKinds); demand.hoods[h] carries only kindShares. Kinds sum to incidentCount; the split adds no incident. | updateCrimeMetrics.js:863-869, :520-549 [e400]; careJusticeService.js:325 [e400] |

## 8. Phase placement

| # | Fact | Source |
|---|---|---|
| G62 | Entry points: runWorldCycleLocked_ (godWorldEngine2.js:575; phases :696-979) and runCyclePhases_ (:2377; phases :2429-2690). Same order in both. [e400] | godWorldEngine2.js |
| G63 | Order: Phase3-Crime :700/:2433 → Phase4-CareJusticeDemand :713/:2446 → Phase4-ChaosCars :714/:2447 → … Phase5-Conduct :752/:2485 (e400: conduct adds citizen incidents to hood counts and demand.charges after Phase 4) → … Phase5-GenerationalWealth :775 → Phase5-CareVisits :780/:2513 (last in Phase 5) → … Phase10-Hooks :945, CareJusticeCensus :950, CommitLedger :969, ExecuteIntents :979 (/:2669,:2673,:2688,:2690). | godWorldEngine2.js [e400] |
| G64 | rng discipline: any new ctx.rng draw shifts every later draw. Precedents: careVisit sits last in Phase 5 and takes no draw at dial 0; conduct's clearance uses `ctx.rngFor(salt)` (a separate seeded stream). | careVisitEngine.js:1-17, :76-77; runConductEngine.js:124-125 [e400]; cycleModes.js:209 |
| G65 | Reads a victim draw would need, all present after Phase 4: S.careJusticeDemand.hoods[h].{charges, trackedShare}, demand.exposureDial, careJusticeResidentIndex_(ctx), S.crimeMetrics.byNeighborhood[h].kinds (e400), ctx.ledger rows. Writes available: ledger cells (LifeHistory, NetWorth/DebtLevel, Status), queueAppendIntent_ LifeHistory_Log, S.hospitalEvents, S.storyHooks, recordRipple_. | sections 1, 5, 6 |
| G66 | Placed after Phase5-Conduct it would see incidents including followed citizens' own crimes (e400); placed in Phase 4 it sees Phase 3's count only. | G63; updateCrimeMetrics.js:562-620 [e400] |

## Design options seen in the code (options only)

- **O1 Separate victim pass** on the named-pass shape: per hood Binomial(incidents or one kind's count, trackedShare × a World_Config dial), own outcome table and pools. Adds roughly as many events as today's named police calls at an equal dial (G57).
- **O2 Re-cast inside the existing cop_car named pass**: give helped_by_police (or a new cop_car outcome) victim meaning; no new draw count, but tied to the police-call share (0.25 × 0.364 ≈ 0.09/week) and to the cop_car age gates.
- **O3 Per-kind draw** from S.crimeMetrics.byNeighborhood[h].kinds (e400) so property / violent / disorder each carry their own outcome (money loss / injury / nuisance). Depends on engine.400 reaching PROD.
- **O4 Make mail theft crime-aware**: weight the mail truck's citizen pick by hood incidents or property kind instead of uniform (G26).
- **O5 Consequence primitives already built**: property loss via cityChargeNetWorth_ (G48; sizing via an existing fine level or a new dial); injury via a hospital receipt intakeType 'injury' and Status injured (G51-G53); story via recordRipple_ / storyHooks; dial via an existing tag (Setback etc.) or a new DIAL_MAP key (G44-G45).
- **O6 Counting**: a victim of an already-counted incident adds nothing to the hood count (crimeAddCitizenIncident_ is for the offender's own crime, G40/G61).
- **O7 rng placement**: last in Phase 5 like careVisit, or a salted ctx.rngFor stream like conduct, to keep existing draws unchanged (G64).

## UNVERIFIED

- U1 Health-engine base chance before the Sick-rate scaling (checkHealthEvent_ body around generationalEventsEngine.js:1520-1561) not fully read; G30 odds are qualitative.
- U2 Mail/sweeper rates (G26-G28) assume bart weight 0.5; it doubles when transitStaffingGovernor=1 and crew maintenance=0 (chaosCarsEngine.js:256-265) — not checked per week.
- U3 Chaos_Cars tab holds only C100–C119 (202 rows); whether older rows were rolled off was not checked.
- U4 Whether the helped_by_police / mail lines have actually been drawn on any PROD fire since engine.395 (no fire after C119 in output/).
- U5 judicialLifecycle fines (judicialLifecycle.js:479) and casino losses not mapped in detail (agent-side / voluntary).
- U6 ROLLOUT engine.398 points at docs/plans/2026-12-10-crime-readers-know-the-data-set; that plan was not read.
