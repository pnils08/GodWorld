// engine.390 read-only, live: (1) 0 Career-Layoff rows for the titled blank-employer ENGINE adults (the "12 laid off"
// was "Playoff" matching "layoff"); (2) the catch-up selection (plan §Task 3 step 8) and its 11 / 57 / 1 split;
// (3) where each selected row came from (checkForPromotions_ wave / official, or other); (4) SkillTags.
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const NO_JOB = /^student$|retired|hall of famer|\bresident$/i; // MINT_NO_EMPLOYMENT_ROLE, processAdvancementIntake.js:1933
const SKIP = new Set(['POP-00508', 'POP-00509', 'POP-00510', 'POP-01058']);
(async () => {
  const wc = await getSheetData('World_Config'); const cyc = Number((wc.find(r => r[0] === 'cycleCount') || [])[1]);
  const year = 2040 + (Math.ceil((cyc + 1) / 52) - 1); // simYearFromCycle_ of the next fire
  const L = await getSheetData('Simulation_Ledger'); const h = L[0], ix = n => h.indexOf(n);
  const g = (r, n) => String(r[ix(n)] == null ? '' : r[ix(n)]).trim();
  const titled = L.slice(1).filter(r => g(r, 'POPID').startsWith('POP-') && g(r, 'ClockMode').toUpperCase() === 'ENGINE'
    && g(r, 'Status').toLowerCase() === 'active' && g(r, 'RoleType') && g(r, 'RoleType').toLowerCase() !== 'student'
    && !g(r, 'EmployerBizId') && year - Number(g(r, 'BirthYear')) >= 18);
  const ids = new Set(titled.map(r => g(r, 'POPID'))); let lay = 0;
  for (const tab of ['LifeHistory_Log', 'LifeHistory_Archive']) {
    const d = await getSheetData(tab); const hh = d[0], pi = hh.indexOf('POPID'), ti = hh.indexOf('EventTag');
    for (const r of d.slice(1)) if (ids.has(r[pi]) && String(r[ti]).trim() === 'Career-Layoff') lay++;
  }
  const sel = titled.filter(r => !SKIP.has(g(r, 'POPID')) && !NO_JOB.test(g(r, 'RoleType')));
  const src = r => /migration wave/.test(g(r, 'LifeHistory')) ? 'promotion-wave' : /made it official/.test(g(r, 'LifeHistory')) ? 'promotion-official' : 'other';
  const age = r => year - Number(g(r, 'BirthYear'));
  const out = { cycle: cyc, simYear: year, titledBlank: titled.length, careerLayoffRows: lay, skipped: [...SKIP].filter(p => ids.has(p)),
    noJobTitle: titled.filter(r => NO_JOB.test(g(r, 'RoleType')) && !SKIP.has(g(r, 'POPID'))).map(r => [g(r, 'POPID'), g(r, 'RoleType')]),
    selected: sel.length, retire65: sel.filter(r => age(r) >= 65).map(r => [g(r, 'POPID'), age(r), g(r, 'RoleType'), g(r, 'Income')]),
    unemployed: sel.filter(r => age(r) < 65).length, withSkillTags: sel.filter(r => g(r, 'SkillTags')).length, source: {} };
  for (const r of sel) out.source[src(r)] = (out.source[src(r)] || 0) + 1;
  out.otherRows = sel.filter(r => src(r) === 'other').map(r => [g(r, 'POPID'), g(r, 'RoleType'), g(r, 'LifeHistory').slice(0, 90).replace(/\n/g, ' / ')]);
  console.log(JSON.stringify(out, null, 1));
})().catch(e => { console.error(e); process.exit(1); });
