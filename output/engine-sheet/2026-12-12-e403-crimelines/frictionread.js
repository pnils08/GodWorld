// engine.403 Friction-tint bench read: C120 pressure lines per arm by cause text, the hood lines by hood, the ordinary hood lines, and whether the arms started equal.
const { load, cmp } = require('./tabdiff.js');
const T = {
  hood: require('/root/GodWorld/utilities/citizenDialMap.js').PRESSURE_TEXT_RETIRED ? (function () { var M = require('/root/GodWorld-e403crimelines/utilities/citizenDialMap.js'); var o = new Set(); for (var i = 0; i < 400; i++) o.add(M.pressureText_('hood', i)); return Array.from(o); })() : [],
  retiredRentLines: ['heard the rent talk on the block turn sharp', 'the for-rent signs outnumbered the welcome mats this month'],
  rent: ['rent took the biggest bite of the month again', 'did the math on the rent twice and it came out the same', 'the lease renewal letter sat on the table for three days'],
  debt: ['the card statement was the first thing read and the last thing forgotten', 'paid the minimum and looked away', 'borrowed against next month to close this one'],
  unemployed: ['another week of applications and no callback', 'checked the listings before coffee, nothing new', 'told a neighbor the job search was going fine'],
  overwork: ['worked through another weekend and called it fine', 'could not switch off, even at the table', 'the third late night this week, and the ceiling again at four']
};
const [a, b] = (process.argv[2] || 'j,k').split(',');
for (const arm of [a]) {
  const t = load(arm + '120-post', 'LifeHistory_Log.json.gz'); const h = t[0]; const o = (r) => Object.fromEntries(h.map((k, i) => [k, r[i]]));
  const rows = t.slice(1).map(o).filter((r) => String(r.Cycle) === '120');
  const by = {}; Object.keys(T).forEach((c) => { by[c] = rows.filter((r) => T[c].includes(String(r.EventText))).length; });
  const hoods = {}; rows.filter((r) => T.hood.includes(String(r.EventText))).forEach((r) => { hoods[r.Neighborhood] = (hoods[r.Neighborhood] || 0) + 1; });
  const ord = rows.filter((r) => /^Neighborhood-Outabout-(Up|Down)-S$/.test(String(r.EventTag))).length;
  const ee = load(arm + '120-post', 'Engine_Errors.json.gz');
  console.log('arm ' + arm + ': C120 life rows ' + rows.length + '; pressure lines ' + JSON.stringify(by) + '; hood lines by hood ' + JSON.stringify(hoods) + '; ordinary neighborhood lines ' + ord + '; Engine_Errors rows ' + (ee.length - 1));
}
