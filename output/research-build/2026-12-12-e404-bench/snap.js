// engine.404 bench (copied from engine.286 / engine.392): READ-ONLY snapshot of EVERY tab on SANDBOX 1004 (UNFORMATTED values).
//   node snap.js <label>
// Full copies (gzip JSON per tab) go to the session scratchpad (large); this folder keeps snaps/<label>.json:
// per tab the row count and a sha256 of the values, so arms can be compared tab by tab.
require('/root/GodWorld/lib/env');
const fs = require('fs'), zlib = require('zlib'), crypto = require('crypto');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const FULL = '/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/e404-snaps';
const label = process.argv[2]; if (!label) throw new Error('label');
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const meta = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties(title,sheetType)' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const tabs = meta.sheets.filter(s => s.properties.sheetType === 'GRID' || !s.properties.sheetType).map(s => s.properties.title);
  const dir = FULL + '/' + label; fs.mkdirSync(dir, { recursive: true });
  const out = { label, at: new Date().toISOString(), target: BENCH, tabs: {} };
  for (let i = 0; i < tabs.length; i += 6) {
    const chunk = tabs.slice(i, i + 6);
    let res;
    for (let a = 0; ; a++) {
      try { res = await api.spreadsheets.values.batchGet({ spreadsheetId: BENCH, ranges: chunk.map(t => "'" + t.replace(/'/g, "''") + "'"), valueRenderOption: 'UNFORMATTED_VALUE' }); break; }
      catch (e) { if (a >= 4) throw e; await new Promise(r => setTimeout(r, 15000 * (a + 1))); }
    }
    res.data.valueRanges.forEach((vr, k) => {
      const v = vr.values || [];
      const j = JSON.stringify(v);
      out.tabs[chunk[k]] = { rows: Math.max(0, v.length - 1), sha: crypto.createHash('sha256').update(j).digest('hex').slice(0, 16) };
      fs.writeFileSync(dir + '/' + chunk[k].replace(/[^A-Za-z0-9_.-]/g, '_') + '.json.gz', zlib.gzipSync(j));
    });
  }
  fs.mkdirSync(__dirname + '/snaps', { recursive: true });
  fs.writeFileSync(__dirname + '/snaps/' + label + '.json', JSON.stringify(out, null, 1));
  const wc = JSON.parse(zlib.gunzipSync(fs.readFileSync(dir + '/World_Config.json.gz'))); const cc = (wc.find(r => r[0] === 'cycleCount') || [])[1];
  console.log('SNAP ' + label + ' target ' + BENCH + ' tabs ' + tabs.length + ' cycleCount ' + cc + ' LifeHistory_Log ' + (out.tabs.LifeHistory_Log || {}).rows + ' Engine_Errors ' + (out.tabs.Engine_Errors || {}).rows + ' Engine_Run_Log ' + (out.tabs.Engine_Run_Log || {}).rows);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
