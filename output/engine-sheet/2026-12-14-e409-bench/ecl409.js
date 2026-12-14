// engine.409 (ruled 2026-12-14: workers only for both): Event_Content_Ledger rows 1107 and 1605 become working citizens only.
//   node ecl409.js --target bench|live [--apply]   dry run prints before/after; --apply writes Conditions and reads back.
// Each row is checked by its exact text and current Conditions before any write (a moved row stops the script).
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const target = process.argv[process.argv.indexOf('--target') + 1], apply = process.argv.includes('--apply');
const id = target === 'bench' ? BENCH : target === 'live' ? process.env.GODWORLD_SHEET_ID : null;
if (!id || (target === 'live' && id === BENCH)) throw new Error('--target bench|live');
const EDITS = [
  { row: 1107, text: 'signed up for the shift and sent word the night before that they could not come', from: 'lifestate=retired', to: 'lifestate=working' },
  { row: 1605, text: 'locked the work door early when a shouting match hit the curb and waited inside with coworkers until it cleared', from: 'employerclass=biz|untracked', to: 'employerclass=biz|untracked; lifestate=working' },
];
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const head = (await api.spreadsheets.values.get({ spreadsheetId: id, range: 'Event_Content_Ledger!A1:I1' })).data.values[0];
  const cT = head.indexOf('Text'), cC = head.indexOf('Conditions'); if (cT < 0 || cC < 0) throw new Error('header');
  const colC = String.fromCharCode(65 + cC);
  for (const e of EDITS) {
    const r = (await api.spreadsheets.values.get({ spreadsheetId: id, range: `Event_Content_Ledger!A${e.row}:I${e.row}` })).data.values[0];
    if (r[cT] !== e.text) throw new Error(`row ${e.row} text moved: ${r[cT]}`);
    const now = String(r[cC] || '');
    console.log(`${target} row ${e.row}: "${now}" -> "${e.to}"`);
    if (now === e.to) { console.log('  already set'); continue; }
    if (now !== e.from) throw new Error(`row ${e.row} Conditions not the expected "${e.from}": "${now}"`);
    if (!apply) continue;
    await api.spreadsheets.values.update({ spreadsheetId: id, range: `Event_Content_Ledger!${colC}${e.row}`, valueInputOption: 'RAW', requestBody: { values: [[e.to]] } });
    const b = (await api.spreadsheets.values.get({ spreadsheetId: id, range: `Event_Content_Ledger!${colC}${e.row}` })).data.values[0][0];
    console.log('  READBACK ' + (b === e.to ? 'exact' : 'MISMATCH ' + b));
    if (b !== e.to) process.exit(1);
  }
})().catch(e => { console.error('STOP', e.message); process.exit(1); });
