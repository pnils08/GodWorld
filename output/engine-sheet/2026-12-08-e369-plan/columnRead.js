// engine.369 — read only: the two headers the new column touches, on live and on the bench.
require('/root/GodWorld/lib/env');
const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
const api = google.sheets({ version: 'v4', auth });
const IDS = { live: process.env.GODWORLD_SHEET_ID, bench: '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA' };
(async () => { for (const [k, id] of Object.entries(IDS)) {
  const meta = (await api.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties' })).data.sheets;
  for (const tab of ['Simulation_Ledger', 'Citizen_Archive']) {
    const pr = meta.find(s => s.properties.title === tab); if (!pr) { console.log(k, tab, 'MISSING'); continue; }
    const h = ((await api.spreadsheets.values.get({ spreadsheetId: id, range: `'${tab}'!1:1` })).data.values || [[]])[0];
    const rows = ((await api.spreadsheets.values.get({ spreadsheetId: id, range: `'${tab}'!A:A` })).data.values || []).length;
    console.log(k, tab, 'grid cols', pr.properties.gridProperties.columnCount, 'header width', h.length, 'rows', rows, 'last5', JSON.stringify(h.slice(-5)), tab === 'Citizen_Archive' ? 'ArchiveReason at ' + h.indexOf('ArchiveReason') : 'has Former: ' + h.includes('FormerEmployerBizId'));
  } }
  const wc = (await api.spreadsheets.values.get({ spreadsheetId: IDS.live, range: "'World_Config'!A:B" })).data.values || [];
  console.log('live citizenArchiveEnabled =', JSON.stringify((wc.find(r => r[0] === 'citizenArchiveEnabled') || [])[1]));
})().catch(e => { console.error(String(e.message || e).slice(0, 300)); process.exit(1); });
