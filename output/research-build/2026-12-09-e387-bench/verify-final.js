// engine.387 Task 8: READ-ONLY final check — every bench tab vs live (UNFORMATTED values), World_Config key by key.
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const LIVE = process.env.GODWORLD_SHEET_ID, BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
(async () => {
  if (LIVE === BENCH) throw new Error('env not live');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'] });
  const api = google.sheets({ version: 'v4', auth });
  const tabsOf = async id => (await api.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties(title,sheetType)' })).data.sheets.filter(s => !s.properties.sheetType || s.properties.sheetType === 'GRID').map(s => s.properties.title);
  const lt = await tabsOf(LIVE), bt = await tabsOf(BENCH);
  const get = async (id, tabs) => { const o = {}; for (let i = 0; i < tabs.length; i += 6) { const ch = tabs.slice(i, i + 6); const r = await api.spreadsheets.values.batchGet({ spreadsheetId: id, ranges: ch.map(t => "'" + t.replace(/'/g, "''") + "'"), valueRenderOption: 'UNFORMATTED_VALUE' }); r.data.valueRanges.forEach((v, k) => o[ch[k]] = v.values || []); } return o; };
  const L = await get(LIVE, lt), B = await get(BENCH, lt.filter(t => bt.includes(t)));
  const same = [], diff = [];
  for (const t of lt) { if (!B[t]) { diff.push(t + ' (absent on bench)'); continue; } (JSON.stringify(L[t]) === JSON.stringify(B[t]) ? same : diff).push(t); }
  console.log('live tabs ' + lt.length + ', bench tabs ' + bt.length + ' (bench-only: ' + bt.filter(t => !lt.includes(t)).join(', ') + ')');
  console.log('equal to live: ' + same.length + '; differing: ' + diff.length + ' ' + JSON.stringify(diff));
  for (const t of diff.filter(t => L[t] && B[t])) {
    if (t === 'World_Config') { const m = a => Object.fromEntries(a.map(r => [r[0], r[1]])); const a = m(L[t]), b = m(B[t]); console.log('World_Config rows live ' + L[t].length + ' bench ' + B[t].length + '; differing keys: ' + JSON.stringify(Object.keys({ ...a, ...b }).filter(k => JSON.stringify(a[k]) !== JSON.stringify(b[k])).map(k => k + ' live=' + a[k] + ' bench=' + b[k]))); }
    else console.log(t + ': rows live ' + L[t].length + ' bench ' + B[t].length);
  }
  const wc = Object.fromEntries(B.World_Config.map(r => [r[0], r[1]]));
  console.log('bench cycleCount ' + wc.cycleCount + ' (' + typeof wc.cycleCount + '), fireGuardMinutes ' + wc.fireGuardMinutes + ', checkpointForce ' + wc.checkpointForce + ', eveningSameHouseSlots ' + wc.eveningSameHouseSlots + ', eveningUndockedOnTv ' + wc.eveningUndockedOnTv);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
