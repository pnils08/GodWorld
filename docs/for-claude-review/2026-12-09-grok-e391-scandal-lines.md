# grok — scandal lines and their home, engine.391 (2026-12-09)

Read-only. Opened: `docs/plans/2026-12-09-who-the-night-sees.md` §D3 (`:58-78`), `phase05-citizens/runCivicRoleEngine.js:234-294`, `phase05-citizens/runCareerEngine.js:497-565` and `:206-210`, `phase02-world-state/loadEventContentLedger.js:1-69` and `:257-361`, `phase05-citizens/generateCitizensEvents.js:4425-4429`, `utilities/citizenDialMap.js:343-364` and `:131`, `:152-154`, `phase05-citizens/runConductEngine.js:14-19` and `:320-336`, `phase05-citizens/casinoLedgerEngine.js:1117-1122`, `phase04-events/chaosCarsEngine.js:1148-1150`, `utilities/chaosCarsConfig.js:180` and `:299`, `phase05-citizens/bondEngine.js:2177-2186`. Sampled `output/beats/LifeHistory_Log.jsonl` EventText for `Integrity-Down`, `Setback`, and `Composure-Down` (C118–C119 rows). Did not read the live sheet, did not count the plan's "about 55" / "1–5" figures, did not open a pillar snapshot.

**Call:** the three drafts do not survive contact with the lines already on the page. The Event_Content_Ledger is the right home for the words, on the shared urn, one pool per fact kind, only if `scandal.` is excluded from the Phase-5 generator the way `lifeEvent.`, `civicRole.`, and `casino.` already are. Six to eight lines are enough inside a week. They do not buy months without a repeat.

---

## 1. The three drafts

Checked against the log's graded lines and against `LIFE_EVENT_PROMOTION_TEXT_` (`runCareerEngine.js:497-504`).

The log's lived week is a lowercase fragment, verb first, the citizen in "their", one small act, no period:

- `Personal-Integrity-Down-S`: "promised to return the borrowed tool and left it in the drawer another month" (`LifeHistory_Log.jsonl`, POP-00260, C118). Same pool: "said the previous meeting ran late to cover arriving after it started", "let their kid believe the toy had simply disappeared from the shelf", "kept quiet when the wrong person was blamed for the noise".
- `Sports-Composure-Down-M`, the band this scandal uses (`BAND_DELTA.M` is 2, `utilities/citizenDialMap.js:350`): "walked the block twice before going in", "read one headline, put the phone in a drawer, and left it there", "let the family carry dinner and said almost nothing".

The promotion fallbacks are a different register: a capital, a period, and `{employer}` (`runCareerEngine.js:498-503`). Those lines are the verb of a job change. A scandal line is a graded composure line. It should sound like the log, not like "Written up at {employer}".

### Lapse — fails

Draft: "found out the whole block had heard about it before they'd told anyone".

The voice shape is right (lowercase, verb first, no build word, no charge, no named person, no named place). The scale is not. The facts this line has to sit beside are private and small. A tool left in a drawer, a toy, a late arrival. "The whole block" makes that into neighborhood gossip in the same week. "they'd" points at the block, not the citizen. The log says "their".

It also fails a larger lapse, because the line has already spent the audience. There is no bigger telling left.

Rewrite: "found out one person already knew, and had not heard it from them".

### Setback — fails

Draft: "heard their own name in a conversation at the counter and walked back out".

No charge, no victim, no crime, no named place. "The counter" is a generic, and the log already uses one ("waited at the Laurel Cleaners counter…", and the composure lines use "the block"). The failure is the scene. A setback is three different facts (`docs/plans/2026-12-09-who-the-night-sees.md:62`):

- a ticket, written as `Street sweeper: parking ticket.` (`chaosCarsEngine.js:1150` plus `chaosCarsConfig.js:295`; the same sentence is on the log for POP-00811, C118);
- a casino loss of most of what they had (`casinoLedgerEngine.js:1117-1122`: "the slip came back empty — and it was most of what there was");
- a `Transgression-*` line, a court case opened (`runConductEngine.js:274-282`).

A parking ticket does not put them at a counter hearing their name. A court case is not walking back out of that counter. The line invents a room the three facts do not share.

Rewrite: "let the subject sit and answered shorter than usual".

### Bad press — fails

Draft: "had three people bring up the Tribune piece before lunch".

"Tribune" is the right noun. The fact is the paper. No charge, no victim. "Three" is a headcount the record does not have. "Before lunch" is a workday clock. The plan's eligible set is any active citizen (`:60`), and the log's own composure lines already land on people whose week is not an office lunch. The line is false for a night worker, a kid, a retiree.

Rewrite: "heard the Tribune piece come up and let the sentence finish without them".

---

## 2. Is the ECL the right home?

**Yes, for the words. Not by dropping the rows in and calling `eclUrnPick_`.**

What the picker actually takes (`runCivicRoleEngine.js:234-294`):

- `eclPoolLines_` keeps a line only when the text has no `$` and the conditions list is empty (`:241-243`). A `$FACT` slot is discarded, not filled. `{employer}` is a different mark. The career die fills those braces after the pick (`runCareerEngine.js:564-565`). This picker does not.
- One urn per pool key per cycle, drawn down without replacement (`:252-255`, `:271-288`). The urn is a local `draws` object (`runCareerEngine.js:561`). The comment says there is no cross-cycle memory (`runCivicRoleEngine.js:255`).
- An empty sheet pool falls through to the caller's hardcoded array (`:268-271`). If that array is also empty, `total` stays 0, the pick index becomes `-1`, and `pool[-1].text` throws (`:280-292`). The fallback has to be at least one line.

A pool per fact kind is the right shape: `scandal.lapse.down`, `scandal.setback.down`, `scandal.badpress.down`. Call `eclUrnPick_` with base `scandal.<kind>`, dir `down`, and an empty band, so the key it loads is exactly that pool (`:264-267`: a falsy band skips the banded key and uses `base.dir`). Do not put the lines on `scandal.lapse.down.M`. `scandalComposureBand` is config (`plan :111`). A pool keyed only on M goes empty the day the band is S or L, and the urn falls to the one hardcoded line.

**What the picker cannot give, and should not be asked for.**

- A slot that names the fact. `$FACT` is dropped at `:242`. Stuffing the fact sentence in with braces makes a second copy of a line the citizen already has ("promised to return the borrowed tool…" inside the scandal sentence). The fact already has its own line. The scandal line is the flinch.
- A dial condition. Any conditions list is dropped at `:243`. There is no evaluator on this picker. `integrity` is not a field in `loadEventContentLedger.js` (no match), so an integrity term would also die at load (`:299-300`, unknown field → skip). `outabout` can be authored on a Phase-5 line. It cannot steer this urn. The chance in §D3 already multiplies integrity and outabout (`plan :64-66`). The line is chosen after the roll. A condition on the sentence would be a second, dead gate.

**The cost of using the ledger at all.**

`generateCitizensEvents.js:4425-4429` walks every pool key and offers those lines as ordinary life. It skips only `civicRole.`, `lifeEvent.`, and `casino.`. A `scandal.` pool with no fourth skip is drawn in Phase 5 for citizens who have no fact. "heard the Tribune piece come up" would be lived by people the paper never named. The ownership skip is part of the home, in the same change as the rows.

The loader also rejects a line whose first tag is not on `CONTENT_LEDGER_SOURCE_WHITELIST` (`loadEventContentLedger.js:47-69`, `:327-329`). `source:scandal` is not on that list. Rows tagged with it never enter `S.contentLedger.lines`. Reuse `source:lifeEvent` only if the `scandal.` skip exists. The skip is by pool-key prefix, not by source tag, so `source:lifeEvent` on `scandal.lapse.down` still enters the generator today. A new source tag belongs in the whitelist in the same change, the way `source:lifeEvent` and `source:casino` were added (`:57-58`).

Hardcoded fallback, one line per kind, the three rewrites above. The sheet pool is the other seven. An empty tab then still speaks in the same voice, which is the contract the career die already uses.

---

## 3. Variety

**Six to eight is enough for a week. It does not hold the line for months.**

`scandalMaxPerCycle` is 2 (`plan :110`). One pool can be drawn at most twice in a cycle, and only when both hits share a fact kind. A pool of 6 cannot empty in a week, so the urn's no-repeat rule matters inside the cycle and then forgets.

The next cycle builds a new urn (`runCivicRoleEngine.js:255`, `runCareerEngine.js:561`). The same sentence can be the city's scandal line next week. At the plan's rate, about 0.6 hits a week across all three kinds (`plan :78`), a pool of 8 still repeats in front of the newsroom within a few months. That is acceptable at 2–3 a month. It is not a promise that a pool of 6 "will not repeat for months."

Eight lines per kind, slot-free. The first of each is the rewrite from §1 and the hardcoded fallback. The rest are the sheet pool. Each one is something the citizen does. None of them names a charge, a sum, a courtroom, a casino, a ticket, a lunch hour, or a crowd.

**Lapse** (true for a tool in a drawer and for a worse private slip):

1. found out one person already knew, and had not heard it from them
2. started to explain and stopped, because the shape of it was already there
3. heard their own excuse come back in someone else's mouth
4. caught a look that said the small thing was no longer only theirs
5. let a question go by rather than learn how much was known
6. put off telling it once it was clear they would be second
7. kept the rest of the story, and could tell it was not the first half
8. sat with the fact that they had not been the one to say it

**Setback** (true for a parking ticket, a wiped-out night at the window, and a case just opened):

1. let the subject sit and answered shorter than usual
2. went home the long way and did not say why
3. laughed once at the wrong moment and then let it drop
4. left the explanation for later, and later did not come
5. carried the evening as if it were ordinary, and was not believed
6. changed the subject the first time someone came near it
7. answered what they were asked and nothing past it
8. kept their coat on and left the longer version unsaid

**Bad press:**

1. heard the Tribune piece come up and let the sentence finish without them
2. was asked about the piece and said they had not read it
3. kept the paper face-down and still knew which paragraph it was
4. let the first mention pass and did not manage the second
5. answered the piece with a shrug that did not hold
6. heard their name next to the Tribune and waited to see who would look
7. put the paper away and met the piece again in the next conversation
8. said they would rather not, and then did not have to, because someone else finished it

---

## 4. What in §D3 reads false on the page

**Same cycle is fine when the scandal line is a flinch. It is false when the line restates the fact at a larger size.**

The fact is a Phase-5 line already on the cell. The scandal line is Phase 7, same cycle stamp (`plan :59`, `:68`). Two lines in one week read as a week: the tool stayed in the drawer, and then one person already knew. They read as a broken week if the second line says the whole block heard about a thing the first line says has not left the house.

**The newsroom lead does not carry the scandal sentence.**

§D3 puts `CITIZEN_SCANDAL` on `S.storyHooks` with the fact kind and the fact line's own text (`plan :71`). It does not put the scandal sentence on the hook. A desk that writes from the hook prints "promised to return the borrowed tool and left it in the drawer another month" under a scandal headline, and never sees "found out one person already knew." The life line and the lead are about different events. The hook should carry the scandal sentence beside the fact text. The fact is why. The sentence is what the city saw.

**A setback or a serious case already moved composure, and already has a lead.**

`Setback` is composure −5 (`utilities/citizenDialMap.js:131`). `Transgression-Serious` is integrity −8 and composure −2 (`:153`). `Transgression-Grave` is composure −3 (`:154`). The scandal tag `Scandal-Composure-Down-M` adds another −2 the same cycle (`:350-363`). A ticket plus a scandal is −7 composure from one week, on top of a fact line that already says the ticket. That can be the intended second beat. It should be chosen with the −5 already in view, not discovered on the dial page.

A serious or grave transgression already pushes `CITIZEN_TRANSGRESSION` (`runConductEngine.js:325-336`), severity 5 or 7, description equal to the conduct line. §D3 adds `CITIZEN_SCANDAL` at severity 5 (`plan :113`) on the same person in the same cycle, pointing at that same fact line. Two leads, one case. The safety desk and the scandal lead will tell the same week twice unless the scandal hook is suppressed when `CITIZEN_TRANSGRESSION` already fired for that POPID, or the scandal line is clearly the wearing of it and the hook says so.

Petty transgressions do not raise that hook (`runConductEngine.js:323-324`). A scandal on a petty line has no twin lead. That case is clean.

**A lapse is the clean one.** An `*-Integrity-Down-*` line moves integrity, not composure. The scandal line is the first composure hit, and nothing else in §D3 is already telling that story. The drafts fail there only by scale, which §1 rewrites.
