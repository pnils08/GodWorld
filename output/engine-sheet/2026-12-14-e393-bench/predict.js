// engine.393 Task 7 — offline band for arm c, written BEFORE any fire. Runs the merged e393 generator (ab.js's arm, the
// same loaded surface) on LIVE C120 (Simulation_Ledger + Event_Content_Ledger, read-only) + the 72 approved rows + the
// three W1 pool rows, with careLinePoolsOn 1 and the bench's seeded week (both clubs played; A's spring-training, Oaks
// early-season -> S.sportsSeason early-season, clubphase early-season). Counts sports.week.* and care.* lines over seeds.
//   node predict.js [nSeeds]      (live read cached in the scratchpad)
const fs = require('fs'), path = require('path');
const W = '/root/GodWorld-e393';
const CACHE = '/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e393/live-c120.json';
const NS = Number(process.argv[2]) || 12;
const L = require('./lines.js');
function mulberry32(s) { return function () { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
async function live() {
  if (fs.existsSync(CACHE)) return JSON.parse(fs.readFileSync(CACHE, 'utf8'));
  require('/root/GodWorld/lib/env');
  const sheets = require('/root/GodWorld/lib/sheets');
  const client = await sheets.getClient();
  const id = process.env.GODWORLD_SHEET_ID;
  const get = async (r) => (await client.spreadsheets.values.get({ spreadsheetId: id, range: r, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  const out = { ledger: await get('Simulation_Ledger'), ecl: await get('Event_Content_Ledger'), wc: await get('World_Config!A:B') };
  fs.writeFileSync(CACHE, JSON.stringify(out)); return out;
}
function arm(seed, ledger, ecl, careOn) {
  const req = (p) => { delete require.cache[require.resolve(path.join(W, p))]; return require(path.join(W, p)); };
  const read = (p) => fs.existsSync(path.join(W, p)) ? fs.readFileSync(path.join(W, p), 'utf8') : '';
  const M = req('utilities/citizenDialMap.js'), C = req('utilities/compressLifeHistory.js'), CM = req('utilities/citizenMemory.js');
  const DB = new Function(read('utilities/citizenMemory.js') + '\n' + read('utilities/compressLifeHistory.js') + '\nreturn getCitizenDialBands_;')();
  Object.assign(global, {
    nudgesForEvent_: M.nudgesForEvent_, baseTag_: M.baseTag_, gradedTag_: M.gradedTag_,
    getGriefConfig_: C.getGriefConfig_, activeGriefFromRegisters_: C.activeGriefFromRegisters_, getCitizenDialBands_: DB,
    parseDialState_: C.parseDialState_, dialLadder_: CM.dialLadder_, dialPos_: CM.dialPos_, dialHigh_: CM.dialHigh_, dialLow_: CM.dialLow_,
    hoodTexturePool_: (ctx, hood, byLabel, bespoke) => (bespoke && bespoke[hood] ? bespoke[hood].slice() : []),
    Logger: { log() {} }, Utilities: { formatDate: () => 'STAMP' }, Session: { getScriptTimeZone: () => 'UTC' },
    inWorldStamp_: (ctx) => 'C' + ((ctx && ctx.config && ctx.config.cycleCount) || 0)
  });
  const cal = read('phase01-config/advanceSimulationCalendar.js');
  const simYear = cal.match(/function simYearFromCycle_[\s\S]*?\n}\n/)[0] + cal.match(/function simYearOf_[\s\S]*?\n}\n/)[0];
  const sports = read('phase02-world-state/applySportsSeason.js');
  const canon = sports.match(/var SPORTS_PHASE_ALIASES_ = \{[\s\S]*?\n\};\n/)[0] + sports.match(/var SPORTS_PHASE_DEPTH_ = \{[\s\S]*?\n\};\n/)[0] + sports.match(/function canonicalSportsPhase_[\s\S]*?\n}\n/)[0];
  const src = read('utilities/sportsWeekRecord.js') + simYear + canon + read('utilities/workLines.js') + read('utilities/unemployment.js') +
    read('utilities/careRule.js').replace(/if \(typeof module[\s\S]*$/, '') +
    read('phase02-world-state/loadEventContentLedger.js') + read('phase05-citizens/citizenContextBuilder.js') + read('phase07-evening-media/mediaFeedbackEngine.js') + read('phase05-citizens/generateCitizensEvents.js');   // the loader too: the generator calls contentLedgerPoolWeightOf_ (one Apps Script scope)
  const gen = new Function(src + '\nreturn generateCitizensEvents_;')();
  const loader = new Function(read('phase02-world-state/loadEventContentLedger.js') + '\nreturn loadEventContentLedger_;')();
  const r0 = mulberry32(seed);
  const HEADERS = ledger[0].map(String);
  const rows = ledger.slice(1).map(r => HEADERS.map((h, i) => r[i] == null ? '' : r[i]));
  const ctx = {
    now: new Date(0), rng: r0,
    config: { cycleCount: 121, griefDurationCycles: 3, griefHolidayDurationCycles: 5, griefParticipationMultiplier: 0.8,
      griefPublicActivityMultiplier: 0.75, griefSupportMultiplier: 1.25, griefResponseChance: 0.35, gcSurfaceChance: 0.06,
      hoodFloorSurfaceQuota: 0, undockedCastN: 3, undockedGamePointsFrom: 0, undockedPilotLinesFromNight: 0 },
    ss: { getSheetByName: (n) => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => ecl }) } : null },
    summary: { cycleId: 121, cycle: 121, season: 'Winter', economicMood: 50, sportsSeason: 'early-season',
      sportsSeasonByTeam: { "A's": 'spring-training', Oaks: 'early-season' },
      sportsWeek: { "A's": { g: 1, w: 1, l: 0, lastGameRun: { dir: 'L', n: 1 } }, Oaks: { g: 1, w: 1, l: 0, lastGameRun: { dir: 'L', n: 1 } } } },
    ledger: { headers: HEADERS.slice(), rows, dirty: false }, writeIntents: []
  };
  loader(ctx);
  ctx.summary.careRule = { on: !!careOn };
  global.queueAppendIntent_ = () => {}; global.queueBatchAppendIntent_ = () => {};
  gen(ctx);
  return { HEADERS, rows, S: ctx.summary };
}
(async () => {
  const lv = await live();
  const cc = (lv.wc.find(r => r[0] === 'cycleCount') || [])[1];
  const add = L.rows().map(x => x.row).concat(L.POOLS);
  const ecl = lv.ecl.concat(add);
  const texts = {}; for (const r of add) if (r[0] === 'line') texts[r[3]] = r[1];
  const iSt = lv.ledger[0].indexOf('Status');
  const inCare = lv.ledger.slice(1).filter(r => /^(hospitalized|critical|injured|serious-condition|recovering|detained)$/i.test(String(r[iSt]).trim())).map(r => r[lv.ledger[0].indexOf('POPID')] + ' ' + r[iSt] + ' ' + r[lv.ledger[0].indexOf('ClockMode')]);
  console.log('live cycleCount ' + cc + ' | ledger rows ' + (lv.ledger.length - 1) + ' | ECL rows ' + (lv.ecl.length - 1) + ' | in care on live now: ' + (inCare.join(', ') || 'none'));
  const res = [];
  for (let s = 1; s <= NS; s++) {
    const a = arm(1000 + s, lv.ledger, ecl, true);
    const iLife = a.HEADERS.indexOf('LifeHistory'), iClock = a.HEADERS.indexOf('ClockMode');
    const by = {}, perRow = {}; let game2GAME = 0;
    for (const r of a.rows) for (const l of String(r[iLife]).split('\n')) {
      if (!/^C121 — /.test(l)) continue;
      const t = l.replace(/^C121 — \[[^\]]*\] /, ''); const pk = texts[t]; if (!pk) continue;
      by[pk] = (by[pk] || 0) + 1; perRow[t] = (perRow[t] || 0) + 1;
      if (/^sports/.test(pk) && String(r[iClock]).toUpperCase() === 'GAME') game2GAME++;
    }
    res.push({ seed: 1000 + s, by, maxPerRow: Math.max(0, ...Object.values(perRow)), game2GAME, careNarrowed: a.S.engine393.careNarrowed, careEmpty: a.S.engine393.careEmpty });
    console.log(JSON.stringify(res[res.length - 1]));
  }
  const g = res.map(r => r.by['sports.week.game'] || 0).sort((x, y) => x - y);
  console.log('sports.week.game over ' + NS + ' seeds: min ' + g[0] + ' median ' + g[Math.floor(g.length / 2)] + ' max ' + g[g.length - 1]);
})().catch(e => { console.error(e.stack || e); process.exit(1); });
