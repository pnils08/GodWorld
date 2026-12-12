/**
 * compressLifeHistory.dial.test.js — proving ground for the v2.0 STATEFUL
 * inversion (engine.31 Phase 2, S253). Pairs with utilities/compressLifeHistory.js.
 *
 * The point: prove fold-on-trim accretes each event EXACTLY ONCE on the real,
 * heterogeneous O-column data shape that would break a timestamp watermark
 * (null timestamps, [Compressed:] blocks, Engine Event lines, edition-only
 * citizens). Fixtures are real citizens pulled from Simulation_Ledger.
 *
 * Dial logic lives in citizenMemory.js + citizenDialMap.js as Apps Script
 * globals; here we inject them onto `global` before requiring the compressor.
 *
 * Run: node scripts/compressLifeHistory.dial.test.js
 */

const fs = require('fs');
const path = require('path');

// --- inject the Apps Script global surface the compressor calls bare ---
global.Logger = { log() {} };
const E = require('../utilities/citizenMemory.js');
Object.keys(E).forEach(k => { global[k] = E[k]; });   // newCitizen_, deserialize_, applyEvent_, band_, bandIndex_, describe_, DIALS, ...
const M = require('../utilities/citizenDialMap.js');
// engine.350 pile 1 / engine.351: the fold calls gradedParts_ (citizenDialMap.js) and simYearOf_ (the calendar) — co-loaded on Apps Script, loaded here
global.gradedParts_ = M.gradedParts_; if (typeof global.simYearOf_ !== 'function') global.simYearOf_ = new Function(require('fs').readFileSync(require('path').resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8') + '\nreturn simYearOf_;')();
global.nudgesForEvent_ = M.nudgesForEvent_;
global.nudgesForReflection_ = M.nudgesForReflection_;   // reflection drain composer (S269)
global.baseTag_ = M.baseTag_;

// Capturing mock of the Phase-10 cell-intent queue (writeIntents.js is Apps Script
// globals, no exports). The drain calls this to mark Reflection_Intake rows applied='yes'.
global.queueCellIntent_ = function(ctx, tab, row, col, value, reason, domain, priority) {
  if (!ctx.persist) ctx.persist = { updates: [] };
  var intent = { tab: tab, kind: 'cell', row: row, col: col, value: value, reason: reason, domain: domain, priority: priority };
  ctx.persist.updates.push(intent);
  return intent;
};

const C = require('../utilities/compressLifeHistory.js');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

const fixtures = JSON.parse(fs.readFileSync(path.resolve(__dirname, '__fixtures__/realLifeHistory.json'), 'utf8'));
const byId = {};
fixtures.forEach(f => { byId[f.POPID] = f; });

// build a mock ctx.ledger from rows of { POPID, LifeHistory, TraitProfile, DialState }
function makeCtx(citizens, cycle, withDialState) {
  const headers = withDialState
    ? ['POPID', 'LifeHistory', 'TraitProfile', 'DialState']
    : ['POPID', 'LifeHistory', 'TraitProfile'];
  const rows = citizens.map(c => withDialState
    ? [c.POPID, c.LifeHistory, c.TraitProfile || '', c.DialState || '']
    : [c.POPID, c.LifeHistory, c.TraitProfile || '']);
  return { mode: {}, summary: { absoluteCycle: cycle }, ledger: { headers, rows, dirty: false } };
}
const col = (ctx, name) => ctx.ledger.headers.indexOf(name);
function get(ctx, rowIdx, name) { return ctx.ledger.rows[rowIdx][col(ctx, name)]; }

console.log('═══ Section A — the DialState-absent safety (never wipe)');
{
  const ctx = makeCtx([byId['POP-00168']], 100, false); // NO DialState column
  const before = get(ctx, 0, 'TraitProfile');
  C.compressLifeHistory_(ctx);
  assert('A1 no DialState column -> inert no-op (TraitProfile untouched)', get(ctx, 0, 'TraitProfile') === before);
  assert('A2 ...ledger not marked dirty', ctx.ledger.dirty === false);
}

console.log('═══ Section B — derives a valid dial face + state');
{
  const ctx = makeCtx(fixtures.map(f => ({ ...f, TraitProfile: '', DialState: '' })), 100, true);
  C.compressLifeHistory_(ctx, { forceAll: true });
  // citizens with >=3 entries get a face + state
  for (let i = 0; i < fixtures.length; i++) {
    const face = get(ctx, i, 'TraitProfile');
    const state = get(ctx, i, 'DialState');
    if (!face) continue; // <3 entries skip is legal
    assert(`B-${fixtures[i].POPID} face holds Archetype: contract`, /^Archetype:/.test(face), face.slice(0, 40));
    const parsed = C.parseProfileString_(face);
    assert(`B-${fixtures[i].POPID} face parses to a non-empty archetype`, !!parsed.archetype);
    let ok = false;
    try { const o = JSON.parse(state); ok = o && o.base && o.streak && E.DIALS.every(d => typeof o.base[d] === 'number'); } catch (e) {}
    assert(`B-${fixtures[i].POPID} DialState is valid {base,streak} JSON`, ok, state.slice(0, 60));
  }
}

console.log('═══ Section C — inert tags do not move dials (edition-only citizen)');
{
  // POP-00034 = 3 entries, all [E82]/[E83]/[E86] edition citations -> route-by-content -> {} no nudge
  const ctx = makeCtx([{ ...byId['POP-00034'], TraitProfile: '', DialState: '' }], 100, true);
  C.compressLifeHistory_(ctx, { forceAll: true });
  const state = JSON.parse(get(ctx, 0, 'DialState'));
  assert('C1 edition-only citizen keeps every dial at neutral 50', E.DIALS.every(d => state.base[d] === 50), JSON.stringify(state.base));
  assert('C2 ...and reads as Drifter (neutral default)', /Archetype:Drifter/.test(get(ctx, 0, 'TraitProfile')));
}

console.log('═══ Section D — fold MOVES base (synthetic prolific citizen)');
let drive1;
{
  // 32 same-direction Promotion events -> 12 age out of the 20-window -> drive base rises
  const lines = [];
  for (let i = 0; i < 32; i++) lines.push(`2026-01-${String((i % 28) + 1).padStart(2, '0')} 10:0${i % 10} — [Promotion] advanced at work Cycle ${i + 1}`);
  const prolific = { POPID: 'POP-SYNTH', LifeHistory: lines.join('\n'), TraitProfile: '', DialState: '' };
  const ctx = makeCtx([prolific], 100, true);
  C.compressLifeHistory_(ctx, { forceAll: true });
  const state = JSON.parse(get(ctx, 0, 'DialState'));
  drive1 = state.base.drive;
  assert('D1 folding aged-out Promotions raises drive base above 50', drive1 > 50, 'drive=' + drive1);
  assert('D2 only drive moved (Promotion maps drive + a little composure)', state.base.sociability === 50 && state.base.family === 50);
}

console.log('═══ Section E — FOLD-ONCE (the core proof, real heterogeneous citizen)');
{
  // POP-00168: 25 real entries incl. [Compressed], Engine Event, timestamped tags.
  const c0 = { ...byId['POP-00168'], TraitProfile: '', DialState: '' };
  const ctx = makeCtx([c0], 100, true);
  C.compressLifeHistory_(ctx, { forceAll: true });
  const state1 = get(ctx, 0, 'DialState');
  const trimmedLH = get(ctx, 0, 'LifeHistory');   // O after trim — aged-out events physically removed
  const base1 = JSON.parse(state1).base;
  assert('E1 first run produced a DialState + trimmed the window', !!state1 && trimmedLH.length > 0);

  // Re-run at a later cycle with the TRIMMED O and NO new events. The aged-out
  // events are gone -> nothing re-folds -> base MUST be identical (no double-count).
  const ctx2 = makeCtx([{ POPID: 'POP-00168', LifeHistory: trimmedLH, TraitProfile: get(ctx, 0, 'TraitProfile'), DialState: state1 }], 110, true);
  C.compressLifeHistory_(ctx2, { forceAll: true });
  const base2 = JSON.parse(get(ctx2, 0, 'DialState')).base;
  assert('E2 re-run after trim does NOT re-fold (base identical = fold-once)', JSON.stringify(base1) === JSON.stringify(base2), `b1=${JSON.stringify(base1)} b2=${JSON.stringify(base2)}`);

  // And the synthetic prolific citizen: re-run after trim -> drive base stable.
  const lines = [];
  for (let i = 0; i < 32; i++) lines.push(`2026-01-${String((i % 28) + 1).padStart(2, '0')} 10:0${i % 10} — [Promotion] advanced at work Cycle ${i + 1}`);
  const ctxP = makeCtx([{ POPID: 'POP-SYNTH', LifeHistory: lines.join('\n'), TraitProfile: '', DialState: '' }], 100, true);
  C.compressLifeHistory_(ctxP, { forceAll: true });
  const trimmedP = get(ctxP, 0, 'LifeHistory');
  const driveA = JSON.parse(get(ctxP, 0, 'DialState')).base.drive;
  const ctxP2 = makeCtx([{ POPID: 'POP-SYNTH', LifeHistory: trimmedP, TraitProfile: get(ctxP, 0, 'TraitProfile'), DialState: get(ctxP, 0, 'DialState') }], 110, true);
  C.compressLifeHistory_(ctxP2, { forceAll: true });
  const driveB = JSON.parse(get(ctxP2, 0, 'DialState')).base.drive;
  assert('E3 prolific citizen: drive stable across re-run (no double-count)', driveA === driveB, `a=${driveA} b=${driveB}`);
}

console.log('═══ Section F — cadence guard (no premature re-fold)');
{
  const c0 = { ...byId['POP-00168'], TraitProfile: '', DialState: '' };
  const ctx = makeCtx([c0], 100, true);
  C.compressLifeHistory_(ctx, { forceAll: true });
  const face1 = get(ctx, 0, 'TraitProfile');
  // re-run at c102 (<5 cycles) WITHOUT forceAll -> skipped
  ctx.summary.absoluteCycle = 102;
  C.compressLifeHistory_(ctx);
  assert('F1 within MIN_CYCLES without forceAll -> skipped (face unchanged)', get(ctx, 0, 'TraitProfile') === face1);
}

console.log('═══ Section G — Phase 5 dial-band seam (getCitizenDialBands_)');
{
  // Build DialState cells at known band positions via the dial engine itself.
  function dialState(overrides) {
    const c = global.newCitizen_();              // all dials -> 50 (neutral)
    Object.keys(overrides).forEach(k => { c.base[k] = overrides[k]; });
    return C.serializeDialState_(c);
  }
  const ctx = {
    citizenLookup: {
      'POP-DRIVE':  { DialState: dialState({ drive: 90 }) },      // far-high drive
      'POP-CRIME':  { DialState: dialState({ integrity: 10 }) },  // far-low integrity
      'POP-FAMILY': { DialState: dialState({ family: 88 }) },     // far-high family
      'POP-FLAT':   { DialState: dialState({}) },                 // all 50 -> neutral
      'POP-EMPTY':  { DialState: '' },                            // never seeded
      'POP-NODIAL': {}                                            // no DialState field
    }
  };
  const drive = C.getCitizenDialBands_(ctx, 'POP-DRIVE');
  assert('G1 high-drive -> careerFreq > 1 (high band multiplier)', !!drive && drive.careerFreq > 1, String(drive && drive.careerFreq));
  assert('G2 high-drive (neutral integrity) -> crime NOT reachable', !!drive && drive.crimeReach === 0);
  const crime = C.getCitizenDialBands_(ctx, 'POP-CRIME');
  assert('G3 integrity 10 -> the crime door wide open (crimeReach 1)', !!crime && crime.crimeReach === 1);
  const fam = C.getCitizenDialBands_(ctx, 'POP-FAMILY');
  assert('G4 high-family -> familyFreq > 1', !!fam && fam.familyFreq > 1, String(fam && fam.familyFreq));
  const flat = C.getCitizenDialBands_(ctx, 'POP-FLAT');
  assert('G5 neutral -> mult 1.0, pos 0, crime not reachable', !!flat && flat.mult.drive === 1.0 && flat.pos.drive === 0 && flat.crimeReach === 0);
  {
    // engine.349 Task 14: the surface is the number — no band on it, and the middle counts
    const at = (over, id) => C.getCitizenDialBands_({}, id, dialState(over));
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    assert('G5a no band on the surface', flat.bands === undefined && flat.crimeReachable === undefined);
    assert('G5b 45 / 50 / 55 read differently: mult 0.9375 / 1 / 1.0625', near(at({ drive: 45 }, 'M45').mult.drive, 0.9375) && near(at({ drive: 55 }, 'M55').mult.drive, 1.0625));
    assert('G5c pos 55 -> 0.25, current 55', near(at({ drive: 55 }, 'M55').pos.drive, 0.25) && at({ drive: 55 }, 'M55').current.drive === 55);
    assert('G5d crimeReach: integrity 30 -> 0, 20 -> 0.5, 25 -> 0.25', at({ integrity: 30 }, 'I30').crimeReach === 0 && near(at({ integrity: 20 }, 'I20').crimeReach, 0.5) && near(at({ integrity: 25 }, 'I25').crimeReach, 0.25));
    assert('G5e crimeReach: integrity 30 + composure 10 -> 1; integrity 50 + composure 10 -> 0; integrity 40 + composure 20 -> 0.5',
      at({ integrity: 30, composure: 10 }, 'B1').crimeReach === 1 && at({ integrity: 50, composure: 10 }, 'B2').crimeReach === 0 && near(at({ integrity: 40, composure: 20 }, 'B3').crimeReach, 0.5));
  }
  assert('G6 empty DialState -> null', C.getCitizenDialBands_(ctx, 'POP-EMPTY') === null);
  assert('G7 no DialState field -> null', C.getCitizenDialBands_(ctx, 'POP-NODIAL') === null);
  assert('G8 unknown popId -> null', C.getCitizenDialBands_(ctx, 'POP-NOPE') === null);
  let inRange = true;
  global.DIALS.forEach(d => {
    if (drive.pos[d] < -2 || drive.pos[d] > 2) inRange = false;
    if (drive.mult[d] < 0.5 || drive.mult[d] > 1.5) inRange = false;
  });
  assert('G9 pos in [-2,2], mult in [0.5,1.5]', inRange);
  assert('G10 cached (same ref on 2nd call)', C.getCitizenDialBands_(ctx, 'POP-DRIVE') === drive);

  // engine.32 T5 — dialStrOpt override (generators that iterate ledger rows
  // directly, before/without citizenLookup)
  const ctxNoLookup = {};
  const ovr = C.getCitizenDialBands_(ctxNoLookup, 'POP-ROW', dialState({ drive: 90 }));
  assert('G11 no citizenLookup + dialStrOpt -> bands resolve', !!ovr && ovr.careerFreq > 1, String(ovr && ovr.careerFreq));
  assert('G12 override result cached (same ref on 2nd call, no override passed)', C.getCitizenDialBands_(ctxNoLookup, 'POP-ROW') === ovr);
  assert('G13 no citizenLookup + no override -> null', C.getCitizenDialBands_(ctxNoLookup, 'POP-OTHER') === null);
  assert('G14 citizenLookup wins over override when both present',
    C.getCitizenDialBands_({ citizenLookup: { 'POP-X': { DialState: dialState({ family: 88 }) } } }, 'POP-X', dialState({ drive: 90 })).familyFreq > 1);
}

// ── Reflection write-back drain (research.14 S269) ──────────────────────────
// fake ss exposing a Reflection_Intake tab. intakeRows: [ts,popId,cycle,wake,event,snippet,applied,affect]
function fakeSS(intakeRows) {
  const values = [['ts', 'popId', 'cycle', 'wake', 'event', 'snippet', 'applied', 'affect']].concat(intakeRows);
  const sheet = { getDataRange: () => ({ getValues: () => values }) };
  return { getSheetByName: (n) => (n === 'Reflection_Intake' ? sheet : null) };
}
function drainCtx(rowsSpec, intakeRows, cycle) {
  const headers = ['POPID', 'LifeHistory', 'TraitProfile', 'DialState'];
  const rows = rowsSpec.map(s => [s.POPID, s.LifeHistory || '', s.TraitProfile || '', s.DialState || '']);
  return {
    mode: {}, summary: { absoluteCycle: cycle || 100 },
    ledger: { headers, rows, dirty: false, sheet: 'Simulation_Ledger' },
    persist: { updates: [] },
    ss: fakeSS(intakeRows)
  };
}
const dialJSON = (overrides) => { const c = global.newCitizen_(); Object.keys(overrides || {}).forEach(k => { c.base[k] = overrides[k]; }); return C.serializeDialState_(c); };
const baseOf = (ctx, i) => JSON.parse(get(ctx, i, 'DialState')).base;
const intk = (popId, event, affect) => ['t', popId, 100, 'evening', event || '', 'snip', 'no', affect || ''];
// expected per-reflection base move for a single dial = mapDelta × MULT × FRAC
const STEP = C.REFLECTION_MULT * C.REFLECTION_ACCRETION_FRAC;   // 0.45 × 0.5 = 0.225

console.log('═══ Section H — reflection drain accretes into base');
{
  // H1 lone Anxious (composure -3): base.composure down a SMALL bounded amount, not zero
  const ctx = drainCtx([{ POPID: 'POP-A', LifeHistory: '' }], [intk('POP-A', '', 'Anxious')], 100);
  C.compressLifeHistory_(ctx, { forceAll: true });
  const comp = baseOf(ctx, 0).composure;
  assert('H1 lone Anxious moves composure base down a hair (not zero, not huge)',
    Math.abs(comp - (50 - 3 * STEP)) < 1e-9 && comp < 50 && comp > 49, 'composure=' + comp);

  // H2 five sustained Anxious: meaningfully more than one (lock-in)
  const ctx2 = drainCtx([{ POPID: 'POP-B', LifeHistory: '' }],
    [0, 1, 2, 3, 4].map(() => intk('POP-B', '', 'Anxious')), 100);
  C.compressLifeHistory_(ctx2, { forceAll: true });
  const comp5 = baseOf(ctx2, 0).composure;
  // engine.201 W1e: below the midpoint each push shrinks with room (cur/50), so five pushes land
  // short of the linear 5x but clearly past one — lock-in without a straight line to the floor.
  assert('H2 5 sustained Anxious accrete toward 5x with diminishing room (lock-in)', comp5 < comp && comp5 > (50 - 5 * 3 * STEP) && comp5 < 50 - 4 * 3 * STEP * 0.8, 'composure=' + comp5);

  // H3 resentful Promotion: composure nets DOWN (affect-only), drive still UP — not the +2 bug
  const ctx3 = drainCtx([{ POPID: 'POP-C', LifeHistory: '' }], [intk('POP-C', 'Promotion', 'Resentful')], 100);
  C.compressLifeHistory_(ctx3, { forceAll: true });
  const b3 = baseOf(ctx3, 0);
  assert('H3 resentful Promotion nets composure DOWN', b3.composure < 50 && Math.abs(b3.composure - (50 - 3 * STEP)) < 1e-9, 'composure=' + b3.composure);
  assert('H3 ...and drive still UP (event non-composure carried)', b3.drive > 50 && Math.abs(b3.drive - (50 + 8 * STEP)) < 1e-9, 'drive=' + b3.drive);

  // H4 each drained row gets an applied='yes' cell intent on Reflection_Intake col 7
  const ups = ctx2.persist.updates;
  assert('H4 one applied=yes intent per pending row (5)', ups.length === 5);
  assert('H4 ...targeting Reflection_Intake col 7 value yes, rows 2..6',
    ups.every((u, k) => u.tab === 'Reflection_Intake' && u.col === 7 && u.value === 'yes' && u.row === k + 2),
    JSON.stringify(ups.map(u => [u.row, u.col, u.value])));

  // H5 clamp: a near-floor citizen never goes below 0
  const ctx5 = drainCtx([{ POPID: 'POP-D', DialState: dialJSON({ composure: 1 }) }],
    [0, 1, 2, 3, 4].map(() => intk('POP-D', '', 'Anxious')), 100);
  C.compressLifeHistory_(ctx5, { forceAll: true });
  // engine.201 W1e: room shrinks to zero at the pole, so a near-floor citizen falls toward 0 and never pins there
  assert('H5 near-floor citizen stays inside (0, 1] — no negative composure, no pin at 0', baseOf(ctx5, 0).composure > 0 && baseOf(ctx5, 0).composure <= 1, 'composure=' + baseOf(ctx5, 0).composure);

  // H6 drain-only citizen (no LifeHistory -> no compress) still persists DialState + marks dirty
  const ctx6 = drainCtx([{ POPID: 'POP-E', LifeHistory: '' }], [intk('POP-E', '', 'Anxious')], 100);
  C.compressLifeHistory_(ctx6, { forceAll: true });
  assert('H6 drain-only citizen marks ledger dirty', ctx6.ledger.dirty === true);
  assert('H6 ...writes DialState but leaves TraitProfile untouched (no face recompute)',
    !!get(ctx6, 0, 'DialState') && get(ctx6, 0, 'TraitProfile') === '');
}

console.log('═══ Section I — no-pending byte-identical regression (objective path unperturbed)');
{
  // Same fixture citizen, three intake conditions that must all read as "no pending":
  //   (a) no ss at all   (b) empty intake   (c) intake rows present but all applied='yes' / other popIds
  const f = { ...byId['POP-00168'], TraitProfile: '', DialState: '' };
  const noSS = makeCtx([f], 100, true);
  C.compressLifeHistory_(noSS, { forceAll: true });

  const empty = drainCtx([{ POPID: f.POPID, LifeHistory: f.LifeHistory, TraitProfile: '', DialState: '' }], [], 100);
  C.compressLifeHistory_(empty, { forceAll: true });

  const otherApplied = drainCtx([{ POPID: f.POPID, LifeHistory: f.LifeHistory, TraitProfile: '', DialState: '' }],
    [['t', f.POPID, 100, 'evening', '', 'snip', 'yes', 'Anxious'], intk('POP-OTHER', '', 'Angry')], 100);
  C.compressLifeHistory_(otherApplied, { forceAll: true });

  assert('I1 empty intake -> DialState byte-identical to no-ss run', get(empty, 0, 'DialState') === get(noSS, 0, 'DialState'));
  assert('I2 empty intake -> TraitProfile byte-identical', get(empty, 0, 'TraitProfile') === get(noSS, 0, 'TraitProfile'));
  assert('I3 applied=yes/other-pop intake -> DialState still byte-identical (filtered out)', get(otherApplied, 0, 'DialState') === get(noSS, 0, 'DialState'));
  assert('I4 ...and no applied intent queued for this citizen', otherApplied.persist.updates.length === 0);
}

// engine.201 W1f: pressure must survive the real Phase-9 read/modify/write.
{
  const state = E.newCitizen_();
  state.folded = 105;
  state.pressure = { rent: { n: 8, l: 106 }, overwork: { n: 3, l: 106 } };
  const ctx = makeCtx([{ POPID: 'SYNTHETIC-W1-PRESSURE',
    LifeHistory: 'C106 — [Promotion] Synthetic W1 promotion', TraitProfile: 'Updated:c105',
    DialState: JSON.stringify(state) }], 106, true);
  C.compressLifeHistory_(ctx);
  const stored = JSON.parse(get(ctx, 0, 'DialState'));
  assert('W1f pressure counters survive compressLifeHistory serialize',
    JSON.stringify(stored.pressure) === JSON.stringify(state.pressure) && stored.folded === 106 && stored.mood.drive > 0,
    JSON.stringify({ pressure: stored.pressure || null, folded: stored.folded, driveMood: stored.mood.drive }));
}

// engine.98: a household animal must survive the Phase-9 dial rewrite and the
// citizenMemory round-trip (chaos cars uses deserialize_ -> serializeDialState_).
{
  const pet = { k: 'cat', l: 111, n: 1, name: 'Scout' };
  const state = E.newCitizen_();
  state.folded = 105;
  state.pet = pet;
  const ctx = makeCtx([{ POPID: 'SYNTHETIC-PET',
    LifeHistory: 'C106 — [Promotion] Synthetic pet promotion', TraitProfile: 'Updated:c105',
    DialState: JSON.stringify(state) }], 106, true);
  C.compressLifeHistory_(ctx);
  const stored = JSON.parse(get(ctx, 0, 'DialState'));
  assert('P1 pet survives compressLifeHistory serialize', JSON.stringify(stored.pet) === JSON.stringify(pet) && stored.folded === 106,
    JSON.stringify({ pet: stored.pet || null, folded: stored.folded }));
  const round = C.serializeDialState_(E.deserialize_(JSON.parse(JSON.stringify(stored))));
  assert('P2 pet survives deserialize_ -> serializeDialState_ (chaos-cars path)', JSON.stringify(JSON.parse(round).pet) === JSON.stringify(pet), round);
  assert('P3 pet survives citizenMemory serialize_', JSON.stringify(E.serialize_(E.deserialize_(stored)).pet) === JSON.stringify(pet));
  assert('P4 no pet key when the citizen has none', !('pet' in JSON.parse(C.serializeDialState_(E.newCitizen_()))));
}

// engine.197 (codex dial review 2026-10-17, hunt 1c): a line stamped after the current Cycle never folds
// and never moves the watermark (the engine57 spouse migration stamped Y3C29 = C133 at C101).
{
  const state = E.newCitizen_();
  state.folded = 105;
  const ctx = makeCtx([{ POPID: 'SYNTHETIC-FUTURE',
    LifeHistory: 'Y3C29 — [Household] Synthetic future-dated line\nC106 — [Promotion] Synthetic real promotion',
    TraitProfile: 'Updated:c105', DialState: JSON.stringify(state) }], 106, true);
  C.compressLifeHistory_(ctx);
  const stored = JSON.parse(get(ctx, 0, 'DialState'));
  assert('F1 a future-stamped line does not move the watermark; the real C106 line folds', stored.folded === 106 && stored.mood.drive > 0,
    JSON.stringify({ folded: stored.folded, driveMood: stored.mood.drive }));
  assert('F2 the future line does not reach family', !(stored.mood.family > 0), JSON.stringify(stored.mood));
  assert('F3 the future line is counted', ctx.summary.lifeHistoryCompression.futureStamped.entries === 1, JSON.stringify(ctx.summary.lifeHistoryCompression.futureStamped));
  // a watermark already past the Cycle is counted, and its row is left as stored (repair is separate)
  const frozen = E.newCitizen_(); frozen.folded = 133;
  const ctx2 = makeCtx([{ POPID: 'SYNTHETIC-FROZEN', LifeHistory: 'C106 — [Promotion] Synthetic promotion',
    TraitProfile: 'Updated:c105', DialState: JSON.stringify(frozen) }], 106, true);
  C.compressLifeHistory_(ctx2);
  assert('F4 a watermark past the Cycle is counted and not lowered', ctx2.summary.lifeHistoryCompression.futureStamped.watermarkRows === 1 &&
    JSON.parse(get(ctx2, 0, 'DialState')).folded === 133);
}

// ── engine.286 N31 (the wake is a turn, Task 1): the Phase 9 entrance and the Phase 5 → 9 → 5 sequence ──
console.log('═══ Section N31 — the stated aim across Phase 5 and the Phase 9 drain');
{
  const MAN = require('../phase05-citizens/maneuverEngine.js');
  const NCFG = { maneuverClimbBar: 60, maneuverRetreatDebt: 6, maneuverStandingMargin: 5, maneuverClimbOdds: 1.5, maneuverRetreatOdds: 0.5, maneuverDriveWeight: 0.7 };
  const NH = ['POPID', 'Status', 'ClockMode', 'BirthYear', 'DebtLevel', 'HouseholdId', 'LineageId', 'DialState', 'TraitProfile', 'LifeHistory', 'LastUpdated',
    'MaritalStatus', 'SpouseId', 'NumChildren', 'LastPromotionCycle', 'EmployerBizId'];
  const nrow = (o) => NH.map(h => o[h] === undefined ? '' : o[h]);
  const ndial = () => C.serializeDialState_(global.newCitizen_());
  // A–K then L; `short` cuts the row at H (the live header's width)
  const nri = (pop, aim, o) => { o = o || {}; const r = ['t', pop, 120, 'morning', o.event === undefined ? 'Career' : o.event, 'snip', o.applied || 'no', o.affect === undefined ? 'Hopeful' : o.affect, o.person || '', '', '']; if (aim !== undefined) r.push(aim); return o.short ? r.slice(0, 8) : r; };
  const NRI_HEAD = ['ts', 'popId', 'cycle', 'wake', 'event', 'snippet', 'applied', 'affect'];
  function nctx(rows, intake, cycle) {
    const grid = [NRI_HEAD].concat(intake);
    return { mode: {}, now: 'now', config: Object.assign({ cycleCount: cycle }, NCFG), summary: { absoluteCycle: cycle, cycleId: cycle },
      ledger: { headers: NH, rows, dirty: false, sheet: 'Simulation_Ledger' }, persist: { updates: [] }, grid,
      ss: { getSheetByName: (n) => n === 'Reflection_Intake' ? { getDataRange: () => ({ getValues: () => grid }) } : null } };
  }
  // Phase 10 stand-in: the applied=yes intents land on the grid
  const commit = (ctx) => ctx.persist.updates.forEach(u => { if (u.tab === 'Reflection_Intake' && u.col === 7) ctx.grid[u.row - 1][6] = u.value; });
  const aimAt = (ctx, i) => { const d = JSON.parse(ctx.ledger.rows[i][NH.indexOf('DialState')] || '{}'); return d.maneuver ? d.maneuver.aim : undefined; };
  const adult = (o) => Object.assign({ Status: 'Active', ClockMode: 'ENGINE', BirthYear: 2000, DebtLevel: 0, DialState: ndial() }, o);

  // behaviour 1 at Phase 9: with the aim code loaded, rows carrying no aim drain byte-equal to the code absent
  {
    const intake = [nri('POP-A'), nri('POP-A', ''), nri('POP-A', 'NONE'), nri('POP-B', 'bogus'), nri('POP-B', undefined, { short: true })];
    const runP9 = () => { const ctx = nctx([nrow(adult({ POPID: 'POP-A', LifeHistory: '' })), nrow(adult({ POPID: 'POP-B', HouseholdId: 'HH-1' }))], intake.map(r => r.slice()), 120); C.compressLifeHistory_(ctx, { forceAll: true }); delete ctx.ss; return JSON.stringify({ rows: ctx.ledger.rows, up: ctx.persist.updates, s: ctx.summary.lifeHistoryCompression }); };
    const absent = runP9();
    global.maneuverStoreAimAtDrain_ = MAN.maneuverStoreAimAtDrain_; global.maneuverAimWord_ = MAN.maneuverAimWord_;
    const present = runP9();
    assert('N1 Phase 9: no-aim rows (blank L, NONE, off-list, A–H only) drain byte-equal with the aim code loaded or absent', absent === present);
    assert('N1 ...and S.lifeHistoryCompression carries no aims field', JSON.parse(present).s.aims === undefined);
    const pend = C.readPendingReflections_(nctx([], intake.map(r => r.slice()), 120));
    assert('N1 readPendingReflections_ adds no aim field to a row without one', pend['POP-A'].concat(pend['POP-B']).every(e => !('aim' in e) && !('aimPerson' in e)));
  }

  // behaviour 5 at Phase 9: short rows, a narrow grid, an empty tab, a missing tab
  {
    let threw = false, outs = [];
    try {
      outs.push(C.readPendingReflections_({ ss: { getSheetByName: () => null } }));
      outs.push(C.readPendingReflections_({ ss: { getSheetByName: () => ({ getDataRange: () => ({ getValues: () => [] }) }) } }));
      outs.push(C.readPendingReflections_(nctx([], [['t', 'POP-A'], ['t'], nri('POP-A', undefined, { short: true })], 120)));
      const c5 = nctx([nrow(adult({ POPID: 'POP-A' }))], [['t', 'POP-A'], nri('POP-A', undefined, { short: true }), nri('POP-A').slice(0, 10)], 120);
      C.compressLifeHistory_(c5, { forceAll: true });
      outs.push(aimAt(c5, 0) === undefined);
    } catch (e) { threw = e.message; }
    assert('N5 Phase 9: short rows / narrow grid / empty tab / missing tab read no aim and never throw',
      !threw && JSON.stringify(outs[0]) === '{}' && JSON.stringify(outs[1]) === '{}' && outs[2]['POP-A'].length === 1 && !('aim' in outs[2]['POP-A'][0]) && outs[3] === true, threw || JSON.stringify(outs));
  }

  // behaviours 4 + 10: Phase 5 reads CHILD, the child comes the same fire, Phase 9 reads the same row, the next fire clears
  {
    const rows = [nrow(adult({ POPID: 'POP-K', HouseholdId: 'HH-1', MaritalStatus: 'married', SpouseId: 'POP-S', NumChildren: 1 }))];
    const ctx = nctx(rows, [nri('POP-K', 'CHILD')], 120);
    MAN.runManeuverEngine_(ctx);
    const p5 = JSON.stringify(aimAt(ctx, 0));
    assert('N4 Phase 5 takes CHILD with its baseline n = 1', p5 === JSON.stringify({ g: 'child', t: '', c: 120, n: 1 }), p5);
    rows[0][NH.indexOf('NumChildren')] = 2;                   // the birth lands in Phase 5 (Generational), same fire
    C.compressLifeHistory_(ctx, { forceAll: true });
    assert('N10 idempotent: Phase 9 reading the same row leaves one aim with the same baseline (n stays 1, not re-captured at 2)', JSON.stringify(aimAt(ctx, 0)) === p5, JSON.stringify(aimAt(ctx, 0)));
    assert('N10 ...the drain skips the row Phase 5 already ruled on (no drain aim action)', ctx.summary.maneuver.aimRows[2] === true && ctx.summary.lifeHistoryCompression.aims === undefined, JSON.stringify(ctx.summary.lifeHistoryCompression.aims));
    commit(ctx);
    assert('N4 the row was marked applied', ctx.grid[1][6] === 'yes');
    const next = nctx(rows, [], 121); next.grid.length = 0; ctx.grid.forEach(r => next.grid.push(r));
    const o = MAN.runManeuverEngine_(next);
    assert('N4 next fire: CHILD reached, cleared', aimAt(next, 0) === undefined && o.counts.aim.reached === 1 && !('aim' in o.byPop['POP-K']), JSON.stringify(aimAt(next, 0)));
  }
  // behaviour 4, PARTNER: the marriage lands the same fire
  {
    const rows = [nrow(adult({ POPID: 'POP-P', MaritalStatus: 'single' }))];
    const ctx = nctx(rows, [nri('POP-P', 'PARTNER', { person: 'POP-Q' })], 120);
    MAN.runManeuverEngine_(ctx);
    const p5 = JSON.stringify(aimAt(ctx, 0));
    rows[0][NH.indexOf('MaritalStatus')] = 'married'; rows[0][NH.indexOf('SpouseId')] = 'POP-Q';
    C.compressLifeHistory_(ctx, { forceAll: true }); commit(ctx);
    assert('N4 PARTNER: Phase 9 after a same-fire marriage keeps the Phase 5 aim as taken', JSON.stringify(aimAt(ctx, 0)) === p5 && JSON.parse(p5).t === 'POP-Q');
    const next = nctx(rows, [], 121); next.grid.length = 0; ctx.grid.forEach(r => next.grid.push(r));
    MAN.runManeuverEngine_(next);
    assert('N4 PARTNER: next fire, married → cleared', aimAt(next, 0) === undefined);
  }
  // behaviour 4, HOME with no household: the solo door forms one the same fire — Phase 9 keeps the
  // establish aim as Phase 5 took it (no re-resolve to home), the next fire clears it as reached
  {
    const rows = [nrow(adult({ POPID: 'POP-H' }))];
    const ctx = nctx(rows, [nri('POP-H', 'HOME')], 120);
    MAN.runManeuverEngine_(ctx);
    const p5 = JSON.stringify(aimAt(ctx, 0));
    rows[0][NH.indexOf('HouseholdId')] = 'HH-0120-F001';      // householdFormationEngine.js solo door, same fire
    C.compressLifeHistory_(ctx, { forceAll: true }); commit(ctx);
    assert('N4 HOME: Phase 9 after a same-fire solo door keeps establish as taken (not re-read as a house aim)', JSON.stringify(aimAt(ctx, 0)) === p5 && JSON.parse(p5).g === 'establish' && ctx.summary.lifeHistoryCompression.aims === undefined, JSON.stringify(aimAt(ctx, 0)));
    const next = nctx(rows, [], 121); next.grid.length = 0; ctx.grid.forEach(r => next.grid.push(r));
    MAN.runManeuverEngine_(next);
    assert('N4 HOME: next fire, the household formed → cleared', aimAt(next, 0) === undefined);
  }
  // review 1: a moot aim (a married citizen's PARTNER) — Phase 5 drops it once; the drain does not re-store it
  {
    const rows = [nrow(adult({ POPID: 'POP-W', MaritalStatus: 'married', SpouseId: 'POP-V' }))];
    const ctx = nctx(rows, [nri('POP-W', 'PARTNER')], 120);
    const o5 = MAN.runManeuverEngine_(ctx);
    assert('R1 Phase 5: a married PARTNER is moot — set 1, moot 1, not kept', o5.counts.aim.set === 1 && o5.counts.aim.moot === 1 && aimAt(ctx, 0) === undefined, JSON.stringify(o5.counts.aim));
    C.compressLifeHistory_(ctx, { forceAll: true }); commit(ctx);
    assert('R1 Phase 9: the drain does not re-store it (no aim on DialState, no drain action)', aimAt(ctx, 0) === undefined && ctx.summary.lifeHistoryCompression.aims === undefined, JSON.stringify(ctx.summary.lifeHistoryCompression.aims));
    const next = nctx(rows, [], 121); next.grid.length = 0; ctx.grid.forEach(r => next.grid.push(r));
    const o6 = MAN.runManeuverEngine_(next);
    assert('R1 next Phase 5: nothing to drop again (no aim tally, no aim)', o6.counts.aim === undefined && aimAt(next, 0) === undefined);
  }
  // review 2: no DialState base — not weighted this fire; the drain stores it; the next fire (a base now) baselines it
  {
    const rows = [nrow(adult({ POPID: 'POP-B', HouseholdId: 'HH-1', MaritalStatus: 'married', NumChildren: 1, DialState: '' }))];
    const ctx = nctx(rows, [nri('POP-B', 'CHILD')], 120);
    const o5 = MAN.runManeuverEngine_(ctx);
    assert('R2 Phase 5: a no-base citizen\'s CHILD aim is not on the entry, not weighted, not counted, not ruled on',
      !('aim' in o5.byPop['POP-B']) && MAN.maneuverAimFactor_(ctx, 'POP-B', 'child', 'child') === 1 && o5.counts.aim === undefined && o5.aimRows === undefined);
    C.compressLifeHistory_(ctx, { forceAll: true }); commit(ctx);
    const at9 = aimAt(ctx, 0);
    assert('R2 Phase 9: the drain stores it with no baseline', at9 && at9.g === 'child' && at9.n === undefined && ctx.summary.lifeHistoryCompression.aims.set === 1, JSON.stringify(at9));
    const next = nctx(rows, [], 121); next.grid.length = 0; ctx.grid.forEach(r => next.grid.push(r));
    const o6 = MAN.runManeuverEngine_(next);
    assert('R2 next fire, a base now: Phase 5 baselines it (n = 1) and it weights', aimAt(next, 0).n === 1 && o6.byPop['POP-B'].aim === 'child' && MAN.maneuverAimFactor_(next, 'POP-B', 'child') === 1.5);
  }
  // a wake landing mid-fire: Phase 5 saw nothing, Phase 9 stores the word, the next Phase 5 takes the baseline
  {
    const rows = [nrow(adult({ POPID: 'POP-M', HouseholdId: 'HH-1', NumChildren: 0, EmployerBizId: 'BIZ-1', LastPromotionCycle: 100 }))];
    const ctx = nctx(rows, [], 120);
    MAN.runManeuverEngine_(ctx);
    ctx.grid.push(nri('POP-M', 'HOME'), nri('POP-M', 'NONE'));   // the wake lands between Phase 5 and Phase 9
    C.compressLifeHistory_(ctx, { forceAll: true }); commit(ctx);
    const at9 = aimAt(ctx, 0);
    assert('N-mid Phase 9 stores a row Phase 5 did not see — kind and cycle, no baseline yet; NONE after it is no clear', at9 && at9.g === 'home' && at9.c === 120 && at9.n === undefined, JSON.stringify(at9));
    const next = nctx(rows, [], 121); next.grid.length = 0; ctx.grid.forEach(r => next.grid.push(r));
    const o = MAN.runManeuverEngine_(next);
    assert('N-mid next Phase 5 takes the baseline and the aim weights the home roll', aimAt(next, 0).n === 'HH-1' && o.byPop['POP-M'].aim === 'home');
  }
  // Phase 9 bars: a minor, the deceased, a GAME citizen's WORK; LETGO clears at Phase 9
  {
    const rows = [nrow(adult({ POPID: 'POP-Y', BirthYear: 2035 })), nrow(adult({ POPID: 'POP-D', Status: 'Deceased' })), nrow(adult({ POPID: 'POP-G', ClockMode: 'GAME' })), nrow(adult({ POPID: 'POP-H', ClockMode: 'GAME' })), nrow(adult({ POPID: 'POP-L' }))];
    const ld = JSON.parse(rows[4][NH.indexOf('DialState')]); ld.maneuver = { aim: { g: 'money', t: '', c: 110, n: '' } }; rows[4][NH.indexOf('DialState')] = JSON.stringify(ld);
    const ctx = nctx(rows, [], 120);
    MAN.runManeuverEngine_(ctx);
    ctx.grid.push(nri('POP-Y', 'HOME'), nri('POP-D', 'WORK'), nri('POP-G', 'WORK'), nri('POP-H', 'PARTNER'), nri('POP-L', 'LETGO'));
    C.compressLifeHistory_(ctx, { forceAll: true });
    const ag = ctx.summary.lifeHistoryCompression.aims || {};
    assert('N9 Phase 9: a minor and the deceased never carry an aim', aimAt(ctx, 0) === undefined && aimAt(ctx, 1) === undefined && ag.barred === 2, JSON.stringify(ag));
    assert('N9 Phase 9: a GAME citizen\'s WORK is ignored; his PARTNER is stored', aimAt(ctx, 2) === undefined && ag.ignored === 1 && aimAt(ctx, 3) && aimAt(ctx, 3).g === 'partner');
    assert('N9 Phase 9: LETGO clears a standing aim (and drops the emptied maneuver)', aimAt(ctx, 4) === undefined && JSON.parse(rows[4][NH.indexOf('DialState')]).maneuver === undefined && ag.letGo === 1);
  }
  delete global.maneuverStoreAimAtDrain_; delete global.maneuverAimWord_;
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
