// infrastructure.19 — the Oakland week page rehearsed on a bench week before the live fire (2026-12-13).
// A bench kit's snap.js keeps a full copy of every sandbox tab after a fire (gz JSON per tab, UNFORMATTED values) in
// its session scratchpad. This turns one such copy into a beats-style dump + ledger and archive snapshots under a
// scratch root, the way dumpBeatTabs.js / dumpLedger.js would from the sheet. Reads nothing live; writes only under <outRoot>.
//   node snap2dump.js <snapDir> <outRoot> <cycle>      e.g. <e403-snaps>/s120-post  post  120
//   cp <pre root>/output/beats/*.jsonl <pre root>/output/beats/meta.json <outRoot>/output/beats/prev/   (the week before)
//   ./mkroot.sh <source tree> <outRoot>                 copies world-view + scripts, links the rest of the repo
//   cd <outRoot> && node world-view/build.js $PWD/world-view/oakland-week.html && node scripts/worldViewCheck.js
//   node scripts/worldViewSmoke.js $PWD/world-view/oakland-week.html
// Calibration (caldiff.js, the pre-fire copy against the live C119 dump): rows equal in every tab the page reads; cells
// differ only where the sheet formats (a date-like "6-3" vote, a percent, long decimals, 1e+N ids) or live moved since.
// Never point a build at the repo's own output/: Step 5.57 inspects world-view/oakland-week.html and the crons read output/beats.
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const REPO = '/root/GodWorld';
const D = require(REPO + '/scripts/dumpBeatTabs.js');
const [snapDir, outRoot, cycleArg] = process.argv.slice(2);
const stamp = Number(cycleArg);
const fmt = v => v === true ? 'TRUE' : v === false ? 'FALSE' : typeof v === 'number' ? String(v) : (v == null ? '' : String(v));
const raw = tab => { const f = path.join(snapDir, tab.replace(/[^A-Za-z0-9_.-]/g, '_') + '.json.gz'); if (!fs.existsSync(f)) return null; return JSON.parse(zlib.gunzipSync(fs.readFileSync(f))).map(r => r.map(fmt)); };
const asObjects = data => { if (!data || data.length < 2) return []; const h = data[0]; return data.slice(1).map(row => { const o = {}; h.forEach((k, i) => { o[k] = row[i] || ''; }); return o; }); };
const DERIVED = new Set(['LifeHistory_Log', 'Lived_Events', 'Employment_Roster', 'Civic_Motion_Config']);
const tabs = fs.readdirSync(REPO + '/output/beats').filter(f => /\.jsonl$/.test(f)).map(f => f.replace(/\.jsonl$/, '')).filter(t => !DERIVED.has(t));
const beats = path.join(outRoot, 'output', 'beats'); fs.mkdirSync(path.join(beats, 'prev'), { recursive: true });
const files = {};
for (const t of tabs) { let rows = asObjects(raw(t)); if (t === 'Oakland_Sports_Feed') rows = require(REPO + '/lib/feedPrivacy').publicFeedRows(rows); files[t] = rows; }
const logRaw = raw('LifeHistory_Log'), hospRaw = raw('Hospital_Ledger') || [], ledgerRaw = raw('Simulation_Ledger');
const lifeRows = D.lifeWindowRows(logRaw, stamp);
const anyDeath = lifeRows.some(r => /^Death$/i.test(String(r.EventTag || '').trim()));
files.LifeHistory_Log = lifeRows;
files.Civic_Motion_Config = asObjects(raw('World_Config')).filter(r => /^civicMo(ld|tion)/.test(String(r.Key || '')));
files.Lived_Events = D.livedEventRows({ log: logRaw, hospital: hospRaw, ledger: ledgerRaw, archive: anyDeath ? raw('Citizen_Archive') : [], bonds: anyDeath ? raw('Relationship_Bond_Ledger') : [] }, stamp);
files.Employment_Roster = D.rosterFromLedger(ledgerRaw);
for (const k of Object.keys(files)) fs.writeFileSync(path.join(beats, k + '.jsonl'), files[k].length ? files[k].map(r => JSON.stringify(r)).join('\n') + '\n' : '');
const rows = Object.fromEntries(Object.keys(files).map(k => [k, files[k].length]));
fs.writeFileSync(path.join(beats, 'meta.json'), JSON.stringify({ source: 'REHEARSAL from bench snapshot ' + snapDir, cycle: stamp, prevCycle: stamp - 1, rows, generatedAt: new Date().toISOString(), generatedBy: 'scratch snap2dump.js' }, null, 2));
// the ledger snapshot, as scripts/dumpLedger.js writes it (Name first)
const led = asObjects(ledgerRaw).map(r => Object.assign({ Name: [r.First, r.Last].filter(Boolean).join(' ').trim() }, r));
fs.writeFileSync(path.join(outRoot, 'output', 'simulation_ledger_snapshot.jsonl'), led.map(r => JSON.stringify(r)).join('\n') + '\n');
fs.writeFileSync(path.join(outRoot, 'output', 'simulation_ledger_snapshot.meta.json'), JSON.stringify({ source: 'Simulation_Ledger', cycle: stamp, rowCount: led.length, generatedAt: new Date().toISOString(), generatedBy: 'scratch snap2dump.js' }, null, 2));
// the cold half, as dumpLedger.js dumpArchive writes it
const arc = asObjects(raw('Citizen_Archive')).map(r => Object.assign({ Name: ((r.First || '') + ' ' + (r.Last || '')).trim() }, r));
fs.writeFileSync(path.join(outRoot, 'output', 'citizen_archive_snapshot.jsonl'), arc.length ? arc.map(r => JSON.stringify(r)).join('\n') + '\n' : '');
fs.writeFileSync(path.join(outRoot, 'output', 'citizen_archive_snapshot.meta.json'), JSON.stringify({ source: 'Citizen_Archive', cycle: stamp, rowCount: arc.length, generatedBy: 'scratch snap2dump.js' }, null, 2));
console.log(JSON.stringify({ cycle: stamp, rows, ledger: led.length }));
