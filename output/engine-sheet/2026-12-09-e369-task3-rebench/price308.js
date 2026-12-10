require('/root/GodWorld/lib/env');
process.env.GODWORLD_SHEET_ID = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
const fs = require('fs'), path = require('path'), vm = require('vm');
const W = '/root/GodWorld-e369t3', B = '/root/GodWorld/output/engine-sheet/2026-12-09-e369-task3-rebench/snaps/';
const { getSheetData } = require('/root/GodWorld/lib/sheets');
(async () => {
  const econ = await getSheetData('Economic_Parameters');
  const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
  vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js', 'phase04-events/generationalEventsEngine.js', 'phase05-citizens/runCareerEngine.js'])
    vm.runInContext(fs.readFileSync(path.join(W, f), 'utf8'), sb, { filename: f });
  for (const l of ['post120', 'post121']) {
    const L = JSON.parse(fs.readFileSync(B + l + '/Simulation_Ledger.json')); const H = L[0]; const row = L.find(r => r[0] === 'POP-00308');
    const prof = sb.payProfileFromRow_(H, row, null);
    console.log(l, 'profile', JSON.stringify(prof), 'field', sb.roleFieldOf_('Elder Tech Liaison'), 'sector', sb.roleSectorCategory_('Elder Tech Liaison'));
    console.log(' ref senior', sb.jobReferencePay_('Elder Tech Liaison', row[H.indexOf('SkillTags')], 'senior', 'POP-00308', prof),
      '| ref via econKey', sb.jobReferencePay_(row[H.indexOf('EconomicProfileKey')], row[H.indexOf('SkillTags')], 'senior', 'POP-00308', prof),
      '| ref Retired title', sb.jobReferencePay_('Retired Elder Tech Liaison', row[H.indexOf('SkillTags')], 'senior', 'POP-00308', prof));
  }
  const pay = sb.jobPayTable_(); console.log('sectorCategory_', sb.sectorCategory_('Elder Tech Liaison', true), JSON.stringify(pay.byCat[sb.sectorCategory_('Elder Tech Liaison', true)])); console.log('band EAPS', JSON.stringify(pay.byRole['elder abuse prevention specialist']), 'byCat keys', Object.keys(pay.byCat).length);
})().catch(e => { console.error(e); process.exit(1); });
