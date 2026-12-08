// infrastructure.20 Task 1, second pass — the live Advancement_Intake1 layout (blank header cells, blank rows, sparse
// bottom block) rebuilt cell-for-cell on a SANDBOX 1004 scratch tab (live is read only), then the four append ways on
// copies of it; plus P2 retried: appendCells after appendDimension widens the grid in the same batchUpdate.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
if (!LIVE || LIVE === BENCH) throw new Error('live id missing or equals the bench');
const PREFIX = 'zz_i20_';
const fs = require('fs');
const out = { startedAt: new Date().toISOString(), runs: [] };

const { google } = require('googleapis');
const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS || '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
const api = google.sheets({ version: 'v4', auth });
const benchOnly = (params) => { if (params.spreadsheetId !== BENCH) throw new Error('write aimed off the bench'); return params; };

const read = async (id, tab, render) => (await api.spreadsheets.values.get({ spreadsheetId: id, range: `'${tab}'`, valueRenderOption: render })).data.values || [];
const shape = rows => { let last = 0; for (let i = 0; i < rows.length; i++) if ((rows[i] || []).some(v => String(v).trim() !== '')) last = i + 1; return { lastDataRow: last, rows: rows.length }; };
const cellData = v => (typeof v === 'number' && isFinite(v)) ? { userEnteredValue: { numberValue: v } } : (v === '' || v == null) ? {} : { userEnteredValue: { stringValue: String(v) } };

async function main() {
  const m0 = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties' })).data;
  if (!/104/.test(m0.properties.title)) throw new Error('bench title unexpected');
  out.tabsBefore = m0.sheets.length;
  if (m0.sheets.some(s => s.properties.title.startsWith(PREFIX))) throw new Error('zz_i20_ tabs exist');

  const live = await read(LIVE, 'Advancement_Intake1', 'UNFORMATTED_VALUE'); // read only
  out.liveShape = shape(live);
  out.liveBlankRows = live.reduce((n, r, i) => n + (i > 0 && !(r || []).some(v => String(v).trim() !== '') ? 1 : 0), 0);
  const width = Math.max(...live.map(r => (r || []).length));
  const liveGrid = live.map(r => Array.from({ length: width }, (_, i) => (r && r[i] !== undefined) ? r[i] : ''));
  // The 12-06 layout (plan §Callers): header, rows 2-221 blank, 73 rows at 222-294 holding First (A), Last (C), Notes (J)
  // only. Today's live tab is dense, so the layout is rebuilt from the plan with live header and live names.
  const grid = [liveGrid[0]];
  for (let i = 2; i <= 221; i++) grid.push(Array(width).fill(''));
  for (let k = 0; k < 73; k++) { const src = liveGrid[1 + (k % (liveGrid.length - 1))]; const r = Array(width).fill(''); r[0] = src[0] || 'First' + k; r[2] = src[2] || 'Last' + k; r[9] = src[9] || 'note ' + k; grid.push(r); }
  out.layout = 'synthetic 12-06: header + 220 blank rows + 73 rows A/C/J';

  // the base tab: same rows at the same row numbers
  const add = await api.spreadsheets.batchUpdate(benchOnly({ spreadsheetId: BENCH, requestBody: { requests: [{ addSheet: { properties: { title: PREFIX + 'base', gridProperties: { rowCount: grid.length + 50, columnCount: Math.max(width, 26) } } } }] } }));
  const baseId = add.data.replies[0].addSheet.properties.sheetId;
  await api.spreadsheets.values.update(benchOnly({ spreadsheetId: BENCH, range: `'${PREFIX}base'!A1`, valueInputOption: 'RAW', requestBody: { values: grid } }));
  const baseCheck = await read(BENCH, PREFIX + 'base', 'UNFORMATTED_VALUE');
  out.baseShape = shape(baseCheck);
  out.baseMatchesLayout = baseCheck.length === grid.length && !baseCheck.slice(1, 221).some(r => (r || []).some(v => String(v).trim() !== ''));

  const MARK = 'I20MARK2-' + Date.now();
  const row = [MARK, '', 'Probe', '', '', '', '', '', '', 'i20 note'];
  for (const m of ['bare', 'AA', 'A1', 'appendCells']) {
    const tab = PREFIX + 'live_' + m;
    const dup = await api.spreadsheets.batchUpdate(benchOnly({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: baseId, newSheetName: tab } }] } }));
    const newId = dup.data.replies[0].duplicateSheet.properties.sheetId;
    const g = dup.data.replies[0].duplicateSheet.properties.gridProperties;
    const before = await read(BENCH, tab, 'UNFORMATTED_VALUE');
    const rec = { shape: 'intake-12-06-layout', method: m, before: shape(before), grid: g };
    try {
      if (m === 'appendCells') {
        await api.spreadsheets.batchUpdate(benchOnly({ spreadsheetId: BENCH, requestBody: { requests: [{ appendCells: { sheetId: newId, rows: [{ values: row.map(cellData) }], fields: 'userEnteredValue' } }] } }));
        // P2 retried: a row 3 wider than the grid, widened first in the same request list
        const wide = Array.from({ length: g.columnCount + 3 }, (_, i) => i === 0 ? MARK + '-wide' : (i === g.columnCount + 2 ? 'past-grid' : ''));
        await api.spreadsheets.batchUpdate(benchOnly({ spreadsheetId: BENCH, requestBody: { requests: [
          { appendDimension: { sheetId: newId, dimension: 'COLUMNS', length: wide.length - g.columnCount } },
          { appendCells: { sheetId: newId, rows: [{ values: wide.map(cellData) }], fields: 'userEnteredValue' } }] } }));
        const vals = await read(BENCH, tab, 'UNFORMATTED_VALUE');
        const wi = vals.findIndex(r => r && r[0] === MARK + '-wide');
        rec.p2 = { wideRow: wi + 1, lastCellLanded: (vals[wi] || [])[g.columnCount + 2] === 'past-grid', rightAfterProbe: wi === vals.findIndex(r => r && r[0] === MARK) + 1 };
      } else {
        const range = m === 'bare' ? `'${tab}'` : m === 'AA' ? `'${tab}'!A:A` : `'${tab}'!A1`;
        const r = await api.spreadsheets.values.append(benchOnly({ spreadsheetId: BENCH, range, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: [row] } }));
        rec.tableRange = r.data.tableRange || ''; rec.updatedRange = (r.data.updates || {}).updatedRange || '';
      }
      const after = await read(BENCH, tab, 'UNFORMATTED_VALUE');
      const hit = after.findIndex(r => (r || []).some(v => v === MARK));
      rec.landingRow = hit + 1; rec.landingCol = hit >= 0 ? after[hit].findIndex(v => v === MARK) + 1 : 0;
      rec.atColumnA = rec.landingCol === 1; rec.atLastPlusOne = rec.landingRow === rec.before.lastDataRow + 1;
      let moved = 0; const first = [];
      for (let i = 0; i < before.length; i++) { if (i === hit) continue; if (JSON.stringify(before[i] || []) !== JSON.stringify(after[i] || [])) { moved++; if (first.length < 3) first.push(i + 1); } }
      rec.rowsChanged = moved; rec.firstChangedRows = first;
    } catch (e) { rec.error = String(e.message || e).slice(0, 300); }
    out.runs.push(rec); console.log(JSON.stringify(rec));
  }
}

async function cleanup() {
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const zz = m.sheets.filter(s => s.properties.title.startsWith(PREFIX));
  if (zz.length) await api.spreadsheets.batchUpdate(benchOnly({ spreadsheetId: BENCH, requestBody: { requests: zz.map(s => ({ deleteSheet: { sheetId: s.properties.sheetId } })) } }));
  out.deleted = zz.map(s => s.properties.title);
  out.tabsAfter = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data.sheets.length;
}

main().catch(e => { out.fatal = String(e.stack || e); console.error(out.fatal); })
  .finally(async () => {
    try { await cleanup(); } catch (e) { out.cleanupError = String(e.message || e); }
    fs.writeFileSync(__dirname + '/matrix2.json', JSON.stringify(out, null, 2));
    console.log(JSON.stringify({ liveShape: out.liveShape, liveBlankRows: out.liveBlankRows, baseShape: out.baseShape, baseMatchesLayout: out.baseMatchesLayout, layout: out.layout, tabsBefore: out.tabsBefore, tabsAfter: out.tabsAfter, deleted: (out.deleted || []).length, cleanupError: out.cleanupError }));
  });
