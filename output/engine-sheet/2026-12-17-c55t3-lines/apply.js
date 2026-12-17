// civic.55 T3: the 35 Mayor's visit lines approved 2026-12-17 ("approved 33 as written" + two kids/grandchildren lines reworded to "family", approved word for word) onto Event_Content_Ledger.
// Text from lines.json (agy's draft, output/antigravity/2026-12-17-mayor-visit-lines.md, 5 of the 7 flagged left out (no data to weigh them on); the rest unchanged). Pools:
//   mayorVisit.<kind>.mayor her line, mayorVisit.<kind>.met the met citizen's (4 kinds x 2)
// Row shape (engine.395 precedent): line | <pool> | (blank slot) | <text> | 1 | (no conditions) | source:mayorVisit | (blank grain) | yes
// The PoolKey splits as base `mayorVisit.<kind>` + dir `mayor|met` — the key eclUrnPick_ reads (mayorVisitEngine.js).
//   node apply.js --target bench [--apply]     node apply.js --target live [--apply]  (live only after the PROD push)
// Preflight and read-back run the candidate loader (LOADER, default worktree c55 (branch c55-visits)) on the whole tab: skipped must
// not rise, and every pool must hold exactly its approved lines.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const fs = require('fs');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const LINES = require('./lines.json');
const LOADER = process.env.LOADER || '/root/GodWorld/phase02-world-state/loadEventContentLedger.js';
const ti = process.argv.indexOf('--target'), target = ti > 0 ? process.argv[ti + 1] : '';
const apply = process.argv.includes('--apply');

(async () => {
  if (target !== 'bench' && target !== 'live') throw new Error('--target bench|live');
  const id = target === 'bench' ? BENCH : LIVE;
  if (target === 'bench' && BENCH === LIVE) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = id;
  const client = await sheets.getClient();
  const title = (await client.spreadsheets.get({ spreadsheetId: id, fields: 'properties.title' })).data.properties.title;
  if (target === 'bench' && title !== BENCH_TITLE) throw new Error('title ' + title);
  if (target === 'live' && title === BENCH_TITLE) throw new Error('live target resolves to the bench');
  console.log('TARGET ' + target + ' ' + id + ' "' + title + '"' + (apply ? ' (WRITE)' : ' (dry)'));

  const pools = Object.keys(LINES);
  const n = pools.reduce((a, p) => a + LINES[p].length, 0);
  if (pools.length !== 8 || n !== 35) throw new Error('want 8 pools / 35 lines, got ' + pools.length + ' / ' + n);
  for (const p of pools) {
    if (!/^mayorVisit\.(game|community|school|business)\.(mayor|met)$/.test(p)) throw new Error('pool key ' + p);
    for (const t of LINES[p]) if (/[$]|\{/.test(t) || !t.trim()) throw new Error('bad text in ' + p + ': ' + t);
  }
  console.log('lines.json: 8 pools, 35 lines, keys well formed, no slot tokens');

  global.Logger = { log() {} };
  eval(fs.readFileSync(LOADER, 'utf8'));
  if (!CONTENT_LEDGER_SOURCE_WHITELIST['source:mayorVisit']) throw new Error('loader at ' + LOADER + ' does not whitelist source:mayorVisit');
  const load = rows => { const ctx = { summary: {}, ss: { getSheetByName: x => x === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => rows }) } : null } }; loadEventContentLedger_(ctx); return ctx.summary.contentLedger; };

  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: id, range: 'Event_Content_Ledger', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const ecl = await read();
  const H = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];
  if (JSON.stringify(ecl[0].slice(0, 9).map(String)) !== JSON.stringify(H)) throw new Error('header ' + JSON.stringify(ecl[0]));
  const already = ecl.filter((r, i) => i > 0 && /^mayorVisit\./.test(String(r[1] || '')));
  if (already.length) throw new Error(already.length + ' mayorVisit rows already on the tab — stop (never a second load)');

  const add = [];
  for (const p of pools) for (const t of LINES[p]) add.push(['line', p, '', t, 1, '', 'source:mayorVisit', '', 'yes']);
  const ok = cl => pools.every(p => JSON.stringify((cl.lines[p] || []).map(e => e.text)) === JSON.stringify(LINES[p]));
  const before = load(ecl), after = load(ecl.concat(add));
  console.log('PREFLIGHT loader: rows ' + (ecl.length - 1) + ' -> ' + (ecl.length - 1 + add.length) + '; skipped ' + before.skipped + ' -> ' + after.skipped + '; every pool exact: ' + ok(after));
  if (after.skipped !== before.skipped || !ok(after)) throw new Error('preflight failed');
  if (!apply) return;

  const start = ecl.length + 1;
  // The tab's grid can end at the last row (bench 1710 rows, 2026-12-17): grow it first (e393 lines-live.js pattern).
  const sh = (await client.spreadsheets.get({ spreadsheetId: id, fields: 'sheets.properties(sheetId,title,gridProperties)' })).data.sheets.find(x => x.properties.title === 'Event_Content_Ledger').properties;
  const need = start + add.length - 1 - sh.gridProperties.rowCount;
  console.log('GRID rows ' + sh.gridProperties.rowCount + ', need ' + (start + add.length - 1) + (need > 0 ? ' -> appending ' + need + ' rows' : ' (fits)'));
  if (need > 0) await client.spreadsheets.batchUpdate({ spreadsheetId: id, requestBody: { requests: [{ appendDimension: { sheetId: sh.sheetId, dimension: 'ROWS', length: need } }] } });
  await client.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!A' + start + ':I' + (start + add.length - 1), valueInputOption: 'RAW', requestBody: { values: add } });
  const back = await read();
  const got = back.slice(start - 1, start - 1 + add.length);
  const same = got.length === add.length && got.every((r, i) => JSON.stringify(r.slice(0, 9).map(String)) === JSON.stringify(add[i].map(String)));
  const re = load(back);
  console.log('READ BACK rows ' + start + '-' + (start + add.length - 1) + ': ' + (same ? 'exact' : 'MISMATCH') + '; loader on the tab: skipped ' + re.skipped + '; every pool exact: ' + ok(re));
  if (!same || re.skipped !== before.skipped || !ok(re)) { console.log('ERR read-back failed'); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
