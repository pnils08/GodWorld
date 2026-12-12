// engine.381 bench read: a = PROD stage 120, b = stage 120 + the three e381 engine files. One C${CYC} fire each from the same live sync.
const CYC = Number(process.env.CYC || 120);
const { load } = require('./tabdiff.js');
const T = (arm, tab) => { try { return load(arm, tab + '.json.gz'); } catch (e) { return null; } };
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [h, r[i]]))) : []);
const say = (...a) => console.log(...a);

const ARMS = process.argv.slice(2).length ? process.argv.slice(2) : ['a', 'b'];
for (const arm of ARMS) {
  const led = objs(T(arm + '-post', 'Simulation_Ledger'));
  const pre = objs(T(arm + '-pre', 'Simulation_Ledger'));
  const plan = (rows) => rows.filter((r) => String(r.MigrationIntent).toLowerCase() === 'planning-to-leave');
  const risk = (rows) => { const c = {}; rows.forEach((r) => { const k = Number(r.DisplacementRisk) || 0; c[k] = (c[k] || 0) + 1; }); return c; };
  const moved = led.filter((r) => Number(r.MigratedCycle) === CYC);
  const reasons = {}; moved.forEach((r) => { reasons[r.MigrationReason] = (reasons[r.MigrationReason] || 0) + 1; });
  const hooks = objs(T(arm + '-post', 'Story_Hook_Deck')).filter((h) => Number(h.Cycle) === CYC);
  const htype = {}; hooks.forEach((h) => { htype[h.HookType] = (htype[h.HookType] || 0) + 1; });
  const seeds = objs(T(arm + '-post', 'Story_Seed_Deck')).filter((h) => Number(h.Cycle) === CYC);
  const premise = /gentrif|displac(?:ed|ement)|priced out|stretching to stay|planning to leave|exodus|housing squeeze/i;
  const lhl = objs(T(arm + '-post', 'LifeHistory_Log')).filter((r) => Number(r.Cycle) === CYC);
  const moveLines = lhl.filter((r) => /^Relocation/.test(String(r.EventTag)));
  const wev = objs(T(arm + '-post', 'WorldEvents_V3_Ledger')).filter((r) => Number(r.Cycle) === CYC);
  say(`\n=== arm ${arm}`);
  say(`planning-to-leave rows: before fire ${plan(pre).length}, after ${plan(led).length}`);
  say(`DisplacementRisk spread after: ${JSON.stringify(risk(led))}`);
  say(`moved at C${CYC}: ${moved.length} rows, reasons ${JSON.stringify(reasons)}`);
  moveLines.forEach((r) => say(`   [${r.EventTag}] ${r.POPID} ${String(r.EventText).slice(0, 120)}`));
  say(`hooks C${CYC} by type (housing / migration): ${JSON.stringify(Object.fromEntries(Object.entries(htype).filter(([k]) => /HOUSING|EXODUS|FORCED|RELOCAT|NEIGHBORHOOD|RENT|MIGRATION/.test(k))))}`);
  hooks.filter((h) => /HOUSING_PRESSURE|EXODUS|FORCED|MIGRATION_WEEK/.test(h.HookType)).forEach((h) => say(`   ${h.HookType}: ${String(h.Description || h.HookText || '').slice(0, 120)}`));
  say(`premise lines reaching the deck/seeds/events this fire: hooks ${hooks.filter((h) => premise.test(JSON.stringify(h))).length}, seeds ${seeds.filter((h) => premise.test(JSON.stringify(h))).length}, world events ${wev.filter((h) => premise.test(JSON.stringify(h))).length}, life lines ${lhl.filter((h) => premise.test(JSON.stringify(h))).length}`);
  const ee0 = T(arm + '-pre', 'Engine_Errors'), ee1 = T(arm + '-post', 'Engine_Errors');
  if (ee0 && ee1) { say(`Engine_Errors ${ee0.length - 1} → ${ee1.length - 1}`); ee1.slice(ee0.length).forEach((r) => say('   NEW', JSON.stringify(r).slice(0, 220))); }
}

// Ledger: which columns differ between the arms after the fire (same pre-state), and on how many rows.
const A = T(ARMS[0] + '-post', 'Simulation_Ledger'), B = T(ARMS[ARMS.length - 1] + '-post', 'Simulation_Ledger');
if (A && B) {
  const h = A[0], ip = h.indexOf('POPID'), bm = new Map(B.slice(1).map((r) => [r[ip], r])), cols = {};
  for (const r of A.slice(1)) { const o = bm.get(r[ip]); if (!o) continue; h.forEach((c, i) => { if (/time|stamp|updated/i.test(c)) return; if (String(r[i]) !== String(o[i])) cols[c] = (cols[c] || 0) + 1; }); }
  say('\nledger ' + ARMS[0] + ' vs ' + ARMS[ARMS.length - 1] + ', columns that differ (rows):', JSON.stringify(cols));
}
