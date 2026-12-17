/**
 * ============================================================================
 * loadEventContentLedger_ v1 (engine.38 Design A — seams Task 10)
 * ============================================================================
 *
 * Reads Event_Content_Ledger (operator-authored content tab) into
 * S.contentLedger so the phase05 generator can draw sheet-resident pool
 * lines and slot fragments instead of only hardcoded pools. Additive
 * rollout: missing tab or empty tab => S.contentLedger stays empty and
 * every generator falls back to its hardcoded pools (byte-identical cycles).
 *
 * S.contentLedger = {
 *   lines:     { poolKey: [entry] },   // Kind=line  — complete pool lines, may carry $SLOT tokens
 *   fragments: { slot:    [entry] },   // Kind=fragment — fills one $SLOT
 *   skipped:   N                       // rows rejected fail-closed (see rules below)
 * }
 * entry = { text, tags, weight, conditions, grain }
 *   conditions = compiled predicate terms (parsed ONCE here, evaluated
 *   per-citizen in phase05 — never re-parse strings across 900+ rows).
 *
 * Fail-closed row rules (S289 critique — a typo must NARROW, never widen):
 *   - Kind not line|fragment|pool                     => skip + count
 *   - line without PoolKey / fragment without Slot    => skip + count
 *   - fragment whose Text carries a $SLOT token       => skip + count
 *     (a fragment fills a slot, it cannot open one: the composer replaces
 *     only the line's own tokens, so "$MOOD" as a MOOD fragment printed raw
 *     into LifeHistory C104–C111, live ECL row 291)
 *   - empty Text                                      => skip + count
 *   - line whose FIRST tag is not a recognized source => skip + count
 *     (primaryFromTags falls through to 'Daily' on unknown sources; a new
 *     source needs its primaryFromTags branch in the SAME commit that seeds
 *     the pool — keep SOURCE_WHITELIST below in sync with that switch)
 *   - Conditions term with unknown field/op/enum      => skip + count
 *     (an enum value may list alternatives with |; each one must be a known
 *     value and none may be empty — engine.387)
 *   - Kind=pool (engine.393 (a)): a PoolKey's draw weight, Text blank. Skip + count
 *     on: Weight blank / 0 / not a finite number > 0; a non-blank Conditions cell;
 *     a PoolKey that is neither exact nor a family `<prefix>.*`; an owner prefix
 *     (civicRole. lifeEvent. casino. scandal.) or occupation.transit, exact or
 *     covered by a family; two rows for the same exact key or the same family
 *     (both skip, the key stays at 1). Out: S.contentLedger.poolWeights =
 *     { exact: {key: w}, family: [{prefix, w}] } (longest prefix first); folded
 *     into contentHash only when one is kept.
 *   - Active = 'no'                                   => skip silently (kill
 *     switch, not an authoring error — NOT counted in skipped)
 *
 * Read-only — no sheet writes, no intents. ES5-safe.
 * Plan: docs/plans/2026-07-01-persistence-seams-content-ledger.md Design A + §Pool injection.
 * ============================================================================
 */

// Mirror of the source: branches in generateCitizensEvents.js primaryFromTags().
// A ledger line routes dials through its source tag; unknown source would
// silently route 'Daily', so unknown => row rejected at load (S289 rule 2).
var CONTENT_LEDGER_SOURCE_WHITELIST = {
  'source:qol': 1, 'source:media': 1, 'source:weather': 1, 'source:fame': 1,
  'source:prevEvening': 1, 'source:nbhdState': 1, 'source:faith': 1,
  'source:neighborhood': 1, 'source:firstFriday': 1, 'source:creationDay': 1,
  'source:holiday': 1, 'source:sports': 1, 'source:occupation': 1,
  'source:continuity': 1, 'source:homeLife': 1, 'source:reflection': 1,
  'source:identity': 1, 'source:listening': 1, 'source:groove': 1,
  'source:civicNews': 1, 'source:bias': 1, 'source:retirement': 1,
  'source:curiosity': 1, 'source:communityLife': 1,
  'source:civicRole': 1,   // engine.286 Task 6: civicRole.* pools, drawn only by runCivicRoleEngine_
  'source:casino': 1,      // engine.373: casino.* pools, drawn only by the casino (casinoLedgerEngine casinoEclText_)
  'source:chaos': 1,       // engine.395 Task 6: chaos.* / chaosScene.* pools, drawn only by the chaos cars (chaosCarsEngine chaosEclPick_)
  'source:lifeEvent': 1,   // engine.286 Task 2: lifeEvent.* pools, drawn only by the promotion die (runCareerEngine) and the home die (generationalWealthEngine)
  // Live engine sources whose Daily fold is BY DESIGN (primaryFromTags
  // fall-through is the deliberate ambient route for these — see the S280
  // depth-step comment there). Whitelisted S298 so authored rows can extend
  // these pools; typos still fail closed by matching neither block.
  'source:economy': 1, 'source:chaos': 1, 'source:sentiment': 1,
  'source:season': 1, 'source:age': 1, 'source:familyLife': 1,
  // research.27 2.3 (S376): the show. Whitelisted in the SAME commit as its
  // primaryFromTags branch (pilot rows Reputation, audience rows Personal), per the rule above — without both,
  // an authored UNDOCKED row would be rejected at load and nobody would know why.
  'source:undocked': 1,
  // engine.391: scandal.* pools, drawn only by the scandal roll (citizenScandal.js, the shared ECL urn); the
  // Phase-5 generator skips the prefix (generateCitizensEvents.js), so no citizen without a fact draws one.
  'source:scandal': 1,
  // engine.404: careVisit.* pools, drawn only by the small-visit pass (careVisitEngine.js careVisitLine_); the
  // Phase-5 generator skips the prefix (generateCitizensEvents.js), so the lines reach only a person seen that week.
  'source:careVisit': 1,
  // engine.398: crime.victim.* pools, drawn only by the victim pass (crimeVictimEngine.js crimeVictimLine_); the
  // Phase-5 generator skips the prefix (generateCitizensEvents.js), so the lines reach only a victim of the week's crime.
  'source:crimeVictim': 1,
  // civic.55 T3: mayorVisit.* pools, drawn only by the Mayor's visit pass (mayorVisitEngine.js); the Phase-5
  // generator skips the prefix (generateCitizensEvents.js), so the lines reach only her and the person she met.
  'source:mayorVisit': 1
};

// Conditions micro-DSL (S289 resolver table — vocab locked to code enums).
// field -> { kind: 'num'|'flag'|'enum', values: {..} for enums }
var CONTENT_LEDGER_DSL_FIELDS = {
  wealth:       { kind: 'num' },     // citizen row WealthLevel
  children:     { kind: 'num' },     // citizen row children count
  displacement: { kind: 'num' },     // S.neighborhoodState[hood].displacementPressure
  married:      { kind: 'flag' },    // citizen row marital == 'married'
  retired:      { kind: 'flag' },    // citizen row status == 'retired'
  ageband:      { kind: 'enum', values: { youth: 1, youngAdult: 1, adult: 1, senior: 1 } },
  hood:         { kind: 'str' },     // citizen row neighborhood (exact match)
  season:       { kind: 'str' },     // cycle ctx season
  // engine.67 step 5 (S325): life-state vocabulary — authors aim content at who
  // a citizen IS. Values mirror deriveLifeState_ (citizenContextBuilder.js).
  // ageband stays for back-compat; band is the finer 6-band split (child/teen
  // finally addressable). Eval is case-insensitive; enum keys are canonical.
  lifestate:    { kind: 'enum', values: { student: 1, working: 1, retired: 1, none: 1, unemployed: 1 } }, // engine.390 U8: looking-for-work rows key on lifestate=unemployed
  band:         { kind: 'enum', values: { child: 1, teen: 1, youth: 1, youngAdult: 1, adult: 1, senior: 1 } },
  occupation:   { kind: 'str' },     // citizen row Occupation (exact match, case-insensitive at eval)
  // engine.350 (builder 2026-11-18, on who draws a line about a named workplace: "Which ever it logical to
  // how life works"): the citizen's employer, by Business_Ledger id (the ledger's EmployerBizId). A line about
  // badging into an office goes to the people who work there, whatever their title or their money. A str
  // term's value may list alternatives with | (employer=BIZ-00001|BIZ-00002): any one matches.
  employer:     { kind: 'str' },
  // engine.380 (builder 2026-12-08: "these shouldn't be vague as now we know where citizens work"): the kind of
  // employer on the ledger — biz (a Business_Ledger employer of record), self (SELF_EMPLOYED), untracked (UNTRACKED, a
  // job off the ledger), none (blank). Lets a row say who it is for without listing ids; who counts as employed for a
  // given line is the row's to say (plan engine.380 Q1).
  employerclass: { kind: 'enum', values: { biz: 1, self: 1, untracked: 1, none: 1 } },
  // engine.380 R5 ("Working trades only", builder 2026-12-09): the clock a citizen lives on (ClockMode), so a row can
  // leave the sports layer out (clock!=game). Case-blind; a blank cell reads engine, as the generator's mode does.
  clock:        { kind: 'enum', values: { engine: 1, game: 1, civic: 1, media: 1 } },
  tier:         { kind: 'num' },     // citizen row Tier
  heritage:     { kind: 'enum', values: { none: 1, founding: 1, established: 1, prominent: 1, dynasty: 1 } },
  // engine.68 (S325): fame joins the authoring surface — the library can aim
  // content at the culturally known (fame = Cultural_Ledger FameScore via
  // UniverseLinks; 0 below the 25 bar). culdomain: Arts/Sports/Community etc.
  fame:         { kind: 'num' },
  culdomain:    { kind: 'str' },
  // engine.97 (S357): numeric age — parenting bands live in the sheet as
  // ordinary conditions (age>=41; age<=50), retunable without a deploy.
  // Reads lifeState.age (deriveLifeState_); null age fails any age term.
  age:          { kind: 'num' },
  // engine.79 items 4 (S357): trajectory vocabulary — content aimed at a
  // hood's DIRECTION, not just its level. Reads S.neighborhoodState[hood]
  // (neighborhoodTrajectoryEngine); blank trajectory fails both terms.
  hoodtrend:    { kind: 'enum', values: { decay: 1, steady: 1, growth: 1 } },
  momentum:     { kind: 'num' },
  // research.27 Phase 2.3 (S376): UNDOCKED color. `undocked` is true only when
  // an APPROVED feed is loaded for the cycle — an unapproved or absent feed
  // leaves it false and every UNDOCKED-conditioned row fails closed, which is
  // the intended default. warmth/drive are the citizen's live dials (0-100,
  // base+mood clamped) so the show's color can be aimed at who reacts to it:
  // the warm talk about the pilots, the driven track the standings.
  // Missing DialState leaves both null, which fails any warmth/drive term
  // without touching rows that only condition on `undocked`.
  undocked:     { kind: 'flag' },
  // Pilot-scoped: true only for the citizens actually flying this cycle.
  // `undocked` is citywide (the show aired); `undockedpilot` is personal (you
  // were on it). Without this the protagonists of the episode draw the same
  // lines as everyone watching from Oakland.
  undockedpilot: { kind: 'flag' },
  // engine.349 Task 14 (builder 2026-11-18: "make the middle count"): a dial term with
  // < <= > >= is not a cliff. The row is offered at a share of its Weight that runs from
  // nothing 10 points short of the number to all of it 10 points past (warmth>=60: 50 -> 0,
  // 55 -> a quarter, 60 -> half, 70 -> whole). `dial: true` marks the fields read that way;
  // = and != on a dial stay exact.
  warmth:       { kind: 'num', dial: true },
  drive:        { kind: 'num', dial: true },
  // engine.208: Dial 9, the citizen's live fandom (base+mood, 0-100); null fails the term
  fandom:       { kind: 'num', dial: true },
  bereaved:     { kind: 'num' },     // Cycles since DialState.grief.l
  charged:      { kind: 'num' },     // Cycles since latest Judicial_Ledger.ArrestCycle
  defaulted:    { kind: 'num' },     // Cycles since DialState.debtDefault.l
  rival:        { kind: 'flag' },    // active rivalry or sports_rival bond
  hooddeaths:   { kind: 'num' },     // tracked Death lines in the hood window
  hoodcharged:  { kind: 'num' },     // Judicial_Ledger arrests in the hood window
  hoodhospital: { kind: 'num' },     // Hospitalized + Critical lines
  hoodclosed:   { kind: 'num' },     // stamped RoutineRetrenched LifeHistory lines
  // engine.290 move 6: this working citizen drew a commute moment this cycle
  // (the transit gate — disruption or a chaos-train hood, 0.30 affected / 0.12
  // elsewhere — computed once in generateCitizensEvents_)
  transitdisrupted: { kind: 'flag' },
  // The clubs' run this week (builder 2026-11-29: "id rather set conditions the be lazy and turn things of"):
  // a library line that states a result is offered only in a week that has it. asstreak / oaksstreak = the
  // run after the club's last game row this Cycle (S.sportsWeek[team].streakRun): W3 -> 3, L2 -> -2, no game
  // or no Streak typed -> 0. clubwon = an Oakland club's last game this Cycle was a win.
  // asseason = the A's feed rows this Cycle carry a SeasonType other than off-season (S.sportsSeasonByTeam;
  // no A's row = not in season). asplayed / oaksplayed = that club played a game this Cycle (S.sportsWeek g > 0);
  // clubplayed = either did.
  asstreak:     { kind: 'num' },
  oaksstreak:   { kind: 'num' },
  clubwon:      { kind: 'flag' },
  asseason:     { kind: 'flag' },
  asplayed:     { kind: 'flag' },
  oaksplayed:   { kind: 'flag' },
  clubplayed:   { kind: 'flag' },
  // pipeline.125 (builder 2026-12-04: "lines follow the night"): what this pilot's nights airing this Cycle did,
  // folded by loadUndockedFeed_ into S.undockedPilotNight. pilotpoints = Σ PointsDelta, pilotcredits = Σ
  // CreditsDelta, pilotcontracts = nights flagged `contract`. A blank night nulls that field, so the term fails
  // closed; a citizen not flying this Cycle reads null on all three.
  pilotpoints:    { kind: 'num' },
  pilotcredits:   { kind: 'num' },
  pilotcontracts: { kind: 'num' },
  // engine.387 (builder 2026-12-09: "consider the ECL to have as much variety as possible"): last night, as the
  // carried snapshot holds it (S.previousEvening, finalizeCycleState.js). A source:prevEvening line speaks of the
  // snapshot's Cycle, so these read the snapshot, never this Cycle's sports week. No snapshot, or a field it does
  // not carry, nulls the term and the row fails closed. nightvibe = the vibe buildNightLife.js set (a carried
  // 'normal' matches none); nightvolume = that night's volume; nightsafety = cityEveningSystems.js's safety word;
  // nightclubplayed / nightasplayed / nightoaksplayed = a club played that night (snapshot clubNight, the feed's
  // g > 0); nightclubphase = the phase of the games played that night (snapshot nightClubPhase).
  nightvibe:      { kind: 'enum', values: { steady: 1, celebratory: 1, 'festive-spooky': 1, 'art-scene': 1, 'community-pride': 1,
    'sports-fever': 1, 'game-night': 1, lively: 1, active: 1, quiet: 1, 'weather-muted': 1, tense: 1, cozy: 1 } },
  nightvolume:    { kind: 'num' },
  nightsafety:    { kind: 'enum', values: { calm: 1, normal: 1, cautious: 1, uneasy: 1, tense: 1, 'festive-crowded': 1, 'art-walk-energy': 1 } },
  nightclubplayed: { kind: 'flag' },
  nightasplayed:  { kind: 'flag' },
  nightoaksplayed: { kind: 'flag' },
  nightclubphase: { kind: 'enum', values: { 'off-season': 1, 'spring-training': 1, preseason: 1, 'early-season': 1, 'regular-season': 1,
    'mid-season': 1, 'late-season': 1, 'post-season': 1, playoffs: 1, championship: 1 } },   // SPORTS_PHASE_DEPTH_'s phases (applySportsSeason.js)
  // engine.387: the citizen's live out-and-about dial (0-100), as warmth / drive / fandom: who goes out, who stays in
  outabout:       { kind: 'num', dial: true },
  // engine.393 (b) (builder 2026-12-10 W1): this Cycle's sports phase, canonical (canonicalSportsPhase_ of
  // S.sportsSeason, the deeper club), read once a Cycle by the generator — so a row can say playoff week or title week
  // the way the coded sports-week lists did. clubplayed still says whether a game was on.
  clubphase:      { kind: 'enum', values: { 'off-season': 1, 'spring-training': 1, preseason: 1, 'early-season': 1, 'regular-season': 1,
    'mid-season': 1, 'late-season': 1, 'post-season': 1, playoffs: 1, championship: 1 } },   // SPORTS_PHASE_DEPTH_'s phases (applySportsSeason.js)
  // engine.393 (c) (W2): the citizen's care group (careGroupOf_, utilities/careRule.js) — none while careLinePoolsOn
  // is 0. A care.* row carries a positive care=<group> term, never != (at 0 everyone reads none).
  care:           { kind: 'enum', values: { none: 1, hospital: 1, mending: 1, custody: 1 } }
};

/**
 * Parse one Conditions cell into compiled terms, or null if any term is
 * invalid (fail-closed: the caller skips the whole row).
 * Grammar: ';'-joined AND terms. Term = flag name, or field op value
 * with op in <= >= < > = !=.
 */
function parseContentConditions_(raw) {
  var s = (raw == null ? '' : String(raw)).trim();
  if (!s) return [];
  var parts = s.split(';');
  var terms = [];
  for (var i = 0; i < parts.length; i++) {
    var t = parts[i].trim();
    if (!t) continue;
    var m = t.match(/^([A-Za-z]+)\s*(<=|>=|!=|<|>|=)\s*(.+)$/);
    if (!m) {
      // bare flag form
      var spec0 = CONTENT_LEDGER_DSL_FIELDS[t];
      if (!spec0 || spec0.kind !== 'flag') return null;
      terms.push({ f: t, op: 'flag' });
      continue;
    }
    var field = m[1];
    var op = m[2];
    var valRaw = m[3].trim();
    var spec = CONTENT_LEDGER_DSL_FIELDS[field];
    if (!spec) return null;
    if (spec.kind === 'flag') return null;               // flags take no operator
    if (spec.kind === 'num') {
      var n = Number(valRaw);
      if (isNaN(n)) return null;
      var numTerm = { f: field, op: op, v: n };
      if (spec.dial && op !== '=' && op !== '!=') numTerm.soft = true;   // engine.349 Task 14: a share, not a cliff
      terms.push(numTerm);
      continue;
    }
    // enum / str take only equality ops
    if (op !== '=' && op !== '!=') return null;
    if (spec.kind === 'enum') {
      // engine.387: an enum value may list alternatives with | (band=adult|senior), as a str value may (the
      // evaluator splits and trims them). Each trimmed alternative is checked against the field's values, case
      // as written; an empty alternative (band=adult|, band=|adult) or a typo fails the row closed.
      var alts = valRaw.split('|');
      for (var ai = 0; ai < alts.length; ai++) {
        var alt = alts[ai].trim();
        if (!alt || !spec.values.hasOwnProperty(alt)) return null;
      }
    }
    terms.push({ f: field, op: op, v: valRaw });
  }
  return terms;
}

// S329 (Grok review item 6): djb2 step over loaded-row identity strings —
// deterministic content fingerprint, 32-bit, cheap in the load loop.
function contentLedgerHashStep_(h, s) {
  s = String(s);
  for (var i = 0; i < s.length; i++) {
    h = (((h << 5) + h) + s.charCodeAt(i)) >>> 0;
  }
  return h;
}

// engine.393 (a): pool-weight rows. The owner prefixes are drawn by their own engines (the generator skips them) and
// the commute pool's odds are its gate's (transitCommuteMass_) — a pool row never sets them (plan §Design (a)).
// Kept in step with the generator's owner skips (generateCitizensEvents.js, the ECL injection loop): chaos. / chaosScene.
// (engine.395), careVisit. (engine.404) and crime.victim. (engine.398) came to main after the e393 cut.
var CONTENT_LEDGER_POOL_OWNED_ = ['civicRole.', 'lifeEvent.', 'casino.', 'scandal.', 'chaos.', 'chaosScene.', 'careVisit.', 'crime.victim.', 'mayorVisit.'];
var CONTENT_LEDGER_POOL_TRANSIT_ = 'occupation.transit';
var CONTENT_LEDGER_POOL_EXACT_RE_ = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*$/;
var CONTENT_LEDGER_POOL_FAMILY_RE_ = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9_-]+)*\.\*$/;

/** A pool row's key: { exact: key } | { prefix: 'a.b.' } | null (malformed or owned). */
function contentLedgerPoolRowKey_(poolKey) {
  var k = String(poolKey || '');
  var o;
  if (CONTENT_LEDGER_POOL_EXACT_RE_.test(k)) {
    if (k === CONTENT_LEDGER_POOL_TRANSIT_) return null;
    for (o = 0; o < CONTENT_LEDGER_POOL_OWNED_.length; o++) if (k.indexOf(CONTENT_LEDGER_POOL_OWNED_[o]) === 0) return null;
    return { exact: k };
  }
  if (CONTENT_LEDGER_POOL_FAMILY_RE_.test(k)) {
    var prefix = k.slice(0, -1);   // 'unemployed.*' -> 'unemployed.'
    // a family that covers an owned prefix or the commute pool (occupation.*, civicRole.*) is refused
    if (CONTENT_LEDGER_POOL_TRANSIT_.indexOf(prefix) === 0) return null;
    for (o = 0; o < CONTENT_LEDGER_POOL_OWNED_.length; o++) {
      var own = CONTENT_LEDGER_POOL_OWNED_[o];
      if (own.indexOf(prefix) === 0 || prefix.indexOf(own) === 0) return null;
    }
    return { prefix: prefix };
  }
  return null;
}

/** The pool weight a loaded PoolKey draws at (1 with none): an exact row, else the longest family prefix. */
function contentLedgerPoolWeightOf_(poolWeights, poolKey) {
  if (!poolWeights) return 1;
  if (poolWeights.exact && poolWeights.exact.hasOwnProperty(poolKey)) return poolWeights.exact[poolKey];
  var fam = poolWeights.family || [];
  for (var i = 0; i < fam.length; i++) if (String(poolKey).indexOf(fam[i].prefix) === 0) return fam[i].w;
  return 1;
}

function loadEventContentLedger_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  S.contentLedger = { lines: {}, fragments: {}, skipped: 0, contentHash: '' };
  var contentHash = 5381;

  var sheet = ctx.ss.getSheetByName('Event_Content_Ledger');
  if (!sheet) return;

  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return;

  var header = values[0];
  function idx(n) { return header.indexOf(n); }

  var iKind = idx('Kind');
  var iPool = idx('PoolKey');
  var iSlot = idx('Slot');
  var iText = idx('Text');
  var iWeight = idx('Weight');
  var iCond = idx('Conditions');
  var iTags = idx('Tags');
  var iGrain = idx('Grain');
  var iActive = idx('Active');

  if (iKind < 0 || iText < 0) return;

  function cell(row, i) { return i >= 0 ? String(row[i] == null ? '' : row[i]).trim() : ''; }

  var rows = values.slice(1);
  var loadedLines = 0, loadedFragments = 0;
  var poolRows = {}, poolOrder = [];   // engine.393 (a)

  for (var r = 0; r < rows.length; r++) {
    var row = rows[r];
    var kind = cell(row, iKind).toLowerCase();
    var text = cell(row, iText);
    if (!kind && !text) continue;                        // blank spacer row — ignore silently

    if (cell(row, iActive).toLowerCase() === 'no') continue;  // kill switch, not an error

    if (kind === 'pool') {   // engine.393 (a): buffered; folded after the duplicate check (agy RF2)
      var pwRaw = cell(row, iWeight), pw = Number(pwRaw);
      var pk = contentLedgerPoolRowKey_(cell(row, iPool));
      if (pwRaw === '' || !isFinite(pw) || !(pw > 0) || cell(row, iCond) !== '' || !pk) { S.contentLedger.skipped++; continue; }
      var pid = pk.exact ? 'x|' + pk.exact : 'f|' + pk.prefix;
      if (!poolRows[pid]) { poolRows[pid] = { key: pk, w: pw, n: 0 }; poolOrder.push(pid); }
      poolRows[pid].n++;
      continue;
    }
    if (kind !== 'line' && kind !== 'fragment') { S.contentLedger.skipped++; continue; }
    if (!text) { S.contentLedger.skipped++; continue; }

    var conditions = parseContentConditions_(cell(row, iCond));
    if (conditions === null) { S.contentLedger.skipped++; continue; }

    var tags = [];
    var tagsRaw = cell(row, iTags);
    if (tagsRaw) {
      var tp = tagsRaw.split(',');
      for (var ti = 0; ti < tp.length; ti++) {
        var tag = tp[ti].trim();
        if (tag) tags.push(tag);
      }
    }

    var wRaw = cell(row, iWeight);
    var weight = wRaw === '' ? 1 : Number(wRaw);
    if (isNaN(weight)) weight = 1;

    var entry = {
      text: text,
      tags: tags,
      weight: weight,
      conditions: conditions,
      grain: cell(row, iGrain).toLowerCase()
    };

    if (kind === 'line') {
      var poolKey = cell(row, iPool);
      if (!poolKey) { S.contentLedger.skipped++; continue; }
      // S289 rule 2: first tag must be a recognized source: tag or the line
      // would silently route 'Daily' via primaryFromTags fall-through.
      if (!tags.length || !CONTENT_LEDGER_SOURCE_WHITELIST[tags[0]]) { S.contentLedger.skipped++; continue; }
      if (!S.contentLedger.lines[poolKey]) S.contentLedger.lines[poolKey] = [];
      S.contentLedger.lines[poolKey].push(entry);
      contentHash = contentLedgerHashStep_(contentHash, kind + '|' + poolKey + '|' + text);
      loadedLines++;
    } else {
      var slot = cell(row, iSlot);
      if (!slot) { S.contentLedger.skipped++; continue; }
      if (/\$[A-Z_]+/.test(text)) { S.contentLedger.skipped++; continue; }
      if (!S.contentLedger.fragments[slot]) S.contentLedger.fragments[slot] = [];
      S.contentLedger.fragments[slot].push(entry);
      contentHash = contentLedgerHashStep_(contentHash, 'fragment|' + slot + '|' + text);
      loadedFragments++;
    }
  }

  // engine.393 (a): pool weights. A key or family named twice keeps neither (both rows count as skipped). Families
  // longest prefix first, so the most specific one wins. Hashed in tab order, only when a row is kept — with no
  // pool rows the hash is the line-and-fragment hash of before.
  var poolWeights = { exact: {}, family: [] }, poolKept = 0;
  for (var po = 0; po < poolOrder.length; po++) {
    var pr = poolRows[poolOrder[po]];
    if (pr.n > 1) { S.contentLedger.skipped += pr.n; continue; }
    if (pr.key.exact) poolWeights.exact[pr.key.exact] = pr.w;
    else poolWeights.family.push({ prefix: pr.key.prefix, w: pr.w });
    contentHash = contentLedgerHashStep_(contentHash, 'pool|' + (pr.key.exact || pr.key.prefix + '*') + '|' + pr.w);
    poolKept++;
  }
  poolWeights.family.sort(function (a, b) { return b.prefix.length - a.prefix.length; });
  if (poolKept) S.contentLedger.poolWeights = poolWeights;
  S.contentLedger.poolWeightCount = poolKept;

  S.contentLedger.lineCount = loadedLines;
  S.contentLedger.fragmentCount = loadedFragments;
  // S329 (Grok review item 6): content hash — replay/audit honesty under
  // auto-active drafting. Same cycle N with a different ledger head is now
  // detectable: the hash rides the Content_Telemetry row Phase 5 appends.
  S.contentLedger.contentHash = contentHash.toString(16);

  // Fail-closed rejections are silent by design in the pools; make them loud
  // in the execution log so an authoring mistake (bad source tag, bad enum)
  // is visible the cycle it lands, not sessions later (S289 rehearsal: a
  // source:economy fixture row was skipped exactly as designed — and nothing
  // said so anywhere).
  if (S.contentLedger.skipped > 0) {
    Logger.log('[ContentLedger] ' + S.contentLedger.skipped + ' row(s) skipped fail-closed; ' +
      loadedLines + ' lines / ' + loadedFragments + ' fragments loaded.');
  }
}

/**
 * ============================================================================
 * loadUndockedFeed_ — Undocked_Feed tab -> S.undockedFeedEntries
 * ============================================================================
 * research.27 2.3 item 4. The transport half lives on disk and in
 * scripts/undockedShowGate.js --push; this is the engine end.
 *
 * Lives here rather than in its own file because loadEventContentLedger.js
 * already owns the `undocked` DSL field — the flag and its source stay
 * together, so a reader cannot drift from the vocabulary it feeds.
 *
 * TargetCycle, not Cycle: Cycle is provenance (the cycle flown), TargetCycle is
 * when the episode AIRS, stamped by the pusher. An episode approved after its
 * cycle closed airs in a later one instead of silently never airing.
 *
 * Read-only and stateless — writes nothing, marks nothing consumed. A cycle
 * re-run produces the same result, which is why no "applied" bookkeeping is
 * needed on the tab. Missing tab is a no-op (same contract as the ECL above),
 * because a world without the show must still run.
 */
function loadUndockedFeed_(ctx) {
  var S = ctx.summary || (ctx.summary = {});
  S.undockedFeedEntries = [];
  S.undockedPilots = {};
  // research.29 Move 4 (engine.291): the board, as the engine knows it. The same
  // recompute scripts/undockedStandings.js runs over every row that has aired
  // (TargetCycle <= this cycle). research.31 (builder ruling C, 2026-10-30): the
  // board ranks cumulative PointsDelta (the game's own achievement points), then
  // cumulative CreditsDelta, then POPID. Blank is not zero — a blank cell moves
  // no total — and every pilot with an aired row is on the board. Read by the
  // Phase-5 $LEADER entity slot; a Holder cell can be blank on the feed, so the
  // reader resolves the name from the ledger and falls back to leaderHolder.
  S.undockedBoard = { leaderPopId: '', leaderHolder: '', leaderPoints: null, leaderCredits: null,
    points: {}, totals: {}, cycleTotals: {}, cycleUnread: {}, ranking: [] };
  // engine.391 (agy F2): ranking = every board POPID, best first, by the same comparator that names the leader below
  // (before K: points, credits, POPID; from K: points, credits, first to reach the score, POPID). Read by the night
  // draw's standing lean (buildEveningFamous.js nightPilotMultipliers_).
  // engine.373 D1: cycleTotals[pop][TargetCycle] = that aired Cycle's PointsDelta total (the casino's house line on a
  // pilot's points); cycleUnread[pop][TargetCycle] = true when any night of it is not read yet. Order-free.
  // pipeline.125: S.undockedPilotNight[pop] = { points, credits, contracts, nights } over this Cycle's airing rows
  // (TargetCycle == cycle) — the pilotpoints / pilotcredits / pilotcontracts DSL fields. A blank night makes that
  // field null for the Cycle (it stays null: a later read night does not revive it), so a line fails closed.
  S.undockedPilotNight = {};

  var ss = ctx.ss;
  if (!ss) return;
  var sheet = ss.getSheetByName('Undocked_Feed');
  if (!sheet) return;                       // show not wired in this world — fine

  var data = sheet.getDataRange().getValues();
  if (!data || data.length < 2) return;
  var h = data[0];
  var iTarget = h.indexOf('TargetCycle');
  var iPop = h.indexOf('POPID');
  if (iTarget < 0 || iPop < 0) return;      // malformed tab: stay closed, never guess

  var cycle = Number(S.cycle || (ctx.config && ctx.config.cycleCount) || 0);
  if (!cycle) return;                       // no cycle -> cannot match -> fail closed

  // pipeline.125: K = the first TargetCycle scored in game points (0 = off). Seeded by ensurePipeline125Config_
  // before any Cycle write; absent or not a whole number >= 0 stops here by name (ADR-0015 §4), never a default.
  var gameFromRaw = ctx.config ? ctx.config.undockedGamePointsFrom : undefined;
  var gameFrom = Number(gameFromRaw);
  if (gameFromRaw === '' || gameFromRaw == null || typeof gameFromRaw === 'boolean' ||
      !isFinite(gameFrom) || gameFrom < 0 || Math.floor(gameFrom) !== gameFrom) {
    throw new Error('pipeline.125: World_Config undockedGamePointsFrom missing or not a whole number >= 0 — ensurePipeline125Config_ did not run (ADR-0015)');
  }

  var col = function (name) { return h.indexOf(name); };
  var iCycle = col('Cycle'), iHolder = col('Holder'), iEp = col('EpisodeId'),
      iCredits = col('CreditsDelta'), iPoints = col('PointsDelta'), iSystems = col('Systems'),
      iCombat = col('CombatEvents'), iMishap = col('MishapCount'),
      iMag = col('Magnitude'), iFlags = col('Flags'), iShare = col('PointsShare');
  var num = function (row, i) {
    if (i < 0) return null;
    var raw = row[i];
    // Blank is NOT zero. CreditsDelta is nullable by contract, and a blank
    // reading as 0 would render a pilot phantom-even in any standings built on
    // this — the failure that would look fine for months.
    if (raw === '' || raw == null) return null;
    var n = Number(raw);
    return isNaN(n) ? null : n;
  };
  var list = function (row, i) {
    if (i < 0 || row[i] === '' || row[i] == null) return [];
    return String(row[i]).split(',').map(function (s) { return s.trim(); })
      .filter(function (s) { return s.length; });
  };

  var boardHolder = {};
  // pipeline.125 (builder 2026-12-04: ties "broken by credits, then first to reach the score"): the tab row index
  // where the pilot's running PointsDelta total last strictly rose. Rows are in flight order on the tab, so an
  // earlier row reached the score first. Read only by the K tiebreak below; same rule as scripts/undockedStandings.js.
  var boardRise = {};
  for (var r = 1; r < data.length; r++) {
    var row = data[r];
    var target = Number(row[iTarget]);
    var pop = String(row[iPop] == null ? '' : row[iPop]).trim().toUpperCase();
    if (!pop) continue;
    if (target <= cycle) {
      var aired = num(row, iCredits);
      var airedPts = num(row, iPoints);
      S.undockedBoard.totals[pop] = (S.undockedBoard.totals[pop] || 0) + (aired === null ? 0 : aired);
      S.undockedBoard.points[pop] = (S.undockedBoard.points[pop] || 0) + (airedPts === null ? 0 : airedPts);
      if (airedPts !== null && airedPts > 0) boardRise[pop] = r;
      if (iPoints >= 0) {
        var ct = S.undockedBoard.cycleTotals[pop] || (S.undockedBoard.cycleTotals[pop] = {});
        ct[target] = Math.round(((ct[target] || 0) + (airedPts === null ? 0 : airedPts)) * 100) / 100;
        if (airedPts === null) (S.undockedBoard.cycleUnread[pop] || (S.undockedBoard.cycleUnread[pop] = {}))[target] = true;
      }
      var bh = iHolder >= 0 ? String(row[iHolder] || '').trim() : '';
      if (bh) boardHolder[pop] = bh;
    }
    if (target !== cycle) continue;
    var feedEntry = {
      popId: pop,
      holder: iHolder >= 0 ? String(row[iHolder] || '').trim() : '',
      episodeId: iEp >= 0 ? String(row[iEp] || '').trim() : '',
      flownCycle: num(row, iCycle),
      creditsDelta: num(row, iCredits),
      // undefined = the tab has no PointsDelta column (pre-research.31); null = this
      // night's points are not read yet — the night bet will not settle on it.
      pointsDelta: iPoints < 0 ? undefined : num(row, iPoints),
      combatEvents: num(row, iCombat),
      mishapCount: num(row, iMishap),
      magnitude: num(row, iMag),
      systems: list(row, iSystems),
      flags: list(row, iFlags)
    };
    // pipeline.125: the night's share-scale points (the old board's score), kept beside a game-scale PointsDelta
    // so a points over/under placed before K settles on the scale it was placed on. Only set when the tab has
    // the column (a 13-column tab leaves the entry as it was); null = blank cell.
    if (iShare >= 0) feedEntry.pointsShare = num(row, iShare);
    S.undockedFeedEntries.push(feedEntry);
    // POPID index so a per-citizen check is O(1) inside the Phase-5 loop
    // rather than a scan per citizen across ~960 rows.
    S.undockedPilots[pop] = true;

    // pipeline.125: the pilot's night fold. Several nights in one Cycle add up (the casino's Cycle-total fold).
    var pn = S.undockedPilotNight[pop] ||
      (S.undockedPilotNight[pop] = { points: 0, credits: 0, contracts: 0, nights: 0 });
    pn.nights++;
    var nightPts = num(row, iPoints), nightCr = num(row, iCredits);
    pn.points = (pn.points === null || nightPts === null) ? null : Math.round((pn.points + nightPts) * 100) / 100;
    pn.credits = (pn.credits === null || nightCr === null) ? null : Math.round((pn.credits + nightCr) * 100) / 100;
    if (pn.contracts !== null) {
      if (iFlags < 0 || row[iFlags] === '' || row[iFlags] == null) {
        pn.contracts = null;
      } else {
        var nightFlags = feedEntry.flags;
        for (var nf = 0; nf < nightFlags.length; nf++) {
          if (nightFlags[nf].toLowerCase() === 'contract') pn.contracts++;
        }
      }
    }
  }

  var boardPops = Object.keys(S.undockedBoard.totals).sort();
  if (!(gameFrom > 0 && cycle >= gameFrom)) {
    for (var bp = 0; bp < boardPops.length; bp++) {
      var bpop = boardPops[bp];
      var bpts = S.undockedBoard.points[bpop], bt = S.undockedBoard.totals[bpop];
      // POPIDs run ascending, so a strict "better" keeps the lower POPID on a full tie.
      if (S.undockedBoard.leaderPoints === null || bpts > S.undockedBoard.leaderPoints ||
          (bpts === S.undockedBoard.leaderPoints && bt > S.undockedBoard.leaderCredits)) {
        S.undockedBoard.leaderPopId = bpop;
        S.undockedBoard.leaderHolder = boardHolder[bpop] || '';
        S.undockedBoard.leaderPoints = bpts;
        S.undockedBoard.leaderCredits = bt;
      }
    }
  } else {
    // pipeline.125 (K on, this Cycle >= K): Σ PointsDelta, then Σ CreditsDelta, then first to reach the score
    // (the earlier tab row where the running total last rose; a pilot with no game points has none and goes
    // last), then POPID ascending. Same rule, same sums, as scripts/undockedStandings.js.
    var riseOf = function (p) {
      return (S.undockedBoard.points[p] > 0 && boardRise[p] != null) ? boardRise[p] : Infinity;
    };
    var leadRise = Infinity;
    for (var gp = 0; gp < boardPops.length; gp++) {
      var gpop = boardPops[gp];
      var gpts = S.undockedBoard.points[gpop], gt = S.undockedBoard.totals[gpop], grise = riseOf(gpop);
      var lp = S.undockedBoard.leaderPoints, lc = S.undockedBoard.leaderCredits;
      // POPIDs run ascending, so a strict "better" keeps the lower POPID on a full tie.
      if (lp === null || gpts > lp || (gpts === lp && (gt > lc || (gt === lc && grise < leadRise)))) {
        S.undockedBoard.leaderPopId = gpop;
        S.undockedBoard.leaderHolder = boardHolder[gpop] || '';
        S.undockedBoard.leaderPoints = gpts;
        S.undockedBoard.leaderCredits = gt;
        leadRise = grise;
      }
    }
  }

  var kOn = gameFrom > 0 && cycle >= gameFrom;
  var riseRank = function (p) {
    return (S.undockedBoard.points[p] > 0 && boardRise[p] != null) ? boardRise[p] : Infinity;
  };
  S.undockedBoard.ranking = boardPops.slice().sort(function (a, b) {
    var pa = S.undockedBoard.points[a], pb = S.undockedBoard.points[b];
    if (pa !== pb) return pb - pa;
    var ta = S.undockedBoard.totals[a], tb = S.undockedBoard.totals[b];
    if (ta !== tb) return tb - ta;
    if (kOn) { var ra = riseRank(a), rb = riseRank(b); if (ra !== rb) return ra < rb ? -1 : 1; }
    return a < b ? -1 : (a > b ? 1 : 0);
  });

  if (S.undockedFeedEntries.length) {
    Logger.log('loadUndockedFeed_: ' + S.undockedFeedEntries.length +
      ' episode(s) airing c' + cycle + ' — pilots ' +
      Object.keys(S.undockedPilots).join(', '));
  }
}
