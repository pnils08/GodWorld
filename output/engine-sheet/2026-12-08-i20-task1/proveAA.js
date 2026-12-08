// infrastructure.20 — the exact candidate (branch i20-aa's lib/sheets.js from its worktree) on SANDBOX 1004 scratch
// tabs (zz_i20_*, deleted at the end). Live read only. Paced for the write quota the crons share.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const WT = '/tmp/claude-0/-root-GodWorld/b66077d7-54ac-417b-99f9-018a74605b06/scratchpad/gw-i20aa';
if (!LIVE || LIVE === BENCH) throw new Error('live id missing or equals the bench');
const fs = require('fs');
const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const P = 'zz_i20_';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const bench = p => { if (p.spreadsheetId !== BENCH) throw new Error('write aimed off the bench'); return p; };
const read = async (id, tab) => (await api.spreadsheets.values.get({ spreadsheetId: id, range: `'${tab}'`, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
const ne = r => (r || []).some(v => String(v).trim() !== '');
const lastData = v => { let l = 0; v.forEach((r, i) => { if (ne(r)) l = i + 1; }); return l; };
const key = r => JSON.stringify((r || []).map(x => x === undefined ? '' : x)).replace(/(,"")+\]$/, ']');
const out = { at: new Date().toISOString(), checks: [] };
const check = (n, ok, d) => { out.checks.push({ n, ok: !!ok, d }); console.log((ok ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + JSON.stringify(d).slice(0, 220) : '')); };
const same = (b, a) => b.every((r, i) => key(r) === key(a[i]));

async function main() {
  const liveRefl = await read(LIVE, 'Reflection_Intake');
  const liveIntake = await read(LIVE, 'Advancement_Intake1');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const S = require(WT + '/lib/sheets.js');
  out.module = require.resolve(WT + '/lib/sheets.js');
  if (!/gw-i20aa\/lib\/sheets\.js$/.test(out.module)) throw new Error('not the candidate');
  console.log('candidate', out.module, 'range for Reflection_Intake =', S.appendRange_('Reflection_Intake'));
  const m0 = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties' })).data;
  if (!/104/.test(m0.properties.title)) throw new Error('bench title');
  if (m0.sheets.some(s => s.properties.title.startsWith(P))) throw new Error('zz exists');
  out.tabsBefore = m0.sheets.length;
  const idOf = t => m0.sheets.find(s => s.properties.title === t).properties.sheetId;

  // 1. the 12-06 intake layout, built on a scratch tab
  const w = Math.max(...liveIntake.map(r => (r || []).length));
  const grid = [Array.from({ length: w }, (_, i) => liveIntake[0][i] === undefined ? '' : liveIntake[0][i])];
  for (let i = 2; i <= 221; i++) grid.push(Array(w).fill(''));
  for (let k = 0; k < 73; k++) { const r = Array(w).fill(''); r[0] = 'First' + k; r[2] = 'Last' + k; r[9] = 'note ' + k; grid.push(r); }
  await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: [{ addSheet: { properties: { title: P + 'intake', gridProperties: { rowCount: 320, columnCount: Math.max(w, 26) } } } }] } }));
  await api.spreadsheets.values.update(bench({ spreadsheetId: BENCH, range: `'${P}intake'!A1`, valueInputOption: 'RAW', requestBody: { values: grid } }));
  let b = await read(BENCH, P + 'intake');
  const row = ['AAFirst', '', 'AALast', '', '', '', '', '', '', 'aa note'];
  const n1 = await S.appendRows(P + 'intake', [row]);
  let a = await read(BENCH, P + 'intake');
  const at = a.findIndex(r => r && r[0] === 'AAFirst');
  check('12-06 intake layout: column A of last+1 (the shape that landed at J before)', at + 1 === lastData(b) + 1 && a[at][9] === 'aa note', { at: at + 1, last: lastData(b), n1 });
  check('12-06 intake layout: no row moved', same(b, a));
  await sleep(15000);

  // 2. World_Config duplicate (formats kept)
  await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: idOf('World_Config'), newSheetName: P + 'wc' } }] } }));
  const fb = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: `'${P}wc'`, valueRenderOption: 'FORMATTED_VALUE' })).data.values;
  await S.appendRows(P + 'wc', [['aaKey', 'aaValue', 'probe']]);
  const fa = (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: `'${P}wc'`, valueRenderOption: 'FORMATTED_VALUE' })).data.values;
  check('World_Config: every earlier row and its text unchanged (lastRun / cycleCount included)', same(fb, fa));
  check('World_Config: probe at A of last+1', key(fa[lastData(fb)]) === key(['aaKey', 'aaValue', 'probe']));
  await sleep(15000);

  // 3. Reflection_Intake duplicate: the last 50 live rows, then three writers at once
  await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: idOf('Reflection_Intake'), newSheetName: P + 'refl' } }] } }));
  b = await read(BENCH, P + 'refl');
  const real = liveRefl.slice(-50);
  const r50 = await S.appendRowsDetailed(P + 'refl', real);
  a = await read(BENCH, P + 'refl');
  check('Reflection_Intake: 50 real rows land after the last row, earlier rows unchanged', same(b, a) && real.every((r, i) => key(a[lastData(b) + i]) === key(r)), r50.updatedRange);
  await sleep(10000);
  b = a;
  const mk = x => Array.from({ length: 5 }, (_, i) => [`AA${x}-${i}`, 'POP-99999', 120, 'night', '', 'concurrent probe', 'no', '']);
  await Promise.all(['a', 'b', 'c'].map(x => S.appendRows(P + 'refl', mk(x))));
  a = await read(BENCH, P + 'refl');
  const got = a.filter(r => r && /^AA[abc]-/.test(String(r[0]))).length;
  check('Reflection_Intake: three writers at once keep 15 of 15, earlier rows unchanged', got === 15 && same(b, a), { got });
}

async function cleanup() {
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const zz = m.sheets.filter(s => s.properties.title.startsWith(P));
  if (zz.length) await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: zz.map(s => ({ deleteSheet: { sheetId: s.properties.sheetId } })) } }));
  out.deleted = zz.length;
  out.tabsAfter = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data.sheets.length;
}

main().catch(e => { out.fatal = String(e.stack || e).slice(0, 400); console.error(out.fatal); })
  .finally(async () => {
    try { await cleanup(); } catch (e) { out.cleanupError = String(e.message || e); }
    fs.writeFileSync(__dirname + '/proveAA.json', JSON.stringify(out, null, 2));
    const f = out.checks.filter(c => !c.ok).length;
    console.log(`checks ${out.checks.length - f}/${out.checks.length}; tabs ${out.tabsBefore} -> ${out.tabsAfter}, deleted ${out.deleted}${out.fatal ? ' FATAL' : ''}${out.cleanupError ? ' CLEANUP ' + out.cleanupError : ''}`);
  });
