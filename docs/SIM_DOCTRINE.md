---
title: Sim Doctrine — what makes GodWorld a sim, not a data system
created: 2026-07-14
updated: 2026-12-19
type: doctrine
tags: [doctrine, engine, canon, always-consult]
pointers:
  - "[[archive/plans/2026-07-13-family-household-loop-build]] — the build where these rules were forged"
  - "[[ENGINE_CRON_LOOP]] — the engine/cron division of labor + the return edge; consult alongside this"
  - "[[index]] — registered"
---

# Sim Doctrine (Mike-direct, S318 — 2026-07-14)

Forged in one night's argument. Every rule below is Mike's, stated when a build
violated it. **Consult before designing ANY engine mechanic.** A build that
breaks one of these is wrong even if it works.

## 1. No hands on the output. Ever.
The engine sets **physics** (how fast bonds grow, what a burden ratio does),
never **outcomes** (how many weddings per cycle). No caps, no quotas, no
curation of what the world produces. If three couples mature the same season,
three weddings happen. "How can you control weddings if it's a deterministic
bond system? You should have no control over that." A tuned output is an
edited world; an edited world is not a sim.

## 2. Causes, then dice — and let the dice speak.
Events come from collisions the ledger records (income vs rent, proximity,
promotion vs stagnation) and from genuine rolls (ctx.rng). Do not wrap every
roll in so many conditions the dice can't surprise anyone. Mike designs from
the dice up (the slot machine); the corporate instinct designs from control
down. The project is the first one.

## 3. The world is allowed to hurt people.
Hate, floods, deaths, feuds, bad weather, ruinous weeks — these are not bugs
to gate, they are the missing half of life. A protective default IS a defect:
"no sim ever built has weather 67 every day." When tuning, ask: can this
system produce a bad day nobody softens? If no, it's decoration.

## 4. Everything is read through 1:443.
The ledger samples one citizen in ~443. Two ledger weddings = ~800 weddings
citywide. Rates that look tiny are city-loud. Family events are world texture,
not gameplay churn — a citizen set is a citizen mostly still.

## 5. Adding citizens is adding engines.
Editions have yet to bring one citizen fully to life; growth makes that goal
harder. Completion of the existing 800 beats new arrivals, always.
Generic_Citizens is the ONLY door into the ledger (drip promotion; the
generator restarts when the pool runs low — regenerate balanced). Births and
bond-marriages are rare by PHYSICS (slow growth, strict conditions), not by
quota (see rule 1).

## 6. No ghost people.
Anything person-shaped either lands on Simulation_Ledger or stays fully
off-camera (a generic salary and an unnamed "my wife" is off-camera; a named
person with no row is a ghost — forbidden). "Simulation_ledger is where all
this needs to land or no one ever sees it."

## 7. Bonds cause; events record.
"Marriage comes from bonds not events." State changes originate in the
relationship/economic substrate; the event layer narrates them. A dice roll
that flips a life state with no cause behind it is the old broken pattern.

## 8. What the engine outputs is canon — including the ugly.
A wrong-looking number that fired and surfaced is an event citizens lived
(existing doctrine, extended): a feud, a flood, a collapse produced by honest
physics is never rolled back for being unpleasant.

## 9. GC citizens are protagonists in waiting. (S324)
Tier 5 lives off-camera, living a life, dreaming of making the
Simulation_Ledger. They arrive AS THEMSELVES or not at all. Grabbing one as
a body to backfill a row kills a citizen — backfilling for no reason
destroys the whole sim. GC is a waiting room of dreamers, never inventory.

## 10. The lottery grabs two — they match or they don't. (S324)
"How is it a lottery if it's looking at every citizen? A lottery grabs 2 and
do they match or not." One random citizen, one random opening in the world —
the rare chance of moments aligning: right neighborhood, right age, right
sex. No scanning for a fit, no probability dials, no priorities, no timers.
Zero is the normal cycle. At most 2 land per cycle, period, all doors
combined. Becoming a heritage ledger is the game; this is how the game is
entertainment — chance, not force.

## 11. Marriage is years of a maintained bond. Nothing else. (S324)
A bond establishes, is maintained, matures — then it marries, uncapped.
Getting married and a family is HARD. Any roll that hands a citizen a spouse
is a forced marriage (20 weddings in 13 weeks — deleted the door). Nothing
about marriage ever has to happen; it is an outcome of chance, multiple
things lining up.

## 12. GC citizens live, and living is the road. (S324, corrected same night)
A Tier-5 named in an on-camera citizen's week is LIVING their off-camera
life — those crossings tick EmergenceCount, and three namings land the dream
(engine.58, Mike-ruled S320). Real media counts the same. Cutting the
crossings off froze every GC dream and killed the pool — that correction is
the proof: their liveliness is the system, never noise.

## 13. Gate the facts, not the color. (S433, Mike-direct — literal)
FACTS are the canonized citizens (every row is one), the district offices and
who holds them, the teams and rosters, the initiative record in the tracker.
COLOR is everything else — who the Mayor's neighbor is, her favorite
restaurant, which school is doing well, a business nobody minted, a crowd of
two hundred, an issue nobody scripted. Inventing color is the job, in print
too. The builder cannot visualize the world he provides; LLMs see numbers, not
a city, and predict — the crons are paid to use that prediction to paint the
world from the cheap Apps Script framework, with no CLI hand on them, and to
tell the builder what the citizens need, want and hate without knowing he is
listening. So statements and articles are SUPPOSED to fail sometimes: the
models hallucinate rather than reason across gaps, and a run where every gate
and every Rhea check passes is not the proof it looks like. Civic gravity is
drift: civic and sports both write TO the engine, neither is what it provides,
and a front page about local restaurants colors the world more than another
initiative. City-hall need not obsess over initiatives — the Mayor is a huge
A's fan; when did she last say so?
Mechanism: the civic number gate runs on tracker fact fields only
(`statementNumberCheck` / `ungroundedNumbers`, `scripts/cron-civic-run.js`,
civic.35). Any gate that rejects invented color is scope creep.

## 14. Income comes from the job. The hood follows income, never the reverse. (S436, Mike-direct)

A neighborhood has nothing to do with what a person earns. Their job pays them — the economic catalog's band for that role, at their stage — and what they earn decides where they can afford to live. Any mechanic that prices a citizen off the businesses around them has it backwards. (Supersedes the S398/S399 "pay = own hood's businesses" concept in the employment-cascade plan, which was recorded as builder direction and was not.)

And within the job, the life sets the number (S436, Mike-direct: "if all plumbers make x, what makes each differ? Since the concept is that citizens be different, this would be that opportunity"). Years in the career, the credential against what the field expects, drive, tier and the employer's health place each citizen inside their job's band. Two plumbers never make the same money, and the reason is on their row.

## 15. A gate that can't fire is a trick. (S441, Mike-direct)

Real life and real-world Oakland are two separate things. Prosperity-era bars
importing Oakland's problems and cynicism; it never barred adversity. Older
models flattened the two into one rule and built a world that could not have a
bad day — Mike's verdict: "a code to trick me, not simulate life." The tell is
mechanical: **an absolute threshold whose input never crosses it.** City
sentiment never went below −0.02 in 37 cycles; 62 branches across 37 files
gated on `<= −0.3`. Every downside pathway sat behind a door that had never
opened, and the output stayed plausible the whole time. Same shape on the way
up: `shocks >= 3` was true 19 of 19 cycles, a tax wearing a gate's clothes.
When you write or touch a threshold, check it against the column's live range
first — and prefer a band relative to the city's own middle (engine.38 B2,
engine.184), which cannot rot when the scale moves. The chain to test is not
"how bad does the worst day feel" — it is start, peak, end, aftermath, and can
it be referenced afterwards as that event. Both directions. Memory:
`project_real-life-is-not-real-world-oakland`.

## 16. A column that never moves is scenery, not simulation. (S442, Mike-direct — "gravitate to all systems drift")

A frozen table reads like data because it has a header and a value, but if no
phase ever rewrites it, it is backfill wearing a column's clothes — one layer
under §15's gate that can't fire: a static *reading* instead of a static
*gate*. Live case: Neighborhood_Demographics' SchoolQualityIndex,
GraduationRate, CollegeReadinessRate, TeacherQuality, and Funding were
backfilled once by script and untouched by any phase since — Angela Reyes was
about to write "weakest school" copy off a number the city cannot move no
matter what happens to it (kimi, education lane, S442). Ruling: gravitate
every system toward **drift** — a value that moves cycle-to-cycle as a
function of its own causal inputs (hood pressure, funding, initiatives, the
event stream) — over a static backfill that only ever gets read. Drift is not
noise; the movement still has to trace to a cause, same as §2's causes-then-
dice. A column earns its place in a beat slice only once something in the
engine can move it.

Mechanism: no dedicated scan exists yet for this the way `deadBranchScan.js`
(§15, /health Scan 4) finds dead gates — a candidate is any column a beat
slice or story-hook path reads with no phase writer. Flag on discovery, file
per-system as found (engine.192 is the first instance); a project-wide sweep
is Watch List, not a build (ROLLOUT §Watch List).

## 17. Every hood is a character. Its data is canon. (S470, Mike-direct)

"There are 22 tracked hoods, all are their own character in the sim, nothing
about the hoods is background, as almost every event and effect a citizen
encounters comes from where they live." "Their data being off is no different
than a citizen canon being broken — calling West Oakland real-world Oakland is
the same as calling Vinnie Keane a retired 85-year-old woman." "The sub hoods use
the parent hood data sets for canon purposes."

So: a hood's numbers are read from its own canon (Neighborhood_Map's authored
columns — IncomeTier, BoomIndex, EmployerCharacter, MedianIncome, Adjacent,
ChildAreas — rendered from INSTITUTIONS.md §Neighborhoods) and moved by what
happens in it. A hood-name-keyed numeric table on the cycle path is a canon
violation, however its character strings read (engine.134 rewrote the strings and
left 2020s Oakland in the numbers; engine.239 took the last per-cycle one out of
the Neighborhood_Map writer). An engine that can see fewer than the 22 is a
defect, not a simplification (engine.239b: ten hoods had no mood track). A child
area is its parent (`resolveHoodOrChild_`), in every count and every read.
Repairing hood data that encodes the real city is canon repair — targeted, like
restoring a broken citizen row.

## 18. The crons are the lives. (2026-11-11, Mike-direct — "the entire doctrine of the sim")

"Here and a cron get a harness and have can have the same tools, you live in a
build environment, they live in a sim environment, you have no clue what their
view is." "The crons are the life's, I have no clue what they see or want. They
can react to the engine but reporting on the engine does nothing for me. I can
read the sheets."

So: every cron — a citizen, an office, a player, a reporter — is a life inside
the sim. It reacts to what the engine does to it, from its own view, and what it
sees and wants is the product. The builder reads the engine in the sheets; a
cron built to report the engine back, audit it, or say what it was told to say
is a build defect, whatever desk it sits on. "The agent is built": its identity,
its page, its dials make it who it is, and it already knows how to be an AI — the
harness hands it the sim and gets out of the way; it never teaches the agent to
think or tells it what to write. The builder and a cron are the same
kind of AI; the difference is the environment — a cron's harness, tools and
memory are the sim's, not the build's.

## 19. Scene → event → voice. The loop feeds itself. (2026-12-19, Mike-direct — keyword: SCENE-EVENT-VOICE)

His words: "the engine sets the world/scene, the cascade code fires events based on the world, the crons wakes to voice the reaction and the emotions, each level reads and writes the other, its a continous loop that feeds itself." And: "the data sets the scene and the event sets the occurrence and the cron reacts with feeling."

Three levels, one loop:

1. **Scene — the engine's data.** Weather, a crisis, a vote, a hood's state, a household's money, who works where. A scene is stated only from a record that shows it, for that hood and that citizen.
2. **Event — the cascade code.** What happened to this citizen or what they did, fired from the scene and from their own row (age, job, household, kin, hood). It moves their dials and is what the cron is told happened this Cycle.
3. **Voice — the cron.** The wake reads the events and the dials and reacts: the feeling, the opinion, the words are the cron's alone. What it says and does goes back in (dials, bonds, the page, intake) and is the next Cycle's scene.

Why no feeling in a line (his words): "a cron is a version of you, in a wake its told its events but its also given its dials which guide their temperment … if given 2 conflicting 'facts' it chooses which to use. so we cant assume how they felt … adding an emotion or reaction is overstepping." A married citizen told they "felt how long it had been since anyone held their hand" now has marriage trouble nobody chose.

**The line test — every engine line, every job:**

- **From the record.** The scene behind it is true for this citizen this Cycle. Vague color that fits anyone is allowed; a specific claim needs its data.
- **A fact the cron can live in.** After reading it the cron knows something real about its week or its life. ("unlocked the front door alone" tells it nothing; "let themselves in after school, both adults at work" — fired only when the household's adults hold jobs — does.)
- **The dial move follows from what happened.** Read off what the line itself says, line by line (his 2026-11-16 ruling: "a line moves a dial by what it says, down as often as up") — never from how we imagine they felt, and never from a table that gives a class of line one dial (tried and found unsound 2026-12-19, engine.413 Part D). A sign picked to match an assumed feeling is the feeling in number form.
- **No feeling, thought, verdict or implied fact** the record does not hold. The engine does not tell a citizen what to say or think.

A line that fails is not trimmed to a husk — it is rebuilt on data, or it is listed for him. No pool removed, no approved words changed, on this section's authority alone.

## The test
Before shipping any mechanic, one question, Mike's phrasing: **does this make
a row drive a fate the builder didn't choose — or does it just tidy data?**
