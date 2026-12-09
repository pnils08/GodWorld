#!/usr/bin/env node
'use strict';

/**
 * engine.387 Task 6 — UNDOCKED on TV (builder 2026-12-09: "UNDOCKED on TV").
 * In a Cycle the show airs (an Undocked_Feed row at TargetCycle, read by the real loadUndockedFeed_; a blank Holder
 * still airs it), the real buildEveningMedia_ puts UNDOCKED first on the TV slate, and the real
 * snapshotEveningForCarryForward_ carries it inside its three titles. World_Config eveningUndockedOnTv 0 leaves the
 * slate as it was. With no row, the slate is unchanged (scripts/sportsPlayedPhase.test.js also pins the whole
 * evening media output, show-free, against the code before engine.387).
 * Run: node scripts/eveningSlate.test.js
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0, failed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { failed++; console.log('  FAIL ' + name + (detail ? ' — ' + detail : '')); }
}

global.Logger = { log() {} };
global.playedClubPhase_ = require('../utilities/sportsWeekRecord.js').playedClubPhase_;
const { snapshotEveningForCarryForward_ } = require('../phase09-digest/finalizeCycleState.js');
const loadUndockedFeed_ = new Function(read('phase02-world-state/loadEventContentLedger.js') + '\nreturn loadUndockedFeed_;')();

const FEED_HDR = ['TargetCycle', 'Cycle', 'EventType', 'POPID', 'Holder', 'EpisodeId', 'CreditsDelta', 'Systems', 'CombatEvents', 'MishapCount', 'Magnitude', 'Flags'];
const ep = (target, pop, holder) => [target, target - 1, 'undocked-episode', pop, holder || '', 'ep-' + pop + '-' + target, 10, '', '', '', '', ''];
function aired(rows) {
  const ctx = { config: { cycleCount: 120, undockedGamePointsFrom: 0 }, summary: { cycle: 120 },
    ss: { getSheetByName: n => n === 'Undocked_Feed' ? { getDataRange: () => ({ getValues: () => [FEED_HDR].concat(rows) }) } : null } };
  loadUndockedFeed_(ctx);
  return ctx.summary.undockedFeedEntries;
}

function media(entries, cfg, over) {
  const sb = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number, Date, RegExp, Error, isFinite, isNaN, parseFloat, parseInt,
    safeRand_: ctx => ctx.rng };
  vm.createContext(sb);
  ['utilities/sportsWeekRecord.js', 'utilities/utilityFunctions.js', 'phase07-evening-media/buildEveningMedia.js'].forEach(f => vm.runInContext(read(f), sb, { filename: f }));
  let i = 0;
  const S = Object.assign({ cycleId: 120, season: 'Fall', weather: { type: 'clear', impact: 1 }, weatherMood: {}, worldEvents: [],
    cityDynamics: { sentiment: 0, culturalActivity: 1, communityEngagement: 1 }, economicMood: 50, holiday: 'none', holidayPriority: 'none',
    isFirstFriday: false, isCreationDay: false, sportsSeason: 'off-season', sportsWeek: {}, eveningSports: 'Oakland Sports Tonight',
    streamingTrend: 'documentary run', nightlife: { vibe: 'steady', spotDetails: [] }, eveningFood: {}, famousSightings: [] }, over || {});
  if (entries !== undefined) S.undockedFeedEntries = entries;
  const ctx = { rng: () => ((++i * 0.37) % 1), config: cfg === undefined ? { eveningUndockedOnTv: 1 } : cfg, summary: S };
  sb.buildEveningMedia_(ctx);
  snapshotEveningForCarryForward_(ctx);
  return { tv: ctx.summary.eveningMedia.tv, carried: ctx.summary.eveningSnapshot.tv, media: ctx.summary.eveningMedia };
}

console.log('1. a Cycle the show airs');
{
  const entries = aired([ep(119, 'POP-P1', 'Old Pilot'), ep(120, 'POP-P1', 'Ada Pilot')]);
  check('the real loader reads this Cycle\'s row (fixture sanity)', entries.length === 1 && entries[0].holder === 'Ada Pilot');
  const m = media(entries);
  check('UNDOCKED leads the slate (tv[0])', m.tv[0] === 'UNDOCKED', JSON.stringify(m.tv));
  check('the snapshot carries it first, inside its three titles', m.carried[0] === 'UNDOCKED' && m.carried.length <= 3, JSON.stringify(m.carried));
  check('Riley_Digest EveningMedia (the eveningMedia JSON) lists it first', JSON.parse(JSON.stringify(m.media)).tv[0] === 'UNDOCKED');
  check('it appears once', m.tv.filter(t => t === 'UNDOCKED').length === 1);
}

console.log('2. a blank Holder still airs the show');
{
  const entries = aired([ep(120, 'POP-P9', '')]);
  check('the row loads with a blank holder (fixture sanity)', entries.length === 1 && entries[0].holder === '');
  const m = media(entries);
  check('UNDOCKED leads the slate and the carry', m.tv[0] === 'UNDOCKED' && m.carried[0] === 'UNDOCKED', JSON.stringify(m.carried));
}

console.log('3. no show this Cycle, or the dial at 0: the slate as it was');
{
  const none = media(aired([ep(119, 'POP-P1', 'Old Pilot'), ep(121, 'POP-P2', 'Next Pilot')]));
  const absent = media(undefined, {});
  const off = media(aired([ep(120, 'POP-P1', 'Ada Pilot')]), { eveningUndockedOnTv: 0 });
  check('rows for other Cycles only: no UNDOCKED, and the slate equals a Cycle with no feed at all', none.tv.indexOf('UNDOCKED') < 0 && JSON.stringify(none.tv) === JSON.stringify(absent.tv), JSON.stringify(none.tv));
  check('eveningUndockedOnTv 0 with the show airing: the slate equals a Cycle with no show', JSON.stringify(off.tv) === JSON.stringify(absent.tv) && JSON.stringify(off.carried) === JSON.stringify(absent.carried));
  check('no show, no dial on World_Config: no read, no throw', Array.isArray(absent.tv));
}

console.log('4. a busy night: the show pushes the former third title out of the carry');
{
  const busy = { holiday: 'Halloween', holidayPriority: 'major', isFirstFriday: true, cityDynamics: { sentiment: 0, culturalActivity: 1.5, communityEngagement: 1 } };
  const before = media(undefined, {}, busy);
  const after = media(aired([ep(120, 'POP-P1', 'Ada Pilot')]), undefined, busy);
  check('the fixture is a night with more than three titles', before.tv.length > 3, JSON.stringify(before.tv));
  check('the carry is UNDOCKED then the first two titles it had', JSON.stringify(after.carried) === JSON.stringify(['UNDOCKED'].concat(before.carried.slice(0, 2))), JSON.stringify([before.carried, after.carried]));
}

console.log('5. the dial is read only in a Cycle the show airs, and stops by name');
{
  let msg = '';
  try { media(aired([ep(120, 'POP-P1', 'Ada Pilot')]), {}); } catch (e) { msg = e.message; }
  check('the show airing and no eveningUndockedOnTv: throws by name', /eveningUndockedOnTv/.test(msg) && /ensureEngine387Config_/.test(msg), msg);
  let msg2 = '';
  try { media(aired([ep(120, 'POP-P1', 'Ada Pilot')]), { eveningUndockedOnTv: 2 }); } catch (e) { msg2 = e.message; }
  check('a value other than 0 / 1 throws', /eveningUndockedOnTv/.test(msg2));
  check('a sheet string "1" reads as on', media(aired([ep(120, 'POP-P1', 'Ada Pilot')]), { eveningUndockedOnTv: '1' }).tv[0] === 'UNDOCKED');
}

console.log('\n' + passed + '/' + (passed + failed) + ' passed');
process.exit(failed ? 1 : 0);
