// engine.404 bench read (local, read-only): from the snapshots in the scratchpad and the fire logs.
//   node read.js
const fs = require('fs'), zlib = require('zlib'), path = require('path');
const FULL = '/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/e404-snaps';
const D = __dirname;
const tab = (label, t) => { const f = path.join(FULL, label, t.replace(/[^A-Za-z0-9_.-]/g, '_') + '.json.gz'); return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const objs = v => { if (!v || !v.length) return []; const h = v[0]; return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { o[k] = r[i]; }); return o; }); };
const snap = l => { const f = path.join(D, 'snaps', l + '.json'); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; };
const runLog = label => {
  const v = objs(tab(label, 'Engine_Run_Log')); const last = v[v.length - 1]; if (!last) return [];
  let j = ''; for (const k of Object.keys(last)) if (/^RecordJSON/.test(k)) j += String(last[k] || '');
  try { const o = JSON.parse(j.replace(/^~/, '')); return o.lines || o.log || []; } catch (e) { return []; }
};
for (const arm of (process.argv[2] ? process.argv[2].split(',') : ['a', 'b', 'c', 'd'])) {
  const post = arm + '-post', pre = arm + '-pre';
  if (!snap(post)) { console.log('arm ' + arm + ': no post snapshot'); continue; }
  const fire = fs.existsSync(D + '/logs/fire-' + arm + '.out') ? fs.readFileSync(D + '/logs/fire-' + arm + '.out', 'utf8') : '';
  const verdict = (fire.match(/"verdict": "(\w+)"/) || [])[1], newEE = (fire.match(/"newEE": (\[[^\]]*\])/) || [])[1];
  const cyc = arm === 'd' ? 121 : 120;
  const census = objs(tab(post, 'Care_Justice_Census')).filter(r => Number(r.Cycle) === cyc);
  const v = census.filter(r => r.System === 'visit'), city = v.find(r => r.GeographicScope === 'city' && r.IntakeType === 'all');
  const hcity = census.find(r => r.System === 'hospital' && r.GeographicScope === 'city' && r.IntakeType === 'all');
  const log = objs(tab(post, 'LifeHistory_Log')).filter(r => Number(r.Cycle) === cyc);
  const walk = log.filter(r => /^Care-Visit\|care_visit\|/.test(String(r.EventTag)));
  const amb = log.filter(r => /\|chaosOutcome:minor_injury/.test(String(r.EventTag)));
  const lines = runLog(post).filter(l => /careVisitNamed|careJusticeNamed C\d+ ambulance|persistCareJusticeCensus_|careJusticeDemand C\d+ city|hospitalTalkback|engine\.404 config|seedCarried visit/.test(String(l)));
  console.log('\n== arm ' + arm + ' C' + cyc + ': verdict ' + verdict + ', newEE ' + newEE);
  console.log('census rows ' + census.length + ' (visit ' + v.length + '); visit city ' + (city ? city.Completeness + ' total ' + city.TotalIntakes + ' tracked ' + city.TrackedIntakes + ' beds "' + city.BedsOccupied + '"' : 'none'));
  console.log('hospital city: admissions ' + (hcity && hcity.TotalIntakes) + ', in care ' + (hcity && hcity.ClosingOccupancy) + ', beds ' + (hcity && hcity.BedsOccupied) + ', ' + (hcity && hcity.Completeness));
  console.log('walk-in visit rows ' + walk.length + '; small ambulance rows ' + amb.length + ' ' + JSON.stringify(amb.map(r => r.EventTag.split('|')[0])));
  for (const r of walk) console.log('  ' + r.POPID + ' ' + r.Neighborhood + ' | ' + r.EventTag + ' | ' + r.EventText + ' | place ' + r.PlaceId);
  for (const l of lines) console.log('  log: ' + String(l).slice(0, 260));
  if (arm === 'c' || arm === 'd') {
    const sl = objs(tab(post, 'Simulation_Ledger'));
    for (const r of walk) { const p = sl.find(x => x.POPID === r.POPID); console.log('  ' + r.POPID + ' Status ' + (p && p.Status) + ' last line: ' + String(p && p.LifeHistory || '').split('\n').filter(x => /Care-Visit/.test(x)).slice(-1)[0]); }
    const hl = objs(tab(post, 'Hospital_Ledger')).filter(x => walk.some(w => w.POPID === x.POPID) && Number(x.AdmitCycle) === cyc);
    console.log('  Hospital_Ledger rows for the visited this Cycle: ' + hl.length);
  }
}
// a vs b: every tab
const A = snap('a-post'), B = snap('b-post');
if (A && B) {
  const diff = Object.keys(A.tabs).filter(t => !B.tabs[t] || A.tabs[t].sha !== B.tabs[t].sha);
  console.log('\n== a vs b tabs that differ (' + diff.length + '): ' + diff.map(t => t + ' ' + A.tabs[t].rows + '/' + (B.tabs[t] || {}).rows).join(', '));
}
