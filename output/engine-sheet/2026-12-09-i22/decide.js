// infrastructure.22 (2026-12-09, copy of ../2026-12-08-i20-task1/decide.js, output to this folder): decision table — values.append by tab name (today) vs 'Tab!A:A', on SANDBOX 1004 duplicates of
// every tab the lib appends to (scratch zz_i20_*, deleted at the end). Live is read only (each tab's last 50 rows).
// Per tab and method, one duplicate, three steps, each checked against the step before:
//   S1 real rows: the tab's last 50 live rows appended once
//   S2 concurrent: three writers × 5 rows at once
//   S3 blank-A: a row whose first cell is blank (seedTier1EssenceLive.js:145 shape), then a normal row after it
// Pass = every new row at column A (or its own blank-A shape), after the last data row, every earlier row unchanged,
// nothing lost.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
if (!LIVE || LIVE === BENCH) throw new Error('live id missing or equals the bench');
const fs = require('fs');
const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const PREFIX = 'zz_i20_';
const TABS = process.env.I20_TABS ? process.env.I20_TABS.split(',') : ['Reflection_Intake', 'World_Config', 'Citizen_Media_Usage', 'Initiative_Tracker', 'Storyline_Ledger', 'Spot_Picks',
  'Undocked_Feed', 'Event_Content_Ledger', 'Business_Ledger', 'Relationship_Bonds', 'Engine_Errors', 'LifeHistory_Archive'];
const bench = p => { if (p.spreadsheetId !== BENCH) throw new Error('write aimed off the bench'); return p; };
const read = async (id, tab) => (await api.spreadsheets.values.get({ spreadsheetId: id, range: `'${tab}'`, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
const nonEmpty = r => (r || []).some(v => String(v).trim() !== '');
const lastData = v => { let l = 0; v.forEach((r, i) => { if (nonEmpty(r)) l = i + 1; }); return l; };
const key = r => JSON.stringify((r || []).map(x => x === undefined ? '' : x)).replace(/(,"")+\]$/, ']');
const out = { at: new Date().toISOString(), table: [] };
// write quota is shared with the live crons (same service account): one tab-method a pause, and resume by name
const FROM = process.argv[2] || null;
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function append(tab, method, rows) {
  const range = method === 'AA' ? `'${tab}'!A:A` : `'${tab}'`;
  const r = await api.spreadsheets.values.append(bench({ spreadsheetId: BENCH, range, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: rows } }));
  return (r.data.updates || {}).updatedRange || '';
}

function compare(before, after, newRows, label) {
  // every earlier row unchanged at its own row number
  let moved = 0; const firstMoved = [];
  for (let i = 0; i < before.length; i++) if (key(before[i]) !== key(after[i])) { moved++; if (firstMoved.length < 3) firstMoved.push(i + 1); }
  // every new row present, each after the old last data row
  const lastBefore = lastData(before);
  const want = newRows.map(key);
  const found = want.map(w => { for (let i = after.length - 1; i >= 0; i--) if (key(after[i]) === w) return i + 1; return 0; });
  const lost = found.filter(x => x === 0).length;
  const above = found.filter(x => x > 0 && x <= lastBefore).length;
  return { label, moved, firstMoved, lost, landedAboveLast: above, ok: moved === 0 && lost === 0 && above === 0 };
}

async function main() {
  const m0 = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties' })).data;
  if (!/104/.test(m0.properties.title)) throw new Error('bench title unexpected');
  if (m0.sheets.some(s => s.properties.title.startsWith(PREFIX))) throw new Error('zz_i20_ tabs exist');
  out.tabsBefore = m0.sheets.length;
  const idOf = t => (m0.sheets.find(s => s.properties.title === t) || { properties: {} }).properties.sheetId;
  let started = !FROM;
  for (const tab of TABS) {
    if (!started && tab === FROM) started = true;
    if (!started) continue;
    if (idOf(tab) === undefined) { out.table.push({ tab, missing: true }); continue; }
    const live = await read(LIVE, tab);
    const width = Math.max(1, ...live.slice(0, 1).map(r => r.length));
    const real = live.slice(Math.max(1, live.length - 50)).map(r => (r || []).map(v => v === undefined ? '' : v));
    for (const method of ['bare', 'AA']) {
      const name = PREFIX + method + '_' + tab.slice(0, 22);
      await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: idOf(tab), newSheetName: name } }] } }));
      const rec = { tab, method, steps: [] };
      try {
        let before = await read(BENCH, name);
        rec.tailBlankA = (() => { let n = 0; for (let i = before.length - 1; i > 0 && nonEmpty(before[i]); i--) { if (String(before[i][0] || '').trim() === '') n++; else break; } return n; })();
        await append(name, method, real);
        let after = await read(BENCH, name); rec.steps.push(compare(before, after, real, 'S1 real ' + real.length));
        before = after;
        const mk = (w) => Array.from({ length: 5 }, (_, i) => Array.from({ length: Math.min(width, 6) }, (_, c) => c === 0 ? `I20${method}${w}-${i}` : c === 1 ? 'probe' : ''));
        const batches = ['a', 'b', 'c'].map(mk);
        await Promise.all(batches.map(b => append(name, method, b)));
        after = await read(BENCH, name); rec.steps.push(compare(before, after, [].concat(...batches), 'S2 concurrent 3x5'));
        before = after;
        const blankA = ['', `I20${method}blankA`, 'probe'];
        await append(name, method, [blankA]);
        const normal = [`I20${method}afterBlank`, 'probe'];
        await append(name, method, [normal]);
        after = await read(BENCH, name); rec.steps.push(compare(before, after, [blankA, normal], 'S3 blank-A then normal'));
        const ia = after.findIndex(r => key(r) === key(normal)), ib = after.findIndex(r => key(r) === key(blankA));
        rec.steps[2].normalRightAfterBlankA = ia === ib + 1;
      } catch (e) { rec.error = String(e.message || e).slice(0, 200); }
      rec.ok = !rec.error && rec.steps.every(s => s.ok);
      out.table.push(rec);
      await sleep(20000);
      console.log(tab.padEnd(22), method.padEnd(4), rec.ok ? 'PASS' : 'FAIL', 'tailBlankA', rec.tailBlankA, JSON.stringify(rec.steps.map(s => [s.label.split(' ')[0], s.moved, s.lost, s.landedAboveLast, s.normalRightAfterBlankA])), rec.error || '');
      await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: [{ deleteSheet: { sheetId: (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data.sheets.find(s => s.properties.title === name).properties.sheetId } }] } }));
    }
  }
}

async function cleanup() {
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const zz = m.sheets.filter(s => s.properties.title.startsWith(PREFIX));
  if (zz.length) await api.spreadsheets.batchUpdate(bench({ spreadsheetId: BENCH, requestBody: { requests: zz.map(s => ({ deleteSheet: { sheetId: s.properties.sheetId } })) } }));
  out.leftoversDeleted = zz.length;
  out.tabsAfter = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data.sheets.length;
}

main().catch(e => { out.fatal = String(e.stack || e); console.error(out.fatal); })
  .finally(async () => {
    try { await cleanup(); } catch (e) { out.cleanupError = String(e.message || e); }
    fs.writeFileSync(__dirname + '/decide-i22.json', JSON.stringify(out, null, 2));
    console.log(`tabs before ${out.tabsBefore} after ${out.tabsAfter}, leftovers ${out.leftoversDeleted}${out.cleanupError ? ' CLEANUP ' + out.cleanupError : ''}${out.fatal ? ' FATAL' : ''}`);
  });
