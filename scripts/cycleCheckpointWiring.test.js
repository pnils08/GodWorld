#!/usr/bin/env node
'use strict';

/**
 * cycleCheckpointWiring.test.js — engine.95: the commit-boundary checkpoint, wired.
 *
 * The real runner wrapper (runWorldCycle, admitCycleFire_, closeCycleFire_), the real
 * checkpoint module (gate, save, admission routing, resumeCore_), the real sheet cache
 * and the real web trigger are loaded into a VM over fake sheets, a fake trigger
 * service and a fake fire-record store. The Cycle body is a stub that does what the
 * inline runner does at the commit boundary: queues the counter bump in the cache,
 * queues an intent, then calls the real gate. The executor and the four Phase-11
 * phases are stubs that record their calls.
 *
 * Run: node scripts/cycleCheckpointWiring.test.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log('  ok   ' + label); passed++; }
  else { console.error('  FAIL ' + label + (detail !== undefined ? ': ' + JSON.stringify(detail) : '')); failed++; }
}

function fakeSheet(rows) {
  const sh = {
    rows,
    getDataRange: () => ({ getValues: () => sh.rows.map(r => r.slice()) }),
    getLastRow: () => sh.rows.length,
    clearContents: () => { sh.rows.length = 0; },
    appendRow: (row) => { sh.rows.push(row.slice()); },
    getRange: (r, c, nr, nc) => ({
      getValue: () => (sh.rows[r - 1] || [])[c - 1] === undefined ? '' : sh.rows[r - 1][c - 1],
      setValue: (v) => { while (sh.rows.length < r) sh.rows.push([]); while (sh.rows[r - 1].length < c) sh.rows[r - 1].push(''); sh.rows[r - 1][c - 1] = v; },
      getValues: () => { const out = []; for (let i = 0; i < (nr || 1); i++) { const row = sh.rows[r - 1 + i] || []; const o = []; for (let j = 0; j < (nc || 1); j++) o.push(row[c - 1 + j] === undefined ? '' : row[c - 1 + j]); out.push(o); } return out; },
      setValues: (vals) => { for (let i = 0; i < vals.length; i++) { const rr = r - 1 + i; while (sh.rows.length <= rr) sh.rows.push([]); for (let j = 0; j < vals[i].length; j++) { while (sh.rows[rr].length < c + j) sh.rows[rr].push(''); sh.rows[rr][c - 1 + j] = vals[i][j]; } } },
      clearContent: () => { for (let i = 0; i < (nr || 1); i++) { const rr = r - 1 + i; if (sh.rows[rr]) for (let j = 0; j < (nc || 1); j++) sh.rows[rr][c - 1 + j] = ''; } while (sh.rows.length && sh.rows[sh.rows.length - 1].every(v => v === '')) sh.rows.pop(); }
    })
  };
  return sh;
}

function world(opts) {
  opts = opts || {};
  const w = { clock: 1800000000000, props: { CYCLE_TRIGGER_TOKEN: 'tok' }, triggers: [], triggerSeq: 0, triggerMode: 'ok', calls: [], executorMode: 'ok', bodyMode: 'commit' };
  const cfgRows = [['Key', 'Value', 'Description'], ['cycleCount', 110, ''], ['lastRun', 'x', ''], ['fireGuardMinutes', 0, ''],
    ['wallBudgetMs', 330000, ''], ['tailReserveMs', 60000, ''], ['checkpointSaveMs', 20000, ''], ['checkpointForce', 0, ''], ['checkpointFaultAt', 0, ''], ['checkpointResumeFaultAt', 0, '']];
  Object.assign(cfgRows, {});
  w.sheets = { World_Config: fakeSheet(cfgRows), Engine_Errors: fakeSheet([]), _CycleCheckpoint: opts.noTab ? null : fakeSheet([]), Simulation_Ledger: fakeSheet([['POPID'], ['POP-1']]),
    Engine_Run_Log: opts.noRunLog ? null : fakeSheet([['Cycle', 'StartedAt', 'State', 'Lifecycle', 'Part', 'Parts', 'RecordJSON']]) };   // engine.358
  w.log = [];
  const ss = { getSheetByName: n => w.sheets[n] || null };
  const D = function() { return arguments.length ? new (Function.prototype.bind.apply(Date, [null].concat([].slice.call(arguments))))() : new Date(w.clock); };
  D.now = () => w.clock;
  const box = {
    console, Math, JSON, Object, Array, String, Number, RegExp, isNaN, isFinite, parseInt, parseFloat, Error, Date: D,
    Logger: { log(m) { w.log.push(String(m)); }, getLog() { return w.log.join('\n'); } },   // engine.358: the run record reads getLog
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    PropertiesService: { getScriptProperties: () => ({
      getProperty: k => Object.prototype.hasOwnProperty.call(w.props, k) ? w.props[k] : null,
      setProperty: (k, v) => { w.props[k] = String(v); },
      deleteProperty: k => { delete w.props[k]; } }) },
    SpreadsheetApp: { flush: () => {} },
    ScriptApp: {
      newTrigger: (fn) => ({ timeBased: () => ({ after: () => ({ create: () => { if (w.triggerMode === 'fail') throw new Error('Authorization is required to perform that action.'); const t = { fn, id: 'trg-' + (++w.triggerSeq), getUniqueId() { return this.id; }, getHandlerFunction() { return this.fn; } }; w.triggers.push(t); return t; } }) }) }),
      getProjectTriggers: () => w.triggers.slice(),
      deleteTrigger: (t) => { w.triggers = w.triggers.filter(x => x !== t); }
    },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) },
    Utilities: { DigestAlgorithm: { SHA_1: 'SHA_1', SHA_256: 'SHA_256' }, Charset: { UTF_8: 'UTF_8' }, computeDigest: (a, input) => Array.from(crypto.createHash(a === 'SHA_256' ? 'sha256' : 'sha1').update(String(input), 'utf8').digest()).map(b => (b > 127 ? b - 256 : b)) },
    initializeModeFlags_: (ctx) => { ctx.mode = ctx.mode || { dryRun: false, replay: false }; ctx.persist = ctx.persist || { updates: [], logs: [], replaceOps: [] }; }
  };
  vm.createContext(box);
  for (const rel of ['phase01-config/engine94SheetContract.js', 'utilities/sheetCache.js', 'phase10-persistence/cycleCheckpoint.js', 'phase01-config/godWorldEngine2.js', 'utilities/webTrigger.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), box, { filename: rel });
  }
  // engine.95 G-EC101: the checkpoint payload builds the executor's LifeHistory_Log name / hood map (one global
  // scope in Apps Script); the executor is stubbed below, so load just that function from the real file.
  const whoSrc = fs.readFileSync(path.join(ROOT, 'phase10-persistence/persistenceExecutor.js'), 'utf8').match(/function lifeHistoryWhoMap_\(ctx\) \{[\s\S]*?\n\}/);
  if (!whoSrc) throw new Error('lifeHistoryWhoMap_ not found');
  vm.runInContext(whoSrc[0], box, { filename: 'lifeHistoryWhoMap_' });
  box.openSimSpreadsheet_ = () => ss;
  // stubs for what the resume calls
  box.executePersistIntents_ = (ctx) => {
    w.calls.push('executor');
    w.lhWhoAtExecutor = ctx._lhWho;   // engine.95 G-EC101: the name / hood map the executor fills life lines from
    if (w.executorMode === 'throw') throw new Error('executor blew up');
    ctx.persist.executionStats = { executed: ctx.persist.updates.length, errors: w.executorMode === 'errors' ? ['Sheet not found: Ghost_Tab'] : [] };
    ctx.persist.updates = []; ctx.persist.logs = []; ctx.persist.replaceOps = [];
  };
  box.initSimulationLedger_ = (ctx) => { w.calls.push('ledger'); ctx.ledger = { rows: [], dirty: false }; };
  box.processMediaIntake_ = () => { w.calls.push('intake'); };
  box.archiveClosedBusinesses_ = () => { w.calls.push('bizArchive'); };
  box.archiveCitizenExits_ = () => { w.calls.push('citizenArchive'); if (w.phase11Mode === 'throwCitizen') throw new Error('archive died'); };
  box.maintainLifeHistoryLog_ = () => { w.calls.push('trim'); };
  // the Cycle body at the commit boundary
  box.runWorldCycleLocked_ = (sheet, fire) => {
    w.calls.push('body');
    const cache = box.createSheetCache_(ss);
    const ctx = { ss, cache, now: new D(), config: {}, summary: { cycleId: null, auditIssues: [], phaseTimings: [] }, persist: { updates: [], logs: [], replaceOps: [] }, rng: { draws: 7 }, mode: { dryRun: false, replay: false } };
    ctx.ledger = { headers: ['POPID', 'First', 'Last', 'Neighborhood'], rows: [['POP-1', 'Ana', 'Reyes', 'Fruitvale']] };   // the post-Phase-9 in-memory ledger
    fire.ctx = ctx;
    box.loadConfig_(ctx);
    const cycle = Number(ctx.config.cycleCount) + 1;
    ctx.config.cycleCount = cycle; ctx.summary.cycleId = cycle; ctx.summary.cycle = cycle; ctx.summary.cycleRef = 'Y3C' + cycle; ctx.summary.absoluteCycle = cycle;
    ctx.summary.season = 'fall'; ctx.summary.simYear = 2042; ctx.summary.businessClosures = [{ id: 'BIZ-1' }];
    cache.queueWrite('World_Config', 2, 2, cycle);                       // the Phase1-AdvanceTime bump
    for (let i = 0; i < 3; i++) ctx.summary.phaseTimings.push({ phase: 'P' + i, ms: 1, ok: true });
    box.queueCellIntent_ ? null : null;
    ctx.persist.updates.push({ tab: 'LifeHistory_Log', kind: 'append', values: [[new D(), 'POP-1', 'x'.repeat(opts.bigIntent ? 120000 : 10)]], priority: 100 });
    if (w.bodyMode === 'throw') throw new Error('phase 5 died');
    const out = box.checkpointGate_(ctx, fire);
    if (out) { box.emitPhaseTimings_(ctx); return out; }   // the real body emits timings in its finally (engine.358 reads them)
    box.executePersistIntents_(ctx);
    box.checkExecutorStats_(ctx, fire);
    box.flushCacheAndVerify_(ctx, fire);
    box.emitPhaseTimings_(ctx);
    return null;
  };
  w.box = box; w.ss = ss;
  w.cycleCount = () => w.sheets.World_Config.rows.find(r => r[0] === 'cycleCount')[1];
  w.setCfg = (k, v) => { w.sheets.World_Config.rows.find(r => r[0] === k)[1] = v; };
  w.record = () => w.props.FIRE_ADMISSION_JSON ? JSON.parse(w.props.FIRE_ADMISSION_JSON) : null;
  w.manifest = () => box.readCheckpointManifest_(ss);
  w.errors = (phase) => w.sheets.Engine_Errors.rows.filter(r => !phase || r[2] === phase);
  w.get = (params) => box.doGet({ parameter: Object.assign({ token: 'tok' }, params) });
  w.post = (params) => box.doPost({ parameter: Object.assign({ token: 'tok' }, params) });
  w.resume = () => { try { return { res: box.resumeWorldCycle() }; } catch (e) { return { err: String(e.message) }; } };
  return w;
}

console.log('═══ 1 — the gate decision');
{
  const w = world(); const g = w.box.checkpointGateDecision_;
  assert('disarmed when any key is 0', g({ wallBudgetMs: 330000, tailReserveMs: 60000, checkpointSaveMs: 0 }, 300000).branch === 'tail' && g({ wallBudgetMs: 330000, tailReserveMs: 60000, checkpointSaveMs: 0 }, 300000).armed === false);
  assert('tail when elapsed + reserve fits', g({ wallBudgetMs: 330000, tailReserveMs: 60000, checkpointSaveMs: 20000 }, 270000).branch === 'tail');
  assert('checkpoint when the tail does not fit but the save does', g({ wallBudgetMs: 330000, tailReserveMs: 60000, checkpointSaveMs: 20000 }, 300000).branch === 'checkpoint');
  assert('late when not even the save fits', g({ wallBudgetMs: 330000, tailReserveMs: 60000, checkpointSaveMs: 20000 }, 320000).branch === 'late');
  assert('force 1 checkpoints even unarmed', g({ checkpointForce: 1 }, 10).branch === 'checkpoint' && g({ checkpointForce: 1 }, 10).forced === true);
  assert('force 2 is the late branch', g({ checkpointForce: 2 }, 10).branch === 'late');
}

console.log('═══ 2 — a normal fire runs its tail; executor stats ride the response');
{
  const w = world();
  const r = w.get({ expect: '110' });
  assert('ok, state done, no lifecycle', r.ok === true && r.state === 'done' && r.lifecycle === undefined, r);
  assert('counter advanced', w.cycleCount() === 111);
  assert('executor stats in the response, empty errors', r.persist && r.persist.executed === 1 && r.persist.errors.length === 0, r.persist);
  assert('no checkpoint written', w.manifest() === null && w.triggers.length === 0);
  w.executorMode = 'errors';
  const r2 = w.get({ expect: '111' });
  assert('executor error → the fire reads failed', r2.ok === false && /did not land/.test(r2.error) && w.record().state === 'failed', r2);
  assert('one Engine_Errors row names the sheet', w.errors('Phase10-ExecuteIntents').length === 1 && /Ghost_Tab/.test(w.errors('Phase10-ExecuteIntents')[0][3]));
  assert('stats still in the response', r2.persist && r2.persist.errors.length === 1);
}

console.log('═══ 3 — forced checkpoint, then the trigger resumes');
{
  const w = world(); w.setCfg('checkpointForce', 1);
  const r = w.get({ expect: '110' });
  assert('response: ok, state checkpointed, gen named', r.ok === true && r.state === 'checkpointed' && r.lifecycle === 'checkpointed' && r.checkpoint && /^c111-/.test(r.checkpoint.gen), r);
  assert('record checkpointed with no finish', w.record().state === 'checkpointed' && w.record().finishedMs === undefined, w.record());
  assert('counter NOT advanced (the bump is in the checkpoint, not flushed)', w.cycleCount() === 110);
  const m = w.manifest();
  assert('manifest ready with chunks, digest, trigger', m.state === 'ready' && m.n >= 1 && /^[0-9a-f]{12}$/.test(m.sha) && m.triggerId === 'trg-1' && m.forced === true && m.phasesSaved === 3, m);
  assert('chunk rows carry the prefix', w.sheets._CycleCheckpoint.rows.length === 1 + m.n && w.sheets._CycleCheckpoint.rows[1][3].charAt(0) === '~');
  assert('one visible Engine_Errors row', w.errors('Phase10-Checkpoint').length === 1 && /trigger trg-1 armed/.test(w.errors('Phase10-Checkpoint')[0][3]));
  assert('a trigger exists', w.triggers.length === 1 && w.triggers[0].fn === 'resumeWorldCycle');
  w.calls = []; w.clock += 61000;
  const rs = w.resume();
  assert('resume ran without throwing', !rs.err, rs);
  assert('executor, ledger reload, the four Phase-11 phases, in order', w.calls.join(',') === 'executor,ledger,intake,bizArchive,citizenArchive,trim', w.calls);
  assert('counter advanced by the resume flush', w.cycleCount() === 111);
  const m2 = w.manifest();
  assert('manifest committed with the result', m2.state === 'committed' && m2.result && m2.result.phaseCount === 8 && m2.result.problem === null && m2.stage === 'committed', m2);
  assert('chunks cleared, manifest kept', w.sheets._CycleCheckpoint.rows.length === 1);
  assert('record done', w.record().state === 'done' && w.record().cycle === 111);
  assert('trigger deleted', w.triggers.length === 0);
  assert('resumed row in Engine_Errors', w.errors('Phase11-CheckpointResumed').length === 1);
  assert('G-EC101: the resumed executor gets the name / hood map the checkpoint carried', !!(w.lhWhoAtExecutor && w.lhWhoAtExecutor['POP-1'] && w.lhWhoAtExecutor['POP-1'][0] === 'Ana Reyes' && w.lhWhoAtExecutor['POP-1'][1] === 'Fruitvale'), w.lhWhoAtExecutor);
  w.setCfg('checkpointForce', 0); w.calls = [];
  const r3 = w.get({ expect: '111' });
  assert('next fire: committed manifest archived, Cycle 112 runs normally', r3.ok === true && r3.state === 'done' && w.cycleCount() === 112 && w.manifest() === null, r3);
}

console.log('═══ 4 — a web fire while a checkpoint is held resumes inline');
{
  const w = world(); w.setCfg('checkpointForce', 1);
  w.get({ expect: '110' });
  const stale = w.get({ expect: '108' });
  assert('stale expect refused, checkpoint untouched', stale.ok === false && /stale or unrelated/.test(stale.error) && w.manifest().state === 'ready', stale);
  w.calls = [];
  const r = w.get({ expect: '110' });
  assert('inline resume: lifecycle resumed, state done', r.ok === true && r.lifecycle === 'resumed' && r.state === 'done' && w.cycleCount() === 111, r);
  assert('tail ran once', w.calls.filter(c => c === 'executor').length === 1 && w.calls.indexOf('body') < 0);
  assert('action=checkpoint returns the result without expect', w.get({ action: 'checkpoint' }).checkpoint.result.phaseCount === 8);
}

console.log('═══ 5 — no trigger (fault 5 / authorization) is an alarm, and the next fire resumes');
{
  const w = world(); w.setCfg('checkpointForce', 1); w.triggerMode = 'fail';
  const r = w.get({ expect: '110' });
  assert('ok false, error says fire again now', r.ok === false && /fire again now to resume/.test(r.error) && /Authorization/.test(r.error), r);
  assert('manifest ready, no trigger id, error kept', w.manifest().state === 'ready' && w.manifest().triggerId === null && /Authorization/.test(w.manifest().triggerError));
  assert('Engine_Errors row says NO RESUME TRIGGER', /NO RESUME TRIGGER/.test(w.errors('Phase10-Checkpoint')[0][3]));
  w.triggerMode = 'ok';
  const r2 = w.get({ expect: '110' });
  assert('the next fire resumes it', r2.ok === true && r2.lifecycle === 'resumed' && w.cycleCount() === 111, r2);
  const w2 = world(); w2.setCfg('checkpointForce', 1); w2.setCfg('checkpointFaultAt', 5);
  const r3 = w2.get({ expect: '110' });
  assert('fault 5 (creation skipped) reads the same', r3.ok === false && /creation skipped/.test(r3.error));
}

console.log('═══ 6 — save faults: the Cycle stops at the boundary, loudly, and the next fire proceeds after clearing');
for (const fault of [1, 2, 3, 4]) {
  const w = world(); w.setCfg('checkpointForce', 1); w.setCfg('checkpointFaultAt', fault);
  const r = w.get({ expect: '110' });
  assert('fault ' + fault + ': error, record failed, counter not advanced', r.ok === false && /stopped at the commit boundary/.test(r.error) && w.record().state === 'failed' && w.cycleCount() === 110, r);
  assert('fault ' + fault + ': manifest save-failed naming the fault', w.manifest().state === 'save-failed' && new RegExp('bench fault ' + fault).test(w.manifest().error), w.manifest());
  assert('fault ' + fault + ': FATAL-Checkpoint row', w.errors('FATAL-Checkpoint').length === 1);
  const again = w.get({ expect: '110' });
  assert('fault ' + fault + ': refire refused by the failed record (today\'s rule), not by the checkpoint', again.ok === false && /already admitted \(failed\)/.test(again.error), again);
  const cf = w.post({ action: 'clearfire', cycle: '111' });
  assert('fault ' + fault + ': clearfire clears the record', cf.ok === true);
  w.setCfg('checkpointForce', 0); w.setCfg('checkpointFaultAt', 0);
  const r2 = w.get({ expect: '110' });
  assert('fault ' + fault + ': the next fire clears the save-failed manifest and runs Cycle 111', r2.ok === true && r2.state === 'done' && w.cycleCount() === 111 && w.manifest() === null && w.errors('Phase1-FireGuard').some(e => /clearing a save-failed/.test(e[3])), r2);
}

console.log('═══ 7 — a resume that dies stops the world: no retry, refusal, the door');
{
  const w = world(); w.setCfg('checkpointForce', 1); w.setCfg('checkpointResumeFaultAt', 2);
  w.get({ expect: '110' });
  const rs = w.resume();
  assert('resume threw after the executor (the raw throw reaches the caller, as any crashed Cycle does)', rs.err && /bench resume fault 2/.test(rs.err), rs);
  assert('the close row names the resume and its stage', w.errors('Phase11-FireGuardClose').some(e => /resume died \(stage executor-done\)/.test(e[3])), w.errors('Phase11-FireGuardClose').map(e => e[3]));
  assert('manifest resuming at stage executor-done; record failed', w.manifest().state === 'resuming' && w.manifest().stage === 'executor-done' && w.record().state === 'failed');
  const again = w.resume();
  assert('a second trigger firing is refused — no automatic retry', again.err && /state resuming/.test(again.err) && w.calls.filter(c => c === 'executor').length === 1, again);
  const fire = w.get({ expect: '110' });
  assert('a hand fire is refused naming the state and the door', fire.ok === false && /state resuming/.test(fire.error) && /clearcheckpoint/.test(fire.error), fire);
  const gen = w.manifest().gen;
  const d1 = w.post({ action: 'clearcheckpoint', gen: 'wrong' });
  assert('door: wrong gen refused', d1.ok === false && /pass gen=/.test(d1.error));
  const d2 = w.post({ action: 'clearcheckpoint', gen });
  assert('door: resuming without force refused', d2.ok === false && /force=1/.test(d2.error));
  const d3 = w.post({ action: 'clearcheckpoint', gen, force: '1' });
  assert('door: force clears the tab and the trigger', d3.ok === true && d3.cleared === 'resuming' && d3.triggersDeleted === 1 && w.manifest() === null && w.triggers.length === 0, d3);
  const cf = w.post({ action: 'clearfire', cycle: '111' });
  assert('then clearfire clears the failed record', cf.ok === true);
  w.setCfg('checkpointForce', 0); w.setCfg('checkpointResumeFaultAt', 0);
  const r = w.get({ expect: '110' });
  assert('the world fires again from 110 — the revert path', r.ok === true && w.cycleCount() === 111);
  // the door is bench-only
  const w2 = world(); w2.setCfg('fireGuardMinutes', 60);
  assert('door refused where fireGuardMinutes is 60', /bench action/.test(w2.post({ action: 'clearcheckpoint', gen: 'x' }).error));
}

console.log('═══ 7b — the other resume faults, and a tolerated Phase-11 error inside a resume');
for (const fault of [1, 3, 4]) {
  const w = world(); w.setCfg('checkpointForce', 1); w.setCfg('checkpointResumeFaultAt', fault);
  w.get({ expect: '110' });
  const rs = w.resume();
  const stage = { 1: 'executor-started', 3: 'phase11-done', 4: 'phase11-done' }[fault];
  assert('resume fault ' + fault + ': throws, manifest resuming at stage ' + stage + ', record failed, counter not advanced', rs.err && w.manifest().state === 'resuming' && w.manifest().stage === stage && w.record().state === 'failed' && w.cycleCount() === 110, { err: rs.err, m: w.manifest() });
  assert('resume fault ' + fault + ': no second attempt', /state resuming/.test(w.resume().err));
}
{
  const w = world(); w.setCfg('checkpointForce', 1); w.phase11Mode = 'throwCitizen';
  w.get({ expect: '110' });
  const rs = w.resume();
  assert('a tolerated Phase-11 throw inside the resume still ends committed/done (as on a normal fire)', !rs.err && w.manifest().state === 'committed' && w.record().state === 'done' && w.cycleCount() === 111, { err: rs.err, m: w.manifest() });
  assert('the throw is an Engine_Errors row, the trim still ran', w.errors('Phase11-CitizenArchive').length === 1 && w.calls.indexOf('trim') > w.calls.indexOf('citizenArchive'));
}

console.log('═══ 8 — the executor fails inside the resume: commit-failed, Phase 11 not run, payload retained');
{
  const w = world(); w.setCfg('checkpointForce', 1);
  w.get({ expect: '110' });
  w.executorMode = 'errors'; w.calls = [];
  const rs = w.resume();
  assert('resume returns (no throw) but the fire reads failed', rs.err && /did not land/.test(rs.err), rs);
  assert('Phase 11 did not run', w.calls.join(',') === 'executor', w.calls);
  const m = w.manifest();
  assert('manifest commit-failed with the executor stats, chunks retained', m.state === 'commit-failed' && m.executorStats.errors.length === 1 && w.sheets._CycleCheckpoint.rows.length === 1 + m.n, m);
  assert('record failed', w.record().state === 'failed');
  assert('next fire refused naming commit-failed', /state commit-failed/.test(w.get({ expect: '110' }).error));
  const w2 = world(); w2.setCfg('checkpointForce', 1); w2.get({ expect: '110' }); w2.executorMode = 'throw'; w2.calls = [];
  const rs2 = w2.resume();
  assert('executor throw: no stats → commit-failed too', rs2.err && /no stats/.test(rs2.err) && w2.manifest().state === 'commit-failed', rs2);
}

console.log('═══ 9 — orphan triggers, corrupt cells, missing tab');
{
  const w = world();
  const rs = w.resume();
  assert('a trigger with nothing to resume is refused', rs.err && /nothing to resume/.test(rs.err), rs);
  w.sheets._CycleCheckpoint.getRange(1, 1).setValue('{not json');
  const r = w.get({ expect: '110' });
  assert('a corrupt manifest cell is cleared with a warning and the fire proceeds', r.ok === true && w.cycleCount() === 111 && w.errors('Phase1-FireGuard').some(e => /clearing a corrupt/.test(e[3])), r);
  const w2 = world({ noTab: true }); w2.setCfg('checkpointForce', 1);
  const r2 = w2.get({ expect: '110' });
  assert('no tab: the checkpoint branch is a loud save failure, never a runtime tab creation', r2.ok === false && /stopped at the commit boundary/.test(r2.error) && /is missing/.test(w2.errors('FATAL-Checkpoint')[0][3]), r2);
  const w3 = world({ noTab: true });
  const r3 = w3.get({ expect: '110' });
  assert('no tab and no checkpoint branch: a normal fire is untouched', r3.ok === true && w3.cycleCount() === 111);
}

console.log('═══ 10 — a committed resume whose record never closed is closed at the next admission, nothing replayed');
{
  const w = world(); w.setCfg('checkpointForce', 1);
  w.get({ expect: '110' }); w.resume();
  // simulate: the close never landed — put the record back to checkpointed
  w.props.FIRE_ADMISSION_JSON = JSON.stringify({ cycle: 111, startedMs: w.record().startedMs, state: 'checkpointed' });
  w.setCfg('checkpointForce', 0); w.calls = [];
  const r = w.get({ expect: '111' });
  assert('record reconciled to done from the result, tab cleared, Cycle 112 ran once', r.ok === true && w.cycleCount() === 112 && w.manifest() === null && w.calls.filter(c => c === 'executor').length === 1 && w.errors('Phase11-FireGuardClose').some(e => /closed now as done/.test(e[3])), r);
}

console.log('═══ 11 — a big payload chunks and round-trips through the fake tab');
{
  const w = world({ bigIntent: true }); w.setCfg('checkpointForce', 1);
  const r = w.get({ expect: '110' });
  assert('several chunks', r.ok === true && w.manifest().n >= 3, w.manifest());
  const rs = w.resume();
  assert('resumes from several chunks', !rs.err && w.cycleCount() === 111, rs);
}

console.log('═══ 12 — engine.285: the real executor under a lost acknowledgement and a half-made tab');
{
  // The real persistenceExecutor.js (+ validateIntent_), not the stub above. A sheet whose
  // first setValues LANDS and then throws a transient timeout — the lost-ack codex probed.
  const box = { Logger: { log() {} }, Utilities: { sleep() {} } };
  vm.createContext(box);
  for (const rel of ['utilities/writeIntents.js', 'phase10-persistence/persistenceExecutor.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), box, { filename: rel });
  }
  const lostAckSheet = (rows) => {
    let thrown = false;
    return {
      rows, getLastRow: () => rows.length,
      getRange: (r, c, nr, nc) => ({
        setValues: (vals) => {
          for (let i = 0; i < vals.length; i++) rows[r - 1 + i] = vals[i].slice();
          if (!thrown) { thrown = true; throw new Error('Service Spreadsheets timed out while accessing document'); }
        },
        setFontWeight() {}
      }),
      setFrozenRows() {}
    };
  };
  const intent = (vals) => ({ tab: 'Log', kind: 'append', values: vals, priority: 100 });
  const sh = lostAckSheet([['H1', 'H2']]);
  const res = box.executeSheetIntents_({ ss: { getSheetByName: () => sh } }, 'Log', [intent([['a', 1]]), intent([['b', 2]])]);
  assert('lost ack on a batch append: the retry rewrites the same rows — 2 appended once, no error', sh.rows.length === 3 && sh.rows[1][0] === 'a' && sh.rows[2][0] === 'b' && res.errors.length === 0 && res.appends === 2, JSON.stringify([sh.rows, res]));
  // the shape it replaces: tail re-read inside the retry → the landed block is written again below itself
  const old = lostAckSheet([['H1', 'H2']]);
  box.persistWithRetry_(() => { const start = old.getLastRow() + 1; old.getRange(start, 1, 2, 2).setValues([['a', 1], ['b', 2]]); }, 'old');
  assert('(control) the pre-fix shape doubles the same block under the same fault', old.rows.length === 5, JSON.stringify(old.rows));

  const tab = (rows) => ({ rows, getLastRow: () => rows.length, setFrozenRows() {},
    getRange: (r, c, nr, nc) => ({ setValues: (vals) => { for (let i = 0; i < vals.length; i++) rows[r - 1 + i] = vals[i].slice(); }, setFontWeight() {} }) });
  const ens = { tab: 'Business_Archive', kind: 'ensure', values: [['BIZ_ID', 'Name']], priority: 25 };
  const empty = tab([]);
  let er = box.executeEnsureIntent_({ ss: { getSheetByName: () => empty } }, ens);
  assert('ensure over a tab a kill left empty (inserted, header never written) writes the header', er.success && empty.rows.length === 1 && empty.rows[0].join() === 'BIZ_ID,Name', JSON.stringify(empty.rows));
  const full = tab([['Other', 'Header'], ['x', 'y']]);
  er = box.executeEnsureIntent_({ ss: { getSheetByName: () => full } }, ens);
  assert('ensure over a tab with content touches nothing', er.success && full.rows.length === 2 && full.rows[0][0] === 'Other');
  let made = null;
  er = box.executeEnsureIntent_({ ss: { getSheetByName: () => made, insertSheet: () => (made = tab([])) } }, ens);
  assert('ensure with no tab creates it with the header (unchanged path)', er.success && made && made.rows[0].join() === 'BIZ_ID,Name');
}

console.log('═══ engine.317 — the read-only door to the fire record');
{
  const w = world();
  w.get({ expect: '110' });
  const rec = w.props.FIRE_ADMISSION_JSON, calls = w.calls.length, count = w.cycleCount();
  const r = w.get({ action: 'admission' });
  assert('the fire key reads the raw record', r.ok === true && r.admission === rec, r);
  assert('the read runs nothing and moves nothing', w.calls.length === calls && w.cycleCount() === count && w.props.FIRE_ADMISSION_JSON === rec);
  const p = world();
  delete p.props.CYCLE_TRIGGER_TOKEN; p.props.ADMISSION_READ_TOKEN = 'readtok';
  const pr = p.box.doGet({ parameter: { token: 'readtok', action: 'admission' } });
  assert('PROD shape (no fire key): the read key reads; no record yet is null', pr.ok === true && pr.admission === null, pr);
  const pf = p.box.doGet({ parameter: { token: 'readtok', expect: '110' } });
  assert('the read key never fires', pf.ok === false && /CYCLE_TRIGGER_TOKEN/.test(pf.error) && !p.calls.includes('body'), pf);
  const pb = p.box.doGet({ parameter: { token: 'nope', action: 'admission' } });
  assert('a wrong key reads nothing', pb.ok === false && pb.error === 'bad token' && pb.admission === undefined, pb);
  const pe = p.box.doGet({ parameter: { token: '', action: 'admission' } });
  assert('an empty key reads nothing', pe.ok === false && pe.error === 'bad token', pe);
  const n = world();
  delete n.props.CYCLE_TRIGGER_TOKEN;
  const nr = n.box.doGet({ parameter: { token: 'x', action: 'admission' } });
  assert('no property set and a key that does not match the fingerprint: refused', nr.ok === false && nr.error === 'bad token', nr);
  // the fingerprint in code: a key whose SHA-256 matches reads with no property set (PROD shape)
  n.box.ADMISSION_READ_SHA256 = crypto.createHash('sha256').update('TEST-ONLY-read', 'utf8').digest('hex');
  const nf = n.box.doGet({ parameter: { token: 'TEST-ONLY-read', action: 'admission' } });
  assert('fingerprint: the matching key reads with no property set', nf.ok === true && nf.admission === null, nf);
  const nx = n.box.doGet({ parameter: { token: 'TEST-ONLY-read', expect: '110' } });
  assert('fingerprint: the read key never fires', nx.ok === false && !n.calls.includes('body'), nx);
  n.props.CYCLE_TRIGGER_TOKEN = 'TEST-ONLY-read';
  assert('fingerprint equal to the fire key: every door shut', /distinct/.test(n.box.doGet({ parameter: { token: 'TEST-ONLY-read', action: 'admission' } }).error) &&
    /distinct/.test(n.box.doGet({ parameter: { token: 'TEST-ONLY-read', expect: '110' } }).error));
  const real = crypto.createHash('sha256').update('x', 'utf8').digest('hex');
  assert('the shipped fingerprint is a 64-hex SHA-256', /^[0-9a-f]{64}$/.test(world().box.ADMISSION_READ_SHA256) && real.length === 64);
  // codex engine.317 review F2: a read key equal to the fire key would be a fire key
  const q = world(); q.props.ADMISSION_READ_TOKEN = 'tok';
  const qr = q.get({ action: 'admission' });
  assert('a read key equal to the fire key is refused', qr.ok === false && /distinct/.test(qr.error) && qr.admission === undefined, qr);
  // re-review F1: equal keys shut the fire GET and every POST too — the shared value fires nothing
  const qc = q.calls.length, qn = q.cycleCount();
  const qf = q.get({ expect: String(qn) });
  assert('equal keys: the fire GET is refused and runs nothing', qf.ok === false && /distinct/.test(qf.error) && q.calls.length === qc && q.cycleCount() === qn, qf);
  const qp = q.post({ action: 'getprop', key: 'PREV_EVENING_JSON' });
  assert('equal keys: POST is refused', qp.ok === false && /distinct/.test(qp.error), qp);
  delete q.props.ADMISSION_READ_TOKEN;
  assert('a distinct (here: no) read key restores the fire key', q.get({ action: 'checkpoint' }).ok === true);
  // F1: a failed read is ok:false and carries nothing but the error
  const t = world(); t.props.ADMISSION_READ_TOKEN = 'readtok';
  t.box.ENGINE95_PERSIST_DIAG = { executed: 3, errors: ['TEST-ONLY executor detail'] };
  const realProps = t.box.PropertiesService.getScriptProperties;
  t.box.PropertiesService.getScriptProperties = () => { const p = realProps(); return { getProperty: k => { if (k === 'FIRE_ADMISSION_JSON') throw new Error('TEST-ONLY quota'); return p.getProperty(k); } }; };
  const tr = t.box.doGet({ parameter: { token: 'readtok', action: 'admission' } });
  assert('a failed read is ok:false with no diagnostics', tr.ok === false && tr.error === 'fire record read failed' &&
    Object.keys(tr).sort().join() === 'error,ok', tr);
}

console.log('═══ 13 — engine.358: the run record, read back the way Step 3.5 reads it');
{
  const fx = require(path.join(ROOT, 'scripts', 'fetchExecutionLog.js'));
  const recs = w => fx.recordsFromRows(w.sheets.Engine_Run_Log.rows.slice(1));
  const w = world();
  w.log.push('checkForPromotions_ v2.3: 2 citizens promoted');
  const r = w.get({ expect: '110' });
  assert('a normal fire is done', r.ok === true && r.state === 'done', r);
  const rs1 = recs(w), pick = fx.pickRecord(rs1, 111);
  assert('one record, every cell ~-prefixed', rs1.length === 1 && w.sheets.Engine_Run_Log.rows.slice(1).every(row => row.every(c => String(c).charAt(0) === '~')), w.sheets.Engine_Run_Log.rows.slice(1));
  assert('Step 3.5 picks it: done, run, its timings, rng draws', pick && pick.state === 'done' && pick.lifecycle === 'run' && pick.timing && pick.timing.phaseCount >= 3 && pick.rngDraws === 7, pick);
  assert('its log keeps the phase lines, drops the timing and completed lines', pick.log.some(l => /checkForPromotions_/.test(l)) && !pick.log.some(l => /"totalMs"|PHASE_TIMING|Cycle completed\./.test(l)), pick.log);
  const sum = fx.summarize(fx.renderRecord(pick));
  assert('the rendered log passes the Step 3.5 gate shape', sum.phases >= 3 && sum.failedPhases.length === 0 && /Cycle completed\./.test(sum.completedLine), sum);
  const before = w.sheets.Engine_Run_Log.rows.length;
  let refused = null; try { refused = w.get({ expect: '110' }); } catch (e) { refused = { thrown: e.message }; }
  assert('a refused repeat fire writes no record', w.sheets.Engine_Run_Log.rows.length === before, refused);
  const w2 = world(); w2.setCfg('checkpointForce', 1);
  w2.get({ expect: '110' }); w2.clock += 61000; w2.resume();
  const rs2 = recs(w2), p2 = fx.pickRecord(rs2, 111);
  assert('checkpoint + resume: two records, the resume picked, its checkpointed part joined', rs2.length === 2 && p2 && p2.lifecycle === 'resumed' && p2.checkpointedPart === true, rs2.map(x => [x.state, x.lifecycle]));
  assert('the resume carries every phase once and the saved rng draws', p2.timing.phaseCount === 8 && p2.rngDraws === 7, p2.timing);
  const w3 = world({ noRunLog: true });
  const r3 = w3.get({ expect: '110' });
  assert('with the tab missing the fire is still done, one log line, no Engine_Errors row from it', r3.ok === true && r3.state === 'done' && w3.log.some(l => /Engine_Run_Log tab missing/.test(l)) && !w3.errors().some(e => /run record/.test(String(e[3]))), r3);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
