// engine.391 Acceptance 6: trend / spread / tier on every Cultural_Ledger row SIGHTED this Cycle (LastSeenCycle 120), recomputed by hand
// from the plan's rules (D4; the rule text of updateTrendTrajectory / updateMediaSpread / updateCityTier, transcribed here,
// not loaded) from the pre-fire row and the post-fire FameScore / MediaCount; and the Media_Ledger C120 row for each name.
const { load } = require('./tabdiff');
const trend = (prev, f, mc, sp) => { const d = f - prev; let t = d >= 15 ? 'viral' : d >= 10 ? 'surging' : d >= 3 ? 'rising' : d <= -8 ? 'fading' : d <= -5 ? 'falling' : d <= -1 ? 'cooling' : 'stable';
  if (sp >= 5 && d >= 3) t = 'surging'; if (sp >= 8 && d >= 5) t = 'viral'; if (sp >= 5 && d <= 0) t = 'cooling';
  if (mc >= 15 && d >= 2) t = 'viral'; else if (mc >= 10 && d >= 2) t = 'surging'; if (mc >= 20 && Math.abs(d) <= 2) t = 'established'; return t; };
const tier = (f, mc, sp, t) => { let s = 0; sp = sp || 1; if (f >= 20) s += 2; if (f >= 40) s += 4; if (f >= 80) s += 6; if (mc >= 5) s += 2; if (mc >= 10) s += 3; if (mc >= 20) s += 5; if (mc >= 50) s += 5;
  if (sp >= 3) s += 3; if (sp >= 6) s += 5; if (sp >= 10) s += 4; s += { viral: 6, surging: 4, rising: 2, established: 3, cooling: -2, falling: -4, fading: -6 }[t] || 0;
  return s >= 30 ? 'Iconic' : s >= 22 ? 'Global' : s >= 14 ? 'National' : s >= 6 ? 'Regional' : 'Local'; };
for (const [preL, postL] of [['b-pre', 'b-post'], ['c-pre', 'c-post']]) {
  const pre = load(preL, 'Cultural_Ledger.json.gz'), post = load(postL, 'Cultural_Ledger.json.gz'), h = post[0], I = n => h.indexOf(n);
  const ml = load(postL, 'Media_Ledger.json.gz'), mh = ml[0], M = n => mh.indexOf(n);
  let ok = 0, bad = 0; const stale = [];
  for (let i = 1; i < post.length; i++) {
    const a = pre[i], b = post[i]; if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (Number(b[I('LastSeenCycle')]) !== 120) { stale.push(b[I('Name')] + ' ' + a[I('FameScore')] + '->' + b[I('FameScore')] + ' keeps ' + b[I('TrendTrajectory')] + '/' + b[I('CityTier')]); continue; }
    const f = Number(b[I('FameScore')]), mc = Number(b[I('MediaCount')]), sp0 = Number(a[I('MediaSpread')]);
    const wantSp = sp0; // the only sighting source this Cycle is SystemEngine (FirstRefSource / the night draw): no spread
    const wantT = trend(Number(a[I('FameScore')]), f, mc, wantSp), wantK = tier(f, mc, wantSp, wantT);
    const got = [b[I('MediaSpread')], b[I('TrendTrajectory')], b[I('CityTier')]], want = [wantSp, wantT, wantK];
    const mrow = ml.slice(1).filter(r => Number(r[M('Cycle')]) === 120 && r[M('NameUsed')] === b[I('Name')]);
    const mOk = mrow.every(r => Number(r[M('FameScore')]) === f && r[M('TrendTrajectory')] === wantT && Number(r[M('MediaSpread')]) === wantSp && r[M('CityTier')] === wantK);
    const pass = JSON.stringify(got) === JSON.stringify(want) && mOk; pass ? ok++ : bad++;
    console.log(postL + ' ' + b[I('Name')] + ': fame ' + a[I('FameScore')] + '->' + f + ' mc ' + mc + ' | got ' + JSON.stringify(got) + ' want ' + JSON.stringify(want) + ' | Media_Ledger rows ' + mrow.length + (mOk ? ' match' : ' MISMATCH') + (pass ? '' : '  <-- FAIL'));
  }
  console.log(postL + ' not sighted (fade / scandal only; helpers not run — D4 scope, same as PROD): ' + stale.length + ' — ' + stale.join('; '));
  console.log(postL + ': ' + ok + ' sighted rows match the hand computation, ' + bad + ' do not');
}
