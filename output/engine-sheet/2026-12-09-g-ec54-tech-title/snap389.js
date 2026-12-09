// engine.389 Task 1 read-only: snap389shot the live tabs that feed jobReferencePay_ / sectorCategory_. Writes only into ./snap/.
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => {
  console.log('sheet', process.env.GODWORLD_SHEET_ID);
  for (const t of ['Simulation_Ledger', 'Generic_Citizens', 'Business_Ledger', 'Economic_Parameters']) {
    const d = await getSheetData(t);
    fs.writeFileSync(path.join(__dirname, 'snap389', t + '.json'), JSON.stringify(d));
    console.log(t, d.length - 1, 'rows', JSON.stringify(d[0]).slice(0, 300));
  }
})().catch(e => { console.error(e); process.exit(1); });
