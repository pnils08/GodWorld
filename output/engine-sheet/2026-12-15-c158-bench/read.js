// stage-158 bench read (local, read-only). PASS rule written before the fire: C121 from live C120, a = PROD 157, b = + engine.384
// (with its agy fold) + engine.411 + engine.412. Both fires PASS (or resumed); C121 Engine_Errors besides checkpoint rows b <= a.
//  384: every C121 sale / purchase / verdict cell line has its one log twin; every verdict agrees with its hood's trajectory.
//  411: no C121 move stamps MigrationReason 'cost' or 'displaced'; the DisplacementRisk column is unchanged pre -> post on every row.
//  412: no C121 RENT_BURDEN_CRISIS hook; no hook with 'economic hardship' / 'had to sell' / 'stretched' / 'payments outran';
//       0 C121 lines 'the landlord's notice on the door' / 'told the landlord the check'.
const { load } = require('./tabdiff.js');
const obj = v => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = x => String(x == null ? '' : x).trim();
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const SCOPE = /^(Home|Home-Composure-(Up|Down)-S|LifeEvent-Home-Up-L)$/;
const inScope = (tag, text) => SCOPE.test(tag) && !/^paid \$\d+ in property tax/.test(text);
const ee = a => obj(load(a + '-post', 'Engine_Errors.json.gz')).filter(r => Number(r.Cycle) === 121 && !/Checkpoint/.test(s(r.Phase))).length;
function arm(a) {
  const SL = obj(load(a + '-post', 'Simulation_Ledger.json.gz')), PRE = obj(load(a + '-pre', 'Simulation_Ledger.json.gz'));
  const preBy = Object.fromEntries(PRE.map(r => [s(r.POPID), r]));
  const cells = [];
  SL.forEach(r => String(r.LifeHistory || '').split('\n').forEach(l => { const m = /^Y3C17 — \[([^\]]+)\] (.*)$/.exec(l); if (m && inScope(m[1], m[2])) cells.push({ pop: s(r.POPID), tag: m[1], text: m[2] }); }));
  const L = obj(load(a + '-post', 'LifeHistory_Log.json.gz')).filter(r => Number(r.Cycle) === 121);
  const log = L.filter(r => inScope(s(r.EventTag), s(r.EventText)));
  const matched = cells.filter(c => log.filter(l => s(l.POPID) === c.pop && s(l.EventTag) === c.tag && s(l.EventText) === c.text).length === 1).length;
  const orphan = log.filter(l => !cells.some(c => c.pop === s(l.POPID) && c.tag === s(l.EventTag) && c.text === s(l.EventText))).length;
  const NM = obj(load(a + '-post', 'Neighborhood_Map.json.gz')); const traj = {}; NM.forEach(r => { traj[s(r.Neighborhood)] = s(r.NeighborhoodTrajectory).toLowerCase(); });
  const badVerdict = cells.filter(c => /^Home-Composure/.test(c.tag)).filter(c => { const h = (/ten weeks in (.*) — /.exec(c.text) || [])[1]; const t = traj[h]; return t && ((t !== 'decay') !== /Up/.test(c.tag)); }).length;
  const moved = SL.filter(r => Number(r.MigratedCycle) === 121); const oldReason = moved.filter(r => /^(cost|displaced)$/i.test(s(r.MigrationReason))).length;
  const riskChanged = SL.filter(r => preBy[s(r.POPID)] && s(r.DisplacementRisk) !== s(preBy[s(r.POPID)].DisplacementRisk)).length;
  const H = obj(load(a + '-post', 'Story_Hook_Deck.json.gz')).filter(r => Number(r.Cycle) === 121);
  const crisis = H.filter(r => s(r.HookType) === 'RENT_BURDEN_CRISIS').length, hardWords = H.filter(r => /economic hardship|had to sell|stretched|payments outran/i.test(s(r.HookText))).length;
  const lines = L.filter(r => /landlord's notice on the door|told the landlord the check/.test(s(r.EventText))).length;
  return { cells: cells.length, matched, orphan, badVerdict, moved: moved.length, reasons: moved.map(r => s(r.MigrationReason)).join(','), oldReason, riskChanged, crisis, hardWords, lines };
}
const A = arm('a'), B = arm('b');
console.log('a', JSON.stringify(A), 'EE121', ee('a')); console.log('b', JSON.stringify(B), 'EE121', ee('b'));
chk('384 every in-scope cell line has its one log twin', B.matched === B.cells && B.orphan === 0, B.matched + '/' + B.cells + ', orphan ' + B.orphan);
chk('384 every settled-in verdict agrees with its hood\'s trajectory', B.badVerdict === 0, B.badVerdict);
chk('411 no C121 move stamped cost / displaced', B.oldReason === 0, B.reasons || 'no moves');
chk('411 DisplacementRisk unchanged on every row', B.riskChanged === 0, B.riskChanged + ' (a: ' + A.riskChanged + ')');
chk('412 no RENT_BURDEN_CRISIS hook, no hardship words on a hook', B.crisis === 0 && B.hardWords === 0, B.crisis + ' / ' + B.hardWords + ' (a: ' + A.crisis + ' / ' + A.hardWords + ')');
chk('412 the two rent-strain lines reach no one', B.lines === 0, B.lines + ' (a: ' + A.lines + ')');
chk('Engine_Errors at C121 besides checkpoint rows: b <= a', ee('b') <= ee('a'), ee('b') + ' / ' + ee('a'));
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS'); process.exit(fail ? 1 : 0);
