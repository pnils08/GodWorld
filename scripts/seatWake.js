'use strict';
/**
 * scripts/seatWake.js — a council seat's work wake (pipeline.110 Task 11, cut 1).
 * Spec: output/engine-sheet/2026-12-01-t11/d5-seat-build-spec.md (it holds over the plan's earlier text).
 *
 * The seat wakes on the mold the workers wake on (scripts/workerWake.js): who she is off the sheet, one job sentence, a
 * lean pack of this Cycle, the full record behind tools, the task last. Nothing tells her what to say, what to vote or
 * what to propose: no persona file, no faction or tone line, nothing from buildCivicOfficeSlice's pack (that shape was
 * rejected 2026-11-15). Each block is the tab's own rows, titled by what they are — nothing picked, ranked or worded.
 *
 * SEAT_LIVE is the switch. It ships EMPTY: no seat wakes on this template until the builder names one, and every shared
 * path (the move gate, the tool loop, workerAsk, the Thursday pack, the floor, runDatawake) behaves as before while it is.
 *
 * Callers: cron-civic-run.js runSeatDatawake / runDatawake (a live seat), civicFloor.js (identity, a live seat's system
 * turn). Every read goes through `deps` for tests.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const W = require('./workerWake');
const { getNeighborhoodsForDistricts } = require('../lib/districtMap');
const { isJobDaypart } = require('../lib/jobStatementRows');

// The seats that wake on this template. COUNCIL-D5 on the builder's word 2026-12-10 ("New setup", with city hall's crons
// back on: "All five, now"); the other eight stay on their persona files.
const SEAT_LIVE = new Set(['COUNCIL-D5']);
const isSeatLive = (officeId) => SEAT_LIVE.has(String(officeId || ''));
const SEAT_RE = /^COUNCIL-D([1-9])$/;
// cut 2 — the door-knock's own switch (builder 2026-12-01: "yes you can build the canvass as a door knock"). Empty: no seat
// is offered the canvass tool until the builder names one, so D5's trial 2 can run with it off. A --no-write trial turns it
// on for its one wake (cron-civic-run.js --canvass).
const CANVASS_LIVE = new Set();
const isCanvassOn = (officeId) => CANVASS_LIVE.has(String(officeId || ''));

// MIRROR of phase05-citizens/updateCivicApprovalRatings.js CHALLENGER_NAMED_BELOW_ / SEAT_LOST_BELOW_ (engine.94 B.3 v3,
// builder 2026-10-08: "a civic office loses its seat at 30, at 40 the challenger is named"). Pinned by seatWake.test.js.
const CHALLENGER_NAMED_BELOW = 40;
const SEAT_LOST_BELOW = 30;
const APPROVAL_RULE = 'A challenger is named below ' + CHALLENGER_NAMED_BELOW + '; below ' + SEAT_LOST_BELOW + ' the challenger takes the seat.';

// The wake's allowance, counted by the executor: reads, asks and moves apart, so none spends another's. An ask is counted by
// workerAsk's own cap (its tool says "Up to 2 asks"; trial 2 2026-12-10, agy 4.1: a shared read pool refused her second ask
// unsaid, and she told Mara's record she had asked). The loop's own cap is set past all three (reads and asks twice over: a
// call refused as spent is still a loop call), for the seat call only.
const READS_PER_WAKE = 6;
const MOVES_PER_WAKE = 3;
const ASKS_PER_WAKE = require('./workerAsk').ASKS_PER_WAKE;
const LOOP_CALLS = (READS_PER_WAKE + ASKS_PER_WAKE) * 2 + MOVES_PER_WAKE;
const READS_SPENT = 'Your reads for this wake are spent.';
const MOVES_SPENT = 'Your moves for this wake are spent.';
const LATE_CALL = 'No more tool calls this wake.';
const CANVASSED = 'You have knocked on doors this wake already.';
const REFLECTION_CYCLES = 3;   // the residents' words handed in the pack: this Cycle and the two before
// A life line lived out in the neighborhood (block 4b; builder 2026-12-10, "Out in the hood only", then "Tighten it": only
// moments tied to a place or the neighborhood scene). Pure, on the line's EventTag: a place (place: / venue: name one; at: is a
// kind of place — alone it is only ever "school", and school counts: builder 2026-12-10 "School counts", agy fold H.1)
// keeps it; a tagged source keeps it only when the source is the street, the civic news, the hood's quality of life, First
// Friday, a holiday or a faith service; an untagged engine line keeps it when its head is the hood's scene. The private
// rest (home, family, reflection, identity, media, community life with no place, the hood's mood read inward) stays out.
const OUT_SOURCES = new Set(['neighborhood', 'civicNews', 'qol', 'firstFriday', 'holiday', 'faith']);
const SCENE_HEAD = /^(Neighborhood|Civic Perception|FirstFriday|Holiday|Friction|Strain|Cultural)(-|$)/;
function outInTheHood(tag) {
  const t = String(tag == null ? '' : tag);
  if (/\|(place|venue|at):/.test(t)) return true;
  const src = t.match(/(?:^|\|)source:([A-Za-z]+)/);
  if (src) return OUT_SOURCES.has(src[1]);
  return SCENE_HEAD.test(t);
}

// A file that cannot be read throws, its fault in plain words (workerWake.readFault: no parser text, no errno name): an
// unreadable record is said as unreadable, never as empty (builder 2026-11-24, RECORD_DUTY). opts.missingIsNone: the file
// not existing is a true none yet (null), said by the caller with why. A file whose every line is torn is damaged; one torn
// line beside good rows is skipped (as workerWake.readJsonl).
function readJsonlFile(file, opts) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); }
  catch (e) { if (e.code === 'ENOENT' && opts && opts.missingIsNone) return null; throw new Error(W.readFault(e)); }
  const out = [];
  let torn = 0;
  for (const l of text.split('\n')) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch (e) { torn++; } }
  if (torn && !out.length) throw new Error('the file is damaged');
  return out;
}
function defaults(deps) {
  const d = deps || {};
  const root = d.root || ROOT;
  return {
    root,
    sheets: d.sheets || require('../lib/sheets'),
    // no prev file is none yet: dumpBeatTabs.js publishGeneration leaves prev/ empty on its first publish (as workerWake readPrev)
    readPrev: d.readPrev || ((tab) => readJsonlFile(path.join(root, 'output', 'beats', 'prev', tab + '.jsonl'), { missingIsNone: true })),
    readPrevMeta: d.readPrevMeta || (() => {
      let text; try { text = fs.readFileSync(path.join(root, 'output', 'beats', 'prev', 'meta.json'), 'utf8'); }
      catch (e) { if (e.code === 'ENOENT') return null; throw new Error(W.readFault(e)); }
      try { return JSON.parse(text); } catch (e) { throw new Error(W.readFault(e)); }
    }),
    // the snapshot is written every Cycle by the engine's dump: missing is unreadable, not none
    ledgerRows: d.ledgerRows ? () => d.ledgerRows : (() => readJsonlFile(path.join(root, 'output', 'simulation_ledger_snapshot.jsonl')).filter((x) => x && x.POPID)),
    loadMolds: d.loadMolds || (() => require('../lib/civicMolds').loadMoldsFromBeats(root)),
  };
}
const s = (v) => String(v == null ? '' : v).trim();
const low = (v) => s(v).toLowerCase();
const cell = (v) => String(v == null ? '' : v).replace(/\s*\n\s*/g, ' / ');
const CHAIN_PROSE_COLS = W.CHAIN_PROSE_COLS;
const fields = (row, skip) => Object.keys(row).filter((k) => k && !(skip || []).includes(k) && s(row[k]) !== '').map((k) => k + ': ' + cell(row[k])).join('\n');
const andList = (xs) => (xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);

// ---- the seat off the office map ----
function seatOffice(officeId, officeMap) {
  const m = SEAT_RE.exec(String(officeId || ''));
  if (!m) throw new Error('no seat template for ' + officeId + ' (cut 1: the district council seats)');
  const found = ((officeMap || {}).offices || []).find((o) => o.officeId === officeId);
  if (!found) throw new Error('no office row for ' + officeId);
  const district = 'D' + m[1];
  return Object.assign({}, found, { agentDir: found.agentDir || 'civic-office-council-d' + m[1], district: found.district || district, n: m[1], hoods: getNeighborhoodsForDistricts(district) });
}
// The job sentence (the spec's, for D5; the district and its neighborhoods off lib/districtMap.js for any seat).
function jobSentence(office) {
  return 'You hold District ' + office.n + ' on the city council — ' + andList(office.hoods) + '. Your job is your district: what its people need, how it is ' +
    'doing, and what the city builds and runs there. You bring motions for your district to the council floor and you cast a ballot on every motion ' +
    'put to it; you answer for your district and your record when the Mayor, the council or the press ask. Your approval is your district\'s judgment of you. ' +
    // pipeline.110 D5 steer (builder 2026-12-14: "She should be steered to what benefits her district, what's the needs are,
    // making sure an iniative in her name doesn't get stuck"; the words approved as drafted)
    'Spend your week on what will benefit your district: what its people need, read from what they lived and put on the record. ' +
    'Keep any initiative in your name moving; one that sits too long without progress stalls.';
}
// The words her memory is searched on when nobody has asked her anything: her seat's own nouns, nothing picked out of the data.
const memoryKey = (office) => 'District ' + office.n + ', ' + office.hoods.join(', ') + ', the city council';
// How she is named to a worker she asks (workerAsk.askerLineFor takes the whole line from the caller).
const askerLine = (office) => 'Councilmember ' + s(office.holder) + ', District ' + office.n;
function systemTurn(who, office, memory) {
  return [who.line, '', jobSentence(office) + ' ' + W.RECORD_DUTY]
    .concat(memory.entries.length ? ['', 'From your own memory:', ...memory.entries.map((m) => '- (' + m.when + ') ' + m.text)] : []).join('\n');
}
// Who she is, alone: the system turn her weekday wake opens with (the floor opens a live seat with it).
async function identity(officeId, officeMap, deps) {
  const office = seatOffice(officeId, officeMap);
  const who = await W.whoTheyAre(office.popid, deps);
  const memory = await W.gatherMemory(office.popid, memoryKey(office), deps);
  return systemTurn(who, office, memory);
}

// ---- the reads behind the blocks ----
// The neighborhood map as it stands: the newest Cycle's rows (all of them when the tab carries no Cycle).
function currentMap(rows) {
  const cyc = rows.map((r) => Number(r.Cycle)).filter((x) => isFinite(x) && x > 0);
  if (!cyc.length) return rows;
  const maxC = Math.max(...cyc);
  return rows.filter((r) => Number(r.Cycle) === maxC);
}
// child area -> parent hood off the map's own ChildAreas column (the slice's reader, rows only). A map it cannot read
// throws to the caller, which says so: a child-area resident is never dropped as if absent.
function childToParent(mapRows) {
  return require('./buildCivicOfficeSlice').childToParentFromAudit({ snapshots: { Neighborhood_Map: mapRows } });
}
const foldWith = (c2p) => (h) => { const k = low(h); return (c2p && Object.prototype.hasOwnProperty.call(c2p, k) && c2p[k]) || s(h); };
// Every move the city's offices filed, folded last-line-wins per moveId across the week files (as loadMoveLedgerFolded,
// cron-civic-run.js): a status line (moveId, status, detail) carries no popid, so the fold comes before the pick.
// unread: collects what could not be read (the rest is still read). No moves folder is none yet: every writer
// (cron-civic-run.js appendMoveLedger, civicActionSession.js appendSession) makes it on the first move. Any other fault on
// the folder, or a file it lists that cannot be read, is unreadable, never skipped.
function foldedMoves(root, unread) {
  const dir = path.join(root, 'output', 'cron-civic', 'moves');
  let files = [];
  try { files = fs.readdirSync(dir).filter((x) => /^moves_c\d+\.jsonl$/.test(x)); }
  catch (e) { if (e.code !== 'ENOENT') unread.push('the moves folder (' + W.readFault(e) + ')'); return []; }
  files.sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const byId = new Map();
  for (const f of files) {
    let rows;
    try { rows = readJsonlFile(path.join(dir, f)); } catch (e) { unread.push('Cycle ' + f.match(/\d+/)[0] + ' (' + e.message + ')'); continue; }
    for (const m of rows) if (m && m.moveId) byId.set(m.moveId, Object.assign({}, byId.get(m.moveId), m));
  }
  return [...byId.values()];
}

// The harness for one seat's wake. opts: { officeId, cycle, officeMap, date?, gate?, deps? }
//   gate: the seat's move-gate context (cron-civic-run.js seatGateContext): her open question and the floor's molds.
// -> { office, system, user, memory, records, blocks, last, unreadable, floorOn }
async function buildWake(opts) {
  const o = opts || {};
  const d = defaults(o.deps);
  const office = seatOffice(o.officeId, o.officeMap);
  const cycle = Number(o.cycle);
  const date = o.date || new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
  const gate = o.gate || {};
  const who = await W.whoTheyAre(office.popid, o.deps);
  const memory = await W.gatherMemory(office.popid, memoryKey(office), o.deps);
  const cache = {};
  const tab = (name) => (cache[name] = cache[name] || d.sheets.getSheetAsObjects(name));
  const blocks = [], records = {}, unreadable = [];
  const add = async (title, read) => {
    let pack, whole;
    let unread = [];
    try { const r = await read(); if (r == null) return; pack = typeof r === 'string' ? r : r.pack; whole = typeof r === 'string' ? r : r.whole; unread = (typeof r === 'object' && r.unread) || []; }
    catch (e) { pack = whole = 'unavailable (' + ((e && e.message) || e) + ')'; }
    if (/^(unavailable|unreadable)\b/.test(pack)) unreadable.push(title + ': ' + pack);
    unread.forEach((u) => unreadable.push(title + ': ' + u));   // a part of the block that could not be read, said in it
    blocks.push({ title, text: pack });
    records[title] = whole;
  };
  // the dump before this one: none yet (no file) is "not on file"; a fault reading it is said as unreadable where it is used
  let prevMeta = null, prevFault = null;
  try { prevMeta = d.readPrevMeta(); } catch (e) { prevFault = 'the last dump\'s record (' + e.message + ')'; }
  const prevIsLast = !!(prevMeta && Number(prevMeta.cycle) === cycle - 1);
  const readPrev = (tab) => { if (prevFault) throw new Error(prevFault); try { return d.readPrev(tab); } catch (e) { throw new Error('last Cycle\'s ' + tab + ' (' + e.message + ')'); } };

  // 1 her approval: the office ledger's row, last Cycle's off the dump before it, the engine's own line, the rule
  await add('Your approval', async () => {
    const row = (await tab('Civic_Office_Ledger')).find((r) => s(r.OfficeId) === office.officeId);
    let prevRows = null, prevIssue = null;
    try { prevRows = prevFault || prevIsLast ? readPrev('Civic_Office_Ledger') : null; } catch (e) { prevIssue = e.message; }
    const prow = prevRows && prevRows.find((r) => s(r.OfficeId) === office.officeId);
    const rip = (await tab('Ripple_Ledger')).filter((r) => s(r.CauseType) === 'approval-shift' && s(r.CauseId) === office.officeId);
    const now = rip.filter((r) => Number(r.Cycle) === cycle);
    const lines = [
      'Approval, Cycle ' + cycle + ': ' + (row && s(row.Approval) !== '' ? s(row.Approval) : 'not on the office ledger'),
      'Approval, Cycle ' + (cycle - 1) + ': ' + (prevIssue ? 'unreadable (' + prevIssue + ')' : prow && s(prow.Approval) !== '' ? s(prow.Approval) : 'not on file'),
      'The engine\'s line for Cycle ' + cycle + ': ' + (now.length ? now.map((r) => cell(r.CauseDetail) + ' (Magnitude ' + s(r.Magnitude) + ')').join(' / ') : 'none'),
      APPROVAL_RULE,
    ];
    const hist = rip.slice().sort((a, b) => Number(b.Cycle) - Number(a.Cycle));
    return { pack: lines.join('\n'), whole: lines.join('\n') + '\nThe engine\'s line, every Cycle on the ripple ledger:\n' +
      (hist.length ? hist.map((r) => 'Cycle ' + s(r.Cycle) + ': ' + cell(r.CauseDetail) + ' (Magnitude ' + s(r.Magnitude) + ')').join('\n') : 'none'),
      unread: prevIssue ? [prevIssue] : [] };
  });

  // 2 each hood of hers: its map row, every column, last Cycle's value beside each
  // the child areas fold to their hood off the map's ChildAreas: when they cannot be read, every block that places a
  // resident or a row by neighborhood says so (a child-area resident is never dropped as if absent)
  let mapRows = [], c2p = {}, c2pIssue = null;
  try { mapRows = currentMap(await tab('Neighborhood_Map')); } catch (e) { mapRows = null; }
  if (mapRows === null) c2pIssue = 'the neighborhood map could not be read, so its child areas could not be read';
  else { try { c2p = childToParent(mapRows); } catch (e) { c2p = {}; c2pIssue = 'the neighborhood map\'s child areas could not be read'; } }
  const fold = foldWith(c2p);
  let prevMap = null, prevMapIssue = null;
  try { prevMap = readPrev('Neighborhood_Map'); } catch (e) { prevMapIssue = e.message; }
  for (const hood of office.hoods) {
    const row = (mapRows || []).find((r) => low(r.Neighborhood) === low(hood));
    await add(hood + ', Cycle ' + (row && s(row.Cycle) ? s(row.Cycle) : cycle), async () => {
      if (mapRows === null) throw new Error('the neighborhood map could not be read');
      const notes = [], unread = [];
      if (c2pIssue) { notes.push('(' + c2pIssue + ')'); unread.push(c2pIssue); }
      if (!row) { const t = notes.concat(['no row for ' + hood + ' on the neighborhood map']).join('\n'); return { pack: t, whole: t, unread }; }
      const prow = (prevMap || []).find((r) => low(r.Neighborhood) === low(hood) && (s(r.Cycle) ? Number(r.Cycle) === cycle - 1 : prevIsLast));
      if (prevMapIssue) { notes.push('(last Cycle\'s row is unreadable: ' + prevMapIssue + ')'); unread.push(prevMapIssue); }
      else if (!prow) notes.push('(last Cycle\'s row is not on file)');
      const lines = Object.keys(row).filter((k) => k).map((k) => k + ': ' + cell(row[k]) +
        (prow && !['Neighborhood', 'Cycle', 'Timestamp'].includes(k) && k in prow ? ' (Cycle ' + (cycle - 1) + ': ' + cell(prow[k]) + ')' : ''));
      const text = notes.concat(lines).join('\n');
      return { pack: text, whole: text, unread };
    });
  }

  // 3 its people: the demographics row per hood
  await add('Its people', async () => {
    const demo = await tab('Neighborhood_Demographics');
    return office.hoods.map((h) => { const r = demo.find((x) => low(x.Neighborhood) === low(h)); return r ? fields(r) : 'Neighborhood: ' + h + '\nno row'; }).join('\n\n');
  });

  // 4 what her hoods' residents put on the record: every Reflection_Intake row by a resident who lives there (office
  // holders and job dayparts out), this Cycle and the two before in the pack, every Cycle in the record, newest first
  const officePops = new Set([...((o.officeMap || {}).offices || []), ...((o.officeMap || {}).projects || [])].map((x) => s(x.popid).toUpperCase()).filter(Boolean));
  let intake = null, intakeIssue = null, ledger = null;
  try { intake = await tab('Reflection_Intake'); } catch (e) { intakeIssue = 'Reflection_Intake could not be read: ' + e.message; }
  let ledgerFault = '';
  try { ledger = d.ledgerRows(); } catch (e) { ledger = null; ledgerFault = ' (' + e.message + ')'; }
  if (!intakeIssue && !ledger) intakeIssue = 'the citizen ledger snapshot could not be read' + ledgerFault + ', so no resident can be placed in a neighborhood';
  if (!intakeIssue && c2pIssue) intakeIssue = c2pIssue + ', so a resident of a child area cannot be placed in a neighborhood';
  const home = new Map(); (ledger || []).forEach((r) => home.set(s(r.POPID).toUpperCase(), { hood: fold(r.Neighborhood), name: s(r.Name) || [r.First, r.Last].filter(Boolean).join(' ') }));
  const lo = cycle - REFLECTION_CYCLES + 1;
  for (const hood of office.hoods) {
    await add('What ' + hood + '\'s residents put on the record', async () => {
      if (intakeIssue) return 'unreadable (' + intakeIssue + ')';
      const mine = intake.map((r, i) => [r, i]).filter(([r]) => {
        const pop = s(r.POPID).toUpperCase(), h = home.get(pop);
        return pop && !officePops.has(pop) && !isJobDaypart(r.Daypart) && h && low(h.hood) === low(hood) && Number.isInteger(Number(r.Cycle)) && Number(r.Cycle) >= 1 && Number(r.Cycle) <= cycle;
      }).sort((a, b) => Number(b[0].Cycle) - Number(a[0].Cycle) || a[1] - b[1]).map(([r]) => r);
      const cols = (rs) => ['Cycle', 'Name', 'POPID'].concat(Object.keys(rs[0]).filter((k) => k && !['Cycle', 'POPID', 'Timestamp'].includes(k)));
      const view = (rs) => W.table(rs.map((r) => Object.assign({}, r, { Name: home.get(s(r.POPID).toUpperCase()).name })), cols(rs));
      const recent = mine.filter((r) => Number(r.Cycle) >= lo);
      return { pack: recent.length ? view(recent) : 'none in Cycles ' + Math.max(1, lo) + '–' + cycle, whole: mine.length ? view(mine) : 'none' };
    });
  }

  // 4b what her hoods' residents lived out in the neighborhood this Cycle (pipeline.110 Task 11, builder 2026-12-10: "Show
  // her district" — "Out in the hood only" — "Tighten it"): every LifeHistory_Log line of this Cycle by a resident who lives
  // there (placed as block 4 places them; office holders out) that outInTheHood keeps. The engine's own line, whole, named.
  let lifeRows = null, lifeIssue = null;
  try { lifeRows = await tab('LifeHistory_Log'); } catch (e) { lifeIssue = 'LifeHistory_Log could not be read: ' + e.message; }
  if (!lifeIssue && !ledger) lifeIssue = 'the citizen ledger snapshot could not be read' + ledgerFault + ', so no resident can be placed in a neighborhood';
  if (!lifeIssue && c2pIssue) lifeIssue = c2pIssue + ', so a resident of a child area cannot be placed in a neighborhood';
  for (const hood of office.hoods) {
    await add('What ' + hood + '\'s residents lived out in the neighborhood, Cycle ' + cycle, async () => {
      if (lifeIssue) return 'unreadable (' + lifeIssue + ')';
      const seen = new Set();
      const lines = lifeRows.filter((r) => {
        const pop = s(r.POPID).toUpperCase(), h = home.get(pop);
        return pop && !officePops.has(pop) && h && low(h.hood) === low(hood) && Number(r.Cycle) === cycle && outInTheHood(r.EventTag);
      }).map((r) => {
        const text = s(r.EventText).replace(/(\s*\[[^\]]*\])+\s*$/, '').trim();   // the engine's trailing marks are its bookkeeping
        return text ? '- ' + home.get(s(r.POPID).toUpperCase()).name + ' (' + s(r.POPID).toUpperCase() + '): ' + text : '';
      }).filter((l) => l && !seen.has(l) && seen.add(l));
      return lines.length ? lines.join('\n') : 'none this Cycle';
    });
  }

  // 5 what the city runs in her district: the tracker's rows naming a hood of hers; the treasury's expenses filed to her district
  const mineHood = (v) => s(v).split(/[,;]+/).map(s).filter(Boolean).some((h) => office.hoods.map(low).includes(low(fold(h))));
  await add('What the city runs in your district', async () => {
    const t = (await tab('Initiative_Tracker')).filter((r) => mineHood(r.AffectedNeighborhoods));
    let spend, treasuryIssue = null;   // agy 2026-12-01 cut-1 #2: a treasury read fault is on w.unreadable too
    try {
      const x = (await tab('City_Treasury')).filter((r) => s(r.Entry).toUpperCase() === 'EXPENSE' && String(r.Note == null ? '' : r.Note).startsWith('D' + office.n + ' '));
      spend = x.length ? W.table(x, ['Cycle', 'Entry', 'Amount', 'Counterparty', 'BalanceAfter', 'Note']) : 'none';
    } catch (e) { spend = 'unavailable (' + e.message + ')'; treasuryIssue = 'City_Treasury could not be read: ' + e.message; }
    // The wake holds each row without the Sunday chain's two prose columns (the old filing loop's next step and its
    // running notes — builder 2026-11-30: filed paperwork is old code); record_read holds every column as the sheet does.
    const text = (skip) => (c2pIssue ? '(' + c2pIssue + ': a row naming only a child area of yours is not placed here)\n' : '') +
      (t.length ? t.map((r) => fields(r, skip)).join('\n\n') : 'no initiative on the city\'s tracker names ' + andList(office.hoods)) +
      '\n\nThe city treasury\'s expenses filed to District ' + office.n + ':\n' + spend;
    return { pack: text(CHAIN_PROSE_COLS), whole: text(), unread: [c2pIssue, treasuryIssue].filter(Boolean) };
  });

  // 5b her initiatives (pipeline.110 D5 steer, builder 2026-12-14; words approved as drafted): every tracker row brought by
  // her seat (ProposingOffice) or carrying her work (her work moves, or LastWorkSeat naming her office), each with the
  // city's own stall clock (lib/initiativePhaseContract.js stallClock = the engine's civicStallClock_) and the two dials.
  await add('Your initiatives', async () => {
    const C = require('../lib/initiativePhaseContract');
    const rows = await tab('Initiative_Tracker');
    const unread = [];
    let dials = null;
    try {
      const cfg = await tab('World_Config');
      // agy 12-14 #6: by header (Key / Value), whole Cycles 1-52 as the engine's contract requires
      const val = (k) => { const r = cfg.find((x) => s('Key' in x ? x.Key : x[Object.keys(x)[0]]) === k); const v = r ? Number('Value' in r ? r.Value : r[Object.keys(r)[1]]) : NaN; return Number.isInteger(v) && v >= 1 && v <= 52 ? v : null; };
      dials = { stall: val('civicStageStallCycles'), untended: val('civicStageUntendedStallCycles') };
      if (!dials.stall || !dials.untended) { unread.push('the stall clock\'s two settings are not on World_Config'); dials = null; }
    } catch (e) { unread.push('World_Config could not be read: ' + e.message); }
    const movesUnread = [];
    // agy 12-14 #3: a rejected work move is not work on it; #5: ids and seats matched without regard to case
    const worked = new Set(foldedMoves(d.root, movesUnread).filter((m) => s(m.popid).toUpperCase() === s(office.popid).toUpperCase() && s(m.type) === 'work' && low(m.status) !== 'rejected')
      .map((m) => low((m.payload || {}).initiativeId)).filter(Boolean));
    if (movesUnread.length) unread.push('your move record could not be read in full: ' + movesUnread.join('; '));
    const inMyName = (r) => low(r.ProposingOffice) === low(office.officeId);
    const mineRows = rows.filter((r) => inMyName(r) || worked.has(low(r.InitiativeID)) ||
      s(r.LastWorkSeat).split(/[,;]+/).map(low).includes(low(office.agentDir)));
    const bringer = (r) => {
      if (inMyName(r)) return 'in your name';
      const off = s(r.ProposingOffice).toUpperCase();
      const title = /^MAYOR/.test(off) ? 'Mayor ' : /^COUNCIL-D\d$/.test(off) ? 'Councilmember ' : '';
      return 'brought by ' + (s(r.Proposer) ? title + s(r.Proposer) : 'the city') + '; you have worked on it';
    };
    const words = (x) => { const t = s(x).replace(/-/g, ' '); return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; };
    const state = (r) => {
      const stage = s(r.Stage), phase = s(r.ImplementationPhase), work = Number(r.LastWorkCycle);
      const worked = isFinite(work) && work >= 1 ? ' Last worked Cycle ' + work + '.' : '';
      const st = low(r.Status);
      // agy 12-14 #2: a vote that ended it (failed, vetoed, an override that failed) is said as the tracker says it, before any clock
      // civic.55: what the Mayor did with a passed motion, as the row holds it (a blank Cycle cell is not said)
      let signCfg = null; try { const m = Object.prototype.hasOwnProperty.call(gate, 'moldCfg') ? gate.moldCfg : d.loadMolds(); signCfg = m && m.sign; } catch (_) { signCfg = null; }
      const inC = (x) => s(x) ? ' in Cycle ' + s(x) : '';
      if (low(r.Type) === 'motion' && signCfg && require('../lib/civicMolds').signGoverns(signCfg, Number(r.VoteCycle))) {
        if (st === 'vetoed' && !s(r.OverrideOutcome)) return 'Vetoed by the Mayor' + inC(r.MayoralActionCycle) + '; the council\'s override vote' + (s(r.OverrideVoteCycle) ? ' is dated Cycle ' + s(r.OverrideVoteCycle) : ' is not dated yet') + '.';
        if (st === 'passed' && s(r.OverrideOutcome).toUpperCase() === 'PASSED') return 'Passed; the Mayor vetoed it and the council overrode her' + inC(r.OverrideVoteCycle) + '.' + worked;
        if (st === 'passed' && low(r.MayoralAction) === 'signed') return 'Passed, signed by the Mayor' + inC(r.MayoralActionCycle) + '.' + worked;
        if (st === 'passed' && !s(r.MayoralAction)) return 'Passed' + inC(r.VoteCycle) + '; waiting on the Mayor to sign or veto it.';
      }
      if (['failed', 'vetoed', 'override-failed', 'rejected', 'withdrawn'].includes(st)) return words(st) + '.';
      if (st === 'proposed' || st === 'pending-vote' || (stage === 'Proposed' && !st)) return 'Proposed' + (s(r.ProposedCycle) ? ' Cycle ' + s(r.ProposedCycle) : '') + ', waiting on a vote.';
      if (!dials) return (words(stage) || words(phase) || 'No stage on the tracker') + '.' + worked;
      const k = C.stallClock({ stage, phase, cycle, lastStageChangeCycle: r.LastStageChangeCycle, lastWorkCycle: r.LastWorkCycle, stallCycles: dials.stall, untendedStallCycles: dials.untended });
      if (k.clock === 'untended') return stage + '. Last tended Cycle ' + k.reference + '. ' + (k.stalled ? 'It has gone ' + k.elapsed + ' Cycles with no one tending it, past the ' + k.limit + ' that stall it.' : 'It stalls after ' + k.limit + ' Cycles with no one tending it: ' + (k.limit - k.elapsed) + ' left.');
      if (k.clock === 'funded') return 'Funded since Cycle ' + k.reference + '. ' + (k.stalled ? 'It has gone ' + k.elapsed + ' Cycles without its next stage, past the ' + k.limit + ' that stall it.' : 'It stalls after ' + k.limit + ' Cycles without reaching its next stage: ' + (k.limit - k.elapsed) + ' left.');
      return (words(phase) || words(stage) || 'No stage on the tracker') + '.' + worked;
    };
    const lines = mineRows.map((r) => '- ' + s(r.InitiativeID) + ' "' + s(r.Name) + '" (' + bringer(r) + ')\n  ' + state(r));
    const none = mineRows.some(inMyName) ? '' : (lines.length ? '\n\n' : '') + 'None is in your name yet. One you bring to the floor is listed here as yours.';
    // agy 12-14 #1: a part that could not be read is said in the block too, as blocks 5 and 8 do
    const text = lines.join('\n') + none + (unread.length ? '\n(' + unread.join('; ') + ')' : '');
    return { pack: text, whole: text, unread };
  });

  // 6 the council floor: with the molds on, the motions waiting a vote, each kind and the city's money; off, the eight
  // categories and their bands
  const molds = Object.prototype.hasOwnProperty.call(gate, 'moldCfg') ? gate.moldCfg : d.loadMolds();
  const floorOn = !!(molds && molds.on && Object.keys(molds.molds || {}).length);
  await add('The council floor', async () => {
    const cm = require('../lib/civicMolds');
    if (floorOn) {
      const waiting = (await tab('Initiative_Tracker')).filter((r) => low(r.Type) === 'motion' && (['proposed', 'pending-vote'].includes(low(r.Status)) ||
        (low(r.Status) === 'vetoed' && !s(r.OverrideOutcome) && cm.signGoverns(molds.sign, Number(r.VoteCycle)))));   // civic.55: an override vote on the Mayor's veto waits on the council too
      let money = '', moneyIssue = null;
      try { money = cm.treasuryLine(await tab('City_Treasury'), waiting.filter((r) => low(r.Status) !== 'vetoed').reduce((a, r) => a + (molds.molds[low(r.Mold)] ? cm.motionCost(molds.molds[low(r.Mold)], r.ProposingOffice, r.AffectedNeighborhoods) : 0), 0)); } catch (e) { money = 'City treasury: unavailable (' + e.message + ')'; moneyIssue = 'City_Treasury could not be read: ' + e.message; }
      const floorText = ['Motions waiting on a vote:\n' + (waiting.length ? waiting.map((r) => fields(r)).join('\n\n') : 'none'),
        'The kinds a motion is brought as (' + molds.votesNeeded + ' YES votes of nine pass a motion):\n' + Object.keys(molds.molds).map((k) => '- ' + cm.moldLine(k, molds.molds[k], molds.failFactor)).join('\n'),
        money || 'City treasury: no balance on the treasury'].join('\n\n');
      return { pack: floorText, whole: floorText, unread: moneyIssue ? [moneyIssue] : [] };   // agy 2026-12-01 cut-1 #2
    }
    const { PROPOSAL_CATEGORIES, BUDGET_BANDS } = require('../lib/initiativePhaseContract');
    return 'The categories a proposal is filed under, each with its budget band:\n' + Object.keys(PROPOSAL_CATEGORIES).map((k) =>
      '- ' + k + ' — ' + PROPOSAL_CATEGORIES[k] + ': ' + (BUDGET_BANDS[k] ? cm.money(BUDGET_BANDS[k].min) + '–' + cm.money(BUDGET_BANDS[k].max) : 'no band')).join('\n');
  });

  // 7 Mara's question, only while one is open to her
  // every question open to her, each under its own id when more than one is open (agy 2026-12-01 cut-1 #3: only the first was shown)
  const confs = gate.confrontations || [];
  const qText = (c) => W.askAndWhy(c.sourceText) || s(c.demand) || 'unreadable (the question\'s text is not on file)';
  if (confs.length === 1) await add('Mara\'s question to you', async () => qText(confs[0]));
  else if (confs.length > 1) await add('Mara\'s questions to you', async () => confs.map((c) => '- ' + s(c.id) + ': ' + qText(c)).join('\n'));

  // 8 what she has done and said: her moves by POPID with each one's status, her ballots, her last statement
  const lastUnread = [];
  const last = W.lastReport(office.agentDir, date, { root: d.root }, lastUnread);
  await add('What you have done and said on the record', async () => {
    const unread = [], movesUnread = [];
    const mv = foldedMoves(d.root, movesUnread).filter((m) => s(m.popid).toUpperCase() === s(office.popid).toUpperCase())
      .sort((a, b) => Number(a.cycle) - Number(b.cycle) || s(a.at).localeCompare(s(b.at)));
    const said = (p) => Object.entries(p || {}).filter(([k, v]) => k !== 'source' && v != null && s(v) !== '').map(([k, v]) => k + ': ' + cell(Array.isArray(v) ? v.join(', ') : v)).join('; ');
    const moves = mv.map((m) => '- Cycle ' + s(m.cycle) + ', ' + s(m.type) + ': ' + said(m.payload) + ' — ' + (s(m.status) || 'pending') + (m.detail ? ' (' + cell(m.detail) + ')' : ''));
    let ballots;
    try {
      ballots = [];
      for (const r of await tab('Initiative_Tracker')) {
        // a Ballots cell that will not parse is named, never passed over: it may hold her ballot
        let b = null;
        if (s(r.Ballots)) {
          try { b = JSON.parse(s(r.Ballots)); } catch (e) { b = null; }
          if (!b || typeof b !== 'object' || Array.isArray(b)) { ballots.push('- ' + s(r.InitiativeID) + ': ballots could not be read'); unread.push(s(r.InitiativeID) + ': ballots could not be read'); continue; }
        }
        if (b && b[office.officeId]) ballots.push('- ' + s(r.InitiativeID) + ' "' + s(r.Name) + '": ' + b[office.officeId] + ' (Status: ' + (s(r.Status) || 'blank') + ')');
      }
    } catch (e) { ballots = null; unread.push('the tracker could not be read'); }
    if (movesUnread.length) unread.push('your move record could not be read in full: ' + movesUnread.join('; '));
    if (lastUnread.length) unread.push('your statement record could not be read in full: ' + lastUnread.join('; '));
    const movesText = movesUnread.length && !moves.length ? 'unavailable (your move record could not be read: ' + movesUnread.join('; ') + ')'
      : (moves.length ? moves.join('\n') : 'none yet') + (movesUnread.length ? '\n(your move record could not be read in full: ' + movesUnread.join('; ') + ')' : '');
    const lastText = last ? ' (Cycle ' + last.cycle + '):\n' + last.statement + (lastUnread.length ? '\n(a newer statement record could not be read: ' + lastUnread.join('; ') + ')' : '')
      : ':\n' + (lastUnread.length ? 'unavailable (your statement record could not be read: ' + lastUnread.join('; ') + ')' : 'none yet');
    const text = ['Your moves:\n' + movesText,
      'Your ballots:\n' + (ballots === null ? 'unavailable (the tracker could not be read)' : ballots.length ? ballots.join('\n') : 'none yet'),
      'Your last statement on the record' + lastText].join('\n\n');
    return { pack: text, whole: text, unread };
  });

  const task = 'Cycle ' + cycle + ', a working day in your seat. ' + W.ON_RECORD('statement');
  const user = blocks.map((b) => b.title + ':\n' + b.text).concat([task]).join('\n\n');
  return { office, system: systemTurn(who, office, memory), user, memory, records, blocks, last, unreadable: unreadable.concat((memory.failed || []).map((f) => 'memory: ' + f)), floorOn, task };
}

// ---- the tools: described; nothing says when to use one ----
const fn = (name, description, properties, required) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });
const CHECKED = ' Checked when you file it: the reply is "filed", or why it was not.';
const MOVE_TOOLS = new Set(['propose', 'answer', 'work', 'call_vote', 'renew', 'canvass']);
// The gate context with this wake's accepted moves laid over the week's record (status pending): a second call-vote or
// renewal on one row, or a second answer, is refused in one wake as the gate refuses it across wakes.
function stagedGate(gate, office, accepted) {
  const ledger = new Map(gate.moveLedger || []);
  const answered = new Set(gate.answeredConfrontationIds || []);
  (accepted || []).forEach((a, i) => {
    ledger.set('staged:' + i, { moveId: 'filed this wake', type: a.type, agentDir: office.agentDir, status: 'pending', payload: a.payload });
    if (a.type === 'answer') answered.add(a.payload.confrontationId);
  });
  return Object.assign({}, gate, { office, moveLedger: ledger, answeredConfrontationIds: answered });
}
// A probe amount inside a row's band, to ask the gate whether the row could be renewed at all.
function renewBand(row) {
  const { BUDGET_BANDS } = require('../lib/initiativePhaseContract');
  return BUDGET_BANDS[low(row && row.PolicyDomain)] || null;
}
// validate: cron-civic-run.js validateDatawakeMoves (passed in: this file never loads the cron script).
// canvass: offer the door-knock (the seat is on CANVASS_LIVE, or a trial turned it on).
function moveTools(wake, gate, validate, canvass) {
  const office = wake.office;
  const base = stagedGate(gate, office, []);
  const takes = (m) => validate([m], base).accepted.length > 0;
  const molds = gate.moldCfg;
  const floorOn = !!(molds && molds.on && Object.keys(molds.molds || {}).length);
  const { PROPOSAL_CATEGORIES } = require('../lib/initiativePhaseContract');
  const money = require('../lib/civicMolds').money;
  const out = [];
  const props = { title: { type: 'string' }, purpose: { type: 'string', description: 'what it is for, in your own words' },
    category: { type: 'string', enum: floorOn ? Object.keys(molds.molds) : Object.keys(PROPOSAL_CATEGORIES) },
    reach: { type: 'string', enum: ['hood', 'district'] },
    hoods: { type: 'array', items: { type: 'string', enum: office.hoods }, description: 'with reach hood: the neighborhoods of yours it reaches' } };
  if (!floorOn) props.budget = { type: 'string', description: 'a money string inside the category\'s band, as $12.5M' };
  out.push(fn('propose', (floorOn
    ? 'Bring a motion for your district to the council floor as one of the kinds (each kind\'s cost and effect is under The council floor), named and said in your own words; it reaches named neighborhoods of your district or the whole district. The nine seats vote on it.'
    : 'File a proposal for your district under one category with a budget inside the category\'s band (the bands are under The council floor), named and said in your own words; it reaches named neighborhoods of your district or the whole district.') + CHECKED,
  props, ['title', 'purpose', 'category', 'reach'].concat(floorOn ? [] : ['budget'])));
  const open = gate.confrontations || [];
  if (open.length === 1) out.push(fn('answer', 'Answer Mara Vance\'s question to you, on the record, in your own words.' + ' Her record holds your answer only when it is filed here.' + CHECKED, { text: { type: 'string' } }, ['text']));
  else if (open.length > 1) out.push(fn('answer', 'Answer one of Mara Vance\'s questions to you, on the record, in your own words.' + ' Her record holds your answer only when it is filed here.' + CHECKED,
    { question: { type: 'string', enum: open.map((c) => s(c.id)) }, text: { type: 'string' } }, ['question', 'text']));
  const board = [...(gate.boardIds || [])].sort();
  const work = board.filter((id) => takes({ type: 'work', initiativeId: id }));
  if (work.length) out.push(fn('work', 'Put your office\'s work this week on one initiative on your board.' + CHECKED, { initiativeId: { type: 'string', enum: work } }, ['initiativeId']));
  const call = board.filter((id) => takes({ type: 'call-vote', initiativeId: id }));
  if (call.length) out.push(fn('call_vote', 'Send a proposed initiative with no vote scheduled, whose kind carries no petition rule, to the council\'s vote next Cycle. Once per initiative a week.' + CHECKED,
    { initiativeId: { type: 'string', enum: call } }, ['initiativeId']));
  const rows = gate.trackerRows || [];
  const renew = board.map((id) => ({ id, band: renewBand(rows.find((r) => s(r.InitiativeID) === id)) }))
    .filter((x) => x.band && takes({ type: 'renew', initiativeId: x.id, amount: '$' + x.band.min }));
  if (renew.length) out.push(fn('renew', 'Ask the council to re-fund a running program on your board that is running low or ran dry; the council votes next week and the money lands the week after. ' +
    'The amount is inside the row\'s band: ' + renew.map((x) => x.id + ' ' + money(x.band.min) + '–' + money(x.band.max)).join('; ') + '.' + CHECKED,
  { initiativeId: { type: 'string', enum: renew.map((x) => x.id) }, amount: { type: 'string', description: 'a money string, as $4M' } }, ['initiativeId', 'amount']));
  if (canvass) out.push(fn('canvass', 'Knock on doors in a neighborhood of your district and ask the residents who answer, in your own words. ' +
    'Name the residents you want to see (people), or knock on whoever is home: up to three adults who live there answer, each as themselves, ' +
    'and you hear what each one says, word for word. What they tell you is theirs too: it goes on their own record. Once a wake.' +
    ' Checked when you knock: the reply is what each resident at the door said, or why no door was knocked.',
  { neighborhood: { type: 'string', enum: office.hoods }, ask: { type: 'string', description: 'what you ask at the door' },
    people: { type: 'array', items: { type: 'string' }, description: 'residents of that neighborhood, by name or POPID (up to three)' } }, ['neighborhood', 'ask']));
  return out;
}
// opts: { validate, askTool, canvass } — askTool: workerAsk.askWorkerTool({ seat: true }) (passed in: it reads the office map and
// profiles); canvass: the door-knock is offered (isCanvassOn or a trial)
function toolsFor(wake, gate, opts) {
  const o = opts || {};
  return W.TOOLS.concat(W.LEAN_TOOLS(Object.keys(wake.records || {})), o.askTool ? [o.askTool] : [], moveTools(wake, gate || {}, o.validate, !!o.canvass));
}
// A move tool's call as the gate's move.
function moveFrom(name, input, gate) {
  const i = input || {};
  if (name === 'propose') {
    const m = { type: 'propose', title: i.title, purpose: i.purpose, category: i.category, reach: i.reach };
    if (i.hoods != null) m.hoods = i.hoods;
    if (i.budget != null) m.budget = i.budget;
    return m;
  }
  if (name === 'answer') { const open = gate.confrontations || []; return { type: 'answer', confrontationId: open.length > 1 ? i.question : (open[0] || {}).id, text: i.text }; }
  if (name === 'call_vote') return { type: 'call-vote', initiativeId: i.initiativeId };
  if (name === 'renew') return { type: 'renew', initiativeId: i.initiativeId, amount: i.amount };
  // the gate and its readers (civicProblemContinuity, buildCivicOfficeSlice) read payload.hood; the note is her question
  if (name === 'canvass') return { type: 'canvass', hood: i.neighborhood, note: i.ask };
  return { type: 'work', initiativeId: i.initiativeId };
}
// The seat's executor. o: { office, gate, validate, readExec(name, input), ask: { run(input) }, doors? }. A move is checked
// against the gate when called and its verdict returned at once; an accepted one is STAGED (state.accepted) and written by
// the caller after the loop. One executor per attempt: a retry starts with nothing staged.
// doors (cut 2): { knock({ hood, ask, people }) -> { doors, none? } } — canvassDoors.knockDoors bound to the wake; the doors
// are voiced at once (nothing written) and staged on state.canvass for the caller to record after her wake lands.
function seatExecutor(o) {
  const state = { reads: 0, moves: 0, accepted: [], rejected: [], canvass: [] };
  const exec = async (name, input) => {
    if (MOVE_TOOLS.has(name)) {
      if (name === 'canvass' && !o.doors) return 'unknown tool ' + name;
      if (name === 'canvass' && state.canvass.length) return CANVASSED;
      if (state.moves >= MOVES_PER_WAKE) return MOVES_SPENT;
      state.moves++;
      const move = moveFrom(name, input, o.gate);
      if (name === 'canvass') return canvassMove(o, state, move, input || {});
      const v = o.validate([move], stagedGate(o.gate, o.office, state.accepted));
      if (v.accepted.length) { state.accepted.push(v.accepted[0]); return 'filed'; }
      const r = v.rejected[0] || { move, reason: 'not filed' };
      state.rejected.push(r);
      return 'not filed: ' + r.reason;
    }
    if (name === 'ask_worker') return o.ask ? o.ask.run(input || {}) : 'unknown tool ' + name;   // its own cap (workerAsk)
    if (state.reads >= READS_PER_WAKE) return READS_SPENT;
    state.reads++;
    return o.readExec(name, input || {});
  };
  return { exec, state };
}
// The door-knock as a move: the gate checks the hood first (her district), then the doors are knocked and she hears them.
// Filed with the residents who answered; no door reached at home = nothing filed. A record the draw needs that cannot be
// read is said as that, and nothing is knocked.
async function canvassMove(o, state, move, input) {
  const v = o.validate([move], stagedGate(o.gate, o.office, state.accepted));
  if (!v.accepted.length) { const r = v.rejected[0] || { move, reason: 'not filed' }; state.rejected.push(r); return 'not filed: ' + r.reason; }
  if (!s(move.note)) { const r = { move, reason: 'canvass-missing-ask' }; state.rejected.push(r); return 'not filed: ' + r.reason; }
  const people = Array.isArray(input.people) ? input.people : [];
  let k;
  try { k = await o.doors.knock({ hood: v.accepted[0].payload.hood, ask: move.note, people }); }
  catch (e) { const r = { move, reason: 'canvass-unavailable(' + ((e && e.message) || e) + ')' }; state.rejected.push(r); return 'not filed: ' + r.reason; }
  // every door failed on the voice's side (no resident chose anything): not a knock she made — nothing filed, and the
  // once-a-wake mark is not spent (agy 2026-12-03 cut-2 #3). Nobody at home (k.none) is a knock, and is kept.
  // judged over the residents actually voiced (agy 2026-12-03 re-review #1): a name nobody at home answers to is no fault
  const voiced = (k.doors || []).filter((x) => x.popid);
  if (voiced.length && voiced.every((x) => x.fault)) { const r = { move, reason: 'canvass-unavailable(no door could be reached: ' + voiced[0].fault + ')' }; state.rejected.push(r); return 'not filed: ' + r.reason; }
  state.canvass.push({ hood: v.accepted[0].payload.hood, ask: move.note, people, doors: k.doors || [], none: k.none || null });
  const answered = (k.doors || []).filter((x) => x.answer).map((x) => x.popid);
  if (answered.length) state.accepted.push({ type: 'canvass', payload: Object.assign({}, v.accepted[0].payload, { answered }) });
  return require('./canvassDoors').doorsText(v.accepted[0].payload.hood, k);
}

module.exports = { outInTheHood, CANVASS_LIVE, isCanvassOn, CANVASSED, canvassMove, SEAT_LIVE, isSeatLive, SEAT_RE, CHALLENGER_NAMED_BELOW, SEAT_LOST_BELOW, APPROVAL_RULE, READS_PER_WAKE, MOVES_PER_WAKE, ASKS_PER_WAKE, LOOP_CALLS,
  READS_SPENT, MOVES_SPENT, LATE_CALL, REFLECTION_CYCLES, MOVE_TOOLS, seatOffice, jobSentence, memoryKey, askerLine, identity, buildWake, foldedMoves,
  stagedGate, moveTools, toolsFor, moveFrom, seatExecutor, readJsonlFile };
