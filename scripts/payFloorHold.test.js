#!/usr/bin/env node
'use strict';

// engine.389 (builder 2026-12-09, "Hold until the title rulings"): World_Config payFloorHold keeps the named
// citizens out of the D3 / D4 raises; everyone else is floored as before. Synthetic rows only; no sheet, no network.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.resolve(__dirname, '..');
const ENGINE_ROOT = process.env.PAYHOLD_ENGINE_ROOT || ROOT;
const sb = { Logger: { log() {} }, console,
  ECONOMIC_PARAMETERS: JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'economic_parameters.json'), 'utf8')) };
vm.createContext(sb);
for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js'])
  vm.runInContext(fs.readFileSync(path.join(ENGINE_ROOT, f), 'utf8'), sb, { filename: f });

let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
const H = ['POPID', 'Tier', 'ClockMode', 'RoleType', 'Income', 'EconomicProfileKey', 'EmployerBizId', 'CareerStage', 'Status', 'SkillTags', 'YearsInCareer', 'EducationLevel', 'LifeHistory', 'StatusStartCycle'];
const BIZ = [['BIZ_ID', 'Name', 'Sector', 'Avg_Salary', 'Growth_Rate'], ['BIZ-99001', 'SYNTHETIC BUILDER', 'Construction', 100000, 4]];
const row = (pop, emp, income) => { const v = { POPID: pop, Tier: 4, ClockMode: 'ENGINE', RoleType: 'Plumber', Income: income, EconomicProfileKey: '', EmployerBizId: emp, CareerStage: 'senior', Status: 'Active', SkillTags: 'Trades', YearsInCareer: 20, EducationLevel: 'trade-cert', LifeHistory: '', StatusStartCycle: '' }; return H.map(h => v[h]); };
function ctxWith(config) {
  return { config, ledger: { headers: H.slice(), rows: [row('POP-90001', 'BIZ-99001', 1000), row('POP-90002', 'BIZ-99001', 1000), row('POP-90003', 'SELF_EMPLOYED', 1000), row('POP-90004', 'UNTRACKED', 1000)], dirty: false },
    ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => BIZ.map(r => r.slice()) }) } : null } };
}
const inc = (ctx, k) => ctx.ledger.rows[k][H.indexOf('Income')];

// The cell
assert.throws(() => sb.payFloorHold_({ config: {} }), /payFloorHold missing/); n++;
assert.throws(() => sb.payFloorHold_({ config: { payFloorHold: '  ' } }), /payFloorHold missing/); n++;
assert.throws(() => sb.payFloorHold_({ config: { payFloorHold: 'POP-90001,Xavier' } }), /not a POPID/); n++;
assert.throws(() => sb.payFloorHold_({ config: { payFloorHold: ' , ,' } }), /names no POPID/); n++;
ok(Object.keys(sb.payFloorHold_({ config: { payFloorHold: 'none' } })).length === 0, 'none holds nobody');
ok(Object.keys(sb.payFloorHold_({ config: { payFloorHold: 'NONE' } })).length === 0, 'NONE holds nobody');
const h = sb.payFloorHold_({ config: { payFloorHold: ' POP-90001 , POP-90003,' } });
ok(h['POP-90001'] && h['POP-90003'] && Object.keys(h).length === 2, 'list parsed, spaces and a trailing comma tolerated');

// No hold: all four raised (the control — the rows are below both floors)
let c = ctxWith({ payFloorHold: 'none' }), hold = sb.payFloorHold_(c);
let d3 = sb.applyTrackedEmployerFloor_(c, hold), d4 = sb.applyUntrackedJobReference_(c, hold);
ok(d3.raised === 2 && d4.raised === 2 && d3.held === 0 && d4.held === 0, 'control: D3 raises 2, D4 raises 2, nobody held');
ok([0, 1, 2, 3].every(k => inc(c, k) > 1000), 'control: every row raised');

// Hold one D3 row and one D4 row
c = ctxWith({ payFloorHold: 'POP-90001,POP-90003' }); hold = sb.payFloorHold_(c);
d3 = sb.applyTrackedEmployerFloor_(c, hold); d4 = sb.applyUntrackedJobReference_(c, hold);
ok(inc(c, 0) === 1000 && inc(c, 2) === 1000, 'held rows keep their pay');
ok(inc(c, 1) > 1000 && inc(c, 3) > 1000, 'the rest are floored as before');
ok(d3.held === 1 && d3.raised === 1 && d4.held === 1 && d4.raised === 1, 'held counted only where a raise was owed');

// A held row already above its floor: not counted, not touched
c = ctxWith({ payFloorHold: 'POP-90001' }); c.ledger.rows[0][H.indexOf('Income')] = 999999; hold = sb.payFloorHold_(c);
d3 = sb.applyTrackedEmployerFloor_(c, hold);
ok(inc(c, 0) === 999999 && d3.held === 0, 'a held row above its floor is not counted');

// Callers that pass no hold (other suites) behave exactly as before
c = ctxWith({}); d3 = sb.applyTrackedEmployerFloor_(c); d4 = sb.applyUntrackedJobReference_(c);
ok(d3.raised === 2 && d4.raised === 2, 'no hold argument = no hold');

// The live entry point hands the hold to both floors (agy 2026-12-09 Q4: the unit asserts pass even if the wiring drops it)
const gwe = fs.readFileSync(path.join(ENGINE_ROOT, 'phase05-citizens/generationalWealthEngine.js'), 'utf8');
const body = gwe.slice(gwe.indexOf('function processGenerationalWealth_('), gwe.indexOf('function processGenerationalWealth_(') + 4000);
ok(/var floorHold = payFloorHold_\(ctx\);/.test(body) && /applyTrackedEmployerFloor_\(ctx, floorHold\)/.test(body) && /applyUntrackedJobReference_\(ctx, floorHold\)/.test(body), 'processGenerationalWealth_ reads the cell and passes the hold to D3 and D4');

console.log('payFloorHold.test.js: ' + n + '/' + n + ' passed');
