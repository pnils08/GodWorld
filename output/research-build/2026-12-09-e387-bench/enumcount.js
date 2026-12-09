// engine.387 Task 8 (i): bench ECL rows with an enum term carrying | (printed before the part (i) fires; 0 expected). Read-only.
require('/root/GodWorld/lib/env');
const fs = require('fs'); const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
(async () => {
  if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live'); process.env.GODWORLD_SHEET_ID = BENCH;
  global.Logger = { log() {} };
  const load = f => { eval(fs.readFileSync(f, 'utf8') + '\n;global.__F = CONTENT_LEDGER_DSL_FIELDS; global.__L = loadEventContentLedger_;'); return { F: global.__F, L: global.__L }; };
  const head = load('/root/gw-e387/phase02-world-state/loadEventContentLedger.js');
  const ecl = await sheets.getSheetData('Event_Content_Ledger'); const h = ecl[0], iC = h.indexOf('Conditions'), iA = h.indexOf('Active');
  const enumF = Object.keys(head.F).filter(k => head.F[k].kind === 'enum');
  const hits = ecl.slice(1).filter(r => String(r[iC] || '').split(';').some(t => { const m = /^\s*([A-Za-z]+)\s*(!=|=)\s*(.+)$/.exec(t); return m && enumF.includes(m[1]) && m[3].includes('|'); }));
  const run = L => { const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => ecl }) } : null } }; L(ctx); return ctx.summary.contentLedger; };
  const prod = load('/tmp/claude-0/-root-GodWorld/3534cf63-49bd-44f6-b912-884ff31f341e/scratchpad/e387-prodpull-1796835746/phase02-world-state/loadEventContentLedger.js');
  const a = run(prod.L), b = run(head.L);
  console.log('bench ECL ' + (ecl.length - 1) + ' rows; enum-| rows: ' + hits.length + (hits.length ? ' ' + JSON.stringify(hits.map(r => r[iC])) : '') + '; enum fields ' + enumF.join(',') + '; loader PROD lineCount ' + a.lineCount + ' skipped ' + a.skipped + ' | HEAD lineCount ' + b.lineCount + ' skipped ' + b.skipped);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
