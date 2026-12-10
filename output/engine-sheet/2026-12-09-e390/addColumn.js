// engine.390 — add one empty column named by --col (UnemployedSinceCycle | LastPay; builder 2026-12-09: "Yes, add both"). Copied from output/engine-sheet/2026-12-08-e369-plan/addFormerEmployerColumn.js.
//   Simulation_Ledger: appended as the last column.   Citizen_Archive: inserted before ArchiveReason (the engine's
//   contract: archive header = ledger header + 7 meta columns, utilities/archiveCitizenExits.js:19-20, 186-192).
// No data cell is written; existing rows get a blank cell. Dry by default.
//   node addColumn.js --sheet=bench|live --col=<name> [--apply] [--rollback]
require('/root/GodWorld/lib/env');
const { google } = require('googleapis');
const { citizenArchiveHeaders_ } = require('/root/GodWorld/utilities/archiveCitizenExits.js');
const LIVE = process.env.GODWORLD_SHEET_ID, BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const arg = n => (process.argv.find(a => a.startsWith('--' + n + '=')) || '').split('=')[1];
const flag = n => process.argv.includes('--' + n);
const which = arg('sheet'); if (which !== 'bench' && which !== 'live') throw new Error('--sheet=bench|live');
const ID = which === 'bench' ? BENCH : LIVE; if (!ID || (which === 'live' && ID === BENCH)) throw new Error('target id');
const COL = arg('col'); if (COL !== 'UnemployedSinceCycle' && COL !== 'LastPay') throw new Error('--col=UnemployedSinceCycle|LastPay');
const auth = new google.auth.GoogleAuth({ keyFile: '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const hdr = async tab => ((await api.spreadsheets.values.get({ spreadsheetId: ID, range: `'${tab}'!1:1` })).data.values || [[]])[0];
const letter = i => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
(async () => {
  const title = (await api.spreadsheets.get({ spreadsheetId: ID, fields: 'properties.title,sheets.properties' })).data;
  console.log('TARGET', which, '=', title.properties.title, flag('apply') ? '(APPLY)' : '(dry)', flag('rollback') ? 'ROLLBACK' : '');
  const sid = t => title.sheets.find(s => s.properties.title === t).properties;
  const sl = await hdr('Simulation_Ledger'), ar = await hdr('Citizen_Archive');
  const contract = () => JSON.stringify(ar2) === JSON.stringify(citizenArchiveHeaders_(sl2));
  let sl2 = sl, ar2 = ar;
  console.log('before: ledger', sl.length, 'cols, archive', ar.length, 'cols, contract holds:', contract());
  if (!contract()) throw new Error('contract does not hold before the change — stop');
  const reqs = [];
  if (!flag('rollback')) {
    if (sl.includes(COL) || ar.includes(COL)) throw new Error('column already present');
    const iAr = ar.indexOf('ArchiveReason'); if (iAr !== sl.length) throw new Error('ArchiveReason not right after the ledger columns');
    if (sid('Simulation_Ledger').gridProperties.columnCount < sl.length + 1) reqs.push({ appendDimension: { sheetId: sid('Simulation_Ledger').sheetId, dimension: 'COLUMNS', length: 1 } });
    reqs.push({ insertDimension: { range: { sheetId: sid('Citizen_Archive').sheetId, dimension: 'COLUMNS', startIndex: iAr, endIndex: iAr + 1 }, inheritFromBefore: true } });
    console.log('plan: ledger header', letter(sl.length) + '1 =', COL, '; archive insert a column at', letter(iAr), 'and header', letter(iAr) + '1 =', COL);
    if (!flag('apply')) return;
    await api.spreadsheets.batchUpdate({ spreadsheetId: ID, requestBody: { requests: reqs } });
    await api.spreadsheets.values.batchUpdate({ spreadsheetId: ID, requestBody: { valueInputOption: 'RAW', data: [
      { range: `'Simulation_Ledger'!${letter(sl.length)}1`, values: [[COL]] }, { range: `'Citizen_Archive'!${letter(iAr)}1`, values: [[COL]] }] } });
  } else {
    const a = sl.indexOf(COL), b = ar.indexOf(COL); if (a !== sl.length - 1 || b !== a) throw new Error('column not where the add put it');
    const used = ((await api.spreadsheets.values.get({ spreadsheetId: ID, range: `'Simulation_Ledger'!${letter(a)}2:${letter(a)}` })).data.values || []).filter(r => r[0] !== '' && r[0] != null).length;
    console.log('rollback plan: delete ledger column', letter(a), '(', used, 'data cells in it ) and archive column', letter(b));
    if (used) throw new Error('the column holds data — not deleting');
    if (!flag('apply')) return;
    await api.spreadsheets.batchUpdate({ spreadsheetId: ID, requestBody: { requests: [
      { deleteDimension: { range: { sheetId: sid('Simulation_Ledger').sheetId, dimension: 'COLUMNS', startIndex: a, endIndex: a + 1 } } },
      { deleteDimension: { range: { sheetId: sid('Citizen_Archive').sheetId, dimension: 'COLUMNS', startIndex: b, endIndex: b + 1 } } }] } });
  }
  sl2 = await hdr('Simulation_Ledger'); ar2 = await hdr('Citizen_Archive');
  const arRows = (await api.spreadsheets.values.get({ spreadsheetId: ID, range: `'Citizen_Archive'!A2:${letter(ar2.length - 1)}`, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const iR = ar2.indexOf('ArchiveReason'), iF = ar2.indexOf(COL);
  console.log('after: ledger', sl2.length, 'cols (last:', sl2[sl2.length - 1] + '), archive', ar2.length, 'cols, contract holds:', contract(),
    '| archive rows', arRows.length, 'with an ArchiveReason:', arRows.filter(r => String(r[iR] || '') !== '').length, 'with a value in the new column:', iF < 0 ? 'n/a' : arRows.filter(r => String(r[iF] == null ? '' : r[iF]) !== '').length);
})().catch(e => { console.error('STOP:', String(e.message || e).slice(0, 300)); process.exit(1); });
