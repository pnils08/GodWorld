// engine.286 N31 bench: plant wake-intake rows on SANDBOX 1004 ONLY (after the resync, before the fire). Bench only, non-canon.
//   node plant.js rows|aims|d [--apply]
//   rows = the twelve rows, cols A–K only (arms a and b: the same wakes, no aim word)
//   aims = the same twelve rows with col L (arm c)
//   d    = three later rows for the second fire: LETGO, a different aim, NONE
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const mode = process.argv[2];
// [popId, aim, named person, note]
const FIRST = [
  ['POP-00539', 'HOME', '', 'renter at hold'], ['POP-00784', 'HOME', '', 'no household -> establish'],
  ['POP-00798', 'CHILD', '', 'married'], ['POP-00874', 'PARTNER', 'POP-00799', 'named: her romantic bond'],
  ['POP-00795', 'PARTNER', '', 'no name: every bond of hers'], ['POP-00643', 'WORK', '', 'T3 ENGINE employed'],
  ['POP-00797', 'BUSINESS', '', 'stored only'], ['POP-00963', 'MONEY', '', 'stored only'],
  ['POP-00029', 'HOME', '', 'debt 6 retreat: blocked'], ['POP-00025', 'PARTNER', '', 'GAME: aim-only entry'],
  ['POP-00052', 'WORK', '', 'GAME: not his aim, ignored'], ['POP-00743', 'HOME', '', 'minor: never carried'],
];
const SECOND = [['POP-00797', 'LETGO', '', 'clears BUSINESS'], ['POP-00963', 'WORK', '', 'replaces MONEY'], ['POP-00539', 'NONE', '', 'HOME stands']];
(async () => {
  const apply = process.argv.includes('--apply');
  if (!['rows', 'aims', 'd', 'wrows', 'waims'].includes(mode)) throw new Error('mode rows|aims|d|wrows|waims');
  if (BENCH === LIVE) throw new Error('bench = live');
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const get = async (range) => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const ri = await get('Reflection_Intake!A1:L6000');
  const wc = await get('World_Config!A1:B400'); const cyc = Number((wc.find(r => r[0] === 'cycleCount') || [])[1]);
  // the tags every planted row carries: the commonest event|affect pair among the last 300 general wake rows (a real, valid pair)
  const tail = ri.slice(-300).filter(r => r[4] && r[7]); const freq = {};
  tail.forEach(r => { const k = r[4] + '|' + r[7]; freq[k] = (freq[k] || 0) + 1; });
  const [ev, af] = Object.keys(freq).sort((x, y) => freq[y] - freq[x])[0].split('|');
  // wrows / waims = the twelve plus wide.json (pickwide.js: citizens who pass the gates ahead of the child, home and work rolls)
  const WIDE = mode[0] === 'w' ? FIRST.concat(require('./wide.json')) : null;
  const set = WIDE || (mode === 'd' ? SECOND : FIRST), withAim = mode !== 'rows' && mode !== 'wrows';
  if (set.some(s => ri.some(r => r[1] === s[0] && String(r[5] || '').indexOf('engine.286 bench') === 0 && String(r[6]).toLowerCase() !== 'yes'))) throw new Error('a pending bench row already sits on the bench intake');
  const rows = set.map(s => { const r = ['2026-12-12T00:00:00.000Z', s[0], cyc, 'bench', ev, 'engine.286 bench row, non-canon: ' + s[3], 'no', af, s[2], '', '']; if (withAim) r.push(s[1]); return r; });
  const at = ri.length + 1;
  console.log('PLANT ' + mode + ': ' + rows.length + ' rows at Reflection_Intake row ' + at + ', cycle ' + cyc + ', tags ' + ev + '|' + af + ', width ' + rows[0].length + ', intake rows before ' + (ri.length - 1) + ', widest existing row ' + Math.max(...ri.map(r => r.length)));
  if (!apply) { console.log('dry'); return; }
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'Reflection_Intake!A' + at, valueInputOption: 'RAW', requestBody: { values: rows } });
  const back = await get('Reflection_Intake!A' + at + ':L' + (at + rows.length - 1));
  const ok = back.length === rows.length && back.every((b, i) => b[1] === rows[i][1] && String(b[6]) === 'no' && (withAim ? b[11] === rows[i][11] : b.length <= 11));
  console.log(ok ? 'READ BACK ok ' + rows.length + ' rows (' + mode + ')' : 'READ BACK MISMATCH ' + JSON.stringify(back).slice(0, 600));
})().catch(e => { console.error('PLANT FAILED', e.message); process.exit(1); });
