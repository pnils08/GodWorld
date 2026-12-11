// engine.402 bench read (local snapshots only): node check.js <armLabel e.g. b> [weekTwoLabel e.g. c]
// Valdez's row after the mint; the placement the code predicts from the PRE-fire map and his minted NetWorth; the intake status;
// the log line. With a week-two label: from that arm's post map and the WealthLevel on his row, does any other admitted hood
// beat his hood's fit by MIN_SCORE_GAIN (the move's own bar).
const fs = require('fs'), path = require('path');
const { load } = require('./tabdiff.js');
const R = (p) => fs.readFileSync(path.join('/root/gw-e402', p), 'utf8');
const E = new Function('Logger', ['utilities/citizenDerivation.js', 'phase05-citizens/generationalWealthEngine.js', 'phase02-world-state/loadNeighborhoodState.js', 'phase05-citizens/migrationTrackingEngine.js'].map(R).join('\n') +
  '\nreturn { deriveNetWorth_, computeCareerStage_, buildRelocationHoodState_, bestHoodForMoney_, scoreHoodFit_, hoodAdmits_, deriveWealthLevel_, RELOCATION };')({ log() {} });
const objs = t => t.slice(1).map(r => Object.fromEntries(t[0].map((h, i) => [h, r[i]])));
function hoodsFrom(mapTab) {
  const ss = { getSheetByName: (n) => (n === 'Neighborhood_Map' ? { getDataRange: () => ({ getValues: () => mapTab }) } : null) };
  const hoods = E.buildRelocationHoodState_({ summary: {}, ss });
  const bands = {}; objs(mapTab).forEach(r => { bands[r.Neighborhood] = { wealthMin: Number(r.WealthMin) || 0, wealthMax: Number(r.WealthMax) || 0 }; });
  return { hoods, bands, names: Object.keys(hoods).sort() };
}
const arm = process.argv[2], two = process.argv[3];
const sl = objs(load(arm + '-post', 'Simulation_Ledger.json.gz'));
const v = sl.find(r => r.First === 'Leo' && r.Last === 'Valdez');
const adv = objs(load(arm + '-post', 'Advancement_Intake1.json.gz')).find(r => r.First === 'Leo' && r.Last === 'Valdez');
console.log('arm ' + arm + ': intake row ' + (adv ? 'still on the tab, IntakeStatus=' + JSON.stringify(adv.IntakeStatus) : 'cleared'));
if (!v) { console.log('arm ' + arm + ': Leo Valdez NOT on the ledger'); process.exit(0); }
console.log('arm ' + arm + ': ' + v.POPID + ' Income=' + v.Income + ' NetWorth=' + v.NetWorth + ' WealthLevel=' + JSON.stringify(v.WealthLevel) + ' Neighborhood=' + v.Neighborhood + ' Employer=' + v.EmployerBizId + ' Tier=' + v.Tier + ' Clock=' + v.ClockMode + ' BirthYear=' + v.BirthYear + ' Role=' + v.RoleType + ' Edu=' + v.EducationLevel + ' HH=' + JSON.stringify(v.HouseholdId));
const pre = hoodsFrom(load(arm + '-pre', 'Neighborhood_Map.json.gz'));
// the NetWorth the mint placed him at (seed First|Last|POPID, the row's age and role) — the row's own NetWorth has a week's money on it by the snapshot
const seed = v.First + '|' + v.Last + '|' + v.POPID, age = 2042 - Number(v.BirthYear);
const mintNW = E.deriveNetWorth_(seed, age, Number(v.Income), E.computeCareerStage_(seed, age, v.RoleType));
console.log('mint NetWorth ' + mintNW + ' (row after the Cycle ' + v.NetWorth + ')');
const wl = E.deriveWealthLevel_(0, 0, mintNW, 0);
const want = E.bestHoodForMoney_(pre.hoods, pre.names, Number(v.Income), wl, pre.bands, null) || E.bestHoodForMoney_(pre.hoods, pre.names, Number(v.Income), 0, pre.bands, null);
console.log('predicted from the pre-fire map at band ' + wl + ': ' + (want && want.name) + (want ? ' (score ' + want.score.toFixed(3) + ')' : '') + ' → ' + (want && want.name === v.Neighborhood ? 'MATCH' : 'MISMATCH'));
const admitted = pre.names.filter(n => E.hoodAdmits_(pre.bands[n], wl)).map(n => { const f = E.scoreHoodFit_(Number(v.Income), pre.hoods[n]); return n + ' ' + (f ? f.score.toFixed(2) : '-'); });
console.log('admitted at band ' + wl + ': ' + admitted.join(', '));
const log = load(arm + '-post', 'LifeHistory_Log.json.gz').filter(r => r[1] === v.POPID).map(r => r[3] + ': ' + String(r[4]).slice(0, 200));
log.forEach(l => console.log('   log ' + l));
if (two) {
  const v2 = objs(load(two + '-post', 'Simulation_Ledger.json.gz')).find(r => r.POPID === v.POPID);
  const st = hoodsFrom(load(two + '-post', 'Neighborhood_Map.json.gz'));
  const wl2 = Number(v2.WealthLevel) || 0, inc = Number(v2.Income);
  const mine = E.scoreHoodFit_(inc, st.hoods[v2.Neighborhood]);
  const other = E.bestHoodForMoney_(st.hoods, st.names, inc, wl2, st.bands, v2.Neighborhood);
  const bar = mine.score + E.RELOCATION.MIN_SCORE_GAIN;
  console.log('week two (' + two + '): Neighborhood=' + v2.Neighborhood + ' WealthLevel=' + v2.WealthLevel + ' NetWorth=' + v2.NetWorth + ' Income=' + v2.Income + ' MigrationIntent=' + v2.MigrationIntent);
  console.log('   his hood scores ' + mine.score.toFixed(3) + '; best other admitted: ' + (other ? other.name + ' ' + other.score.toFixed(3) : 'none') + '; move bar ' + bar.toFixed(3) + ' → ' + (!other || other.score < bar ? 'NO hood clears the bar (he stays by the rule)' : 'a hood CLEARS the bar'));
}
