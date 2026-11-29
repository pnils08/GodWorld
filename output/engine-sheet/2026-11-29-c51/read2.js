// civic.51 second cut (f22a449b3) bench: seed and read, three cases. Bench only.
//   node read2.js seed   same|overdue|crash     write the case's one cell on the bench tracker (same = nothing), then snapshot
//   node read2.js after  <C> same|overdue|crash rule on the fire
// same    : nothing seeded. Every tracker cell equals stage 92's bench run (after-full.json), LastUpdated aside; no new Engine_Errors row.
// overdue : INIT-012 (proposed, undated on live) given VoteCycle C-1. It must be voted at C: passed / failed / vetoed, VoteCycle = C,
//           the "was not held — held now" note, the overdue log line once. INIT-009 still votes. No new Engine_Errors row.
// crash   : INIT-011 given VoteCycle "C<C>". The phase must stop: exactly one new Engine_Errors row naming Phase5-Initiatives and the
//           cell; every tracker cell equals the seeded snapshot (INIT-009 not voted); no Votes line in the run record.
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
const errRows = async () => (await sheets.getRawSheetData('Engine_Errors'));
const byId = rows => { const m = {}; rows.forEach(r => { m[s(r.InitiativeID)] = r; }); return m; };
const diffRows = (A, B, skip) => { const out = []; for (const id of Object.keys(A)) { if (skip && skip.indexOf(id) >= 0) continue;
  const cols = Object.keys(A[id]).filter(k => k !== 'LastUpdated' && s(A[id][k]) !== s((B[id] || {})[k]));
  if (cols.length) out.push(id + ': ' + cols.map(k => k + ' "' + s((B[id] || {})[k]).slice(-50) + '" -> "' + s(A[id][k]).slice(-50) + '"').join('; ')); } return out; };
const VOTED = ['passed', 'failed', 'vetoed'];
(async () => {
  if (MODE === 'seed') {
    const LABEL = s(process.argv[3]);
    const raw = await sheets.getRawSheetData('Initiative_Tracker'), head = raw[0];
    const cId = head.indexOf('InitiativeID'), cVote = head.indexOf('VoteCycle'), cStatus = head.indexOf('Status');
    if (cId !== 0 || cVote < 0 || cVote > 25) { console.error('tracker header not as expected'); process.exit(2); }
    const cyc = Number(((await sheets.getSheetData('World_Config')).find(r => r[0] === 'cycleCount') || [])[1]);
    const put = async (id, val) => { const r = raw.findIndex(x => s(x[cId]) === id); if (r < 1) throw new Error(id + ' not on the bench tracker');
      if (s(raw[r][cStatus]).toLowerCase() !== 'proposed' || s(raw[r][cVote])) throw new Error(id + ' is not an undated proposed row — the case does not hold');
      await sheets.updateRange('Initiative_Tracker!' + String.fromCharCode(65 + cVote) + (r + 1), [[val]]); return id + ' VoteCycle <- ' + JSON.stringify(val); };
    let did = 'nothing seeded';
    if (LABEL === 'overdue') did = await put('INIT-012', cyc);            // the fire is cyc+1, so cyc is one behind it
    else if (LABEL === 'crash') did = await put('INIT-011', 'C' + (cyc + 1)); // RAW write: a string stays text
    else if (LABEL === 'both') did = (await put('INIT-012', cyc)) + '; ' + (await put('INIT-011', 'C' + (cyc + 1)));
    else if (LABEL === 'three') {   // stage 96: the two of `both` + a renewal date the engine cannot read on a voted row
      const cRen = head.indexOf('RenewalVoteCycle'), r1 = raw.findIndex(x => s(x[cId]) === 'INIT-001'); if (cRen < 0 || r1 < 1 || s(raw[r1][cRen])) throw new Error('INIT-001 renewal cell not blank or no column');
      const col = n => { let o = ''; n += 1; while (n > 0) { const m = (n - 1) % 26; o = String.fromCharCode(65 + m) + o; n = Math.floor((n - 1) / 26); } return o; };
      await sheets.updateRange('Initiative_Tracker!' + col(cRen) + (r1 + 1), [['C' + (cyc + 1)]]);
      did = (await put('INIT-012', cyc)) + '; ' + (await put('INIT-011', 'C' + (cyc + 1))) + '; INIT-001 RenewalVoteCycle <- "C' + (cyc + 1) + '"'; }
    else if (LABEL !== 'same') { console.error('label same|overdue|crash'); process.exit(2); }
    const rows = await snap(), ee = (await errRows()).length - 1;
    fs.writeFileSync(__dirname + '/before2-' + LABEL + '.json', JSON.stringify({ rows, ee }));
    const seeded = rows.filter(r => ['INIT-009', 'INIT-011', 'INIT-012'].indexOf(s(r.InitiativeID)) >= 0).map(r => r.InitiativeID + ' ' + r.Status + ' VoteCycle ' + JSON.stringify(r.VoteCycle));
    console.log(JSON.stringify({ label: LABEL, benchCycle: cyc, did, readBack: seeded, engineErrorRows: ee }));
    return;
  }
  const C = Number(process.argv[3]), LABEL = s(process.argv[4]);
  const before = JSON.parse(fs.readFileSync(__dirname + '/before2-' + LABEL + '.json', 'utf8'));
  const after = await snap(); fs.writeFileSync(__dirname + '/after2-' + LABEL + '.json', JSON.stringify(after));
  const B = byId(before.rows), A = byId(after), problems = [], shown = {};
  const eeRaw = await errRows(), ee = eeRaw.length - 1, newErr = eeRaw.slice(before.ee + 1).map(r => r.map(s).join(' | ').slice(0, 420));
  let lines = [], rec = null;
  try { rec = pickRecord(recordsFromRows(((await sheets.getSheetData('Engine_Run_Log')) || []).slice(1)), C); if (rec) lines = renderRecord(rec).split('\n'); } catch (x) { problems.push('run record unread: ' + x.message); }
  if (!rec) problems.push('no run record for C' + C);
  const civ = lines.filter(l => /civicInitiativeEngine/.test(l));
  const count = t => lines.filter(l => l.indexOf(t) >= 0).length;
  const summary = civ.filter(l => /Examined \d+ initiatives/.test(l));
  const show = id => { shown[id] = { Status: s(A[id].Status), VoteCycle: s(A[id].VoteCycle), Outcome: s(A[id].Outcome), MayoralAction: s(A[id].MayoralAction), Stage: s(A[id].Stage), notesTail: s(A[id].Notes).split('\n').slice(-2) }; };
  const votedAt = id => { const a = A[id]; show(id);
    if (VOTED.indexOf(s(a.Status).toLowerCase()) < 0) problems.push(id + ' reads ' + s(a.Status) + ' — no vote result');
    if (!s(a.Outcome)) problems.push(id + ' has no Outcome');
    if (Number(a.VoteCycle) !== C) problems.push(id + ' VoteCycle ' + s(a.VoteCycle) + ', expected ' + C);
    const m = s(a.Notes).match(new RegExp('Cycle ' + C + ': (Passed|Failed|PASSED|FAILED)[^\\n]*'));
    const seats = m ? (m[0].match(/voted (yes|no)/g) || []).length : 0;
    if (seats !== 9) problems.push(id + ' roll call names ' + seats + ' seats, expected 9');
    if (s(a.Status).toLowerCase() === 'passed' && (s(a.MayoralAction).toLowerCase() !== 'signed' || s(a.Stage) !== 'Funded')) problems.push(id + ' passed: MayoralAction ' + s(a.MayoralAction) + ', Stage ' + s(a.Stage)); };
  if (LABEL === 'same') {
    const ref = byId(JSON.parse(fs.readFileSync(__dirname + '/after-full.json', 'utf8')));
    diffRows(A, ref).forEach(d => problems.push('differs from the stage 92 run: ' + d)); show('INIT-009');
    if (ee !== before.ee) problems.push('Engine_Errors ' + before.ee + ' -> ' + ee + ': ' + newErr.join(' || '));
    if (!summary.some(l => /Votes: 1/.test(l))) problems.push('no "Votes: 1" summary line');
  } else if (LABEL === 'overdue') {
    votedAt('INIT-012'); votedAt('INIT-009');
    if (s(A['INIT-012'].Notes).indexOf('vote dated C' + (C - 1) + ' was not held') < 0) problems.push('INIT-012 has no owed-date note');
    if (count('overdue vote held now') !== 1) problems.push('"overdue vote held now" lines: ' + count('overdue vote held now'));
    if (!summary.some(l => /Votes: 2/.test(l))) problems.push('no "Votes: 2" summary line');
    // every row but the seeded one equals stage 92's bench run of the same week (after-full.json) — the normal week, cell for cell
    diffRows(A, byId(JSON.parse(fs.readFileSync(__dirname + '/after-full.json', 'utf8'))), ['INIT-012']).forEach(d => problems.push('differs from the stage 92 run: ' + d));
    if (ee !== before.ee) problems.push('Engine_Errors ' + before.ee + ' -> ' + ee + ': ' + newErr.join(' || '));
  } else if (LABEL === 'crash') {
    diffRows(A, B).forEach(d => problems.push('tracker changed on a stopped phase: ' + d)); show('INIT-009'); show('INIT-011');
    if (ee !== before.ee + 1) problems.push('Engine_Errors ' + before.ee + ' -> ' + ee + ', expected one new row');
    if (!newErr.some(e => /Phase5-Initiatives/.test(e) && /INIT-011: VoteCycle "C\d+"/.test(e))) problems.push('the new error row does not name Phase5-Initiatives and the cell');
    if (summary.length) problems.push('the phase wrote its summary line — it did not stop');
  } else if (LABEL === 'both') {
    // stage 94: INIT-012 overdue is voted; INIT-011 unreadable is not processed and says so; the fire and every other row run.
    votedAt('INIT-012'); votedAt('INIT-009'); show('INIT-011');
    if (s(A['INIT-012'].Notes).indexOf('vote dated C' + (C - 1) + ' was not held') < 0) problems.push('INIT-012 has no owed-date note');
    if (!summary.some(l => /Votes: 2/.test(l))) problems.push('no "Votes: 2" summary line — the phase did not run its other rows');
    const d11 = diffRows({ 'INIT-011': A['INIT-011'] }, B); if (d11.length) problems.push('the unreadable row was touched: ' + d11.join(' '));
    diffRows(A, byId(JSON.parse(fs.readFileSync(__dirname + '/after-full.json', 'utf8'))), ['INIT-012', 'INIT-011']).forEach(d => problems.push('differs from the stage 92 run: ' + d));
    if (ee !== before.ee + 1) problems.push('Engine_Errors ' + before.ee + ' -> ' + ee + ', expected one new row');
    if (!newErr.some(e => /Phase5-Initiatives/.test(e) && /INIT-011: VoteCycle "C\d+"/.test(e) && /not processed this fire/.test(e))) problems.push('the new error row does not name the cell');
  } else if (LABEL === 'three') {
    votedAt('INIT-012'); votedAt('INIT-009'); show('INIT-011'); show('INIT-001');
    if (!summary.some(l => /Votes: 2/.test(l))) problems.push('no "Votes: 2" summary line — the phase did not run its other rows');
    // INIT-001 is the fund: its weekly tranche (BudgetRemaining, LastDisburseCycle) is the household engine's write, not this phase's
    ['INIT-011', 'INIT-001'].forEach(id => { const o = {}; o[id] = Object.assign({}, A[id]); if (id === 'INIT-001') { o[id].BudgetRemaining = B[id].BudgetRemaining; o[id].LastDisburseCycle = B[id].LastDisburseCycle; }
      const d = diffRows(o, B); if (d.length) problems.push('an unreadable row was touched by the initiatives phase: ' + d.join(' ')); });
    diffRows(A, byId(JSON.parse(fs.readFileSync(__dirname + '/after-full.json', 'utf8'))), ['INIT-012', 'INIT-011', 'INIT-001']).forEach(d => problems.push('differs from the stage 92 run: ' + d));
    if (ee !== before.ee + 2) problems.push('Engine_Errors ' + before.ee + ' -> ' + ee + ', expected two new rows');
    if (!newErr.some(e => /INIT-011: VoteCycle "C\d+"/.test(e))) problems.push('no error row names the vote date');
    if (!newErr.some(e => /INIT-001: RenewalVoteCycle "C\d+"/.test(e))) problems.push('no error row names the renewal date');
  } else { console.error('label same|overdue|crash'); process.exit(2); }
  const tm = rec && rec.timing && Array.isArray(rec.timing.timings) ? rec.timing.timings : [];
  const timing = { totalS: Math.round(tm.reduce((n, t) => n + (t.ms || 0), 0) / 1000), slowest: tm.slice().sort((x, y) => y.ms - x.ms).slice(0, 8).map(t => t.phase + ' ' + (t.ms / 1000).toFixed(1) + 's'),
    initiatives: tm.filter(t => /Initiative/.test(t.phase)).map(t => t.phase + ' ' + (t.ms / 1000).toFixed(1) + 's') };
  console.log(JSON.stringify({ label: LABEL, cycle: C, timing, rows: shown, engineErrors: before.ee + ' -> ' + ee, newErrorRows: newErr, civicLines: civ.slice(-6).map(l => l.slice(0, 230)), problems, verdict: problems.length ? 'FAIL' : 'PASS' }, null, 1));
  process.exit(problems.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
