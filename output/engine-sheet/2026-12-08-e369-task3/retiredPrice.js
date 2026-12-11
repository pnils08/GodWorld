// engine.369 Task 3 — read-only: the live Retired rows, what Task 3 would move on each, and the pension the pay
// table prices from the old title (prefix stripped), two ways: as the Cut 3 mint does (profile-less, senior) and
// with the row's own profile (years, credential, drive, tier) at stage senior. Writes nothing to any sheet.
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path'), vm = require('vm');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const R = '/root/GodWorld';
(async () => {
  const led = await getSheetData('Simulation_Ledger');
  const econ = await getSheetData('Economic_Parameters');
  const H = led[0]; const ix = n => H.indexOf(n);
  const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
  vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js', 'phase05-citizens/bondEngine.js'])
    { try { vm.runInContext(fs.readFileSync(path.join(R, f), 'utf8'), sb, { filename: f }); } catch (e) { console.log('load', f, String(e.message).slice(0, 120)); } }
  const share = { ENGINE: 0.4, MEDIA: 0.6, CIVIC: 0.6 };
  const rows = [];
  for (const r of led.slice(1)) {
    if (String(r[ix('Status')] || '').trim().toLowerCase() !== 'retired') continue;
    const title = String(r[ix('RoleType')] || '').trim();
    const stripped = title.replace(/^(retired|former|ex-)\s*/i, '').trim();
    const clock = String(r[ix('ClockMode')] || '').trim().toUpperCase();
    const econKey = String(r[ix('EconomicProfileKey')] || '').trim();
    const pop = r[ix('POPID')];
    const life = String(r[ix('LifeHistory')] || '');
    const mintWay = sb.jobReferencePay_(stripped, '', 'senior', pop);
    const prof = sb.payProfileFromRow_(H, r, null);
    const rowWay = sb.jobReferencePay_(stripped, r[ix('SkillTags')] || '', 'senior', pop, prof);
    const sports = clock === 'GAME' || econKey === 'SPORTS_OVERRIDE';
    const sh = share[clock] || 0.4;
    rows.push({ pop, name: [r[ix('First')], r[ix('Last')]].join(' '), tier: r[ix('Tier')], clock, econKey, age: r[ix('BirthYear')] ? 2042 - Number(r[ix('BirthYear')]) : '',
      title, stripped, employer: r[ix('EmployerBizId')], former: r[ix('FormerEmployerBizId')], income: r[ix('Income')], stage: r[ix('CareerStage')],
      years: r[ix('YearsInCareer')], hasLine: life.indexOf('[Retirement]') >= 0, sports,
      mintWay, pensionMint: mintWay > 0 ? Math.round(mintWay * sh) : 0, rowWay, pensionRow: rowWay > 0 ? Math.round(rowWay * sh) : 0 });
  }
  fs.writeFileSync(__dirname + '/retiredPrice.json', JSON.stringify(rows, null, 1));
  console.log('Retired rows', rows.length, '| with line', rows.filter(x => x.hasLine).length, '| sports', rows.filter(x => x.sports).length, '| T1-2', rows.filter(x => +x.tier <= 2).length, '| former set', rows.filter(x => x.former).length);
  for (const x of rows) console.log([x.pop, x.name, 'T' + x.tier, x.clock, x.econKey, x.age, JSON.stringify(x.title), x.employer, '$' + x.income, x.stage, 'yrs ' + x.years, x.hasLine ? 'LINE' : '-', 'mint ' + x.pensionMint, 'row ' + x.pensionRow].join(' | '));
})().catch(e => { console.error(e); process.exit(1); });
