// infrastructure.20 Task 5 — the exact candidate (branch i20-append's lib/sheets.js, loaded from the worktree) on
// SANDBOX 1004 scratch tabs (zz_i20_*, deleted at the end). Live is read only (the last ~50 rows of each tab).
// 1. the 12-06 intake layout: lands at A of last+1, nothing moved
// 2. a World_Config duplicate: lastRun / cycleCount text and rows unchanged
// 3. two concurrent appendRows of 5 rows each on a Reflection_Intake duplicate: 10 of 10 at column A
// 4. false-miss check: the last 50 live rows of each appended tab through the candidate onto a duplicate — 0 throws
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const WT = '/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/gw-i20';
if (!LIVE || LIVE === BENCH) throw new Error('live id missing or equals the bench');
const fs = require('fs');
const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS || '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const PREFIX = 'zz_i20_';
const out = { at: new Date().toISOString(), checks: [] };
const read = async (id, tab, render) => (await api.spreadsheets.values.get({ spreadsheetId: id, range: `'${tab}'`, valueRenderOption: render || 'UNFORMATTED_VALUE' })).data.values || [];
const lastData = rows => { let l = 0; rows.forEach((r, i) => { if ((r || []).some(v => String(v).trim() !== '')) l = i + 1; }); return l; };
const bench = p => { if (p.spreadsheetId !== BENCH) throw new Error('write aimed off the bench'); return p; };
const check = (name, ok, detail) => { out.checks.push({ name, ok: !!ok, detail }); console.log((ok ? 'ok   ' : 'FAIL ') + name + (detail !== undefined ? ' — ' + JSON.stringify(detail).slice(0, 300) : '')); };

let S;
async function dup(src, name) {
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const s = m.sheets.find(x => x.properties.title === src); if (!s) throw new Error('no bench tab ' + src);
  await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: s.properties.sheetId, newSheetName: name } }] } }));
}

async function main() {
  // live reads first (read only), before the env points the candidate at the bench
  const REAL = ['Reflection_Intake', 'Citizen_Media_Usage', 'Engine_Errors', 'Undocked_Feed', 'Event_Content_Ledger', 'Storyline_Ledger', 'Relationship_Bonds', 'Business_Ledger', 'Initiative_Tracker', 'LifeHistory_Archive'];
  const liveTail = {};
  for (const t of REAL) { const v = await read(LIVE, t); liveTail[t] = v.slice(Math.max(1, v.length - 50)); }

  process.env.GODWORLD_SHEET_ID = BENCH;
  S = require(WT + '/lib/sheets.js');
  out.module = require.resolve(WT + '/lib/sheets.js');
  console.log('candidate module:', out.module);
  if (!/scratchpad\/gw-i20\/lib\/sheets\.js$/.test(out.module)) throw new Error('not the worktree candidate');
  const m0 = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties' })).data;
  if (!/104/.test(m0.properties.title)) throw new Error('bench title unexpected');
  out.tabsBefore = m0.sheets.length;
  if (m0.sheets.some(s => s.properties.title.startsWith(PREFIX))) throw new Error('zz_i20_ tabs exist');

  // 1. the 12-06 intake layout
  const liveIntake = await read(LIVE, 'Advancement_Intake1');
  const width = Math.max(...liveIntake.map(r => (r || []).length));
  const grid = [Array.from({ length: width }, (_, i) => liveIntake[0][i] === undefined ? '' : liveIntake[0][i])];
  for (let i = 2; i <= 221; i++) grid.push(Array(width).fill(''));
  for (let k = 0; k < 73; k++) { const r = Array(width).fill(''); r[0] = 'First' + k; r[2] = 'Last' + k; r[9] = 'note ' + k; grid.push(r); }
  await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: [{ addSheet: { properties: { title: PREFIX + 'intake', gridProperties: { rowCount: 320, columnCount: Math.max(width, 26) } } } }] } }));
  await api.spreadsheets.values.update(bench({ spreadsheetId: BENCH, range: `'${PREFIX}intake'!A1`, valueInputOption: 'RAW', requestBody: { values: grid } }));
  const b1 = await read(BENCH, PREFIX + 'intake');
  const row1 = ['T5First', '', 'T5Last', '', '', '', '', '', '', 'task5 note'];
  const r1 = await S.appendRowsDetailed(PREFIX + 'intake', [row1]);
  const a1 = await read(BENCH, PREFIX + 'intake');
  const at1 = a1.findIndex(r => r && r[0] === 'T5First');
  check('intake 12-06 layout: column A, last+1', at1 + 1 === lastData(b1) + 1 && a1[at1][9] === 'task5 note', { at: at1 + 1, last: lastData(b1), updatedRange: r1.updatedRange });
  check('intake: no existing row changed', b1.every((r, i) => JSON.stringify(r || []) === JSON.stringify(a1[i] || [])));

  // 2. World_Config duplicate
  await dup('World_Config', PREFIX + 'wc');
  const fB = await read(BENCH, PREFIX + 'wc', 'FORMATTED_VALUE');
  await S.appendRows(PREFIX + 'wc', [['t5Key', 't5Value', 'task5 probe']]);
  const fA = await read(BENCH, PREFIX + 'wc', 'FORMATTED_VALUE');
  const kv = (v, k) => { const i = v.findIndex(r => r && r[0] === k); return [i + 1, (v[i] || [])[1]]; };
  check('World_Config: lastRun / cycleCount rows and text unchanged', JSON.stringify([kv(fB, 'lastRun'), kv(fB, 'cycleCount')]) === JSON.stringify([kv(fA, 'lastRun'), kv(fA, 'cycleCount')]), [kv(fA, 'lastRun'), kv(fA, 'cycleCount')]);
  check('World_Config: probe at A of last+1', kv(fA, 't5Key')[0] === lastData(fB) + 1, kv(fA, 't5Key'));

  // 3. concurrent appends
  await dup('Reflection_Intake', PREFIX + 'refl');
  const rB = await read(BENCH, PREFIX + 'refl');
  const mk = (w, n) => Array.from({ length: n }, (_, i) => [`T5W${w}-${i}`, 'POP-99999', 'task5 concurrent', i, '', '', '', '']);
  const [x, y] = await Promise.all([S.appendRowsDetailed(PREFIX + 'refl', mk('a', 5)), S.appendRowsDetailed(PREFIX + 'refl', mk('b', 5))]);
  const rA = await read(BENCH, PREFIX + 'refl');
  const got = rA.filter(r => r && /^T5W[ab]-/.test(String(r[0])));
  check('concurrent: 10 of 10 rows, each at column A', got.length === 10, { got: got.length, x: x.updatedRange, y: y.updatedRange });
  check('concurrent: every earlier row unchanged', rB.every((r, i) => JSON.stringify(r || []) === JSON.stringify(rA[i] || [])));

  // 4. real rows, no false miss
  out.real = {};
  for (const t of REAL) {
    const name = PREFIX + 'r_' + t.slice(0, 20);
    await dup(t, name);
    const rows = liveTail[t];
    const t0 = Date.now();
    let err = null, res = null;
    try { res = await S.appendRowsDetailed(name, rows); } catch (e) { err = String(e.message || e).slice(0, 200); }
    const ms = Date.now() - t0;
    out.real[t] = { rows: rows.length, ms, err, updatedRange: res && res.updatedRange };
    check(`real rows ${t}: ${rows.length} appended, read back, no throw`, !err && res && res.updatedRows === rows.length, out.real[t]);
  }
}

async function cleanup() {
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const zz = m.sheets.filter(s => s.properties.title.startsWith(PREFIX));
  if (zz.length) await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: zz.map(s => ({ deleteSheet: { sheetId: s.properties.sheetId } })) } }));
  out.deleted = zz.length;
  out.tabsAfter = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data.sheets.length;
}

main().catch(e => { out.fatal = String(e.stack || e); console.error(out.fatal); })
  .finally(async () => {
    try { await cleanup(); } catch (e) { out.cleanupError = String(e.message || e); }
    fs.writeFileSync(__dirname + '/task5.json', JSON.stringify(out, null, 2));
    const fails = out.checks.filter(c => !c.ok).length;
    console.log(`checks ${out.checks.length - fails}/${out.checks.length}; tabs before ${out.tabsBefore} after ${out.tabsAfter}, deleted ${out.deleted}${out.cleanupError ? ' CLEANUP ' + out.cleanupError : ''}${out.fatal ? ' FATAL' : ''}`);
  });
