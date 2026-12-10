// engine.391 Task 2a: the 24 scandal lines the builder approved 2026-12-09 ("Approve all 24 + load") onto
// Event_Content_Ledger. Text is parsed from grok's file §3 (docs/for-claude-review/2026-12-09-grok-e391-scandal-lines.md),
// eight per kind; line 1 of each must equal the engine's hardcoded fallback (citizenScandal.js SCANDAL_FALLBACK_LINES_).
// Row shape (plan Task 2a): line | scandal.<kind>.down | (blank slot) | <text> | 1 | (no conditions) | source:scandal | (blank grain) | yes
//
//   node apply.js --target bench            dry: parse, preflight through the candidate's own loader, print
//   node apply.js --target bench --apply    write at column A after the last row, read back, re-run the loader on the tab
//   node apply.js --target live  [--apply]  the live load: only after the whitelist + generator skip are LIVE (PROD push)
//
// Preflight and read-back run the candidate loader (worktree e391, or main once merged — set LOADER) on the whole tab:
// skipped must not rise, and the three pools must hold exactly the eight lines each.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const fs = require('fs');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const DOC = '/root/GodWorld/docs/for-claude-review/2026-12-09-grok-e391-scandal-lines.md';
const LOADER = process.env.LOADER || '/root/GodWorld-e391/phase02-world-state/loadEventContentLedger.js';
const SCANDAL = process.env.SCANDAL || '/root/GodWorld-e391/phase07-evening-media/citizenScandal.js';
const ti = process.argv.indexOf('--target'), target = ti > 0 ? process.argv[ti + 1] : '';
const apply = process.argv.includes('--apply');

function parseDoc() {
  const md = fs.readFileSync(DOC, 'utf8');
  const sec = md.slice(md.indexOf('## 3. Variety'), md.indexOf('## 4.'));
  if (sec.length < 100) throw new Error('§3 not found in ' + DOC);
  const kinds = [['lapse', '**Lapse**'], ['setback', '**Setback**'], ['badpress', '**Bad press:**']];
  const out = {};
  kinds.forEach(([k, head], i) => {
    const a = sec.indexOf(head); if (a < 0) throw new Error('no ' + head);
    const b = i + 1 < kinds.length ? sec.indexOf(kinds[i + 1][1]) : sec.length;
    const lines = sec.slice(a, b).split('\n').map(s => s.match(/^(\d)\.\s+(.+?)\s*$/)).filter(Boolean);
    if (lines.length !== 8 || lines.some((m, j) => Number(m[1]) !== j + 1)) throw new Error(k + ': want lines 1-8, got ' + lines.length);
    out[k] = lines.map(m => m[2]);
  });
  return out;
}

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

  const lines = parseDoc();
  global.Logger = { log() {} };
  eval(fs.readFileSync(SCANDAL, 'utf8'));                       // SCANDAL_FALLBACK_LINES_
  for (const k of Object.keys(lines)) if (lines[k][0] !== SCANDAL_FALLBACK_LINES_[k]) throw new Error(k + ' line 1 != the hardcoded fallback');
  for (const k of Object.keys(lines)) for (const t of lines[k]) if (/[$]|\{/.test(t)) throw new Error('slot token in ' + t);
  console.log('parsed 3 x 8 from grok §3; line 1 of each = the engine fallback; no slot tokens');

  eval(fs.readFileSync(LOADER, 'utf8'));                        // loadEventContentLedger_, the candidate's whitelist
  if (!CONTENT_LEDGER_SOURCE_WHITELIST['source:scandal']) throw new Error('loader at ' + LOADER + ' does not whitelist source:scandal');
  const load = rows => { const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => rows }) } : null } }; loadEventContentLedger_(ctx); return ctx.summary.contentLedger; };

  const read = async () => (await client.spreadsheets.values.get({ spreadsheetId: id, range: 'Event_Content_Ledger', valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  const ecl = await read();
  const H = ['Kind', 'PoolKey', 'Slot', 'Text', 'Weight', 'Conditions', 'Tags', 'Grain', 'Active'];
  if (JSON.stringify(ecl[0].slice(0, 9).map(String)) !== JSON.stringify(H)) throw new Error('header ' + JSON.stringify(ecl[0]));
  const already = ecl.filter((r, i) => i > 0 && /^scandal\./.test(String(r[1] || '')));
  if (already.length) throw new Error(already.length + ' scandal.* rows already on the tab — stop (never a second load)');

  const add = [];
  for (const k of ['lapse', 'setback', 'badpress']) for (const t of lines[k]) add.push(['line', 'scandal.' + k + '.down', '', t, 1, '', 'source:scandal', '', 'yes']);
  const before = load(ecl), after = load(ecl.concat(add));
  const pools = ['lapse', 'setback', 'badpress'].map(k => 'scandal.' + k + '.down');
  console.log('PREFLIGHT loader: rows ' + (ecl.length - 1) + ' -> ' + (ecl.length - 1 + add.length) + '; skipped ' + before.skipped + ' -> ' + after.skipped +
    '; pools ' + pools.map(p => p + '=' + ((after.lines[p] || []).length)).join(' '));
  if (after.skipped !== before.skipped || pools.some(p => (after.lines[p] || []).length !== 8)) throw new Error('preflight failed');
  if (!apply) { add.forEach(r => console.log('  ' + r[1] + ' | ' + r[3])); return; }

  const start = ecl.length + 1;
  await client.spreadsheets.values.update({ spreadsheetId: id, range: 'Event_Content_Ledger!A' + start + ':I' + (start + add.length - 1), valueInputOption: 'RAW', requestBody: { values: add } });
  const back = await read();
  const got = back.slice(start - 1, start - 1 + add.length);
  const same = got.length === add.length && got.every((r, i) => JSON.stringify(r.slice(0, 9).map(String)) === JSON.stringify(add[i].map(String)));
  const re = load(back);
  console.log('READ BACK rows ' + start + '-' + (start + add.length - 1) + ': ' + (same ? 'exact' : 'MISMATCH') + '; loader on the tab: skipped ' + re.skipped +
    '; pools ' + pools.map(p => p + '=' + ((re.lines[p] || []).length)).join(' '));
  if (!same || re.skipped !== before.skipped || pools.some(p => (re.lines[p] || []).length !== 8)) { console.log('ERR read-back failed'); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
