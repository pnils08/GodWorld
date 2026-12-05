// engine.95 G-EC101 bench read-back. Bench only (SANDBOX 1004 sheet); READ-ONLY on every sheet — writes only local JSON.
//   node read.js cycle                                   → the bench cycleCount (one number)
//   node read.js snap <label> [preLabel]                 → snaps/snap-<label>.json. With preLabel, LifeHistory_Log rows past
//                                                          the pre snap's row count are kept as lhNew (the fire's rows)
//   node read.js resumed <cycle> <gen|any> <timeoutS>    → polls every 15 s until cycleCount = <cycle> AND Engine_Errors holds
//                                                          the Phase11-CheckpointResumed "resumed from gen <gen>" row for
//                                                          <cycle> (the last write resumeCore_ makes). exit 0 resumed,
//                                                          1 timeout, 4 a FATAL-CheckpointResume / FATAL-Checkpoint row
//   node read.js compare <f0> <f1> <k0> <k1>             → the verdict (compare.js) over snaps/ + logs/fire-forced.out and
//                                                          logs/fire-<clean label>.out. exit 0 PASS, 1 FAIL, 3 INPUT-DRIFT
//   node read.js forcecmp                                → World_Config checkpointForce on the bench and on live (read only)
// Pattern: output/engine-sheet/2026-12-04-p125-review/bench/read.js. Every read names the bench id explicitly; the title is checked.
require('/root/GodWorld/lib/env');
const B = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const LIVE = process.env.GODWORLD_SHEET_ID;
if (!LIVE || LIVE === B) throw new Error('env not the live id — refusing');
process.env.GODWORLD_SHEET_ID = B;
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const S = require('/root/GodWorld/lib/sheets');
const C = require('./compare.js');
const D = path.join(__dirname, 'snaps'), L = path.join(__dirname, 'logs');
fs.mkdirSync(D, { recursive: true });
const [cmd, a, b, c, d] = process.argv.slice(2);

let client = null;
async function api() {
  if (client) return client;
  client = await S.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: B, fields: 'properties.title' })).data.properties.title;
  if (t !== BENCH_TITLE) throw new Error('title check failed: ' + t);
  return client;
}
async function get(tab, unformatted, id) {
  const cl = await api();
  const r = await cl.spreadsheets.values.get(Object.assign({ spreadsheetId: id || B, range: tab },
    unformatted ? { valueRenderOption: 'UNFORMATTED_VALUE' } : {}));
  return r.data.values || [];
}
const sha = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const load = l => JSON.parse(fs.readFileSync(path.join(D, 'snap-' + l + '.json'), 'utf8'));
const cfgOf = wc => { const o = {}; wc.slice(1).forEach(r => { if (r[0] !== undefined && r[0] !== '') o[String(r[0])] = r[1]; }); return o; };

async function snap(label, preLabel) {
  const wc = await get('World_Config', true);
  const cfg = cfgOf(wc);
  const cycle = Number(cfg.cycleCount);
  const feed = await get('Undocked_Feed', true);
  const draw = await get('Undocked_Draw');
  const casino = await get('Casino_Ledger');
  const ee = await get('Engine_Errors');
  const lh = await get('LifeHistory_Log');
  const sl = await get('Simulation_Ledger');
  const h = sl[0] || [], ix = n => h.indexOf(n);
  const names = {}, ledgerPops = [];
  for (const r of sl.slice(1)) {
    const p = String(r[ix('POPID')] || '').trim().toUpperCase();
    if (!p) continue;
    ledgerPops.push(p);
    const nm = (String(r[ix('First')] || '') + ' ' + String(r[ix('Last')] || '')).trim();
    if (nm) names[p] = nm;
  }
  const pre = preLabel ? load(preLabel) : null;
  const out = {
    label, at: new Date().toISOString(), cycle, wc, draw, casino, ee,
    lhHeader: lh[0], lhLen: lh.length, lhNew: pre ? lh.slice(pre.lhLen) : [],
    names, ledgerPops,
    hash: { Simulation_Ledger: sha(sl), Undocked_Feed: sha(feed), Undocked_Draw: sha(draw), Casino_Ledger: sha(casino),
      World_Config: sha(wc), LifeHistory_Log_rows: lh.length, Engine_Errors_rows: ee.length }
  };
  fs.writeFileSync(path.join(D, 'snap-' + label + '.json'), JSON.stringify(out));
  console.log('snap ' + label + ': cycle ' + cycle + ', checkpointForce ' + JSON.stringify(cfg.checkpointForce) + ', LifeHistory_Log ' + (lh.length - 1) + ' rows' +
    (pre ? ' (' + out.lhNew.length + ' new since ' + preLabel + ')' : '') + ', Casino_Ledger ' + (casino.length - 1) + ', Undocked_Draw ' + (draw.length - 1) +
    ', Engine_Errors ' + (ee.length - 1) + ', ledger ' + ledgerPops.length + ' POPIDs (hash ' + out.hash.Simulation_Ledger + ')');
}

async function resumed(cycleArg, gen, timeoutArg) {
  const want = Number(cycleArg), until = Date.now() + 1000 * (Number(timeoutArg) || 480), t0 = Date.now();
  if (!Number.isInteger(want)) throw new Error('resumed: cycle not a number');
  let last = '';
  for (;;) {
    const cc = Number(cfgOf(await get('World_Config', true)).cycleCount);
    const ee = await get('Engine_Errors');
    const h = ee[0] || [], iC = h.indexOf('Cycle'), iP = h.indexOf('Phase'), iE = h.indexOf('Error');
    const at = ee.slice(1).filter(r => Number(r[iC]) === want);
    const fatal = at.filter(r => /^FATAL-Checkpoint/.test(String(r[iP] || '')));
    if (fatal.length) { console.log('RESUME FATAL at C' + want + ': ' + fatal.map(r => r[iP] + ': ' + String(r[iE]).slice(0, 300)).join(' || ')); process.exit(4); }
    const done = at.find(r => String(r[iP]) === 'Phase11-CheckpointResumed' && String(r[iE]).indexOf('resumed from gen ' + (gen === 'any' ? '' : gen)) >= 0);
    last = 'cycleCount ' + cc + ', resumed row ' + (done ? 'present' : 'absent');
    if (cc === want && done) { console.log('RESUMED C' + want + ' after ' + Math.round((Date.now() - t0) / 1000) + ' s of waiting: ' + String(done[iE]).slice(0, 240)); return; }
    if (Date.now() > until) { console.log('NOT RESUMED in ' + Math.round((Date.now() - t0) / 1000) + ' s — ' + last); process.exit(1); }
    await new Promise(r => setTimeout(r, 15000));
  }
}

async function forcecmp() {
  const bv = cfgOf(await get('World_Config', true)).checkpointForce;
  const lv = cfgOf(await get('World_Config', true, LIVE)).checkpointForce;   // live: one read, never a write
  console.log('checkpointForce bench ' + JSON.stringify(bv) + ', live ' + JSON.stringify(lv) + (JSON.stringify(bv) === JSON.stringify(lv) ? ' — equal' : ' — DIFFER'));
  process.exit(JSON.stringify(bv) === JSON.stringify(lv) ? 0 : 1);
}

(async () => {
  if (cmd === 'cycle') { console.log(Number(cfgOf(await get('World_Config', true)).cycleCount)); return; }
  if (cmd === 'snap') return snap(a, b);
  if (cmd === 'resumed') return resumed(a, b, c);
  if (cmd === 'forcecmp') return forcecmp();
  if (cmd === 'compare') {
    const cleanLabel = String(c || '').replace(/-0$/, '');
    const r = C.compare(load, [a, b, c, d], { forced: path.join(L, 'fire-forced.out'), clean: path.join(L, 'fire-' + cleanLabel + '.out') });
    console.log(r.lines.join('\n'));
    process.exit(r.exit);
  }
  throw new Error('usage: cycle | snap <label> [pre] | resumed <cycle> <gen|any> <timeoutS> | compare <f0> <f1> <k0> <k1> | forcecmp');
})().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
