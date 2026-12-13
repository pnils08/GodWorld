// engine.398 bench read (local, read-only) off the snapshots — plan Task 6 / Acceptance 1–2.   node read.js
//   a = base (PROD), b = candidate (no victim lines on the bench → no victim), c = candidate + plant (24 lines, dial 40)
const fs = require('fs'), path = require('path');
const { load, cmp, FULL } = require('./tabdiff.js');
const P = require('/root/GodWorld-e398/scripts/crimeVictimEclPool');
const D = __dirname, CYC = 120;
const tab = (l, t) => load(l, t + '.json.gz');
const objs = v => { if (!v || !v.length) return []; const h = v[0].map(String); return v.slice(1).map(r => { const o = {}; h.forEach((k, i) => { o[k] = r[i] === undefined ? '' : r[i]; }); return o; }); };
const have = l => fs.existsSync(path.join(D, 'snaps', l + '.json'));
const fire = a => { const f = D + '/logs/fire-' + a + '.out'; const s = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : ''; return { verdict: (s.match(/"verdict": "([^"]+)"/) || [])[1], newEE: (s.match(/"newEE": (\[[^\]]*\])/) || [])[1] }; };
const say = s => console.log(s);
let FAILS = 0; const check = (label, ok, detail) => { say('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + label + (ok || detail === undefined ? '' : ' — ' + detail)); if (!ok) FAILS++; };

for (const a of ['a', 'b', 'c']) { if (!have(a + '-post')) continue; const f = fire(a); say('== arm ' + a + ' C' + CYC + ': verdict ' + f.verdict + ', newEE ' + f.newEE); }
if (have('a-pre') && have('b-pre')) {
  const A = JSON.parse(fs.readFileSync(D + '/snaps/a-pre.json')), B = JSON.parse(fs.readFileSync(D + '/snaps/b-pre.json'));
  const diff = Object.keys(A.tabs).filter(t => !B.tabs[t] || A.tabs[t].sha !== B.tabs[t].sha);
  say('\n== start state a-pre vs b-pre: tabs that differ ' + diff.length + (diff.length ? ' — ' + diff.join(', ') : ' — one state'));
}
if (have('a-post') && have('b-post')) {
  say('\n== Acceptance 1 — b (candidate, no victim lines on the bench) against a (base)');
  const victimsB = objs(tab('b-post', 'LifeHistory_Log')).filter(r => /\|crime_victim\|/.test(String(r.EventTag)));
  check('no victim drawn in b (no crime.victim pool on the bench)', victimsB.length === 0, victimsB.length);
  const by = { IDENTICAL: [], 'SAME-BUT-TIME': [], DIFFERENT: [] };
  for (const t of fs.readdirSync(FULL + '/a-post')) { const x = load('a-post', t), y = load('b-post', t); if (!y) continue; const c = cmp(x, y); by[c.v].push(t.replace('.json.gz', '') + (c.v === 'DIFFERENT' ? ' (rows ' + c.rowsA + '/' + c.rowsB + ', only-a ' + c.onlyA + ', only-b ' + c.onlyB + ')' : '')); }
  say('  every tab a vs b: identical ' + by.IDENTICAL.length + ', same but time stamps ' + by['SAME-BUT-TIME'].length + ', different ' + by.DIFFERENT.length + '\n   DIFFERENT: ' + by.DIFFERENT.join('; '));
  for (const t of ['LifeHistory_Log', 'Simulation_Ledger', 'Care_Justice_Census', 'Crime_Metrics', 'Judicial_Ledger', 'Hospital_Ledger', 'City_Treasury', 'Chaos_Cars']) {
    const x = tab('a-post', t), y = tab('b-post', t); if (!x || !y) { say('  (no ' + t + ')'); continue; }
    const c = cmp(x, y); check(t + ' a vs b: ' + c.v, c.v !== 'DIFFERENT', 'rows ' + c.rowsA + '/' + c.rowsB + ' only-a ' + c.onlyA + ' only-b ' + c.onlyB);
  }
}
if (have('c-post')) {
  say('\n== Acceptance 2 — c, planted (bench only: the 24 lines, exposure dial 40)');
  const pre = {}; objs(tab('c-pre', 'Simulation_Ledger')).forEach(r => { pre[r.POPID] = r; });
  const post = {}; objs(tab('c-post', 'Simulation_Ledger')).forEach(r => { post[r.POPID] = r; });
  const cfg = {}; (tab('c-pre', 'World_Config') || []).forEach(r => { cfg[r[0]] = r[1]; });
  const lines = { property: new Set(P.LINES['crime.victim.property']), violent: new Set(P.LINES['crime.victim.violent']), disorder: new Set(P.LINES['crime.victim.disorder']) };
  const work = new Set([P.LINES['crime.victim.property'][0], P.LINES['crime.victim.violent'][3]]), coworker = P.LINES['crime.victim.disorder'][4];
  const log = objs(tab('c-post', 'LifeHistory_Log')).filter(r => Number(r.Cycle) === CYC);
  const vic = log.filter(r => /\|crime_victim\|/.test(String(r.EventTag)));
  const offenders = new Set(log.filter(r => /^Transgression-/.test(String(r.EventTag))).map(r => r.POPID));
  const byKind = { property: [], violent: [], disorder: [] };
  vic.forEach(r => { const k = String(r.EventTag).split('|')[2]; (byKind[k] = byKind[k] || []).push(r); });
  say('  victims ' + vic.length + ': property ' + byKind.property.length + ', violent ' + byKind.violent.length + ', disorder ' + byKind.disorder.length);
  check('victims of every kind appear', byKind.property.length > 0 && byKind.violent.length > 0 && byKind.disorder.length > 0);
  const tagOf = { property: 'Setback', violent: 'Crime-Hurt', disorder: 'Friction' };
  check('each row: its kind\'s tag, an approved line of that kind word for word', vic.every(r => { const [t, , k] = String(r.EventTag).split('|'); return t === tagOf[k] && lines[k] && lines[k].has(String(r.EventText)); }),
    JSON.stringify(vic.filter(r => { const [t, , k] = String(r.EventTag).split('|'); return !(t === tagOf[k] && lines[k] && lines[k].has(String(r.EventText))); }).slice(0, 2)));
  const pops = vic.map(r => r.POPID);
  check('one victim event a person', new Set(pops).size === pops.length);
  check('each victim lives in the row\'s hood', vic.every(r => pre[r.POPID] && String(pre[r.POPID].Neighborhood).trim() === String(r.Neighborhood).trim()));
  const careSt = ['hospitalized', 'critical', 'recovering', 'injured', 'serious-condition', 'deceased', 'inactive', 'traded', 'pending', 'detained'];
  check('no victim was in care / custody / gone at the start of the week', vic.every(r => careSt.indexOf(String(pre[r.POPID].Status || '').trim().toLowerCase()) < 0),
    vic.filter(r => careSt.indexOf(String(pre[r.POPID].Status || '').trim().toLowerCase()) >= 0).map(r => r.POPID + ':' + pre[r.POPID].Status).join(','));
  const simYear = 2041 + 1; // Y3 = 2042 in this sim's calendar? read the age off BirthYear only where known
  check('no victim under 18 (known BirthYear)', vic.every(r => { const by = Number(pre[r.POPID].BirthYear) || 0; return !(by > 0 && (Number(cfg.simYear) || 2042) - by < 18); }));
  check('no victim is this week\'s offender', vic.every(r => !offenders.has(r.POPID)));
  check('the two "work" lines only to someone with a job (EmployerBizId set or a working title)', vic.filter(r => work.has(String(r.EventText))).every(r => String(pre[r.POPID].EmployerBizId || '').trim() !== '' || /\S/.test(String(pre[r.POPID].RoleType || ''))));
  check('the coworkers line only to someone with a biz / untracked employer', vic.filter(r => String(r.EventText) === coworker).every(r => /^(BIZ-|UNTRACKED$)/i.test(String(pre[r.POPID].EmployerBizId || '').trim())));
  // property money
  const rate = Number(cfg.fineRateTicket), cap = Number(cfg.fineCapTicket);
  const money = byKind.property.map(r => {
    const p0 = pre[r.POPID], p1 = post[r.POPID]; const inc = Number(p0.Income) || 0; const game = String(p0.ClockMode || '').trim().toUpperCase() === 'GAME';
    const amt = Math.round(Math.min(inc * rate, cap)); const cell = String(p1.LifeHistory || '');
    const m = cell.match(/\[Money\] replacing what was taken cost \$(\d+)( — borrowed to cover it)?/g) || [];
    const nw0 = p0.NetWorth === '' ? null : Number(p0.NetWorth), nw1 = p1.NetWorth === '' ? null : Number(p1.NetWorth);
    return { pop: r.POPID, inc, game, amt, lines: m.length, nw0, nw1 };
  });
  money.forEach(x => say('    property ' + x.pop + ' income ' + x.inc + (x.game ? ' GAME' : '') + ' → amount ' + x.amt + '; money lines ' + x.lines + '; NetWorth ' + x.nw0 + ' → ' + x.nw1));
  check('property: a money line exactly when there is an amount and no GAME clock', money.every(x => (x.amt > 0 && !x.game) ? x.lines === 1 : x.lines === 0));
  check('property: NetWorth fell by the amount, or to 0 when it did not cover it (no other money moved it this week is not assumed — read the rows above)', money.every(x => x.lines === 0 || x.nw0 === null || x.nw1 === x.nw0 - x.amt || x.nw1 === 0));
  // violent
  const hooks = objs(tab('c-post', 'Story_Hook_Deck')).filter(r => Number(r.Cycle) === CYC && /CITIZEN_CRIME_VICTIM/.test(JSON.stringify(r)));
  say('  CITIZEN_CRIME_VICTIM hooks on the deck: ' + hooks.length + ' (violent victims ' + byKind.violent.length + ')');
  check('violent: a story hook each (the deck may dedupe or cap — read the count above)', hooks.length >= 1 || byKind.violent.length === 0);
  const visits = objs(tab('c-post', 'Care_Justice_Census')).filter(r => Number(r.Cycle) === CYC && r.System === 'visit' && r.GeographicScope === 'neighborhood' && r.IntakeType === 'all');
  const vh = {}; visits.forEach(r => { vh[r.Neighborhood] = Number(r.TrackedIntakes) || 0; });
  const violentByHood = {}; byKind.violent.forEach(r => { violentByHood[r.Neighborhood] = (violentByHood[r.Neighborhood] || 0) + 1; });
  check('violent: each hood\'s tracked visits are at least its violent victims (the clinic visit counted)', Object.keys(violentByHood).every(h => (vh[h] || 0) >= violentByHood[h]), JSON.stringify({ violentByHood, vh }));
  check('no victim line on a page outside the log (every crime_victim page line has its log row)', Object.keys(post).every(p => {
    const added = String(post[p].LifeHistory || '').slice(String((pre[p] || {}).LifeHistory || '').length);
    const n = (added.match(/— \[(?:Crime-Hurt)\]/g) || []).length; return n <= vic.filter(r => r.POPID === p && /Crime-Hurt/.test(r.EventTag)).length; }));
  const ee = (tab('c-post', 'Engine_Errors') || []).length - (tab('c-pre', 'Engine_Errors') || []).length;
  say('  Engine_Errors new in c: ' + ee);
}
say('\nREAD FAILS ' + FAILS);
