#!/usr/bin/env node
'use strict';
/**
 * engine.395 — chaos reaches the right desk. Pins, each checked to fail on main's code:
 *  1 the desk map (builder 2026-12-10 "Draft as shown") and the mood sign ("Bad hits still drag")
 *  2 the parking ticket takes the under-16 gate (Task 7)
 *  3 a hit citizen's line and a scene come from the line library; an empty pool speaks the old line (Task 6)
 *  4 the seed builder: one row per hood per desk with the map's Domain / Desk; the car's own queued line beside
 *    the person; ' · drawn' when the event named no one (Tasks 1–2)
 *  5 the carry: a bad chaos row carries as SAFETY, a good one under its own domain; the engine list's chaos copies
 *    stay off the story carry (Task 4)
 *  6 the seats: HEALTH -> Lila, TRANSIT -> Trevor, NEIGHBORHOOD on the culture desk -> Maria, ECONOMIC on the business
 *    desk -> the business desk; the drawn label (Task 1)
 *  7 "again": last Cycle's same hood + outcome (Task 3d)
 * Run: node scripts/engine395ChaosDesk.test.js
 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
global.Logger = { log() {} };
let passed = 0, failed = 0;
const check = (n, c, d) => { if (c) { passed++; console.log('  ok   ' + n); } else { failed++; console.log('  FAIL ' + n + (d ? ' — ' + d : '')); } };

const eng = require('../phase04-events/chaosCarsEngine');
const cfg = require('../utilities/chaosCarsConfig');
const cs = require('../phase07-evening-media/buildContractSeeds.js');
const fcs = require('../phase09-digest/finalizeCycleState.js');
const sr = require('./seedRecord.js');
global.chaosOutcomePool_ = cfg.chaosOutcomePool_; global.validateOutcome = cfg.validateOutcome;
const veh = n => cfg.VEHICLE_CONFIGS.find(v => v.name === n);
const oc = (v, o) => veh(v).textureOutcomes.find(x => x.outcome === o);

console.log('1. the desk map and the mood sign');
{
  const want = [
    ['mail_truck', 'business', 'business'], ['building_inspector', 'business', 'business'], ['cargo_ship', 'port', 'business'],
    ['ambulance', 'citizen', 'health'], ['cop_car', 'citizen', 'safety'], ['oari_van', 'citizen', 'safety'], ['mail_truck', 'citizen', 'lives'],
    ['bart_train', 'neighborhood', 'transit'], ['fire_engine', 'neighborhood', 'neighborhood'], ['pge_truck', 'neighborhood', 'neighborhood'],
    ['garbage_truck', 'neighborhood', 'neighborhood'], ['cop_car', 'neighborhood', 'safety'], ['oari_van', 'neighborhood', 'safety'],
    ['ambulance', 'neighborhood', 'health'], ['ice_cream_truck', 'neighborhood', 'culture'], ['street_sweeper', 'neighborhood', 'neighborhood']];
  const bad = want.filter(([v, s, d]) => eng.chaosDesk_(v, s) !== d);
  check('every map line (16) lands on its desk', !bad.length, JSON.stringify(bad));
  check('a blaze, an arrest, a forced closure are bad hits', eng.chaosMoodNegative_('neighborhood', oc('fire_engine', 'major_blaze_contained')) &&
    eng.chaosMoodNegative_('citizen', oc('cop_car', 'arrested')) && eng.chaosMoodNegative_('business', oc('building_inspector', 'forced_temporary_closure')));
  check('the block party, a de-escalation, power restored are not', !eng.chaosMoodNegative_('neighborhood', oc('ice_cream_truck', 'block_party_catalyst')) &&
    !eng.chaosMoodNegative_('citizen', oc('oari_van', 'deescalated')) && !eng.chaosMoodNegative_('neighborhood', oc('pge_truck', 'power_outage_restored')));
}

console.log('2. no parking ticket under 16');
{
  const sweeper = veh('street_sweeper');
  let rng = 1; const r = () => { rng = (rng * 16807) % 2147483647; return rng / 2147483647; };
  const draw = age => { const got = {}; for (let i = 0; i < 600; i++) { const o = eng.rollOutcome_(r, sweeper, 'citizen', { lifeState: { age, working: 'working', isMinor: age < 18 } }); if (o) got[o.outcome] = true; } return got; };
  check('age 15: never a parking ticket', !draw(15).parking_ticket);
  check('age 16: can draw one', !!draw(16).parking_ticket);
}

console.log('3. lines from the library');
{
  // eclUrnPick_ lives in runCivicRoleEngine.js; load it as a global the way Apps Script shares scope
  const sb = { console, Math, JSON, Object, Array, String, Number };
  vm.createContext(sb);
  vm.runInContext(fs.readFileSync(path.join(ROOT, 'phase05-citizens/runCivicRoleEngine.js'), 'utf8'), sb);
  global.eclUrnPick_ = sb.eclUrnPick_; global.eclPoolLines_ = sb.eclPoolLines_;
  const ctx = { summary: { contentLedger: { lines: { 'chaos.street_sweeper.parking_ticket': [{ text: 'LINE-A', weight: 1 }, { text: 'LINE-B', weight: 1 }] } } } };
  let k = 0; const rr = () => ((++k * 0.37) % 1);
  const t1 = eng.chaosEclPick_(ctx, rr, 'chaos', 'street_sweeper', 'parking_ticket', 'Street sweeper: parking ticket.');
  const t2 = eng.chaosEclPick_(ctx, rr, 'chaos', 'street_sweeper', 'parking_ticket', 'Street sweeper: parking ticket.');
  check('a line from the pool, then the other (an urn within the Cycle)', /LINE-[AB]/.test(t1) && /LINE-[AB]/.test(t2) && t1 !== t2, t1 + ' / ' + t2);
  check('an empty pool speaks the old line', eng.chaosEclPick_(ctx, rr, 'chaosScene', 'cop_car', 'arrested', 'OLD SCENE') === 'OLD SCENE');
  delete global.eclUrnPick_;
  check('without the urn (a Node suite) the old line', eng.chaosEclPick_(ctx, rr, 'chaos', 'street_sweeper', 'parking_ticket', 'OLD') === 'OLD');
}

console.log('4. the seed builder');
const LH = ['Timestamp', 'POPID', 'Name', 'EventTag', 'EventText', 'Neighborhood', 'Cycle'];
const fakeSS = rows => ({ getSheetByName: n => n === 'LifeHistory_Log' ? { getLastRow: () => rows.length, getDataRange: () => ({ getValues: () => rows }) } : null });
let seeds;
{
  const rows = [LH, ['t', 'POP-1', 'Ada One', 'Social', 'carried groceries up the stairs', 'Fruitvale', 120],
    ['t', 'POP-2', 'Bo Two', 'Social', 'played cards on the porch', 'Fruitvale', 120]];
  const ctx = { ss: fakeSS(rows), rng: () => 0.5, config: { cycleCount: 120 },
    persist: { updates: [{ kind: 'append', tab: 'LifeHistory_Log', values: [['t', 'POP-1', 'Ada One', 'Transgression-Serious|chaos_cars|cop_car', 'left the street in cuffs', 'Fruitvale', 120]] }] },
    summary: { cycleId: 120, rippleEvents: [
      { causeType: 'chaos-event', causeId: 'e1', causeDetail: 'SCENE ARREST', effectType: 'arrested', targetScope: 'citizen', targetIds: ['POP-1'], neighborhood: 'Fruitvale', magnitude: 0.05, chaosDesk: 'safety', moodNegative: true },
      { causeType: 'chaos-event', causeId: 'e2', causeDetail: 'SCENE BLAZE', effectType: 'major_blaze_contained', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Fruitvale', magnitude: 0.05, chaosDesk: 'neighborhood', moodNegative: true },
      { causeType: 'chaos-event', causeId: 'e3', causeDetail: 'SCENE PARTY', effectType: 'block_party_catalyst', targetScope: 'neighborhood', targetIds: [], neighborhood: 'Fruitvale', magnitude: 0.02, chaosDesk: 'culture', moodNegative: false }] } };
  cs.buildContractSeeds_(ctx);
  seeds = ctx.summary.contractSeeds;
  const by = w => seeds.find(s => s.why.indexOf(w) >= 0);
  const arr = by('SCENE ARREST'), blaze = by('SCENE BLAZE'), party = by('SCENE PARTY');
  check('three chaos rows in one hood, one per desk', seeds.length === 3 && arr && blaze && party, seeds.map(s => s.domain).join(','));
  check('arrest: SAFETY / civic', arr && arr.domain === 'SAFETY' && arr.desk === 'civic');
  check('blaze: NEIGHBORHOOD / culture', blaze && blaze.domain === 'NEIGHBORHOOD' && blaze.desk === 'culture');
  check('party: COMMUNITY / culture, texture', party && party.domain === 'COMMUNITY' && party.desk === 'culture' && party.seedClass === 'texture');
  check('the arrested citizen leads with the car\'s own queued line', arr && /Ada One — left the street in cuffs/.test(arr.citizenEvents), arr && arr.citizenEvents);
  check('the arrest named someone: no drawn mark', arr && !/· drawn/.test(arr.what));
  check('the blaze named no one: drawn mark', blaze && /· drawn$/.test(blaze.what), blaze && blaze.what);
  check('moodNegative rides the seed', arr.moodNegative === true && blaze.moodNegative === true && party.moodNegative === false);
}

console.log('5. the carry');
{
  const c = fcs.compactContractSeeds_({ cycleId: 120, contractSeeds: seeds.concat([{ causeType: 'chaos-event', moodNegative: false, domain: 'ECONOMIC', neighborhood: 'Jack London', seedClass: 'major', magnitude: 0.05, what: 'surge' }]) });
  const d = c.seeds.map(x => x.n + ':' + x.d).sort();
  check('bad hits carry as SAFETY; the party as COMMUNITY; the surge as BUSINESS', JSON.stringify(d) === JSON.stringify(['Fruitvale:COMMUNITY', 'Fruitvale:SAFETY', 'Fruitvale:SAFETY', 'Jack London:BUSINESS']), JSON.stringify(d));
  const st = fcs.compactStorySeeds_({ cycleId: 120, storySeeds: [{ text: 'a', domain: 'CRIME', neighborhood: 'X', priority: 3, seedType: 'chaos' },
    { text: 'b', domain: 'ACCOUNTABILITY', neighborhood: '', priority: 9, seedType: 'chaos-cascade' }, { text: 'c', domain: 'CIVIC', neighborhood: 'Y', priority: 2, seedType: 'signal' }] });
  check('the engine list\'s chaos copies stay off the story carry', st.seeds.length === 1 && st.seeds[0].n === 'Y', JSON.stringify(st.seeds));
}

console.log('6. the seats');
{
  const row = (Domain, Desk, Why, What) => ({ Cycle: 120, Domain, Desk, Why, What: What || 'x', Neighborhood: 'Fruitvale', Class: 'major', CitizenEvents: 'Ada One — a line', Businesses: '' });
  const rows = [row('HEALTH', 'civic', 'An accident on the job floor — a stretcher out the loading door.'),
    row('TRANSIT', 'civic', 'A train sits between platforms.'),
    row('NEIGHBORHOOD', 'culture', 'A transformer blows — a block goes dark.', 'x · drawn'),
    row('ECONOMIC', 'business', 'A closure notice goes up on the door.')];
  const hit = slug => sr.seedsForSeat(slug, rows, 120).map(s => s.row.Domain);
  check('Lila takes the HEALTH row', hit('lila-mezran').includes('HEALTH'), JSON.stringify(hit('lila-mezran')));
  check('Trevor takes the TRANSIT row', hit('trevor-shimizu').includes('TRANSIT'));
  check('Maria takes the NEIGHBORHOOD row', hit('maria-keen').includes('NEIGHBORHOOD'), JSON.stringify(hit('maria-keen')));
  check('the business desk takes the ECONOMIC row', hit('business-desk').includes('ECONOMIC'));
  check('Rachel takes none of them', hit('rachel-torres').length === 0, JSON.stringify(hit('rachel-torres')));
  const m = sr.seedsForSeat('maria-keen', rows, 120).find(s => s.row.Domain === 'NEIGHBORHOOD');
  check('a drawn row says the event named no one', m && /the event named no one/.test(sr.seedText(m)), m && sr.seedText(m));
}

console.log('7. again');
{
  const S = { previousCycleState: { chaosLastHits: { c: 119, hits: ['Fruitvale|transformer_blowout'] } } };
  check('same hood + outcome a week later', eng.chaosHitAgain_(S, 120, 'Fruitvale', 'transformer_blowout'));
  check('another hood, or two weeks later, is not', !eng.chaosHitAgain_(S, 120, 'Temescal', 'transformer_blowout') && !eng.chaosHitAgain_(S, 121, 'Fruitvale', 'transformer_blowout'));
}

console.log('8. end to end: a real hit, the ship, the store, the loader (agy diff F5)');
{
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const ripples = [], errs = [], rows = [];
  global.recordRipple_ = (ctx, r) => ripples.push(r);
  global.logEngineError_ = (ctx, where, e) => errs.push(where + ': ' + e.message);
  global.writeChaosCarsRow_ = (ctx, p) => rows.push(p);
  global.validateOutcome = cfg.validateOutcome;
  const mk = () => ({ summary: { cycleId: 120, chaosCarsEvents: [], tier1ChaosEvents: [], worldEvents: [],
    previousCycleState: { chaosLastHits: { c: 119, hits: ['Fruitvale|major_blaze_contained'] } } } });
  // a fire on a hood: roll seeds until the blaze (the scene outcome) comes up
  let got = null;
  for (let seed = 1; seed < 400 && !got; seed++) {
    ripples.length = 0; const rr = mulberry(seed);
    const ctx = mk();
    eng.runChaosEvent_(ctx, rr, 120, veh('fire_engine'), 'neighborhood', { neighborhood: 'Fruitvale' }, [], 't');
    if (ripples.length && ripples[0].effectType === 'major_blaze_contained') got = { r: ripples[0], ctx };
  }
  check('a blaze on a hood ripples to the neighborhood desk, a bad hit', got && got.r.chaosDesk === 'neighborhood' && got.r.moodNegative === true, got && JSON.stringify(got.r));
  check('the same blaze a week after the last says again', got && /\(again — the same here a week ago\)$/.test(got.r.causeDetail), got && got.r.causeDetail);
  check('and it is remembered for next week', got && JSON.stringify(got.ctx.summary.chaosHitsThisCycle) === '["Fruitvale|major_blaze_contained"]');
  let party = null;
  for (let seed = 1; seed < 400 && !party; seed++) {
    ripples.length = 0; const rr = mulberry(seed);
    eng.runChaosEvent_(mk(), rr, 120, veh('ice_cream_truck'), 'neighborhood', { neighborhood: 'Temescal' }, [], 't');
    if (ripples.length) party = ripples[0];
  }
  check('the block party ripples as culture texture (0.02), a good hit', party && party.effectType === 'block_party_catalyst' && party.chaosDesk === 'culture' && party.magnitude === 0.02 && party.moodNegative === false, party && JSON.stringify(party));
  ripples.length = 0;
  const sctx = mk(); let y = 7; const sr2 = () => { y = (y * 16807) % 2147483647; return y / 2147483647; };
  eng.chaosShipWorldEvent_(sctx, 120, { eventId: 'ship-c120', outcome: 'berth_delay', weeks: 3, peakPp: -4, narrativeSeed: 'SHIP SCENE' }, veh('cargo_ship'), true, sr2);
  eng.chaosShipWorldEvent_(sctx, 123, { eventId: 'ship-c120', outcome: 'berth_delay', weeks: 3, peakPp: -4, narrativeSeed: 'SHIP SCENE' }, veh('cargo_ship'), false, sr2);
  check('the ship ripples at both ends, business desk; arrival bad, leaving not', ripples.length === 2 && ripples.every(r => r.chaosDesk === 'business') &&
    ripples[0].moodNegative === true && ripples[1].moodNegative === false && ripples[0].causeDetail === 'SHIP SCENE' && /is over/.test(ripples[1].causeDetail), JSON.stringify(ripples.map(r => [r.causeDetail.slice(0, 30), r.moodNegative])));
  errs.length = 0;
  global.PropertiesService = { getScriptProperties: () => ({ getProperty: () => '{not json', setProperty: () => { throw new Error('quota'); } }) };
  check('an unreadable block memory is an error row, then empty', JSON.stringify(eng.readChaosNeighborhoodStore_({})) === '{}' && errs.some(e => /unreadable/.test(e)), JSON.stringify(errs));
  eng.writeChaosNeighborhoodStore_({ Fruitvale: { Sentiment: -0.1 } }, {});
  check('a failed save is an error row', errs.some(e => /not saved/.test(e)), JSON.stringify(errs));
  delete global.PropertiesService;
  // the loader takes a source:chaos row
  const lsb = { console, Logger: { log() {} }, Math, JSON, Object, Array, String, Number };
  vm.createContext(lsb); vm.runInContext(fs.readFileSync(path.join(ROOT, 'phase02-world-state/loadEventContentLedger.js'), 'utf8'), lsb);
  const H = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];
  const lctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => [H, ['line', 'chaos.cop_car.ticket', '', 'paid it', 1, '', 'source:chaos', '', 'yes']] }) } : null } };
  lsb.loadEventContentLedger_(lctx);
  check('the library loads a source:chaos row', (lctx.summary.contentLedger.lines['chaos.cop_car.ticket'] || []).length === 1 && lctx.summary.contentLedger.skipped === 0);
  // the generator keeps the chaos pools out of the everyday draw
  const gen = fs.readFileSync(path.join(ROOT, 'phase05-citizens/generateCitizensEvents.js'), 'utf8');
  check('the generator skips chaos. and chaosScene. pools (the scandal skip list)', /clk\.indexOf\('chaos\.'\) === 0 \|\| clk\.indexOf\('chaosScene\.'\) === 0\) continue/.test(gen));
}

console.log('\n' + passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
