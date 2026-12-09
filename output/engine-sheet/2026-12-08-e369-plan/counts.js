// engine.369 plan — live Simulation_Ledger read (read only): the Retired rows at C119.
require('/root/GodWorld/lib/env');
const { getSheetAsObjects } = require('/root/GodWorld/lib/sheets');
(async () => {
  const rows = await getSheetAsObjects('Simulation_Ledger');
  const st = r => String(r.Status || '').trim();
  const ret = rows.filter(r => st(r).toLowerCase() === 'retired');
  const n = v => Number(String(v).replace(/[$,]/g, '')) || 0;
  const emp = r => String(r.EmployerBizId || '').trim();
  const out = {
    at: new Date().toISOString(), total: rows.length, retired: ret.length,
    headersHaveFormer: Object.keys(rows[0]).filter(k => /former|pension|lastpay/i.test(k)),
    byEmp: { biz: ret.filter(r => /^BIZ-/.test(emp(r))).length, self: ret.filter(r => emp(r) === 'SELF_EMPLOYED').length, untracked: ret.filter(r => emp(r) === 'UNTRACKED').length, blank: ret.filter(r => !emp(r)).length },
    incomePos: ret.filter(r => n(r.Income) > 0).map(r => [r.POPID, r.Tier, n(r.Income)]),
    tier34zero: ret.filter(r => n(r.Tier) >= 3 && n(r.Income) === 0).length,
    tier34: ret.filter(r => n(r.Tier) >= 3).length,
    withLine: ret.filter(r => String(r.LifeHistory || '').includes('[Retirement]')).length,
    roleNamesRetirement: ret.filter(r => /^(retired|former|ex-)/i.test(String(r.RoleType || ''))).length,
    nwZero: ret.filter(r => n(r.NetWorth) === 0).length,
    activeWithLine: rows.filter(r => st(r) === 'Active' && String(r.LifeHistory || '').includes('[Retirement]')).map(r => r.POPID),
    rows: ret.map(r => [r.POPID, r.Tier, r.RoleType, emp(r), n(r.Income), n(r.NetWorth), r.CareerStage, r.ClockMode, String(r.LifeHistory || '').includes('[Retirement]')]),
  };
  require('fs').writeFileSync(__dirname + '/counts.json', JSON.stringify(out, null, 1));
  const { rows: _r, ...head } = out; console.log(JSON.stringify(head, null, 1));
})().catch(e => { console.error(String(e.stack || e).slice(0, 400)); process.exit(1); });
