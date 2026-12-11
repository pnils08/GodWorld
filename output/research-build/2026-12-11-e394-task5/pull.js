require('/root/GodWorld/lib/env');
const S = require('/root/GodWorld/lib/sheets');
const fs = require('fs');
(async () => {
  for (const t of ['As_Roster','Oaks_Roster','As_Player_Data','Oaks_Player_Data','Oakland_Sports_Feed']) {
    try { const d = await S.getSheetData(t); fs.writeFileSync(t+'.json', JSON.stringify(d)); console.log(t, d.length, 'rows; header:', JSON.stringify(d[0]).slice(0,600)); }
    catch (e) { console.log(t, 'ERR', e.message); }
  }
})();
