'use strict';

global.Logger = { log: function () {} };
global.safeRand_ = function (ctx) { return ctx.rng; };
global.queueAppendIntent_ = function (ctx, tab, row) {
  ctx._appends = ctx._appends || [];
  ctx._appends.push({ tab: tab, row: row });
};
global.queueCellIntent_ = function (ctx, tab, r, c, v) {
  ctx._cells = ctx._cells || [];
  ctx._cells.push({ tab: tab, r: r, c: c, v: v });
};

// engine.148: the calendar's year helper, from the real source — the flat Apps Script namespace resolves it the same way
global.simYearOf_ = new Function(require('fs').readFileSync(require('path').resolve(__dirname, '../phase01-config/advanceSimulationCalendar.js'), 'utf8') + '\nreturn simYearOf_;')();

// engine.349 Task 14: the dial readers (dialLadder_, dialHigh_, dialLow_) are citizenMemory.js globals
{ const CM = require('../utilities/citizenMemory.js'); ['dialLadder_', 'dialPos_', 'dialHigh_', 'dialLow_'].forEach(k => { global[k] = CM[k]; }); }

const E = require('../phase05-citizens/casinoLedgerEngine.js');
// engine.350: the settle reads the bet-size bars through the dial map's own World_Config reader
const DM = require('../utilities/citizenDialMap.js');
global.pressureBar_ = DM.pressureBar_;
const BET_BARS = { dialBetMediumPct: 10, dialBetLargePct: 20, dialSetbackLossPct: 5,
  // pipeline.125: the three UNDOCKED dials ensurePipeline125Config_ seeds at today's values
  undockedCastN: 3, undockedGamePointsFrom: 0, undockedPilotLinesFromNight: 0 };
// every fixture ctx carries the bars the pre-Cycle contract seeds on live (a ctx without them throws, by design)
function runCasino_(ctx, cycle) { ctx.config = Object.assign({}, BET_BARS, ctx.config || {}); return E.processCasinoLedger_(ctx, cycle); }

let failed = 0;
function check(name, cond, detail) {
  if (cond) console.log('  ok  ' + name);
  else { failed++; console.error('  FAIL ' + name + (detail ? ': ' + detail : '')); }
}

check('house biz', E.CASINO_HOUSE_BIZ === 'BIZ-00100');
check('headers 15 cols', E.CASINO_HEADERS.length === 15);
check('wagerId stable', E.casinoWagerId_(105, 'POP-TEST-1', 'credits_sign', 'ep-a') ===
  E.casinoWagerId_(105, 'POP-TEST-1', 'credits_sign', 'ep-a'));

check('pilot blocked on show', E.casinoEligible_('Active', 30, 52000, 8000, 'BIZ-00018', 'undocked', true) === false);
check('pilot allowed on sports', E.casinoEligible_('Active', 30, 52000, 8000, 'BIZ-00018', 'sports', true) === true);
check('house staff blocked', E.casinoEligible_('Active', 29, 200000, 50000, 'BIZ-00100', 'sports', false) === false);
check('minor blocked', E.casinoEligible_('Active', 16, 52000, 8000, 'BIZ-00018', 'sports', false) === false);

const money = E.casinoApplyMoney_(50, 2, 100, 0, false);
check('zeroed NW bumps debt', money.netWorth === 0 && money.debtLevel === 3);

const sports = E.casinoParseSports_([
  { eventType: 'game-result', teamsUsed: "A's", streak: 'W1', cycle: 105 }
], 'as');
check('sports W1 settles win', sports.kind === 'settle' && sports.franchiseWon === true);
const quiet = E.casinoParseSports_([
  { eventType: 'game-result', teamsUsed: "A's", streak: '', cycle: 105 }
], 'as');
check('blank streak carries', quiet.kind === 'carry');

const undocked = [{ popId: 'POP-TEST-1', episodeId: 'ep-a', creditsDelta: 42, mishapCount: 0 }];
const win = E.casinoResolve_({
  status: 'open', marketFamily: 'undocked', marketId: 'credits_sign',
  eventId: 'ep-a', side: 'pos'
}, { undocked: undocked });
check('engine credits_sign pos wins', win.status === E.CASINO_ST.WIN);
const blank = E.casinoResolve_({
  status: 'open', marketFamily: 'undocked', marketId: 'credits_sign',
  eventId: 'ep-c', side: 'pos'
}, { undocked: [{ popId: 'POP-TEST-1', episodeId: 'ep-c', creditsDelta: null }] });
check('blank delta voids', blank.status === E.CASINO_ST.VOID_GATE);

function sheet(values) {
  return {
    getDataRange: function () { return { getValues: function () { return values; } }; },
    getRange: function () {
      return { setValues: function (v) { this._written = v; } };
    }
  };
}

const headers = E.CASINO_HEADERS;
function rowFrom(obj) {
  return headers.map(function (h) { return obj[h] != null ? obj[h] : ''; });
}

check('missing tab is no-op', (function () {
  var ctx = {
    ledger: { headers: ['POPID', 'NetWorth'], rows: [['POP-TEST-1', 1000]], dirty: false },
    ss: { getSheetByName: function () { return null; } },
    rng: function () { return 0.99; },
    summary: {}
  };
  var r = runCasino_(ctx, 105);
  return r.missingTab === true && ctx.ledger.rows[0][1] === 1000;
})());

const casinoValues = [
  headers,
  rowFrom({
    WagerId: 'w-open', CyclePlaced: 104, POPID: 'POP-TEST-1', HouseholdId: 'HH-T',
    MarketFamily: 'undocked', MarketId: 'credits_sign', EventId: 'ep-a',
    Side: 'pos', Stake: 40, Odds: 1.83, Payout: 0, Status: 'open', HouseFloatAfter: ''
  }),
  rowFrom({
    WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000
  })
];

const slHeaders = [
  'POPID', 'Status', 'BirthYear', 'Income', 'NetWorth', 'DebtLevel', 'LifeHistory',
  'WealthLevel', 'EmployerBizId', 'HouseholdId', 'DialState', 'TraitProfile',
  'First', 'Last', 'Neighborhood', 'Tier', 'RoleType', 'CareerStage'
];
const slRow = [
  'POP-TEST-1', 'Active', 2010, 52000, 1000, 0, '',
  5, 'BIZ-00018', 'HH-T', '', 'Archetype:Drifter|drive:50',
  'Test', 'Citizen', 'Temescal', '4', 'Clerk', 'mid'
];

const ctxLive = {
  config: BET_BARS,
  ledger: { headers: slHeaders, rows: [slRow.slice()], dirty: false },
  ss: {
    getSheetByName: function (name) {
      if (name === 'Casino_Ledger') return sheet(casinoValues);
      if (name === 'Undocked_Feed') return sheet([['TargetCycle', 'POPID', 'EpisodeId']]);
      if (name === 'Household_Ledger') {
        return sheet([['HouseholdId', 'HouseholdSavings'], ['HH-T', 12000]]);
      }
      return null;
    }
  },
  rng: function () { return 0.99; },
  summary: {
    undockedFeedEntries: undocked,
    undockedPilots: {},
    sportsFeedEntries: [],
    storyHooks: []
  },
  persist: { updates: [] }
};

const ran = runCasino_(ctxLive, 105);
check('armed tab settled', ran.settled === 1);
check('NetWorth moved by the net win — payout less stake (engine.262)', ctxLive.ledger.rows[0][4] === 1000 + Math.round(40 * 1.83) - 40);
check('LifeHistory got the settled line, sized against a week of pay (a $33 net win on $1,000 a week is small)',
  / — \[Casino-Win-S\] the window paid \$73 on a pilot to come out ahead on credits on UNDOCKED — the week changed color$/.test(String(ctxLive.ledger.rows[0][6])), String(ctxLive.ledger.rows[0][6]));
check('the settle reports its sizes', ran.bySize && ran.bySize.win.S === 1 && ran.bySize.loss.S === 0);

// engine.350 Task 8: a bet by its size against one week of the bettor's pay
check('size: under 10% of a week is small', E.casinoBetSize_(99, 1000, 10, 20) === 'S');
check('size: 10% to 20% is medium', E.casinoBetSize_(100, 1000, 10, 20) === 'M' && E.casinoBetSize_(200, 1000, 10, 20) === 'M');
check('size: over 20% is large', E.casinoBetSize_(201, 1000, 10, 20) === 'L');
check('size: no pay to measure against reads large', E.casinoBetSize_(50, 0, 10, 20) === 'L');
check('size: the bars are the World_Config keys', E.casinoBetSize_(150, 1000, 20, 40) === 'S' && E.casinoBetSize_(450, 1000, 20, 40) === 'L');
(function () {
  const want = { 'Casino-Win-S': { composure: 2, drive: 1 }, 'Casino-Win-M': { composure: 3, drive: 1 }, 'Casino-Win-L': { composure: 4, drive: 2 },
    'Casino-Loss-S': { composure: -3 }, 'Casino-Loss-M': { composure: -4 }, 'Casino-Loss-L': { composure: -5, drive: -1 } };
  let okAll = true, why = '';
  ['S', 'M', 'L'].forEach(function (sz) {
    [['settled-win', 'Win'], ['settled-loss', 'Loss']].forEach(function (st) {
      const line = E.casinoLine_(st[0], sz), m = /^\[([^\]]+)\] (.*)$/.exec(line);
      const fx = DM.nudgesForEvent_(m[1], 1, m[2]);
      if (m[1] !== 'Casino-' + st[1] + '-' + sz || JSON.stringify(fx) !== JSON.stringify(want[m[1]])) { okAll = false; why += ' ' + line + ' -> ' + JSON.stringify(fx); }
    });
  });
  check('each settled line carries its size as its tag and folds what its size says', okAll, why);
  check('small is what any bet gave before (the bare line, by word-match)',
    JSON.stringify(DM.nudgesForEvent_('Casino', 1, 'the window paid — the week changed color')) === JSON.stringify(want['Casino-Win-S']) &&
    JSON.stringify(DM.nudgesForEvent_('Casino', 1, 'the slip came back empty')) === JSON.stringify(want['Casino-Loss-S']));
  check('a large loss is harder than a small one, on two dials', want['Casino-Loss-L'].composure < want['Casino-Loss-S'].composure && want['Casino-Loss-L'].drive === -1);
  check('the voided slip keeps its bare line', E.casinoLine_('void-house', 'L') === null || /^\[Casino\] the window closed/.test(E.casinoLine_('void-house', 'L') || '[Casino] the window closed'));
})();
check('Tier untouched', ctxLive.ledger.rows[0][15] === '4');
check('RoleType untouched', ctxLive.ledger.rows[0][16] === 'Clerk');
check('CareerStage untouched', ctxLive.ledger.rows[0][17] === 'mid');
check('Employer untouched', ctxLive.ledger.rows[0][8] === 'BIZ-00018');
check('ledger marked dirty', ctxLive.ledger.dirty === true);
check('status cell queued', (ctxLive._cells || []).some(function (c) {
  return c.v === 'settled-win';
}));

const ctxRerun = {
  ledger: { headers: slHeaders, rows: [slRow.slice()], dirty: false },
  ss: {
    getSheetByName: function (name) {
      if (name === 'Casino_Ledger') {
        var settled = [
          headers,
          rowFrom({
            WagerId: 'w-open', CyclePlaced: 104, CycleSettled: 105, POPID: 'POP-TEST-1',
            MarketFamily: 'undocked', MarketId: 'credits_sign', EventId: 'ep-a',
            Side: 'pos', Stake: 40, Odds: 1.83, Payout: 73, Status: 'settled-win',
            HouseFloatAfter: 249927
          }),
          rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 249927 })
        ];
        return sheet(settled);
      }
      if (name === 'Undocked_Feed') return sheet([['TargetCycle', 'POPID', 'EpisodeId']]);
      return null;
    }
  },
  rng: function () { return 0.99; },
  summary: { undockedFeedEntries: undocked, undockedPilots: {}, sportsFeedEntries: [] }
};
const rerun = runCasino_(ctxRerun, 105);
check('re-run does not double-pay', rerun.settled === 0 && ctxRerun.ledger.rows[0][4] === 1000);


// ---------------------------------------------------------------------------
// engine.175 (S438): the draw + pilot-keyed show markets
// ---------------------------------------------------------------------------
check('draw headers 10 cols', E.UNDOCKED_DRAW_HEADERS.length === 10 && E.UNDOCKED_DRAW_HEADERS[0] === 'TargetCycle');

const drawHeaders = ['POPID', 'Status', 'BirthYear', 'First', 'Last', 'Neighborhood', 'RoleType', 'EmployerBizId',
  'MigrationDestination', 'MigratedCycle', 'ReturnedCycle', 'NetWorth', 'Income'];
function drawRow(pid, over) {
  var base = { POPID: pid, Status: 'Active', BirthYear: 1990, First: 'F' + pid.slice(-2), Last: 'L', Neighborhood: 'Temescal',
    RoleType: 'Clerk', EmployerBizId: 'BIZ-00018', MigrationDestination: '', MigratedCycle: '', ReturnedCycle: '', NetWorth: 5000, Income: 52000 };
  Object.keys(over || {}).forEach(function (k) { base[k] = over[k]; });
  return drawHeaders.map(function (h) { return base[h]; });
}
const drawRows = [
  drawRow('POP-00001'), drawRow('POP-00002'), drawRow('POP-00003'), drawRow('POP-00004'),
  drawRow('POP-00005'), drawRow('POP-00006'), drawRow('POP-00007'),
  drawRow('POP-00008', { BirthYear: 2030 }),                       // minor
  drawRow('POP-00009', { Status: 'Traded' }),                       // not Active
  drawRow('POP-00010', { MigrationDestination: 'Reno', MigratedCycle: 100, ReturnedCycle: '' }), // away
  drawRow('POP-00011', { MigrationDestination: 'Reno', MigratedCycle: 100, ReturnedCycle: 103 }), // back — eligible
  drawRow('POP-00012', { Neighborhood: '' })                         // no hood
];
function seq(vals) { var i = 0; return function () { var v = vals[i % vals.length]; i++; return v; }; }

const drawCtx = {
  ledger: { headers: drawHeaders, rows: drawRows.map(function (r) { return r.slice(); }), dirty: false },
  ss: { getSheetByName: function (n) { return n === 'Undocked_Draw' ? sheet([E.UNDOCKED_DRAW_HEADERS.slice()]) : null; } },
  rng: seq([0.11, 0.5, 0.25, 0.9, 0.1, 0.3, 0.7]),
  summary: {},
  config: { undockedCastN: 3 }
};
const dr = E.undockedDrawCast_(drawCtx, 105);
const drawAppends = (drawCtx._appends || []).filter(function (a) { return a.tab === 'Undocked_Draw'; });
check('draw appends 6 rows', dr.drawn === 6 && drawAppends.length === 6);
check('draw rows are 10 wide, target 106, draw 105', drawAppends.every(function (a) { return a.row.length === 10 && a.row[0] === 106 && a.row[1] === 105; }));
check('draw slots cast-1..3 then alt-1..3', drawAppends.map(function (a) { return a.row[3]; }).join(',') === 'cast-1,cast-2,cast-3,alt-1,alt-2,alt-3');
check('draw cast on S (3)', drawCtx.summary.undockedNextCast.length === 3 && drawCtx.summary.undockedNextCast[0].targetCycle === 106);
const drawnIds = drawAppends.map(function (a) { return a.row[4]; });
check('draw excludes minor/traded/away/no-hood', ['POP-00008', 'POP-00009', 'POP-00010', 'POP-00012'].every(function (x) { return drawnIds.indexOf(x) < 0; }));
check('draw no duplicate', new Set(drawnIds).size === 6);
check('draw name from First Last', /^F\d\d L$/.test(drawAppends[0].row[5]));
check('draw carries role + employer', drawAppends[0].row[8] === 'Clerk' && drawAppends[0].row[9] === 'BIZ-00018');
const drawLi = function (n) { return drawHeaders.indexOf(n); };
check('within-city mover (destination = own hood) stays eligible (engine.34 map S502)',
  E.undockedEligible_(drawRow('POP-00013', { MigrationDestination: 'Temescal', MigratedCycle: 100 }), drawLi, 2042) === true);
check('destination elsewhere without a return still reads away',
  E.undockedEligible_(drawRow('POP-00014', { MigrationDestination: 'Reno', MigratedCycle: 100 }), drawLi, 2042) === false);

const drawCtx2 = {
  ledger: drawCtx.ledger, rng: seq([0.11, 0.5, 0.25, 0.9, 0.1, 0.3, 0.7]), summary: {}, config: { undockedCastN: 3 },
  ss: { getSheetByName: function (n) { return n === 'Undocked_Draw' ? sheet([E.UNDOCKED_DRAW_HEADERS.slice()]) : null; } }
};
E.undockedDrawCast_(drawCtx2, 105);
check('draw deterministic on same rng', drawCtx2._appends.map(function (a) { return a.row[4]; }).join() === drawnIds.join());

const existingVals = [E.UNDOCKED_DRAW_HEADERS.slice(),
  [106, 105, '0.1', 'cast-1', 'POP-00099', 'Ex One', 1980, 'Temescal', 'Clerk', ''],
  [106, 105, '0.1', 'cast-2', 'POP-00098', 'Ex Two', 1981, 'Temescal', 'Clerk', ''],
  [106, 105, '0.1', 'cast-3', 'POP-00097', 'Ex Three', 1982, 'Temescal', 'Clerk', ''],
  [106, 105, '0.1', 'alt-1', 'POP-00096', 'Ex Alt', 1983, 'Temescal', 'Clerk', ''],
  [105, 104, '0.2', 'cast-1', 'POP-00050', 'Old One', 1980, 'Temescal', 'Clerk', '']];
const drawCtx3 = { ledger: drawCtx.ledger, rng: seq([0.5]), summary: {},
  ss: { getSheetByName: function (n) { return n === 'Undocked_Draw' ? sheet(existingVals) : null; } } };
const dr3 = E.undockedDrawCast_(drawCtx3, 105);
check('re-run reads, never redraws', dr3.drawn === 0 && dr3.existing === 4 && !(drawCtx3._appends || []).length);
check('re-run cast off the tab (3, not the old cycle)', drawCtx3.summary.undockedNextCast.map(function (c) { return c.popId; }).join() === 'POP-00099,POP-00098,POP-00097');

const drawCtx4 = { ledger: drawCtx.ledger, rng: seq([0.5]), summary: {}, ss: { getSheetByName: function () { return null; } } };
const dr4 = E.undockedDrawCast_(drawCtx4, 105);
check('missing tab = no draw, empty cast', dr4.missingTab === true && drawCtx4.summary.undockedNextCast.length === 0);

// placement keys to the pilot for the cycle
const placeHeaders = slHeaders;
const placeCtx = {
  ledger: { headers: placeHeaders, rows: [slRow.slice()], dirty: false },
  ss: { getSheetByName: function (name) {
    if (name === 'Casino_Ledger') return sheet([headers, rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000 })]);
    return null;
  } },
  // p-roll (place), pickShow roll, stake roll(s), seed, epPick, kindRoll(<0.55 → credits_sign), side
  rng: seq([0.0, 0.1, 0.5, 0.5, 0.5, 0.0, 0.1, 0.1, 0.1, 0.1]),
  summary: { undockedFeedEntries: [], undockedPilots: {}, sportsFeedEntries: [],
    undockedNextCast: [{ popId: 'POP-00099', name: 'Ex One', slot: 'cast-1', targetCycle: 106 }] }
};
const placed = runCasino_(placeCtx, 105);
const slip = (placeCtx._appends || []).filter(function (a) { return a.tab === 'Casino_Ledger'; }).map(function (a) { return a.row; })
  .filter(function (r) { return r[0] !== 'HOUSE'; })[0];
check('show slip placed against the cast', placed.placed === 1 && !!slip);
check('show slip keyed c106:<POPID>', !!slip && slip[headers.indexOf('MarketFamily')] === 'undocked' && slip[headers.indexOf('EventId')] === 'c106:POP-00099');

const noCastCtx = { ledger: placeCtx.ledger, ss: placeCtx.ss, rng: seq([0.0, 0.1, 0.5, 0.5, 0.5, 0.0, 0.1]),
  summary: { undockedFeedEntries: [], undockedPilots: {}, sportsFeedEntries: [], undockedNextCast: [] } };
runCasino_(noCastCtx, 105);
const noCastSlips = (noCastCtx._appends || []).filter(function (a) { return a.tab === 'Casino_Ledger' && a.row[0] !== 'HOUSE'; });
check('no cast → no show slip (sports only)', noCastSlips.every(function (a) { return a.row[headers.indexOf('MarketFamily')] === 'sports'; }));

// resolve: aggregate the pilot's aired rows for the cycle
const pilotFeed = [
  { popId: 'POP-00099', episodeId: 'e1', creditsDelta: 30, mishapCount: 0 },
  { popId: 'POP-00099', episodeId: 'e2', creditsDelta: -50, mishapCount: 2 },
  { popId: 'POP-00098', episodeId: 'e3', creditsDelta: 900, mishapCount: 0 }
];
function ures(mkt, ev, side, cycle, feed) {
  return E.casinoResolve_({ status: 'open', marketFamily: 'undocked', marketId: mkt, eventId: ev, side: side }, { undocked: feed || pilotFeed }, cycle).status;
}
check('credits_sign sums the pilot (30-50<0): pos loses', ures('credits_sign', 'c106:POP-00099', 'pos', 106) === E.CASINO_ST.LOSS);
check('credits_sign neg wins on the same sum', ures('credits_sign', 'c106:POP-00099', 'neg', 106) === E.CASINO_ST.WIN);
check('mishap any>0: yes wins', ures('mishap', 'c106:POP-00099', 'yes', 106) === E.CASINO_ST.WIN);
check('mishap none: no wins', ures('mishap', 'c106:POP-00098', 'no', 106) === E.CASINO_ST.WIN);
check('before the cycle: carry', ures('credits_sign', 'c106:POP-00099', 'pos', 105) === 'carry');
check('after the cycle: void', ures('credits_sign', 'c106:POP-00099', 'pos', 107) === E.CASINO_ST.VOID_GATE);
check('pilot never flew: void', ures('credits_sign', 'c106:POP-00001', 'pos', 106) === E.CASINO_ST.VOID_GATE);
check('all credits windowed (null): void', ures('credits_sign', 'c106:POP-00099', 'pos', 106,
  [{ popId: 'POP-00099', episodeId: 'e1', creditsDelta: null, mishapCount: 1 }]) === E.CASINO_ST.VOID_GATE);
check('night_winner past its cycle: void', ures('night_winner', 'night-106', 'POP-00098', 107) === E.CASINO_ST.VOID_GATE);
check('night_winner on its cycle resolves', ures('night_winner', 'night-106', 'POP-00098', 106) === E.CASINO_ST.WIN);

// engine.292 (agy research.29 review hunt 3, 2026-10-16): a measured 0 is neither sign.
const zeroFeed = [
  { popId: 'POP-00099', episodeId: 'z1', creditsDelta: null, mishapCount: 0 },
  { popId: 'POP-00099', episodeId: 'z2', creditsDelta: 0, mishapCount: 0 },     // real play, no sale
  { popId: 'POP-00097', episodeId: 'z3', creditsDelta: 0, mishapCount: 0 },
  { popId: 'POP-00096', episodeId: 'z4', creditsDelta: -40, mishapCount: 1 }
];
check('credits_sign net 0 (null + measured 0): neg does NOT win — push', ures('credits_sign', 'c106:POP-00099', 'neg', 106, zeroFeed) === E.CASINO_ST.VOID_GATE);
check('credits_sign net 0: pos does NOT lose — push', ures('credits_sign', 'c106:POP-00099', 'pos', 106, zeroFeed) === E.CASINO_ST.VOID_GATE);
check('credits_sign net 0 that cancels (+30 −30): push', ures('credits_sign', 'c106:POP-00095', 'pos', 106,
  [{ popId: 'POP-00095', episodeId: 'c1', creditsDelta: 30 }, { popId: 'POP-00095', episodeId: 'c2', creditsDelta: -30 }]) === E.CASINO_ST.VOID_GATE);
check('credits_sign negative night: neg still wins', ures('credits_sign', 'c106:POP-00096', 'neg', 106, zeroFeed) === E.CASINO_ST.WIN);
check('legacy episode slip on a zero night: push', ures('credits_sign', 'z2', 'neg', 106, zeroFeed) === E.CASINO_ST.VOID_GATE);
check('night_winner: nobody brought credits home (0 / 0 / −40 / null) — void, no crown by POPID', ures('night_winner', 'night-106', 'POP-00097', 106, zeroFeed) === E.CASINO_ST.VOID_GATE);
check('night_winner: a 0 does not beat null', ures('night_winner', 'night-106', 'POP-00099', 106, zeroFeed) === E.CASINO_ST.VOID_GATE);
check('night_winner: the one positive pilot wins over zeros', ures('night_winner', 'night-106', 'POP-00098', 106, zeroFeed.concat([{ popId: 'POP-00098', episodeId: 'z5', creditsDelta: 1 }])) === E.CASINO_ST.WIN);
check('mishap market unchanged: 0 mishaps means no', ures('mishap', 'c106:POP-00097', 'no', 106, zeroFeed) === E.CASINO_ST.WIN);

// research.31 (builder 2026-10-30, align the bets with the board): the night is won
// the way the board ranks — achievement points, then credits, then POPID.
const ptsFeed = [
  { popId: 'POP-00098', episodeId: 'p1', creditsDelta: 900, pointsDelta: 0 },
  { popId: 'POP-00099', episodeId: 'p2', creditsDelta: -40, pointsDelta: 5 },
  { popId: 'POP-00097', episodeId: 'p3', creditsDelta: 10, pointsDelta: 5 }
];
check('night_winner: points beat credits (5 pts / 10 cr over 0 pts / 900 cr)', ures('night_winner', 'night-106', 'POP-00097', 106, ptsFeed) === E.CASINO_ST.WIN);
check('night_winner: the big credits night loses to points', ures('night_winner', 'night-106', 'POP-00098', 106, ptsFeed) === E.CASINO_ST.LOSS);
check('night_winner: equal points fall to credits', ures('night_winner', 'night-106', 'POP-00099', 106, ptsFeed) === E.CASINO_ST.LOSS);
check('night_winner: points alone crown a night with no credits gained', ures('night_winner', 'night-106', 'POP-00096', 106,
  [{ popId: 'POP-00096', episodeId: 'q1', creditsDelta: -5, pointsDelta: 5 }, { popId: 'POP-00095', episodeId: 'q2', creditsDelta: 0, pointsDelta: 0 }]) === E.CASINO_ST.WIN);
check('night_winner: full tie goes to the lower POPID', ures('night_winner', 'night-106', 'POP-00093', 106,
  [{ popId: 'POP-00094', episodeId: 'r1', creditsDelta: 3, pointsDelta: 5 }, { popId: 'POP-00093', episodeId: 'r2', creditsDelta: 3, pointsDelta: 5 }]) === E.CASINO_ST.WIN);
check('night_winner: a pilot whose points are not read yet leaves the night undecided — void, not settled early (re-review F4)',
  ures('night_winner', 'night-106', 'POP-00092', 106,
  [{ popId: 'POP-00092', episodeId: 's1', creditsDelta: 50, pointsDelta: 0 }, { popId: 'POP-00091', episodeId: 's2', creditsDelta: -5, pointsDelta: null }]) === E.CASINO_ST.VOID_GATE);
check('night_winner: a tab without the points column (undefined) is judged on credits as before', ures('night_winner', 'night-106', 'POP-00092', 106,
  [{ popId: 'POP-00092', episodeId: 's1', creditsDelta: 50 }, { popId: 'POP-00091', episodeId: 's2', creditsDelta: 20 }]) === E.CASINO_ST.WIN);
check('night_winner: zero points and no credits gained still crowns nobody — void', ures('night_winner', 'night-106', 'POP-00090', 106,
  [{ popId: 'POP-00090', episodeId: 't1', creditsDelta: 0, pointsDelta: 0 }, { popId: 'POP-00089', episodeId: 't2', creditsDelta: -9, pointsDelta: null }]) === E.CASINO_ST.VOID_GATE);


// Bench C119 (S438b) caught casinoResolveSports_ missing — the sports path must run through the main entry.
const sportsSlipCtx = {
  ledger: { headers: slHeaders, rows: [slRow.slice()], dirty: false },
  ss: { getSheetByName: function (name) {
    if (name === 'Casino_Ledger') return sheet([headers,
      rowFrom({ WagerId: 'w-sp', CyclePlaced: 104, POPID: 'POP-TEST-1', MarketFamily: 'sports', MarketId: 'sports:as',
        EventId: 'next-as', Side: 'win', Stake: 40, Odds: 1.83, Payout: 0, Status: 'open' }),
      rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000 })]);
    return null;
  } },
  rng: function () { return 0.99; },
  summary: { undockedFeedEntries: [], undockedPilots: {}, sportsFeedEntries: [
    { eventType: 'game-result', teamsUsed: "A's", streak: 'W3', cycle: 105, teamRecord: '100-40' }
  ], storyHooks: [] }
};
const sportsRan = runCasino_(sportsSlipCtx, 105);
check('sports slip settles through the main entry', sportsRan.settled === 1 &&
  (sportsSlipCtx._cells || []).some(function (c) { return c.v === 'settled-win'; }));

// engine.207a: synthetic, in-memory pricing cases. No feed or ledger writes.
function sportsPricingContext(entries, openSlip, side) {
  var values = [headers, rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000 })];
  if (openSlip) values.push(rowFrom(openSlip));
  return {
    ledger: { headers: slHeaders, rows: [slRow.slice()], dirty: false },
    ss: { getSheetByName: function (name) { return name === 'Casino_Ledger' ? sheet(values) : null; } },
    // No show cast: placement, stake, seed, then side.
    rng: seq([0, 0.5, 0.5, side === 'loss' ? 0.9 : 0.1]),
    summary: { sportsFeedEntries: entries, undockedFeedEntries: [], undockedPilots: {}, sportsSeasonByTeam: { "A's": 'regular-season' } }
  };
}
const asPricingRow = { cycle: 105, teamsUsed: "A's", teamRecord: '100-40' };
const oaksPricingRow = { cycle: 105, teamsUsed: 'Oaks', teamRecord: '0-3' };
const pricingCases = [
  ['A\'s first, Oaks last', [asPricingRow, oaksPricingRow], 'win', 1.30],
  ['Oaks first, A\'s last', [oaksPricingRow, asPricingRow], 'win', 1.30],
  ['loss side uses A\'s record too', [asPricingRow, oaksPricingRow], 'loss', 3.08],
  ['team alias uses existing matcher', [{ cycle: 105, teamsUsed: 'Athletics', teamRecord: '100-40' }, oaksPricingRow], 'win', 1.30],
  ['latest usable A\'s record wins', [asPricingRow, { cycle: 105, teamsUsed: "A's", teamRecord: '120-40' }, oaksPricingRow], 'win', 1.24],
  ['blank later A\'s row keeps usable record', [asPricingRow, { cycle: 105, teamsUsed: "A's", teamRecord: '' }], 'win', 1.30],
  ['malformed later A\'s row keeps usable record', [asPricingRow, { cycle: 105, teamsUsed: "A's", teamRecord: '-' }], 'win', 1.30],
  ['no feed uses juice', [], 'win', 1.83],
  ['Oaks-only feed uses juice', [oaksPricingRow], 'win', 1.83],
  ['missing A\'s record uses juice', [{ cycle: 105, teamsUsed: "A's" }, oaksPricingRow], 'loss', 1.83],
  ['invalid A\'s record uses juice', [{ cycle: 105, teamsUsed: "A's", teamRecord: 'bad' }, oaksPricingRow], 'win', 1.83],
  ['zero-game A\'s record uses juice', [{ cycle: 105, teamsUsed: "A's", teamRecord: '0-0' }, oaksPricingRow], 'win', 1.83],
  ['past and future records do not price this Cycle', [
    { cycle: 104, teamsUsed: "A's", teamRecord: '100-40' },
    { cycle: 106, teamsUsed: "A's", teamRecord: '120-40' }, oaksPricingRow
  ], 'win', 1.83]
];
pricingCases.forEach(function (tc) {
  var ctx = sportsPricingContext(tc[1], null, tc[2]);
  var result = runCasino_(ctx, 105);
  var slips = (ctx._appends || []).filter(function (a) { return a.tab === 'Casino_Ledger' && a.row[0] !== 'HOUSE'; });
  var placedSlip = slips.length === 1 ? slips[0].row : [];
  check('sports pricing: ' + tc[0], result.placed === 1 &&
    placedSlip[headers.indexOf('MarketId')] === 'sports:as' &&
    placedSlip[headers.indexOf('Side')] === tc[2] && placedSlip[headers.indexOf('Odds')] === tc[3]);
});

const issuedSlip = {
  WagerId: 'w-pricing-issued', CyclePlaced: 104, POPID: 'POP-TEST-1',
  MarketFamily: 'sports', MarketId: 'sports:as', EventId: 'next-as',
  Side: 'win', Stake: 40, Odds: 2.52, Status: 'open'
};
const carriedPricingCtx = sportsPricingContext([asPricingRow, oaksPricingRow], issuedSlip);
const carriedPricing = runCasino_(carriedPricingCtx, 105);
check('issued slip carries without repricing or replacing it', carriedPricing.carried === 1 && carriedPricing.placed === 0 &&
  !(carriedPricingCtx._cells || []).some(function (c) { return c.tab === 'Casino_Ledger' && c.r === 3; }) &&
  carriedPricingCtx.ledger.rows[0][slHeaders.indexOf('NetWorth')] === slRow[slHeaders.indexOf('NetWorth')]);
const settledPricingCtx = sportsPricingContext([
  Object.assign({}, asPricingRow, { eventType: 'game-result', streak: 'W1' }), oaksPricingRow
], issuedSlip);
const settledPricing = runCasino_(settledPricingCtx, 105);
check('issued slip settles at posted odds, not new market odds', settledPricing.settled === 1 &&
  (settledPricingCtx._cells || []).some(function (c) {
    return c.tab === 'Casino_Ledger' && c.r === 3 && c.c === headers.indexOf('Payout') + 1 && c.v === 101;
  }) && !(settledPricingCtx._cells || []).some(function (c) {
    return c.tab === 'Casino_Ledger' && c.r === 3 && c.c === headers.indexOf('Odds') + 1;
  }) && settledPricingCtx.ledger.rows[0][slHeaders.indexOf('NetWorth')] === slRow[slHeaders.indexOf('NetWorth')] + 101 - 40); // engine.262: the ledger records the gross ticket, NetWorth moves by the net win

// engine.349 Task 14: the casino's dial doors by the number, through processCasinoLedger_ (no posture in
// this harness, so the drive factor is the ladder; on live the maneuver posture stands in for it).
{
  const CM = require('../utilities/citizenMemory.js');
  const CLH = require('../utilities/compressLifeHistory.js');
  const prevGate = global.getCitizenDialBands_;
  const need = ['DIALS', 'current_', 'deserialize_', 'dialMultiplier_'];
  const prevNeed = need.map(function (k) { return global[k]; });
  need.forEach(function (k) { global[k] = CM[k]; });
  global.getCitizenDialBands_ = CLH.getCitizenDialBands_;
  const iDS = slHeaders.indexOf('DialState'), iSt = slHeaders.indexOf('Status');
  // one citizen, one Cycle; rolls = the rng sequence, the last value repeating. -> what happened and how many draws it took
  const runOne = function (dials, rolls, status) {
    const c = CM.newCitizen_(dials); const row = slRow.slice();
    row[iDS] = CLH.serializeDialState_(c); if (status) row[iSt] = status;
    let draws = 0;
    const ctx = { ledger: { headers: slHeaders, rows: [row], dirty: false },
      ss: { getSheetByName: function (name) { return name === 'Casino_Ledger' ? sheet([headers, rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000 })]) : null; } },
      rng: function () { const v = rolls[Math.min(draws, rolls.length - 1)]; draws++; return v; },
      summary: { undockedFeedEntries: [], undockedPilots: {}, sportsFeedEntries: [], sportsSeasonByTeam: { "A's": 'regular-season' },
        undockedNextCast: [{ popId: 'POP-00099', name: 'Ex One', slot: 'cast-1', targetCycle: 106 }] } };
    const out = runCasino_(ctx, 105);
    const slipRow = (ctx._appends || []).filter(function (x) { return x.tab === 'Casino_Ledger'; }).map(function (x) { return x.row; }).filter(function (r) { return r[0] !== 'HOUSE'; })[0];
    return { placed: out.placed, draws: draws, gates: ctx.summary.casinoGates || { refused: 0, tilt: 0 }, stake: slipRow ? slipRow[headers.indexOf('Stake')] : null };
  };
  // the placing odds for a citizen = the largest first roll that still places, found by bisection
  const placeP = function (dials) {
    let lo = 0, hi = 0.2;
    for (let k = 0; k < 40; k++) { const mid = (lo + hi) / 2; if (runOne(dials, [mid, 0.5]).placed === 1) lo = mid; else hi = mid; }
    return lo;
  };
  const near = function (a, b, tol) { return Math.abs(a - b) < (tol || 1e-6); };
  const p50 = placeP({});
  check('T14 casino: a plain citizen places at some odds', p50 > 0.005 && p50 < 0.1, String(p50));
  check('T14 casino: integrity 70 sits down as often as 50; 75 three quarters; 80 half; 85 a quarter',
    near(placeP({ integrity: 70 }), p50) && near(placeP({ integrity: 75 }), 0.75 * p50) && near(placeP({ integrity: 80 }), 0.5 * p50) && near(placeP({ integrity: 85 }), 0.25 * p50),
    [70, 75, 80, 85].map(function (v) { return (placeP({ integrity: v }) / p50).toFixed(4); }).join(' '));
  const inc = runOne({ integrity: 90 }, [0.0, 0.5]);
  check('T14 casino: integrity 90 does not sit down — counted refused, no draw spent', inc.placed === 0 && inc.gates.refused === 1 && inc.draws === 0, JSON.stringify(inc));
  check('T14 casino: drive 55 places x1.1, 60 x1.2, 70 and up x1.4 (the ladder, no posture)',
    near(placeP({ drive: 55 }), 1.1 * p50) && near(placeP({ drive: 60 }), 1.2 * p50) && near(placeP({ drive: 70 }), 1.4 * p50) && near(placeP({ drive: 90 }), 1.4 * p50) && near(placeP({ drive: 30 }), p50),
    [55, 60, 70, 90, 30].map(function (v) { return (placeP({ drive: v }) / p50).toFixed(4); }).join(' '));
  // tilt: decided only for a citizen who is placing a bet; a draw only when the odds are strictly between 0 and 1
  const calm = runOne({ composure: 50 }, [0.0, 0.5]);
  const always = runOne({ composure: 10 }, [0.0, 0.5]);
  // draws: the placing roll, the show / sports pick (0.1 -> the show, as for the calm citizen), then the tilt roll
  const halfYes = runOne({ composure: 20 }, [0.0, 0.1, 0.49, 0.5]);   // 0.49 < 0.5
  const halfNo = runOne({ composure: 20 }, [0.0, 0.1, 0.51, 0.5]);
  const calmSame = runOne({ composure: 50 }, [0.0, 0.1, 0.5]);
  check('T14 casino: composure 50 never tilts, 10 always, neither spends a tilt draw', calm.gates.tilt === 0 && always.gates.tilt === 1 && calm.placed === 1 && always.placed === 1 && calm.draws === always.draws && always.stake >= calm.stake /* the tilt stake band itself: dialGates.test.js */, JSON.stringify({ calm: calm, always: always }));
  check('T14 casino: composure 20 tilts on a roll under 0.5 and not over it, one extra draw either way', halfYes.gates.tilt === 1 && halfNo.gates.tilt === 0 && halfYes.draws === calmSame.draws + 1 && halfNo.draws === calmSame.draws + 1 && halfYes.placed === 1 && halfNo.placed === 1,
    JSON.stringify({ halfYes: halfYes, halfNo: halfNo }));
  const noBet = runOne({ composure: 20 }, [0.99, 0.0]);           // the placing roll fails
  check('T14 casino: a citizen who places nothing spends one draw (the placing roll) and is never counted on tilt', noBet.placed === 0 && noBet.draws === 1 && noBet.gates.tilt === 0, JSON.stringify(noBet));
  const cannot = runOne({ composure: 20 }, [0.0, 0.0], 'Inactive');
  check('T14 casino: a row that cannot bet spends no draw and is never counted on tilt', cannot.placed === 0 && cannot.draws === 0 && cannot.gates.tilt === 0, JSON.stringify(cannot));
  global.getCitizenDialBands_ = prevGate; need.forEach(function (k, i) { global[k] = prevNeed[i]; });
}

// ---------------------------------------------------------------------------
// engine.373 — a bet is a life event (builder 2026-12-01)
// ---------------------------------------------------------------------------
(function () {
  const names = { 'POP-00099': 'Dana Ruiz' };
  const nameOf = function (p) { return names[p] || ''; };
  // the bet in words
  check('373 words: points', E.casinoBetWords_({ marketFamily: 'undocked', marketId: 'points_ou', eventId: 'c106:POP-00099', side: 'over:38.5' }, nameOf) === 'Dana Ruiz to score over 38.5 points on UNDOCKED');
  check('373 words: mishap yes / no', E.casinoBetWords_({ marketFamily: 'undocked', marketId: 'mishap', eventId: 'c106:POP-00099', side: 'yes' }, nameOf) === 'Dana Ruiz to have a mishap on UNDOCKED' &&
    E.casinoBetWords_({ marketFamily: 'undocked', marketId: 'mishap', eventId: 'c106:POP-00099', side: 'no' }, nameOf) === 'Dana Ruiz to get through UNDOCKED without a mishap');
  check('373 words: night bet names the pilot on the side', E.casinoBetWords_({ marketFamily: 'undocked', marketId: 'night_winner', eventId: 'night-106', side: 'POP-00099' }, nameOf) === "Dana Ruiz to win UNDOCKED's night");
  check('373 words: Oaks and A\'s', E.casinoBetWords_({ marketFamily: 'sports', marketId: 'sports:oaks', side: 'win' }, nameOf) === 'the Oaks to win their next game' &&
    E.casinoBetWords_({ marketFamily: 'sports', marketId: 'sports:as', side: 'loss' }, nameOf) === "the A's to lose their next game");
  check('373 words: unknown pilot reads "a pilot"', /^a pilot to /.test(E.casinoBetWords_({ marketFamily: 'undocked', marketId: 'mishap', eventId: 'c106:POP-01234', side: 'yes' }, nameOf)));

  // the approved fallback sentences
  const bet = { S: {}, wagerId: 'abc', stake: 253, payout: 463, on: 'Dana Ruiz to have a mishap on UNDOCKED', why: 'Dana Ruiz never flew' };
  check('373 line: placed', E.casinoBetLine_(bet) === '[Casino-Bet] put $253 at the window on Dana Ruiz to have a mishap on UNDOCKED');
  check('373 line: won', E.casinoLine_('settled-win', 'M', bet) === '[Casino-Win-M] the window paid $463 on Dana Ruiz to have a mishap on UNDOCKED — the week changed color');
  check('373 line: lost', E.casinoLine_('settled-loss', 'L', bet) === '[Casino-Loss-L] the slip came back empty — $253 on Dana Ruiz to have a mishap on UNDOCKED, gone');
  check('373 line: refund', E.casinoVoidLine_(bet) === '[Casino-Void] the slip came back: Dana Ruiz never flew; the $253 on Dana Ruiz to have a mishap on UNDOCKED was never spent');
  check('373 line: money over a thousand reads with a comma', /\$1,250 at the window/.test(E.casinoBetLine_(Object.assign({}, bet, { stake: 1250 }))));
  check('373 dial: placed and refund move nothing, whatever the words', JSON.stringify(DM.nudgesForEvent_('Casino-Bet', 1, 'the window paid lost money')) === '{}' &&
    JSON.stringify(DM.nudgesForEvent_('Casino-Void', 1, 'the slip came back empty')) === '{}');

  // ECL: a line missing a required token never draws; weights are tickets; no rng
  const eclS = { contentLedger: { lines: {
    'casino.bet': [{ text: 'slid {stake} across for {on}', weight: 1 }, { text: 'bet on {on}', weight: 9 }, { text: 'bet $STAKE on {on}', weight: 9 }],
    'casino.loss': [{ text: 'lost {stake} on {on}', weight: 1 }] } } };
  const eb = E.casinoBetLine_(Object.assign({}, bet, { S: eclS }));
  check('373 ECL: only a line naming the stake and the bet draws (no $ slots)', eb === '[Casino-Bet] slid $253 across for Dana Ruiz to have a mishap on UNDOCKED', eb);
  check('373 ECL: the banded pool falls to the bare pool', E.casinoLine_('settled-loss', 'L', Object.assign({}, bet, { S: eclS })) === '[Casino-Loss-L] lost $253 on Dana Ruiz to have a mishap on UNDOCKED');
  check('373 ECL: the same wager picks the same line', E.casinoBetLine_(Object.assign({}, bet, { S: eclS })) === eb);

  // the points over/under settles on the Cycle total
  const feed = [{ popId: 'POP-00099', pointsDelta: 21.82 }, { popId: 'POP-00099', pointsDelta: 13.33 }];
  const ouW = function (side, f) { return E.casinoResolveUndocked_({ marketId: 'points_ou', eventId: 'c106:POP-00099', side: side }, f || feed, 106); };
  check('373 points: over wins on a Cycle total above the line', ouW('over:34.5').status === 'settled-win' && ouW('under:34.5').status === 'settled-loss');
  check('373 points: under wins below the line', ouW('under:35.5').status === 'settled-win' && ouW('over:35.5').status === 'settled-loss');
  check('373 points: a total exactly on the line pushes', ouW('over:35.15').status === 'void-gate' && ouW('over:35.15').reason === 'even');
  check('373 points: a night not read voids, never settles early', ouW('over:10.5', [{ popId: 'POP-00099', pointsDelta: 21 }, { popId: 'POP-00099', pointsDelta: null }]).reason === 'points-unread');
  check('373 points: no flight voids no-flight', ouW('over:10.5', []).reason === 'no-flight');
  check('373 points: a side the house never wrote voids unknown', ouW('over:abc').reason === 'unknown');

  // the house line
  const board = { cycleTotals: { 'POP-A': { 113: 5, 115: 40.1, 116: 36, 117: 30 }, 'POP-B': { 118: 44 }, 'POP-C': { 118: 30 }, 'POP-D': { 118: 39 } },
    cycleUnread: { 'POP-B': {} } };
  check('373 house: the pilot\'s own last three read Cycles from C114, floor + 0.5', E.casinoHouseLine_(board, 'POP-A', 119) === 35.5);
  check('373 house: a new pilot gets the median of the last read Cycle', E.casinoHouseLine_(board, 'POP-NEW', 119) === 39.5);
  check('373 house: unread Cycles are not a baseline', E.casinoHouseLine_({ cycleTotals: { 'POP-B': { 118: 44 } }, cycleUnread: { 'POP-B': { 118: true } } }, 'POP-X', 119) === null);
  check('373 house: this fire\'s own Cycle is never a baseline (its nights may still be airing)', E.casinoHouseLine_({ cycleTotals: { 'POP-B': { 118: 44 } }, cycleUnread: {} }, 'POP-X', 118) === null);
  check('373 house: nothing aired, no line', E.casinoHouseLine_({ cycleTotals: {} }, 'POP-X', 118) === null && E.casinoHouseLine_(undefined, 'POP-X', 118) === null);

  // the season
  check('373 season: Oaks playing, A\'s absent → A\'s off, Oaks in', E.casinoSeasonOf_({ Oaks: 'early-season' }, 'as') === 'off' && E.casinoSeasonOf_({ Oaks: 'early-season' }, 'oaks') === 'in');
  check('373 season: named off-season is off; nothing known is unknown', E.casinoSeasonOf_({ "A's": 'off-season' }, 'as') === 'off' && E.casinoSeasonOf_({}, 'as') === 'unknown' && E.casinoSeasonOf_(undefined, 'oaks') === 'unknown');

  // whole path: an A's slip refunds when the A's are off and the Oaks play; the line lands; the ledger is marked
  const lhRow = slRow.slice();
  const seasonCtx = {
    ledger: { headers: slHeaders, rows: [lhRow], dirty: false },
    ss: { getSheetByName: function (name) {
      if (name === 'Casino_Ledger') return sheet([headers,
        rowFrom({ WagerId: 'w-as', CyclePlaced: 104, POPID: 'POP-TEST-1', MarketFamily: 'sports', MarketId: 'sports:as', EventId: 'next-as', Side: 'win', Stake: 252, Odds: 1.83, Payout: 0, Status: 'open' }),
        rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000 })]);
      return null;
    } },
    rng: function () { return 0.99; },
    summary: { undockedFeedEntries: [], undockedPilots: {}, sportsFeedEntries: [], sportsSeasonByTeam: { Oaks: 'early-season' } }
  };
  const sr = runCasino_(seasonCtx, 105);
  check('373 season: the open A\'s slip comes back this Cycle with its reason', sr.voided === 1 && sr.voidReasons && sr.voidReasons['season-over'] === 1 &&
    (seasonCtx._cells || []).some(function (c) { return c.v === 'void-gate'; }), JSON.stringify(sr));
  check('373 season: the refund is on the bettor\'s record and the ledger is marked', seasonCtx.ledger.dirty === true &&
    / — \[Casino-Void\] the slip came back: the A's season ended before the game; the \$252 on the A's to win their next game was never spent$/.test(String(lhRow[6])), String(lhRow[6]));
  check('373 season: money untouched by a refund', lhRow[4] === 1000);

  // whole path: a sports slip goes on the Oaks while they play; the placement is on the record
  const oaksRow = slRow.slice();
  const oaksCtx = {
    ledger: { headers: slHeaders, rows: [oaksRow], dirty: false },
    ss: { getSheetByName: function (name) { return name === 'Casino_Ledger' ? sheet([headers, rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000 })]) : null; } },
    rng: seq([0, 0.5, 0.5, 0.1]),
    summary: { sportsFeedEntries: [], undockedFeedEntries: [], undockedPilots: {}, sportsSeasonByTeam: { Oaks: 'early-season', "A's": 'off-season' } }
  };
  runCasino_(oaksCtx, 105);
  const oaksSlip = (oaksCtx._appends || []).filter(function (a) { return a.tab === 'Casino_Ledger' && a.row[0] !== 'HOUSE'; }).map(function (a) { return a.row; })[0] || [];
  check('373 Oaks: the slip is on the Oaks', oaksSlip[headers.indexOf('MarketId')] === 'sports:oaks' && oaksSlip[headers.indexOf('EventId')] === 'next-oaks', JSON.stringify(oaksSlip));
  check('373 placed: the bet is on the bettor\'s record the week it is placed', oaksCtx.ledger.dirty === true &&
    new RegExp(' — \\[Casino-Bet\\] put \\$' + oaksSlip[headers.indexOf('Stake')] + ' at the window on the Oaks to win their next game$').test(String(oaksRow[6])), String(oaksRow[6]));
  const noneCtx = Object.assign({}, oaksCtx, { ledger: { headers: slHeaders, rows: [slRow.slice()], dirty: false }, _appends: [], rng: seq([0, 0.5, 0.5, 0.1]),
    summary: { sportsFeedEntries: [], undockedFeedEntries: [], undockedPilots: {}, sportsSeasonByTeam: {} } });
  const nr = runCasino_(noneCtx, 105);
  check('373 season: no team known in season, no sports slip', nr.placed === 0);

  // whole path: a points slip placed at the house line when the board has one
  const ptRow = slRow.slice();
  const ptCtx = {
    ledger: { headers: slHeaders, rows: [ptRow, ['POP-00099', 'Active', 2000, 0, 0, 0, '', 5, '', '', '', '', 'Dana', 'Ruiz', 'Jack London', '4', '', '']], dirty: false },
    ss: { getSheetByName: function (name) { return name === 'Casino_Ledger' ? sheet([headers, rowFrom({ WagerId: 'HOUSE', Status: 'house', HouseFloatAfter: 250000 })]) : null; } },
    // the placing sequence the show-slip test above uses (kindRoll < 0.55, side < 0.5)
    rng: seq([0.0, 0.1, 0.5, 0.5, 0.5, 0.0, 0.1, 0.1, 0.1, 0.1]),
    summary: { undockedFeedEntries: [], undockedPilots: {}, sportsFeedEntries: [], sportsSeasonByTeam: { Oaks: 'early-season' },
      undockedBoard: { cycleTotals: { 'POP-00777': { 119: 38.2 }, 'POP-00778': { 120: 3 } }, cycleUnread: {} },
      undockedNextCast: [{ popId: 'POP-00099', name: 'Dana Ruiz', slot: 'cast-1', targetCycle: 121 }] }
  };
  runCasino_(ptCtx, 120);
  const ptSlip = (ptCtx._appends || []).filter(function (a) { return a.tab === 'Casino_Ledger' && a.row[0] !== 'HOUSE'; }).map(function (a) { return a.row; })[0] || [];
  check('373 points: placed at the house line', ptSlip[headers.indexOf('MarketId')] === 'points_ou' && ptSlip[headers.indexOf('Side')] === 'over:38.5' && ptSlip[headers.indexOf('Odds')] === 1.83, JSON.stringify(ptSlip));
  check('373 points: the bettor\'s line names the pilot and the line', /\[Casino-Bet\] put \$\d+ at the window on Dana Ruiz to score over 38\.5 points on UNDOCKED$/.test(String(ptRow[6])), String(ptRow[6]));
})();

// pipeline.125 E1: the cast from World_Config, a missing dial stops by name, the straddle settles on the scale it was placed on
(function () {
  const c6 = {
    ledger: { headers: drawHeaders, rows: drawRows.map(function (r) { return r.slice(); }).concat([drawRow('POP-00020')]), dirty: false },
    ss: { getSheetByName: function (n) { return n === 'Undocked_Draw' ? sheet([E.UNDOCKED_DRAW_HEADERS.slice()]) : null; } },
    rng: seq([0.11, 0.5, 0.25, 0.9, 0.1, 0.3, 0.7, 0.2, 0.6, 0.4, 0.8]), summary: {}, config: { undockedCastN: 6 }
  };
  E.undockedDrawCast_(c6, 105);
  const slots6 = (c6._appends || []).filter(function (a) { return a.tab === 'Undocked_Draw'; }).map(function (a) { return a.row[3]; });
  // nine eligible (the fixture's eight + POP-00020) fill six cast and three alternates; fewer than nine draws nothing (as before)
  check('125 cast 6: cast-1..6 then alt-1..3', slots6.join() === 'cast-1,cast-2,cast-3,cast-4,cast-5,cast-6,alt-1,alt-2,alt-3', slots6.join());
  check('125 cast 6: six on S', c6.summary.undockedNextCast.length === 6, String(c6.summary.undockedNextCast && c6.summary.undockedNextCast.length));
  let threw = '';
  try {
    E.undockedDrawCast_({ ledger: c6.ledger, ss: c6.ss, rng: seq([0.1]), summary: {}, config: {} }, 105);
  } catch (e) { threw = String(e && e.message); }
  check('125 missing undockedCastN stops by name', /undockedCastN/.test(threw), threw);

  // a points over/under on a K-1 slip: share 3.2 under 8.5 wins; the game score 14.5 would lose
  function slipRes(placed, share, feedsK) {
    const f = [{ popId: 'POP-00099', episodeId: 'k1', pointsDelta: 14.5, pointsShare: share }];
    return E.casinoResolve_({ status: 'open', marketFamily: 'undocked', marketId: 'points_ou', eventId: 'c119:POP-00099',
      side: 'under:8.5', cyclePlaced: placed }, { undocked: f, gamePointsFrom: feedsK }, 119).status;
  }
  check('125 straddle: placed before K settles on the share', slipRes(118, 3.2, 119) === E.CASINO_ST.WIN);
  check('125 straddle: blank share voids, never the game score', slipRes(118, '', 119) === E.CASINO_ST.VOID_GATE);
  check('125 placed at K settles on the game score', slipRes(119, 3.2, 119) === E.CASINO_ST.LOSS);
  check('125 K off settles on PointsDelta as before', slipRes(118, 3.2, 0) === E.CASINO_ST.LOSS);
})();

// engine.391 (builder 2026-12-09, "Fine, court or casino loss"): a settled loss that took most of what the bettor had
// ([Setback]) records a setback fact; a win records none. noteScandalFact_ is the real one, as an Apps Script global.
(function () {
  global.noteScandalFact_ = new Function(require('fs').readFileSync(require('path').resolve(__dirname, '../phase07-evening-media/citizenScandal.js'), 'utf8') + '\nreturn noteScandalFact_;')();
  const run = (side) => {
    const vals = casinoValues.map(r => r.slice());
    vals[1][headers.indexOf('Side')] = side;
    const row = slRow.slice(); row[4] = 50;   // a $40 stake on $50 is most of what there was (bar 5%)
    const ctx = Object.assign({}, ctxLive, { ledger: { headers: slHeaders, rows: [row], dirty: false }, persist: { updates: [] },
      ss: { getSheetByName: n => n === 'Casino_Ledger' ? sheet(vals) : ctxLive.ss.getSheetByName(n) },
      summary: { undockedFeedEntries: undocked, undockedPilots: {}, sportsFeedEntries: [], storyHooks: [] } });
    runCasino_(ctx, 105);
    return { facts: ctx.summary.scandalFacts || {}, life: String(ctx.ledger.rows[0][6]) };
  };
  const lost = run('neg'), won = run('pos');
  check('engine.391: a Setback loss records one setback fact in the slip\'s words', /\[Setback\]/.test(lost.life) &&
    lost.facts['POP-TEST-1'] && lost.facts['POP-TEST-1'].length === 1 && lost.facts['POP-TEST-1'][0].kind === 'setback' &&
    !/\[Setback\]/.test(lost.facts['POP-TEST-1'][0].text), JSON.stringify(lost));
  check('engine.391: a win records no fact', Object.keys(won.facts).length === 0, JSON.stringify(won.facts));
  delete global.noteScandalFact_;
})();

if (failed) { console.error(failed + ' failed'); process.exit(1); }
console.log('casinoLedgerEngine: ok');
