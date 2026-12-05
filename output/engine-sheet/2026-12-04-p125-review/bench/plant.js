// pipeline.125 E1 bench plants. BENCH ONLY (SANDBOX 1004 sheet). Every write names the bench id explicitly, after a
// title check and a refusal of the live id; every write is read back.
//   node plant.js badcell   → World_Config undockedCastN = 'x' (Leg A step 4; the candidate seeded the row)
//   node plant.js legb      → Leg B: the three dials, PointsShare header, five pilot nights, one draw row, the board tie,
//                             the straddling points slip, the approved pilot ECL set. Writes snaps/legb-plan.json.
// Why not scripts/undockedEclPoolApply.js for the ECL rows: it has no sheet-id argument (lib/env loads .env with
// override, so the write would land on PROD — DEPLOY.md trap 1), appends only rows authored in undockedEclPool.js
// (the four approved new texts are not there), and has no Conditions-rewrite mode (S1's `--conditions` is unbuilt).
require('/root/GodWorld/lib/env');
const B = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', BENCH_TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const LIVE = process.env.GODWORLD_SHEET_ID;
if (!LIVE || LIVE === B) throw new Error('env not the live id — refusing');
process.env.GODWORLD_SHEET_ID = B;
const fs = require('fs'), path = require('path');
const S = require('/root/GodWorld/lib/sheets');
const D = path.join(__dirname, 'snaps');
fs.mkdirSync(D, { recursive: true });

let cl = null;
async function api() {
  if (cl) return cl;
  cl = await S.getClient();
  const t = (await cl.spreadsheets.get({ spreadsheetId: B, fields: 'properties.title' })).data.properties.title;
  if (t !== BENCH_TITLE) throw new Error('title check failed: ' + t);
  return cl;
}
async function get(tab, unformatted) {
  const r = await (await api()).spreadsheets.values.get(Object.assign({ spreadsheetId: B, range: tab },
    unformatted ? { valueRenderOption: 'UNFORMATTED_VALUE' } : {}));
  return r.data.values || [];
}
async function put(range, values) {
  await (await api()).spreadsheets.values.update({ spreadsheetId: B, range, valueInputOption: 'RAW', requestBody: { values } });
}
async function append(tab, rows) {
  await (await api()).spreadsheets.values.append({ spreadsheetId: B, range: tab, valueInputOption: 'RAW', insertDataOption: 'INSERT_ROWS', requestBody: { values: rows } });
}
async function grid(tab) {
  const m = await (await api()).spreadsheets.get({ spreadsheetId: B, fields: 'sheets.properties' });
  const s = m.data.sheets.find(x => x.properties.title === tab);
  if (!s) throw new Error('no tab ' + tab);
  return s.properties;
}
async function growTo(tab, cols, rows) {
  const p = await grid(tab), g = p.gridProperties;
  if (g.columnCount >= cols && g.rowCount >= rows) return;
  await (await api()).spreadsheets.batchUpdate({ spreadsheetId: B, requestBody: { requests: [{ updateSheetProperties: {
    properties: { sheetId: p.sheetId, gridProperties: { columnCount: Math.max(cols, g.columnCount), rowCount: Math.max(rows, g.rowCount) } },
    fields: 'gridProperties(columnCount,rowCount)' } }] } });
  console.log('grid ' + tab + ' grown to ' + Math.max(cols, g.columnCount) + ' cols x ' + Math.max(rows, g.rowCount) + ' rows (bench only)');
}
const colA1 = i => { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
const r2 = x => Math.round(x * 100) / 100;
const norm = t => String(t || '').replace(/\s+/g, ' ').trim().toLowerCase();
const cfgOf = wc => { const o = {}; wc.slice(1).forEach((r, i) => { if (r[0] !== undefined && r[0] !== '') o[String(r[0])] = { v: r[1], row: i + 2 }; }); return o; };

async function badcell() {
  const wc = await get('World_Config', true), c = cfgOf(wc);
  // A bench synced back from live has no p125 rows (live has never fired E1): write all three below the last row,
  // undockedCastN malformed, the other two at their seeds — the ensure's inspect must stop on the malformed cell.
  if (!c.undockedCastN) {
    const first = wc.length + 1;
    await growTo('World_Config', 3, first + 3);
    await put('World_Config!A' + first + ':C' + (first + 2), [
      ['undockedCastN', 'x', 'pipeline.125 bench bad cell'],
      ['undockedGamePointsFrom', 0, 'pipeline.125 bench bad cell (seed value)'],
      ['undockedPilotLinesFromNight', 0, 'pipeline.125 bench bad cell (seed value)']]);
  } else {
    await put('World_Config!B' + c.undockedCastN.row, [['x']]);
  }
  const c2 = cfgOf(await get('World_Config', true)), back = c2.undockedCastN && c2.undockedCastN.v;
  if (back !== 'x') throw new Error('read-back ' + JSON.stringify(back));
  console.log('bad cell: World_Config!B' + c2.undockedCastN.row + ' undockedCastN = "x" (read back); cycleCount ' + c2.cycleCount.v);
}

async function legb() {
  const plan = { at: new Date().toISOString() };
  // ---- 0. state: a fresh live sync, no p125 keys yet, the cycle about to fire
  let wc = await get('World_Config', true); let c = cfgOf(wc);
  const N = Number(c.cycleCount.v), K = N + 1;   // loadUndockedFeed_'s cycle = ctx.config.cycleCount after advance = N+1
  plan.N = N; plan.K = K;
  for (const k of ['undockedCastN', 'undockedGamePointsFrom', 'undockedPilotLinesFromNight']) if (c[k]) throw new Error(k + ' already on World_Config — resync first');

  // ---- 1. the three dials. Written in place below the last row (never values.append on World_Config: DEPLOY.md trap 8)
  const first = wc.length + 1;
  await growTo('World_Config', 3, first + 3);
  const dials = [
    ['undockedCastN', 6, 'pipeline.125 bench Leg B (cast 6)'],
    ['undockedGamePointsFrom', K, 'pipeline.125 bench Leg B (K = the Cycle this fire runs)'],
    ['undockedPilotLinesFromNight', 1, 'pipeline.125 bench Leg B (pilot lines from the night)']
  ];
  await put('World_Config!A' + first + ':C' + (first + 2), dials);
  wc = await get('World_Config', true); c = cfgOf(wc);
  if (!(c.undockedCastN.v === 6 && c.undockedGamePointsFrom.v === K && c.undockedPilotLinesFromNight.v === 1 && Number(c.cycleCount.v) === N))
    throw new Error('dial read-back ' + JSON.stringify([c.undockedCastN, c.undockedGamePointsFrom, c.undockedPilotLinesFromNight, c.cycleCount]));
  console.log('dials: World_Config rows ' + first + '-' + (first + 2) + ' undockedCastN=6 undockedGamePointsFrom=' + K + ' undockedPilotLinesFromNight=1 (read back); cycleCount ' + N);

  // ---- 2. PointsShare header on Undocked_Feed (the 14th column the node push will add on live)
  let feed = await get('Undocked_Feed', true);
  let fh = feed[0];
  if (fh.indexOf('PointsShare') < 0) {
    if (fh[fh.length - 1] !== 'PointsDelta' || fh.length !== 13) throw new Error('Undocked_Feed header not the 13-column shape: ' + JSON.stringify(fh));
    await growTo('Undocked_Feed', 14, feed.length + 20);
    await put('Undocked_Feed!' + colA1(13) + '1', [['PointsShare']]);
    feed = await get('Undocked_Feed', true); fh = feed[0];
    if (fh[13] !== 'PointsShare') throw new Error('PointsShare header read-back ' + JSON.stringify(fh));
  }
  console.log('Undocked_Feed header: ' + fh.join(','));
  const fi = n => fh.indexOf(n);

  // ---- 3. who flies c(K): the draw for K, the nights already on the tab
  const draw = await get('Undocked_Draw'); const dh = draw[0], di = n => dh.indexOf(n);
  const drawK = draw.slice(1).filter(r => Number(r[di('TargetCycle')]) === K);
  const drawPrev = draw.slice(1).filter(r => Number(r[di('TargetCycle')]) === K - 1);
  const nightsK = {};
  feed.slice(1).forEach(r => { if (Number(r[fi('TargetCycle')]) === K) { const p = String(r[fi('POPID')]).trim().toUpperCase(); nightsK[p] = (nightsK[p] || 0) + 1; } });
  const sl = await get('Simulation_Ledger'); const sh = sl[0], si = n => sh.indexOf(n);
  const ledger = {};
  sl.slice(1).forEach(r => { const p = String(r[si('POPID')] || '').trim().toUpperCase(); if (p) ledger[p] = { name: (String(r[si('First')] || '') + ' ' + String(r[si('Last')] || '')).trim(), status: String(r[si('Status')] || '') }; });
  const clean = drawK.filter(r => /^alt-/.test(r[di('Slot')]) && !nightsK[String(r[di('POPID')]).toUpperCase()]).map(r => String(r[di('POPID')]).toUpperCase());
  const flying = drawK.filter(r => /^cast-/.test(r[di('Slot')]) && nightsK[String(r[di('POPID')]).toUpperCase()]).map(r => String(r[di('POPID')]).toUpperCase());
  if (clean.length < 3) throw new Error('fewer than 3 alternates for c' + K + ' without a night: ' + JSON.stringify(clean));
  if (!flying.length) throw new Error('no c' + K + ' cast pilot with a night on the tab');
  // the fifth pilot ("nothing") is not on the c(K) draw (cast 3 + 3 alternates, three of the cast already flew):
  // a c(K-1) draw citizen with no c(K) night, planted onto the c(K) draw as cast-4
  const usedK = new Set(drawK.map(r => String(r[di('POPID')]).toUpperCase()));
  const extraRow = drawPrev.find(r => { const p = String(r[di('POPID')]).toUpperCase(); return !usedK.has(p) && !nightsK[p] && ledger[p] && ledger[p].status !== 'Deceased'; });
  if (!extraRow) throw new Error('no c' + (K - 1) + ' draw citizen free for the c' + K + ' plant');
  const extra = String(extraRow[di('POPID')]).toUpperCase();
  const drawPlant = dh.map(h => ({ TargetCycle: K, DrawCycle: K - 1, Seed: drawK.length ? drawK[0][di('Seed')] : '', Slot: 'cast-4' }[h] ?? extraRow[di(h)] ?? ''));
  drawPlant[di('POPID')] = extra;
  await append('Undocked_Draw', [drawPlant]);
  const drawBack = (await get('Undocked_Draw')).slice(1).filter(r => Number(r[di('TargetCycle')]) === K && String(r[di('POPID')]).toUpperCase() === extra && r[di('Slot')] === 'cast-4');
  if (drawBack.length !== 1) throw new Error('draw plant read-back ' + drawBack.length);
  console.log('draw: planted c' + K + ' cast-4 ' + extra + ' (' + ledger[extra].name + ', from the c' + (K - 1) + ' draw) — read back');

  // ---- 4. five pilot nights at TargetCycle K, each with a PointsShare value
  const P = {
    points:   { pop: clean[0], PointsDelta: 14.5, PointsShare: 3.2, CreditsDelta: 0, Flags: 'credits_delta_windowed', want: 'points>0 (pilotpoints>0 line or a neutral)' },
    credits:  { pop: clean[1], PointsDelta: 0, PointsShare: 0, CreditsDelta: 850, Flags: 'credits_delta_windowed', want: 'credits>0, no contract (a credits line or a neutral)' },
    contract: { pop: clean[2], PointsDelta: 0, PointsShare: 0, CreditsDelta: 0, Flags: 'contract,credits_delta_windowed', want: 'one contract (the contract line or a neutral)' },
    nothing:  { pop: extra, PointsDelta: 0, PointsShare: 0, CreditsDelta: 0, Flags: 'credits_delta_windowed', want: '0 points, 0 credits, 0 contracts (the nothing line or a neutral)' },
    blank:    { pop: flying[flying.length - 1], PointsDelta: '', PointsShare: 2, CreditsDelta: 0, Flags: 'credits_delta_windowed', want: 'blank PointsDelta (no pilotpoints line; neutral lines only unless credits/contracts say otherwise)' }
  };
  const nightRows = Object.keys(P).map(cat => {
    const x = P[cat];
    const o = { TargetCycle: K, Cycle: K - 1, EventType: 'undocked-episode', POPID: x.pop, Holder: (ledger[x.pop] || {}).name || '',
      EpisodeId: 'bench-p125-' + cat + '-' + x.pop.toLowerCase().replace('-', ''), CreditsDelta: x.CreditsDelta, Systems: 'sol',
      CombatEvents: 0, MishapCount: 0, Magnitude: 2, Flags: x.Flags, PointsDelta: x.PointsDelta, PointsShare: x.PointsShare };
    return fh.map(h => o[h] ?? '');
  });
  await append('Undocked_Feed', nightRows);
  feed = await get('Undocked_Feed', true);
  for (const cat of Object.keys(P)) {
    const n = feed.slice(1).filter(r => String(r[fi('EpisodeId')]).indexOf('bench-p125-' + cat + '-') === 0).length;
    if (n !== 1) throw new Error('night read-back ' + cat + ' ' + n);
  }
  plan.pilots = {};
  for (const cat of Object.keys(P)) { plan.pilots[cat] = { pop: P[cat].pop, name: (ledger[P[cat].pop] || {}).name, want: P[cat].want, priorNights: nightsK[P[cat].pop] || 0 }; }
  console.log('nights: ' + Object.keys(P).map(k => k + '=' + P[k].pop + (nightsK[P[k].pop] ? '(+' + nightsK[P[k].pop] + ' live nights)' : '')).join(' ') + ' — read back');

  // ---- 5. the board tie, two-way at the top, broken by credits (K branch: points, credits, first to reach, POPID).
  // Sums replayed in tab order with the engine's own float adds so the tie is exact in Apps Script V8.
  const pts = {}, cr = {};
  const num = v => (v === '' || v == null) ? null : (isNaN(Number(v)) ? null : Number(v));
  feed.slice(1).forEach(r => {
    const t = Number(r[fi('TargetCycle')]), p = String(r[fi('POPID')] == null ? '' : r[fi('POPID')]).trim().toUpperCase();
    if (!p || !(t <= K)) return;
    const a = num(r[fi('CreditsDelta')]), b = num(r[fi('PointsDelta')]);
    cr[p] = (cr[p] || 0) + (a === null ? 0 : a); pts[p] = (pts[p] || 0) + (b === null ? 0 : b);
  });
  const planted = new Set(Object.values(P).map(x => x.pop));
  const order = Object.keys(pts).sort((x, y) => pts[y] - pts[x] || cr[y] - cr[x] || (x < y ? -1 : 1));
  const A = order[0];
  const Bp = order.slice(1).find(p => !planted.has(p) && ledger[p] && p > A) || order.slice(1).find(p => !planted.has(p) && ledger[p]);
  if (!A || !Bp || !ledger[A]) throw new Error('no tie pair on the board');
  const top = pts[A];
  let tie = null;
  for (let t = Math.ceil(top) + 20; t < Math.ceil(top) + 60 && !tie; t += 0.5) {
    const dA = r2(t - pts[A]), dB = r2(t - pts[Bp]);
    const fa = pts[A] + dA, fb = pts[Bp] + dB;
    if (dA > 0 && dB > 0 && fa === fb && Object.keys(pts).every(p => p === A || p === Bp || pts[p] < fa)) tie = { t, dA, dB, fa };
  }
  if (!tie) throw new Error('no exact float tie found');
  const cA = cr[A], cB = cr[Bp];
  const dCB = Math.round(cA - cB) + 500;   // B ends 500 credits above A: credits decide
  if (!(cB + dCB > cA)) throw new Error('credits tiebreak arithmetic');
  const tieRow = (p, dp, dc, tag) => fh.map(h => ({ TargetCycle: K - 1, Cycle: K - 2, EventType: 'undocked-episode', POPID: p, Holder: ledger[p].name,
    EpisodeId: 'bench-p125-tie-' + tag, CreditsDelta: dc, Systems: 'sol', CombatEvents: 0, MishapCount: 0, Magnitude: 2,
    Flags: 'credits_delta_windowed', PointsDelta: dp, PointsShare: 1 }[h] ?? ''));
  await append('Undocked_Feed', [tieRow(A, tie.dA, 0, 'a'), tieRow(Bp, tie.dB, dCB, 'b')]);
  // re-replay off the sheet: A and B tie exactly on points above everyone; B leads on credits
  feed = await get('Undocked_Feed', true);
  const p2 = {}, c2 = {};
  feed.slice(1).forEach(r => {
    const t = Number(r[fi('TargetCycle')]), p = String(r[fi('POPID')] == null ? '' : r[fi('POPID')]).trim().toUpperCase();
    if (!p || !(t <= K)) return;
    const a = num(r[fi('CreditsDelta')]), b = num(r[fi('PointsDelta')]);
    c2[p] = (c2[p] || 0) + (a === null ? 0 : a); p2[p] = (p2[p] || 0) + (b === null ? 0 : b);
  });
  if (!(p2[A] === p2[Bp] && c2[Bp] > c2[A] && Object.keys(p2).every(p => p === A || p === Bp || p2[p] < p2[A])))
    throw new Error('tie read-back ' + JSON.stringify({ A: [p2[A], c2[A]], B: [p2[Bp], c2[Bp]] }));
  plan.tie = { A, B: Bp, loserName: ledger[A].name, winnerName: ledger[Bp].name, points: p2[A], creditsA: c2[A], creditsB: c2[Bp],
    note: 'A (' + A + ') topped the board before the plant; ' + (Bp > A ? 'B has the higher POPID, so only credits can put B on top' : 'B has the lower POPID (no higher one free)') };
  console.log('tie: ' + A + ' ' + ledger[A].name + ' +' + tie.dA + ' pts and ' + Bp + ' ' + ledger[Bp].name + ' +' + tie.dB + ' pts +' + dCB +
    ' credits at c' + (K - 1) + ' → both ' + p2[A] + ' points; credits ' + c2[A] + ' vs ' + c2[Bp] + ' → leader ' + ledger[Bp].name + ' (read back)');

  // ---- 6. the straddling points slip: placed K-1 on the points pilot, line between the share and game sums
  const share = 3.2, game = 14.5, line = Math.floor((share + game) / 2) + 0.5;
  if (!(share < line && line < game)) throw new Error('slip line not between share and game');
  const bettor = 'POP-00114';   // Retired: places nothing, so the casino's dice stay where they were (engine.373 bench)
  if (!ledger[bettor]) throw new Error('bettor ' + bettor + ' not on the ledger');
  const casino = await get('Casino_Ledger'); const ch = casino[0];
  const wagerId = 'p125plant0001';
  if (casino.slice(1).some(r => r[0] === wagerId)) throw new Error('slip already planted');
  const slip = { WagerId: wagerId, CyclePlaced: K - 1, POPID: bettor, MarketFamily: 'undocked', MarketId: 'points_ou',
    EventId: 'c' + K + ':' + P.points.pop, Side: 'under:' + line, Stake: 100, Odds: 1.83, Payout: 0, Status: 'open' };
  await append('Casino_Ledger', [ch.map(h => slip[h] ?? '')]);
  const sb = (await get('Casino_Ledger')).slice(1).filter(r => r[0] === wagerId);
  if (sb.length !== 1) throw new Error('slip read-back ' + sb.length);
  plan.slip = { wagerId, pop: P.points.pop, side: 'under:' + line, line, shareSum: share, gameSum: game, expect: 'settled-win',
    note: 'share ' + share + ' < ' + line + ' → under wins on the share scale; the game scale (' + game + ') would lose it' };
  console.log('slip: ' + wagerId + ' ' + bettor + ' under ' + line + ' on c' + K + ':' + P.points.pop + ' placed c' + (K - 1) + ' (share ' + share + ', game ' + game + ' → expect settled-win) — read back');

  // ---- 7. the approved pilot ECL set (build plan §Switches "Approve the set" + "Approve the fix")
  let ecl = await get('Event_Content_Ledger'); const eh = ecl[0], ei = n => eh.indexOf(n);
  const find = text => { const hits = []; ecl.slice(1).forEach((r, i) => { if (norm(r[ei('Text')]) === norm(text)) hits.push(i + 2); }); return hits; };
  const one = text => { const h = find(text); if (h.length !== 1) throw new Error('ECL "' + text + '" matches ' + h.length + ' rows'); return h[0]; };
  const cell = (row, name) => eh.length && (colA1(ei(name)) + row);
  const edits = [];
  // fix: credits with no contract come from trading fills
  edits.push({ row: one('sold the haul and then watched the tank price sit down on them'), col: 'Conditions', val: 'pilotcredits>0;pilotcontracts=0' });
  // fix: "the belt paid…" reworded, credits>0
  const beltOld = 'the belt paid and the chair still felt like a job', beltNew = 'the night paid and the chair still felt like a job';
  const beltRow = find(beltNew).length ? one(beltNew) : one(beltOld);
  edits.push({ row: beltRow, col: 'Text', val: beltNew }, { row: beltRow, col: 'Conditions', val: 'pilotcredits>0' });
  // retired (Active no)
  edits.push({ row: one('held when selling would have been easier and did not explain it to anyone'), col: 'Active', val: 'no' });
  edits.push({ row: one('did not take the cheap shot and knew the hallway would still have an opinion'), col: 'Active', val: 'no' });
  for (const e of edits) await put('Event_Content_Ledger!' + cell(e.row, e.col), [[e.val]]);
  const NEW = [
    ['came home with a new mark on the board and kept it to themselves for a day', 'pilotpoints>0'],
    ['closed out a contract out there and felt the work land like a real shift', 'pilotcontracts>=1'],
    ['spent more than the night paid and did the math twice on the way home', 'pilotcredits<0'],
    ['flew the whole night and came back with nothing to show but the hours', 'pilotpoints=0;pilotcredits<=0;pilotcontracts=0']
  ];
  const add = NEW.filter(([t]) => !find(t).length).map(([t, cond]) => eh.map(h => ({ Kind: 'line', PoolKey: 'culture.spacemolt-pilot', Slot: '', Text: t,
    Weight: '1.5', Conditions: cond, Tags: 'source:undocked,show:undocked,ecl:kind:pilot', Grain: 'citizen', Active: 'yes' }[h] ?? '')));
  if (add.length) await append('Event_Content_Ledger', add);
  ecl = await get('Event_Content_Ledger');
  const back = [];
  for (const e of edits) { const v = String(ecl[e.row - 1][ei(e.col)] || ''); if (v !== e.val) throw new Error('ECL read-back R' + e.row + ' ' + e.col + ' ' + JSON.stringify(v)); }
  for (const [t, cond] of NEW) { const h = find(t); if (h.length !== 1 || ecl[h[0] - 1][ei('Conditions')] !== cond) throw new Error('ECL new row read-back: ' + t); back.push('R' + h[0]); }
  const pilotActive = ecl.slice(1).filter(r => /ecl:kind:pilot/.test(String(r[ei('Tags')])) && String(r[ei('Active')]).toLowerCase() !== 'no')
    .map(r => '[' + r[ei('Conditions')] + '] ' + r[ei('Text')]);
  plan.ecl = { edited: edits.map(e => 'R' + e.row + ' ' + e.col + '=' + e.val), added: back, activePilotRows: pilotActive };
  console.log('ECL: ' + edits.length + ' cell edits + ' + add.length + ' new rows (' + back.join(' ') + '), read back; active pilot rows ' + pilotActive.length + ':');
  pilotActive.forEach(x => console.log('    ' + x));

  fs.writeFileSync(path.join(D, 'legb-plan.json'), JSON.stringify(plan, null, 1));
  console.log('PLANTED c' + K + ' (plan snaps/legb-plan.json)');
}

(async () => {
  const cmd = process.argv[2];
  if (cmd === 'badcell') return badcell();
  if (cmd === 'legb') return legb();
  throw new Error('usage: badcell | legb');
})().catch(e => { console.error('ERR ' + e.message); process.exit(1); });
