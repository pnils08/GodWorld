// engine.389 Task 1 harness check: run D3+D4 in the harness on the cut3 bench's pre-C120 ledger and compare with what
// the real bench fire wrote (post120). Read-only.
const fs = require('fs'), path = require('path'), vm = require('vm');
const S = '../2026-12-08-e369-cut3-bench/snaps/';
const pre = JSON.parse(fs.readFileSync(S + 'pre120/Simulation_Ledger.json')), post = JSON.parse(fs.readFileSync(S + 'post120/Simulation_Ledger.json'));
const econ = JSON.parse(fs.readFileSync('snap389/Economic_Parameters.json')), B = JSON.parse(fs.readFileSync('snap389/Business_Ledger.json'));
const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
vm.createContext(sb);
for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js']) vm.runInContext(fs.readFileSync('/root/GodWorld/' + f, 'utf8'), sb, { filename: f });
const H = pre[0], iI = H.indexOf('Income'), rows = pre.slice(1).map(r => r.slice());
const ctx = { ledger: { headers: H, rows }, ss: { getSheetByName: n => n === 'Business_Ledger' ? { getDataRange: () => ({ getValues: () => B }) } : null } };
const d3 = sb.applyTrackedEmployerFloor_(ctx), d4 = sb.applyUntrackedJobReference_(ctx);
console.log('harness D3', JSON.stringify(d3), 'D4', JSON.stringify(d4));
const postBy = {}; post.slice(1).forEach(r => postBy[r[0]] = r);
let simMoved = 0, realMoved = 0, agree = 0;
rows.forEach((r, k) => { const before = Number(pre[k + 1][iI]) || 0, sim = Number(r[iI]) || 0, real = Number((postBy[r[0]] || [])[post[0].indexOf('Income')]) || 0;
  if (sim !== before) simMoved++; if (real !== before) realMoved++; if (sim !== before && real === sim) agree++;
  if (sim !== before && real !== sim && simMoved <= 12) console.log('  sim raises', r[0], r[H.indexOf('RoleType')], r[H.indexOf('EmployerBizId')], before, '→ sim', sim, '| real', real); });
console.log('rows the harness floors move', simMoved, '| rows whose Income changed in the real fire', realMoved, '| harness move matched by the real fire', agree);
for (const p of ['POP-00711', 'POP-00340', 'POP-00359']) { const r = pre.find(x => x[0] === p), r2 = JSON.parse(fs.readFileSync('snap389/Simulation_Ledger.json')).find(x => x[0] === p);
  const diff = H.map((h, i) => (String(r[i]) !== String(r2[i]) && h !== 'LifeHistory') ? h + ':' + String(r[i]).slice(0, 40) + '≠' + String(r2[i]).slice(0, 40) : null).filter(Boolean);
  console.log(p, 'price pre120', sb.jobReferencePay_(r[H.indexOf('RoleType')], r[H.indexOf('SkillTags')], r[H.indexOf('CareerStage')], p, sb.payProfileFromRow_(H, r, null)), 'field', sb.roleFieldOf_(r[H.indexOf('RoleType')]), '| diffs vs snap389', diff.join('; ')); }
