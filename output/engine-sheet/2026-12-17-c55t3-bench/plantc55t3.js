// civic.55 T3 bench (arm c): the 33 approved visit lines onto the bench's Event_Content_Ledger (the line kit's own
// loader, --target bench) and mayorVisitsOn = 1 on the bench's World_Config (appended; the fire's ensure seeds the
// other six keys at their defaults). BENCH ONLY — refuses any sheet but SANDBOX 1004. node plantc55t3.js [--apply]
require('/root/GodWorld/lib/env');
const { execFileSync } = require('child_process');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const apply = process.argv.includes('--apply');
(async () => {
  const out = execFileSync('node', ['/root/GodWorld/output/engine-sheet/2026-12-17-c55t3-lines/apply.js', '--target', 'bench'].concat(apply ? ['--apply'] : []), { encoding: 'utf8' });
  process.stdout.write(out.split('\n').filter(l => !/injected env/.test(l)).join('\n') + '\n');
  if (apply && !/READ BACK .*exact; .*every pool exact: true/.test(out)) throw new Error('line load did not read back');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (title !== BENCH_TITLE) throw new Error('title ' + title);
  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: 'World_Config!A:C', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const cfg = await read();
  if (cfg.some(r => String(r[0] || '').trim() === 'mayorVisitsOn')) throw new Error('mayorVisitsOn already on the bench World_Config — stop');
  console.log('World_Config rows ' + cfg.length + '; adding mayorVisitsOn = 1' + (apply ? '' : ' (dry)'));
  if (!apply) return;
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!A' + (cfg.length + 1) + ':C' + (cfg.length + 1), valueInputOption: 'RAW',
    requestBody: { values: [['mayorVisitsOn', 1, 'civic.55 BENCH: the Mayor visits (switched on for arm c)']] } });
  const back = await read();
  const row = back.find(r => String(r[0] || '').trim() === 'mayorVisitsOn');
  if (!row || Number(row[1]) !== 1) throw new Error('switch read-back failed');
  console.log('PLANTED OK: 33 lines + mayorVisitsOn 1');
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
