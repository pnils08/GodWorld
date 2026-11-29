// civic.51 Task 0 bench read. The live tracker already holds the case: INIT-009 proposed, VoteCycle = the fire.
//   node read.js before <label>        dump the bench Initiative_Tracker as synced (before-<label>.json)
//   node read.js after <C> <label>     dump it after the fire (after-<label>.json) and rule on it
// base (PROD code): the dated proposed row must turn active with no vote — the fault, shown.
// full (the fix):   the dated proposed row must carry a vote from this fire (passed / failed / vetoed, Outcome and a
//                   "Cycle <C>:" note written); the "vote held now" line appears once per dated row; every other
//                   row equals the base run's row (LastUpdated aside) when after-base.json is on disk.
require('/root/GodWorld/lib/env');
const fs = require('fs');
const idm = fs.readFileSync('/root/GodWorld/output/engine-sheet/2026-11-24-e366/read.js', 'utf8').match(/GODWORLD_SHEET_ID = '([^']+)'/);
if (!idm) { console.error('no bench sheet id'); process.exit(2); }
process.env.GODWORLD_SHEET_ID = idm[1]; // the bench, never live; set after lib/env (DEPLOY.md trap 2b)
const sheets = require('/root/GodWorld/lib/sheets');
const { recordsFromRows, pickRecord, renderRecord } = require('/root/GodWorld/scripts/fetchExecutionLog.js');
const MODE = process.argv[2];
const s = v => String(v == null ? '' : v).trim();
const snap = async () => (await sheets.getSheetAsObjects('Initiative_Tracker')).filter(r => s(r.InitiativeID) || s(r.Name));
const SHOW = ['Status', 'VoteCycle', 'Outcome', 'MayoralAction', 'MayoralActionCycle', 'ImplementationPhase', 'Stage', 'LastStageChangeCycle', 'OverrideVoteCycle', 'BudgetRemaining'];
const pick = r => { const o = {}; for (const k of SHOW) o[k] = s(r[k]); return o; };
(async () => {
  if (MODE === 'before') {
    const LABEL = s(process.argv[3]) || 'full', rows = await snap();
    fs.writeFileSync(__dirname + '/before-' + LABEL + '.json', JSON.stringify(rows));
    console.log(JSON.stringify({ label: LABEL, rows: rows.length, proposedWithDate: rows.filter(r => s(r.Status).toLowerCase() === 'proposed' && Number(r.VoteCycle) > 0).map(r => r.InitiativeID + ' VoteCycle ' + r.VoteCycle) }));
    return;
  }
  const C = Number(process.argv[3]), LABEL = s(process.argv[4]) || 'full';
  const before = JSON.parse(fs.readFileSync(__dirname + '/before-' + LABEL + '.json', 'utf8'));
  const after = await snap();
  fs.writeFileSync(__dirname + '/after-' + LABEL + '.json', JSON.stringify(after));
  const problems = [], notes = [];
  const byId = rows => { const m = {}; rows.forEach(r => { m[s(r.InitiativeID)] = r; }); return m; };
  const B = byId(before), A = byId(after);
  if (before.length !== after.length) problems.push('row count ' + before.length + ' -> ' + after.length);
  const dated = before.filter(r => s(r.Status).toLowerCase() === 'proposed' && Number(r.VoteCycle) === C).map(r => s(r.InitiativeID));
  if (!dated.length) problems.push('no proposed row dated C' + C + ' on the synced tracker — the case is not on the bench');
  const rowsOut = {};
  for (const id of dated) {
    const a = A[id]; if (!a) { problems.push(id + ' gone after the fire'); continue; }
    rowsOut[id] = { before: pick(B[id]), after: pick(a), notesTail: s(a.Notes).split('\n').slice(-2) };
    const st = s(a.Status).toLowerCase(), voteNote = s(a.Notes).indexOf('Cycle ' + C + ':') >= 0;
    if (LABEL === 'base') {
      if (st !== 'active') problems.push(id + ' on PROD code reads ' + st + ', expected active (the fault)');
      if (s(a.Outcome) || voteNote) problems.push(id + ' on PROD code carries a vote — the fault is not what the commit says');
    } else {
      if (['passed', 'failed', 'vetoed'].indexOf(st) < 0) problems.push(id + ' reads ' + st + ' after the fire — no vote result');
      if (!s(a.Outcome)) problems.push(id + ' has no Outcome');
      if (!voteNote) problems.push(id + ' has no "Cycle ' + C + ':" note');
      if (st === 'passed' && s(a.MayoralAction).toLowerCase() !== 'signed') problems.push(id + ' passed and is not signed');
      if (st === 'passed' && s(B[id].Stage) === 'Proposed' && s(a.Stage) !== 'Funded') problems.push(id + ' passed + signed and Stage reads ' + s(a.Stage) + ', expected Funded');
      if (st === 'vetoed' && Number(a.OverrideVoteCycle) <= C) problems.push(id + ' vetoed with no override date ahead');
    }
  }
  // undated or future-dated proposed rows: never voted by this fire
  for (const r of before) {
    const id = s(r.InitiativeID); if (dated.indexOf(id) >= 0 || s(r.Status).toLowerCase() !== 'proposed') continue;
    const a = A[id]; if (!a) continue;
    if (s(a.Outcome) !== s(r.Outcome) || ['passed', 'failed', 'vetoed', 'pending-vote'].indexOf(s(a.Status).toLowerCase()) >= 0) problems.push(id + ' (not dated C' + C + ') moved: ' + s(r.Status) + ' -> ' + s(a.Status) + ' / Outcome ' + s(a.Outcome));
  }
  let otherRows = 'no after-base.json — not compared';
  if (LABEL !== 'base' && fs.existsSync(__dirname + '/after-base.json')) {
    const base = byId(JSON.parse(fs.readFileSync(__dirname + '/after-base.json', 'utf8'))); let same = 0; const diffs = [];
    for (const id of Object.keys(A)) {
      if (dated.indexOf(id) >= 0) continue;
      const cols = Object.keys(A[id]).filter(k => k !== 'LastUpdated' && s(A[id][k]) !== s((base[id] || {})[k]));
      if (cols.length) diffs.push(id + ': ' + cols.map(k => k + ' "' + s((base[id] || {})[k]).slice(-60) + '" -> "' + s(A[id][k]).slice(-60) + '"').join('; ')); else same++;
    }
    otherRows = same + ' other rows equal the base run' + (diffs.length ? '; ' + diffs.length + ' differ' : '');
    diffs.forEach(d => problems.push('differs from base: ' + d));
  }
  let held = 'unread', voteLines = [];
  try {
    const rec = pickRecord(recordsFromRows(((await sheets.getSheetData('Engine_Run_Log')) || []).slice(1)), C);
    if (!rec) { held = 'no run record for C' + C; notes.push('the "vote held now" line is not counted: no run record'); }
    else { const lines = renderRecord(rec).split('\n'); held = lines.filter(l => l.indexOf('vote held now') >= 0).length;
      voteLines = lines.filter(l => /civicInitiativeEngine/.test(l) && /(INIT-|SIGNED|VETOED|vote|Processed|Examined)/.test(l)).slice(0, 12).map(l => l.slice(0, 220)); }
  } catch (x) { held = 'unread: ' + x.message; }
  if (LABEL === 'base' && typeof held === 'number' && held !== 0) problems.push('"vote held now" on PROD code: ' + held);
  if (LABEL !== 'base' && typeof held === 'number' && held !== dated.length) problems.push('"vote held now" lines: ' + held + ', dated rows: ' + dated.length);
  let ee; try { ee = (await sheets.getRawSheetData('Engine_Errors')).length - 1; } catch (x) { ee = 'unread: ' + x.message; }
  const unproven = typeof held !== 'number';
  console.log(JSON.stringify({ label: LABEL, cycle: C, trackerRows: after.length, dated, rows: rowsOut, otherRows, voteHeldLines: held, engineLines: voteLines, engineErrorRows: ee, notes, problems,
    verdict: problems.length ? 'FAIL' : unproven ? 'PASS on the rows; the log line not counted' : 'PASS' }, null, 1));
  process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
