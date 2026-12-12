/**
 * chaosCarsCitizenDial.test.js — engine.42 chaos-trauma WIRING (S275).
 *
 * The pure accumulator is proven in chaosTrauma.test.js. This proves the chaos-cars
 * SEAM: writeCitizenEvent_ accrues into the citizen's DialState on the shared ctx.ledger
 * row, escalates to a labeled break across cycles (persistence), and stamps the break tag
 * into the LifeHistory_Log provenance. Drives writeCitizenEvent_ directly (deterministic),
 * bypassing the rng scope-picker.
 *
 * Run: node scripts/chaosCarsCitizenDial.test.js
 */

// --- inject the Apps Script global surface writeCitizenEvent_ now calls ---
const cm = require('../utilities/citizenMemory.js');
const comp = require('../utilities/compressLifeHistory.js');
const dialMap = require('../utilities/citizenDialMap.js');
const { makeDemandFixture_ } = require('./careJusticeService.test.js');
global.careJusticeResidentIndex_ = require('../phase04-events/careJusticeService.js').careJusticeResidentIndex_;
global.Logger = { log() {} };
global.inWorldStamp_ = () => 'C100';
['deserialize_', 'serialize_', 'accrueChaos_', 'applyChaosReaction_', 'newCitizen_']
  .forEach(k => { global[k] = cm[k]; });
global.parseDialState_ = comp.parseDialState_;
global.serializeDialState_ = comp.serializeDialState_;
global.nudgesForEvent_ = dialMap.nudgesForEvent_;
const appendIntents = [];
global.queueAppendIntent_ = (ctx, tab, row) => appendIntents.push({ tab, row });

// engine.290: the chaos engine reads the transit dials (train weight) and the BART
// station table (the train's hood filter) — Apps Script globals from Phase 2 / utilities.
global.transitDials_ = (ctx) => Object.assign({ transitChaosWeight: 0.5, transitStaffingGovernor: 0 }, (ctx && ctx._transitDials) || {});
global.OAKLAND_BART_STATIONS = new Function(require('fs').readFileSync(require('path').join(__dirname, '..', 'utilities', 'ensureTransitMetrics.js'), 'utf8') + '\nreturn OAKLAND_BART_STATIONS;')();
const eng = require('../phase04-events/chaosCarsEngine.js');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail != null ? ': ' + detail : ''}`); failed++; }
}

// minimal shared ctx.ledger with a DialState column (col index 5)
function makeCtx() {
  const ledger = {
      headers: ['POPID', 'First', 'Last', 'Neighborhood', 'LifeHistory', 'DialState', 'LastUpdated'],
      rows: [['POP-09001', 'Test', 'Citizen', 'Fruitvale', '', '', '']],
      dirty: false
    };
  ledger.headers.push('Status');
  ledger.rows[0].push('active');
  return { summary: { cycleRef: 'C100', careJusticeDemand: makeDemandFixture_('Fruitvale', ledger) }, ledger };
}
const target = { rowIndex: 0, popId: 'POP-09001', neighborhood: 'Fruitvale', tier: 4 };
const vehicle = { name: 'tow_truck' };
const outcomeLow = { outcome: 'ticket', severity: 'low', lifeHistoryTag: 'Setback' };
const outcomeHigh = { outcome: 'arrested', severity: 'high', lifeHistoryTag: 'Transgression-Serious' };

function lastEventTag() { return appendIntents[appendIntents.length - 1].row[3]; }
function dialOf(ctx) { return JSON.parse(ctx.ledger.rows[0][5]); }

// ── hit 1: accrues, writes DialState, no break yet ───────────────────────────
const ctx = makeCtx();
eng.writeCitizenEvent_(ctx, target, vehicle, outcomeLow, 100, 'got a ticket');
assert('hit1 -> DialState written', ctx.ledger.rows[0][5].length > 0);
assert('hit1 -> chaosExposure count 1', dialOf(ctx).chaosExposure.count === 1, ctx.ledger.rows[0][5]);
assert('hit1 -> eventTag has no break tag', lastEventTag() === 'Setback|chaos_cars|tow_truck|chaosOutcome:ticket' /* engine.395: the outcome rides the tag */, lastEventTag());
assert('hit1 -> col-O carries the dial tag', /\[Setback\]/.test(ctx.ledger.rows[0][4]));

// ── hit 2 (next cycle, SAME ctx row = persistence): escalates to wary ─────────
eng.writeCitizenEvent_(ctx, target, { name: 'pothole_truck' }, outcomeLow, 101, 'another ticket');
assert('hit2 -> count 2 (persisted across cycle)', dialOf(ctx).chaosExposure.count === 2, ctx.ledger.rows[0][5]);
assert('hit2 -> break stamped in provenance', /chaos:wary/.test(lastEventTag()), lastEventTag());
assert('hit2 -> composure dropped to 46', dialOf(ctx).base.composure === 46, dialOf(ctx).base.composure);
assert('hit2 -> reactedLevel 1', dialOf(ctx).chaosExposure.reactedLevel === 1);

// ── hit 3 high-severity: escalates to traumatized, once ──────────────────────
eng.writeCitizenEvent_(ctx, target, { name: 'street_sweeper' }, outcomeHigh, 102, 'arrested');
assert('hit3 -> traumatized provenance', /chaos:trauma/.test(lastEventTag()), lastEventTag());
// engine.201 W1e: the -8 break shrinks with room below the midpoint (cur 46 -> x0.92 = -7.36)
assert('hit3 -> composure 46->38.64 (room-scaled break)', Math.abs(dialOf(ctx).base.composure - 38.64) < 1e-9, dialOf(ctx).base.composure);

// ── hit 4 (still traumatized, no fresh escalation): no new break tag ─────────
eng.writeCitizenEvent_(ctx, target, { name: 'tow_truck' }, outcomeHigh, 103, 'arrested again');
assert('hit4 -> no re-break tag', !/chaos:(wary|trauma)/.test(lastEventTag()), lastEventTag());
assert('hit4 -> composure unchanged (no runaway)', Math.abs(dialOf(ctx).base.composure - 38.64) < 1e-9, dialOf(ctx).base.composure);

// ── base + streak survive every write (no clobber of the dial spine) ─────────
assert('base preserved through all writes', typeof dialOf(ctx).base.drive === 'number');
assert('streak preserved through all writes', dialOf(ctx).streak !== undefined);

// engine.201 W1e/W1h — synthetic local citizen; real chaos writer and config.
{
  const ctx = makeCtx();
  ctx.ledger.rows[0][0] = 'SYNTHETIC-W1-CHAOS';
  const target = { rowIndex: 0, popId: 'SYNTHETIC-W1-CHAOS', neighborhood: 'Fruitvale', tier: 4 };
  const initial = cm.newCitizen_({ composure: 1, openness: 1 });
  ctx.ledger.rows[0][5] = comp.serializeDialState_(initial);
  const values = [];
  for (let cycle = 101; cycle <= 220; cycle++) {
    ctx.summary.absoluteCycle = cycle;
    eng.writeCitizenEvent_(ctx, target, vehicle, outcomeHigh, cycle, 'Synthetic W1 chaos consequence');
    const state = cm.deserialize_(dialOf(ctx));
    values.push([cm.current_(state, 'composure'), cm.current_(state, 'openness')]);
  }
  assert('W1e chaos reaction stays off current-value zero for 120 Cycles',
    values.every(v => v.every(n => n > 0 && n < 100)) && values.some(v => v[0] < 1),
    JSON.stringify({ first: values[0], second: values[1], last: values[119] }));
  const configs = require('../utilities/chaosCarsConfig.js').VEHICLE_CONFIGS;
  const outcomes = configs.flatMap(v => v.textureOutcomes.map(o => ({ vehicle: v.name, ...o })));
  for (const name of ['pulled_over_warning', 'traffic_jam', 'vital_document_delivered']) {
    const found = outcomes.filter(o => o.outcome === name);
    assert(`W1h ${name} carries a consequential citizen tag`,
      found.length > 0 && found.every(o => name === 'vital_document_delivered' ? o.lifeHistoryTag && o.lifeHistoryTag !== 'Background' : o.lifeHistoryTag === 'Friction'),
      JSON.stringify(found.map(o => ({ vehicle: o.vehicle, tag: o.lifeHistoryTag }))));
  }
  const background = outcomes.filter(o => o.lifeHistoryTag === 'Background');
  assert('W1h no chaos citizen outcome is Background', background.length === 0,
    background.map(o => `${o.vehicle}/${o.outcome}`).join(', '));
}

// Task 4: isolated synthetic ambulance receipts; no intent is sent to a Sheet.
function medicalCtx(status, cause) {
  const ctx = makeCtx();
  ctx.ledger.headers.push('StatusStartCycle', 'HealthCause');
  ctx.ledger.rows[0][7] = status;
  ctx.ledger.rows[0].push('', cause || '');
  ctx.ledger.rows[0][0] = 'SYNTHETIC-CHAOS-CARE';
  return ctx;
}
const medicalTarget = { ...target, popId: 'SYNTHETIC-CHAOS-CARE' };
const ambulance = { name: 'ambulance', displayName: 'Synthetic ambulance' };
const emergency = { outcome: 'medical_emergency', severity: 'high', lifeHistoryTag: 'Setback', weight: 1 };
const accident = { outcome: 'workplace_accident', severity: 'high', lifeHistoryTag: 'Setback', weight: 1 };

{
  const ctx = medicalCtx('active');
  const receipt = eng.writeCitizenEvent_(ctx, medicalTarget, ambulance, emergency, 100, 'synthetic emergency');
  assert('T4-1 active ambulance returns an unpushed intake with row cause',
    receipt.kind === 'intake' && receipt.intakeType === 'illness' && receipt.sourceSystem === 'ambulance' &&
    receipt.sourceEventId === '' && receipt.cause === 'a sudden medical emergency' &&
    !ctx.summary.hospitalEvents);
  const injury = eng.writeCitizenEvent_(medicalCtx('active'), medicalTarget, ambulance, accident, 100, 'synthetic accident');
  assert('T4-1 workplace accident is injury with written prose',
    injury.kind === 'intake' && injury.intakeType === 'injury' && injury.cause === 'a workplace accident');
}
{
  const ctx = medicalCtx('recovering', 'synthetic prior cause');
  const receipt = eng.writeCitizenEvent_(ctx, medicalTarget, ambulance, emergency, 100, 'synthetic re-escalation');
  assert('T4-3 recovering returns transition with prior row cause and blank source fields',
    receipt.kind === 'transition' && receipt.cause === 'synthetic prior cause' &&
    receipt.intakeType === '' && receipt.sourceSystem === '' && receipt.sourceEventId === '' &&
    ctx.ledger.rows[0][7] === 'critical');
}
{
  const ctx = medicalCtx('retired');
  const receipt = eng.writeCitizenEvent_(ctx, medicalTarget, ambulance, emergency, 100, 'synthetic retiree hit');
  // engine.369 Cut 3 (builder 2026-12-06 "like any adult"): a retiree is admitted; the receipt carries where they came from
  assert('T4-6 a retiree is admitted with an intake receipt from retired', receipt && receipt.kind === 'intake' && receipt.from === 'retired' && ctx.ledger.rows[0][7] === 'critical', JSON.stringify(receipt));
}
{
  const ctx = medicalCtx('active');
  const receipt = eng.writeCitizenEvent_(ctx, medicalTarget, { name: 'oari_van' },
    { outcome: 'deescalated', severity: 'low', lifeHistoryTag: 'Setback' }, 100, 'synthetic diversion');
  assert('T4-8 de-escalation emits no hospital receipt', receipt === null && !ctx.summary.hospitalEvents);
}

// The real caller draws eventId after the citizen write, queues the Chaos_Cars
// payload, then publishes the receipt. Fixed draws prove this ordering.
global.validateAllChaosConfigs_ = () => {};
global.validateOutcome = () => {};
global.chaosOutcomePool_ = vehicle => vehicle.textureOutcomes;
global.loadChaosCarsConfig_ = () => [{ ...ambulance, episodic: false, baseFrequencyWeight: 1,
  scopes: ['citizen'], textureOutcomes: [emergency], metricImpacts: [] }];
function fixedMedicalRun(failPayload) {
  const ctx = medicalCtx('active');
  ctx.summary.cycleId = 100;
  let draws = 0;
  ctx.rng = () => { draws++; return draws === 1 ? 0 : ((draws * 17) % 97) / 97; };
  const recorded = [];
  global.writeChaosCarsRow_ = (_ctx, payload) => {
    if (failPayload) throw new Error('synthetic payload failure');
    recorded.push(payload.eventId);
  };
  let error = null;
  try { eng.runChaosCarsEngine_(ctx); } catch (e) { error = e; }
  return { ctx, draws, recorded, error };
}
{
  const run = fixedMedicalRun(false);
  const receipts = run.ctx.summary.hospitalEvents || [];
  assert('T4-1 caller publishes intake after source row with matching eventId',
    !run.error && run.recorded.length === 3 && receipts.length === 1 &&
    receipts[0].sourceEventId === 'ambulance:' + run.recorded[0] + ':SYNTHETIC-CHAOS-CARE',
    run.error && run.error.message);
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const expectedIds = [7, 20, 33].map(start => Array.from({ length: 8 }, (_, offset) =>
    chars.charAt(Math.floor(((((start + offset) * 17) % 97) / 97) * chars.length))).join(''));
  assert('T4-12 fixed RNG uses two target draws and stable payload IDs',
    run.draws === 42 && JSON.stringify(run.recorded) === JSON.stringify(expectedIds),
    JSON.stringify({ draws: run.draws, recorded: run.recorded, expectedIds }));
}
{
  const run = fixedMedicalRun(true);
  assert('T4-9 payload failure leaves Status flipped but no receipt',
    !!run.error && run.ctx.ledger.rows[0][7] === 'critical' && !run.ctx.summary.hospitalEvents,
    run.error && run.error.message);
}

// engine.404 — a small ambulance call is a small visit to care, not an illness (ruled 2026-12-12).
{
  const configs = require('../utilities/chaosCarsConfig.js').VEHICLE_CONFIGS;
  const amb = configs.find(v => v.name === 'ambulance');
  const minor = amb.textureOutcomes.find(o => o.outcome === 'minor_injury');
  assert('404-1 the small call carries the visit mark; the two heavy outcomes keep theirs',
    minor.lifeHistoryTag === 'Care-Visit' &&
    amb.textureOutcomes.find(o => o.outcome === 'medical_emergency').lifeHistoryTag === 'Critical' &&
    amb.textureOutcomes.find(o => o.outcome === 'workplace_accident').lifeHistoryTag === 'Hospitalized');
  assert('404-2 the visit mark moves what the illness mark moved (composure -2) and reads as the same everyday trait',
    JSON.stringify(dialMap.nudgesForEvent_('Care-Visit', 1, '')) === JSON.stringify(dialMap.nudgesForEvent_('Health', 1, '')) &&
    JSON.stringify(dialMap.nudgesForEvent_('Care-Visit', 1, '')) === '{"composure":-2}' &&
    /'Care-Visit': \{ grounded: 0\.4, volatile: 0\.4 \}/.test(require('fs').readFileSync(require('path').join(__dirname, '..', 'utilities', 'compressLifeHistory.js'), 'utf8')));
  const c = makeCtx();
  const before = appendIntents.length;
  let draws = 0; c.rng = () => { draws++; return 0; };
  eng.writeCitizenEvent_(c, target, amb, minor, 100, 'iced a twisted ankle on the stoop and limped through the rest of their day');
  const cell = c.ledger.rows[0][4];
  assert('404-3 the page line is [Care-Visit], and never matches the two illness reads',
    /^C100 — \[Care-Visit\] iced a twisted ankle/.test(cell) && cell.indexOf('[Health]') < 0 && !cell.match(/\[Health\]/g));
  assert('404-4 its log row is its record: one row, the outcome on the tag',
    appendIntents.length === before + 1 && lastEventTag() === 'Care-Visit|chaos_cars|ambulance|chaosOutcome:minor_injury', lastEventTag());
  assert('404-5 no Status, no receipt; the chaos exposure still accrues',
    c.ledger.rows[0][7] === 'active' && !c.summary.hospitalEvents && dialOf(c).chaosExposure.count === 1);
  assert('404-6 the visit pass is told once: who, where, from the ambulance',
    JSON.stringify(c.summary.careVisitSources) === JSON.stringify([{ popId: 'POP-09001', name: 'Test Citizen', hood: 'Fruitvale', source: 'ambulance' }]));
  assert('404-7 telling it takes no draw', draws === 0);
  for (const state of ['hospitalized', 'critical', 'recovering', 'injured', 'serious-condition']) {
    const inCare = makeCtx(); inCare.ledger.rows[0][7] = state;
    eng.writeCitizenEvent_(inCare, target, amb, minor, 100, 'got a cut closed at the curb');
    assert('404-8 someone ' + state + ' that week is not counted as sent home', !inCare.summary.careVisitSources &&
      /\[Care-Visit\]/.test(inCare.ledger.rows[0][4]) && inCare.ledger.rows[0][7] === state);
  }
  const heavy = makeCtx();
  eng.writeCitizenEvent_(heavy, target, amb, amb.textureOutcomes.find(o => o.outcome === 'medical_emergency'), 100, 'collapsed');
  const other = makeCtx();
  eng.writeCitizenEvent_(other, target, vehicle, outcomeLow, 100, 'got a ticket');
  assert('404-9 an emergency and another vehicle\'s outcome are never visits', !heavy.summary.careVisitSources && !other.summary.careVisitSources);
  const wake = require('fs').readFileSync(require('path').join(__dirname, '..', 'lib', 'wakePerception.js'), 'utf8');
  const salientLine = wake.split('\n').find(l => l.indexOf('const SALIENT_TAG = ') === 0);
  const SALIENT = new Function('return ' + salientLine.slice('const SALIENT_TAG = '.length).replace(/;\s*$/, ''))();
  assert('404-10 the visit mark is not held as salient in the person\'s own wake; the illness mark still is',
    SALIENT instanceof RegExp && !SALIENT.test('Care-Visit') && SALIENT.test('Health'));
}

console.log(`\nchaosCarsCitizenDial: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
