// engine.295 bench read (local, read-only, from the full snapshots): the owner, the club row, the log rows, the line, the district.
const { load } = require('./tabdiff.js');
const arms = ['1', '2', '3', '4'];
const tab = (l, t) => load(l, t + '.json.gz');
const rowsOf = (v, col, val) => { const h = v[0].map(String), i = h.indexOf(col); return v.slice(1).filter(r => String(r[i]) === val).map(r => Object.fromEntries(h.map((k, j) => [k, r[j]]))); };
for (const a of arms) {
  for (const ph of ['pre', 'post']) {
    const l = a + '-' + ph; const sl = tab(l, 'Simulation_Ledger'); if (!sl) { console.log(l + ': no snapshot'); continue; }
    const v = rowsOf(sl, 'POPID', 'POP-00789')[0];
    const o = rowsOf(tab(l, 'Business_Ledger'), 'BIZ_ID', 'BIZ-00074')[0], as = rowsOf(tab(l, 'Business_Ledger'), 'BIZ_ID', 'BIZ-00005')[0];
    const hl = rowsOf(tab(l, 'Heritage_Ledger') || [[]], 'LineageId', 'LIN-00005')[0] || {};
    console.log(l + ' Varek NW ' + v.NetWorth + ' debt ' + v.DebtLevel + ' WL ' + v.WealthLevel + ' income ' + v.Income + ' | Oaks rev ' + o.Annual_Revenue + ' growth ' + o.Growth_Rate + ' | A\'s rev ' + as.Annual_Revenue + ' growth ' + as.Growth_Rate + ' | line NW ' + hl.TotalNetWorth + ' score ' + hl.HeritageScore + ' tier ' + (hl.Tier || hl.HeritageTier));
    if (ph === 'post') {
      console.log('   Oaks Factors: ' + o.Factors); console.log('   A\'s Factors: ' + as.Factors);
      const lh = tab(l, 'LifeHistory_Log'); const h = lh[0].map(String);
      lh.slice(1).filter(r => /Business-(Gain|Loss)/.test(r.join('|')) && r.join('|').includes('POP-00789') && String(r[r.length - 1]) === '120' || (/Business-(Gain|Loss)/.test(r.join('|')) && r.includes(120) && r.includes('POP-00789'))).forEach(r => console.log('   LOG ' + JSON.stringify(r.slice(1))));
      const all = lh.slice(1).filter(r => /Business-(Gain|Loss)/.test(String(r[3])) && Number(r[6]) === 120);
      console.log('   Business-Gain/Loss rows C120: ' + all.length + ' (loss ' + all.filter(r => r[3] === 'Business-Loss').length + ')');
      const ee = tab(l, 'Engine_Errors'), eePre = tab(a + '-pre', 'Engine_Errors');
      console.log('   Engine_Errors ' + (eePre.length - 1) + ' -> ' + (ee.length - 1));
      const nm = rowsOf(tab(l, 'Neighborhood_Map'), 'Neighborhood', 'Baylight District')[0];
      if (nm) console.log('   Baylight map: ' + JSON.stringify(Object.fromEntries(Object.entries(nm).filter(([k]) => /Retail|Sentiment|Momentum|Business|Street|Event|Crime/i.test(k)))).slice(0, 600));
    }
  }
}
