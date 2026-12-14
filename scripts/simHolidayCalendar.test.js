#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const holidays = require('../phase02-world-state/getSimHoliday');
const { deriveDeskCalendar_ } = require('./buildDeskPackets');
const { emitHeader } = require('./buildWorldSummary');

const root = path.resolve(__dirname, '..');
const expected = {
  1: ['NewYear', 'New Year', 'major', 'Downtown', 'celebration'],
  6: ['OpenCourtWeek', 'Open Court Week', 'oakland', null, 'godworld'],
  7: ['Valentine', "Valentine's", 'minor', null, 'romance'],
  12: ['SpringEquinox', 'Spring Equinox', 'minor', null, 'seasonal'],
  15: ['Easter', 'Easter', 'major', null, 'religious'],
  19: ['MothersDay', "Mother's Day", 'minor', null, 'family'],
  25: ['FathersDay', "Father's Day", 'minor', null, 'family'],
  26: ['SummerSolstice', 'Summer Solstice', 'minor', 'Lake Merritt', 'seasonal'],
  27: ['SecondDawn', 'Second Dawn', 'oakland', null, 'godworld'],
  33: ['BackToSchool', 'Back to School', 'minor', null, 'civic'],
  38: ['FallEquinox', 'Fall Equinox', 'minor', null, 'seasonal'],
  44: ['Halloween', 'Halloween', 'major', 'Temescal', 'celebration'],
  47: ['Thanksgiving', 'Thanksgiving', 'major', null, 'family'],
  48: ['CreationDay', 'Creation Day', 'major', 'Oakland', 'godworld'],
  51: ['Holiday', 'Christmas', 'major', null, 'celebration'],
  52: ['NewYearsEve', "New Year's Eve", 'major', 'Downtown', 'celebration']
};

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + name);
}

const context = {
  safeRand_: () => () => 0.5,
  queueCellIntent_: () => {},
  simYearFromCycle_: () => 2026,
  // infrastructure.22: the calendar now opens Simulation_Calendar through requireTab_ (the Apps Script global from
  // utilities/utilityFunctions.js) — same contract here: the sheet, or a throw naming the tab.
  requireTab_: (spreadsheet, name) => { const s = spreadsheet.getSheetByName(name); if (!s) throw new Error('tab "' + name + '" is missing'); return s; }
};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(root, 'phase02-world-state/getSimHoliday.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(root, 'phase01-config/advanceSimulationCalendar.js'), 'utf8'), context);

test('15 exact rows, including existing metadata (Hanukkah dropped 2026-09-30, Second Dawn added 2026-10-02)', () => {
  assert.deepStrictEqual(Object.keys(holidays.SIM_HOLIDAYS).map(Number), Object.keys(expected).map(Number));
  for (const [position, values] of Object.entries(expected)) {
    const row = holidays.SIM_HOLIDAYS[position];
    assert.deepStrictEqual([row.name, row.label, row.priority, row.neighborhood, row.type], values);
  }
});

test('all 52 engine flags and details follow the table', () => {
  for (let position = 1; position <= 52; position++) {
    const row = holidays.SIM_HOLIDAYS[position];
    assert.strictEqual(holidays.getSimHoliday_(position), row ? row.name : 'none');
    const details = holidays.getSimHolidayDetails_(position);
    assert.strictEqual(details.name, row ? row.name : 'none');
    assert.strictEqual(details.label, row ? row.label : 'none');
    assert.strictEqual(details.priority, row ? row.priority : 'none');
    assert.strictEqual(details.neighborhood, row ? row.neighborhood : null);
    assert.strictEqual(details.type, row ? row.type : null);
  }
});

test('13 First Fridays follow the fourth-week cadence and miss kept holidays', () => {
  let count = 0;
  const kept = new Set([1, 7, 15, 19, 25, 27, 44, 47, 48, 51, 52]); // the season markers at 26 and 38 and the low-key Open Court Week at 6 share a First Friday week
  for (let position = 1; position <= 52; position++) {
    const firstFriday = holidays.isFirstFridayCycle_(position);
    assert.strictEqual(firstFriday, position % 4 === 2);
    if (firstFriday) {
      count++;
      assert.strictEqual(kept.has(position), false);
    }
  }
  assert.strictEqual(count, 13);
});

test('calendar writer and desk context agree at all 52 positions', () => {
  for (let position = 1; position <= 52; position++) {
    const cycle = 104 + position;
    const summary = {};
    context.advanceSimulationCalendar_({
      ss: { getSheetByName: () => ({}) },
      config: { cycleCount: cycle },
      summary
    });
    const row = [summary.godWorldYear, summary.simMonth, summary.cycleInMonth, summary.season, summary.holiday];
    const desk = deriveDeskCalendar_(cycle, row);
    assert.strictEqual(summary.holiday, expected[position] ? expected[position][0] : 'none');
    assert.strictEqual(summary.holidayLabel, expected[position] ? expected[position][1] : 'none');
    assert.strictEqual(summary.isFirstFriday, desk.isFirstFriday);
    assert.strictEqual(summary.isCreationDay, desk.isCreationDay);
    assert.strictEqual(desk.holiday.name, summary.holidayLabel);
    assert.strictEqual(desk.cycleRef, summary.cycleRef);
    assert.strictEqual(Object.hasOwn(desk, 'month'), false);
  }
});

test('Christmas keeps its engine flag and prints its label', () => {
  const details = holidays.getSimHolidayDetails_(51);
  assert.strictEqual(details.name, 'Holiday');
  assert.strictEqual(details.label, 'Christmas');
  const desk = deriveDeskCalendar_(51, [1, 12, 3, 'Winter', 'Holiday']);
  assert.strictEqual(desk.holiday.name, 'Christmas');
  const header = emitHeader(51, {}, [[1, 12, 3, 'Winter', 'Holiday']], []);
  assert(header.some(line => line.includes('Y1C51, Winter, holiday=Christmas')));
});

test('deleted helpers are absent from the Apps Script global', () => {
  for (const name of ['isCreationDay_', 'getCreationDayAnniversary_', 'getMonthFromCycle_', 'getSimMonthFromCycle_', 'getHolidayPriority_']) {
    assert.strictEqual(context[name], undefined, name);
  }
});

test('missing calendar data fails loudly; a pre-wave-1 flag prints as written with a warning', () => {
  assert.throws(() => deriveDeskCalendar_(1, null), /Simulation_Calendar/);
  const warn = console.warn; const warned = []; console.warn = m => warned.push(m);
  try {
    assert.strictEqual(deriveDeskCalendar_(6, [3, 2, 1, 'Winter', 'BlackHistoryMonth']).holiday.name, 'BlackHistoryMonth');
    assert.strictEqual(deriveDeskCalendar_(6, [3, 2, 1, 'Winter', 'BlackHistoryMonth'], 'NewYear').holiday.name, 'New Year');
  } finally { console.warn = warn; }
  assert(warned.length >= 1 && /pre-wave-1/.test(warned[0]));
});

test('rendered packet calendar lines carry no English month', () => {
  const rows = [];
  const packetSheet = {
    getLastRow: () => rows.length + 1,
    getRange: () => ({ setValues: values => rows.push(...values) })
  };
  const ss = { getSheetByName: name => name === 'Cycle_Packet' ? packetSheet : null };
  const packetContext = {
    Logger: { log: () => {} },
    inWorldStamp_: () => 'C_SYNTHETIC',
    requireTab_: (spreadsheet, name) => {
      assert.strictEqual(name, 'Cycle_Packet');
      return spreadsheet.getSheetByName(name);
    }
  };
  vm.createContext(packetContext);
  vm.runInContext(fs.readFileSync(path.join(root, 'phase10-persistence/buildCyclePacket.js'), 'utf8'), packetContext);
  packetContext.persistHospitalLedger_ = () => null;
  packetContext.persistJudicialLedger_ = () => null;

  for (let position = 1; position <= 52; position++) {
    const holiday = holidays.getSimHolidayDetails_(position);
    const summary = {};
    context.advanceSimulationCalendar_({
      ss: { getSheetByName: () => ({}) },
      config: { cycleCount: 104 + position },
      summary
    });
    packetContext.buildCyclePacket_({ ss, summary });
    const packet = rows[rows.length - 1][2];
    const calendar = packet.split('--- CALENDAR ---\n')[1].split('\n\n')[0];
    assert(calendar, 'calendar missing at position ' + position);
    assert(!/\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(calendar),
      'English month in calendar at position ' + position + ': ' + calendar);
    assert(calendar.includes('Holiday: ' + (holiday.name === 'none' ? 'none' : holiday.label)),
      'holiday label missing at position ' + position);
  }
});

test('a throwing ledger writer never costs the packet (engine.254 Task 8 R1-4)', () => {
  const rows = [];
  const packetSheet = { getLastRow: () => rows.length + 1, getRange: () => ({ setValues: values => rows.push(...values) }) };
  const ss = { getSheetByName: name => name === 'Cycle_Packet' ? packetSheet : null };
  const logged = [];
  const packetContext = {
    Logger: { log: () => {} },
    inWorldStamp_: () => 'C_SYNTHETIC',
    requireTab_: (spreadsheet, name) => spreadsheet.getSheetByName(name),
    logEngineError_: (ctx, phase, err) => logged.push(phase + ':' + err.message)
  };
  vm.createContext(packetContext);
  vm.runInContext(fs.readFileSync(path.join(root, 'phase10-persistence/buildCyclePacket.js'), 'utf8'), packetContext);
  packetContext.persistHospitalLedger_ = () => { throw new Error('hospital boom'); };
  packetContext.persistJudicialLedger_ = () => { throw new Error('judicial boom'); };
  const summary = {};
  context.advanceSimulationCalendar_({ ss: { getSheetByName: () => ({}) }, config: { cycleCount: 110 }, summary });
  packetContext.buildCyclePacket_({ ss, summary });
  assert.strictEqual(rows.length, 1, 'packet row still written');
  assert.strictEqual(JSON.stringify(summary.careJusticeWriteStatus), JSON.stringify({ hospital: 'failed', judicial: 'failed' })); // VM realm: compare by value
  assert.deepStrictEqual(logged, ['Phase10-HospitalLedger:hospital boom', 'Phase10-JudicialLedger:judicial boom']);
});

test('Open Court Week: position 6, the city\'s-own tier, citywide, on a First Friday week; C110 and C162', () => {
  const details = holidays.getSimHolidayDetails_(6);
  assert.deepStrictEqual([details.name, details.label, details.priority, details.neighborhood, details.type],
    ['OpenCourtWeek', 'Open Court Week', 'oakland', null, 'godworld']);
  assert.strictEqual(holidays.isFirstFridayCycle_(6), true);
  for (const c of [110, 162]) assert.strictEqual(holidays.getSimHoliday_(((c - 1) % 52) + 1), 'OpenCourtWeek');
});
test('Second Dawn: position 27, the city\'s-own tier, citywide, label in the packet and never the flag', () => {
  const details = holidays.getSimHolidayDetails_(27);
  assert.deepStrictEqual([details.name, details.label, details.priority, details.neighborhood], ['SecondDawn', 'Second Dawn', 'oakland', null]);
  assert.strictEqual(holidays.isFirstFridayCycle_(27), false);
  assert.strictEqual(holidays.getSimHoliday_(28), 'none');
  // C131 is the first live Cycle at position 27
  const summary = {};
  context.advanceSimulationCalendar_({ ss: { getSheetByName: () => ({}) }, config: { cycleCount: 131 }, summary });
  assert.deepStrictEqual([summary.cycleOfYear, summary.holiday, summary.holidayLabel, summary.holidayPriority, summary.holidayNeighborhood, summary.isCreationDay],
    [27, 'SecondDawn', 'Second Dawn', 'oakland', null, false]);
  const rows = [];
  const packetSheet = { getLastRow: () => rows.length + 1, getRange: () => ({ setValues: values => rows.push(...values) }) };
  const ss = { getSheetByName: name => name === 'Cycle_Packet' ? packetSheet : null };
  const packetContext = { Logger: { log: () => {} }, inWorldStamp_: () => 'C_SYNTHETIC', requireTab_: (spreadsheet, name) => spreadsheet.getSheetByName(name) };
  vm.createContext(packetContext);
  vm.runInContext(fs.readFileSync(path.join(root, 'phase10-persistence/buildCyclePacket.js'), 'utf8'), packetContext);
  packetContext.persistHospitalLedger_ = () => null;
  packetContext.persistJudicialLedger_ = () => null;
  packetContext.buildCyclePacket_({ ss, summary });
  const packet = rows[0][2];
  assert(/^Holiday: Second Dawn \[oakland\]$/m.test(packet), 'packet holiday line: label, tier, no hood');
  assert(!/SecondDawn/.test(packet), 'flag leaked into the packet');
  const desk = deriveDeskCalendar_(131, [summary.godWorldYear, summary.simMonth, summary.cycleInMonth, summary.season, summary.holiday]);
  assert.strictEqual(desk.holiday.name, 'Second Dawn');
  const header = emitHeader(131, {}, [[summary.godWorldYear, summary.simMonth, summary.cycleInMonth, summary.season, summary.holiday]], []);
  assert(header.some(line => line.includes('Y3C27') && line.includes('holiday=Second Dawn')), 'world summary calendar line');
});

test('no engine line builds prose from the bare holiday flag (source rule, every engine file)', () => {
  // The flag is a machine key. Prose that reaches a sheet, a packet or a life line reads S.holidayLabel.
  // Allowed: `holiday:<flag>` tags, log lines, thrown messages, and the named machine keys below.
  const bare = /(["'`]\s*\+\s*(?:S\.|s\.|cal\.|cc\.|calendarContext\.|originalSeed\.)?holiday\b(?![A-Za-z:]))|(\b(?:S\.|s\.|cal\.|cc\.)?holiday\s*\+\s*["'`])/;
  const allowed = [
    /holiday:["']\s*\+\s*holiday/,                 // event tags
    /Logger\.log|throw new Error/,                 // logs and errors
    /^\s*' \| (Holiday|Calendar): ' \+/,           // continuation lines of two Logger.log calls (v3DomainWriter, v3Integration)
    /'- Holiday: ' \+ cal\.holiday/,               // mediaRoomIntake log summary
    /holiday \+ '-travel'/,                        // migration factor key
    /differences\.push\('Holiday: '/               // cycleModes replay diagnostic
  ];
  const offenders = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const rel = dir + '/' + entry.name;
      if (entry.isDirectory()) { walk(rel); continue; }
      if (!/\.js$/.test(entry.name) || /\.test\.js$/.test(entry.name)) continue;
      fs.readFileSync(path.join(root, rel), 'utf8').split('\n').forEach((line, i) => {
        if (!bare.test(line) || /^\s*(\/\/|\*)/.test(line)) return;
        if (allowed.some(rule => rule.test(line))) return;
        offenders.push(rel + ':' + (i + 1) + ' ' + line.trim().slice(0, 90));
      });
    }
  };
  fs.readdirSync(root).filter(d => /^phase\d\d-/.test(d)).concat(['utilities']).forEach(walk);
  assert.deepStrictEqual(offenders, []);
  // the rule bites: the pre-fix line shapes are caught
  for (const was of ["reasons.push('Oakland holiday (' + holiday + ')');", "holiday + ' observance citywide.'", 'specialProgramming = holiday + " programming";', "{ description: cal.holiday + ' shopping surge' }"]) {
    assert(bare.test(was) && !allowed.some(rule => rule.test(was)), 'rule misses: ' + was);
  }
});

test('the cycle-weight reason names Second Dawn by its label (runtime)', () => {
  const sb = { Logger: { log: () => {} }, safeRand_: () => () => 0.5,
    ctx: { config: { cycleCount: 131 }, ss: { getSheetByName: () => null }, writeIntents: [],
      summary: { cycleId: 131, season: 'Summer', month: 7, holiday: 'SecondDawn', holidayLabel: 'Second Dawn', holidayPriority: 'oakland',
        sportsSeason: 'off-season', worldEvents: [], citizenEvents: [], eventArcs: [], storySeeds: [], cityDynamics: { sentiment: 0.1 }, weather: { impact: 1 } } } };
  vm.createContext(sb);
  for (const rel of ['utilities/sportsWeekRecord.js', 'phase06-analysis/applyShockMonitor.js', 'phase09-digest/applyCycleWeight.js']) vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sb, { filename: rel });
  vm.runInContext('applyCycleWeight_(ctx)', sb);
  const reason = String(sb.ctx.summary.cycleWeightReason || '');
  assert(reason.includes('Oakland holiday (Second Dawn)'), 'reason: ' + reason);
  assert(!/SecondDawn/.test(reason), 'flag in reason: ' + reason);
});

test('hook, civic-load factor and evening programming print the label (runtime)', () => {
  const mk = () => { const sb = { Logger: { log: () => {} }, Utilities: { getUuid: () => 'u-xxxxxxxx' }, safeRand_: () => () => 0.5, console }; vm.createContext(sb);
    vm.runInContext(fs.readFileSync(path.join(root, 'utilities/sportsWeekRecord.js'), 'utf8'), sb);   // engine.281 (a): sportsRung_
    return sb; };
  const load = (sb, rel) => vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sb, { filename: rel });
  const summary = (flag, label, priority) => ({ absoluteCycle: 155, cycleOfYear: 51, cycleId: 155, holiday: flag, holidayLabel: label, holidayPriority: priority,
    season: 'Winter', sportsSeason: 'off-season', storyHooks: [], eventArcs: [], worldEvents: [], citizenEvents: [], cityDynamics: { sentiment: 0.1 }, weather: { impact: 1, type: 'clear' } });
  const text = hooks => hooks.map(h => String(h.text || h.description || h.hookText || '')).join('\n');

  const hookSb = mk();
  for (const rel of ['utilities/rosterLookup.js', 'phase06-analysis/applyShockMonitor.js', 'phase07-evening-media/storyHook.js']) load(hookSb, rel);
  const xmas = { config: { cycleCount: 155 }, summary: summary('Holiday', 'Christmas', 'major') };
  hookSb.storyHookEngine_(xmas);
  assert(/Christmas observance citywide/.test(text(xmas.summary.storyHooks)), 'major hook: ' + text(xmas.summary.storyHooks).slice(0, 200));
  assert(!/Holiday observance/.test(text(xmas.summary.storyHooks)));
  const dawn = { config: { cycleCount: 131 }, summary: summary('SecondDawn', 'Second Dawn', 'oakland') };
  hookSb.storyHookEngine_(dawn);
  assert(/Second Dawn: the week the city found its voice/.test(text(dawn.summary.storyHooks)), 'Second Dawn hook missing');
  assert(!/SecondDawn/.test(text(dawn.summary.storyHooks)), 'flag in a hook');
  const plain = { config: { cycleCount: 132 }, summary: summary('none', 'none', 'none') };
  hookSb.storyHookEngine_(plain);
  assert(!/Second Dawn/.test(text(plain.summary.storyHooks)), 'Second Dawn hook on a plain week');

  const civicSb = mk();
  for (const rel of ['phase06-analysis/applyShockMonitor.js', 'phase06-analysis/applyCivicLoadIndicator.js']) load(civicSb, rel);
  const nye = { config: { cycleCount: 156 }, ss: { getSheetByName: () => null }, summary: summary('NewYearsEve', "New Year's Eve", 'major') };
  civicSb.applyCivicLoadIndicator_(nye);
  assert(nye.summary.civicLoadFactors.includes("New Year's Eve public load"), 'civic factors: ' + JSON.stringify(nye.summary.civicLoadFactors));

  const mediaSb = mk();
  load(mediaSb, 'phase07-evening-media/buildEveningMedia.js');
  const eve = { config: { cycleCount: 155 }, rng: () => 0.5, ss: { getSheetByName: () => null }, summary: summary('Holiday', 'Christmas', 'major') };
  mediaSb.buildEveningMedia_(eve);
  assert.strictEqual(eve.summary.eveningMedia.specialProgramming, 'Christmas programming');
});

// ── engine.387 (builder 2026-12-09: "Quiet holidays"): each quiet day draws from its own list ──
const QUIET = { 6: 'OpenCourtWeek', 27: 'SecondDawn', 12: 'SpringEquinox', 26: 'SummerSolstice', 38: 'FallEquinox', 33: 'BackToSchool' };
function cityBox() {
  const sb = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error, isFinite, isNaN, parseFloat, parseInt,
    safeRand_: ctx => ctx.rng, recordRipple_: () => true };
  vm.createContext(sb);
  for (const rel of ['utilities/sportsWeekRecord.js', 'phase01-config/canonNeighborhoodLoader.js', 'phase04-events/buildCityEvents.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, rel), 'utf8'), sb, { filename: rel });
  }
  return sb;
}
function cityNight(sb, position, rng, over) {
  const row = holidays.SIM_HOLIDAYS[position];
  const S = Object.assign({ cycleId: 120, absoluteCycle: 120, season: 'Spring', weather: { type: 'clear', impact: 1 }, weatherMood: { perfectWeather: true },
    worldEvents: [], cityDynamics: { sentiment: 0, publicSpaces: 1, culturalActivity: 1, communityEngagement: 1, nightlife: 1 }, economicMood: 50,
    holiday: row ? row.name : 'none', holidayPriority: row ? row.priority : 'none', isFirstFriday: holidays.isFirstFridayCycle_(position),
    isCreationDay: false, sportsWeek: {}, neighborhoodDynamics: {} }, over || {});
  const ctx = { rng, config: {}, ss: { getSheetByName: () => null }, summary: S };
  sb.buildCityEvents_(ctx);
  return ctx.summary;
}
function mulberry32(seed) {
  return function () { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const tagsOf = S => [].concat(...S.cityEventDetails.map(e => e.tags || []));
const SEASONAL = t => t === 'source:season' || t === 'weather:clear' || t === 'mood:perfect';

test('engine.387: each quiet holiday draws from its own list (pinned rng), and no season / clear / perfect event on any draw', () => {
  const sb = cityBox();
  for (const [position, name] of Object.entries(QUIET)) {
    const pinned = cityNight(sb, Number(position), () => 0);
    assert(pinned.cityEventDetails.some(e => (e.tags || []).includes('pool:' + name) && (e.tags || []).includes('source:holiday')), name + ': ' + JSON.stringify(pinned.cityEvents));
    for (let seed = 1; seed <= 40; seed++) {
      const S = cityNight(sb, Number(position), mulberry32(seed * 101 + Number(position)));
      assert(!tagsOf(S).some(SEASONAL), name + ' drew a season / clear / perfect event: ' + JSON.stringify(S.cityEventDetails.filter(e => e.tags.some(SEASONAL)).map(e => e.name)));
    }
  }
});

test('engine.387: the six lists hold the 68 checked names, each hood on Neighborhood_Map, the oakland days at weight 2', () => {
  const sb = cityBox();
  const lists = sb.QUIET_HOLIDAY_EVENTS;
  assert.deepStrictEqual(Object.keys(lists).sort(), Object.values(QUIET).sort());
  const all = [].concat(...Object.values(lists));
  assert.strictEqual(all.length, 68);
  assert.strictEqual(new Set(all.map(e => e.name)).size, 68, 'a repeated title');
  const hoods = new Set(fs.readFileSync(path.join(root, 'output/beats/Neighborhood_Map.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l).Neighborhood));
  const off = all.filter(e => !hoods.has(e.neighborhood));
  assert.deepStrictEqual(off, [], 'hoods off the map');
  for (const trimmed of ['Dimond Voice Quilt', 'Dimond Pie Contest', 'Rockridge Herb Swap', 'Laurel Rain-Barrel Painting']) {
    assert(all.some(e => e.name === trimmed), 'trimmed form missing: ' + trimmed);
  }
  // the weight convention, read off the pool the draw sees: an event's weight is its list's
  for (const [position, name] of Object.entries(QUIET)) {
    const S = cityNight(sb, Number(position), () => 0);
    const own = S.cityEventDetails.filter(e => e.tags.includes('pool:' + name));
    const want = holidays.SIM_HOLIDAYS[position].priority === 'oakland' ? 2 : 1;
    assert(own.length && own.every(e => e.weight === want), name + ' weight ' + JSON.stringify(own.map(e => e.weight)));
  }
});

test('engine.387: a quiet holiday on a First Friday (6, 26, 38) draws its first event from its own list; the carry keeps source:firstFriday', () => {
  const sb = cityBox();
  global.Logger = global.Logger || { log() {} };
  global.playedClubPhase_ = require('../utilities/sportsWeekRecord.js').playedClubPhase_;
  const { snapshotEveningForCarryForward_ } = require('../phase09-digest/finalizeCycleState.js');
  for (const position of [6, 26, 38]) {
    const name = QUIET[position];
    assert(holidays.isFirstFridayCycle_(position), position + ' is a First Friday');
    // 0.999 takes the pool's last entries (First Friday's, weight 3, added after the holiday's): without the reserved
    // draw the first event would be a First Friday one
    const S = cityNight(sb, position, () => 0.999);
    assert(S.cityEventDetails[0].tags.includes('pool:' + name), name + ' first: ' + JSON.stringify(S.cityEventDetails[0]));
    assert(S.cityEventDetails.slice(1).some(e => e.tags.includes('source:firstFriday')), name + ': no First Friday event drawn');
    for (let seed = 1; seed <= 30; seed++) {
      const R = cityNight(sb, position, mulberry32(seed * 7 + position));
      assert(R.cityEventDetails[0].tags.includes('pool:' + name), name + ' seed ' + seed + ' first: ' + R.cityEventDetails[0].name);
    }
    const ctx = { summary: Object.assign(S, { nightlife: { vibe: 'art-scene', spotDetails: [] }, eveningFood: {}, famousSightings: [] }) };
    snapshotEveningForCarryForward_(ctx);
    const carried = ctx.summary.eveningSnapshot.cityEvents;
    assert(carried[0].tags[0] === 'source:holiday' && carried[0].tags[1] === 'pool:' + name, JSON.stringify(carried[0]));
    const ff = carried.filter(e => S.cityEventDetails.find(d => d.name === e.name).tags.includes('source:firstFriday'));
    assert(ff.length && ff.every(e => e.tags[0] === 'source:firstFriday'), 'carried First Friday tags: ' + JSON.stringify(carried));
  }
});

test('engine.387: a quiet holiday given an empty list is not a thinner week — season, clear and perfect pools run', () => {
  const sb = cityBox();
  sb.QUIET_HOLIDAY_EVENTS.SpringEquinox = [];
  const seen = new Set();
  let minCount = Infinity;
  for (let seed = 1; seed <= 60; seed++) {
    const S = cityNight(sb, 12, mulberry32(seed * 13));
    tagsOf(S).forEach(t => seen.add(t));
    minCount = Math.min(minCount, S.cityEventDetails.length);
    assert(!tagsOf(S).includes('pool:SpringEquinox'));
  }
  assert(seen.has('source:season') && seen.has('weather:clear') && seen.has('mood:perfect'), JSON.stringify([...seen]));
  const sbNone = cityBox();
  let noneFloor = Infinity;
  for (let seed = 1; seed <= 60; seed++) noneFloor = Math.min(noneFloor, cityNight(sbNone, 13, mulberry32(seed * 13)).cityEventDetails.length);
  assert(minCount >= noneFloor && noneFloor === 3, minCount + ' vs a none week\'s ' + noneFloor);
  // the named holidays that had lists before keep the season pool out
  for (const position of [7, 15, 19, 25, 44, 47, 51, 52, 1]) {
    for (let seed = 1; seed <= 10; seed++) {
      const S = cityNight(cityBox(), position, mulberry32(seed * 3 + position));
      assert(!tagsOf(S).some(SEASONAL), holidays.SIM_HOLIDAYS[position].name + ' drew a season / clear / perfect event');
    }
  }
});

console.log(passed + ' tests passed');
