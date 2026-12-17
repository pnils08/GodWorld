'use strict';
// civic.55 Task 3 — the Mayor's visits, run from the engine files themselves against a small fake city.
const assert = require('assert');
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
const c = { Logger: { log() {} }, console }; vm.createContext(c);
for (const f of ['phase01-config/engine94SheetContract.js', 'utilities/safeRand.js', 'utilities/neighborhoodPulseMap.js', 'utilities/compressLifeHistory.js',
  'phase02-world-state/applySportsSeason.js', 'phase04-events/chaosCarsEngine.js', 'phase05-citizens/runCivicRoleEngine.js',
  'phase05-citizens/applyGameNightMoments.js', 'phase05-citizens/bondPersistence.js', 'phase05-citizens/bondEngine.js', 'phase05-citizens/mayorVisitEngine.js'])
  vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), c, { filename: f });
let n = 0; const t = (name, fn) => { try { fn(); n++; } catch (e) { console.error('FAILED: ' + name + '\n' + (e.stack || e.message)); process.exit(1); } };

const seeds = vm.runInContext('CIVIC55_VISIT_CONFIG_SEEDS', c);
const baseCfg = {}; seeds.forEach(s => { baseCfg[s[0]] = s[1]; });
const H = ['POPID', 'First', 'Last', 'Neighborhood', 'Status', 'LifeHistory', 'LastUpdated', 'BirthYear', 'EmployerBizId', 'DialState', 'ClockMode', 'RoleType'];
const P = (id, first, hood, o) => { const r = { POPID: id, First: first, Last: 'X', Neighborhood: hood, Status: 'active', LifeHistory: '', LastUpdated: '', BirthYear: 2000, EmployerBizId: '', DialState: '', ClockMode: 'ENGINE', RoleType: '' }; Object.assign(r, o || {}); return H.map(h => r[h]); };
const fan = (team) => JSON.stringify({ base: { fandom: 80 }, fan: team });
const BIZ = [['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count', 'Avg_Salary', 'Annual_Revenue'],
  ['BIZ-00017', 'City of Oakland', 'Government', 'Downtown', 5000, 1, 9e9],
  ['BIZ-00015', 'Oakland Hospital', 'Healthcare', 'City-wide', 4000, 1, 8e9],
  ['BIZ-00016', 'Oakland City Schools', 'Education', 'City-wide', 5201, 1, ''],
  ['BIZ-00226', 'Hillside Preparatory', 'Private School', 'Rockridge', 15, 1, 1e6],
  ['BIZ-00161', 'Schoolgate Cafe', 'Cafe / dining', 'Laurel', 8, 1, 1e5]];
const OFF = [['OfficeId', 'PopId'], ['MAYOR-01', 'POP-00034']];
const pools = kinds => { const lines = {}; kinds.forEach(k => { lines['mayorVisit.' + k + '.mayor'] = [{ text: 'She went to the ' + k + '.' }]; lines['mayorVisit.' + k + '.met'] = [{ text: 'Met the Mayor at the ' + k + '.' }]; }); return { lines }; };

function city(o) {
  o = o || {};
  const rows = (o.rows || [
    P('POP-00034', 'Avery', 'Rockridge', { EmployerBizId: 'BIZ-00017' }),
    P('POP-00100', 'Fan', 'Fruitvale', { DialState: fan('oaks') }),
    P('POP-00101', 'Resident', 'Laurel'),
    P('POP-00102', 'Kid', 'Laurel', { BirthYear: 2035 }),
    P('POP-00103', 'Sick', 'Laurel', { Status: 'hospitalized' }),
    P('POP-00104', 'Teacher', 'Dimond', { EmployerBizId: 'BIZ-00016' }),
    P('POP-00105', 'Nurse', 'Temescal', { EmployerBizId: 'BIZ-00015' }),
    P('POP-00106', 'Clerk', 'Downtown', { EmployerBizId: 'BIZ-00017' }),
  ]).map(r => r.slice());
  const intents = [];
  const S = Object.assign({ cycleId: 121, absoluteCycle: 121, sportsWeek: {}, cityEventDetails: [], faithEvents: { events: [] },
    contentLedger: pools(o.pools || ['game', 'community', 'school', 'business']), relationshipBonds: o.bonds || [], relationshipBondsLoaded: true }, o.S || {});
  const ctx = { summary: S, config: Object.assign({}, baseCfg, { mayorVisitsOn: 1 }, o.cfg || {}),
    ledger: { headers: H, rows, dirty: false },
    cache: { getData: tab => ({ values: tab === 'Business_Ledger' ? BIZ : tab === 'Civic_Office_Ledger' ? OFF : [] }) },
    rngFor: salt => { let x = 0; for (const ch of salt + (o.seed || '')) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return () => { x = (x * 1103515245 + 12345) >>> 0; return (x >>> 8) / 16777216; }; } };
  c.queueAppendIntent_ = (cx, tab, row, reason) => intents.push({ tab, row, reason });
  c.inWorldStamp_ = () => 'Y3C121';
  c.simYearOf_ = () => 2043;
  return { ctx, S, rows, intents, life: id => rows.find(r => r[0] === id)[5] };
}
const run = k => vm.runInContext('runMayorVisits_', c)(k.ctx);

t('off: no draw, no write', () => {
  const k = city({ cfg: { mayorVisitsOn: 0 }, S: { sportsWeek: { Oaks: { h: 1 } } } });
  k.ctx.rngFor = () => { throw new Error('drew'); };
  assert.strictEqual(run(k).status, 'off'); assert.strictEqual(k.intents.length, 0); assert.strictEqual(k.ctx.ledger.dirty, false);
});
t('a missing dial throws by name', () => {
  const k = city(); delete k.ctx.config.mayorVisitBizPp;
  assert.throws(() => run(k), /mayorVisitBizPp/);
});
t('a home game: she goes, meets the team\'s fan, both pages + logs, a bond made, the venue hood pulses', () => {
  const k = city({ pools: ['game'], cfg: { mayorVisitsPerCycle: 1 }, S: { sportsWeek: { Oaks: { h: 1 }, "A's": { h: 0 } } } });
  const r = run(k);
  assert.strictEqual(r.visits, 1);
  assert.ok(/\[Mayor-Visit\] She went to the game\./.test(k.life('POP-00034')));
  assert.ok(/\[Mayor-Visit\] Met the Mayor at the game\./.test(k.life('POP-00100')));
  assert.strictEqual(k.intents.length, 2);
  assert.deepStrictEqual(k.intents.map(i => [i.row[1], i.row[7], i.row[8]]), [['POP-00034', 'Jack London', 'POP-00100'], ['POP-00100', 'Jack London', 'POP-00034']]);
  assert.strictEqual(k.S.relationshipBonds.length, 1);
  assert.strictEqual(k.S.relationshipBonds[0].origin, 'mayor-visit'); assert.strictEqual(k.S.relationshipBonds[0].intensity, 3);
  assert.ok(k.ctx._generatedIds_bond[k.S.relationshipBonds[0].bondId], 'the id is in the engine\'s one used-id set');
  assert.ok(!Object.prototype.hasOwnProperty.call(k.ctx, 'rng'), 'the main stream was never touched');
  assert.ok(k.S.neighborhoodPulse['Jack London'].sentiment === 2 && k.S.neighborhoodPulse['Jack London'].attractiveness === 1);
});
t('no home game, no pool for a kind: that kind never drawn; nothing happened = no visit', () => {
  const k = city({ pools: ['game', 'community'], S: { sportsWeek: { Oaks: { h: 0 } } } });
  assert.strictEqual(run(k).visits, 0); assert.strictEqual(k.intents.length, 0);
  const k2 = city({ pools: ['game'], S: { cityEventDetails: [{ name: 'Fair', neighborhood: 'Laurel' }] } });
  assert.strictEqual(run(k2).visits, 0);
});
t('a community event: she meets a resident of its hood — never the child, never the one in hospital', () => {
  for (let s = 0; s < 12; s++) {
    const k = city({ seed: 's' + s, pools: ['community'], cfg: { mayorVisitsPerCycle: 1 }, S: { cityEventDetails: [{ name: 'Laurel Street Fair', neighborhood: 'Laurel' }] } });
    run(k);
    const met = k.intents.filter(i => i.row[1] !== 'POP-00034').map(i => i.row[1]);
    assert.deepStrictEqual(met, ['POP-00101']);
  }
});
t('a business: one of the top earners, never her own employer; its lift rides to the next fire', () => {
  for (let s = 0; s < 12; s++) {
    const k = city({ seed: 'b' + s, pools: ['business'], cfg: { mayorVisitsPerCycle: 3 } });
    run(k);
    assert.ok(!k.intents.some(i => i.row[7] === 'BIZ-00017' || i.row[1] === 'POP-00106'), JSON.stringify(k.intents.map(i => i.row)));
    assert.ok(k.S.mayorVisitCarryOut.biz['BIZ-00015'] === 0.5 || k.S.mayorVisitCarryOut.biz['BIZ-00226'] === 0.5);
  }
});
t('a school: the city schools\' teacher is met and the lift goes to the teacher\'s hood; a school with nobody on the books names no one', () => {
  const seen = {};
  for (let s = 0; s < 20; s++) {
    const k = city({ seed: 'c' + s, pools: ['school'], cfg: { mayorVisitsPerCycle: 1 } });
    const r = run(k);
    if (!r.visits) continue;
    const v = k.S.mayorVisits[0]; seen[v.placeId] = v;
    if (v.placeId === 'BIZ-00016') { assert.strictEqual(v.met, 'POP-00104'); assert.strictEqual(v.hood, 'Dimond'); assert.strictEqual(k.S.mayorVisitCarryOut.school.Dimond, 0.05); }
    if (v.placeId === 'BIZ-00226') { assert.strictEqual(v.met, ''); assert.strictEqual(k.intents.length, 1); assert.strictEqual(k.S.mayorVisitCarryOut.school.Rockridge, 0.05); }
    assert.notStrictEqual(v.placeId, 'BIZ-00161');
  }
  assert.ok(seen['BIZ-00016'] && seen['BIZ-00226'], Object.keys(seen).join(','));
});
t('she is in hospital: no visits', () => {
  const k = city({ pools: ['community'], S: { cityEventDetails: [{ name: 'Fair', neighborhood: 'Laurel' }] } });
  k.rows[0][4] = 'hospitalized';
  assert.strictEqual(run(k).status, 'mayor-unavailable'); assert.strictEqual(k.intents.length, 0);
});
t('an existing bond is stepped, capped at 10', () => {
  const k = city({ pools: ['game'], cfg: { mayorVisitsPerCycle: 1 }, S: { sportsWeek: { Oaks: { h: 2 } } },
    bonds: [{ bondId: 'b1', citizenA: 'POP-00100', citizenB: 'POP-00034', bondType: 'friendship', intensity: 9.5, status: 'active' }] });
  run(k);
  assert.strictEqual(k.S.relationshipBonds.length, 1); assert.strictEqual(k.S.relationshipBonds[0].intensity, 10); assert.strictEqual(k.S.relationshipBonds[0].lastUpdate, 121);
});
t('the carry: a school visit lifts its hood the next fire at full and the one after at half; a stale carry is not read', () => {
  const lift0 = vm.runInContext('mayorVisitLift_', c), out0 = vm.runInContext('mayorVisitCarryOut_', c);
  const ON = { mayorVisitsOn: 1 };
  const lift = x => lift0(Object.assign({ config: ON }, x)), out = x => out0(Object.assign({ config: ON }, x));
  const S1 = { cycleId: 122, previousCycleState: { cycle: 121, mayorVisitCarry: { school: { Dimond: 0.05 }, biz: { 'BIZ-00015': 0.5 }, tail: {} } } };
  const l1 = lift({ summary: S1 });
  assert.deepStrictEqual([l1.school.Dimond, l1.biz['BIZ-00015']], [0.05, 0.5]);
  const c1 = out({ summary: S1 });
  assert.strictEqual(JSON.stringify(c1), JSON.stringify({ school: {}, biz: {}, tail: { Dimond: 0.025 } }));
  const S2 = { cycleId: 123, previousCycleState: { cycle: 122, mayorVisitCarry: c1 } };
  const l2 = lift({ summary: S2 });
  assert.deepStrictEqual([l2.school.Dimond, Object.keys(l2.biz).length], [0.025, 0]);
  assert.strictEqual(out({ summary: S2 }), null);
  const stale = lift({ summary: { cycleId: 124, previousCycleState: { cycle: 121, mayorVisitCarry: { school: { Dimond: 0.05 } } } } });
  assert.strictEqual(Object.keys(stale.school).length, 0);
  const off = lift0({ config: { mayorVisitsOn: 0 }, summary: { cycleId: 122, previousCycleState: { cycle: 121, mayorVisitCarry: { school: { Dimond: 0.05 }, biz: { 'BIZ-00015': 0.5 } } } } });
  assert.strictEqual(Object.keys(off.school).length + Object.keys(off.biz).length, 0, 'switched off, nothing carried lands');
});
const canon = { list: ['Laurel', 'Dimond', 'Rockridge', 'Fruitvale', 'Temescal', 'Downtown', 'Jack London'], children: { 'maxwell park': 'Dimond' } };
canon.set = {}; canon.list.forEach(h => { canon.set[h.toLowerCase()] = true; });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'phase01-config/canonNeighborhoodLoader.js'), 'utf8'), c);
t('agy F3: a child area folds to its parent for the lift; a City-wide event is no venue', () => {
  const rows = [P('POP-00034', 'Avery', 'Rockridge', { EmployerBizId: 'BIZ-00017' }), P('POP-00104', 'Teacher', 'Maxwell Park', { EmployerBizId: 'BIZ-00016' })];
  let hit = false;
  for (let s = 0; s < 20 && !hit; s++) {
    const k = city({ seed: 'f' + s, rows, pools: ['school'], cfg: { mayorVisitsPerCycle: 1 }, S: { canonHoods: canon } });
    run(k);
    if (k.S.mayorVisits[0] && k.S.mayorVisits[0].placeId === 'BIZ-00016') { hit = true; assert.strictEqual(k.S.mayorVisitCarryOut.school.Dimond, 0.05); assert.ok(!k.S.mayorVisitCarryOut.school['Maxwell Park']); }
  }
  assert.ok(hit);
  const k2 = city({ pools: ['community'], S: { canonHoods: canon, cityEventDetails: [{ name: 'Citywide parade', neighborhood: 'City-wide' }] } });
  assert.strictEqual(run(k2).visits, 0);
});
t('agy F2: a closed business is never visited; a school is visited only as a school; a "$1,000" revenue cell is read', () => {
  for (let s = 0; s < 12; s++) {
    const k = city({ seed: 'g' + s, pools: ['business', 'school'], cfg: { mayorVisitsPerCycle: 4 }, S: { canonHoods: canon, bizOpenIds: { 'BIZ-00016': true, 'BIZ-00226': true, 'BIZ-00161': true } } });
    run(k);
    assert.ok(!k.S.mayorVisits.some(v => v.placeId === 'BIZ-00015'), 'the closed hospital');
    assert.ok(!k.S.mayorVisits.some(v => v.kind === 'business' && /^BIZ-00(016|226)$/.test(v.placeId)), 'a school as a business');
  }
  const venues = vm.runInContext('mayorVisitVenues_', c);
  const k3 = city({ S: { canonHoods: canon } });
  const save = BIZ[5][6]; BIZ[5][6] = '$1,000';
  const v = venues(k3.ctx, Object.assign({}, k3.ctx.config, { mayorVisitTopBiz: 10 }));
  BIZ[5][6] = save;
  assert.ok(v.business.some(b => b.bizId === 'BIZ-00161'));
});
t('agy F5: the same person is never met twice in a week; custody is never named; a faith service is a community venue', () => {
  const rows = [P('POP-00034', 'Avery', 'Rockridge'), P('POP-00101', 'Resident', 'Laurel'), P('POP-00107', 'Held', 'Laurel', { Status: 'detained' })];
  const k = city({ rows, pools: ['community'], cfg: { mayorVisitsPerCycle: 2 }, S: { canonHoods: canon, cityEventDetails: [{ name: 'Fair', neighborhood: 'Laurel' }], faithEvents: { events: [{ organization: 'Laurel Chapel', neighborhood: 'Laurel' }] } } });
  run(k);
  assert.strictEqual(k.S.mayorVisits.length, 2);
  assert.strictEqual(JSON.stringify(k.S.mayorVisits.map(v => v.met).sort()), JSON.stringify(['', 'POP-00101']), 'one resident met once; the second visit names no one');
  assert.ok(!k.intents.some(i => i.row[1] === 'POP-00107'));
});
t('agy F5: with the bond set already primed by Phase 5, the new id joins it and is not one already used', () => {
  const k = city({ pools: ['game'], cfg: { mayorVisitsPerCycle: 1 }, S: { canonHoods: canon, sportsWeek: { Oaks: { h: 1 } } } });
  k.ctx._bondIdSetPrimed = true; k.ctx._generatedIds_bond = { aaaaaaaa: true };
  run(k);
  const id = k.S.relationshipBonds[0].bondId;
  assert.ok(id !== 'aaaaaaaa' && k.ctx._generatedIds_bond[id] && k.ctx._generatedIds_bond.aaaaaaaa);
});
t('the business term: a visited business gets the lift inside the event cap', () => {
  const src = fs.readFileSync(path.join(ROOT, 'phase05-citizens/applyBusinessDynamics.js'), 'utf8');
  assert.ok(/var evMayor = Number\(inputs\.mayorVisit\) \|\| 0;\n  ev \+= evMayor;\n  \/\/ engine\.356[^\n]*\n  ev = bizClamp_\(ev, -cfg\.bizEventCap, cfg\.bizEventCap\);/.test(src));
  assert.ok(/mayorVisit: mayorBiz\[id\] \|\| 0/.test(src));
});
t('wired at both entry points, after the city events', () => {
  const src = fs.readFileSync(path.join(ROOT, 'phase01-config/godWorldEngine2.js'), 'utf8');
  assert.strictEqual((src.match(/Phase7-CityEvents'[^\n]*\n[^\n]*\n  safePhaseCall_\(ctx, 'Phase7-MayorVisits'/g) || []).length, 2);
  assert.ok(/ensureCivic55VisitConfig_\(ss\)/.test(src));
});
t('the line library takes the pools and keeps them from everyone else', () => {
  const l = fs.readFileSync(path.join(ROOT, 'phase02-world-state/loadEventContentLedger.js'), 'utf8');
  assert.ok(/'source:mayorVisit': 1/.test(l) && /'crime\.victim\.', 'mayorVisit\.'\]/.test(l));
  assert.ok(/if \(clk\.indexOf\('mayorVisit\.'\) === 0\) continue;/.test(fs.readFileSync(path.join(ROOT, 'phase05-citizens/generateCitizensEvents.js'), 'utf8')));
});
console.log('mayorVisit: ' + n + ' passed, 0 failed');
