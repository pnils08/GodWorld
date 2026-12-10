// engine.390 bench: the catch-up selection PREDICTED on the bench sheet (read-only), per runUnemployedCatchUp_ at 7dfb54bd4
// (runCareerEngine.js:266-330): ENGINE clock, Status Active, blank employer, RoleType set and not MINT_NO_EMPLOYMENT_ROLE,
// Tier not 1/2, not SPORTS_OVERRIDE, not Former/Ex-, BirthYear > 0, age (simYear of the FIRE Cycle) >= 18, not on skip.
// 65+ -> Retired (Income -> round(Income x pensionShare 0.40) when > 0 else 0; "Retired <role>"; stage retired; employer fields untouched: blank);
// else Unemployed (LastPay = round(Income), Income = round(LastPay x 0.40), since = fire Cycle, SkillTags stamped when blank).
//   node predict390.js <fireCycle> <outfile>      (bench cycleCount should be fireCycle-1)
require('/root/GodWorld/lib/env');
process.env.GODWORLD_SHEET_ID = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA'; // bench; set AFTER the require (trap 2b)
const fs = require('fs');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const NO_JOB = /^student$|retired|hall of famer|\bresident$/i;
(async () => {
  const fire = Number(process.argv[2]), outFile = process.argv[3];
  const wc = await getSheetData('World_Config'); const g = k => (wc.find(r => r[0] === k) || [])[1];
  const cyc = Number(g('cycleCount')); if (cyc !== fire - 1) throw new Error('bench cycleCount ' + cyc + ' is not ' + (fire - 1));
  const skip = new Set(String(g('unemployedCatchUpSkip') || 'POP-00508,POP-00509,POP-00510,POP-01058').split(',').map(s => s.trim()));
  const share = Number(g('unemploymentBenefitShare') || 0.40), pshare = Number(g('pensionShare'));
  const year = 2040 + (Math.ceil(fire / 52) - 1);
  const L = await getSheetData('Simulation_Ledger'); const h = L[0], ix = n => h.indexOf(n);
  const s = (r, n) => String(r[ix(n)] == null ? '' : r[ix(n)]).trim();
  const rows = [];
  for (const r of L.slice(1)) {
    if (!s(r, 'POPID')) continue;
    if (s(r, 'ClockMode').toUpperCase() !== 'ENGINE' || s(r, 'Status').toLowerCase() !== 'active' || s(r, 'EmployerBizId')) continue;
    const role = s(r, 'RoleType'); if (!role || NO_JOB.test(role)) continue;
    const tier = Number(s(r, 'Tier')); if (tier === 1 || tier === 2) continue;
    if (s(r, 'EconomicProfileKey') === 'SPORTS_OVERRIDE') continue;
    if (/^(former|ex-)/i.test(role)) continue;
    const by = Number(s(r, 'BirthYear')) || 0; if (!(by > 0)) continue;
    const age = year - by; if (age < 18) continue;
    const pop = s(r, 'POPID'); const skipped = skip.has(pop);
    const inc = Number(r[ix('Income')]) || 0;
    const o = { pop, age, role, tier, income: inc, tags: s(r, 'SkillTags'), skipped };
    if (!skipped) {
      if (age >= 65) Object.assign(o, { kind: 'retire', expIncome: inc > 0 ? Math.round(inc * pshare) : 0, expTitle: /^(retired|former|ex-)/i.test(role) ? role : 'Retired ' + role });
      else Object.assign(o, { kind: 'unemployed', expIncome: Math.round(Math.max(0, Math.round(inc)) * share), expLastPay: Math.max(0, Math.round(inc)) });
    }
    rows.push(o);
  }
  const sel = rows.filter(x => !x.skipped);
  const out = { benchCycle: cyc, fireCycle: fire, simYear: year, pensionShare: pshare, benefitShare: share, skipPresent: rows.filter(x => x.skipped).map(x => x.pop),
    counts: { selected: sel.length, retired: sel.filter(x => x.kind === 'retire').length, unemployed: sel.filter(x => x.kind === 'unemployed').length, skipped: rows.filter(x => x.skipped).length }, rows: sel };
  fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
  console.log(JSON.stringify({ benchCycle: cyc, fireCycle: fire, simYear: year, pensionShare: pshare, benefitShare: share, counts: out.counts, skipPresent: out.skipPresent, pop972: rows.filter(x => x.pop === 'POP-00972') }));
})().catch(e => { console.error(e); process.exit(1); });
