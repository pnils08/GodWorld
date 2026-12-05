// pipeline.125 E1 bench read-back + checks. Bench only (SANDBOX 1004 sheet); READ-ONLY — writes only local JSON.
//   node read.js cycle                                  → the bench cycleCount (one number)
//   node read.js snap <label> [preLabel]                → snaps/snap-<label>.json. With preLabel, LifeHistory_Log rows
//                                                         past the pre snap's row count are kept as lhNew (the fire's rows)
//   node read.js compareA <ctl0> <ctl1> <cand0> <cand1> → Leg A verdict. exit 0 PASS, 1 FAIL, 3 INPUT DRIFT
//   node read.js badcell <fireOut> <cycleBefore>        → the bad-cell stop. exit 0 when the fire stopped naming undockedCastN
//   node read.js legb <pre> <post>                      → Leg B verdict against snaps/legb-plan.json. exit 0 PASS, 1 FAIL
// Pattern: output/research-build/2026-12-01-e373/read.js. Every read names the bench id explicitly; the title is checked.
require('/root/GodWorld/lib/env');
const B = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const LIVE = process.env.GODWORLD_SHEET_ID;
if (LIVE === B) throw new Error('env already bench? refusing');
process.env.GODWORLD_SHEET_ID = B;
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const S = require('/root/GodWorld/lib/sheets');
const D = path.join(__dirname, 'snaps');
fs.mkdirSync(D, { recursive: true });
const [cmd, a, b, c, d] = process.argv.slice(2);
const P125_KEYS = { undockedCastN: 3, undockedGamePointsFrom: 0, undockedPilotLinesFromNight: 0 };

let client = null;
async function api() {
  if (client) return client;
  client = await S.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: B, fields: 'properties.title' })).data.properties.title;
  if (t !== BENCH_TITLE) throw new Error('title check failed: ' + t);
  return client;
}
async function get(tab, unformatted) {
  const cl = await api();
  const r = await cl.spreadsheets.values.get(Object.assign({ spreadsheetId: B, range: tab },
    unformatted ? { valueRenderOption: 'UNFORMATTED_VALUE' } : {}));
  return r.data.values || [];
}
const sha = v => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
const load = l => JSON.parse(fs.readFileSync(path.join(D, 'snap-' + l + '.json'), 'utf8'));
const cfgOf = wc => { const o = {}; wc.slice(1).forEach(r => { if (r[0] !== undefined && r[0] !== '') o[String(r[0])] = r[1]; }); return o; };

async function snap(label, preLabel) {
  const wc = await get('World_Config', true);
  const cycle = Number(cfgOf(wc).cycleCount);
  const feed = await get('Undocked_Feed', true);
  const draw = await get('Undocked_Draw');
  const casino = await get('Casino_Ledger');
  const ee = await get('Engine_Errors');
  const lh = await get('LifeHistory_Log');
  const ecl = await get('Event_Content_Ledger');
  const sl = await get('Simulation_Ledger');
  const h = sl[0] || [], ix = n => h.indexOf(n);
  const names = {};
  for (const r of sl.slice(1)) {
    const p = String(r[ix('POPID')] || '').trim().toUpperCase();
    if (!p) continue;
    const nm = (String(r[ix('First')] || '') + ' ' + String(r[ix('Last')] || '')).trim();
    if (nm) names[p] = nm;
  }
  const pre = preLabel ? load(preLabel) : null;
  const eh = ecl[0] || [];
  const out = {
    label, at: new Date().toISOString(), cycle, wc, feed, draw, casino, ee,
    lhHeader: lh[0], lhLen: lh.length, lhNew: pre ? lh.slice(pre.lhLen) : [],
    eclHeader: eh, ecl: ecl.slice(1).filter(r => /source:undocked/.test(String(r[eh.indexOf('Tags')] || ''))),
    names,
    hash: { Simulation_Ledger: sha(sl), Undocked_Feed: sha(feed), Undocked_Draw: sha(draw), Casino_Ledger: sha(casino),
      Event_Content_Ledger: sha(ecl), World_Config: sha(wc), LifeHistory_Log_rows: lh.length, Engine_Errors_rows: ee.length }
  };
  fs.writeFileSync(path.join(D, 'snap-' + label + '.json'), JSON.stringify(out));
  console.log('snap ' + label + ': cycle ' + cycle + ', LifeHistory_Log ' + (lh.length - 1) + ' rows' + (pre ? ' (' + out.lhNew.length + ' new since ' + preLabel + ')' : '') +
    ', Casino_Ledger ' + (casino.length - 1) + ', Undocked_Draw ' + (draw.length - 1) + ', Undocked_Feed ' + (feed.length - 1) +
    ', Engine_Errors ' + (ee.length - 1) + ', p125 keys ' + JSON.stringify(Object.keys(P125_KEYS).map(k => k + '=' + (cfgOf(wc)[k] === undefined ? '-' : cfgOf(wc)[k]))));
}

function rowDiff(x, y, max) {
  const out = [], n = Math.max(x.length, y.length);
  for (let i = 0; i < n; i++) {
    const p = JSON.stringify(x[i] === undefined ? null : x[i]), q = JSON.stringify(y[i] === undefined ? null : y[i]);
    if (p !== q) out.push({ i, control: x[i] === undefined ? null : x[i], candidate: y[i] === undefined ? null : y[i] });
  }
  return { n: out.length, first: out.slice(0, max || 15) };
}
// the fire's LifeHistory_Log rows: non-empty, every one stamped with the fired Cycle
const lhNewOk = post => { const i = (post.lhHeader || []).indexOf('Cycle');
  return post.lhNew.length > 0 && i >= 0 && post.lhNew.every(r => Number(r[i]) === post.cycle); };
const newEE = (pre, post) => { const seen = new Set(pre.ee.map(r => JSON.stringify(r))); return post.ee.slice(1).filter(r => !seen.has(JSON.stringify(r))); };

function compareA(l0, l1, k0, k1) {
  const C0 = load(l0), C1 = load(l1), K0 = load(k0), K1 = load(k1);
  const v = { verdict: 'PASS', cycles: [C0.cycle, C1.cycle, K0.cycle, K1.cycle], inputDrift: [], ignored: [] };
  for (const t of Object.keys(C0.hash)) if (C0.hash[t] !== K0.hash[t]) v.inputDrift.push(t + ' ' + C0.hash[t] + ' vs ' + K0.hash[t]);
  if (!(C1.cycle === C0.cycle + 1 && K1.cycle === K0.cycle + 1 && C0.cycle === K0.cycle)) v.verdict = 'FAIL';
  const lh = rowDiff(C1.lhNew, K1.lhNew), cs = rowDiff(C1.casino, K1.casino), dr = rowDiff(C1.draw, K1.draw);
  v.LifeHistory_Log = { controlNew: C1.lhNew.length, candidateNew: K1.lhNew.length, differingRows: lh.n,
    newRowsOk: lhNewOk(C1) && lhNewOk(K1) };
  if (!v.LifeHistory_Log.newRowsOk) v.verdict = 'FAIL';   // an empty or off-Cycle slice would pass vacuously
  v.Casino_Ledger = { controlRows: C1.casino.length - 1, candidateRows: K1.casino.length - 1, differingRows: cs.n,
    changedByFire: rowDiff(C0.casino, C1.casino).n };
  v.Undocked_Draw = { controlRows: C1.draw.length - 1, candidateRows: K1.draw.length - 1, differingRows: dr.n,
    appendedByFire: (C1.draw.length - C0.draw.length) };
  if (lh.n || cs.n || dr.n) v.verdict = 'FAIL';
  const wa = cfgOf(C1.wc), wb = cfgOf(K1.wc);
  const onlyCand = Object.keys(wb).filter(k => !(k in wa)), onlyCtl = Object.keys(wa).filter(k => !(k in wb));
  const valDiff = Object.keys(wa).filter(k => k in wb && JSON.stringify(wa[k]) !== JSON.stringify(wb[k]));
  v.World_Config = { onlyCandidate: onlyCand.map(k => k + '=' + JSON.stringify(wb[k])), onlyControl: onlyCtl,
    otherValueDiffs: valDiff.map(k => k + ': ' + JSON.stringify(wa[k]) + ' vs ' + JSON.stringify(wb[k])) };
  const keysOk = onlyCand.length === 3 && onlyCtl.length === 0 && Object.keys(P125_KEYS).every(k => wb[k] === P125_KEYS[k]);
  if (!keysOk) v.verdict = 'FAIL';
  // lastRun is the fire's wall clock (advanceCycle queues ctx.now) — the one World_Config value allowed to differ
  if (valDiff.some(k => k !== 'lastRun')) v.verdict = 'FAIL';
  v.ignored.push('World_Config.lastRun value (wall clock of the fire)');
  const eC = newEE(C0, C1), eK = newEE(K0, K1);
  v.Engine_Errors = { controlNew: eC.length, candidateNew: eK.length, rows: eC.concat(eK).map(r => r.slice(0, 4)) };
  if (eC.length || eK.length) v.verdict = 'FAIL';
  // live moved between the two syncs: equal outputs still pass (noted); differing outputs cannot be pinned on the code
  if (v.inputDrift.length) v.verdict = v.verdict === 'PASS' ? 'PASS (live inputs drifted between the syncs; outputs equal anyway)' : 'INPUT-DRIFT';
  console.log(JSON.stringify(v, null, 1));
  if (lh.n) console.log('LifeHistory_Log differing rows (first 15):\n' + lh.first.map(x => '  #' + x.i + '\n   ctl  ' + JSON.stringify(x.control) + '\n   cand ' + JSON.stringify(x.candidate)).join('\n'));
  if (cs.n) console.log('Casino_Ledger differing rows (first 15):\n' + cs.first.map(x => '  #' + x.i + '\n   ctl  ' + JSON.stringify(x.control) + '\n   cand ' + JSON.stringify(x.candidate)).join('\n'));
  if (dr.n) console.log('Undocked_Draw differing rows:\n' + dr.first.map(x => '  #' + x.i + '\n   ctl  ' + JSON.stringify(x.control) + '\n   cand ' + JSON.stringify(x.candidate)).join('\n'));
  console.log('LEG A: ' + v.verdict);
  process.exit(/^PASS/.test(v.verdict) ? 0 : (/^INPUT-DRIFT/.test(v.verdict) ? 3 : 1));
}

async function badcell(fireOut, before) {
  const txt = fs.readFileSync(fireOut, 'utf8');
  const wc = cfgOf(await get('World_Config', true));
  const named = /undockedCastN/.test(txt);
  const m = /"error": "([^"]*)"/.exec(txt);
  const r = { stopText: m ? m[1] : null, namesUndockedCastN: named, cycleBefore: Number(before), cycleAfter: Number(wc.cycleCount), cellNow: wc.undockedCastN };
  r.verdict = named && r.cycleAfter === r.cycleBefore ? 'PASS' : 'FAIL';
  console.log(JSON.stringify(r));
  process.exit(r.verdict === 'PASS' ? 0 : 1);
}

// ---- Leg B --------------------------------------------------------------------------------------------------------
// The engine's own fold (loadUndockedFeed_, c9a476ad5): rows with TargetCycle == the fired Cycle; blank is null, never 0;
// a null field stays null for the Cycle; contracts = count of `contract` in Flags, null when a Flags cell is blank.
function folds(feed, K) {
  const h = feed[0], i = n => h.indexOf(n);
  const num = v => (v === '' || v == null) ? null : (isNaN(Number(v)) ? null : Number(v));
  const out = {};
  for (const r of feed.slice(1)) {
    if (Number(r[i('TargetCycle')]) !== K) continue;
    const p = String(r[i('POPID')] == null ? '' : r[i('POPID')]).trim().toUpperCase();
    if (!p) continue;
    const f = out[p] || (out[p] = { points: 0, credits: 0, contracts: 0, nights: 0, share: 0 });
    f.nights++;
    const pt = num(r[i('PointsDelta')]), cr = num(r[i('CreditsDelta')]), sh = i('PointsShare') >= 0 ? num(r[i('PointsShare')]) : null;
    f.points = (f.points === null || pt === null) ? null : Math.round((f.points + pt) * 100) / 100;
    f.credits = (f.credits === null || cr === null) ? null : Math.round((f.credits + cr) * 100) / 100;
    f.share = (f.share === null || sh === null) ? null : Math.round((f.share + sh) * 100) / 100;
    if (f.contracts !== null) {
      const fl = r[i('Flags')];
      if (fl === '' || fl == null) f.contracts = null;
      else String(fl).split(',').map(s => s.trim()).filter(Boolean).forEach(s => { if (s.toLowerCase() === 'contract') f.contracts++; });
    }
  }
  return out;
}
// Evaluate a pilot row's Conditions against a fold. Night terms and the undockedpilot flag are judged; dial terms
// (warmth/drive — soft shares, engine.349) are not night facts and are listed as not judged.
function judge(cond, fold) {
  const res = { ok: true, judged: [], notJudged: [] };
  for (const t0 of String(cond || '').split(';')) {
    const t = t0.trim(); if (!t) continue;
    if (t === 'undockedpilot') { res.judged.push(t); continue; }
    const m = /^(pilotpoints|pilotcredits|pilotcontracts)\s*(<=|>=|!=|<|>|=)\s*(.+)$/.exec(t);
    if (!m) { res.notJudged.push(t); continue; }
    const field = { pilotpoints: 'points', pilotcredits: 'credits', pilotcontracts: 'contracts' }[m[1]];
    const av = fold[field], v = Number(m[3]);
    let pass;
    if (av === null || av === undefined) pass = false;
    else pass = { '<=': av <= v, '>=': av >= v, '<': av < v, '>': av > v, '=': av === v, '!=': av !== v }[m[2]];
    res.judged.push(t + (pass ? ' ok' : ' FAILS (' + field + '=' + av + ')'));
    if (!pass) res.ok = false;
  }
  return res;
}

function legb(preL, postL) {
  const pre = load(preL), post = load(postL);
  const plan = JSON.parse(fs.readFileSync(path.join(D, 'legb-plan.json'), 'utf8'));
  const K = pre.cycle + 1, fails = [], notes = [];
  if (post.cycle !== K) fails.push('cycle ' + post.cycle + ' != ' + K);
  if (plan.K !== K) fails.push('plan K ' + plan.K + ' != fired Cycle ' + K);
  if (!lhNewOk(post)) fails.push('the fire\'s LifeHistory_Log slice is empty or carries rows off Cycle ' + K + ' (' + post.lhNew.length + ' rows)');
  const pc = cfgOf(pre.wc);
  if (!(Number(pc.undockedCastN) === 6 && Number(pc.undockedPilotLinesFromNight) === 1 && Number(pc.undockedGamePointsFrom) === K))
    fails.push('pre-fire dials not 6/1/K: ' + JSON.stringify([pc.undockedCastN, pc.undockedPilotLinesFromNight, pc.undockedGamePointsFrom]));

  // 1. the draw for K+1
  const dh = post.draw[0], di = n => dh.indexOf(n);
  const dRows = post.draw.slice(1).filter(r => Number(r[di('TargetCycle')]) === K + 1);
  const slots = dRows.map(r => r[di('Slot')]).sort();
  const want = ['alt-1', 'alt-2', 'alt-3', 'cast-1', 'cast-2', 'cast-3', 'cast-4', 'cast-5', 'cast-6'];
  const pops = new Set(dRows.map(r => r[di('POPID')]));
  const drawOk = JSON.stringify(slots) === JSON.stringify(want) && pops.size === 9;
  if (!drawOk) fails.push('draw c' + (K + 1) + ' slots ' + JSON.stringify(slots) + ' distinct ' + pops.size);
  console.log('1 DRAW c' + (K + 1) + ': ' + (drawOk ? 'PASS' : 'FAIL') + ' — ' + dRows.map(r => r[di('Slot')] + ' ' + r[di('POPID')]).join(', '));

  // 2. lines follow the night
  const F = folds(pre.feed, K);
  const eh = pre.eclHeader, ei = n => eh.indexOf(n);
  const pilotRows = {};
  const leaderTpl = [];
  for (const r of pre.ecl) {
    if (String(r[ei('Active')] || '').trim().toLowerCase() === 'no') continue;
    const text = String(r[ei('Text')] || '').trim();
    if (/ecl:kind:pilot/.test(String(r[ei('Tags')] || ''))) pilotRows[text.replace(/\s+/g, ' ').toLowerCase()] = String(r[ei('Conditions')] || '');
    if (/\$LEADER/.test(text)) leaderTpl.push(new RegExp('^' + text.replace(/[.*+?^{}()|[\]\\]/g, '\\$&').replace(/\$LEADER/g, '(.+?)').replace(/\$[A-Z]+/g, '.+?') + '$'));
  }
  const lh = post.lhHeader, li = n => lh.indexOf(n);
  const nonPilotKind = [], unmatched = [], contradict = [], perPilot = {};
  for (const r of post.lhNew) {
    const p = String(r[li('POPID')] || '').trim().toUpperCase();
    if (!F[p]) continue;
    const tag = String(r[li('EventTag')] || ''), text = String(r[li('EventText')] || '').trim();
    if (!/source:undocked/.test(tag)) continue;
    if (!/ecl:kind:pilot/.test(tag)) { nonPilotKind.push(p + ' | ' + tag.split('|').slice(0, 4).join('|') + ' | ' + text); continue; }
    const cond = pilotRows[text.replace(/\s+/g, ' ').toLowerCase()];
    if (cond === undefined) { unmatched.push(p + ' | ' + text); continue; }
    const j = judge(cond, F[p]);
    (perPilot[p] = perPilot[p] || []).push((j.ok ? 'ok  ' : 'BAD ') + '[' + cond + '] ' + text + (j.notJudged.length ? ' (not judged: ' + j.notJudged.join(';') + ')' : ''));
    if (!j.ok) contradict.push(p + ' | [' + cond + '] ' + text + ' | ' + j.judged.join(', '));
    if (plan.pilots.blank && p === plan.pilots.blank.pop && /pilotpoints/.test(cond)) contradict.push(p + ' (blank PointsDelta) drew a pilotpoints line: ' + text);
  }
  if (nonPilotKind.length) fails.push(nonPilotKind.length + ' non-pilot-kind undocked lines on pilots');
  if (unmatched.length) fails.push(unmatched.length + ' pilot-kind lines match no active pilot ECL row');
  if (contradict.length) fails.push(contradict.length + ' pilot lines contradict the fold');
  console.log('2 LINES FOLLOW THE NIGHT: ' + (nonPilotKind.length || unmatched.length || contradict.length ? 'FAIL' : 'PASS') +
    ' — pilots flying c' + K + ': ' + Object.keys(F).length + '; non-pilot-kind undocked lines on pilots: ' + nonPilotKind.length +
    '; unmatched: ' + unmatched.length + '; contradicting: ' + contradict.length);
  for (const cat of Object.keys(plan.pilots)) {
    const p = plan.pilots[cat].pop, f = F[p];
    const lines = perPilot[p] || [];
    console.log('  ' + cat.padEnd(9) + p + ' fold ' + JSON.stringify(f) + ' — ' + lines.length + ' pilot line(s)');
    lines.forEach(x => console.log('      ' + x));
    if (!lines.length) notes.push(cat + ' pilot ' + p + ' drew no pilot line this fire (nothing to judge)');
  }
  for (const p of Object.keys(F)) if (!Object.values(plan.pilots).some(x => x.pop === p)) {
    console.log('  other    ' + p + ' fold ' + JSON.stringify(F[p]) + ' — ' + (perPilot[p] || []).length + ' pilot line(s)');
    (perPilot[p] || []).forEach(x => console.log('      ' + x));
  }
  nonPilotKind.slice(0, 10).forEach(x => console.log('  NON-PILOT-KIND ' + x));
  unmatched.slice(0, 10).forEach(x => console.log('  UNMATCHED ' + x));
  contradict.slice(0, 10).forEach(x => console.log('  CONTRADICTS ' + x));

  // 3. the straddling slip settles on the share scale
  const ch = post.casino[0], ci = n => ch.indexOf(n);
  const slip = post.casino.slice(1).find(r => r[ci('WagerId')] === plan.slip.wagerId);
  const sf = F[plan.slip.pop] || {};
  const slipOk = !!slip && slip[ci('Status')] === plan.slip.expect && Number(slip[ci('CycleSettled')]) === K;
  if (!slipOk) fails.push('slip ' + plan.slip.wagerId + ' ' + (slip ? slip[ci('Status')] + ' @' + slip[ci('CycleSettled')] : 'missing'));
  console.log('3 STRADDLE SLIP: ' + (slipOk ? 'PASS' : 'FAIL') + ' — ' + plan.slip.side + ' on c' + K + ':' + plan.slip.pop + ' placed c' + (K - 1) +
    '; share sum ' + sf.share + ', game sum ' + sf.points + '; expect ' + plan.slip.expect + '; got ' +
    (slip ? slip[ci('Status')] + ' settled c' + slip[ci('CycleSettled')] + ' payout ' + slip[ci('Payout')] : 'no row'));
  const others = {};
  post.casino.slice(1).forEach(r => {
    if (r[ci('MarketId')] !== 'points_ou' || r[ci('WagerId')] === plan.slip.wagerId) return;
    if (Number(r[ci('CycleSettled')]) !== K || !(Number(r[ci('CyclePlaced')]) < K)) return;
    others[r[ci('Status')]] = (others[r[ci('Status')]] || 0) + 1;
  });
  console.log('  other points_ou slips placed before K, settled at K, by status: ' + JSON.stringify(others) + ' (live rows carry no PointsShare: B1 voids them points-unread)');

  // 4. the board leader by the credits tiebreak, read off the $LEADER lines
  const seen = {};
  for (const r of post.lhNew) {
    const tag = String(r[li('EventTag')] || ''), text = String(r[li('EventText')] || '').trim();
    if (!/source:undocked/.test(tag)) continue;
    for (const re of leaderTpl) { const m = re.exec(text); if (m) { seen[m[1]] = (seen[m[1]] || 0) + 1; break; } }
  }
  const names = Object.keys(seen);
  let lead;
  if (!names.length) { lead = 'UNOBSERVED'; notes.push('no $LEADER line drew this fire — the leader is not readable off the sheet'); }
  else if (names.length === 1 && names[0] === plan.tie.winnerName) lead = 'PASS';
  else { lead = 'FAIL'; fails.push('$LEADER names ' + JSON.stringify(seen) + ' expected ' + plan.tie.winnerName); }
  console.log('4 LEADER (credits tiebreak): ' + lead + ' — expected ' + plan.tie.winnerName + ' (' + plan.tie.B + ') over ' + plan.tie.loserName + ' (' + plan.tie.A +
    ') at ' + plan.tie.points + ' points, credits ' + plan.tie.creditsB + ' vs ' + plan.tie.creditsA + '; $LEADER lines name ' + JSON.stringify(seen));

  // 5. Engine_Errors
  const ne = newEE(pre, post);
  if (ne.length) fails.push(ne.length + ' new Engine_Errors');
  console.log('5 ENGINE_ERRORS: ' + (ne.length ? 'FAIL' : 'PASS') + ' — new rows ' + ne.length + (ne.length ? ' ' + JSON.stringify(ne.map(r => r.slice(1, 4))) : '') +
    ' (sheet total ' + (post.ee.length - 1) + ')');

  notes.forEach(n => console.log('NOTE ' + n));
  console.log('LEG B: ' + (fails.length ? 'FAIL — ' + fails.join('; ') : 'PASS'));
  process.exit(fails.length ? 1 : 0);
}

(async () => {
  if (cmd === 'cycle') { console.log(Number(cfgOf(await get('World_Config', true)).cycleCount)); return; }
  if (cmd === 'snap') return snap(a, b);
  if (cmd === 'compareA') return compareA(a, b, c, d);
  if (cmd === 'badcell') return badcell(a, b);
  if (cmd === 'legb') return legb(a, b);
  throw new Error('usage: cycle | snap <label> [pre] | compareA <c0> <c1> <k0> <k1> | badcell <fireOut> <cycleBefore> | legb <pre> <post>');
})().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
