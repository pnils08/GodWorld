// Builder 2026-12-08 (pipeline.131 Cut 7 hold, engine.377's "~65 Active rows carrying CareerStage retired"):
// "Settle the rows first" -> "Split by their record": the rows with a retirement on their own LifeHistory become
// Status Retired (the 12-05 form for Maren Johns and three others); the rest take the stage the engine's own rule gives
// (deriveCareerStageFromAge_, loaded from phase05-citizens/educationCareerEngine.js) — the old age-65 stamp the builder
// overruled 2026-08-30 ("just cause a citizen is 65 doesn't automatically retire them"). "Leave them untouched": the
// three UNI-flagged MUBA Hall of Famers. Every cell checked against its value as read, written in one batch, read back.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('/root/GodWorld/phase05-citizens/educationCareerEngine.js', 'utf8'), ctx);
const derive = ctx.deriveCareerStageFromAge_, isClock = ctx.isEngineClockRow_, isSports = ctx.isSportsLayerRow_;
if (typeof derive !== 'function') throw new Error('engine rule not loaded');
const simYear = require('/root/GodWorld/lib/citizenDerivation').currentSimYear();
const LEAVE = new Set(['POP-00508', 'POP-00509', 'POP-00510']); // UNI MUBA Hall of Famers, builder: leave untouched
(async () => {
  const d = await sheets.getSheetData('Simulation_Ledger'); const h = d[0];
  const c = n => { const i = h.indexOf(n); if (i < 0) throw new Error('no column ' + n); return i; };
  const iPop = c('POPID'), iSt = c('Status'), iCS = c('CareerStage'), iBY = c('BirthYear'), iYrs = c('YearsInCareer'),
    iClock = h.indexOf('ClockMode'), iEcon = h.indexOf('EconomicProfileKey'), iF = c('First'), iL = c('Last');
  const lh = await sheets.getSheetAsObjects('LifeHistory_Log');
  const retired = new Set(lh.filter(r => /retirement/i.test(String(r.EventTag || '') + ' ' + String(r.EventText || ''))).map(r => String(r.POPID).trim()));
  const col = i => { let s = '', n = i + 1; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const plan = [], skipped = [];
  d.forEach((r, i) => {
    if (i === 0) return;
    if (String(r[iSt]).trim() !== 'Active' || String(r[iCS]).trim().toLowerCase() !== 'retired') return;
    const pop = String(r[iPop]).trim(), name = `${String(r[iF]).trim()} ${String(r[iL]).trim()}`;
    if (LEAVE.has(pop)) return skipped.push(`${pop} ${name}: UNI, left untouched`);
    const by = Number(r[iBY]) || 0, age = by > 0 ? simYear - by : 30;
    if (retired.has(pop)) { plan.push({ pop, name, row: i + 1, col: iSt, from: r[iSt], to: 'Retired', why: 'retirement on record' }); return; }
    const engineRow = isClock(r, iClock) && !isSports(r, iClock, iEcon);
    const to = derive(age, r[iYrs], r[iCS]);
    plan.push({ pop, name, row: i + 1, col: iCS, from: r[iCS], to, why: `age ${age}, ${r[iYrs] || 0}y${engineRow ? '' : ', layer ' + r[iClock]}` });
  });
  const out = path.join(__dirname, 'plan.json'); fs.writeFileSync(out, JSON.stringify({ plan, skipped }, null, 1));
  const tally = plan.reduce((a, p) => (a[p.to] = (a[p.to] || 0) + 1, a), {});
  console.log('cells', plan.length, JSON.stringify(tally), '| skipped', skipped.length);
  plan.filter(p => p.to === 'Retired' || /layer/.test(p.why)).forEach(p => console.log(' ', p.pop, p.name, p.from, '->', p.to, '|', p.why));
  if (!process.argv.includes('--apply')) return console.log('dry run; plan at', out);
  await sheets.batchUpdate(plan.map(p => ({ range: `Simulation_Ledger!${col(p.col)}${p.row}`, values: [[p.to]] })));
  const b = await sheets.getSheetData('Simulation_Ledger');
  const bad = plan.filter(p => String(b[p.row - 1][iPop]).trim() !== p.pop || b[p.row - 1][p.col] !== p.to);
  console.log('read back', plan.length - bad.length, '/', plan.length, bad.length ? 'MISMATCH ' + JSON.stringify(bad) : 'OK');
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
