// engine.380 Task 5 LIVE WRITE (builder 2026-12-09 evening: "Go as drafted"): the condition set + 2 twins + the R7 wording, the
// exact set SANDBOX 1004 proved (plant.js, @321 / @323). Target = the LIVE sheet; a rollback receipt of every touched cell is
// written before any write. Rows are found by PoolKey + text head (unique or stop);
// the candidate's real loader (worktree e380) runs on the tab before and after: no row may become skipped, the two
// twins must load. node plant.js [--apply]
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const fs = require('fs');
const sheets = require('/root/GodWorld/lib/sheets');
const TARGET = LIVE;
const apply = process.argv.includes('--apply');
const SELF = 'employerclass!=self', WORK = 'lifestate=working';
// [poolKey, text head, how]: 'set:<cond>' replaces, 'add:<terms>' appends, 'text:<new>' rewords (R7)
const EDITS = [
  ['with.person', 'stayed late to finish the count with $CONTACT', 'set:' + WORK + '; employerclass=untracked|none; clock!=game'],
  ['with.person', 'took a break with $CONTACT out back', 'set:' + WORK + '; employerclass=untracked|none; clock!=game'],
  ['down.warmth', 'watched a coworker struggle with the door', 'add:' + SELF],
  ['down.openness', 'steered the talk back to the same complaint after a coworker', 'add:' + SELF],
  ['down.integrity', 'nodded when the boss praised a report', 'add:' + SELF],
  ['down.outabout', 'told a coworker they were already asleep', 'add:' + SELF],
  ['hood.san-antonio', 'stood in line at Panadería La Doce before the early shift', 'add:' + SELF],
  ['hood.san-antonio', 'passed parents dropping kids at Early Shift Childcare', 'add:' + SELF],
  ['hood.eastlake', 'had a pint at Eastlake Tap Room after the late shift', 'add:' + SELF],
  ['work.barista', 'restocked the syrup pumps during the one quiet minute of the shift', 'add:' + SELF],
  ['occupation.transit', 'was late to a shift when the line went down', 'add:' + WORK + '; ' + SELF],
  ['occupation.transit', 'texted the boss a photo of the platform crowd', 'add:' + WORK + '; ' + SELF],
  ['econ.tight', 'put half the paycheck toward the past-due notice', 'add:' + WORK + '; ' + SELF],
  ['lifeEvent.home.up', 'A coworker said a {hood} seller might take an offer', 'add:' + WORK + '; ' + SELF],
  ['', 'took the job at the back of the fellowship hall', 'text:took the spot at the back of the fellowship hall'],
];
// R10: a named twin of each shift row, for a citizen with a Business_Ledger employer of record
const TWINS = [
  ['stayed late to finish the count with $CONTACT', 'stayed late at $EMPLOYER to finish the count with $CONTACT'],
  ['took a break with $CONTACT out back', 'took a break with $CONTACT out back at $EMPLOYER and came in laughing'],
];
const TWIN_COND = WORK + '; employerclass=biz; clock!=game';
(async () => {
  if (!TARGET || TARGET === '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA') throw new Error('target is not live');
  const client = await sheets.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: TARGET, fields: 'properties.title' })).data.properties.title;
  if (/sandox|sandbox/i.test(t)) throw new Error('title looks like a sandbox: ' + t);
  console.log('TARGET LIVE ' + TARGET.slice(0, 6) + '… "' + t + '"' + (apply ? ' (WRITE)' : ' (dry)'));
  global.Logger = { log() {} };
  eval(fs.readFileSync('/root/GodWorld/phase02-world-state/loadEventContentLedger.js', 'utf8'));
  const ecl = await sheets.getSheetData('Event_Content_Ledger'); const h = ecl[0].map(String), ci = n => h.indexOf(n);
  ['PoolKey', 'Text', 'Conditions', 'Active'].forEach(c => { if (ci(c) < 0) throw new Error('no column ' + c); });
  const find = (pk, head) => { const ix = []; ecl.forEach((r, i) => { if (i > 0 && (!pk || String(r[ci('PoolKey')]).trim() === pk) && String(r[ci('Text')]).trim().indexOf(head) === 0) ix.push(i); });
    if (ix.length !== 1) throw new Error('expected one row for ' + pk + ' / ' + head + ', found ' + ix.length); return ix[0]; };
  const after = ecl.map(r => r.slice()), changes = [];
  for (const [pk, head, how] of EDITS) {
    const i = find(pk, head), [op, val] = [how.slice(0, how.indexOf(':')), how.slice(how.indexOf(':') + 1)];
    if (op === 'text') { const old = String(ecl[i][ci('Text')]); after[i][ci('Text')] = old.replace('took the job at the back of the fellowship hall', val); changes.push([i, 'Text', after[i][ci('Text')]]); continue; }
    const cur = String(ecl[i][ci('Conditions')] || '').trim();
    const next = op === 'set' ? val : (cur ? cur.replace(/;\s*$/, '') + '; ' + val : val);
    after[i][ci('Conditions')] = next; changes.push([i, 'Conditions', next]);
  }
  const twins = TWINS.map(([head, text]) => { const i = find('with.person', head); const r = ecl[i].slice(); r[ci('Text')] = text; r[ci('Conditions')] = TWIN_COND;
    const ti = ci('Tags'); if (ti >= 0) r[ti] = String(r[ti]).replace(/auth:[^,]+/, 'auth:es-1209'); return r; });
  twins.forEach(r => after.push(r));
  const run = rows => { const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => rows }) } : null } }; loadEventContentLedger_(ctx); return ctx.summary.contentLedger || ctx.summary.eventContentLedger || ctx.summary; };
  const b = run(ecl), a = run(after);
  const pick = o => ({ lineCount: o.lineCount, skipped: o.skipped });
  console.log('real loader (PROD stage 112 = main): before ' + JSON.stringify(pick(b)) + ' | after ' + JSON.stringify(pick(a)));
  const problems = [];
  if (a.skipped !== b.skipped) problems.push('skipped moved ' + b.skipped + ' -> ' + a.skipped);
  if (a.lineCount - b.lineCount !== 2) problems.push('lineCount delta ' + (a.lineCount - b.lineCount) + ' != 2 (the twins)');
  changes.forEach(([i, col, v]) => console.log('  row ' + (i + 1) + ' ' + String(ecl[i][ci('PoolKey')]) + ' ' + col + ' -> ' + v));
  twins.forEach(r => console.log('  + twin: ' + r[ci('Text')] + ' | ' + r[ci('Conditions')]));
  fs.writeFileSync('/root/GodWorld/output/engine-sheet/2026-12-09-e380-prod/live-write-receipt.json', JSON.stringify({ changes: changes.map(([i, c, v]) => ({ row: i + 1, pool: ecl[i][ci('PoolKey')], col: c, from: ecl[i][ci(c)], to: v })), twins }, null, 1));
  if (problems.length) { console.log('PREFLIGHT FAIL:\n  ' + problems.join('\n  ')); process.exit(1); }
  console.log('PREFLIGHT PASS (' + changes.length + ' edits, 2 twins, 0 new skipped)');
  if (!apply) return;
  for (const [i, col, v] of changes) await sheets.updateCell('Event_Content_Ledger', i + 1, col, v);
  await sheets.appendRows('Event_Content_Ledger', twins);
  const back = await sheets.getSheetData('Event_Content_Ledger');
  const bad = changes.filter(([i, col, v]) => String(back[i][ci(col)]) !== v).length, tw = back.filter(r => TWINS.some(([, tx]) => String(r[ci('Text')]) === tx)).length;
  const br = run(back);
  console.log('READ BACK: edits matching ' + (changes.length - bad) + '/' + changes.length + ', twins ' + tw + '/2, loader ' + JSON.stringify(pick(br)));
  if (bad || tw !== 2 || br.skipped !== b.skipped) { console.log('READ BACK FAIL'); process.exit(1); }
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
