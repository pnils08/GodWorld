// verify grok's e388/e389 claims: roleFieldOf_ on main vs e389 for the named titles. Read-only.
const fs = require('fs'), vm = require('vm');
const econ = JSON.parse(fs.readFileSync('snap389/Economic_Parameters.json'));
function eng(root) { const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) }; vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js']) vm.runInContext(fs.readFileSync(root + '/' + f, 'utf8'), sb, { filename: f }); return sb; }
const M = eng('/root/GodWorld'), E = eng('/root/GodWorld-e389b');
for (const t of ['BART Train Conductor', 'Chief Medical Officer', 'Superintendent of Schools', 'Managing Partner, Coastline Construction', 'Retired Records Clerk', 'Retired Public Safety', 'Retired Owner, Claremont Table', 'Retired Construction Engineering Trainee', 'Retired Hospital Orderly', 'Retired School Principal', 'Former Records Clerk'])
  console.log(t.padEnd(42), 'main:', String(M.roleFieldOf_(t)).padEnd(26), 'e389:', E.roleFieldOf_(t));
