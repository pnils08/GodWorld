// engine.389 hold: the 37 POPIDs (G-EC56, the restaged rows the next fire's floors raise) and what D3/D4 write on the live
// ledger (snap389) with the candidate tree (ENGINE_ROOT, default /root/gw-e389-hold) and payFloorHold set to them. Read-only.
const fs = require('fs'), vm = require('vm'), ROOT = process.env.ENGINE_ROOT || '/root/gw-e389-hold';
const L = JSON.parse(fs.readFileSync('snap389/Simulation_Ledger.json')), econ = JSON.parse(fs.readFileSync('snap389/Economic_Parameters.json')), B = JSON.parse(fs.readFileSync('snap389/Business_Ledger.json'));
const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
vm.createContext(sb);
for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js']) vm.runInContext(fs.readFileSync(ROOT + '/' + f, 'utf8'), sb, { filename: f });
const held = require('./c120floors.json').filter(m => m.restaged).map(m => m.pop).sort();
const cell = held.join(',');
const H = L[0], iI = H.indexOf('Income'), rows = L.slice(1).map(r => r.slice());
const ctx = { config: { payFloorHold: cell }, ledger: { headers: H, rows }, ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => B }) } : null } };
const hold = sb.payFloorHold_(ctx), d3 = sb.applyTrackedEmployerFloor_(ctx, hold), d4 = sb.applyUntrackedJobReference_(ctx, hold);
const moved = rows.map((r, k) => [r[0], Number(L[k + 1][iI]) || 0, Number(r[iI]) || 0]).filter(x => x[1] !== x[2]);
console.log('held', held.length, '| D3', JSON.stringify(d3), '| D4', JSON.stringify(d4));
console.log('moves with the hold', moved.length, '| any held row moved:', moved.filter(m => hold[m[0]]).length);
moved.forEach(m => console.log('  ', m[0], m[1], '→', m[2]));
fs.writeFileSync('holdcell.txt', cell + '\n');
console.log('cell', cell.length, 'chars');
