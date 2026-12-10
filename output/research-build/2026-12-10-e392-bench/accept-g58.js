// engine.392 Task 5: (b) vs (a) on Cultural_Ledger. The prediction set comes from arm (a)'s own pre/post: rows NOT sighted
// at C120 (LastSeenCycle != 120) whose FameScore moved. In (b) each must carry TrendTrajectory / CityTier = the rule
// (transcribed, not loaded) on (pre score, post score, pre MediaCount, pre MediaSpread); every other cell of every row and
// every unpredicted row must equal (a). Media_Ledger C120 rows naming a predicted row carry the same pair.
const { load } = require('./tabdiff');
const trend = (prev, f, mc, sp) => { const d = f - prev; let t = d >= 15 ? 'viral' : d >= 10 ? 'surging' : d >= 3 ? 'rising' : d <= -8 ? 'fading' : d <= -5 ? 'falling' : d <= -1 ? 'cooling' : 'stable';
  if (sp >= 5 && d >= 3) t = 'surging'; if (sp >= 8 && d >= 5) t = 'viral'; if (sp >= 5 && d <= 0) t = 'cooling';
  if (mc >= 15 && d >= 2) t = 'viral'; else if (mc >= 10 && d >= 2) t = 'surging'; if (mc >= 20 && Math.abs(d) <= 2) t = 'established'; return t; };
const tier = (f, mc, sp, t) => { let s = 0; sp = sp || 1; if (f >= 20) s += 2; if (f >= 40) s += 4; if (f >= 80) s += 6; if (mc >= 5) s += 2; if (mc >= 10) s += 3; if (mc >= 20) s += 5; if (mc >= 50) s += 5;
  if (sp >= 3) s += 3; if (sp >= 6) s += 5; if (sp >= 10) s += 4; s += { viral: 6, surging: 4, rising: 2, established: 3, cooling: -2, falling: -4, fading: -6 }[t] || 0;
  return s >= 30 ? 'Iconic' : s >= 22 ? 'Global' : s >= 14 ? 'National' : s >= 6 ? 'Regional' : 'Local'; };
const ap = load('a-pre', 'Cultural_Ledger.json.gz'), aq = load('a-post', 'Cultural_Ledger.json.gz'), bp = load('b-pre', 'Cultural_Ledger.json.gz'), bq = load('b-post', 'Cultural_Ledger.json.gz');
const h = aq[0], I = n => h.indexOf(n);
if (JSON.stringify(ap) !== JSON.stringify(bp)) { console.log('PRE-FIRE Cultural_Ledger differs between arms — comparison void'); process.exit(1); }
let predicted = 0, ok = 0, bad = 0, untouchedOk = 0, untouchedBad = 0; const lines = [], pred = new Map();
// agy F3: the prediction set is rows present before the fire (a CREATE appended this Cycle is not a move); appended rows
// are compared whole, arm to arm. Each predicted move is classed by what the arm (a) row shows (fade = quiet > 10 Cycles).
const causes = {};
for (let i = ap.length; i < Math.max(aq.length, bq.length); i++) {
  if (JSON.stringify(aq[i]) === JSON.stringify(bq[i])) untouchedOk++; else { untouchedBad++; lines.push('APPENDED ROW DIFFERS row ' + (i + 1)); }
}
for (let i = 1; i < ap.length; i++) {
  const pre = ap[i], a = aq[i], b = bq[i];
  const moved = Number(a[I('FameScore')]) !== Number(pre[I('FameScore')]) && Number(a[I('LastSeenCycle')]) !== 120;
  if (!moved) { if (JSON.stringify(a) === JSON.stringify(b)) untouchedOk++; else { untouchedBad++; lines.push('UNPREDICTED DIFF row ' + (i + 1) + ' ' + a[I('Name')]); } continue; }
  predicted++;
  const dlt = Number(a[I('FameScore')]) - Number(pre[I('FameScore')]);
  const cause = dlt === -1 && 120 - Number(pre[I('LastSeenCycle')]) > 10 ? 'fade' : dlt === -2 ? 'scandal-or-hard-light' : dlt > 0 ? 'paper-or-floor' : 'other ' + dlt;
  causes[cause] = (causes[cause] || 0) + 1;
  const f = Number(a[I('FameScore')]), mc = Number(pre[I('MediaCount')]) || 0, sp = Number(pre[I('MediaSpread')]) || 0;
  const wt = trend(Number(pre[I('FameScore')]), f, mc, sp || 1), wk = tier(f, mc, sp || 1, wt);
  pred.set(String(a[I('Name')]), [wt, wk]);
  const others = h.every((c, j) => ['TrendTrajectory', 'CityTier'].includes(c) || JSON.stringify(a[j]) === JSON.stringify(b[j]));
  const pass = b[I('TrendTrajectory')] === wt && b[I('CityTier')] === wk && others; pass ? ok++ : bad++;
  lines.push((pass ? 'ok  ' : 'BAD ') + a[I('Name')] + ': ' + pre[I('FameScore')] + '->' + f + ' mc ' + mc + ' sp ' + sp + ' | PROD ' + a[I('TrendTrajectory')] + '/' + a[I('CityTier')] +
    ' | cand ' + b[I('TrendTrajectory')] + '/' + b[I('CityTier')] + ' | rule ' + wt + '/' + wk + (others ? '' : ' | OTHER CELLS DIFFER'));
}
const ml = load('b-post', 'Media_Ledger.json.gz'), mh = ml[0], M = n => mh.indexOf(n);
const mrows = ml.slice(1).filter(r => Number(r[M('Cycle')]) === 120 && pred.has(r[M('NameUsed')]));
const mOk = mrows.every(r => r[M('TrendTrajectory')] === pred.get(r[M('NameUsed')])[0] && r[M('CityTier')] === pred.get(r[M('NameUsed')])[1]);
lines.forEach(l => console.log(l));
console.log('MOVE CAUSES: ' + JSON.stringify(causes));
console.log('PREDICTED (unsighted, moved): ' + predicted + ' — ' + ok + ' match the rule, ' + bad + ' do not; UNPREDICTED rows: ' + untouchedOk + ' byte-equal, ' + untouchedBad + ' differ; Media_Ledger rows naming a predicted row: ' + mrows.length + (mOk ? ' (all match)' : ' (MISMATCH)'));
process.exit(bad || untouchedBad || !mOk ? 1 : 0);
