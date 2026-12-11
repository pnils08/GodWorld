// Live World_Config: privateSchoolYearlyCost = 13000 (builder 2026-12-11 "Turn it on" / "$13,000"). Dry unless --apply. Reads back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const KEY = 'privateSchoolYearlyCost', VAL = 13000;
const DESC = "engine.396 the yearly private-school bill per child aged 5-17 at a city-median-rent hood (a family pays this x its hood rent ratio, a quarter at a time, out of the adults' NetWorth). A household is private when its adults' NetWorth is strictly over its hood's median household NetWorth. 0 = no family is billed and no child reads as private";
(async () => {
  const id = process.env.GODWORLD_SHEET_ID, apply = process.argv.includes('--apply');
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: id, range: 'World_Config!A1:C700', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  let wc = await read();
  if (wc[0][0] !== 'Key' || wc[0][1] !== 'Value') throw new Error('header');
  const i = wc.findIndex(r => String(r[0]).trim() === KEY);
  console.log('LIVE "' + title + '" World_Config rows ' + wc.length + '; ' + KEY + (i < 0 ? ' absent' : ' at row ' + (i + 1) + ' = ' + JSON.stringify(wc[i][1])));
  ['schoolQuarterCycles', 'schoolQuarterOffset', 'publicSchoolYearlyCostPerChild', 'cycleCount'].forEach(k => { const j = wc.findIndex(r => r[0] === k); console.log('  ' + k + ' = ' + (j < 0 ? '(absent)' : JSON.stringify(wc[j][1]))); });
  if (!apply) return;
  if (i >= 0) await client.spreadsheets.values.update({ spreadsheetId: id, range: 'World_Config!B' + (i + 1), valueInputOption: 'RAW', requestBody: { values: [[VAL]] } });
  else await client.spreadsheets.values.append({ spreadsheetId: id, range: 'World_Config!A:C', valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: [[KEY, VAL, DESC]] } }); // the grid ends at the last row: append adds one
  wc = await read(); const j = wc.findIndex(r => String(r[0]).trim() === KEY);
  console.log('READ BACK ' + KEY + ' row ' + (j + 1) + ' = ' + JSON.stringify(wc[j] && wc[j][1]) + (wc[j] && wc[j][1] === VAL ? ' OK' : ' BAD'));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
