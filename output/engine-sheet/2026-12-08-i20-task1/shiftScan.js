// infrastructure.20 Task 6 — read-only shift scan of the tabs the shared append writes (plan §Tasks 6).
// A row is SHIFTED when its column A is blank, it holds content, and one of its key columns (POPID, Cycle,
// Timestamp, First, Key) is blank while a value of that key's kind sits elsewhere in the row. Rows with a blank
// column A that pass are ALIGNED (listed apart). Reads only. Usage: node shiftScan.js [--sheet <id>] [--out file]
require('/root/GodWorld/lib/env');
const args = process.argv.slice(2);
const sheetArg = args.indexOf('--sheet') >= 0 ? args[args.indexOf('--sheet') + 1] : null;
if (sheetArg) process.env.GODWORLD_SHEET_ID = sheetArg;
const outArg = args.indexOf('--out') >= 0 ? args[args.indexOf('--out') + 1] : __dirname + '/shiftScan.json';
const sheets = require('/root/GodWorld/lib/sheets');

const TABS = ['Reflection_Intake', 'World_Config', 'Simulation_Ledger', 'Household_Ledger', 'Family_Relationships',
  'Citizen_Media_Usage', 'Initiative_Tracker', 'Storyline_Ledger', 'Spot_Picks', 'Undocked_Feed', 'Event_Content_Ledger',
  'Business_Ledger', 'Relationship_Bonds', 'Economic_Parameters', 'Neighborhood_Map', 'Engine_Errors',
  'LifeHistory_Archive', 'Advancement_Intake1'];
const KIND = {
  POPID: v => /^POP-\d{3,}$/.test(String(v).trim()),
  Cycle: v => /^\d{1,4}$/.test(String(v).trim()),
  Timestamp: v => /^(\d{4}-\d{2}-\d{2}([T ][\d:.]+Z?)?|\d{1,2}\/\d{1,2}\/\d{4}( [\d:]+( [AP]M)?)?)$/.test(String(v).trim()) || (typeof v === 'number' && v > 40000 && v < 60000),
};
const blank = v => v === undefined || v === null || String(v).trim() === '';

(async () => {
  const report = { at: new Date().toISOString(), sheet: sheetArg ? 'override' : 'live', tabs: {} };
  for (const tab of TABS) {
    let rows;
    try { rows = await sheets.getSheetData(tab); } catch (e) { report.tabs[tab] = { error: String(e.message || e).slice(0, 160) }; continue; }
    const header = (rows[0] || []).map(h => String(h || '').trim());
    const keyCols = header.map((h, i) => ({ h, i })).filter(x => KIND[x.h]);
    let shifted = 0, aligned = 0; const shiftedRows = [], alignedSample = [];
    for (let r = 1; r < rows.length; r++) {
      const row = rows[r] || [];
      if (!blank(row[0]) || !row.some(v => !blank(v))) continue;
      const bad = keyCols.find(k => blank(row[k.i]) && row.some((v, j) => j !== k.i && !blank(v) && KIND[k.h](v)));
      if (bad) { shifted++; if (shiftedRows.length < 10) shiftedRows.push({ row: r + 1, key: bad.h, first: row.findIndex(v => !blank(v)) + 1 }); }
      else { aligned++; if (alignedSample.length < 5) alignedSample.push(r + 1); }
    }
    report.tabs[tab] = { rows: rows.length, keyCols: keyCols.map(k => k.h), shifted, aligned, shiftedRows, alignedSample };
    console.log(tab.padEnd(22), 'rows', String(rows.length).padStart(6), 'shifted', shifted, 'aligned-blank-A', aligned, shiftedRows.length ? JSON.stringify(shiftedRows.slice(0, 3)) : '');
  }
  const tot = Object.values(report.tabs).reduce((a, t) => ({ s: a.s + (t.shifted || 0), a: a.a + (t.aligned || 0) }), { s: 0, a: 0 });
  report.totals = tot;
  require('fs').writeFileSync(outArg, JSON.stringify(report, null, 2));
  console.log('TOTAL shifted', tot.s, 'aligned-blank-A', tot.a);
})();
