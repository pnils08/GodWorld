// engine.400 bench read (local, read-only) off the snapshots — plan Task 5 / Acceptance 1–5.   node read.js
//   a = base (PROD), b = candidate, c = candidate + plant (plant.js: Tier 3/4 ENGINE citizens at integrity 5, carried clearance 0.7)
const fs = require('fs'), path = require('path'), vm = require('vm');
const { load, cmp, FULL } = require('./tabdiff.js');
const D = __dirname, CYC = 120, WT = '/root/GodWorld-e400';
const tab = (l, t) => load(l, t + '.json.gz');
const objs = v => { if (!v || !v.length) return []; const h = v[0].map(String); return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { o[k] = r[i] === undefined ? '' : r[i]; }); return o; }); };
const have = l => fs.existsSync(path.join(D, 'snaps', l + '.json'));
const r2 = x => Math.round(x * 100) / 100;
const fire = a => { const f = D + '/logs/fire-' + a + '.out'; const s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; return { verdict: (s.match(/"verdict": "([^"]+)"/) || [])[1], newEE: (s.match(/"newEE": (\[[^\]]*\])/) || [])[1] }; };
const say = s => console.log(s);
let FAILS = 0; const check = (label, ok, detail) => { say('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + label + (ok || detail === undefined ? '' : ' — ' + detail)); if (!ok) FAILS++; };

// engine code, for the line marks and the clearance draw
const box = { Logger: { log() {} }, console }; vm.createContext(box);
vm.runInContext(fs.readFileSync(WT + '/utilities/cycleModes.js', 'utf8'), box);
vm.runInContext(fs.readFileSync(WT + '/phase05-citizens/runConductEngine.js', 'utf8').replace(/function runConductEngine_\(ctx\) \{[\s\S]*$/, ''), box);
const MARK = vm.runInContext('CONDUCT_LINE_KIND_', box);
const draw = popId => vm.runInContext('seededRngFor_(' + CYC + ', ' + JSON.stringify('conduct-clearance:C' + CYC + ':' + popId) + ')()', box);

const cfgOf = l => { const o = {}; (tab(l, 'World_Config') || []).forEach(r => { o[r[0]] = r[1]; }); return o; };
const fine = (inc, level, c) => { inc = Number(inc) || 0; if (!(inc > 0)) return 0; const m = { minor: ['fineRateMinor', 'fineCapMinor'], serious: ['fineRateSerious', 'fineCapSerious'], grave: ['fineRateGrave', null] }[level];
  return Math.round(Math.min(inc * Number(c[m[0]]), m[1] ? Number(c[m[1]]) : Infinity)); };
const census = l => objs(tab(l, 'Care_Justice_Census')).filter(r => Number(r.Cycle) === CYC);
const courtRow = l => objs(tab(l, 'City_Treasury')).filter(r => Number(r.Cycle) === CYC && r.Counterparty === 'COURT');
function courtExpect(arm, byKind) {
  const pre = arm + '-pre', post = arm + '-post', c = cfgOf(pre);
  const med = {}; objs(tab(pre, 'Neighborhood_Map')).forEach(r => { med[r.Neighborhood] = Number(r.MedianIncome); });
  const lv = {}; objs(tab(post, 'Crime_Metrics')).forEach(r => { lv[r.Neighborhood] = [Number(r.PropertyLevel), Number(r.ViolentLevel), Number(r.QolLevel)]; });
  let amt = 0, cases = 0; const skipped = [];
  census(post).filter(r => r.System === 'judicial' && r.GeographicScope === 'neighborhood' && r.IntakeType === 'arrest').forEach(r => {
    const other = Number(r.OtherResidentIntakes) || 0; if (!other) return;
    if (!(med[r.Neighborhood] > 0)) { skipped.push(r.Neighborhood); return; }
    cases += other;
    if (!byKind) { amt += other * fine(med[r.Neighborhood], 'minor', c); return; }
    const l = lv[r.Neighborhood], s = l[0] + l[1] + l[2];
    amt += other * (l[0] / s * fine(med[r.Neighborhood], 'serious', c) + l[1] / s * fine(med[r.Neighborhood], 'grave', c) + l[2] / s * fine(med[r.Neighborhood], 'minor', c));
  });
  return { amt: Math.round(amt), cases, skipped };
}
function kindRows(arm) {
  const rows = objs(tab(arm + '-post', 'Crime_Metrics')); const bad = [];
  let inc = 0, rep = 0, k = [0, 0, 0], rk = [0, 0, 0];
  for (const r of rows) {
    const K = [r.PropertyIncidents, r.ViolentIncidents, r.DisorderIncidents].map(Number), RK = [r.ReportedProperty, r.ReportedViolent, r.ReportedDisorder].map(Number);
    if ([r.PropertyIncidents, r.ReportedProperty, r.KindCarry, r.ReportedKindCarry].some(v => v === '' || v === undefined)) { bad.push(r.Neighborhood + ': a kind cell blank'); continue; }
    if (K[0] + K[1] + K[2] !== Number(r.IncidentCount)) bad.push(r.Neighborhood + ': kinds ' + K + ' != ' + r.IncidentCount);
    if (RK[0] + RK[1] + RK[2] !== Number(r.ReportedIncidents)) bad.push(r.Neighborhood + ': reported kinds ' + RK + ' != ' + r.ReportedIncidents);
    if (RK.some((v, i) => v > K[i])) bad.push(r.Neighborhood + ': a reported kind over its kind');
    for (const cc of [r.KindCarry, r.ReportedKindCarry]) { const p = String(cc).split(',').map(Number); if (p.length !== 3 || Math.abs(p[0] + p[1] + p[2]) > 0.01) bad.push(r.Neighborhood + ': carry "' + cc + '"'); }
    inc += Number(r.IncidentCount); rep += Number(r.ReportedIncidents); K.forEach((v, i) => { k[i] += v; }); RK.forEach((v, i) => { rk[i] += v; });
  }
  say('  ' + rows.length + ' hoods; city incidents ' + inc + ' = property ' + k[0] + ' + violent ' + k[1] + ' + disorder ' + k[2] + '; reported ' + rep + ' = ' + rk.join(' + '));
  return { rows, bad };
}

for (const a of ['a', 'b', 'c']) { if (!have(a + '-post')) continue; const f = fire(a); say('== arm ' + a + ' C' + CYC + ': verdict ' + f.verdict + ', newEE ' + f.newEE); }

if (have('a-pre') && have('b-pre')) {
  const A = JSON.parse(fs.readFileSync(D + '/snaps/a-pre.json')), B = JSON.parse(fs.readFileSync(D + '/snaps/b-pre.json'));
  const diff = Object.keys(A.tabs).filter(t => !B.tabs[t] || A.tabs[t].sha !== B.tabs[t].sha);
  say('\n== start state a-pre vs b-pre: tabs that differ ' + diff.length + (diff.length ? ' — ' + diff.join(', ') : ' — one state'));
}

if (have('a-post') && have('b-post')) {
  say('\n== Acceptance 1 + 2 — arm b (candidate) against arm a (base), no citizen crime planted');
  const a = tab('a-post', 'Crime_Metrics'), b = tab('b-post', 'Crime_Metrics'); const n = a[0].length;
  const cut = v => v.map(r => { const x = r.slice(0, n); while (x.length < n) x.push(''); return x; });
  check('Crime_Metrics: base has ' + n + ' columns, candidate ' + b[0].length + ' (eight kind columns at the end)', b[0].length === n + 8 && b[0].slice(n).join() === 'PropertyIncidents,ViolentIncidents,DisorderIncidents,KindCarry,ReportedProperty,ReportedViolent,ReportedDisorder,ReportedKindCarry', b[0].slice(n).join());
  const diffCells = []; cut(a).forEach((r, i) => { const rb = cut(b)[i] || []; r.forEach((v, j) => { if (String(v) !== String(rb[j])) diffCells.push(a[0][j] + '@' + (r[0] || i) + ': ' + v + ' → ' + rb[j]); }); });
  check('Crime_Metrics first ' + n + ' columns identical to base (incidents, reported, clearance) — the split adds no incident', diffCells.length === 0, diffCells.slice(0, 6).join('; '));
  const kr = kindRows('b'); check('per hood: kinds sum to IncidentCount, reported kinds to ReportedIncidents, none over, carries sum 0', kr.bad.length === 0, kr.bad.join('; '));
  const ca = census('a-post'), cb = census('b-post'); const hb = tab('b-post', 'Care_Justice_Census')[0];
  check('census header: 23 columns, ModelShortBy written by the self-arming ensure on the live-synced tab', hb.length === 23 && hb[22] === 'ModelShortBy', hb.length + ' ' + hb[22]);
  const strip = rows => JSON.stringify(rows.map(r => { const o = Object.assign({}, r); delete o.ModelShortBy; return o; }));
  check('census C' + CYC + ' rows identical to base in the 22 shared columns (' + cb.length + ' rows)', strip(ca) === strip(cb));
  const shortRows = cb.filter(r => r.ModelShortBy !== '' && r.ModelShortBy !== undefined);
  say('  ModelShortBy set on ' + shortRows.length + ' rows' + (shortRows.length ? ': ' + shortRows.map(r => r.GeographicScope + '/' + (r.Neighborhood || '-') + '/' + r.IntakeType + '=' + r.ModelShortBy).join(', ') : ' (no hood\'s tracked arrests exceeded the model this week)'));
  const jd = l => objs(tab(l, 'Judicial_Ledger')).filter(r => Number(r.OpenCycle) === CYC).map(r => r.CaseId + '|' + r.SourceSystem).sort().join();
  check('Judicial_Ledger cases opened C' + CYC + ' identical to base', jd('a-post') === jd('b-post'), jd('a-post') + ' vs ' + jd('b-post'));
  say('\n== Acceptance 4 — the court');
  const xa = courtExpect('a', false), xb = courtExpect('b', true), Ra = courtRow('a-post'), Rb = courtRow('b-post');
  check('base COURT reproduced: ' + xa.cases + ' unnamed charges at the minor fine = ' + xa.amt + ' (posted ' + (Ra[0] || {}).Amount + ')', Ra.length === 1 && Math.abs(Number(Ra[0].Amount) - xa.amt) <= 2, JSON.stringify(Ra));
  check('candidate COURT = Σ charges × Σ(share × fine): ' + xb.amt + ' (posted ' + (Rb[0] || {}).Amount + ', within 0.5% — the tab rounds the levels)', Rb.length === 1 && Math.abs(Number(Rb[0].Amount) - xb.amt) <= Math.max(5, xb.amt * 0.005), JSON.stringify(Rb));
  check('the note still starts "<N> cleared": "' + (Rb[0] || {}).Note + '"', Rb.length === 1 && new RegExp('^' + xb.cases + ' cleared').test(Rb[0].Note) && (xb.skipped.length ? Rb[0].Note.includes(xb.skipped[0]) : true));
  say('  court take: base ' + (Ra[0] || {}).Amount + ' → candidate ' + (Rb[0] || {}).Amount + ' on ' + xb.cases + ' unnamed charges');
  const ee = l => (tab(l, 'Engine_Errors') || []).length; say('  Engine_Errors rows: a ' + ee('a-post') + ', b ' + ee('b-post'));
  const by = { IDENTICAL: [], 'SAME-BUT-TIME': [], DIFFERENT: [] };
  for (const t of fs.readdirSync(FULL + '/a-post')) { const x = load('a-post', t), y = load('b-post', t); if (!y) continue; const c = cmp(x, y); by[c.v].push(t.replace('.json.gz', '') + (c.v === 'DIFFERENT' ? ' (rows ' + c.rowsA + '/' + c.rowsB + ', only-a ' + c.onlyA + ', only-b ' + c.onlyB + ')' : '')); }
  say('  every tab a vs b: identical ' + by.IDENTICAL.length + ', same but time stamps ' + by['SAME-BUT-TIME'].length + ', different ' + by.DIFFERENT.length + '\n   DIFFERENT: ' + by.DIFFERENT.join('; '));
}

if (have('c-post')) {
  say('\n== Acceptance 3 — arm c, planted (bench only)');
  const planted = new Set(JSON.parse(fs.readFileSync(D + '/logs/planted.json', 'utf8')));
  const preLedger = {}; objs(tab('c-pre', 'Simulation_Ledger')).forEach(r => { preLedger[r.POPID] = r; });
  const postLedger = {}; objs(tab('c-post', 'Simulation_Ledger')).forEach(r => { postLedger[r.POPID] = r; });
  const clr = {}; objs(tab('c-post', 'Crime_Metrics')).forEach(r => { clr[r.Neighborhood] = Number(r.ClearanceRate); });
  const tx = objs(tab('c-post', 'LifeHistory_Log')).filter(r => Number(r.Cycle) === CYC && /^Transgression-/.test(String(r.EventTag)));
  const cases = objs(tab('c-post', 'Judicial_Ledger')).filter(r => Number(r.OpenCycle) === CYC && r.SourceSystem === 'conduct');
  say('  ' + planted.size + ' planted; C' + CYC + ' transgressions ' + tx.length + '; conduct cases opened ' + cases.length);
  const perHood = {}; const expectCleared = [], expectNot = [], guarded = [];
  for (const t of tx) {
    const kind = MARK.hasOwnProperty(t.EventText) ? MARK[t.EventText] : 'UNMARKED';
    const p = preLedger[t.POPID] || {}, st = String(p.Status || '').trim().toLowerCase(), hood = t.Neighborhood;
    const onTable = clr.hasOwnProperty(hood);
    const guard = st === 'detained' || ['hospitalized', 'critical', 'serious-condition', 'injured', 'recovering'].includes(st);
    const d = draw(t.POPID);
    const line = '    ' + t.POPID + ' ' + t.EventTag + ' [' + (kind === null ? 'not a crime' : kind) + '] ' + hood + ' status ' + (p.Status || '?') + ' draw ' + d.toFixed(3) + ' vs clearance ' + clr[hood] + ' — "' + t.EventText + '"';
    say(line);
    if (!kind || kind === 'UNMARKED' || !onTable) continue;
    perHood[hood] = perHood[hood] || { n: 0, kinds: { property: 0, violent: 0, disorder: 0 } }; perHood[hood].n++; perHood[hood].kinds[kind]++;
    if (guard) guarded.push(t.POPID); else if (d < clr[hood]) expectCleared.push(t.POPID); else expectNot.push(t.POPID);
  }
  const casePops = cases.map(c => String(c.POPID)).sort();
  check('cleared exactly where the seeded draw fell under the hood\'s clearance: expected [' + expectCleared.join(',') + '], cases [' + casePops.join(',') + ']', JSON.stringify(expectCleared.slice().sort()) === JSON.stringify(casePops));
  check('each conduct case: the line as the cause, the hood, an arrest opened this Cycle, gravity by severity', cases.every(c => tx.some(t => t.POPID === c.POPID && t.EventText === c.ChargeCause && t.Neighborhood === c.Neighborhood && { 'Transgression-Petty': 'minor', 'Transgression-Serious': 'serious', 'Transgression-Grave': 'grave' }[t.EventTag] === c.ChargeGravity) && c.EntryType === 'arrest' && Number(c.ArrestCycle) === CYC));
  check('each cleared citizen is in custody on the ledger (Status detained or a held state from Phase 5-Judicial)', expectCleared.every(p => ['detained'].includes(String((postLedger[p] || {}).Status).toLowerCase()) || cases.some(c => c.POPID === p && /held|pending/.test(c.StatusNow))), expectCleared.map(p => p + ':' + (postLedger[p] || {}).Status).join(','));
  check('not cleared → no case: [' + expectNot.join(',') + ']; guarded (custody / care) → no case: [' + guarded.join(',') + ']', expectNot.concat(guarded).every(p => !casePops.includes(p)));
  const kr = kindRows('c'); check('per hood after the citizen crimes: kinds and reported kinds still sum, carries sum 0', kr.bad.length === 0, kr.bad.join('; '));
  const cc = census('c-post');
  for (const h of Object.keys(perHood)) {
    const ar = cc.find(r => r.System === 'judicial' && r.GeographicScope === 'neighborhood' && r.Neighborhood === h && r.IntakeType === 'arrest') || {};
    const nCleared = expectCleared.filter(p => (tx.find(t => t.POPID === p) || {}).Neighborhood === h).length;
    const m = kr.rows.find(r => r.Neighborhood === h) || {};
    say('  ' + h + ': citizen crimes ' + perHood[h].n + ' ' + JSON.stringify(perHood[h].kinds) + ', cleared ' + nCleared + '; row IncidentCount ' + m.IncidentCount + ', reported ' + m.ReportedIncidents + ', ReportedClearance ' + m.ReportedClearance + '; census tracked ' + ar.TrackedIntakes + ' other ' + ar.OtherResidentIntakes + ' total ' + ar.TotalIntakes + ' short ' + ar.ModelShortBy);
    if (Number(m.ReportedIncidents) > 0) check(h + ': reader clearance = census arrests ÷ reported', Number(m.ReportedClearance) === r2(Number(ar.TotalIntakes) / Number(m.ReportedIncidents)), m.ReportedClearance + ' vs ' + ar.TotalIntakes + '/' + m.ReportedIncidents);
    check(h + ': census tracked arrests ≥ the conduct arrests there', Number(ar.TrackedIntakes) >= nCleared);
  }
  if (have('b-post')) {
    const bm = {}; objs(tab('b-post', 'Crime_Metrics')).forEach(r => { bm[r.Neighborhood] = Number(r.IncidentCount); });
    const delta = kr.rows.map(r => r.Neighborhood + ' ' + (Number(r.IncidentCount) - bm[r.Neighborhood])).filter(s => !/ 0$/.test(s));
    const want = Object.keys(perHood).map(h => h + ' ' + perHood[h].n).sort();
    say('  IncidentCount c − b by hood (non-zero): ' + (delta.join(', ') || 'none') + '; citizen crimes: ' + (want.join(', ') || 'none'));
    say('  (equal → Phase 3 ran the same week in both arms and the only change is the citizen crimes; unequal → the plant moved Phase 3 too, read the sums above)');
  }
  const Rc = courtRow('c-post'), xc = courtExpect('c', true);
  check('COURT in arm c = the unnamed charges × Σ(share × fine), the conduct arrests not fined twice: ' + xc.cases + ' charges, ' + xc.amt + ' (posted ' + (Rc[0] || {}).Amount + ')', Rc.length === 1 && Math.abs(Number(Rc[0].Amount) - xc.amt) <= Math.max(5, xc.amt * 0.005), JSON.stringify(Rc));
}
say('\nREAD FAILS ' + FAILS);
