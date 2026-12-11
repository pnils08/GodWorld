// read-only: StatusStartCycle and line tags on the live Retired rows
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => { const L = await getSheetData('Simulation_Ledger'); const H = L[0], i = n => H.indexOf(n);
  const out = {}; for (const r of L.slice(1)) { if (String(r[i('Status')]).trim().toLowerCase() !== 'retired') continue;
    const k = String(r[i('StatusStartCycle')]); out[k] = (out[k] || []).concat(r[i('POPID')]); }
  console.log(JSON.stringify(out));
  const r196 = L.find(r => r[i('POPID')] === 'POP-00196'); console.log((String(r196[i('LifeHistory')]).match(/.*Retire.*/gi) || []).slice(0, 3));
})();
