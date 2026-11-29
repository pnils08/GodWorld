// engine.371 bench read for Cycle <C>, label base | full. Dumps the week's life log (after-<label>.json) and counts the
// six old and six new strings by hood. On full: an old string on the fired Cycle is a FAIL; a new string on a hood whose
// label is not campus is a FAIL. Engine_Errors rows are counted.
//   node read.js <C> base|full
require('/root/GodWorld/lib/env');
const fs = require('fs');
const idm = fs.readFileSync('/root/GodWorld/output/engine-sheet/2026-11-24-e366/read.js', 'utf8').match(/GODWORLD_SHEET_ID = '([^']+)'/);
if (!idm) { console.error('no bench sheet id'); process.exit(2); }
process.env.GODWORLD_SHEET_ID = idm[1]; // the bench, never live; set after lib/env (DEPLOY.md trap 2b)
const sheets = require('/root/GodWorld/lib/sheets');
const C = String(process.argv[2]), LABEL = String(process.argv[3] || 'full');
const OLD = ['a campus quad', 'a student cafe', 'a student organization', 'sat in on an open campus lecture', 'browsed the campus bookstore', 'heard student voices drifting past'];
const NEW = ['a warehouse-campus yard', 'a converted-warehouse cafe', 'a warehouse-campus front desk', 'sat in on an open talk at a warehouse campus', 'browsed the reading shelf at a converted-warehouse cafe', 'heard the campus lunch crowd drifting past'];
(async () => {
  const log = (await sheets.getSheetAsObjects('LifeHistory_Log')).filter(r => String(r.Cycle) === C)
    .map(r => [String(r.POPID || '').trim().toUpperCase(), String(r.EventTag || ''), String(r.EventText || ''), String(r.Neighborhood || '')]);
  fs.writeFileSync(__dirname + '/after-' + LABEL + '.json', JSON.stringify({ log }));
  const label = {}; (await sheets.getSheetAsObjects('Neighborhood_Map')).forEach(r => { label[String(r.Neighborhood || r.Name)] = String(r.EmployerCharacter || ''); });
  const count = list => { const o = {}; for (const r of log) for (const s of list) if (r[2].indexOf(s) >= 0) { const k = s + ' | ' + r[3]; o[k] = (o[k] || 0) + 1; } return o; };
  const oldC = count(OLD), newC = count(NEW), problems = [];
  let ee; try { ee = (await sheets.getRawSheetData('Engine_Errors')).length - 1; } catch (x) { ee = 'unread: ' + x.message; }
  if (LABEL === 'full') {
    if (Object.keys(oldC).length) problems.push('old strings on the fired Cycle: ' + JSON.stringify(oldC));
    for (const k of Object.keys(newC)) { const hood = k.split(' | ')[1]; if (label[hood] !== 'campus') problems.push('new string off a campus street: ' + k + ' (' + label[hood] + ')'); }
  }
  const drawn = Object.keys(LABEL === 'full' ? newC : oldC).length;
  console.log(JSON.stringify({ label: LABEL, cycle: C, logRows: log.length, westOakland: log.filter(r => r[3] === 'West Oakland').length, old: oldC, new: newC, engineErrorRows: ee, problems,
    verdict: !log.length ? 'FAIL no rows' : problems.length ? 'FAIL' : !drawn ? 'PASS, NOT PROVEN: none of the six lines drawn this week' : 'PASS' }, null, 1));
  process.exit(!log.length || problems.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
