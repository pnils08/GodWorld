// civic.51 second candidate (c54c4081d): the motions run against the control run, fire by fire. Reads snap-m13-*.json and log-m13-*.txt.
//   node output/engine-sheet/2026-11-30-c51m/compare3.js
const fs = require('fs'), path = require('path');
const rd = l => JSON.parse(fs.readFileSync(path.join(__dirname, 'snap-m13-' + l + '.json'), 'utf8'));
const lg = l => { try { return fs.readFileSync(path.join(__dirname, 'log-m13-' + l + '.txt'), 'utf8').split('\n'); } catch (_) { return null; } };
const TARGET = { Rockridge: 'event passed', Glenview: 'park failed', Dimond: 'shopping lapsed', Laurel: 'school passed', Fruitvale: 'clinic passed' };
const f3 = n => (n >= 0 ? '+' : '') + n.toFixed(3);
for (const i of ['before', 1, 2, 3, 4]) {
  const m = rd('motions-' + i), c = rd('control-' + i);
  const tm = m.treasury.length ? Number(m.treasury[m.treasury.length - 1].BalanceAfter) : NaN, tc = c.treasury.length ? Number(c.treasury[c.treasury.length - 1].BalanceAfter) : NaN;
  console.log('== ' + (i === 'before' ? 'start' : 'after fire ' + i) + ' — C' + m.cycle + ' / C' + c.cycle + ' | Engine_Errors ' + m.engineErrors + ' / ' + c.engineErrors + ' | treasury motions − control ' + (tm - tc));
  const cols = Object.keys(c.hoods[Object.keys(c.hoods)[0]]);
  let others = 0, worst = {};
  for (const h of Object.keys(c.hoods)) {
    const d = {}; cols.forEach(k => { d[k] = m.hoods[h][k] - c.hoods[h][k]; });
    const dd = { SchoolQualityIndex: m.demo[h].SchoolQualityIndex - c.demo[h].SchoolQualityIndex, Funding: m.demo[h].Funding - c.demo[h].Funding, Sick: m.demo[h].Sick - c.demo[h].Sick };
    if (TARGET[h]) console.log('  ' + (h + ' (' + TARGET[h] + ')').padEnd(30) + cols.map(k => k.slice(0, 9) + ' ' + f3(d[k])).join(' | ') + ' | school ' + f3(dd.SchoolQualityIndex) + ' funding ' + dd.Funding + ' sick ' + dd.Sick);
    else { const any = cols.some(k => Math.abs(d[k]) > 1e-9) || dd.Sick !== 0 || dd.Funding !== 0 || Math.abs(dd.SchoolQualityIndex) > 1e-9; if (any) others++; cols.concat(['Sick']).forEach(k => { const v = Math.abs(k === 'Sick' ? dd.Sick : d[k]); if (!(worst[k] >= v)) worst[k] = v; }); }
  }
  console.log('  the other 17 hoods: ' + others + ' differ' + (others ? ' — largest ' + Object.keys(worst).map(k => k.slice(0, 9) + ' ' + worst[k].toFixed(3)).join(', ') : ''));
  const old = id => { const a = m.tracker.find(r => r.InitiativeID === id) || {}, b = c.tracker.find(r => r.InitiativeID === id) || {}; return Object.keys(b).every(k => k === 'LastUpdated' || String(a[k]) === String(b[k])); };
  const oldIds = c.tracker.map(r => r.InitiativeID).filter(Boolean);
  console.log('  the ' + oldIds.length + ' old rows: ' + (oldIds.every(old) ? 'identical' : 'DIFFER ' + oldIds.filter(id => !old(id)).join(',')) + ' | approvals ' + (JSON.stringify(m.offices) === JSON.stringify(c.offices) ? 'identical' : 'differ: ' + m.offices.filter((x, k) => x !== c.offices[k]).join(', ') + ' vs ' + c.offices.filter((x, k) => x !== m.offices[k]).join(', ')));
  if (i !== 'before') {
    const a = lg('motions-' + i), b = lg('control-' + i);
    if (!a || !b) console.log('  run log: not kept for this fire');
    else {
      // the first line the two fires' logs part on that is not a motion's own line or a timing line
      const skip = l => /motion|INIT-90|civic\.51 config|Fruitvale Clinic|initiative → \d+ hood|\bms\b|totalMs|elapsed|\d+ s\b|checkpoint|resum|^source: Engine_Run_Log|^Execution started|^\s*$/i.test(l);
      const A = a.filter(l => !skip(l)), B = b.filter(l => !skip(l));
      let k = 0; while (k < A.length && k < B.length && A[k] === B[k]) k++;
      console.log('  run log (' + a.length + ' / ' + b.length + ' lines): ' + (k >= A.length && k >= B.length ? 'the same line for line apart from the motions\' own' : 'same for ' + k + ' lines, then\n     motions: ' + String(A[k]).slice(0, 230) + '\n     control: ' + String(B[k]).slice(0, 230)));
    }
  }
}
