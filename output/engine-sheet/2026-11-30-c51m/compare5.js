// civic.51 fourth candidate (5e46e8185: M16 approval follows the floor, M18 housing / business channels). Reads snap-m18-*.json and log-m18-*.txt.
//   node output/engine-sheet/2026-11-30-c51m/compare5.js
const fs = require('fs'), path = require('path');
const rd = l => { try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'snap-' + l + '.json'), 'utf8')); } catch (_) { return null; } };
const lg = l => { try { return fs.readFileSync(path.join(__dirname, 'log-' + l + '.txt'), 'utf8').split('\n'); } catch (_) { return []; } };
const f2 = n => (n >= 0 ? '+' : '') + n.toFixed(2);
const bal = s => s.treasury.length ? Number(s.treasury[s.treasury.length - 1].BalanceAfter) : NaN;
const num = v => Number(String(v == null ? '' : v).replace(/[%$,\s]/g, ''));
const appr = s => { const o = {}; s.offices.forEach(x => { const m = /^(\S+) (\S*)$/.exec(x); o[m[1]] = Number(m[2]); }); return o; };

console.log('#1 the new code with nothing set (no motions, every new size 0, no housing / business in any mold) against the third round\'s M11-off run — must be the same world');
for (const i of [1, 2, 3, 4]) {
  const a = rd('m18-control-' + i), b = rd('m11-off-' + i); if (!a || !b) { console.log('  fire ' + i + ': snapshot missing'); continue; }
  let n = 0, w = 0; for (const h of Object.keys(b.hoods)) for (const k of Object.keys(b.hoods[h])) { const d = Math.abs(a.hoods[h][k] - b.hoods[h][k]); if (d > 1e-9) { n++; w = Math.max(w, d); } }
  const dm = Object.keys(b.demo).filter(h => JSON.stringify(a.demo[h]) !== JSON.stringify(b.demo[h])).length;
  console.log('  fire ' + i + ' C' + a.cycle + ': hood cells differing ' + n + (n ? ' (largest ' + w.toFixed(3) + ')' : '') + ' | demographics rows differing ' + dm + ' | approvals ' + (JSON.stringify(a.offices) === JSON.stringify(b.offices) ? 'same' : 'DIFFER') +
    ' | treasury ' + (bal(a) === bal(b) ? 'same' : bal(a) + ' vs ' + bal(b)) + ' | Engine_Errors ' + a.engineErrors + ' / ' + b.engineErrors);
}

console.log('\n#2 M18 — ten motions (housing passes on West Oakland and Downtown, fails on Grand Lake; building passes on Temescal, fails on KONO) against the control');
const HOODS = { 'West Oakland': 'housing passed', Downtown: 'housing passed', 'Grand Lake': 'housing failed', Temescal: 'building passed', KONO: 'building failed', Rockridge: 'event passed', Glenview: 'park failed', Laurel: 'school passed', Fruitvale: 'clinic passed', Dimond: 'shopping not held' };
for (const i of [1, 2, 3, 4]) {
  const m = rd('m18-motions-' + i), c = rd('m18-control-' + i); if (!m || !c) { console.log('  fire ' + i + ': snapshot missing'); continue; }
  console.log('  == fire ' + i + ' C' + m.cycle + ' | treasury motions − control ' + (bal(m) - bal(c)) + ' | Engine_Errors ' + m.engineErrors + ' / ' + c.engineErrors);
  const hp = Object.keys(c.hoods).filter(h => m.hoods[h].HousingPressure !== c.hoods[h].HousingPressure);
  console.log('     HousingPressure, control → motions: ' + (hp.length ? hp.map(h => h + ' ' + c.hoods[h].HousingPressure + ' → ' + m.hoods[h].HousingPressure + (HOODS[h] ? ' (' + HOODS[h] + ')' : ' (no motion)') + ' [' + c.hoods[h].Trajectory + ', momentum ' + c.hoods[h].Momentum + ']').join('; ') : 'equal in every hood') +
    ' | Grand Lake ' + c.hoods['Grand Lake'].HousingPressure + ' → ' + m.hoods['Grand Lake'].HousingPressure);
  const by = {};
  for (const id of Object.keys(c.biz)) { if (!m.biz[id]) continue; const h = c.biz[id].hood; const d = num(m.biz[id].growth) - num(c.biz[id].growth); if (!isFinite(d)) continue; (by[h] = by[h] || []).push(Math.round(d * 100) / 100); }
  for (const h of Object.keys(by)) { const v = by[h], nz = v.filter(x => x !== 0).length; if (HOODS[h] || nz) console.log('     growth ' + (h + (HOODS[h] ? ' (' + HOODS[h] + ')' : '')).padEnd(34) + nz + ' of ' + v.length + ' businesses differ' + (nz ? ': ' + v.map(f2).join(' ') : '')); }
  const L = lg('m18-motions-' + i);
  L.filter(l => /housing motion eased|initiative lift/.test(l)).forEach(l => console.log('     log: ' + (/housing motion eased.*$/.exec(l) || /initiative lift \d+ \/ drag \d+/.exec(l) || [l])[0].slice(0, 200)));
  L.filter(l => /motion INIT-9(0[6-9]|10)|motion (lapsed|not held)/.test(l)).forEach(l => console.log('     ' + l.slice(0, 190)));
  const tm = m.tracker.filter(r => /^INIT-9/.test(r.InitiativeID)).map(r => r.InitiativeID.slice(5) + ' ' + r.Status + (r.Outcome ? '/' + r.Outcome : '')).join(', '); console.log('     rows: ' + tm);
}

console.log('\n#3 M16 — the same ten motions with the ten approval sizes on, against them at 0');
const CFG = { passed: 2, failed: 1, landing: 1, floor: 0.5, noBallot: 2, idle: 1, idleCycles: 4, noShow: 2, cap: 4 };
const wd = ts => { const ms = new Date(ts).getTime(); if (isNaN(ms)) return null; return new Intl.DateTimeFormat('en-US', { timeZone: 'America/Chicago', weekday: 'short' }).format(new Date(ms)); };   // the test's own clock, not the engine's function
for (const i of [1, 2, 3, 4]) {
  const on = rd('m18-motions16-' + i), off = rd('m18-motions-' + i); if (!on || !off) { console.log('  fire ' + i + ': snapshot missing'); continue; }
  const A = appr(on), B = appr(off), cyc = on.cycle;
  console.log('  == fire ' + i + ' C' + cyc + ' | approval, sizes 0 → sizes on: ' + Object.keys(B).map(k => k.replace('COUNCIL-', '') + ' ' + B[k] + '→' + A[k] + ' (' + f2(A[k] - B[k]).replace('.00', '') + ')').join(', '));
  if (i === 1) {
    // expected at the vote fire, worked here from the sheet alone: the tracker after the count, the ballots, the working-day rows
    const rows = on.tracker.filter(r => String(r.Type).toLowerCase() === 'motion');
    const worked = {}; (on.wakes || []).forEach(w => { const d = wd(w[1]); if (d && d !== 'Sun') worked[w[0]] = (worked[w[0]] || []).concat(d); });
    console.log('     working days on record for C' + (cyc - 1) + ': ' + (Object.keys(worked).map(p => p + ' ' + worked[p].join('/')).join(', ') || 'none') + ' | holders ' + JSON.stringify(on.holders));
    const cfgRow = on.config.find(x => /^approvalIdleFromCycle/.test(x)); const idleFrom = cfgRow ? Number(cfgRow.split('=')[1]) : NaN;
    const exp = {};
    for (const office of Object.keys(B)) {
      const council = /^COUNCIL/.test(office); let d = 0, absent = 0; const why = [];
      let own = 0;
      for (const r of rows) {
        const st = String(r.Status).toLowerCase(), vc = Number(r.VoteCycle), mine = String(r.ProposingOffice).toUpperCase() === office;
        if (mine) own++;
        if (mine && vc === cyc && st === 'passed') { d += CFG.passed; why.push(r.InitiativeID.slice(5) + ' passed +2'); }
        if (mine && vc === cyc && st === 'failed') { d -= CFG.failed; why.push(r.InitiativeID.slice(5) + ' failed -1'); }
        if (council && vc === cyc && /^(passed|failed|pending-vote|proposed)$/.test(st)) { let b = {}; try { b = JSON.parse(r.Ballots); } catch (_) {} const v = String(b[office] || '').toUpperCase(); if (!v || v === 'NO-CALL') { absent += CFG.noBallot; why.push('no ballot ' + r.InitiativeID.slice(5) + ' -2'); } }
      }
      if (council && !own && cyc - idleFrom >= CFG.idleCycles) { absent += CFG.idle; why.push('idle -1'); }
      if (on.holders[office] && !worked[on.holders[office]]) { absent += CFG.noShow; why.push('no working day -2'); }
      const charged = Math.min(absent, CFG.cap); if (charged < absent) why.push('capped at -' + CFG.cap);
      exp[office] = d - charged; exp[office + ':why'] = why.join(', ');
    }
    let ok = true;
    for (const office of Object.keys(B)) { const got = A[office] - B[office]; if (got !== exp[office]) ok = false; console.log('     ' + office.padEnd(11) + 'expected ' + f2(exp[office]).replace('.00', '').padStart(3) + '  got ' + f2(got).replace('.00', '').padStart(3) + (got === exp[office] ? '' : '  <<< DIFFERS') + '   ' + exp[office + ':why']); }
    console.log('     ' + (ok ? 'every seat moved by exactly what its record says' : 'MISMATCH — read the lines above'));
    const same = k => JSON.stringify(on[k]) === JSON.stringify(off[k]);
    let hc = 0; for (const h of Object.keys(off.hoods)) for (const k of Object.keys(off.hoods[h])) if (on.hoods[h][k] !== off.hoods[h][k]) hc++;
    console.log('     everything else at the vote fire: hood cells differing ' + hc + ' | demographics ' + (same('demo') ? 'same' : 'differ') + ' | treasury ' + (bal(on) === bal(off) ? 'same' : 'differ') + ' | businesses ' + (same('biz') ? 'same' : 'differ') + ' | motion rows ' + (JSON.stringify(on.tracker.map(r => [r.InitiativeID, r.Status, r.Outcome])) === JSON.stringify(off.tracker.map(r => [r.InitiativeID, r.Status, r.Outcome])) ? 'same' : 'differ'));
  }
  const L = lg('m18-motions16-' + i);
  L.filter(l => /\((CITYWIDE|D[1-9])\): \d+ → \d+/.test(l)).forEach(l => { const head = /^.*?\((CITYWIDE|D[1-9])\): \d+ → \d+ \(Δ[-+]?\d+\)/.exec(l); const mine = l.split(', ').filter(x => /passed \(\+|failed \(-|at work in the district|missed in the district|no ballot on|nothing brought to the floor|no working day on record|not showing capped|challenger|level target/.test(x)).map(x => x.replace(/^.*\(Δ[-+]?\d+\) /, '').slice(0, 90)); console.log('     ' + (head ? head[0] : l.slice(0, 60)) + ' — ' + mine.join(' | ')); });
  const off16 = lg('m18-motions-' + i).filter(l => /no ballot on|nothing brought to the floor|no working day on record|at work in the district/.test(l)).length;
  console.log('     the same lines in the sizes-0 run: ' + off16);
}
