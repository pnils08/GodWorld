// infrastructure.22 bench (i22d): PLANT on SANDBOX 1004 ONLY, after the resync and before the fire, in EVERY arm (a, b, c),
// so the C121 fire has unprocessed featured / profiled rows to read (live has none between Saturday binds). The arms then
// differ only by code. Rows are bench-only; Context carries the marker; the next resync removes them.
//   Amara Osei      featured  neutral   → b, c: one "saw themselves featured" line
//   Harry Hayward   profiled  neutral   → b, c: one "read their own profile" line
//   Adash Stanley   featured  negative  → hard light: no media-seen line in any arm
//   Austin Reaves   featured  positive  ×2 → b, c: ONE line (one per kind per citizen per pass)
//   Quill Nobodyson featured  neutral   → no ledger match: no line, nobody guessed
// Written at column A of the first empty row (values.update, never values.append — G-EC70), read back.
//   node plant.js [--apply]
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const MARK = 'I22D-BENCH NON-CANON plant';
const PLANT = [
  ['Amara Osei', 'featured', 'neutral'],
  ['Harry Hayward', 'profiled', 'neutral'],
  ['Adash Stanley', 'featured', 'negative'],
  ['Austin Reaves', 'featured', 'positive'],
  ['Austin Reaves', 'featured', 'positive'],
  ['Quill Nobodyson', 'featured', 'neutral']
];
const colA1 = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
(async () => {
  const apply = process.argv.includes('--apply');
  if (!LIVE || BENCH === LIVE) throw new Error('bench = live (or live id unknown)');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const meta = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const get = async tab => (await client.spreadsheets.values.get({ spreadsheetId: BENCH, range: tab, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const u = await get('Citizen_Media_Usage'); const h = u[0].map(String);
  const ix = k => { const i = h.indexOf(k); if (i < 0) throw new Error('bench Citizen_Media_Usage has no ' + k); return i; };
  const iCyc = ix('Cycle'), iName = ix('CitizenName'), iType = ix('UsageType'), iCtx = ix('Context'), iRep = ix('Reporter'), iProc = ix('Processed'), iSent = ix('Sentiment'), iTs = ix('Timestamp');
  const wc = await get('World_Config'); const cc = wc.find(r => r[0] === 'cycleCount'); const cyc = Number(cc && cc[1]);
  if (!(cyc > 0)) throw new Error('bench cycleCount unreadable');
  if (u.slice(1).some(r => String(r[iCtx] || '') === MARK)) throw new Error('bench already carries the plant — resync first');
  const ledger = await get('Simulation_Ledger'); const lh = ledger[0].map(String); const iF = lh.indexOf('First'), iL = lh.indexOf('Last');
  const onLedger = n => ledger.slice(1).filter(r => (String(r[iF] || '').trim() + ' ' + String(r[iL] || '').trim()) === n).length;
  PLANT.forEach(p => console.log('  ' + p.join(' / ') + ' — ledger matches ' + onLedger(p[0])));
  const rows = PLANT.map(p => { const r = new Array(h.length).fill(''); r[iTs] = '2026-12-13T19:00:00'; r[iCyc] = cyc; r[iName] = p[0]; r[iType] = p[1]; r[iCtx] = MARK; r[iRep] = 'bench'; r[iSent] = p[2]; return r; });
  const start = u.length + 1;
  console.log('bench cycleCount ' + cyc + '; Citizen_Media_Usage rows ' + (u.length - 1) + ', unprocessed ' + u.slice(1).filter(r => String(r[iProc]).trim() !== 'Y').length + '; plant ' + rows.length + ' at row ' + start);
  if (!apply) { console.log('dry'); return; }
  await client.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'Citizen_Media_Usage!A' + start + ':' + colA1(h.length - 1) + (start + rows.length - 1), valueInputOption: 'RAW', requestBody: { values: rows } });
  const u2 = await get('Citizen_Media_Usage');
  const got = u2.slice(start - 1, start - 1 + rows.length);
  const same = got.length === rows.length && got.every((r, i) => rows[i].every((v, j) => String(r[j] === undefined ? '' : r[j]) === String(v)));
  if (same && u2.length === u.length + rows.length) console.log('READ BACK ok ' + rows.length + ' plant rows at column A, rows ' + start + '–' + (start + rows.length - 1));
  else { console.log('READ BACK FAILED rows ' + u.length + '→' + u2.length); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
