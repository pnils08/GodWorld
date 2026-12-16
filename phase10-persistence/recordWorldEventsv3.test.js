/**
 * recordWorldEventsv3.test.js — engine.385. Node-only.
 * Run: node phase10-persistence/recordWorldEventsv3.test.js
 * Loads recordWorldEventsv3.js and updateTransitMetrics.js in one shared scope (as Apps Script does).
 */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
let passed = 0, failed = 0;
function assert(name, ok, extra) { if (ok) passed++; else { failed++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); } }

function load(draws) {
  const appended = [];
  const sb = {
    Logger: { log: () => {} },
    safeRand_: (ctx) => () => { draws.n++; return 0.5; },
    requireTab_: () => ({}),
    getCoreSimNeighborhoods_: () => ['Temescal', 'Fruitvale', 'Downtown', 'Laurel'],
    inWorldStamp_: () => 'C121 Mon',
    queueBatchAppendIntent_: (ctx, tab, rows) => appended.push({ tab, rows }),
    initializePersistContext_: () => {},
    SHEET_NAMES: undefined
  };
  vm.createContext(sb);
  for (const f of ['phase10-persistence/recordWorldEventsv3.js', 'phase02-world-state/updateTransitMetrics.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), sb, { filename: f });
  }
  return { sb, appended };
}

// ── Task 1 + 2: the row carries the producer's word; a texture line keeps no hood; the draw is still made ──
{
  const draws = { n: 0 };
  const { sb, appended } = load(draws);
  const events = [
    { domain: 'GENERAL', subdomain: 'texture', description: 'earthquake rumble', severity: 'low' },
    { domain: 'SPORTS', subdomain: 'texture', description: 'fan celebration spillover', severity: 'low' },
    { domain: 'INFRASTRUCTURE', subdomain: 'crisis-spike', description: 'Medium-severity public-works spike in Temescal', severity: 'medium', neighborhood: 'Temescal' },
    { domain: 'BUSINESS', subdomain: 'business-closure', description: 'X is closing in Laurel', severity: 'medium', neighborhood: 'Laurel' },
    { domain: 'BUSINESS', subdomain: 'port-episode', description: 'Port of Oakland: shipping slowdown', severity: 'high', neighborhood: 'Jack London' },
    { domain: 'FAITH', subtype: 'holy_day', description: 'St. X marks a holy day', severity: 'low', neighborhood: 'Fruitvale' },
    { domain: 'HEALTH', description: 'clinic line', severity: 'low' } // no producer word, no hood
  ];
  sb.recordWorldEventsv3_({ ss: {}, config: { cycleCount: 121 }, summary: { cycleId: 121, worldEvents: events } });
  const rows = appended[0].rows;
  const type = r => r[3], hood = r => r[6];
  assert('texture typed texture', type(rows[0]) === 'texture' && type(rows[1]) === 'texture', rows.map(type).join(','));
  assert('spike / closure / port keep their word', type(rows[2]) === 'crisis-spike' && type(rows[3]) === 'business-closure' && type(rows[4]) === 'port-episode');
  assert('faith subtype on the row', type(rows[5]) === 'holy_day');
  assert('no word -> the domain switch', type(rows[6]) === 'health-event');
  assert('texture rows keep a blank hood', hood(rows[0]) === '' && hood(rows[1]) === '');
  assert('hooded rows keep their hood', hood(rows[2]) === 'Temescal' && hood(rows[5]) === 'Fruitvale');
  assert('a hoodless non-texture event still gets the canon roll', hood(rows[6]) === 'Downtown', hood(rows[6]));
  assert('draws unchanged: one per hoodless event (3)', draws.n === 3, String(draws.n));
}

// ── Task 3: transit skips faith copies and texture lines from the previous Cycle ──
{
  const { sb } = load({ n: 0 });
  const header = ['Timestamp', 'Cycle', 'EventDescription', 'EventType', 'Domain', 'Severity', 'Neighborhood'];
  const data = [header,
    ['t', 120, 'St. X service', 'regular_service', 'FAITH', 'low', 'Fruitvale'],
    ['t', 120, 'old faith copy', 'misc-event', 'FAITH', 'low', 'Fruitvale'],
    ['t', 120, 'fan celebration spillover', 'texture', 'SPORTS', 'low', ''],
    ['t', 120, 'spike', 'crisis-spike', 'INFRASTRUCTURE', 'medium', 'Temescal'],
    ['t', 120, 'old texture (pre-385 row)', 'misc-event', 'GENERAL', 'low', 'Grand Lake'],
    ['t', 119, 'last week', 'crisis-spike', 'HEALTH', 'high', 'Laurel']
  ];
  const sheet = { getLastRow: () => data.length, getDataRange: () => ({ getValues: () => data }) };
  const ctx = { ss: { getSheetByName: () => sheet } };
  const ev = sb.loadPreviousCycleEvents_(ctx, 121);
  assert('faith and texture skipped; a pre-385 misc row still read', ev.length === 2 && ev[0].neighborhood === 'Temescal' && ev[1].neighborhood === 'Grand Lake', JSON.stringify(ev));
  const sum = sb.summarizePrevCycleEvents_(ev);
  assert('tally and major from the real events only', sum.byHood.Temescal === 1 && !sum.byHood.Fruitvale && sum.major === 1, JSON.stringify(sum));
}

// ── Task 4: the office packet reads EventDescription ──
{
  const src = fs.readFileSync(path.join(__dirname, '..', 'scripts/buildCivicVoicePackets.js'), 'utf8');
  assert('both packet sites read EventDescription first', (src.match(/description: e\.EventDescription \|\| e\.Description \|\| e\.EventText \|\| ''/g) || []).length === 2);
  assert('the six city-wide office maps carry the sentence', (src.match(/severity: e\.Severity, neighborhood: e\.Neighborhood,\n\s+description: e\.EventDescription \|\| ''/g) || []).length === 6);
}

console.log('recordWorldEventsv3.test: ' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
