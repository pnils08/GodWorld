/**
 * contentLedgerLoader.test.js — engine.38 Design A loader (seams Task 10, S289).
 * Drives loadEventContentLedger_ with a mock ctx and proves the fail-closed
 * row rules from the plan's §Pool injection + S289 critique:
 *   - missing tab / empty tab -> S.contentLedger empty, no throw
 *   - valid line + fragment rows load into lines[poolKey] / fragments[slot]
 *   - unknown source: first tag on a line -> skipped + counted
 *   - unknown DSL field / bad enum / flag-with-operator -> skipped + counted
 *   - Active=no -> dropped silently (NOT counted — kill switch, not error)
 *   - blank spacer rows ignored silently
 *   - weight default 1 on blank/garbage
 *   - conditions compile ONCE at load into term objects
 *
 * Run: node scripts/contentLedgerLoader.test.js
 */

const fs = require('fs');
const path = require('path');

global.Logger = { log() {} }; // Apps Script Logger shim (loader logs skipped counts)

// Load the ES5 engine file into this scope.
const src = fs.readFileSync(path.join(__dirname, '..', 'phase02-world-state', 'loadEventContentLedger.js'), 'utf8');
eval(src);

function mockCtx(rows) {
  return {
    summary: {},
    ss: {
      getSheetByName(name) {
        if (rows === null) return null; // missing tab
        if (name !== 'Event_Content_Ledger') return null;
        return { getDataRange: () => ({ getValues: () => rows }) };
      }
    }
  };
}

const HDR = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.log('  FAIL ' + name); }
}

// 1. missing tab -> empty, no throw
{
  const ctx = mockCtx(null);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  check('missing tab: empty ledger, skipped=0', L && Object.keys(L.lines).length === 0 && Object.keys(L.fragments).length === 0 && L.skipped === 0);
}

// 2. header-only tab -> empty
{
  const ctx = mockCtx([HDR]);
  loadEventContentLedger_(ctx);
  check('header-only tab: empty ledger', Object.keys(ctx.summary.contentLedger.lines).length === 0);
}

// 3. valid line + fragment load
{
  const ctx = mockCtx([
    HDR,
    ['line', 'baseDaily.family', '', 'spent the evening at $PLACE with the kids', '1.2', 'children>0', 'source:homeLife,family:kids', '', ''],
    ['fragment', '', 'PLACE', 'the kitchen table', '', '', '', '', ''],
    ['fragment', '', 'PLACE', 'the corner park', '2', 'hood=Temescal', '', '', '']
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  const line = (L.lines['baseDaily.family'] || [])[0];
  check('line loads under poolKey', !!line && line.text.indexOf('$PLACE') >= 0);
  check('line weight parsed', line && line.weight === 1.2);
  check('line conditions compiled once (term objects)', line && line.conditions.length === 1 && line.conditions[0].f === 'children' && line.conditions[0].op === '>' && line.conditions[0].v === 0);
  check('fragments load under slot', (L.fragments['PLACE'] || []).length === 2);
  check('fragment weight default 1', L.fragments['PLACE'][0].weight === 1);
  check('fragment str condition compiled', L.fragments['PLACE'][1].conditions[0].f === 'hood' && L.fragments['PLACE'][1].conditions[0].v === 'Temescal');
  check('counts: 1 line 2 fragments 0 skipped', L.lineCount === 1 && L.fragmentCount === 2 && L.skipped === 0);
}

// 4. fail-closed rows
{
  const ctx = mockCtx([
    HDR,
    ['line', 'x.pool', '', 'unknown source line', '', '', 'source:baylight', '', ''],       // unrecognized source -> skip
    ['line', 'x.pool', '', 'no tags at all', '', '', '', '', ''],                           // no source tag -> skip
    ['line', '', '', 'line without poolKey', '', '', 'source:qol', '', ''],                 // no poolKey -> skip
    ['fragment', '', '', 'fragment without slot', '', '', '', '', ''],                      // no slot -> skip
    ['banner', 'x.pool', '', 'bad kind', '', '', 'source:qol', '', ''],                     // bad kind -> skip
    ['line', 'x.pool', '', '', '', '', 'source:qol', '', ''],                               // empty text -> skip
    ['line', 'x.pool', '', 'bad field', '', 'karma>=2', 'source:qol', '', ''],              // unknown DSL field -> skip
    ['line', 'x.pool', '', 'bad enum', '', 'ageband=elder', 'source:qol', '', ''],          // elder not in enum -> skip
    ['line', 'x.pool', '', 'flag with op', '', 'married>=1', 'source:qol', '', ''],         // flag takes no operator -> skip
    ['line', 'x.pool', '', 'num garbage', '', 'wealth<=rich', 'source:qol', '', ''],        // non-numeric num -> skip
    ['line', 'x.pool', '', 'enum bad op', '', 'ageband>=senior', 'source:qol', '', '']      // enum takes only =/!= -> skip
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  check('all 11 malformed rows skipped + counted', L.skipped === 11);
  check('nothing loaded from malformed rows', Object.keys(L.lines).length === 0 && Object.keys(L.fragments).length === 0);
}

// 5. kill switch + spacers
{
  const ctx = mockCtx([
    HDR,
    ['line', 'x.pool', '', 'killed row', '', '', 'source:qol', '', 'no'],
    ['', '', '', '', '', '', '', '', ''],                                                    // spacer
    ['line', 'x.pool', '', 'live row', '', '', 'source:qol', 'heard', 'yes']
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  check('Active=no dropped, not counted as skipped', L.skipped === 0 && (L.lines['x.pool'] || []).length === 1);
  check('grain lowercased through', L.lines['x.pool'][0].grain === 'heard');
}

// 6. multi-term AND + flags
{
  const ctx = mockCtx([
    HDR,
    ['line', 'y.pool', '', 'complex gates', '', 'wealth<=3; married; season=summer', 'source:qol', '', '']
  ]);
  loadEventContentLedger_(ctx);
  const c = ctx.summary.contentLedger.lines['y.pool'][0].conditions;
  check('3 AND terms compiled', c.length === 3 && c[0].op === '<=' && c[1].op === 'flag' && c[2].f === 'season');
}


// 7. S298 whitelist extension — deliberate Daily-fold sources load; typo still rejected
{
  const ctx = mockCtx([
    HDR,
    ['line', 'econ.pool', '', 'ran the numbers again', '', 'wealth<=3', 'source:economy', '', ''],
    ['line', 'chaos.pool', '', 'checked the gutters at dawn', '', '', 'source:chaos', '', ''],
    ['line', 'x.pool', '', 'typo source', '', '', 'source:econmy', '', '']
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  check('economy line loads (S298)', (L.lines['econ.pool'] || []).length === 1);
  check('chaos line loads (S298)', (L.lines['chaos.pool'] || []).length === 1);
  check('typo source still fails closed', L.skipped === 1 && !L.lines['x.pool']);
}


// 8. engine.67 step 5 (S325) — life-state vocabulary: lifestate/band/occupation/tier/heritage
{
  const ctx = mockCtx([
    HDR,
    ['line', 'work.pool', '', 'a shift moment for the working', '', 'lifestate=working; occupation=Line cook', 'source:occupation', '', ''],
    ['line', 'kid.pool', '', 'a recess victory', '', 'band=child', 'source:age', '', ''],
    ['line', 'her.pool', '', 'the family name opens a door', '', 'heritage!=none; tier<=2', 'source:familyLife', '', ''],
    ['line', 'bad1.pool', '', 'bad lifestate value', '', 'lifestate=goofing', 'source:age', '', ''],
    ['line', 'bad2.pool', '', 'bad band value', '', 'band=toddler', 'source:age', '', '']
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  check('lifestate+occupation line loads', (L.lines['work.pool'] || []).length === 1);
  check('band=child line loads', (L.lines['kid.pool'] || []).length === 1);
  check('heritage+tier line loads', (L.lines['her.pool'] || []).length === 1);
  check('unknown lifestate value fails closed', !L.lines['bad1.pool']);
  check('unknown band value fails closed', !L.lines['bad2.pool']);
  check('bad rows counted as skipped', L.skipped === 2);
}

// 9. engine.97 + engine.79 item 4 (S357) — numeric age + trajectory vocabulary
{
  const ctx = mockCtx([
    HDR,
    ['line', 'family.parenting', '', 'waited up for headlights', '', 'children>=1; age>=41; age<=50', 'source:familyLife', '', ''],
    ['line', 'bad3.pool', '', 'age as enum', '', 'age=old', 'source:familyLife', '', ''],
    ['line', 'traj.pool', '', 'watched the third storefront paper over', '', 'hoodtrend=decay; momentum<=3', 'source:nbhdState', '', ''],
    ['line', 'bad4.pool', '', 'unknown trend value', '', 'hoodtrend=booming', 'source:nbhdState', '', '']
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  check('age-banded parenting line loads', (L.lines['family.parenting'] || []).length === 1);
  check('age=old rejected (num field, non-numeric value)', !L.lines['bad3.pool']);
  check('hoodtrend+momentum line loads', (L.lines['traj.pool'] || []).length === 1);
  check('hoodtrend=booming fails closed', !L.lines['bad4.pool']);
  check('both bad rows counted as skipped', L.skipped === 2);
}

// 10. engine.94 B.1 — locked history vocabulary and fixture-backed scope values
{
  const names = ['bereaved', 'charged', 'defaulted', 'hooddeaths',
    'hoodcharged', 'hoodhospital', 'hoodclosed'];
  const terms = names.map(name => name + '>=0').join('; ') + '; rival';
  const ctx = mockCtx([
    HDR,
    ['line', 'memory.ok', '', 'remembered a week', '', terms, 'source:continuity', '', ''],
    ['line', 'memory.bad', '', 'bad memory typo', '', 'hoodhospitol>=1', 'source:continuity', '', ''],
    ['line', 'memory.badflag', '', 'bad rival operator', '', 'rival=1', 'source:continuity', '', '']
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  const compiled = L.lines['memory.ok'][0].conditions;
  check('B.1 seven numeric terms and one bare rival flag compile',
    compiled.length === 8 && compiled.slice(0, 7).every(t => t.op === '>=' && t.v === 0) &&
    compiled[7].f === 'rival' && compiled[7].op === 'flag');
  check('B.1 typo and operated flag reject whole rows', L.skipped === 2 && !L.lines['memory.bad'] && !L.lines['memory.badflag']);

  const genSource = fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'generateCitizensEvents.js'), 'utf8');
  const scopes = new Function(genSource + '\nreturn folkMemoryScopes_;')();
  const memory = {
    byCitizen: { 'POP-TEST-A': { Charged: 105 } },
    byHood: { 'Fixture Hood': { Death: 2, Charged: 4, Hospitalized: 3, Critical: 1, RoutineRetrenched: 2 } }
  };
  const bonds = [{ bondType: 'sports_rival', status: 'active' }];
  const actual = scopes(memory, 'POP-TEST-A', 'Fixture Hood', 109,
    JSON.stringify({ grief: { l: 100 }, debtDefault: { l: 65 } }), bonds);
  check('B.1 personal ages and active sports rival resolve',
    actual.bereaved === 9 && actual.charged === 4 && actual.defaulted === 44 && actual.rival === true);
  check('B.1 hood counts use tracked lines and cases',
    actual.hooddeaths === 2 && actual.hoodcharged === 4 && actual.hoodhospital === 4 && actual.hoodclosed === 2);
  const empty = scopes(memory, 'POP-TEST-B', 'Empty Fixture Hood', 109, '',
    [{ bondType: 'rivalry', status: 'severed' }]);
  check('B.1 absent personal history is null; empty hood counts are zero',
    empty.bereaved === null && empty.charged === null && empty.defaulted === null && empty.rival === false &&
    empty.hooddeaths === 0 && empty.hoodcharged === 0 && empty.hoodhospital === 0 && empty.hoodclosed === 0);
}

// 11. engine.387 — last night's fields and the outabout dial; an enum value may list alternatives with |
{
  const ctx = mockCtx([
    HDR,
    ['line', 'evening.mood.celebratory', '', 'clinked glasses outside $NIGHTSPOT', '1.1', 'nightvibe=celebratory;outabout>=55', 'source:prevEvening,evening:nightOut', '', 'yes'],
    ['line', 'evening.mood.sports-fever', '', 'lost half a voice inside $NIGHTSPOT', '1', 'nightvibe=sports-fever;nightclubplayed;nightoaksplayed;fandom>=60', 'source:prevEvening,evening:nightOut', '', 'yes'],
    ['line', 'evening.jackLondon', '', 'left the playoff watch party', '1', 'hood=Jack London;nightclubplayed;nightclubphase=playoffs', 'source:prevEvening,evening:nightlife', '', 'yes'],
    ['line', 'evening.night', '', 'a loud night', '1', 'nightvolume>=7;nightsafety=festive-crowded;nightasplayed', 'source:prevEvening,evening:nightlife', '', 'yes'],
    ['line', 'alt.ok', '', 'an adult or a senior', '1', 'band=adult|senior', 'source:age', '', ''],
    ['line', 'alt.spaced', '', 'alternatives with spaces', '1', 'nightvibe=quiet | cozy', 'source:prevEvening,evening:vibe', '', ''],
    ['line', 'alt.typo', '', 'one alternative is a typo', '1', 'band=adult|senoir', 'source:age', '', ''],
    ['line', 'alt.trailing', '', 'empty trailing alternative', '1', 'band=adult|', 'source:age', '', ''],
    ['line', 'alt.leading', '', 'empty leading alternative', '1', 'band=|adult', 'source:age', '', ''],
    ['line', 'vibe.normal', '', 'normal is no vibe the night sets', '1', 'nightvibe=normal', 'source:prevEvening,evening:vibe', '', ''],
    ['line', 'vibe.case', '', 'enum values are checked as written', '1', 'nightvibe=Quiet', 'source:prevEvening,evening:vibe', '', ''],
    ['line', 'phase.bad', '', 'not a phase', '1', 'nightclubphase=finals', 'source:prevEvening,evening:vibe', '', ''],
    ['line', 'flag.op', '', 'a night flag takes no operator', '1', 'nightclubplayed=1', 'source:prevEvening,evening:vibe', '', '']
  ]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  const t = (k) => (L.lines[k] || [])[0];
  check('nightvibe enum + outabout dial term load; outabout>=55 is a soft share',
    t('evening.mood.celebratory') && t('evening.mood.celebratory').conditions[0].f === 'nightvibe' &&
    t('evening.mood.celebratory').conditions[1].f === 'outabout' && t('evening.mood.celebratory').conditions[1].soft === true);
  check('nightclubplayed / nightoaksplayed are bare flags',
    t('evening.mood.sports-fever') && t('evening.mood.sports-fever').conditions[1].op === 'flag' && t('evening.mood.sports-fever').conditions[2].op === 'flag');
  check('nightclubphase=playoffs loads (rows 335 / 1166 shape)', !!t('evening.jackLondon'));
  check('nightvolume num, nightsafety enum, nightasplayed flag load', t('evening.night') && t('evening.night').conditions.length === 3 && t('evening.night').conditions[0].v === 7);
  check('band=adult|senior loads', !!t('alt.ok') && t('alt.ok').conditions[0].v === 'adult|senior');
  check('alternatives are trimmed before the check (nightvibe=quiet | cozy)', !!t('alt.spaced'));
  check('a typo in one alternative fails the row closed', !L.lines['alt.typo']);
  check('an empty trailing or leading alternative fails the row closed', !L.lines['alt.trailing'] && !L.lines['alt.leading']);
  check('nightvibe=normal fails closed (no night sets it)', !L.lines['vibe.normal']);
  check('enum values are case as written (nightvibe=Quiet fails closed)', !L.lines['vibe.case']);
  check('nightclubphase=finals fails closed (an alias, not a canonical phase)', !L.lines['phase.bad']);
  check('a night flag with an operator fails closed', !L.lines['flag.op']);
  check('skipped counts the seven bad rows, nothing else', L.skipped === 7);
}

// civic.55 T3: source:mayorVisit loads into its own pool
{
  const ctx = mockCtx([HDR, ['line', 'mayorVisit.game.mayor', '', 'sat in the upper stands for the game and talked with the folks along the aisle', 1, '', 'source:mayorVisit', '', 'yes']]);
  loadEventContentLedger_(ctx);
  const L = ctx.summary.contentLedger;
  check('civic.55: a source:mayorVisit line loads, nothing skipped', (L.lines['mayorVisit.game.mayor'] || []).length === 1 && L.skipped === 0);
}

console.log('\n' + pass + '/' + (pass + fail) + ' passed');
process.exit(fail ? 1 : 0);
