/**
 * citizenDialMap.js v2 — event tag/text -> { dial: delta } (engine.31, S253).
 *
 * RULE (Mike, S253, NARROWED by builder ruling 2026-09-13 / engine.201): every REAL event
 * logged to a citizen moves a dial. A plain day does not — the quiet-day tints
 * (Background/Daily/Micro-Event/Life Event/Life/Weather) and an unmatched line resolve to {}.
 * The always-on +composure drip outran every negative cause (population composure 59.8 on
 * the C131 bench) — the same always-on shape engine.188 cut out of sentiment.
 * Structural markers (Compressed / CareerState) stay inert: summaries OF events.
 *
 * engine.299 (builder 2026-10-18): "Every event that always exists [must] move a dial so it's not
 * something complicated." A writer that wants to log a line of a kind whose bare key is {} writes it
 * in the GRADED form <Kind>-<Dial>-<Up|Down>-<S|M|L> (one dial, the fact's direction, the band's
 * delta — gradedNudges_ below), or does not write the line. The bare kind keys that still map to {}
 * are HISTORY: lines written before engine.299 that sit in LifeHistory cells and fold on age-out;
 * they are never re-valued (ruling 2026-09-13: never retag texture to move a dial). No new line
 * may carry a bare {} kind — the offender scan (engine.299 Task 2) and the generator's own skip
 * counter hold that.
 * Named exception (builder 2026-12-01, engine.373): Casino-Bet and Casino-Void — a bet placed and a slip
 * refunded are written and move no dial.
 *
 * Three resolution stages (in order):
 *   1. exact/normalized TAG  -> DIAL_MAP (+ edition + calendar-suffix handling)
 *   2. CONTENT routing on tag+text -> for Untagged / EngineEvent / sentence-tags
 *      (rows where the meaning is in the prose, not a clean tag — e.g. the old
 *      improper ingest that wrote "Serious health condition diagnosed." as a tag)
 *   3. DEFAULT_AMBIENT -> {} (engine.201 ruling 1): an unmatched line is a plain day.
 *
 * The single source both the stateful compressor (Phase 2) and the back-dating
 * replay (Phase 3) read. Supersedes compressLifeHistory.js's TAG_TRAIT_MAP.
 * Crime = erosion of `integrity`. Pure logic, ES5-safe (Node + Apps Script).
 *
 * engine.176 (S438, research.28): AMBIENT TAGS TINT (±1) — Neighborhood/Daily/Personal/
 * PrevEvening/Civic/Sports/Holiday were 8,900 of 16,000 live lines, all positive, and made
 * 546/911 citizens the same saint. Named events reshape (Promotion +8, Divorce -8). The
 * NEGATIVE POLE comes from CAUSES the S436 economy records: rent burden, DebtLevel,
 * unemployment, a hood under pressure, a money loss — emitted via emitPressureTag_ below,
 * one pressure tag per citizen per cycle, first breach Friction/Stumble, ongoing Strain,
 * and after PRESSURE_ADAPT consecutive cycles the citizen ADAPTS (Dwarf Fortress
 * desensitization — chronic pressure wears, it never grinds a dial to the floor).
 */

var DIAL_MAP = {
  // --- Work / Drive ---
  'Career':             { drive: 4 },
  'Career-Transition':  { drive: 3, openness: 3 },
  'Career-Training':    { drive: 3 },
  'Promotion':          { drive: 8, composure: 2 },
  'Education':          { drive: 5, openness: 3 },
  'Education-Cultural': { openness: 5, drive: 2 },
  'Graduation':         { drive: 8, openness: 2 },
  'Arc':                { drive: 4, openness: 2 },
  'Work':               { drive: 4 },                 // legacy generic work tag
  'CivicRole':          { sociability: 5, drive: 2 },
  'Civic Role':         { sociability: 5, drive: 2 }, // space variant
  // engine.286 Task 6: graded civic role events — sign and weight are the roll (runCivicRoleEngine.js v3.0).
  'CivicRole-Up-S':     { sociability: 1, drive: 1 },
  'CivicRole-Up-M':     { sociability: 2, drive: 2, composure: 1 },
  'CivicRole-Up-L':     { sociability: 3, drive: 4, composure: 2 },
  'CivicRole-Down-S':   { composure: -1 },
  'CivicRole-Down-M':   { composure: -2, drive: -1 },
  'CivicRole-Down-L':   { composure: -4, drive: -2, sociability: -1 },
  // engine.286 Task 2: the pursuit dice. Promotion L is the writer's own tag (Promotion /
  // Career-Layoff) — one line, one fold; home L carries its graded tag (no dial on [Home]).
  'LifeEvent-Promotion-Up-S':   { drive: 1 },
  'LifeEvent-Promotion-Up-M':   { drive: 2, composure: 1 },
  'LifeEvent-Promotion-Down-S': { composure: -1 },
  'LifeEvent-Promotion-Down-M': { composure: -2, drive: -1 },
  'LifeEvent-Home-Up-S':        { family: 1 },
  'LifeEvent-Home-Up-M':        { family: 2, drive: 1 },
  'LifeEvent-Home-Up-L':        { family: 4, composure: 2, drive: 1 },
  'LifeEvent-Home-Down-S':      { composure: -1 },
  'LifeEvent-Home-Down-M':      { composure: -2, family: -1 },
  'LifeEvent-Home-Down-L':      { composure: -5, family: -2, drive: -1 },
  // engine.201 ruling 1b (2026-09-13): a routine generator line is a plain day — it moves nothing.
  //   The crons read these lines as lived experience; the citizen's own reaction routes back
  //   through the reflection path. Before: +1 tints, ~1,300 upward pushes a cycle, none down.
  'Civic':              {},
  'Civic Perception':   {},

  // --- Social / Sociability ---
  'Relationship':       { sociability: 5, warmth: 2 },
  'Alliance':           { sociability: 4 },
  'Rivalry':            { sociability: 2, composure: -3 },
  'Neighborhood':       {},                            // ruling 1b plain day (was +3 then +1 sociability — the saint-maker)
  'Community':          { sociability: 4, warmth: 2 },
  'Reputation':         { integrity: 3, sociability: 2 },
  'Media':              { sociability: 4 },
  'Quoted':             { sociability: 3 },
  'Public':             { sociability: 4 },           // public life / recognition
  'Team':               {},                            // ruling 1b plain day
  'Season':             {},                            // ruling 1b plain day
  'Cultural':           { openness: 4, outabout: 3 },  // a cultural night out
  'Lifestyle':          {},                            // ruling 1b plain day
  'Mentorship':         { warmth: 6, drive: 2 },
  'Faith':              { warmth: 3, composure: 2 },   // faith community + grounding

  // --- Family ---
  'Household':          { family: 5 },
  // engine.335 (builder 2026-11-07): a family watching at home moves the fan dial one step by the night's
  // result, on top of family (runHouseholdEngine.js). The tail is not a calendar suffix, so these resolve
  // by exact key; the plain 'Household-GameNight' (a neutral night, and every older line) still folds as Household.
  'Household-GameNight-Win':  { family: 5, fandom: 1 },
  'Household-GameNight-Loss': { family: 5, fandom: -1 },
  'Wedding':            { family: 10, warmth: 4, composure: 2 },
  'Birth':             { family: 10, warmth: 4 },
  'Divorce':            { family: -8, composure: -5 },
  'Retirement':         { family: 4, drive: -4 },
  // engine.338 (builder 2026-11-08: "only the answer moves him"): a question posed to a citizen is written bare and moves
  // no dial — listed so the text router below never reads the question's own words ("injured list", "retire") as a nudge.
  'Question':           {},
  // engine.157 — the maneuver phase's own lines, written on a posture change only
  'Maneuver-Climb':     { drive: 2, openness: 1 },
  'Maneuver-Retreat':   { composure: 2, family: 1 },
  'Maneuver-Hold':      { composure: 1 },
  'PostCareer':         { family: 4, openness: 2 },
  // engine.299: the as-universe pipeline's post-career sub-tags (runAsUniversePipeline.js :541–551) — each says what it moves.
  'PostCareer-Travel':     { openness: 2, outabout: 2 },
  'PostCareer-Influence':  { sociability: 3 },
  'PostCareer-Community':  { sociability: 2, warmth: 2 },
  'PostCareer-Fundraiser': { integrity: 2, sociability: 2 },
  'PostCareer-Wellness':   { composure: 3 },
  'Career-Layoff':      { composure: -5, drive: -2 },  // engine.176: a layoff is a Setback with a drive cost (applyBusinessDynamics sheds)
  'Career-Hired':       { drive: 4, composure: 2 },    // engine.201 W1a: rehire matcher — reaches the LifeHistory cell since S449
  'Career-FieldChange': { drive: 3, openness: 3 },     // engine.201 W1a: a hire into a new field (same shape as Career-Transition)

  // --- Health / Composure ---
  'Health':             { composure: -2 },
  // engine.404 (ruled 2026-12-12): a small visit to care — treated and home the same week — takes the
  // same small dip as a cold on the page. Its line is [Care-Visit], never [Health]: it does not raise
  // natural-death odds or count toward the three that stop the health roll (generationalEventsEngine).
  'Care-Visit':         { composure: -2 },
  // civic.55 T3: the Mayor's visit — a plain day for the dials (ruling 1b); its lift is the hood, the school, the business and the bond.
  // An exact {} so the line's words never reach CONTENT_RULES (agy 2026-12-17 F1).
  'Mayor-Visit':        {},
  'Critical':           { composure: -8, outabout: -1 },  // engine.201 ruling 2: health limits getting out
  'Hospitalized':       { composure: -6, outabout: -1 },
  // engine.398 (ruled 2026-12-13): hurt in one of the week's violent crimes, treated and sent home the same week —
  // the ladder's step above Setback, a hospital stay's size without the stay's name (no Status, no illness mark).
  'Crime-Hurt':         { composure: -6, outabout: -1 },
  'Setback':            { composure: -5 },
  // engine.350 Task 8: a settled bet by its size against a week of the bettor's pay (casinoLedgerEngine
  // casinoBetSize_). Small is what any bet gave before (the CONTENT_RULES word-match on a bare [Casino],
  // kept for lines already written); medium and large hit harder, both ways.
  'Casino-Win-S':       { composure: 2, drive: 1 },
  'Casino-Win-M':       { composure: 3, drive: 1 },
  'Casino-Win-L':       { composure: 4, drive: 2 },
  'Casino-Loss-S':      { composure: -3 },
  'Casino-Loss-M':      { composure: -4 },
  'Casino-Loss-L':      { composure: -5, drive: -1 },
  // engine.373 — the named exception to the rule above (builder 2026-12-01: "Placing the bet and the refund should be
  // the exception here"; "doesn't need to bump a dial"). A placed bet and a slip that came back unsettled are on the
  // bettor's record so they meet their own bet; they move nothing. Explicit {} so no content word-match reads them.
  'Casino-Bet':         {},
  'Casino-Void':        {},
  // engine.369 Task 3 — the second named exception (builder 2026-12-09: "'Retired from <old job>, some time back' — no
  // mood change"): the one quiet line a long-retired citizen gets at the catch-up records an old fact, not a new event.
  // Explicit {} so the text router never reads "retired" or the old title's words ("teacher") as a nudge.
  'Retired':            {},
  // engine.390 (builder 2026-12-10, with the U8 drafts): the quiet catch-up line ("Still looking for steady work.") records
  // an old fact, like the [Retired] catch-up — no mood change, explicit {} so the text router never reads "work" as a
  // nudge. The week the benefit runs out (Income to 0): "Mood -3" — a real blow, smaller than the layoff (seen coming).
  'Unemployed':         {},
  'Benefit-Ended':      { composure: -3 },
  'Recovering':         { composure: 2 },
  'Recovery':           { composure: 6 },
  'Stabilized':         { composure: 5 },
  'Death':              {},

  // --- Conduct / Integrity (engine.32 emits; map ready) ---
  'Transgression-Petty':   { integrity: -4 },
  'Transgression-Serious': { integrity: -8, composure: -2 },
  'Transgression-Grave':   { integrity: -12, composure: -3 },
  'Resisted':              { integrity: 5 },

  // --- Temperament (pure-axis authoring tags, engine.39) ---
  //     integrity rides Reputation (which couples sociability) and warmth rides
  //     family/mentorship/community events — so a "principled-but-private" or
  //     "warm-but-reserved" archetype can't be seeded without dragging sociability
  //     up with it. These pure-axis tags let dial-essence authoring (research.18
  //     backdate) drive integrity/warmth ALONE. No objective engine emits them;
  //     additive only — no existing DIAL_MAP entry touched.
  'Principled':            { integrity: 4 },           // quiet, uncoupled integrity
  'Warm':                  { warmth: 4 },               // tender temperament, no sociability lift

  // --- youth-* developmental ---
  'youth-academic':          { drive: 4, openness: 2 },
  'youth-sports':            { drive: 3, composure: 2 },
  'youth-community_support': { warmth: 4, sociability: 2 },
  'youth-resilience':        { composure: 5 },
  'youth-safety_awareness':  { composure: 3 },
  'youth-coming_of_age':     { openness: 4, drive: 2 },

  // --- Affect / mood (SUBJECTIVE reaction — the citizen-loop classifier emits these at
  //     WAKE-TIME from a reflection, engine.31 Phase 2; NO objective engine event emits them.
  //     Deliberately slightly negative-weighted: ordinary objective days only ever push
  //     composure UP (ambient below), leaving the negative pole empty (904 citizens: 0 volatile),
  //     so these are the ONLY path to reach a cranky/anxious disposition from daily life. They
  //     ride the lighter reflection severityMult, so a one-off fades and only a sustained mood
  //     shifts the base — mood becomes temperament through repetition. GATE: write-back unwired
  //     until the Phase-1 daily audit signs off; until then these are inert in the cycle. ---
  'Frustrated':         { composure: -3 },
  'Irritable':          { composure: -3 },
  'Anxious':            { composure: -3 },
  'Angry':              { composure: -4, warmth: -2 },
  'Resentful':          { composure: -3, warmth: -2 },
  // engine.347 Task 13 (builder 2026-11-17: "Yes" to a sad mood — composure down like the other bad
  // moods, plus a small pull down on going out: grief keeps people home). Before it, sorrow read Anxious.
  'Sad':                { composure: -3, outabout: -1 },
  'Excited':            { composure: 3, drive: 2 },
  'Energized':          { composure: 2, drive: 2 },
  'Content':            { composure: 2 },
  'Calm':               { composure: 2 },
  // engine.347 Task 4 (builder 2026-11-16): the classifier's no-mood answer — a matter-of-fact text
  // (a formal statement, a list of facts) that shows no feeling. Moves nothing. Listed so the affect
  // cell's word resolves here and the text router below never reads the row's snippet for it.
  'Flat':               {},

  // --- Ordinary-bad (OBJECTIVE negative pole, engine.38 B3) ---
  //     The bad side of life was bimodal: catastrophe (Setback -5 / Critical -8) or
  //     nothing — every ambient tag pushed composure UP, so the population sat 86%
  //     neutral / 0 volatile. These are everyday friction at ORDINARY scale (-1/-2,
  //     below the wake-reserved affect tags' -3): a bad shift, a snag, a small scrape.
  //     ENGINE-EMITTED + deterministic (no classifier — distinct from the subjective
  //     affect block above). One-off fades via mood; a sustained run hardens base —
  //     an ordinary rough patch becomes a wearier person. Additive; pools that emit
  //     these land in engine.38 B3 step 2 (until then these tags are inert/unemitted).
  'Friction':           { composure: -2 },              // an ordinary hassle / bad day
  'Strain':             { composure: -1 },              // low-grade ongoing stress
  'Stumble':            { composure: -2, drive: -1 },   // a small work/goal setback (not catastrophe)
  'Spat':               { composure: -1, warmth: -1 },  // a minor interpersonal scrape
  'Disappointment':     { composure: -2 },              // a hoped-for thing didn't land
  'Ailment':            { composure: -1 },              // an ordinary cold/ache (not Health/Critical)

  // --- Ambient / daily life. engine.201 ruling 1 (2026-09-13): a plain day moves nothing.
  //     Entries kept (explicitly empty) so they read as known tags, not unmapped lines. ---
  'Background':         {},                            // ordinary days at park/home
  'Daily':              {},                            // quiet moment at home
  'Micro-Event':        {},                            // "quiet week, no major changes"
  'Life Event':         {},
  'Life':               {},
  'Personal':           {},                            // ruling 1b plain day
  'PrevEvening':        {},                            // ruling 1b plain day
  'FirstFriday':        {},                            // ruling 1b plain day
  'Holiday':            {},                            // ruling 1b plain day
  'CreationDay':        {},                            // ruling 1b plain day
  'Sports':             {},                            // ruling 1b plain day

  // --- engine.208 Dial 9 fandom: a received week, emitted only at the feed seam (the team's week
  //     class, research doc §2.9 C3) — never texture. Prefix-form: a '-Sports' suffix would be
  //     stripped by baseTag_. Magnitudes approved 2026-10-02 (§4 ruling iv); LosingWeek is ruling v. ---
  'Sports-Win':         { fandom: 2 },                 // the team met or beat its own norm this week
  'Sports-Loss':        { fandom: -2 },                // lost the week, well under its own norm
  'Sports-LosingWeek':  { fandom: -1 },                // lost the week, roughly as expected (a bad team's fan)
  'Sports-Run':         { fandom: 4, outabout: 1 },    // a playoff week the team held
  'Sports-Title':       { fandom: 6, outabout: 1, sociability: 1 }, // the clinch
  // athletes named on a feed row (§4 ruling i — the athlete's own dials; magnitudes are mechanism)
  'Sports-Played':      { composure: 1 },              // played a game this week
  'Sports-PlayedWin':   { composure: 2 },              // played in a winning / run / title week
  'Sports-Injured':     { composure: -2, outabout: -1 },
  'Sports-Moved':       { openness: 2, family: -1 },   // traded, sent down, re-signed: the life moves
  // UNDOCKED audience (plan §4: "Undocked engagement" moves fandom up). Not "Undocked-Engaged" —
  // 'engaged' would read as a marriage in CONTENT_RULES. The pilot's own run stays Reputation.
  'Undocked-Audience':  { fandom: 1 },
  'Weather':            {},                             // a plain day with weather in it (ruling 1)
  'Arrival':            { openness: 3 },                // arrived in Oakland -> new start
  // engine.349: the ledger admitting a name (the mint sentence, "The record catches up") — bookkeeping,
  // no dial. Listed so the text router never reads the role or the employer's name as an event.
  'Intake':             {},
  // engine.349: a bare [Business] line is "Took over <business> in <hood>" (the owner door,
  // processAdvancementIntake.js) — a venture begun. The exact key carries the value the prose word-match
  // gave it ("business" -> drive +6, openness +3), so the business's own name can no longer pick another
  // rule first ("… Recovery Center", "… Hospital Supply"). The owner's draw lines sign themselves
  // (Business-Drive-Up-L / Business-Composure-Down-L, generationalWealthEngine.js).
  'Business':           { drive: 6, openness: 3 },

  // --- engine.201 Wave 2 (builder rulings 2+3, 2026-09-13): the world acting ON a citizen, ordinary
  //     scale +-1, each emitted at a real domain seam (never by a narrator, never by wake attention) ---
  'ConnectionWithdrawn': { sociability: -1 },           // a named bond went cold (bondEngine: active -> dormant)
  'ConnectionMaintained': { sociability: 1 },           // a named bond picked back up (dormant -> active)
  'TrustGuarded':        { warmth: -1 },                // a confrontation / someone else circling, with a person they know
  'RoutineRetrenched':   { openness: -1 },              // a venture closed, or a field change ended in a layoff
  // ActivityExpanded / ActivityContracted / StreetsGuarded REMOVED S451 — hood-rank retags of a plain day, not events
  'BoundaryKept':        { integrity: 1 },              // an ordinary chance to cut a corner, declined (non-crime-reachable citizens)
  'BoundaryCompromised': { integrity: -1 },             // ruling 3: an ordinary non-criminal slip
  'Bond':                { warmth: 1 },                 // a bond deepened ("more than friends now") — real event, was the +composure fallback
  'Faith-Drift':         {}                             // left a congregation quietly: not a benefit (was Faith +3/+2); direction unruled
};

// engine.201 Wave 2 (ruling 2): pressure lines carry their CAUSE. The tag stays Friction/Strain/Stumble
// (the pressure state); the cause is recovered from the emitter's own deterministic text pool (exact match,
// no regex order) and adds the cause's second dial. Money tight / hood rougher -> out less; a job search
// that keeps failing -> drive; long hours -> family. Built below PRESSURE_TEXT (resolved lazily).
var PRESSURE_CAUSE_FX = {
  rent: { outabout: -1 }, debt: { outabout: -1 }, hood: { outabout: -1 },
  unemployed: { drive: -1 }, overwork: { family: -1 }
};
var PRESSURE_STATE_TAGS = { 'Friction': true, 'Strain': true, 'Stumble': true };
var pressureCauseByText_ = null;
function pressureCauseOfText_(text) {
  if (!pressureCauseByText_) {
    pressureCauseByText_ = {};
    for (var cause in PRESSURE_TEXT) {
      if (!PRESSURE_TEXT.hasOwnProperty(cause)) continue;
      for (var i = 0; i < PRESSURE_TEXT[cause].length; i++) pressureCauseByText_[PRESSURE_TEXT[cause][i]] = cause;
    }
    // engine.403: lines no longer drawn are still on citizens' lives — they keep their cause (dial fold, run count).
    for (var rc in PRESSURE_TEXT_RETIRED) {
      if (!PRESSURE_TEXT_RETIRED.hasOwnProperty(rc)) continue;
      for (var ri = 0; ri < PRESSURE_TEXT_RETIRED[rc].length; ri++) pressureCauseByText_[PRESSURE_TEXT_RETIRED[rc][ri]] = rc;
    }
  }
  var t = String(text == null ? '' : text).trim();
  return pressureCauseByText_.hasOwnProperty(t) ? pressureCauseByText_[t] : null;
}

// Structural markers — summaries/state, NOT events. The only legitimately inert tags.
var STRUCTURAL = { 'Compressed': true, 'CareerState': true, 'EngineEvent': false };
// (EngineEvent carries real content in its text -> content-routed, not inert.)

// Edition citations (E80, E83, E86-S1, ...) = newsroom coverage -> public recognition.
var EDITION_RE = /^E\d+(\-S\d+)?$/i;
var EDITION_FX = { sociability: 2 };

// Content routing for rows whose meaning is in the prose, not the tag:
// Untagged, EngineEvent, and the old improper-ingest sentence-tags.
var CONTENT_RULES = [
  // engine.176 (S438): the casino's [Casino] tag routes by outcome text — a loss is not an ordinary day
  { re: /slip came back empty|took the last of it|window closed before/,           fx: { composure: -3 } },
  { re: /the window paid/,                                                     fx: { composure: 2, drive: 1 } },
  { re: /diagnos|hospital|illness|injur|health condition|condition diagnosed/, fx: { composure: -6 } },
  { re: /recover|stabil|healed|back on (his|her|their) feet/,                  fx: { composure: 5 } },
  { re: /born into population|born during/,                                    fx: { family: 2 } },
  { re: /promot|raise|bonus|reward/,                                           fx: { drive: 7, composure: 2 } },
  { re: /inherit|windfall/,                                                    fx: { composure: 3, family: 2 } },
  { re: /invest|lost money|bad debt|financial loss/,                           fx: { composure: -5 } },
  // S361 — the [Money] tag from trackWealthMobility_ (engine.61 T5) was never mapped,
  // so BOTH directions fell through to DEFAULT_AMBIENT (+1 composure): a citizen whose
  // standing collapsed and one whose standing doubled got the same nudge as an ordinary
  // day. The tag alone cannot tell the two apart — the direction lives in the prose —
  // so it routes here, ahead of the generic financial-loss rule. Ground gained: the
  // footing under a life, so drive + composure. Ground lost: the same footing going, so
  // composure down with drive up under necessity, mirroring Setback without duplicating it.
  { re: /moved up in the world|rungs up in one season/,                        fx: { drive: 4, composure: 4 } },
  { re: /the ground gave a little|rungs down in one season/,                   fx: { composure: -6, drive: 2 } },
  { re: /business|venture|startup|started a small/,                            fx: { drive: 6, openness: 3 } },
  { re: /new relationship|married|wedding|engaged|partner/,                    fx: { sociability: 4, warmth: 3, family: 2 } },
  { re: /moved to|relocat|larger home|new home/,                              fx: { family: 4, openness: 2 } },
  { re: /transition|role:|new job|new role|hired|teacher/,                     fx: { drive: 5, openness: 2 } },
  { re: /recognition|award|featured|honored|spotlight|public/,                fx: { sociability: 4 } },
  { re: /misunderstanding|conflict|argument|dispute|scandal/,                  fx: { composure: -4 } },
  { re: /tier 2|tier 3|tier 4|tier 5|advanced|elevated/,                       fx: { drive: 6 } },
  { re: /relative|friend|neighbor|community|gathering/,                        fx: { sociability: 3, warmth: 2 } }
  // engine.201 ruling 1: the quiet|calm|...|rest rule is gone — a plain day moves nothing
  // (it also matched "interest", "restaurant", "forest").
];

// Any non-structural event that matched nothing above = an ordinary logged day, which
// moves nothing (engine.201 ruling 1). Was { composure: 1 } — the drip.
var DEFAULT_AMBIENT = {};

// Calendar suffixes are TEXTURE: a Career event on a holiday is still a Career
// memory. Strip a known calendar half and route by the base tag. (Must NOT strip
// real compound tags like 'Career-Transition' or 'Transgression-Petty'.)
var CALENDAR_SUFFIXES = ['FirstFriday', 'CreationDay', 'Holiday', 'Sports', 'Weather', 'GameNight'];   // engine.299: a household moment on a game night is still a household moment (engine.335: a signed one, -GameNight-Win / -Loss, is its own key)   // engine.299: a Relationship line in the rain is still a Relationship memory

// engine.299: the graded form. <Kind>-<Dial>-<Up|Down>-<S|M|L> -> { dial: +/-BAND_DELTA[band] }.
// One dial per line (what the line says), the fact's direction, the band's weight. The nine dials
// are citizenMemory.js DIALS (asserted equal in scripts/citizenDials.test.js). S is the everyday
// line (+/-1), M the rarer one (+/-2), L the rare big one (+/-4); the odds per band are the writer's
// (World_Config keys, engine.299 Task 8). Kind keeps the record's vocabulary (pulse map, dedupe,
// registry) — baseTag_ strips the graded tail so every kind reader still sees the kind.
var GRADED_DIALS = ['drive', 'sociability', 'warmth', 'openness', 'composure', 'integrity', 'family', 'outabout', 'fandom'];
var BAND_DELTA = { S: 1, M: 2, L: 4 };
var GRADED_RE = /^(.+)-(Drive|Sociability|Warmth|Openness|Composure|Integrity|Family|Outabout|Fandom)-(Up|Down)-(S|M|L)$/i;

function gradedParts_(tag) {
  var m = GRADED_RE.exec(String(tag == null ? '' : tag).trim());
  if (!m) return null;
  return { kind: m[1], dial: m[2].toLowerCase(), up: m[3].toLowerCase() === 'up', band: m[4].toUpperCase() };
}

function gradedNudges_(tag) {
  var g = gradedParts_(tag);
  if (!g) return null;
  var fx = {};
  fx[g.dial] = (g.up ? 1 : -1) * BAND_DELTA[g.band];
  return fx;
}

// The tag a writer should log for a kind that moves nothing on its own.
function gradedTag_(kind, dial, up, band) {
  var d = String(dial || '').toLowerCase();
  if (GRADED_DIALS.indexOf(d) < 0) return '';
  var b = String(band || 'S').toUpperCase();
  if (!BAND_DELTA.hasOwnProperty(b)) b = 'S';
  return String(kind) + '-' + d.charAt(0).toUpperCase() + d.slice(1) + '-' + (up ? 'Up' : 'Down') + '-' + b;
}

function baseTag_(tag) {
  if (!tag) return '';
  var s = String(tag);
  var g = gradedParts_(s);                 // engine.299: <Kind>-<Dial>-<Up|Down>-<Band> -> Kind
  if (g) s = g.kind;
  var dash = s.lastIndexOf('-');
  if (dash > 0) {
    var tail = s.substring(dash + 1);
    for (var i = 0; i < CALENDAR_SUFFIXES.length; i++) {
      if (tail === CALENDAR_SUFFIXES[i]) return s.substring(0, dash);
    }
  }
  return s;
}

function scale_(fx, mult) {
  if (mult == null || mult === 1) {
    var copy = {};
    for (var k in fx) { if (fx.hasOwnProperty(k)) copy[k] = fx[k]; }
    return copy;
  }
  var out = {};
  for (var d in fx) { if (fx.hasOwnProperty(d)) out[d] = fx[d] * mult; }
  return out;
}

// tag (+ optional text) -> { dial: delta }. severityMult scales (default 1).
// Resolution: structural -> {} ; edition ; exact/normalized tag ; content rules ;
// default ambient ({} since engine.201 ruling 1 — a plain day moves nothing).
function nudgesForEvent_(tag, severityMult, text) {
  var tagS = String(tag == null ? '' : tag).trim();
  if (!tagS) return {};
  var norm = baseTag_(tagS);
  if (STRUCTURAL[norm] === true) return {};               // Compressed / CareerState
  if (EDITION_RE.test(tagS)) return scale_(EDITION_FX, severityMult);
  var graded = gradedNudges_(tagS);                        // engine.299: the graded form carries its own dial
  if (graded) return scale_(graded, severityMult);
  if (DIAL_MAP.hasOwnProperty(norm)) {
    if (PRESSURE_STATE_TAGS[norm]) {
      var pCause = pressureCauseOfText_(text);
      if (pCause && PRESSURE_CAUSE_FX[pCause]) {
        var both = scale_(DIAL_MAP[norm], 1);
        var cfx = PRESSURE_CAUSE_FX[pCause];
        for (var ck in cfx) { if (cfx.hasOwnProperty(ck)) both[ck] = (both[ck] || 0) + cfx[ck]; }
        return scale_(both, severityMult);
      }
    }
    return scale_(DIAL_MAP[norm], severityMult);
  }

  // content routing on tag + text (handles Untagged / EngineEvent / sentence-tags)
  var hay = (tagS + ' ' + (text == null ? '' : String(text))).toLowerCase();
  for (var i = 0; i < CONTENT_RULES.length; i++) {
    if (CONTENT_RULES[i].re.test(hay)) return scale_(CONTENT_RULES[i].fx, severityMult);
  }
  return scale_(DEFAULT_AMBIENT, severityMult);           // a logged ordinary day
}

// Reflection write-back composer (citizen-loop dual-tag, engine.31 Phase 2).
// The EVENT tag contributes its NON-composure dials; the AFFECT tag is the SOLE composure
// authority and contributes its FULL deltas (incl. its own non-composure dials, e.g. Resentful
// warmth -2). Additive on shared dials (Community warmth +2 + Resentful warmth -2 -> 0).
//   composure-as-affect-only is scoped HERE — the reflection path — NOT in DIAL_MAP. The
//   objective compressor/back-date path (compressLifeHistory_ fold, backdateCitizenDials) keeps
//   real-event composure (Critical -8, Divorce -5) untouched. Composing here also avoids
//   double-counting the objective event's composure: the same Divorce both folds (objective, -5)
//   and is reflected on (subjective, affect-only) — only the affect mood reaches composure.
//   A null/absent affect tag yields ZERO composure from this reflection (no event fallback).
//   engine.347 Task 12 (builder 2026-11-17: retiring hits the dials "Once"): a REFLECTION_ECHO event
//   gives nothing here. The retirement itself is the engine's own `[Retirement]` life line, folded once
//   on the objective path (family +4, drive -4); a retiree who speaks of it afterwards is living it,
//   not retiring again (POP-00001: six `Retirement` rows in C115-C116, each applied). The mood still counts.
var REFLECTION_ECHO = { 'Retirement': true };
function nudgesForReflection_(eventTag, affectTag, severityMult, text) {
  var out = {};
  var ev = REFLECTION_ECHO[baseTag_(eventTag)] === true ? {} : nudgesForEvent_(eventTag, severityMult, text);
  for (var d in ev) {
    if (ev.hasOwnProperty(d) && d !== 'composure') out[d] = (out[d] || 0) + ev[d];
  }
  var af = nudgesForEvent_(affectTag, severityMult, text);
  for (var k in af) {
    if (af.hasOwnProperty(k)) out[k] = (out[k] || 0) + af[k];
  }
  return out;
}

// true if a tag resolves to ANY dial movement (structural markers -> false).
function hasTag_(tag, text) {
  var fx = nudgesForEvent_(tag, 1, text);
  for (var k in fx) { if (fx.hasOwnProperty(k)) return true; }
  return false;
}


// ============================================================================
// engine.176 (S438) — PRESSURE TAGS: the negative pole from causes
// ----------------------------------------------------------------------------
// emitPressureTag_(ctx, row, iLife, popId, cause, text, opts)
//   cause: 'rent' | 'debt' | 'unemployed' | 'hood'
//   One pressure tag per citizen per cycle (S.pressureTagged — first writer wins:
//   Neighborhoods runs before Career/Money/Migration in Phase 5, so the hood tint
//   claims first and the collision emitters skip). First breach = Friction (Stumble
//   for unemployment); ongoing = Strain (-1); after PRESSURE_ADAPT consecutive
//   tagged cycles = adapted, nothing emitted until a clean cycle resets it.
//   Breach state is read off the citizen's own recent LifeHistory lines — no column.
//   Returns the tag written, or null (already tagged / adapted / no column).
// ============================================================================
var PRESSURE_FIRST = { rent: 'Friction', debt: 'Friction', hood: 'Friction', unemployed: 'Stumble', overwork: 'Strain' }; // engine.182: overwork is a slow burn, Strain from the first week
var PRESSURE_NO_ADAPT = { overwork: true }; // engine.182: you do not get used to yourself — desensitization is to a hostile world, not to your own drive
var PRESSURE_ONGOING = 'Strain';
var PRESSURE_RE = /\[(Friction|Strain|Stumble)\]/;
var PRESSURE_LOOKBACK = 3;   // an ongoing breach = a pressure tag within the last 3 cycles
var PRESSURE_ADAPT = 6;      // consecutive tagged cycles after which the citizen adapts
var PRESSURE_SCAN_LINES = 24;

// Y<n>C<m> — / C<m> — prefix -> absolute cycle (year-1)*52 + m; null when unstamped.
function pressureAbsCycle_(line) {
  var m = String(line || '').match(/^(?:Y(\d+))?C(\d+)\s*[—-]/);
  if (!m) return null;
  var c = parseInt(m[2], 10);
  if (m[1]) c = (parseInt(m[1], 10) - 1) * 52 + c;
  return c;
}

// 'none' | 'ongoing' | 'adapted' for the cycle about to be tagged.
function pressureState_(lifeHistory, cycle) {
  var lines = String(lifeHistory || '').split('\n');
  var tagged = {};
  for (var i = lines.length - 1; i >= 0 && i >= lines.length - PRESSURE_SCAN_LINES; i--) {
    if (!PRESSURE_RE.test(lines[i])) continue;
    var c = pressureAbsCycle_(lines[i]);
    if (c != null && c < cycle) tagged[c] = true;
  }
  var run = 0;
  for (var back = 1; back <= PRESSURE_ADAPT; back++) { if (tagged[cycle - back]) run++; else break; }
  if (run >= PRESSURE_ADAPT) return 'adapted';
  for (var lb = 1; lb <= PRESSURE_LOOKBACK; lb++) { if (tagged[cycle - lb]) return 'ongoing'; }
  return 'none';
}

// World_Config bar read — a missing key throws (ADR-0015 / engine.160 pattern:
// ensureEngine176Config_ self-arms at open, so absence means the contract did not run).
function pressureBar_(ctx, key) {
  var v = ctx && ctx.config ? Number(ctx.config[key]) : NaN;
  if (isNaN(v)) throw new Error('engine.176: World_Config ' + key + ' missing — ensureEngine176Config_ did not run (ADR-0015)');
  return v;
}

// engine.201 W1f (S449): pressure is tracked PER CAUSE. rent and hood are one lived
// exposure (housing) and share a slot; debt, unemployment and overwork are independent —
// before S449 a hood line claimed the citizen's only slot and erased their overwork.
var PRESSURE_SLOT = { rent: 'housing', hood: 'housing' };

// Consecutive text-tagged cycles ending at cycle-1 — seeds a cause's run for a row that
// has no persisted record yet (rows written before S449).
// codex review S449 P1: only lines whose text is THIS cause's own pool line count (a legacy overwork run
// must not make a first rent breach look adapted). cause omitted -> any pressure line (legacy callers).
function pressureRun_(lifeHistory, cycle, cause) {
  var lines = String(lifeHistory || '').split('\n');
  var tagged = {};
  for (var i = lines.length - 1; i >= 0 && i >= lines.length - PRESSURE_SCAN_LINES; i--) {
    if (!PRESSURE_RE.test(lines[i])) continue;
    if (cause) {
      var lt = /\]\s*(.*)$/.exec(lines[i]);
      if (!lt || pressureCauseOfText_(lt[1]) !== cause) continue;
    }
    var c = pressureAbsCycle_(lines[i]);
    if (c != null && c < cycle) tagged[c] = true;
  }
  var run = 0;
  for (var back = 1; back <= PRESSURE_ADAPT + 1; back++) { if (tagged[cycle - back]) run++; else break; }
  return run;
}

// engine.201 W1f: the cause's run lives on DialState.pressure[cause] = { n, l } — n = the
// consecutive cycles the condition has held (this one included), l = last cycle it held.
// An adapted citizen writes no line, but the record still advances, so a silent adapted
// cycle is no longer mistaken for relief (before S449 adaptation lasted exactly one cycle,
// then the pressure restarted). A cycle the cause was genuinely absent breaks the run.
// Returns n, or null when the row has no DialState to carry it (text lookback decides).
function pressureRunFromState_(ctx, row, iLife, cause, cycle) {
  var headers = ctx && ctx.ledger && ctx.ledger.headers;
  var iDS = headers && headers.indexOf ? headers.indexOf('DialState') : -1;
  if (iDS < 0 || !row[iDS]) return null;
  var ds;
  try { ds = JSON.parse(String(row[iDS])); } catch (e) { return null; }
  if (!ds || typeof ds !== 'object') return null;
  var rec = ds.pressure && ds.pressure[cause];
  var n;
  if (rec && Number(rec.l) === cycle) return Number(rec.n) || 1;        // same cycle re-entry: no double count
  if (rec && Number(rec.l) === cycle - 1) n = (Number(rec.n) || 0) + 1;
  else if (rec) n = 1;
  else if (ds.pressure && typeof ds.pressure === 'object') n = 1;   // initialized envelope: a cause with no record is new
  else n = pressureRun_(row[iLife], cycle, cause) + 1;               // pre-S449 row: seed from this cause's own lines
  if (!ds.pressure || typeof ds.pressure !== 'object') ds.pressure = {};
  ds.pressure[cause] = { n: n, l: cycle };
  row[iDS] = JSON.stringify(ds);
  return n;
}

function emitPressureTag_(ctx, row, iLife, popId, cause, text, opts) {
  if (!ctx || !row || iLife < 0 || !popId) return null;
  // engine.413 Leg 1: a child under 5 carries no rent or hood pressure line and no pressure state for them
  // (one guard for the rent path, migrationTrackingEngine.js, and the hood path, runNeighborhoodEngine.js).
  if ((cause === 'rent' || cause === 'hood') && Number(ctx.config && ctx.config.householdCarriesChildOn) === 1 && rowUnderOwnEventsAge_(ctx, row)) return null;
  // engine.413 Leg 2: the rent and the block's pressure are the household's, carried on the adults' records, not a minor's.
  if ((cause === 'rent' || cause === 'hood') && Number(ctx.config && ctx.config.youthTextureOnlyOn) === 1 && rowUnderAdultTextureAge_(ctx, row)) return null;
  var S = ctx.summary || (ctx.summary = {});
  if (!S.pressureTagged) S.pressureTagged = {};
  var slotKey = popId + '|' + (PRESSURE_SLOT[cause] || cause);
  if (S.pressureTagged[slotKey]) return null;
  var cycle = Number(S.absoluteCycle || S.cycleId || (ctx.config && ctx.config.cycleCount) || 0);
  if (!S.pressureCounts) S.pressureCounts = {};
  var n = pressureRunFromState_(ctx, row, iLife, cause, cycle);
  var state;
  if (n == null) state = pressureState_(row[iLife], cycle);              // no DialState: legacy text lookback
  else state = n > PRESSURE_ADAPT ? 'adapted' : (n > 1 ? 'ongoing' : 'none');
  if (state === 'adapted' && !PRESSURE_NO_ADAPT[cause]) { S.pressureCounts[cause + ':adapted'] = (S.pressureCounts[cause + ':adapted'] || 0) + 1; S.pressureTagged[slotKey] = 'adapted'; return null; }
  var tag = state === 'ongoing' ? PRESSURE_ONGOING : (PRESSURE_FIRST[cause] || 'Friction');
  var stamp = (typeof inWorldStamp_ === 'function') ? inWorldStamp_(ctx) : ('C' + cycle);
  var line = stamp + ' — [' + tag + '] ' + text;
  row[iLife] = row[iLife] ? row[iLife] + '\n' + line : line;
  S.pressureTagged[slotKey] = tag;
  S.pressureCounts[cause + ':' + tag] = (S.pressureCounts[cause + ':' + tag] || 0) + 1;
  if (typeof queueAppendIntent_ === 'function') {
    queueAppendIntent_(ctx, 'LifeHistory_Log',
      [ctx.now || '', popId, (opts && opts.name) || '', tag, text, (opts && opts.hood) || '', cycle],
      'pressure tag (' + cause + ')', 'citizens');
  }
  return tag;
}

// small deterministic text pools (no rng: the cause is the story, the line is color)
var PRESSURE_TEXT = {
  rent: ['rent took the biggest bite of the month again', 'did the math on the rent twice and it came out the same', 'the lease renewal letter sat on the table for three days'],
  debt: ['the card statement was the first thing read and the last thing forgotten', 'paid the minimum and looked away', 'borrowed against next month to close this one'],
  unemployed: ['another week of applications and no callback', 'checked the listings before coffee, nothing new', 'told a neighbor the job search was going fine'],
  // engine.403: the hood line fires on crime over its bar only. Ten lines approved word for word 2026-12-12 (agy draft
  // 89e9444d9) beside the one kept. They live here, not on the line library: every fold reads a pressure line's cause off
  // its exact text (pressureCauseOfText_ — compression, wake perception, backdates), and this object is that registry.
  hood: ['noticed the corner had a different crowd after dark',
    'left the porch light on past midnight when the street grew quiet',
    'took the busier avenue home rather than cutting down the side lane',
    'traded a quiet word with a neighbor by the mailboxes about keeping an eye out lately',
    'brought the folding chairs in off the stoop before turning in for the night',
    'stepped to the front window when unfamiliar voices carried down the block late',
    'double-checked the back door latch before going to bed',
    'finished the late-day errand early while the shopfronts were still bright and busy',
    'skipped the usual evening stroll and stayed in with the radio on',
    'saw the patio tables outside the café clear out earlier than usual',
    'walked a visiting friend all the way to the transit stop instead of waving from the steps'],
  overwork: ['worked through another weekend and called it fine', 'could not switch off, even at the table', 'the third late night this week, and the ceiling again at four']
};
// engine.403 (ruled 2026-12-12): the hood line's one trigger is crime over its bar (runNeighborhoodEngine_), so the two
// rent lines are out of the draw. They stay here so a line already written to a life is still read as cause 'hood'.
var PRESSURE_TEXT_RETIRED = {
  hood: ['heard the rent talk on the block turn sharp', 'the for-rent signs outnumbered the welcome mats this month']
};
function pressureText_(cause, seed) {
  var pool = PRESSURE_TEXT[cause] || PRESSURE_TEXT.rent;
  var i = Math.abs(Math.round(Number(seed) || 0)) % pool.length;
  return pool[i];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    emitPressureTag_: emitPressureTag_, pressureState_: pressureState_, pressureAbsCycle_: pressureAbsCycle_,
    pressureBar_: pressureBar_, pressureText_: pressureText_, pressureRun_: pressureRun_, pressureRunFromState_: pressureRunFromState_, PRESSURE_SLOT: PRESSURE_SLOT, PRESSURE_ADAPT: PRESSURE_ADAPT, PRESSURE_LOOKBACK: PRESSURE_LOOKBACK, PRESSURE_NO_ADAPT: PRESSURE_NO_ADAPT,
    DIAL_MAP: DIAL_MAP, CONTENT_RULES: CONTENT_RULES, STRUCTURAL: STRUCTURAL, PRESSURE_CAUSE_FX: PRESSURE_CAUSE_FX, pressureCauseOfText_: pressureCauseOfText_, PRESSURE_TEXT_RETIRED: PRESSURE_TEXT_RETIRED,
    EDITION_RE: EDITION_RE, CALENDAR_SUFFIXES: CALENDAR_SUFFIXES, DEFAULT_AMBIENT: DEFAULT_AMBIENT,
    baseTag_: baseTag_, gradedNudges_: gradedNudges_, gradedParts_: gradedParts_, gradedTag_: gradedTag_,
    GRADED_RE: GRADED_RE, GRADED_DIALS: GRADED_DIALS, BAND_DELTA: BAND_DELTA, nudgesForEvent_: nudgesForEvent_,
    nudgesForReflection_: nudgesForReflection_, REFLECTION_ECHO: REFLECTION_ECHO, hasTag_: hasTag_
  };
}
