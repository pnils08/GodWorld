// engine.396 Task 4 on live (builder 2026-12-11 "switch it on" / "Do what you want"): the School_Roll tab made once by setup
// (header only — the first Cycle reads every child 5-13 and rolls nobody), then World_Config schoolMissedK8Chance = 0.05
// (his "a small chance" on a hard family week). Dry unless --apply. Reads back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const HEADER = ['POPID', 'Neighborhood', 'HouseholdSeen', 'SeenCycle', 'MissedK8Cycle'];
const KEY = 'schoolMissedK8Chance', VAL = 0.05;
const DESC = "engine.396 the odds a child aged 5-13 does not finish K-8 on a hard family Cycle (a household member's DebtLevel rose, a member died, or the child changed hood since last Cycle); one draw per hard week; a hit marks the child on School_Roll and the stamp writes schoolMissedK8Quality to 18. 0 = no draw";
(async () => {
  const id = process.env.GODWORLD_SHEET_ID, apply = process.argv.includes('--apply');
  const c = await sheets.getClient();
  const meta = (await c.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title,sheets.properties.title' })).data;
  const has = meta.sheets.some(s => s.properties.title === 'School_Roll');
  const wc = (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'World_Config!A1:C800', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  const i = wc.findIndex(r => String(r[0]).trim() === KEY);
  console.log('LIVE "' + meta.properties.title + '": School_Roll ' + (has ? 'already on the sheet' : 'absent') + '; ' + KEY + (i < 0 ? ' absent' : ' = ' + wc[i][1]));
  if (has) throw new Error('School_Roll already exists — read it before anything');
  if (!apply) return;
  await c.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ addSheet: { properties: { title: 'School_Roll', gridProperties: { rowCount: 200, columnCount: 5 } } } }] } });
  await c.spreadsheets.values.update({ spreadsheetId: id, range: 'School_Roll!A1:E1', valueInputOption: 'RAW', requestBody: { values: [HEADER] } });
  if (i >= 0) await c.spreadsheets.values.update({ spreadsheetId: id, range: 'World_Config!B' + (i + 1), valueInputOption: 'RAW', requestBody: { values: [[VAL]] } });
  else await c.spreadsheets.values.append({ spreadsheetId: id, range: 'World_Config!A:C', valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: [[KEY, VAL, DESC]] } });
  const h = (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'School_Roll!A1:E2' })).data.values;
  const wb = (await c.spreadsheets.values.get({ spreadsheetId: id, range: 'World_Config!A1:C800', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values;
  const j = wb.findIndex(r => String(r[0]).trim() === KEY);
  console.log('READ BACK School_Roll header ' + JSON.stringify(h) + (JSON.stringify(h) === JSON.stringify([HEADER]) ? ' OK' : ' BAD'));
  console.log('READ BACK ' + KEY + ' row ' + (j + 1) + ' = ' + (wb[j] && wb[j][1]) + (wb[j] && wb[j][1] === VAL ? ' OK' : ' BAD'));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
