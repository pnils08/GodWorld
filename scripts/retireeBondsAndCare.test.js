#!/usr/bin/env node
'use strict';
// engine.369 Cut 3 — a Retired citizen bonds like any adult and is admitted to hospital like anyone:
// the bond index, the ambulance write, the heat wave. Synthetic rows; no sheet, no external call.
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const check = (n, ok, d) => { if (ok) { pass++; console.log('ok ' + n); } else { fail++; console.log('FAIL ' + n + ': ' + JSON.stringify(d)); } };

// ── the bond index ──
{
  const sb = { Logger: { log() {} } }; vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'phase05-citizens/bondEngine.js'), 'utf8'), sb);
  const H = ['POPID', 'First', 'Last', 'Status', 'MaritalStatus', 'Gender', 'BirthYear', 'HouseholdId', 'Income', 'Neighborhood', 'Tier'];
  const rows = [['P-A', 'Ada', 'A', 'Active'], ['P-R', 'Rae', 'R', 'Retired'], ['P-W', 'Wyn', 'W', ' retired '], ['P-H', 'Hal', 'H', 'hospitalized'],
    ['P-D', 'Dee', 'D', 'deceased'], ['P-B', 'Bo', 'B', ''], ['P-T', 'Tad', 'T', 'traded']].map(r => r.concat(['single', 'female', 1972, '', 20000, 'Temescal', 4]));
  const idx = sb.buildBondLedgerIndex_({ ledger: { headers: H, rows } });
  check('the bond index holds Active, blank-Status and Retired citizens (trimmed)', ['P-A', 'P-R', 'P-W', 'P-B'].every(k => idx[k]) , Object.keys(idx));
  check('and still leaves out the hospitalized, the deceased and the traded', !idx['P-H'] && !idx['P-D'] && !idx['P-T'], Object.keys(idx));
  check('the wedding window tops out at 68', (() => { const s2 = { Logger: { log() {} } }; vm.createContext(s2);
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'phase04-events/generationalEventsEngine.js'), 'utf8') + '\nthis.__W = AGE_RANGES.WEDDING;', s2); return s2.__W.max === 68 && s2.__W.min === 24; })());
}

// ── the ambulance ──
{
  const cm = require('../utilities/citizenMemory.js'), comp = require('../utilities/compressLifeHistory.js'), dialMap = require('../utilities/citizenDialMap.js');
  const { makeDemandFixture_ } = require('./careJusticeService.test.js');
  global.careJusticeResidentIndex_ = require('../phase04-events/careJusticeService.js').careJusticeResidentIndex_;
  global.Logger = { log() {} }; global.inWorldStamp_ = () => 'C100';
  ['deserialize_', 'serialize_', 'accrueChaos_', 'applyChaosReaction_', 'newCitizen_'].forEach(k => { global[k] = cm[k]; });
  global.parseDialState_ = comp.parseDialState_; global.serializeDialState_ = comp.serializeDialState_; global.nudgesForEvent_ = dialMap.nudgesForEvent_;
  global.queueAppendIntent_ = () => {};
  global.transitDials_ = () => ({ transitChaosWeight: 0.5, transitStaffingGovernor: 0 });
  global.OAKLAND_BART_STATIONS = new Function(fs.readFileSync(path.join(ROOT, 'utilities', 'ensureTransitMetrics.js'), 'utf8') + '\nreturn OAKLAND_BART_STATIONS;')();
  const eng = require('../phase04-events/chaosCarsEngine.js');
  const run = status => {
    const ledger = { headers: ['POPID', 'First', 'Last', 'Neighborhood', 'LifeHistory', 'DialState', 'LastUpdated', 'Status', 'StatusStartCycle', 'HealthCause'],
      rows: [['POP-09001', 'Test', 'Citizen', 'Fruitvale', '', '', '', status, '', '']], dirty: false };
    const ctx = { summary: { cycleRef: 'C100', careJusticeDemand: makeDemandFixture_('Fruitvale', ledger) }, ledger };
    const ev = eng.writeCitizenEvent_(ctx, { rowIndex: 0, popId: 'POP-09001', neighborhood: 'Fruitvale', tier: 4 }, { name: 'ambulance' },
      { outcome: 'medical_emergency', severity: 'high', lifeHistoryTag: 'Health-Crisis' }, 100, 'was rushed to hospital');
    return { status: ledger.rows[0][7], start: ledger.rows[0][8], ev: ev };
  };
  const r = run('Retired'), a = run('Active'), d = run('detained');
  check('an ambulance admits a Retired citizen', r.status === 'critical' && r.start === 100, r);
  check('the receipt carries Retired as where they came from (PriorStatus at persistence)', r.ev && r.ev.from === 'Retired' && r.ev.kind === 'intake', r.ev);
  check('an Active citizen is admitted as before', a.status === 'critical' && a.ev && a.ev.from === 'Active', a);
  check('a detained citizen is still not admitted', d.status === 'detained' && !d.ev, d);
}
// ── the life state of a retiree in care (agy F2) ──
{
  const sb = {}; vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'phase05-citizens/citizenContextBuilder.js'), 'utf8'), sb);
  const ls = (status, role, stage) => sb.deriveLifeState_({ birthYear: 1970, simYear: 2042, status, occupation: role, roleType: role, careerStage: stage }).working;
  check('a recovering retiree titled "Former …" reads retired by the stage', ls('recovering', 'Former Port Supervisor', 'retired') === 'retired', ls('recovering', 'Former Port Supervisor', 'retired'));
  check('a recovering worker still reads working', ls('recovering', 'Port Supervisor', 'senior') === 'working', ls('recovering', 'Port Supervisor', 'senior'));
  check('an Active row with a stale retired stage still reads working', ls('Active', 'Port Supervisor', 'retired') === 'working', ls('Active', 'Port Supervisor', 'retired'));
  const src = fs.readFileSync(path.join(ROOT, 'phase05-citizens/bondEngine.js'), 'utf8');
  check('no wedding-window fallback still says 65', !/WEDDING\.max : 65/.test(src) && (src.match(/WEDDING\.max : 68/g) || []).length === 2);
}
console.log('\n' + pass + '/' + (pass + fail) + ' passed'); process.exit(fail ? 1 : 0);
