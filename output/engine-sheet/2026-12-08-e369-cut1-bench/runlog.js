// Read-only: snapshot the BENCH Engine_Run_Log to snaps/<label>/Engine_Run_Log.json, decode every record for <cycle>,
// print state / lifecycle / wallMs and every buildCommuteFlows_ line verbatim.  usage: node runlog.js <label> <cycle>
require('/root/GodWorld/lib/env');
const fs = require('fs');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const [label, cyc] = process.argv.slice(2);
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  const v = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'Engine_Run_Log!A:G' })).data.values || [];
  const dir = '/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut1-bench/snaps/' + label;
  fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(dir + '/Engine_Run_Log.json', JSON.stringify(v));
  console.log('target', BENCH, t, 'rows', v.length);
  const recs = {};
  v.slice(1).filter(r => r[0] === '~' + cyc).forEach(r => { const k = r[1] + '|' + r[2] + '|' + r[3]; (recs[k] = recs[k] || []).push([Number(String(r[4]).slice(1)), String(r[6]).replace(/^~/, '')]); });
  for (const k of Object.keys(recs)) {
    const s = recs[k].sort((a, b) => a[0] - b[0]).map(x => x[1]).join('');
    let rec; try { rec = JSON.parse(s); } catch (e) { console.log(k, 'PARSE FAIL', s.length); continue; }
    console.log('RECORD', k, 'state', rec.state, 'lifecycle', rec.lifecycle, 'gen', rec.checkpointGen, 'wallMs', rec.wallMs, 'engineErrors', rec.engineErrors, 'logLines', (rec.log || []).length);
    (rec.log || []).filter(l => /buildCommuteFlows_/.test(l)).forEach(l => console.log('COMMUTE ' + l));
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
