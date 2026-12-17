// civic.55 T1 bench read (local, read-only on the snapshots). node read.js
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/s/883517198519/scratchpad/c55-snaps-run2';
const load = (l, t) => { const d = FULL + '/' + l; const f = fs.readdirSync(d).find(x => x.replace(/\.json\.gz$/, '').toLowerCase() === t.toLowerCase()); return f ? JSON.parse(zlib.gunzipSync(fs.readFileSync(d + '/' + f))) : null; };
const objs = v => v ? v.slice(1).map(r => Object.fromEntries(v[0].map((h, i) => [h, r[i] === undefined ? '' : r[i]]))) : [];
const tr = l => objs(load(l, 'Initiative_Tracker'));
const charges = (l, id) => objs(load(l, 'City_Treasury')).filter(t => String(t.Counterparty) === id && String(t.Entry).toUpperCase() !== 'OPENING').map(t => 'C' + t.Cycle + ' ' + t.Entry + ' ' + t.Amount);
const row = (l, id) => tr(l).find(r => r.InitiativeID === id) || {};
const show = r => ['Status', 'Outcome', 'MayoralAction', 'MayoralActionCycle', 'OverrideVoteCycle', 'OverrideOutcome', 'Stage'].map(k => k + '=' + r[k]).join(' ');
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const labels = ['a-c121-post', 'b-c121-post', 'c-c121-post', 'c-c122-post'];
for (const l of labels) {
  console.log('== ' + l);
  for (const id of ['INIT-901', 'INIT-902', 'INIT-903', 'INIT-904', 'INIT-905']) console.log('  ' + id + ' ' + show(row(l, id)) + ' | charges: ' + (charges(l, id).join('; ') || 'none'));
}
const c1 = 'c-c121-post', c2 = 'c-c122-post';
ok(charges(c1, 'INIT-901').length === 0 && row(c1, 'INIT-901').Status === 'passed', '901 unsigned: held at C121, no charge');
ok(charges(c1, 'INIT-902').length > 0, '902 signed C120: charged at C121');
ok(row(c1, 'INIT-903').Status === 'passed' && row(c1, 'INIT-903').OverrideOutcome === 'PASSED' && Number(row(c1, 'INIT-903').OverrideVoteCycle) === 121, '903 6 YES: overridden at C121');
ok(charges(c1, 'INIT-903').length === 0 && charges(c2, 'INIT-903').some(x => /^C122/.test(x)), '903: no charge at C121, charged at C122 (run from the override)');
ok(row(c1, 'INIT-904').Status === 'resolved' && row(c1, 'INIT-904').Outcome === 'VETOED' && row(c1, 'INIT-904').OverrideOutcome === 'FAILED', '904 5 YES: veto stands');
ok(row(c1, 'INIT-905').Status === 'resolved' && row(c1, 'INIT-905').Outcome === 'LAPSED-UNSIGNED', '905 unsigned past the window: lapsed');
ok(charges(c2, 'INIT-901').length === 0 && row(c2, 'INIT-901').Status === 'passed', '901 still held at C122');
const old = l => JSON.stringify(tr(l).filter(r => !/^INIT-90/.test(r.InitiativeID)).map(r => { const o = Object.assign({}, r); delete o.LastUpdated; return o; }));
ok(old('b-c121-post') === old('c-c121-post'), 'the 14 older rows: b and c equal');
const wc = l => load(l, 'World_Config') || [];
ok(['civicMayorSignOn', 'civicMayorSignFromCycle', 'civicMotionOverrideVotes', 'approvalMayorSignLanding', 'approvalMayorOverridden'].every(k => wc('b-c121-post').some(r => r[0] === k)), 'b: the five keys seeded on World_Config');
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS');
