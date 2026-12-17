// civic.55 T3: mayorVisitsOn = 1 on LIVE World_Config (one row appended; ruled 2026-12-17, from C121). The C121 fire's
// ensure seeds the other six mayorVisit* keys at their defaults (bench-proven: plantc55t3.js did the same). node switch-on-live.js [--apply]
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const LIVE = process.env.GODWORLD_SHEET_ID, BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const apply = process.argv.includes('--apply');
(async () => {
  if (!LIVE || LIVE === BENCH) throw new Error('live id unset or = bench');
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: LIVE, fields: 'properties.title' })).data.properties.title;
  if (title !== 'Simulation_Narrative') throw new Error('title ' + title);
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: LIVE, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const cfg = await read();
  const have = cfg.filter(r => /^mayorVisit/.test(String(r[0] || '').trim()));
  if (have.length) throw new Error('mayorVisit keys already on live: ' + have.map(r => r[0] + '=' + r[1]).join(' ') + ' — stop');
  console.log('LIVE "' + title + '" World_Config rows ' + cfg.length + '; adding mayorVisitsOn = 1 at row ' + (cfg.length + 1) + (apply ? '' : ' (dry)'));
  if (!apply) return;
  await client.spreadsheets.values.update({ spreadsheetId: LIVE, range: 'World_Config!A' + (cfg.length + 1) + ':C' + (cfg.length + 1), valueInputOption: 'RAW',
    requestBody: { values: [['mayorVisitsOn', 1, 'civic.55 T3: the Mayor visits games, community events, schools, top businesses (on from C121, ruled 2026-12-17)']] } });
  const back = (await read()).filter(r => String(r[0] || '').trim() === 'mayorVisitsOn');
  if (back.length !== 1 || Number(back[0][1]) !== 1) throw new Error('read-back failed');
  console.log('READ BACK mayorVisitsOn = 1 (one row)');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
