// engine.390 re-bench: READ-ONLY check that the bench ledger and Citizen_Archive carry UnemployedSinceCycle / LastPay (plan Open question 1).
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const t = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title; if (t !== TITLE) throw new Error('title ' + t);
  const get = async r => (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: r, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const L = await get('Simulation_Ledger'), A = await get('Citizen_Archive!1:1'), WC = await get('World_Config!A:B');
  const h = L[0].map(String), a = A[0].map(String), i = h.indexOf('UnemployedSinceCycle'), j = h.indexOf('LastPay');
  const marked = L.slice(1).filter(r => (r[i] !== undefined && r[i] !== '') || (r[j] !== undefined && r[j] !== '')).length;
  const st = {}; L.slice(1).forEach(r => { const s = String(r[h.indexOf('Status')] || '').trim(); st[s] = (st[s] || 0) + 1; });
  const ok = i >= 0 && j >= 0 && a.includes('UnemployedSinceCycle') && a.includes('LastPay');
  console.log((ok ? 'COLS OK' : 'COLS MISSING') + ' ledger cols ' + h.length + ' UnemployedSinceCycle@' + i + ' LastPay@' + j + ' marked ' + marked + ' | archive has both ' + (a.includes('UnemployedSinceCycle') && a.includes('LastPay')) +
    ' | WC unemployedCatchUpCycle ' + JSON.stringify((WC.find(r => r[0] === 'unemployedCatchUpCycle') || [])[1]) + ' retireeCatchUpCycle ' + JSON.stringify((WC.find(r => r[0] === 'retireeCatchUpCycle') || [])[1]) + ' cycleCount ' + (WC.find(r => r[0] === 'cycleCount') || [])[1] + ' | Status ' + JSON.stringify(st));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
