// civic.55 T1 bench: plant five motion rows on SANDBOX 1004's tracker (BENCH ONLY), and with `on` the Mayor's
// signature switch (civicMayorSignOn 1, civicMayorSignFromCycle 100). Every arm gets the same five rows; only arm c
// gets `on`. The tracker gains Mold / Ballots / OverrideBallots if absent (the floor adds them on live when it mints).
//   node plantc55.js [on] [--apply]
// Rows (bench fire C121):
//   901 park  Laurel       passed  VoteCycle 120, no Mayor action  -> c: held (no landing); a/b: lands
//   902 clinic Dimond      passed  VoteCycle 120, signed C120      -> lands from C120
//   903 school Fruitvale   vetoed C120, override C121, 6 YES       -> c: passed, overridden at C121, lands from C121
//   904 shopping Temescal  vetoed C120, override C121, 5 YES 4 NO  -> c: resolved VETOED, override FAILED
//   905 park  Glenview     passed  VoteCycle 113, no Mayor action  -> c: lapses unsigned (121-113 > 6)
require('/root/GodWorld/lib/env');
const { google } = require('/root/GodWorld/node_modules/googleapis');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
if (BENCH === process.env.GODWORLD_SHEET_ID) throw new Error('bench = live');
const apply = process.argv.includes('--apply'), on = process.argv.includes('on');
const D = n => 'COUNCIL-D' + n;
const ballots = yes => JSON.stringify(Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [D(n), n <= yes ? 'YES' : 'NO'])));
const base = { Type: 'motion', ProposingOffice: 'COUNCIL-D9', Proposer: 'bench', ProposedCycle: 119, LastUpdated: 'bench' };
const ROWS = [
  { InitiativeID: 'INIT-901', Name: 'bench park (held)', Mold: 'park', AffectedNeighborhoods: 'Laurel', Status: 'passed', VoteCycle: 120, Outcome: 'PASSED', Ballots: ballots(7) },
  { InitiativeID: 'INIT-902', Name: 'bench clinic (signed)', Mold: 'clinic', AffectedNeighborhoods: 'Dimond', Status: 'passed', VoteCycle: 120, Outcome: 'PASSED', Ballots: ballots(7), MayoralAction: 'signed', MayoralActionCycle: 120 },
  { InitiativeID: 'INIT-903', Name: 'bench school (overridden)', Mold: 'school', AffectedNeighborhoods: 'Fruitvale', Status: 'vetoed', VoteCycle: 120, Outcome: 'PASSED', Ballots: ballots(7), MayoralAction: 'vetoed', MayoralActionCycle: 120, VetoReason: 'bench veto', OverrideVoteCycle: 121, OverrideBallots: ballots(6) },
  { InitiativeID: 'INIT-904', Name: 'bench shopping (veto stands)', Mold: 'shopping', AffectedNeighborhoods: 'Temescal', Status: 'vetoed', VoteCycle: 120, Outcome: 'PASSED', Ballots: ballots(7), MayoralAction: 'vetoed', MayoralActionCycle: 120, VetoReason: 'bench veto', OverrideVoteCycle: 121, OverrideBallots: ballots(5) },
  { InitiativeID: 'INIT-905', Name: 'bench park (unsigned, old)', Mold: 'park', AffectedNeighborhoods: 'Glenview', Status: 'passed', VoteCycle: 113, Outcome: 'PASSED', Ballots: ballots(7), ProposedCycle: 112 },
];
const SW = { civicMayorSignOn: 1, civicMayorSignFromCycle: 100 };
(async () => {
  const auth = new google.auth.GoogleAuth({ keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
  const api = google.sheets({ version: 'v4', auth });
  const meta = (await api.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title,sheets.properties(title,sheetId,gridProperties)' })).data;
  if (meta.properties.title !== TITLE) throw new Error('title ' + meta.properties.title);
  const tp = meta.sheets.map(s => s.properties).find(p => p.title.toLowerCase() === 'initiative_tracker');
  if (!tp) throw new Error('no tracker tab');
  const T = "'" + tp.title + "'";
  const get = async r => (await api.spreadsheets.values.get({ spreadsheetId: BENCH, range: r, valueRenderOption: 'UNFORMATTED_VALUE' })).data.values || [];
  let vals = await get(T);
  let head = vals[0].map(String);
  if (vals.some(r => String(r[0]).startsWith('INIT-90'))) throw new Error('bench rows already planted');
  const need = ['Mold', 'Ballots', 'OverrideBallots'].filter(h => head.indexOf(h) < 0);
  console.log('tracker', tp.title, 'rows', vals.length - 1, 'cols', head.length, 'adding', need.join(',') || 'none', on ? '| switch ON' : '| switch untouched');
  if (!apply) return console.log('dry run');
  if (need.length) {
    const cols = head.length + need.length;
    if (tp.gridProperties.columnCount < cols) await api.spreadsheets.batchUpdate({ spreadsheetId: BENCH, requestBody: { requests: [{ appendDimension: { sheetId: tp.sheetId, dimension: 'COLUMNS', length: cols - tp.gridProperties.columnCount } }] } });
    const colA1 = n => { let s = ''; n++; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
    await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: T + '!' + colA1(head.length) + '1', valueInputOption: 'RAW', requestBody: { values: [need] } });
    head = head.concat(need);
  }
  const rows = ROWS.map(r => head.map(h => { const v = Object.assign({}, base, r)[h]; return v === undefined ? '' : v; }));
  await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: T + '!A' + (vals.length + 1), valueInputOption: 'RAW', requestBody: { values: rows } });
  if (on) {
    const wc = await get('World_Config!A:B'); const data = [], add = [];
    for (const k of Object.keys(SW)) { const i = wc.findIndex(r => r[0] === k); if (i >= 0) data.push({ range: 'World_Config!B' + (i + 1), values: [[SW[k]]] }); else add.push([k, SW[k], 'civic.55 BENCH ONLY']); }
    if (data.length) await api.spreadsheets.values.batchUpdate({ spreadsheetId: BENCH, requestBody: { valueInputOption: 'RAW', data } });
    if (add.length) await api.spreadsheets.values.update({ spreadsheetId: BENCH, range: 'World_Config!A' + (wc.length + 1), valueInputOption: 'RAW', requestBody: { values: add } });
  }
  const after = await get(T), h2 = after[0].map(String);
  const got = after.filter(r => String(r[0]).startsWith('INIT-90')).length;
  const wc2 = await get('World_Config!A:B'); const sw = Object.keys(SW).map(k => k + '=' + ((wc2.find(r => r[0] === k) || [])[1]));
  const okSw = !on || Object.keys(SW).every(k => (wc2.find(r => r[0] === k) || [])[1] === SW[k]);
  console.log('rows planted', got, 'of 5; cols', h2.length, '; switch', sw.join(' '));
  if (got === 5 && okSw && ['Mold', 'Ballots', 'OverrideBallots'].every(h => h2.includes(h))) console.log('PLANTED OK'); else { console.log('PLANT MISMATCH'); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
