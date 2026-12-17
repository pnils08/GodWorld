#!/usr/bin/env node
'use strict';
// civic.51 M7 + M8 — the floor (builder 2026-11-30: "a group that weighs what the city needs and
// uses a vote system to deploy things"). One step, run by the hourly civic tick after a fire:
//   1. the week's propose moves that name a mold, and the motion rows still waiting on a vote, are the floor;
//   2. each council seat without a ballot is asked once: YES / NO / ABSTAIN on each item, in its own persona,
//      shown the mold's known effect and its own district's numbers. A failed call is retried next tick;
//   3. a proposal is written to the tracker as a motion row with its ballots; a waiting row's ballots are
//      rewritten; both are dated for the next fire, where the engine counts them (civicMotionStep_).
// Typed checks only — a mold that exists, hoods inside the proposer's district, one row per office + Cycle +
// name. No clerk, no sanity read, no note text: nothing here rides the Sunday close (plan §agy's read folded).
// A week with nothing on the floor makes no model call and no write.
//   node scripts/civicFloor.js --cycle N [--apply] [--no-calls] [--sheet-id <id>] [--root <dir holding output/cron-civic>]
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..');
const { moldsFromConfigRows, moldLine, treasuryLine, signGoverns, money, motionCost } = require('../lib/civicMolds');
const VOTES = ['YES', 'NO', 'ABSTAIN'];
const MAX_TRIES = 24;   // per seat per Cycle: a day of hourly failures, then quiet until the next fire's floor
const s = v => String(v == null ? '' : v).trim();
const normName = v => s(v).toLowerCase().replace(/\s+/g, ' ');
const isMotion = r => s(r.Type).toLowerCase() === 'motion';

// civic.55 (agy plan review F3): an engine fire keeps cycleCount at C until its last phase and rewrites the whole
// tracker in Phase 5, so a write made while it runs is lost or half-seen. /run-cycle holds the fire for C+1 from its
// pre-mortem (step 2) passing until its post-fire read (step 3): no floor or Mayor write in that window — the next
// hour's tick does it. A fire started outside /run-cycle is not seen here.
function fireWindowOpen(root, cycle) {
  try {
    const st = JSON.parse(fs.readFileSync(path.join(root, 'output', 'run-cycle', 'c' + (Number(cycle) + 1) + '.json'), 'utf8'));
    const steps = (st && st.steps) || {};
    return !!(steps['2'] && steps['2'].ok && !(steps['3'] && steps['3'].ok));
  } catch (_) { return false; }
}

function councilSeats(officeMap) {
  return (officeMap.offices || []).filter(o => /^COUNCIL-D[1-9]$/.test(s(o.officeId)))
    .sort((a, b) => s(a.officeId).localeCompare(s(b.officeId)));
}

// PURE. What is on the floor after fire `cycle`: { items, rejected }.
// item: { key, source: 'move'|'row', id?, moveId?, title, mold, hoods[], office, proposer, why, rowIndex? }
function planFloor(o) {
  const { cycle, moves, trackerRows, molds, seats, districtHoods } = o;
  const mayor = o.mayor || null, allHoods = o.allHoods || [];   // civic.55 T4: her city-wide motion; null = she brings none
  const sign = o.sign || { on: false };
  const fold = o.foldHood || (h => h);   // a child area ("Old Oakland") is its parent hood ("Downtown") — the mold lands on the parent
  const items = [], rejected = [];
  const seatBy = {}; seats.forEach(x => { seatBy[x.agentDir] = x; seatBy[x.officeId] = x; });
  const rowKey = r => [s(r.ProposingOffice), s(r.ProposedCycle), normName(r.Name)].join('|');
  const minted = new Set(trackerRows.filter(isMotion).map(rowKey));
  trackerRows.forEach((r, i) => {
    if (!isMotion(r)) return;
    const st = s(r.Status).toLowerCase();
    // civic.55: a motion the Mayor vetoed goes back to the nine — an override vote, its own ballots
    if (st === 'vetoed' && signGoverns(sign, r.VoteCycle) && !s(r.OverrideOutcome)) {
      const omold = s(r.Mold).toLowerCase();
      if (!molds[omold]) { rejected.push({ id: s(r.InitiativeID), reason: 'row names mold "' + omold + '", not on World_Config' }); return; }
      items.push({ key: 'override:' + s(r.InitiativeID), kind: 'override', source: 'row', id: s(r.InitiativeID), title: s(r.Name), mold: omold,
        hoods: s(r.AffectedNeighborhoods).split(/[,;]+/).map(s).filter(Boolean), office: s(r.ProposingOffice),
        proposer: s(r.Proposer), why: s(r.VetoReason) || s(r.Notes).split('\n')[0], rowIndex: i, priorBallots: parseBallotCell(r.OverrideBallots) });
      return;
    }
    if (st !== 'proposed' && st !== 'pending-vote') return;
    const mold = s(r.Mold).toLowerCase();
    if (!molds[mold]) { rejected.push({ id: s(r.InitiativeID), reason: 'row names mold "' + mold + '", not on World_Config' }); return; }
    items.push({ key: s(r.InitiativeID), source: 'row', id: s(r.InitiativeID), title: s(r.Name), mold,
      hoods: s(r.AffectedNeighborhoods).split(/[,;]+/).map(s).filter(Boolean), office: s(r.ProposingOffice),
      proposer: s(r.Proposer), why: s(r.Notes).split('\n')[0], rowIndex: i, priorBallots: parseBallotCell(r.Ballots) });
  });
  for (const m of moves || []) {
    if (!m || m.type !== 'propose' || !m.payload) continue;
    const mold = s(m.payload.category).toLowerCase();
    if (!molds[mold]) continue;                        // an old-category proposal is the Sunday close's, not the floor's
    if (m.status && m.status !== 'pending') continue;
    const isMayor = !!(mayor && m.agentDir === mayor.agentDir);
    const seat = isMayor ? mayor : seatBy[m.agentDir];
    const fail = why => rejected.push({ moveId: m.moveId, reason: why });
    if (!seat) { fail('unknown proposer — motions are the nine district seats\' and the Mayor\'s (' + m.agentDir + ')'); continue; }
    const title = s(m.payload.title);
    if (!title) { fail('no title'); continue; }
    const turf = isMayor ? allHoods.slice() : districtHoods(seat.district);
    const reach = s(m.payload.reach).toLowerCase();
    const named = Array.isArray(m.payload.hoods) ? m.payload.hoods.map(s).filter(Boolean) : [];
    if (isMayor && reach === 'district') { fail('the Mayor has no district — reach is hood (name them) or all'); continue; }
    const hoods = reach === 'district' ? turf.slice() : isMayor && reach === 'all' ? turf.slice() : [...new Set(named.map(fold))];
    if (!hoods.length) { fail('no neighborhoods'); continue; }
    const off = hoods.filter(h => turf.indexOf(h) < 0);
    if (off.length) { fail((isMayor ? 'not neighborhoods on the map' : 'outside ' + seat.district) + ': ' + off.join(', ')); continue; }
    const proposedCycle = Number(m.cycle) || (Number(cycle) - 1);
    if (minted.has([seat.officeId, String(proposedCycle), normName(title)].join('|'))) continue;   // already a row — it is on the floor as one
    items.push({ key: s(m.moveId), source: 'move', moveId: s(m.moveId), title, mold, hoods, office: seat.officeId,
      proposer: s(seat.holder), why: s(m.payload.problem), proposedCycle, priorBallots: {} });
    minted.add([seat.officeId, String(proposedCycle), normName(title)].join('|'));   // G-EC94: the same seat's same program twice in a week is on the floor once
  }
  return { items, rejected };
}

function parseBallotCell(cell) {
  const raw = s(cell); if (!raw) return {};
  try { const o = JSON.parse(raw); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (_) { return {}; }
}

// PURE. The one question a seat is asked. districtLines: this seat's own hoods' current numbers, as lines.
function ballotPrompt(seat, items, moldCfg, districtLines, moneyLine) {
  const votes = items.filter(it => it.kind !== 'override'), overrides = items.filter(it => it.kind === 'override');
  const need = moldCfg.sign && moldCfg.sign.overrideVotes;
  const oLines = overrides.map((it, i) =>
    (i + 1) + '. id "' + it.key + '" — "' + it.title + '", passed by the council for ' + it.hoods.join(', ') + ' and VETOED by the Mayor.' +
    (it.why ? ' Her reason: ' + it.why.slice(0, 400) : '') + '\n   What it does if the veto is overridden: ' + moldLine(it.mold, moldCfg.molds[it.mold], moldCfg.failFactor));
  if (!votes.length) return [
    'The council floor: an override vote at the next Cycle. ' + need + ' YES votes of nine override the Mayor\'s veto — the motion is then paid and lands as written. Short of ' + need + ', the veto stands: the motion closes and nothing lands.',
    'You are ' + seat.holder + ', ' + seat.officeId.replace('COUNCIL-', 'District ') + '. Vote as yourself.',
    districtLines && districtLines.length ? 'Your district this Cycle:\n' + districtLines.join('\n') : '',
    moneyLine || '',
    'Vetoed:\n' + oLines.join('\n'),
    'Answer with JSON only: {"ballots":[{"id":"<id as given>","vote":"YES|NO|ABSTAIN","why":"<one sentence, yours>"}]} — one entry per motion; YES = override the veto.',
  ].filter(Boolean).join('\n\n');
  return ballotPromptVotes_(seat, votes, moldCfg, districtLines, moneyLine, overrides.length ? 'Also up — override votes on the Mayor\'s vetoes (' + need + ' YES of nine override; short of it the veto stands and nothing lands; YES = override):\n' + oLines.join('\n') : '');
}
function ballotPromptVotes_(seat, items, moldCfg, districtLines, moneyLine, overrideBlock) {
  const lines = items.map((it, i) =>
    (i + 1) + '. id "' + it.key + '" — "' + it.title + '", proposed by ' + (it.proposer || it.office) + ' (' + (it.office === 'MAYOR-01' ? 'the Mayor, city-wide — it costs its kind once for each neighborhood it names, ' + money(motionCost(moldCfg.molds[it.mold], it.office, it.hoods)) + ' in all' : it.office.replace('COUNCIL-', '')) + ') for ' + it.hoods.join(', ') + '.' +
    (it.why ? ' In their words: ' + it.why.slice(0, 400) : '') + '\n   What it does: ' + moldLine(it.mold, moldCfg.molds[it.mold], moldCfg.failFactor));
  return [
    'The council floor. ' + items.length + ' motion' + (items.length === 1 ? ' is' : 's are') + ' up for a vote at the next Cycle. ' + moldCfg.votesNeeded + ' YES votes of nine pass a motion; a passed motion is paid from the city treasury and lands on its neighborhoods as written' + (moldCfg.sign && moldCfg.sign.on ? ' once the Mayor signs it (she may veto; the council can override with ' + moldCfg.sign.overrideVotes + ')' : '') + '; a failed one lands its failed line.',
    'You are ' + seat.holder + ', ' + seat.officeId.replace('COUNCIL-', 'District ') + '. Vote as yourself.',
    districtLines && districtLines.length ? 'Your district this Cycle:\n' + districtLines.join('\n') : '',
    moneyLine || '',
    'On the floor:\n' + lines.join('\n'),
    overrideBlock || '',
    'Answer with JSON only: {"ballots":[{"id":"<id as given>","vote":"YES|NO|ABSTAIN","why":"<one sentence, yours>"}]} — one entry per motion.',
  ].filter(Boolean).join('\n\n');
}

// PURE. Model text → { byKey: {key: {vote, why}}, problems: [] }. Unknown ids and bad votes are dropped and named.
function parseBallots(text, keys) {
  const out = { byKey: {}, problems: [] };
  let raw = String(text == null ? '' : text).replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
  const a = raw.indexOf('{'), b = raw.lastIndexOf('}');
  if (a === -1 || b <= a) { out.problems.push('no JSON object'); return out; }
  let j; try { j = JSON.parse(raw.slice(a, b + 1)); } catch (e) { out.problems.push('bad JSON'); return out; }
  if (!j || !Array.isArray(j.ballots)) { out.problems.push('no ballots array'); return out; }
  for (const x of j.ballots) {
    const id = s(x && x.id), vote = s(x && x.vote).toUpperCase();
    if (keys.indexOf(id) < 0) { out.problems.push('unknown id "' + id + '"'); continue; }
    if (VOTES.indexOf(vote) < 0) { out.problems.push(id + ': vote "' + vote + '"'); continue; }
    if (out.byKey[id]) { out.problems.push(id + ': voted twice — first stands'); continue; }
    out.byKey[id] = { vote, why: s(x.why).slice(0, 300) };
  }
  return out;
}

// PURE. The Ballots cell for one item: every seat named; a seat with no recorded vote is NO-CALL.
function ballotCell(seats, recorded) {
  const o = {};
  seats.forEach(seat => { const v = recorded[seat.officeId]; o[seat.officeId] = VOTES.indexOf(v) >= 0 ? v : 'NO-CALL'; });
  return JSON.stringify(o);
}

function districtNumberLines(hoods, mapRows) {
  const by = {}; (mapRows || []).forEach(r => { by[s(r.Neighborhood)] = r; });
  return hoods.filter(h => by[h]).map(h => '- ' + h + ': mood ' + s(by[h].Sentiment) + ', retail ' + s(by[h].RetailVitality) + ', nightlife ' + s(by[h].NightlifeProfile) + ', crime ' + s(by[h].CrimeIndex) + ', trend ' + (s(by[h].NeighborhoodTrajectory) || '—'));
}

// The floor is closed and the week's record holds pending mold proposals from district seats: each is told once.
// civic.52: the floor keeps the week it was built on — the office week before the last fire. The close of that
// week leaves motion proposals out and the floor puts them up the week after; civic.52 moved the close's own week
// (cron-civic-run.js moveWeekForClose) and leaves this one where it was (builder 2026-12-07: floor untouched).
function floorWeek(lastFiredCycle) { return Number(lastFiredCycle) - 1; }

function tellClosedFloor(root, cycle, civic, seats, opts) {
  if (!civic.appendMoveLedger || !civic.loadMoveLedgerFolded) return 0;
  const cfg = require('../lib/civicMolds').loadMoldsFromBeats(root);
  if (!cfg) return 0;
  const week = floorWeek(cycle);
  const ledger = civic.loadMoveLedgerFolded(root, week);
  if (!ledger) return 0;
  const dirs = new Set(seats.map(x => x.agentDir));
  const may = (opts && opts.mayorDir) || 'civic-office-mayor'; dirs.add(may);   // civic.55 T4: her pending motion is told too
  const lines = [...ledger.values()].filter(m => m && m.type === 'propose' && m.status === 'pending' && dirs.has(m.agentDir) && m.payload && cfg.molds[s(m.payload.category).toLowerCase()])
    .map(m => ({ moveId: m.moveId, status: 'rejected', detail: 'the council floor is unavailable this week — not put to a vote; file it again', at: new Date().toISOString() }));
  if (lines.length) civic.appendMoveLedger(root, week, lines);
  return lines.length;
}

function statePath(root, cycle) { return path.join(root, 'output', 'cron-civic', 'floor_c' + cycle + '.json'); }

async function run(opts) {
  const cycle = Number(opts.cycle);
  if (!(cycle >= 1)) throw new Error('civicFloor: --cycle required');
  const root = opts.root || ROOT;
  const log = opts.log || (m => console.log('[floor] ' + m));
  const sheets = opts.sheets;
  const civic = opts.civic || require('./cron-civic-run');
  const civicSeat = require('./civicSeat');
  const officeMap = opts.officeMap || JSON.parse(fs.readFileSync(path.join(__dirname, 'civic-office-map.json'), 'utf8'));
  const seats = councilSeats(officeMap);

  const cfgRows = await sheets.getSheetData('World_Config');
  // the switch is read before the molds: a sheet the engine has not seeded yet (no civic.51 rows) is a closed floor, not a fault
  const switchRow = cfgRows.find(r => r[0] === 'civicMotionsOn');
  if (!opts.force && !(switchRow && Number(switchRow[1]) === 1)) {
    // the seats' menu is cut at the fire (the weekly dump); a switch turned off after it can leave mold proposals
    // on the week's record that neither the floor nor the Sunday fold will take. Each is told once.
    const told = opts.apply ? tellClosedFloor(root, cycle, civic, seats) : 0;
    log('civicMotionsOn is not 1 on World_Config — the floor is closed.' + (told ? ' ' + told + ' mold proposal(s) on the week\'s record told so.' : ' Nothing done.'));
    return { on: false, told };
  }
  const moldCfg = moldsFromConfigRows(cfgRows);
  if (!moldCfg.on && !opts.force) { log('civicMotionsOn is not 1 on World_Config — the floor is closed. Nothing done.'); return { on: false }; }
  const liveCycle = Number((cfgRows.find(r => r[0] === 'cycleCount') || [])[1]);
  if (liveCycle !== cycle) { log('the sheet is at C' + liveCycle + ', the floor asked for is C' + cycle + ' — that floor is closed. Nothing done.'); return { on: true, closed: true }; }
  if (opts.apply && (opts.fireWindowOpen || fireWindowOpen)(root, cycle)) { log('the C' + (cycle + 1) + ' fire is under way (/run-cycle) — the floor runs next hour.'); return { on: true, fence: true }; }

  const raw = await sheets.getRawSheetData('Initiative_Tracker');
  let head = raw[0].map(s);
  const asObjs = () => raw.slice(1).map(r => { const o = {}; head.forEach((h, i) => { o[h] = r[i] == null ? '' : r[i]; }); return o; });
  const trackerRows = asObjs().map((o, i) => Object.assign(o, { _sheetRow: i + 2 })).filter(r => s(r.InitiativeID) || s(r.Name));
  const ledger = civic.loadMoveLedgerFolded(root, floorWeek(cycle));
  const moves = ledger ? [...ledger.values()].map(m => Object.assign({ cycle: floorWeek(cycle) }, m)) : [];
  const mapRows = await sheets.getSheetAsObjects('Neighborhood_Map');
  const maxC = Math.max(0, ...mapRows.map(r => Number(r.Cycle) || 0));
  const curMap = mapRows.filter(r => Number(r.Cycle) === maxC);
  const slice = require('./buildCivicOfficeSlice');
  // child areas fold to their parent hood off the map's own ChildAreas column; a map that cannot be read that way
  // leaves names as written (a child name then fails the district check and its seat is told)
  let c2p = {};
  try { if (curMap.length) c2p = slice.childToParentFromAudit({ snapshots: { Neighborhood_Map: curMap } }); }
  catch (e) { log('child areas unreadable (' + String(e.message).slice(0, 80) + ') — hood names are taken as written'); }
  // civic.55 T4: the Mayor brings a city-wide motion while her signature is on; her turf is every hood on the map
  const cmLib = require('../lib/civicMolds');
  const mayorOffice = cmLib.mayorMayPropose(moldCfg) ? (officeMap.offices || []).find(o => s(o.officeId) === 'MAYOR-01') || null : null;
  // agy F2: her "all" is the city's one list — the same the move gate expands it to (cron-civic-run reachHoods)
  const allHoods = mayorOffice ? require('../lib/districtMap').getAllNeighborhoods().slice() : [];
  const plan = planFloor({ cycle, moves, trackerRows, molds: moldCfg.molds, sign: moldCfg.sign, seats, districtHoods: civicSeat.districtHoods, foldHood: h => slice.foldHood(h, c2p), mayor: mayorOffice, allHoods });
  plan.rejected.forEach(r => log('not on the floor: ' + (r.moveId || r.id) + ' — ' + r.reason));
  if (!plan.items.length) { log('nothing on the floor for C' + cycle + ' — no call, no write.'); return { on: true, items: 0 }; }

  const file = statePath(root, cycle);
  // a state file that will not parse is started again: the tracker's own rows carry the ballots cast and the mints made
  let state = null;
  if (fs.existsSync(file)) { try { state = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { log('floor_c' + cycle + '.json unreadable (' + e.message.slice(0, 60) + ') — started again from the tracker'); } }
  if (!state || typeof state !== 'object' || !state.ballots || !state.calls || !state.minted) state = { cycle, ballots: {}, calls: {}, minted: {} };
  // a vote already on the row stands (a re-floored motion keeps the ballots it has)
  for (const it of plan.items) {
    state.ballots[it.key] = state.ballots[it.key] || {};
    for (const seat of seats) {
      const prior = s(it.priorBallots[seat.officeId]).toUpperCase();
      if (VOTES.indexOf(prior) >= 0 && !state.ballots[it.key][seat.officeId]) state.ballots[it.key][seat.officeId] = { vote: prior, why: '', at: 'row' };
    }
  }
  // the city's money, one line: the balance and what this floor would cost (no line when the tab cannot be read)
  let moneyLine = '';
  try {
    moneyLine = treasuryLine(await sheets.getSheetAsObjects('City_Treasury'),
      plan.items.reduce((a, it) => a + (it.kind !== 'override' ? cmLib.motionCost(moldCfg.molds[it.mold], it.office, it.hoods) : 0), 0));
  } catch (e) { log('City_Treasury unavailable — the seats are asked without the money line (' + (e && e.message) + ')'); }
  // civic.55: what the Mayor set for what she will sign this week (her desk's state), shown beside the balance
  if (moldCfg.sign && moldCfg.sign.on) {
    const purse = require('./civicMayorDesk').pursePosted(root, cycle);
    if (purse !== null) moneyLine = (moneyLine ? moneyLine + ' ' : '') + 'The Mayor has set ' + money(purse) + ' for what she will sign this week.';
  }
  let asked = 0, answered = 0;
  // the nine are asked at once: one slow provider holds the tick for one call's timeout, not nine
  await Promise.all(seats.map(async seat => {
    const need = plan.items.filter(it => !state.ballots[it.key][seat.officeId]);
    if (!need.length) return;
    const call = state.calls[seat.officeId] = state.calls[seat.officeId] || { tries: 0 };
    if (opts.noCalls) return;
    if (call.tries >= MAX_TRIES) { log(seat.officeId + ': ' + MAX_TRIES + ' calls failed — not asked again this Cycle'); return; }
    call.tries++; asked++;
    try {
      // pipeline.110 Task 11: a seat on the seat template opens as itself off the sheet (its weekday system turn);
      // every other seat, with SEAT_LIVE empty all nine, opens on its persona files as before
      const sw = opts.seatWake || require('./seatWake');
      const system = sw.isSeatLive(seat.officeId) ? await sw.identity(seat.officeId, officeMap, opts.seatDeps)
        : civic.readPersonaDir ? civic.readPersonaDir(seat.agentDir) : '';
      const user = ballotPrompt(seat, need, moldCfg, districtNumberLines(civicSeat.districtHoods(seat.district), curMap), moneyLine);
      if (opts.promptDump && !fs.existsSync(opts.promptDump)) fs.writeFileSync(opts.promptDump, '=== to ' + seat.officeId + ' (' + seat.model + ') — after the seat\'s own persona files ===\n\n' + user + '\n');
      const res = await (opts.callModel || civic.callOpenRouter)(seat.model, system, user);
      const parsed = parseBallots(res.text, need.map(it => it.key));
      parsed.problems.forEach(p => log(seat.officeId + ': ' + p));
      const got = Object.keys(parsed.byKey);
      got.forEach(k => { state.ballots[k][seat.officeId] = Object.assign({ at: new Date().toISOString() }, parsed.byKey[k]); });
      if (got.length) answered++;
      call.lastError = got.length === need.length ? null : 'answered ' + got.length + ' of ' + need.length;
      log(seat.officeId + ' ' + seat.holder + ': ' + (got.map(k => k + ' ' + parsed.byKey[k].vote).join(', ') || 'no usable ballot'));
    } catch (e) { call.lastError = String(e.message || e).slice(0, 200); log(seat.officeId + ': call failed — ' + call.lastError); }
  }));
  fs.mkdirSync(path.dirname(file), { recursive: true });

  // the writes
  const voteCycle = cycle + 1;
  const writes = [];
  for (const it of plan.items) {
    const recorded = {}; seats.forEach(seat => { const b = state.ballots[it.key][seat.officeId]; if (b) recorded[seat.officeId] = b.vote; });
    const cell = ballotCell(seats, recorded);
    writes.push({ it, cell, cast: Object.keys(recorded).length });
    log((it.id || it.moveId) + ' "' + it.title + '" [' + it.mold + ' → ' + it.hoods.join(', ') + ']: ' + cell);
  }
  if (!opts.apply) { if (!opts.noCalls) fs.writeFileSync(file, JSON.stringify(state, null, 1) + '\n'); log('dry — ' + writes.length + ' item(s) would be written, dated C' + voteCycle + '.'); return { on: true, items: plan.items.length, asked, answered, writes, dry: true }; }

  const needCols = ['Ballots', 'Mold'].concat(plan.items.some(it => it.kind === 'override') ? ['OverrideBallots', 'OverrideVoteCycle'] : []).filter(h => head.indexOf(h) < 0);
  if (needCols.length) {
    await sheets.resizeSheet('Initiative_Tracker', head.length + needCols.length, null);
    await sheets.appendColumns('Initiative_Tracker', 1, head.length, needCols);   // startCol is 0-indexed: the first free column
    head = (await sheets.getRawSheetData('Initiative_Tracker'))[0].map(s);        // the header as the sheet now holds it, never as assumed
    const missing = needCols.filter(h => head.indexOf(h) < 0);
    if (missing.length || head.some((h, i) => !h && head.slice(i + 1).some(Boolean))) throw new Error('civicFloor: tracker header malformed after the column add (missing ' + (missing.join(', ') || 'none') + ', or a blank header before a named one)');
    log('tracker gained column(s): ' + needCols.join(', '));
  }
  // read again right before writing: the seats' calls take minutes. A fire that started meanwhile closes this floor;
  // a row the fire has already decided is never rewritten.
  const nowCycle = Number(((await sheets.getSheetData('World_Config')).find(r => r[0] === 'cycleCount') || [])[1]);
  if (nowCycle !== cycle) { fs.writeFileSync(file, JSON.stringify(state, null, 1) + '\n'); log('the sheet moved to C' + nowCycle + ' while the seats were asked — nothing written.'); return { on: true, closed: true }; }
  // agy 12-17 F3: /run-cycle can pass its pre-mortem while the seats are asked, and cycleCount moves only at Phase 10
  if (opts.apply && (opts.fireWindowOpen || fireWindowOpen)(root, cycle)) { fs.writeFileSync(file, JSON.stringify(state, null, 1) + '\n'); log('a fire started while the seats were asked — nothing written; the floor runs next hour.'); return { on: true, fence: true }; }
  const moveWeek = floorWeek(cycle);
  if (civic.appendMoveLedger) {
    state.refused = state.refused || {};
    const lines = plan.rejected.filter(r => r.moveId && !state.refused[r.moveId]).map(r => { state.refused[r.moveId] = r.reason; return { moveId: r.moveId, status: 'rejected', detail: 'not put to the council floor — ' + r.reason, at: new Date().toISOString() }; });
    if (lines.length) civic.appendMoveLedger(root, moveWeek, lines);
  }
  const fresh = await sheets.getSheetAsObjects('Initiative_Tracker');
  const freshById = {}; fresh.forEach((r, i) => { if (s(r.InitiativeID)) freshById[s(r.InitiativeID)] = { r, sheetRow: i + 2 }; });
  const { nextInitiativeId } = require('./createInitiative');
  const all = fresh.slice();
  let written = 0;
  for (const w of writes) {
    const it = w.it;
    if (it.kind === 'override') {
      // civic.55: only the override cells — Ballots, VoteCycle and Status 'vetoed' stay as the vote and her veto left them
      const cur = freshById[it.id];
      if (!cur) { log(it.id + ': not on the tracker now — override ballots not written'); continue; }
      if (s(cur.r.Status).toLowerCase() !== 'vetoed' || s(cur.r.OverrideOutcome)) { log(it.id + ': Status ' + s(cur.r.Status) + ' — the override is decided, ballots not rewritten'); continue; }
      if (s(cur.r.OverrideBallots) === w.cell && Number(cur.r.OverrideVoteCycle) === voteCycle) continue;
      await sheets.updateRowFields('Initiative_Tracker', cur.sheetRow, { OverrideBallots: w.cell, OverrideVoteCycle: voteCycle, LastUpdated: new Date().toISOString() });
      written++;
      continue;
    }
    if (it.source === 'row' || state.minted[it.key]) {
      const id = it.id || state.minted[it.key];
      const cur = freshById[id];
      if (!cur) { log(id + ': not on the tracker now — not written'); continue; }
      const st = s(cur.r.Status).toLowerCase();
      if (!isMotion(cur.r) || (st !== 'proposed' && st !== 'pending-vote')) { log(id + ': Status ' + st + ' — already decided, ballots not rewritten'); continue; }
      if (s(cur.r.Ballots) === w.cell && Number(cur.r.VoteCycle) === voteCycle && st === 'pending-vote') continue;   // nothing new — no hourly rewrite
      await sheets.updateRowFields('Initiative_Tracker', cur.sheetRow, { Ballots: w.cell, VoteCycle: voteCycle, Status: 'pending-vote', LastUpdated: new Date().toISOString() });
      written++;
    } else {
      const id = nextInitiativeId(all);
      const o = {}; head.forEach(h => { o[h] = ''; });
      Object.assign(o, { InitiativeID: id, Name: it.title, Type: 'motion', Status: 'pending-vote', VoteCycle: voteCycle,
        AffectedNeighborhoods: it.hoods.join(', '), Notes: 'Proposed by ' + it.proposer + ' in C' + it.proposedCycle + (it.why ? ': ' + it.why.slice(0, 400) : '.'),
        Proposer: it.proposer, ProposingOffice: it.office, ProposedCycle: it.proposedCycle, Mold: it.mold, Ballots: w.cell, LastUpdated: new Date().toISOString() });
      await sheets.appendRows('Initiative_Tracker', [head.map(h => o[h])]);
      all.push({ InitiativeID: id });
      state.minted[it.key] = id;
      fs.writeFileSync(file, JSON.stringify(state, null, 1) + '\n');   // the mint is on file before anything else can fail
      // the week's record says where the proposal went, so the Sunday close (fold, clerk, directive) leaves it alone
      if (civic.appendMoveLedger) civic.appendMoveLedger(root, moveWeek, [{ moveId: it.moveId, status: 'floor', detail: 'on the council floor as ' + id + ', vote at C' + voteCycle, at: new Date().toISOString() }]);
      log(it.moveId + ' → ' + id + ' minted');
      written++;
    }
  }
  fs.writeFileSync(file, JSON.stringify(state, null, 1) + '\n');
  log(written + ' row(s) written, dated C' + voteCycle + '.');
  return { on: true, items: plan.items.length, asked, answered, written, writes };
}

module.exports = { fireWindowOpen, planFloor, ballotPrompt, parseBallots, ballotCell, parseBallotCell, districtNumberLines, councilSeats, run, MAX_TRIES };

if (require.main === module) {
  require('../lib/env');
  const argv = process.argv.slice(2);
  const arg = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
  const sid = arg('--sheet-id', null);
  if (sid) process.env.GODWORLD_SHEET_ID = sid;   // after lib/env (DEPLOY.md trap 2b)
  run({ root: arg('--root', undefined), promptDump: arg('--prompt-dump', undefined), cycle: arg('--cycle', null), apply: argv.includes('--apply'), noCalls: argv.includes('--no-calls'), force: argv.includes('--force'), sheets: require('../lib/sheets') })
    .then(r => { console.log(JSON.stringify({ on: r.on, items: r.items || 0, asked: r.asked || 0, written: r.written || 0, dry: !!r.dry })); })
    .catch(e => { console.error('civicFloor failed: ' + e.message); process.exit(1); });
}
