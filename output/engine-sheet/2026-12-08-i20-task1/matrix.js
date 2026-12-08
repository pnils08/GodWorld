// infrastructure.20 Task 1 — append proof matrix on SANDBOX 1004 (throwaway zz_i20_* tabs, deleted at the end).
// Four ways to append × two tab shapes (Advancement_Intake1, World_Config copied with their formats):
// bare-name values.append (today's lib), 'Tab!A:A', 'Tab!A1', and batchUpdate appendCells (the plan's candidate).
// Records where each row lands, whether any existing row or format moved, and P2 (appendCells wider than the grid).
// Writes nothing outside the zz_i20_ tabs; refuses to run unless the target is the sandbox.
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
if (!LIVE || LIVE === BENCH) throw new Error('live id missing or equals the bench');
process.env.GODWORLD_SHEET_ID = BENCH;
const sheets = require('/root/GodWorld/lib/sheets');
if (sheets.getSpreadsheetId ? sheets.getSpreadsheetId() !== BENCH : process.env.GODWORLD_SHEET_ID !== BENCH) throw new Error('not the bench');

const PREFIX = 'zz_i20_';
const out = { startedAt: new Date().toISOString(), runs: [], tabsBefore: null, tabsAfter: null };


async function main() {
  const { google } = require('googleapis');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS || '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const meta = async () => (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties' })).data;
  const m0 = await meta();
  if (!/sand|104|1004/i.test(m0.properties.title)) throw new Error('bench title unexpected: ' + m0.properties.title);
  out.benchTitle = m0.properties.title;
  out.tabsBefore = m0.sheets.length;
  const leftovers = m0.sheets.filter(s => s.properties.title.startsWith(PREFIX));
  if (leftovers.length) throw new Error('zz_i20_ tabs already exist: ' + leftovers.map(s => s.properties.title));
  const idOf = t => { const s = m0.sheets.find(x => x.properties.title === t); if (!s) throw new Error('no tab ' + t); return s.properties.sheetId; };

  const read = async (tab, render) => (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: `'${tab}'`, valueRenderOption: render })).data.values || [];
  const shape = rows => {
    let last = 0; for (let i = 0; i < rows.length; i++) if ((rows[i] || []).some(v => String(v).trim() !== '')) last = i + 1;
    return { lastDataRow: last, rows: rows.length };
  };

  const MARK = 'I20MARK-' + Date.now();
  const SHAPES = {
    intake: { src: 'Advancement_Intake1', row: [MARK, '', 'Probe', '', '', '', '', '', '', 'i20 note'] },
    wc: { src: 'World_Config', row: [MARK, 'probe-value', 'i20 probe row'] },
  };
  const METHODS = ['bare', 'AA', 'A1', 'appendCells'];
  const cellData = v => (typeof v === 'number' && isFinite(v)) ? { userEnteredValue: { numberValue: v } }
    : (v === '' || v == null) ? {} : { userEnteredValue: { stringValue: String(v) } };

  for (const [shapeName, sh] of Object.entries(SHAPES)) {
    const srcVals = await read(sh.src, 'UNFORMATTED_VALUE');
    const srcShape = shape(srcVals);
    for (const m of METHODS) {
      const tab = PREFIX + shapeName + '_' + m;
      const dup = await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ duplicateSheet: { sourceSheetId: idOf(sh.src), newSheetName: tab } }] } });
      const newId = dup.data.replies[0].duplicateSheet.properties.sheetId;
      const grid = dup.data.replies[0].duplicateSheet.properties.gridProperties;
      const beforeU = await read(tab, 'UNFORMATTED_VALUE');
      const beforeF = await read(tab, 'FORMATTED_VALUE');
      const rec = { shape: shapeName, method: m, tab, grid, before: shape(beforeU) };
      try {
        if (m === 'appendCells') {
          await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ appendCells: { sheetId: newId, rows: [{ values: sh.row.map(cellData) }], fields: 'userEnteredValue' } }] } });
        } else {
          const range = m === 'bare' ? `'${tab}'` : m === 'AA' ? `'${tab}'!A:A` : `'${tab}'!A1`;
          const r = await api.spreadsheets.values.append({ spreadsheetId: BENCH, range, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: [sh.row] } });
          rec.tableRange = r.data.tableRange || ''; rec.updatedRange = (r.data.updates || {}).updatedRange || '';
        }
        const afterU = await read(tab, 'UNFORMATTED_VALUE');
        const afterF = await read(tab, 'FORMATTED_VALUE');
        rec.after = shape(afterU);
        const hit = afterU.findIndex(r => (r || []).some(v => v === MARK));
        rec.landingRow = hit + 1;
        rec.landingCol = hit >= 0 ? (afterU[hit].findIndex(v => v === MARK) + 1) : 0;
        rec.atColumnA = rec.landingCol === 1;
        rec.atLastPlusOne = rec.landingRow === rec.before.lastDataRow + 1;
        // every pre-existing row still at its own row number, same values and same formatted text
        let movedU = 0, movedF = 0; const firstMoved = [];
        for (let i = 0; i < beforeU.length; i++) {
          if (i === hit) continue;
          const a = JSON.stringify(beforeU[i] || []), b = JSON.stringify(afterU[i] || []);
          if (a !== b) { movedU++; if (firstMoved.length < 3) firstMoved.push(i + 1); }
          if (JSON.stringify(beforeF[i] || []) !== JSON.stringify(afterF[i] || [])) movedF++;
        }
        rec.rowsChangedValue = movedU; rec.rowsChangedFormatted = movedF; rec.firstChangedRows = firstMoved;
        if (shapeName === 'wc') {
          const keyRow = (vals, k) => vals.findIndex(r => r && r[0] === k);
          rec.wcFormats = ['lastRun', 'cycleCount'].map(k => ({ key: k, before: (beforeF[keyRow(beforeF, k)] || [])[1], after: (afterF[keyRow(afterF, k)] || [])[1], rowBefore: keyRow(beforeF, k) + 1, rowAfter: keyRow(afterF, k) + 1 }));
        }
        // P2: appendCells with a row wider than the grid
        if (m === 'appendCells' && shapeName === 'intake') {
          const wide = Array.from({ length: grid.columnCount + 3 }, (_, i) => i === 0 ? MARK + '-wide' : (i === grid.columnCount + 2 ? 'past-grid' : ''));
          try {
            await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ appendCells: { sheetId: newId, rows: [{ values: wide.map(cellData) }], fields: 'userEnteredValue' } }] } });
            const p = (await api.spreadsheets.get({ spreadsheetId: BENCH, ranges: [`'${tab}'`], fields: 'sheets.properties.gridProperties' })).data.sheets[0].properties.gridProperties;
            const vals = await read(tab, 'UNFORMATTED_VALUE');
            const w = vals.find(r => r && r[0] === MARK + '-wide') || [];
            rec.p2 = { result: 'ok', gridColsBefore: grid.columnCount, gridColsAfter: p.columnCount, lastCellLanded: w[grid.columnCount + 2] === 'past-grid' };
          } catch (e) { rec.p2 = { result: 'error', message: String(e.message || e).slice(0, 300) }; }
        }
      } catch (e) { rec.error = String(e.message || e).slice(0, 300); }
      out.runs.push(rec);
      console.log(JSON.stringify(rec));
    }
    out[shapeName + 'Source'] = { tab: sh.src, ...srcShape };
  }
}

async function cleanup() {
  const { google } = require('googleapis');
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS || '/root/.config/godworld/credentials/service-account.json', scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const m = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  const zz = m.sheets.filter(s => s.properties.title.startsWith(PREFIX));
  if (zz.length) await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: zz.map(s => ({ deleteSheet: { sheetId: s.properties.sheetId } })) } });
  const m2 = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'sheets.properties' })).data;
  out.deleted = zz.map(s => s.properties.title);
  out.tabsAfter = m2.sheets.length;
}

main().catch(e => { out.fatal = String(e.stack || e); console.error(out.fatal); })
  .finally(async () => {
    try { await cleanup(); } catch (e) { out.cleanupError = String(e.message || e); }
    require('fs').writeFileSync(__dirname + '/matrix.json', JSON.stringify(out, null, 2));
    console.log('tabs before', out.tabsBefore, 'after', out.tabsAfter, 'deleted', (out.deleted || []).length, out.cleanupError || '');
  });
