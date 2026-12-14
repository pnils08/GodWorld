// BENCH COPY 2026-12-14 of ../2026-12-10-e393/ab.js: --care reads the rows from this folder's lines.js (the original's crashes on main's hoisted functions); logic unchanged.
// engine.393 Task 4 — the A/B harness (plan Acceptance 1; agy F1.3: none existed). Runs generateCitizensEvents_ from two
// worktrees on one fixture with one seed and compares every citizen's LifeHistory cell, the LifeHistory_Log rows queued,
// the ledger rows' other cells, and the RNG call count.
//
//   node ab.js [seed] [--care]            base = /root/GodWorld-e390 (the branch e393 was cut from), cand = /root/GodWorld-e393
//
// Fixture: output/simulation_ledger_snapshot.jsonl (live ledger, every column) + ../2026-12-10-e390-u8/ecl-live.json (the
// live Event_Content_Ledger dump). Both arms load the same files from their own tree (sportsWeekRecord, the calendar's two
// sim-year functions, workLines, unemployment, the generator, the Phase-2 loader; careRule.js where it exists) and the same
// stubs; the real dial map, citizen memory and LifeHistory helpers come from each arm's own utilities/.
// Nothing set = careLinePoolsOn 0 (S.careRule {on:false}), no pool rows: the candidate must be byte-identical.
// --care: candidate with S.careRule {on:true} and three citizens planted in care — shows the switch moves only them and
//         who names them (prints the diff; not an identity check).
const fs = require('fs');
const path = require('path');
const BASE = process.env.AB_BASE || '/root/GodWorld-e390';
const CAND = process.env.AB_CAND || '/root/GodWorld-e393';
const seed = Number(process.argv[2]) || 393;
const CARE = process.argv.includes('--care');

function mulberry32(s) { return function () { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const snap = fs.readFileSync('/root/GodWorld/output/simulation_ledger_snapshot.jsonl', 'utf8').trim().split('\n').map(JSON.parse);
const HEADERS = Object.keys(snap[0]);
let ecl = JSON.parse(fs.readFileSync(path.join(__dirname, '../2026-12-10-e390-u8/ecl-live.json'), 'utf8'));
// --care: the 72 approved rows (lines.js) ride the fixture tab, as they will after the live write (plan §Order step 4)
if (CARE) { const argv = process.argv; process.argv = []; ecl = ecl.concat(require('./lines.js').rows().map(x => x.row)); process.argv = argv; }

function arm(W, careOn, plant) {
  const req = (p) => { delete require.cache[require.resolve(path.join(W, p))]; return require(path.join(W, p)); };
  const read = (p) => fs.existsSync(path.join(W, p)) ? fs.readFileSync(path.join(W, p), 'utf8') : '';
  const M = req('utilities/citizenDialMap.js'), C = req('utilities/compressLifeHistory.js'), CM = req('utilities/citizenMemory.js');
  // getCitizenDialBands_ reads citizenMemory.js's globals (deserialize_, DIALS, current_) as Apps Script's one scope does
  const DB = new Function(read('utilities/citizenMemory.js') + '\n' + read('utilities/compressLifeHistory.js') + '\nreturn getCitizenDialBands_;')();
  const g = {
    nudgesForEvent_: M.nudgesForEvent_, baseTag_: M.baseTag_, gradedTag_: M.gradedTag_,
    getGriefConfig_: C.getGriefConfig_, activeGriefFromRegisters_: C.activeGriefFromRegisters_, getCitizenDialBands_: DB,
    parseDialState_: C.parseDialState_,
    dialLadder_: CM.dialLadder_, dialPos_: CM.dialPos_, dialHigh_: CM.dialHigh_, dialLow_: CM.dialLow_,
    hoodTexturePool_: (ctx, hood, byLabel, bespoke) => (bespoke && bespoke[hood] ? bespoke[hood].slice() : []),
    Logger: { log() {} }, Utilities: { formatDate: () => 'STAMP' }, Session: { getScriptTimeZone: () => 'UTC' },
    inWorldStamp_: (ctx) => 'C' + ((ctx && ctx.config && ctx.config.cycleCount) || 0)
  };
  Object.assign(global, g);
  const cal = read('phase01-config/advanceSimulationCalendar.js');
  const simYear = cal.match(/function simYearFromCycle_[\s\S]*?\n}\n/)[0] + cal.match(/function simYearOf_[\s\S]*?\n}\n/)[0];
  const sports = read('phase02-world-state/applySportsSeason.js');
  const canon = sports.match(/var SPORTS_PHASE_ALIASES_ = \{[\s\S]*?\n\};\n/)[0] + sports.match(/var SPORTS_PHASE_DEPTH_ = \{[\s\S]*?\n\};\n/)[0] + sports.match(/function canonicalSportsPhase_[\s\S]*?\n}\n/)[0];
  const src = read('utilities/sportsWeekRecord.js') + simYear + canon + read('utilities/workLines.js') + read('utilities/unemployment.js') +
    read('utilities/careRule.js').replace(/if \(typeof module[\s\S]*$/, '') +
    // agy diff F4: the life-state gate (deriveLifeState_ / isEventEligible_ / eventClassFromTags_) and the media reader
    // (getMediaInfluencedEvent_, the file this build edits) ride in both arms, as Apps Script's one scope has them
    read('phase05-citizens/citizenContextBuilder.js') + read('phase07-evening-media/mediaFeedbackEngine.js') +
    read('phase05-citizens/generateCitizensEvents.js');
  const gen = new Function(src + '\nreturn generateCitizensEvents_;')();
  const loader = new Function(read('phase02-world-state/loadEventContentLedger.js') + '\nreturn loadEventContentLedger_;')();

  let calls = 0; const r0 = mulberry32(seed); const rng = () => { calls++; return r0(); };
  const rows = snap.map(o => HEADERS.map(h => (o[h] === undefined || o[h] === null) ? '' : o[h]));
  if (plant) plant(rows);
  const logs = [];
  const ctx = {
    now: new Date(0), rng,
    config: { cycleCount: 120, griefDurationCycles: 3, griefHolidayDurationCycles: 5, griefParticipationMultiplier: 0.8,
      griefPublicActivityMultiplier: 0.75, griefSupportMultiplier: 1.25, griefResponseChance: 0.35, gcSurfaceChance: 0.06,
      hoodFloorSurfaceQuota: 0, undockedCastN: 3, undockedGamePointsFrom: 0, undockedPilotLinesFromNight: 0 },
    ss: { getSheetByName: (n) => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => ecl }) } : null },
    summary: { cycleId: 120, cycle: 120, season: 'Winter', economicMood: 50, sportsSeason: 'regular-season' },
    ledger: { headers: HEADERS.slice(), rows, dirty: false },
    writeIntents: []
  };
  loader(ctx);
  ctx.summary.careRule = { on: !!careOn };
  // the LifeHistory_Log append rides queueAppendIntent_ / a batch; capture whatever the arm queues
  global.queueAppendIntent_ = (c, sheet, vals) => { logs.push([sheet, JSON.stringify(vals)]); };
  global.queueBatchAppendIntent_ = (c, sheet, vals) => { logs.push([sheet, JSON.stringify(vals)]); };
  gen(ctx);
  return { rows, calls, logs, intents: JSON.stringify(ctx.writeIntents), S: ctx.summary,
    lifeGate: /function deriveLifeState_/.test(src) && /function isEventEligible_/.test(src), media: /function getMediaInfluencedEvent_/.test(src) };
}

const PLANT = (rows) => {   // three adults into care, one each group (bench-only plants, never a sheet)
  const iSt = HEADERS.indexOf('Status'), iTier = HEADERS.indexOf('Tier'), iClock = HEADERS.indexOf('ClockMode');
  const pick = rows.map((r, i) => i).filter(i => /^active$/i.test(rows[i][iSt]) && String(rows[i][iClock]).toUpperCase() === 'ENGINE' && Number(rows[i][iTier]) >= 3).slice(10, 13);
  ['hospitalized', 'injured', 'detained'].forEach((st, k) => { rows[pick[k]][iSt] = st; });
  return pick;
};

if (!CARE) {
  const a = arm(BASE, false), b = arm(CAND, false);
  const iLife = HEADERS.indexOf('LifeHistory');
  let cellDiff = 0, lifeDiff = 0, first = '';
  for (let r = 0; r < a.rows.length; r++) for (let c = 0; c < HEADERS.length; c++) {
    if (String(a.rows[r][c]) !== String(b.rows[r][c])) { if (c === iLife) lifeDiff++; else cellDiff++; if (!first) first = HEADERS[c] + ' row ' + r; }
  }
  const lines = a.rows.reduce((t, r) => t + String(r[iLife]).split('\n').length, 0);
  console.log('seed ' + seed + ' | citizens ' + a.rows.length + ' | LifeHistory lines ' + lines);
  console.log('RNG calls base ' + a.calls + ' cand ' + b.calls);
  const fresh = (rs) => rs.reduce((t, r) => t + String(r[iLife]).split('\n').filter(l => /^C120 — /.test(l)).length, 0);
  const eclDrawn = (S) => Object.values((S.contentTelemetry && S.contentTelemetry.draws) || {}).reduce((t, n) => t + n, 0);
  console.log('this Cycle\'s new lines base ' + fresh(a.rows) + ' cand ' + fresh(b.rows) + ' | write intents queued base ' + JSON.parse(a.intents).length + ' cand ' + JSON.parse(b.intents).length);
  console.log('LifeHistory cells differing ' + lifeDiff + ' | other cells differing ' + cellDiff + (first ? ' (first: ' + first + ')' : ''));
  console.log('log appends base ' + a.logs.length + ' cand ' + b.logs.length + ' identical ' + (JSON.stringify(a.logs) === JSON.stringify(b.logs)));
  console.log('write intents identical ' + (a.intents === b.intents));
  console.log('life-state gate loaded: base ' + a.lifeGate + ' cand ' + b.lifeGate + ' | media reader loaded: base ' + a.media + ' cand ' + b.media);
  const same = a.calls === b.calls && lifeDiff === 0 && cellDiff === 0 && JSON.stringify(a.logs) === JSON.stringify(b.logs) && a.intents === b.intents;
  console.log(same ? 'IDENTICAL' : 'DIFFERENT');
  process.exit(same ? 0 : 1);
} else {
  let picked;
  const a = arm(CAND, false, (rows) => { picked = PLANT(rows); });
  const b = arm(CAND, true, PLANT);
  const iLife = HEADERS.indexOf('LifeHistory'), iPop = HEADERS.indexOf('POPID'), iSt = HEADERS.indexOf('Status');
  const careLines = new Set(ecl.filter(r => /^care\./.test(String(r[1]))).map(r => String(r[3])));
  console.log('planted: ' + picked.map(i => b.rows[i][iPop] + ' ' + b.rows[i][iSt]).join(', ') + ' | care rows on the fixture tab: ' + careLines.size);
  console.log('careNarrowed ' + b.S.engine393.careNarrowed + ' careEmpty ' + b.S.engine393.careEmpty + ' | RNG calls off ' + a.calls + ' on ' + b.calls);
  for (const i of picked) {
    const before = String(a.rows[i][iLife]).split('\n'), after = String(b.rows[i][iLife]).split('\n');
    const nb = before.filter(l => /^C120 — /.test(l)).length, na = after.filter(l => /^C120 — /.test(l)).length;
    console.log('  ' + b.rows[i][iPop] + ' (' + b.rows[i][iSt] + '): this Cycle\'s lines off ' + nb + ', on ' + na);
    after.filter(l => /^C120 — /.test(l)).forEach(l => { const t = l.replace(/^C120 — \[[^\]]*\] /, ''); console.log('      ' + (careLines.has(t) ? 'care  ' : 'OTHER ') + l); });
  }
  const pops = new Set(picked.map(i => String(b.rows[i][iPop]).toUpperCase()));
  let namedOff = 0, namedOn = 0;
  for (let r = 0; r < b.rows.length; r++) {
    if (picked.includes(r)) continue;
    const off = String(a.rows[r][iLife]).split('\n').filter(l => /^C120 — /.test(l)).join('\n');
    const on = String(b.rows[r][iLife]).split('\n').filter(l => /^C120 — /.test(l)).join('\n');
    for (const p of picked) { const nm = (b.rows[p][HEADERS.indexOf('First')] + ' ' + b.rows[p][HEADERS.indexOf('Last')]).trim(); if (off.includes(nm)) namedOff++; if (on.includes(nm)) namedOn++; }
  }
  console.log('other citizens\' lines naming a planted citizen: off ' + namedOff + ', on ' + namedOn);
}
