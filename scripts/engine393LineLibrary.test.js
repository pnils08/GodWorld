/**
 * engine393LineLibrary.test.js — engine.393 (docs/plans/2026-12-10-ecl-is-the-source-with-weight.md), Task 4 unit half.
 *
 * (a) Kind=pool rows: exact / family, > 0 only; blank, 0, non-numeric, conditioned, malformed, owner-prefix and
 *     duplicate rows skipped and counted; no pool rows -> loader output and hash unchanged.
 *     Balance: bucket_k = ledgerTotal x w_k / sum w; all at 1 -> the old path exactly; library total unchanged;
 *     idempotent.
 * (b) clubphase: the enum, the three sports-week row conditions partition every phase.
 * (c) careGroupOf_ / loadCareRule_: groups W2, off -> none, unset -> none, fail-loud on a missing key;
 *     the generator wiring (narrowing, withIdx_, household, grief, bond calls) by source.
 *
 * Run: node scripts/engine393LineLibrary.test.js
 */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
global.Logger = { log() {} };

let pass = 0, fail = 0;
function check(name, cond, detail) {
  if (cond) { pass++; console.log('  ok  ' + name); }
  else { fail++; console.error('  FAIL ' + name + (detail ? ': ' + detail : '')); }
}
const near = (a, b) => Math.abs(a - b) < 1e-9;

// --- loader --------------------------------------------------------------------------------------------------
const L = new Function(fs.readFileSync(path.join(root, 'phase02-world-state/loadEventContentLedger.js'), 'utf8') +
  '\nreturn { load: loadEventContentLedger_, parse: parseContentConditions_, wOf: contentLedgerPoolWeightOf_ };')();
const HDR = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];
function load(rows) {
  const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => [HDR].concat(rows) }) } : null } };
  L.load(ctx); return ctx.summary.contentLedger;
}
const line = (pk, t) => ['line', pk, '', t, 1, '', 'source:reflection,dial:drive:up', '', 'yes'];
const pool = (pk, w, cond) => ['pool', pk, '', '', w, cond || '', '', '', 'yes'];
const base = [line('a.one', 'did a thing'), line('unemployed.drive', 'looked for work'), line('unemployed.family', 'told the family')];

console.log('(a) loader');
const b0 = load(base);
check('no pool rows: no poolWeights, poolWeightCount 0', b0.poolWeights === undefined && b0.poolWeightCount === 0);
const b1 = load(base.concat([pool('a.one', 2)]));
check('exact pool row kept', b1.poolWeights && b1.poolWeights.exact['a.one'] === 2 && b1.skipped === 0);
check('a kept pool row moves the hash', b1.contentHash !== b0.contentHash);
check('lines unchanged by a pool row', b1.lineCount === b0.lineCount);
const b2 = load(base.concat([pool('unemployed.*', 3)]));
check('family row kept', b2.poolWeights.family.length === 1 && b2.poolWeights.family[0].prefix === 'unemployed.' && b2.poolWeights.family[0].w === 3);
check('family weight reaches both pools', L.wOf(b2.poolWeights, 'unemployed.drive') === 3 && L.wOf(b2.poolWeights, 'unemployed.family') === 3 && L.wOf(b2.poolWeights, 'a.one') === 1);
const b3 = load(base.concat([pool('unemployed.*', 3), pool('unemployed.drive', 5)]));
check('exact beats family', L.wOf(b3.poolWeights, 'unemployed.drive') === 5 && L.wOf(b3.poolWeights, 'unemployed.family') === 3);
const b4 = load(base.concat([pool('a.*', 2), pool('a.b.*', 4), line('a.b.c', 'deep line')]));
check('longest family wins', L.wOf(b4.poolWeights, 'a.b.c') === 4 && L.wOf(b4.poolWeights, 'a.one') === 2);
const bad = [pool('x.one', ''), pool('x.two', 0), pool('x.three', 'heavy'), pool('x.four', -1), pool('x.five', 2, 'married'),
  pool('civicRole.everyday', 2), pool('casino.*', 2), pool('occupation.transit', 2), pool('occupation.*', 2), pool('civicRole.*', 2),
  pool('scandal.x.*', 2), pool('a.*.b', 2), pool('', 2), pool('bad key', 2),
  pool('chaos.street', 2), pool('chaosScene.*', 2), pool('careVisit.*', 2), pool('crime.victim.property', 2), pool('crime.*', 2)];
const b5 = load(base.concat(bad));
check('every malformed / owned pool row skipped and counted (' + bad.length + ')', b5.skipped === bad.length && b5.poolWeights === undefined, 'skipped ' + b5.skipped);
check('skipped pool rows leave the hash alone', b5.contentHash === b0.contentHash);
const b6 = load(base.concat([pool('a.one', 2), pool('a.one', 3), pool('unemployed.*', 2), pool('unemployed.*', 2)]));
check('duplicate exact and family rows: neither kept, all counted', b6.poolWeights === undefined && b6.skipped === 4 && b6.contentHash === b0.contentHash);
const b7 = load(base.concat([['pool', 'a.one', '', '', 2, '', '', '', 'no']]));
check('Active=no pool row: skipped silently', b7.skipped === 0 && b7.poolWeights === undefined);

// --- balance -------------------------------------------------------------------------------------------------
console.log('(a) balance');
const G = new Function(fs.readFileSync(path.join(root, 'phase05-citizens/generateCitizensEvents.js'), 'utf8') + '\nreturn balanceContentLedgerPoolWeights_;')();
function mk(spec) { // [key, weight, poolWeight?, dialShare?] ; coded entries have no key
  return spec.map(([k, w, pw, ds]) => { const e = { text: k + w, weight: w }; if (k) e.eclPoolKey = k; if (pw !== undefined) e.eclPoolWeight = pw; if (ds !== undefined) e.dialShare = ds; return e; });
}
const mass = (p, k) => p.filter(e => e.eclPoolKey === k).reduce((t, e) => t + e.weight * (typeof e.dialShare === 'number' ? e.dialShare : 1), 0);
const lib = p => p.filter(e => e.eclPoolKey).reduce((t, e) => t + e.weight, 0);
const spec = [['a', 1], ['a', 3], ['b', 2], ['c', 1], ['c', 1], ['c', 2], [null, 5]];
const p1 = mk(spec), p1b = mk(spec.map(r => r[0] ? r.concat([1]) : r));
G(p1); G(p1b);
check('all at 1 (explicit): weights identical to none set', p1.every((e, i) => e.weight === p1b[i].weight));
const p2 = mk([['a', 1, 2], ['a', 3, 2], ['b', 2], ['c', 1], ['c', 1], ['c', 2], [null, 5]]);
const libBefore = lib(p2); G(p2);
const tot = libBefore;
check('w=2 key takes 2/(2+1+1) of the library', near(mass(p2, 'a'), tot * 2 / 4) && near(mass(p2, 'b'), tot / 4) && near(mass(p2, 'c'), tot / 4), [mass(p2, 'a'), mass(p2, 'b'), mass(p2, 'c'), tot].join(','));
check('library total unchanged against the coded line', near(lib(p2), libBefore) && p2[6].weight === 5);
check('ratio inside a key kept', near(p2[1].weight / p2[0].weight, 3));
const w1 = p2.map(e => e.weight); G(p2);
check('idempotent with weights', p2.every((e, i) => near(e.weight, w1[i])));
const p3 = mk([['a', 1, 3, 0.5], ['b', 1], ['c', 1]]); const t3 = lib(p3) / 1; G(p3);
// a: offered 0.5, open 0.5 -> counted 1; total 3; bucket a = 3*3/5; drawn mass = bucket x open
check('pool weight with a dial share: bucket x open', near(mass(p3, 'a'), 3 * 3 / 5 * 0.5) && near(mass(p3, 'b'), 3 / 5), [mass(p3, 'a'), mass(p3, 'b')].join(','));

// --- clubphase -----------------------------------------------------------------------------------------------
console.log('(b) clubphase');
const phases = ['off-season', 'spring-training', 'preseason', 'early-season', 'regular-season', 'mid-season', 'late-season', 'post-season', 'playoffs', 'championship'];
const GAME = L.parse('clubplayed; fandom>=50; clubphase!=championship|playoffs|post-season');
const PLAY = L.parse('clubplayed; fandom>=50; clubphase=playoffs|post-season');
const CHAMP = L.parse('clubplayed; fandom>=50; clubphase=championship');
check('the three sports-week conditions parse', GAME && PLAY && CHAMP);
check('clubphase rejects an unknown phase', L.parse('clubphase=finals') === null && L.parse('clubphase<playoffs') === null);
const GEN_ = fs.readFileSync(path.join(root, 'phase05-citizens/generateCitizensEvents.js'), 'utf8');
function grab_(name) { let a = GEN_.indexOf('  function ' + name + '('); if (a < 0) a = GEN_.indexOf('\nfunction ' + name + '(');   // top-level since main's hoist
  if (a < 0) throw new Error('no ' + name); let d = 0, i = GEN_.indexOf('{', a);
  for (; i < GEN_.length; i++) { if (GEN_[i] === '{') d++; else if (GEN_[i] === '}') { d--; if (!d) break; } } return GEN_.slice(a, i + 1); }
const ev = new Function('var CONTENT_DIAL_RAMP = 10;\n' + grab_('contentDialTermShare_') + '\n' + grab_('evalContentConditions_') + '\nreturn evalContentConditions_;')();
let part = true;
for (const ph of phases) { const sc = { clubplayed: true, fandom: 60, clubphase: ph }; const n = [GAME, PLAY, CHAMP].filter(t => ev(t, sc)).length; if (n !== 1) part = false; }
check('every phase opens exactly one sports-week pool', part);
check('no game, no sports-week pool', [GAME, PLAY, CHAMP].every(t => !ev(t, { clubplayed: false, fandom: 60, clubphase: 'playoffs' })));
check('fandom 39 shuts them, 41 opens them', !ev(GAME, { clubplayed: true, fandom: 39, clubphase: 'regular-season' }) && ev(GAME, { clubplayed: true, fandom: 41, clubphase: 'regular-season' }));
const gsrc = fs.readFileSync(path.join(root, 'phase05-citizens/generateCitizensEvents.js'), 'utf8');
check('generator reads clubphase once a Cycle through canonicalSportsPhase_', /var eclClubPhase_ = \(typeof canonicalSportsPhase_ === 'function'\) \? canonicalSportsPhase_\(S\.sportsSeason\)/.test(gsrc) && /clubphase: eclClubPhase_,/.test(gsrc));
const mfe = fs.readFileSync(path.join(root, 'phase07-evening-media/mediaFeedbackEngine.js'), 'utf8');
check('coded sports-week lists gone', mfe.indexOf('eventPools.sports =') < 0 && mfe.indexOf("tag: 'Media-Sports'") < 0);

// --- care ----------------------------------------------------------------------------------------------------
console.log('(c) care');
const C = require(path.join(root, 'utilities/careRule.js'));
const on = { on: true }, off = { on: false };
const want = { hospitalized: 'hospital', critical: 'hospital', injured: 'mending', 'serious-condition': 'mending', recovering: 'mending', detained: 'custody',
  Active: 'none', Retired: 'none', unemployed: 'none', deceased: 'none', '': 'none', pending: 'none', held: 'none' };
check('groups as ruled (W2), case-blind', Object.keys(want).every(s => C.careGroupOf_(s, on) === want[s] && C.careGroupOf_(s.toUpperCase(), on) === want[s]));
check('switch off: everyone none', Object.keys(want).every(s => C.careGroupOf_(s, off) === 'none'));
check('rule unset (a harness): none', C.careGroupOf_('critical', undefined) === 'none' && C.careGroupOf_('critical', null) === 'none');
check('care term parses only on its groups', L.parse('care=hospital') && L.parse('care=mending|custody') && L.parse('care=bed') === null && L.parse('care>hospital') === null);
const rule = cfg => { const ctx = { config: cfg, summary: {} }; try { C.loadCareRule_(ctx); return ctx.summary.careRule.on; } catch (e) { return 'threw'; } };
check('loadCareRule_: 0 off, 1 on, "1" on', rule({ careLinePoolsOn: 0 }) === false && rule({ careLinePoolsOn: 1 }) === true && rule({ careLinePoolsOn: '1' }) === true);
check('loadCareRule_: missing / 2 / blank / true throw (ADR-0015)', ['threw'].indexOf(rule({})) === 0 && rule({ careLinePoolsOn: 2 }) === 'threw' && rule({ careLinePoolsOn: '' }) === 'threw' && rule({ careLinePoolsOn: true }) === 'threw');
check('generator narrows a care citizen to care.* and counts an empty pool', /if \(careGrp393 !== 'none'\) \{\s*var carePool = \[\];[\s\S]{0,300}indexOf\('care\.'\) === 0\) carePool\.push[\s\S]{0,120}if \(!pool\.length\) S\.engine393\.careEmpty\+\+;/.test(gsrc));
check('narrowing sits after the life-state gate and before the pilot gate', gsrc.indexOf('pool = gatedPool;') < gsrc.indexOf('var carePool = [];') && gsrc.indexOf('var carePool = [];') < gsrc.indexOf('if (S.undockedPilots && S.undockedPilots[String(popId)'));
check('care leaves withIdx_.live (W4) and the household moment (W3)', (gsrc.match(/careGroupOf_\((wSt|hbSt), S\.careRule\) !== 'none'\) continue;/g) || []).length === 2);
check('no grief response or bond call in care; both rolls kept', /if \(careGrp393 !== 'none'\) reservedGriefEntry = null;/.test(gsrc) && /if \(careGrp393 !== 'none'\) bondCalls = \[\];/.test(gsrc));
const ge = fs.readFileSync(path.join(root, 'phase01-config/godWorldEngine2.js'), 'utf8');
check('Phase2-CareRule at both entry points, ensure in the open', (ge.match(/'Phase2-CareRule', function\(\) \{ loadCareRule_\(ctx\); \}/g) || []).length === 2 && /ensureEngine393Config_\(ss\);/.test(ge));
const sc = fs.readFileSync(path.join(root, 'phase01-config/engine94SheetContract.js'), 'utf8');
check('careLinePoolsOn seeded 0, integer 0..1', /\['careLinePoolsOn', 0, '[^']*(\\'[^']*)*', 0, 1, true\]/.test(sc));

// agy diff review (2026-12-10) folds
check('loadCareRule_: whitespace is missing, not 0 (F1)', rule({ careLinePoolsOn: '   ' }) === 'threw' && rule({ careLinePoolsOn: ' 1 ' }) === true);
// F1 re-review: run the real ensure on a fake World_Config — a cell of spaces, 2, 'yes' stop the open; 0 / 1 pass
{
  const ens = new Function('var Logger = { log: function () {} };\n' + sc + '\nreturn ensureEngine393Config_;')();
  const ss = (v) => ({ getSheetByName: () => ({ getDataRange: () => ({ getValues: () => [['Key', 'Value', 'Description'], ['careLinePoolsOn', v, 'd']] }), getLastRow: () => 2, getRange: () => ({ setValues() {} }) }) });
  const runs = (v) => { try { ens(ss(v)); return true; } catch (e) { return false; } };
  check('ensureEngine393Config_: 0 and 1 open; spaces, 2, yes, blank stop the open (F1)', runs(0) && runs(1) && !runs('   ') && !runs(2) && !runs('yes') && !runs(''));
}
const bsrc = fs.readFileSync(path.join(root, 'phase05-citizens/bondEngine.js'), 'utf8');
check('bond formation pool leaves out a citizen in care (F2)', /Status: status/.test(bsrc) && /careGroupOf_\(ctx\._bondNameLookup\[resolvedName\]\.Status, ctx\.summary && ctx\.summary\.careRule\) !== 'none'\) continue;/.test(bsrc));
const msrc = fs.readFileSync(path.join(root, 'phase05-citizens/maneuverEngine.js'), 'utf8');
const mByPop = msrc.indexOf('result.byPop[pop] = entry;'), mSpeak = msrc.indexOf('if (!speak) continue;'), mCare = msrc.indexOf('careGroupOf_(', msrc.indexOf('function runManeuverEngine_'));
const mMem = msrc.indexOf('dialObj.maneuver = { p: decided.posture');
check('maneuver: posture in byPop for money/home rolls; in care no memory write and no line (F3)', mByPop > 0 && mCare > mByPop && mCare < mMem && /if \(!changed \|\| inCare393\)/.test(msrc) && (msrc.match(/careGroupOf_\(/g) || []).length === 1);

console.log('\n' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
