// engine.389 Task 1 side read: what the next fire's floors (D3, D4) write on the live ledger as it stands (snap389,
// C119 + research-build's 12-08 stage edits). Tags the 60 rows moved CareerStage retired → senior on 12-08. Read-only.
const fs = require('fs'), vm = require('vm');
const L = JSON.parse(fs.readFileSync('snap389/Simulation_Ledger.json')), econ = JSON.parse(fs.readFileSync('snap389/Economic_Parameters.json')), B = JSON.parse(fs.readFileSync('snap389/Business_Ledger.json'));
const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
vm.createContext(sb);
for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js']) vm.runInContext(fs.readFileSync('/root/GodWorld/' + f, 'utf8'), sb, { filename: f });
const restaged = new Set(require('/root/GodWorld/output/research-build/2026-12-08-stale-retired/plan.json').plan.filter(x => x.to === 'senior').map(x => x.pop));
const H = L[0], ix = n => H.indexOf(n), rows = L.slice(1).map(r => r.slice());
const ctx = { ledger: { headers: H, rows }, ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => B }) } : null } };
console.log('D3', JSON.stringify(sb.applyTrackedEmployerFloor_(ctx)), 'D4', JSON.stringify(sb.applyUntrackedJobReference_(ctx)));
const bizName = {}; B.slice(1).forEach(r => bizName[r[0]] = r[1]);
const moves = []; rows.forEach((r, k) => { const a = Number(L[k + 1][ix('Income')]) || 0, b = Number(r[ix('Income')]) || 0; if (a !== b) moves.push({ pop: r[0], name: r[ix('First')] + ' ' + r[ix('Last')], title: r[ix('RoleType')], emp: r[ix('EmployerBizId')], empName: bizName[r[ix('EmployerBizId')]] || '', from: a, to: b, restaged: restaged.has(r[0]), field: sb.roleFieldOf_(r[ix('RoleType')]), tags: r[ix('SkillTags')] }); });
moves.sort((x, y) => (y.to - y.from) - (x.to - x.from));
fs.writeFileSync('c120floors.json', JSON.stringify(moves, null, 1));
console.log('moves', moves.length, '| of them restaged 12-08', moves.filter(m => m.restaged).length, '| restaged rows', restaged.size);
console.log('restaged with Income 0 (D2 fill):', L.slice(1).filter(r => restaged.has(r[0]) && !(Number(r[ix('Income')]) > 0)).map(r => r[0]).join(' ') || 'none');
moves.forEach(m => console.log((m.restaged ? 'R ' : '  ') + [m.pop, m.name, m.title, m.emp + (m.empName ? ' ' + m.empName : ''), m.field, m.from + ' → ' + m.to, '+' + (m.to - m.from)].join(' | ')));
