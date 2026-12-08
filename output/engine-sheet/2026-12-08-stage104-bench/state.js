// Read-only: bench vs live counters, Riley last, Engine_Errors counts, bench title, sheet modified times not available via sheets API.
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const LIVE = process.env.GODWORLD_SHEET_ID;
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const val = async (id, range) => (await api.spreadsheets.values.get({ spreadsheetId: id, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  for (const [k, id] of [['bench', BENCH], ['live', LIVE]]) {
    const t = (await api.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
    const wc = await val(id, 'World_Config!A1:B500');
    const g = n => (wc.find(r => r[0] === n) || [])[1];
    const ri = await val(id, 'Riley_Digest!A:B'); const ee = await val(id, 'Engine_Errors!A:D');
    const cp = await val(id, '_CycleCheckpoint!A1:A2').catch(() => 'n/a');
    console.log(k, JSON.stringify({ title: t.slice(0, 50), cycleCount: g('cycleCount'), lastRun: g('lastRun'), fireGuardMinutes: g('fireGuardMinutes'), checkpointForce: g('checkpointForce'), rileyLast: (ri[ri.length - 1] || [])[1], ee: ee.length - 1, eeLast: ee.slice(-3), cpA1: JSON.stringify(cp).slice(0, 80) }));
  }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
