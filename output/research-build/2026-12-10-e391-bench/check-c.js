// engine.391 Task 4 arm (c) readback (local, from the full snapshots). Independent recount of the eligible set from the
// post-fire cells, against the scandals the engine wrote.  node check-c.js
const { load } = require('./tabdiff');
const STAMP = 'Y3C16', CYCLE = 120;
const PILLARS = new Set(['POP-00001', 'POP-00003', 'POP-00018', 'POP-00019', 'POP-00021']);
const LINES = { lapse: [], setback: [], badpress: [] };
load('c-pre', 'Event_Content_Ledger.json.gz').forEach(r => { const m = String(r[1]).match(/^scandal\.(\w+)\.down$/); if (m) LINES[m[1]].push(String(r[3])); });
const ALL = new Map(); Object.keys(LINES).forEach(k => LINES[k].forEach(t => ALL.set(t, k)));
const led = load('c-post', 'Simulation_Ledger.json.gz'), h = led[0].map(String), I = n => h.indexOf(n);
const pre = load('c-pre', 'Simulation_Ledger.json.gz'), preBy = new Map(pre.slice(1).map(r => [r[I('POPID')], r]));
const out = { ledgerRows: led.length - 1 };
const scandal = new Map(), facts = new Map(), notes = [];
for (const r of led.slice(1)) {
  const pop = String(r[I('POPID')]), cell = String(r[I('LifeHistory')] || '').split('\n').filter(l => l.indexOf(STAMP + ' — ') === 0);
  const sl = cell.filter(l => /\[Scandal-Composure-Down-/.test(l));
  if (sl.length) scandal.set(pop, { lines: sl, r });
  const f = cell.filter(l => !/\[Scandal-/.test(l)).map(l => (l.match(/\[([^\]]+)\]/) || [])[1] || '');
  facts.set(pop, f);
}
// independent eligibility: lapse = a graded *-Integrity-Down-* tag or BoundaryCompromised this Cycle (plan D3)
const age = r => { const a = Number(r[I('Age')]); return isFinite(a) && a > 0 ? a : null; };
const isLapse = t => /-Integrity-Down-/.test(t) || /BoundaryCompromised/.test(t);
let lapseElig = 0, lapseMissed = [];
for (const r of led.slice(1)) {
  const pop = String(r[I('POPID')]); if (PILLARS.has(pop)) continue;
  if (!/^(active|retired)$/i.test(String(r[I('Status')]).trim())) continue;
  const a = age(r); if (a !== null && a < 18) continue;
  if (!(facts.get(pop) || []).some(isLapse)) continue;
  lapseElig++; if (!scandal.has(pop)) lapseMissed.push(pop);
}
out.lapseEligibleRecount = lapseElig; out.lapseEligibleWithoutScandal = lapseMissed;
const bad = []; const kinds = {}; const textKinds = {}; const nonLapseCarriers = [];
for (const [pop, { lines, r }] of scandal) {
  if (lines.length !== 1) bad.push(pop + ' has ' + lines.length + ' scandal lines');
  if (PILLARS.has(pop)) bad.push(pop + ' is a pillar');
  if (!/^(active|retired)$/i.test(String(r[I('Status')]).trim())) bad.push(pop + ' status ' + r[I('Status')]);
  const a = age(r); if (a !== null && a < 18) bad.push(pop + ' age ' + a);
  const text = lines[0].replace(/^.*?\] /, ''); const k = ALL.get(text);
  if (!k) bad.push(pop + ' text not in the 24: ' + text); else textKinds[k] = (textKinds[k] || 0) + 1;
  const f = facts.get(pop) || [];
  if (!f.some(isLapse)) nonLapseCarriers.push(pop + ' [' + k + '] ' + f.join(', ').slice(0, 200));
  // the cell before the fire did not carry it
  if (String((preBy.get(pop) || [])[I('LifeHistory')] || '').indexOf('Scandal-') >= 0) bad.push(pop + ' had a scandal line before');
}
out.scandals = scandal.size; out.byLineKind = textKinds; out.violations = bad; out.nonLapseCarriers = nonLapseCarriers;
// the urn: within each kind, no repeat until the pool of 8 is used up
const draws = {}; for (const [, { lines }] of scandal) { const t = lines[0].replace(/^.*?\] /, ''); const k = ALL.get(t); (draws[k] = draws[k] || []).push(t); }
out.urn = Object.fromEntries(Object.entries(draws).map(([k, ts]) => { const c = {}; ts.forEach(t => c[t] = (c[t] || 0) + 1); const v = Object.values(c); return [k, { draws: ts.length, distinct: v.length, max: Math.max(...v), min: Math.min(...v) }]; }));
// LifeHistory_Log: one row per scandal; no scandal text outside a scandal tag (generator skip)
const LL = load('c-post', 'LifeHistory_Log.json.gz').slice(1).filter(r => Number(r[6]) === CYCLE);
const logS = LL.filter(r => /^Scandal-Composure-Down-/.test(String(r[3])));
out.logRows = logS.length; out.logPopsMatchCells = logS.every(r => scandal.has(String(r[1]))) && new Set(logS.map(r => String(r[1]))).size === scandal.size;
out.scandalTextOutsideScandalTag = LL.filter(r => ALL.has(String(r[4])) && !/^Scandal-/.test(String(r[3]))).length;
out.scandalTextInAnyCellOutsideTag = led.slice(1).reduce((n, r) => n + String(r[I('LifeHistory')] || '').split('\n').filter(l => l.indexOf(STAMP) === 0 && !/\[Scandal-/.test(l) && ALL.has(l.replace(/^.*?\] /, ''))).length, 0);
// hooks
const sh = load('c-post', 'Story_Hook_Deck.json.gz'), shh = sh[0].map(String);
const hooks = sh.slice(1).filter(r => r.some(v => String(v) === 'CITIZEN_SCANDAL'));
out.hookHeader = shh; out.scandalHooks = hooks.length; out.hookSample = hooks.slice(0, 2).map(r => JSON.stringify(r).slice(0, 400));
// Dial_Moves composure rows for scandal citizens
const dm = load('c-post', 'Dial_Moves.json.gz'), dmh = dm[0].map(String); out.dialMovesHeader = dmh;
const dmRows = dm.slice(1).filter(r => Number(r[dmh.indexOf('Cycle')]) === CYCLE && scandal.has(String(r[dmh.indexOf('POPID')])) && /composure/i.test(JSON.stringify(r)) && /Scandal/i.test(JSON.stringify(r)));
out.dialMovesScandal = dmRows.length; out.dialMovesSample = dmRows.slice(0, 3).map(r => JSON.stringify(r).slice(0, 300));
console.log(JSON.stringify(out, null, 1));
