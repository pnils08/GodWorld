/**
 * engine.406 — married citizens both on the ledger share one household (2026-12-13).
 *   S1  reconcile pairs reciprocal SpouseId before the name pass: the four C120 Ramones (two couples, one surname,
 *       one hood, four one-member rows) become two rows; the emptied rows dissolve with no hook; income has no
 *       generic spouse; savings = NetWorth sum
 *   S2  a one-way SpouseId (not reciprocal) pairs nothing
 *   S3  formation: a reciprocal unhoused pair forms ONE couple row (both incomes, no generic, savings seeded),
 *       and the registry row names both
 *   S4  formation: an off-camera spouse still earns the generic figure; the new row carries its savings
 *   S5–S10 agy e406 fold: name pass leaves spouse-linked rows; traded / pending spouses unpaired; a spouse housed this
 *       pass as a child — the other joins that row on the sheet; the second spouse's child comes too; both sides full →
 *       no move; solo savings
 * Harness copied from householdReconcile.test.js (SL header + SpouseId, Gender, Tier).
 * Run: node scripts/engine406SpouseHousehold.test.js
 */
const fs = require('fs');
const path = require('path');

// --- Apps Script global surface ---
global.Logger = { log() {} };
// engine.349 Task 14: the bond engine reads a dial by dialPos_ (citizenMemory.js, a global on Apps Script)
{ const CM = require('../utilities/citizenMemory.js'); ['dialLadder_', 'dialPos_', 'dialHigh_', 'dialLow_'].forEach(k => { global[k] = CM[k]; }); }
global.parseJSON = (v, fallback) => { try { const p = JSON.parse(v); return p === null ? fallback : p; } catch (e) { return fallback; } };
global.inWorldStamp_ = (ctx) => 'Y3C' + ((ctx && ctx.config && ctx.config.cycleCount) || 0);
global.safeRand_ = (ctx) => ctx.rng;
global.queueAppendIntent_ = () => {};
global.recordHookRipple_ = () => {};
global.requireTab_ = (ss, name) => ss.getSheetByName(name); // engine.119 (utilities/utilityFunctions.js)

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// engine.148: the calendar file carries simYearOf_ — prepended so the year resolves as it does in the flat Apps Script namespace
const CAL_SRC = fs.readFileSync(path.resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8');
const loadEngine = (rel, fnName) => {
  const src = fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
  return new Function(CAL_SRC + '\n' + src + '\nreturn ' + fnName + ';')();
};
const processHouseholdFormation_ = loadEngine('../phase05-citizens/householdFormationEngine.js', 'processHouseholdFormation_');
const processInheritance_ = loadEngine('../phase05-citizens/generationalWealthEngine.js', 'processInheritance_');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

// --- mock sheet infrastructure ---
function mockSheet(values) {
  const pad = (rowArr, len) => { while (rowArr.length < len) rowArr.push(''); return rowArr; };
  return {
    _values: values,
    getDataRange() { return { getValues: () => values.map(r => r.slice()) }; },
    getLastColumn() { return values[0].length; },
    getLastRow() { return values.length; },
    appendRow(row) { values.push(pad(row.slice(), values[0].length)); },
    getRange(row, col, numRows, numCols) {
      numRows = numRows || 1; numCols = numCols || 1;
      return {
        getValues: () => Array.from({ length: numRows }, (_, i) =>
          Array.from({ length: numCols }, (_, j) =>
            (values[row - 1 + i] && values[row - 1 + i][col - 1 + j] !== undefined) ? values[row - 1 + i][col - 1 + j] : '')),
        setValue(v) { pad(values[row - 1], col); values[row - 1][col - 1] = v; },
        setValues(vals) {
          for (let i = 0; i < vals.length; i++) {
            if (!values[row - 1 + i]) values[row - 1 + i] = []; // a write past the last row grows the sheet (Apps Script does)
            pad(values[row - 1 + i], col - 1 + vals[i].length);
            for (let j = 0; j < vals[i].length; j++) values[row - 1 + i][col - 1 + j] = vals[i][j];
          }
        }
      };
    }
  };
}

const SL_HEADER = ['POPID', 'First', 'Last', 'Status', 'BirthYear', 'Neighborhood',
  'EducationLevel', 'HouseholdId', 'Income', 'NetWorth', 'MaritalStatus', 'NumChildren',
  'ParentIds', 'ChildrenIds', 'InheritanceReceived', 'LastUpdated', 'SpouseId', 'Gender', 'Tier'];
const sli = (n) => SL_HEADER.indexOf(n);

function cit(popid, first, last, hood, income, opts) {
  opts = opts || {};
  return [popid, first, last, opts.status || 'active', opts.birthYear || 1985, hood,
    opts.edu || 'bachelors', opts.hh || '', income, opts.netWorth || 0,
    opts.marital || 'single', 0, JSON.stringify(opts.parents || []), '[]', 0, '', opts.spouse || '', opts.gender || '', 4];
}

const HH_HEADER = ['HouseholdId', 'HeadOfHousehold', 'HouseholdType', 'Members',
  'Neighborhood', 'HousingType', 'MonthlyRent', 'HousingCost', 'HouseholdIncome',
  'FormedCycle', 'DissolvedCycle', 'Status', 'CreatedAt', 'LastUpdated', 'HouseholdSavings']; // live carries HouseholdSavings
const hhi = (n) => HH_HEADER.indexOf(n);

function hhRow(id, head, type, members, hood, rent, income, status, dissolvedCycle) {
  return [id, head, type, JSON.stringify(members), hood, 'rented', rent, 0, income,
    84, dissolvedCycle || '', status, 'Y2C84', '', ''];
}

function buildCtx(slRows, hhRows, rngFn) {
  const sheets = {
    Household_Ledger: mockSheet([HH_HEADER.slice()].concat(hhRows)),
    Family_Relationships: mockSheet([['RelationshipId', 'Citizen1', 'Citizen2', 'RelationshipType', 'SinceCycle', 'Status']])
  };
  return {
    ss: { getSheetByName: (n) => sheets[n] || null },
    ledger: { headers: SL_HEADER.slice(), rows: slRows, dirty: false },
    // engine.160: Phase 2 prices every hood from the one rent rule (0.30 × MedianIncome / 12);
    // formation reads that, never a table. Fixture hoods priced at the live C105 incomes.
    summary: { cycleId: 200, storyHooks: [], neighborhoodState: {
      'Rockridge': { medianRent: 4008 }, 'Lake Merritt': { medianRent: 4634 },
      'Fruitvale': { medianRent: 2450 }, 'Temescal': { medianRent: 1703 }, 'Downtown': { medianRent: 3006 }
    } },
    config: { cycleCount: 200 },
    rng: rngFn,
    now: 'Y3C200',
    _sheets: sheets
  };
}

const hhFind = (ctx, id) => ctx._sheets.Household_Ledger._values.find(r => r[hhi('HouseholdId')] === id);


const hhRows = ctx => ctx._sheets.Household_Ledger._values;
const col = (ctx, n) => hhRows(ctx)[0].indexOf(n);

console.log('S1 the Ramones');
{
  const sl = [
    cit('POP-01261', 'Brazen', 'Ramone', 'Lake Merritt', 82300, { hh: 'HH-0120-F008', marital: 'married', netWorth: 7000353, spouse: 'POP-01264', gender: 'male' }),
    cit('POP-01262', 'Terrance', 'Ramone', 'Lake Merritt', 84500, { hh: 'HH-0120-F009', marital: 'married', netWorth: 34000000503, spouse: 'POP-01263', gender: 'male', birthYear: 1964 }),
    cit('POP-01263', 'Bethany', 'Ramone', 'Lake Merritt', '', { hh: 'HH-0120-F010', marital: 'married', netWorth: 12000000, spouse: 'POP-01262', gender: 'female', status: 'Retired', birthYear: 1973 }),
    cit('POP-01264', 'Amber', 'Ramone', 'Lake Merritt', 29727, { hh: 'HH-0120-F011', marital: 'married', netWorth: 3200097, spouse: 'POP-01261 Brazen Ramone', gender: 'female' })
  ];
  const hh = ['F008', 'F009', 'F010', 'F011'].map((f, k) => hhRow('HH-0120-' + f, sl[k][0], 'couple', [sl[k][0]], 'Lake Merritt', 4644, 48000, 'active'));
  const ctx = buildCtx(sl, hh, () => 0.99);
  processHouseholdFormation_(ctx);
  assert('Amber joins Brazen in F008', sl[3][sli('HouseholdId')] === 'HH-0120-F008', sl[3][sli('HouseholdId')]);
  assert('Bethany joins Terrance in F009', sl[2][sli('HouseholdId')] === 'HH-0120-F009', sl[2][sli('HouseholdId')]);
  const f8 = hhFind(ctx, 'HH-0120-F008'), f9 = hhFind(ctx, 'HH-0120-F009');
  assert('F008 members = the couple', f8[hhi('Members')] === JSON.stringify(['POP-01261', 'POP-01264']), f8[hhi('Members')]);
  assert('F009 members = the couple', f9[hhi('Members')] === JSON.stringify(['POP-01262', 'POP-01263']), f9[hhi('Members')]);
  assert('F008 type couple', f8[hhi('HouseholdType')] === 'couple');
  assert('F008 income = both, no generic spouse', f8[hhi('HouseholdIncome')] === 82300 + 29727, String(f8[hhi('HouseholdIncome')]));
  assert('F009 income = Terrance alone (Bethany has none), no generic', f9[hhi('HouseholdIncome')] === 84500, String(f9[hhi('HouseholdIncome')]));
  assert('F008 savings = NetWorth sum', f8[col(ctx, 'HouseholdSavings')] === 7000353 + 3200097, String(f8[col(ctx, 'HouseholdSavings')]));
  for (const f of ['F010', 'F011']) {
    const r = hhFind(ctx, 'HH-0120-' + f);
    assert(f + ' emptied and dissolved', r[hhi('Status')] === 'dissolved' && r[hhi('Members')] === '[]', r[hhi('Status')] + '/' + r[hhi('Members')]);
  }
  const hooks = (ctx.summary.storyHooks || []).map(h => h.hookType);
  assert('no dissolution or rent-burden hook', !hooks.some(t => /DISSOLVED|RENT_BURDEN/.test(t)), JSON.stringify(hooks));
  assert('no new household row', hhRows(ctx).length === 5, String(hhRows(ctx).length));
}

console.log('S2 one-way SpouseId pairs nothing');
{
  const sl = [
    cit('POP-20', 'A', 'Park', 'Temescal', 50000, { hh: 'HH-P1', marital: 'married', spouse: 'POP-21' }),
    cit('POP-21', 'B', 'Kim', 'Temescal', 50000, { hh: 'HH-P2', marital: 'married', spouse: 'POP-22' }),
    cit('POP-22', 'C', 'Ono', 'Temescal', 50000, { hh: 'HH-P3', marital: 'married', spouse: 'POP-21' })
  ];
  const hh = [['HH-P1', 'POP-20'], ['HH-P2', 'POP-21'], ['HH-P3', 'POP-22']].map(([id, p]) => hhRow(id, p, 'couple', [p], 'Temescal', 1703, 98000, 'active'));
  const ctx = buildCtx(sl, hh, () => 0.99);
  processHouseholdFormation_(ctx);
  assert('POP-20 stays (its spouse names someone else)', sl[0][sli('HouseholdId')] === 'HH-P1');
  assert('the reciprocal pair 21 / 22 joins', sl[1][sli('HouseholdId')] === sl[2][sli('HouseholdId')], sl[1][sli('HouseholdId')] + ' / ' + sl[2][sli('HouseholdId')]);
  assert('the pair is not in HH-P1 (agy e406 #5)', sl[1][sli('HouseholdId')] !== 'HH-P1', sl[1][sli('HouseholdId')]);
  assert('HH-P1 holds POP-20 alone', hhFind(ctx, 'HH-P1')[hhi('Members')] === JSON.stringify(['POP-20']), hhFind(ctx, 'HH-P1')[hhi('Members')]);
}

console.log('S5 the name pass leaves a spouse-linked citizen alone (agy e406 #1)');
{
  const sl = [
    cit('POP-1', 'Alice', 'Lee', 'Temescal', 50000, { hh: 'HH-1', marital: 'married', spouse: 'POP-2' }),
    cit('POP-2', 'Bob', 'Kim', 'Temescal', 50000, { hh: 'HH-2', marital: 'married', spouse: 'POP-1' }),
    cit('POP-3', 'Carol', 'Lee', 'Temescal', 50000, { hh: 'HH-3', marital: 'married' })
  ];
  const hh = [['HH-1', 'POP-1'], ['HH-2', 'POP-2'], ['HH-3', 'POP-3']].map(([id, p]) => hhRow(id, p, 'couple', [p], 'Temescal', 1703, 98000, 'active'));
  const ctx = buildCtx(sl, hh, () => 0.99);
  processHouseholdFormation_(ctx);
  assert('Alice and Bob together', sl[0][sli('HouseholdId')] === sl[1][sli('HouseholdId')]);
  assert('Carol Lee stays in HH-3', sl[2][sli('HouseholdId')] === 'HH-3', sl[2][sli('HouseholdId')]);
  assert('HH-3 still active with Carol', hhFind(ctx, 'HH-3')[hhi('Status')] === 'active' && hhFind(ctx, 'HH-3')[hhi('Members')] === JSON.stringify(['POP-3']));
}

console.log('S6 a traded or pending spouse is not paired (agy e406 #2)');
{
  for (const st of ['traded', 'pending', 'inactive']) {
    const sl = [
      cit('POP-60', 'Ann', 'Moss', 'Downtown', 50000, { hh: 'HH-0120-F001', marital: 'married', spouse: 'POP-61' }),
      cit('POP-61', 'Ben', 'Moss', 'Downtown', 50000, { hh: 'HH-AAA', marital: 'married', spouse: 'POP-60', status: st })
    ];
    const hh = [hhRow('HH-0120-F001', 'POP-60', 'couple', ['POP-60'], 'Downtown', 3006, 98000, 'active'),
      hhRow('HH-AAA', 'POP-61', 'couple', ['POP-61'], 'Downtown', 3006, 98000, 'active')];
    const ctx = buildCtx(sl, hh, () => 0.99);
    processHouseholdFormation_(ctx);
    assert(st + ': POP-60 stays in its own row', sl[0][sli('HouseholdId')] === 'HH-0120-F001', sl[0][sli('HouseholdId')]);
    assert(st + ': the ' + st + ' spouse is not moved', sl[1][sli('HouseholdId')] === 'HH-AAA', sl[1][sli('HouseholdId')]);
  }
}

console.log('S7 a spouse housed this pass as someone\'s child: the other joins that row on the sheet (agy e406 #3)');
{
  const sl = [
    cit('POP-50', 'Pat', 'Ng', 'Fruitvale', 40000, { netWorth: 10000, birthYear: 1960 }),
    cit('POP-51', 'Sam', 'Ng', 'Fruitvale', 30000, { marital: 'married', spouse: 'POP-52', parents: ['POP-50'], netWorth: 20000 }),
    cit('POP-52', 'Lou', 'Ray', 'Fruitvale', 200000, { marital: 'married', spouse: 'POP-51', netWorth: 500000 })
  ];
  sl[0][sli('ChildrenIds')] = JSON.stringify(['POP-51']);
  const ctx = buildCtx(sl, [], () => 0.99);
  processHouseholdFormation_(ctx);
  const hid = sl[0][sli('HouseholdId')];
  assert('all three in one household', hid && sl[1][sli('HouseholdId')] === hid && sl[2][sli('HouseholdId')] === hid, [0, 1, 2].map(k => sl[k][sli('HouseholdId')]).join(' / '));
  const r = hhFind(ctx, hid);
  assert('one row formed', hhRows(ctx).length === 2, String(hhRows(ctx).length));
  assert('row Members carry the joiner', r && JSON.parse(r[hhi('Members')]).sort().join() === 'POP-50,POP-51,POP-52', r && r[hhi('Members')]);
}

console.log('S8 the second spouse\'s child comes too (agy e406 #4)');
{
  const sl = [
    cit('POP-30', 'Dan', 'Reyes', 'Temescal', 70000, { marital: 'married', spouse: 'POP-31', gender: 'male' }),
    cit('POP-31', 'Eva', 'Ortiz', 'Temescal', 52000, { marital: 'married', spouse: 'POP-30', gender: 'female' }),
    cit('POP-32', 'Kit', 'Ortiz', 'Temescal', 0, { birthYear: 2035, parents: ['POP-31'] })
  ];
  sl[1][sli('ChildrenIds')] = JSON.stringify(['POP-32']);
  const ctx = buildCtx(sl, [], () => 0.99);
  processHouseholdFormation_(ctx);
  const hid = sl[0][sli('HouseholdId')];
  assert('the child is housed with both', hid && sl[2][sli('HouseholdId')] === hid, sl[2][sli('HouseholdId')]);
  const r = hhFind(ctx, hid);
  assert('type family', r && r[hhi('HouseholdType')] === 'family', r && r[hhi('HouseholdType')]);
}

console.log('S9 both spouses head households with others: left alone');
{
  const sl = [
    cit('POP-70', 'Al', 'Fox', 'Downtown', 50000, { hh: 'HH-X', marital: 'married', spouse: 'POP-71' }),
    cit('POP-72', 'Kid', 'Fox', 'Downtown', 0, { hh: 'HH-X', birthYear: 2035 }),
    cit('POP-71', 'Bo', 'Wu', 'Downtown', 50000, { hh: 'HH-Y', marital: 'married', spouse: 'POP-70' }),
    cit('POP-73', 'Kid', 'Wu', 'Downtown', 0, { hh: 'HH-Y', birthYear: 2035 })
  ];
  const hh = [hhRow('HH-X', 'POP-70', 'family', ['POP-70', 'POP-72'], 'Downtown', 3006, 50000, 'active'),
    hhRow('HH-Y', 'POP-71', 'family', ['POP-71', 'POP-73'], 'Downtown', 3006, 50000, 'active')];
  const ctx = buildCtx(sl, hh, () => 0.99);
  processHouseholdFormation_(ctx);
  assert('no move', sl[0][sli('HouseholdId')] === 'HH-X' && sl[2][sli('HouseholdId')] === 'HH-Y');
}

console.log('S10 a solo household carries its savings');
{
  const sl = [cit('POP-80', 'Ida', 'Bell', 'Rockridge', 90000, { netWorth: 300000 })];
  const ctx = buildCtx(sl, [], () => 0.01);
  processHouseholdFormation_(ctx);
  const r = hhRows(ctx)[1];
  assert('solo row formed', r && r[hhi('HouseholdType')] === 'solo', r && r[hhi('HouseholdType')]);
  assert('solo savings = NetWorth', r && r[col(ctx, 'HouseholdSavings')] === 300000, r && String(r[col(ctx, 'HouseholdSavings')]));
}

console.log('S3 formation houses a reciprocal pair in one row');
{
  const sl = [
    cit('POP-30', 'Dan', 'Reyes', 'Temescal', 70000, { marital: 'married', netWorth: 400000, spouse: 'POP-31', gender: 'male' }),
    cit('POP-31', 'Eva', 'Ortiz', 'Fruitvale', 52000, { marital: 'married', netWorth: 100000, spouse: 'POP-30', gender: 'female' })
  ];
  const ctx = buildCtx(sl, [], () => 0.99);
  processHouseholdFormation_(ctx);
  assert('both housed', sl[0][sli('HouseholdId')] && sl[0][sli('HouseholdId')] === sl[1][sli('HouseholdId')], sl[0][sli('HouseholdId')] + ' / ' + sl[1][sli('HouseholdId')]);
  const rows = hhRows(ctx).slice(1);
  assert('one row formed', rows.length === 1, String(rows.length));
  const r = rows[0];
  assert('row members = both', r && r[hhi('Members')] === JSON.stringify(['POP-30', 'POP-31']), r && r[hhi('Members')]);
  assert('row income = both incomes, no generic', r && r[hhi('HouseholdIncome')] === 122000, r && String(r[hhi('HouseholdIncome')]));
  assert('row savings = NetWorth sum', r && r[col(ctx, 'HouseholdSavings')] === 500000, r && String(r[col(ctx, 'HouseholdSavings')]));
  const reg = ctx._sheets.Family_Relationships._values.slice(1);
  assert('registry names both spouses', reg.length === 1 && reg[0][1] === 'POP-30 Dan Reyes' && reg[0][2] === 'POP-31 Eva Ortiz', JSON.stringify(reg));
}

console.log('S4 off-camera spouse unchanged, savings seeded');
{
  const sl = [cit('POP-40', 'Gil', 'Vance', 'Downtown', 60000, { marital: 'married', netWorth: 250000, gender: 'male' })];
  const ctx = buildCtx(sl, [], () => 0.99);
  processHouseholdFormation_(ctx);
  const r = hhRows(ctx)[1];
  assert('one-member couple row', r && r[hhi('Members')] === JSON.stringify(['POP-40']) && r[hhi('HouseholdType')] === 'couple');
  assert('income = own + 48,000 generic', r && r[hhi('HouseholdIncome')] === 108000, r && String(r[hhi('HouseholdIncome')]));
  assert('savings seeded from NetWorth', r && r[col(ctx, 'HouseholdSavings')] === 250000, r && String(r[col(ctx, 'HouseholdSavings')]));
}

// engine.412 (builder 2026-12-14: 'Keep the event, drop the crisis words'), agy e411/412 #2 — run the real pass: a renter
// at 3x their income with no savings is stressed, the roll dissolves them; no RENT_BURDEN_CRISIS hook, the dissolution
// hook says only that the household broke up; the burden is still counted.
console.log('engine.412 the rent-burden pass, run whole');
{
  const sl = [cit('POP-412', 'Rae', 'Burden', 'Temescal', 12000, { hh: 'HH-412', marital: 'single', netWorth: 0 })];
  const hh = [hhRow('HH-412', 'POP-412', 'single', ['POP-412'], 'Temescal', 3000, 12000, 'active')];
  const ctx = buildCtx(sl, hh, () => 0.0);
  // the stress step reads the out-of-work helpers (utilities/unemployment.js, a global on Apps Script)
  const PHF412 = new Function(CAL_SRC + '\n' + fs.readFileSync(path.resolve(__dirname, '../utilities/unemployment.js'), 'utf8') + '\n' +
    fs.readFileSync(path.resolve(__dirname, '../phase05-citizens/householdFormationEngine.js'), 'utf8') + '\nreturn processHouseholdFormation_;')();
  const res = PHF412(ctx);
  assert('engine.412 the pass ran clean', res && (!res.errors || !res.errors.length), JSON.stringify(res && res.errors));
  const hooks = ctx.summary.storyHooks || [];
  assert('engine.412 no RENT_BURDEN_CRISIS hook (the burden is still counted)', !hooks.some(h => h.hookType === 'RENT_BURDEN_CRISIS') && res && res.rentBurdenCrisis >= 1, JSON.stringify({ types: hooks.map(h => h.hookType), crisis: res && res.rentBurdenCrisis }));
  const d = hooks.find(h => h.hookType === 'HOUSEHOLD_DISSOLVED');
  assert('engine.412 the roll still dissolves; its hook reads "Household broke up in Temescal"', !!d && d.description === 'Household broke up in Temescal', JSON.stringify(d));
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
