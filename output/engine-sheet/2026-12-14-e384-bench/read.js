// engine.384 bench read (local, read-only). PASS rule written before the fire: C121 from live C120, a = PROD 157, b = + engine.384.
//  both fires PASS (or resumed); C121 Engine_Errors besides checkpoint rows b <= a;
//  b: every C121 cell line tagged Home / Home-Composure-* / LifeEvent-Home-* that is a sale, a purchase or a verdict has one log
//     row with the same POPID, tag and text (property-tax [Home] lines and the forced sale stay cell-only — not counted);
//  b: every C121 settled-in verdict agrees with its hood's trajectory (growth/steady = worked, decay = same problems);
//  b: no hook text carries 'had to sell' / 'stretched' / 'payments outran'. a: its counts reported.
const { load } = require('./tabdiff.js');
const obj = v => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = x => String(x == null ? '' : x).trim();
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const SCOPE = /^(Home|Home-Composure-(Up|Down)-S|LifeEvent-Home-Up-L)$/;
const inScope = (tag, text) => SCOPE.test(tag) && !/^paid \$\d+ in property tax/.test(text);
function arm(a) {
  const SL = obj(load(a + '-post', 'Simulation_Ledger.json.gz'));
  const cells = [];
  SL.forEach(r => String(r.LifeHistory || '').split('\n').forEach(l => { const m = /^Y3C17 — \[([^\]]+)\] (.*)$/.exec(l); if (m && inScope(m[1], m[2])) cells.push({ pop: s(r.POPID), tag: m[1], text: m[2] }); }));
  const log = obj(load(a + '-post', 'LifeHistory_Log.json.gz')).filter(r => Number(r.Cycle) === 121 && inScope(s(r.EventTag), s(r.EventText)));
  const matched = cells.filter(c => log.filter(l => s(l.POPID) === c.pop && s(l.EventTag) === c.tag && s(l.EventText) === c.text).length === 1).length;
  const orphanLog = log.filter(l => !cells.some(c => c.pop === s(l.POPID) && c.tag === s(l.EventTag) && c.text === s(l.EventText))).length;
  const NS = obj(load(a + '-post', 'Neighborhood_Map.json.gz')); const trajOf = {}; NS.forEach(r => { trajOf[s(r.Neighborhood)] = s(r.Trajectory || r.NeighborhoodTrajectory).toLowerCase(); });
  const verdicts = cells.filter(c => /^Home-Composure/.test(c.tag)).map(c => { const h = (/ten weeks in (.*) — /.exec(c.text) || [])[1]; const t = trajOf[h]; return { h, t, up: /Up/.test(c.tag), ok: t ? ((t !== 'decay') === /Up/.test(c.tag)) : null }; });
  const hooks = obj(load(a + '-post', 'Story_Hook_Deck.json.gz')).filter(r => Number(r.Cycle) === 121 && /had to sell|stretched|payments outran/i.test(s(r.HookText)));
  return { cells: cells.length, log: log.length, matched, orphanLog, verdicts, badHooks: hooks.length };
}
const A = arm('a'), B = arm('b');
console.log('a', JSON.stringify(Object.assign({}, A, { verdicts: A.verdicts.length }))); console.log('b', JSON.stringify(Object.assign({}, B, { verdicts: B.verdicts })));
chk('b: every in-scope cell line has its one log twin', B.matched === B.cells && B.orphanLog === 0, B.matched + '/' + B.cells + ', orphan log ' + B.orphanLog);
chk('b: every settled-in verdict agrees with its hood\'s trajectory (where the map carries one)', B.verdicts.every(v => v.ok !== false), JSON.stringify(B.verdicts.filter(v => v.ok === false)));
chk('b: no hook with the hardship words', B.badHooks === 0, B.badHooks);
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS'); process.exit(fail ? 1 : 0);
