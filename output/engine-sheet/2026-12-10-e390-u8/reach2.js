// engine.390 U8, after agy F3.1: every live row an out-of-work adult can draw that speaks of being at work — before and
// after the FIXES. Scopes varied: hood, occupation, season (each value the tab names), undocked on/off, wealth 1/4/9,
// married x children, age 19/26/40/60, the three club flags, transit gate. Work = utilities/workLines.js's two rules,
// an act:shift tag, or the word list below.
const fs = require('fs'), path = require('path');
const K = require('./lines.js');
const WL = new Function(fs.readFileSync('/root/GodWorld-e390/utilities/workLines.js', 'utf8') + ';return { isWorkLifeLine_, isWorkplaceLine_ };')();
const WORDS = /\b(at work|to work|from work|lunch break|the office|on shift|clocked|coworker|co-worker|boss|payday|paycheck)\b/i;
const live = JSON.parse(fs.readFileSync(path.join(__dirname, 'ecl-live.json'), 'utf8'));
const SKIP = /^(civicRole|lifeEvent|casino|scandal)\./;
function sweep(tab) {
  const L = K.loadTab(tab), hoods = new Set(), occs = new Set(), seasons = new Set();
  for (const pk in L.lines) for (const e of L.lines[pk]) for (const t of (e.conditions || [])) { if (t.f === 'hood') hoods.add(t.v); if (t.f === 'occupation') occs.add(t.v); if (t.f === 'season') seasons.add(t.v); }
  const hit = new Set(), ls = { working: 'unemployed', band: 'adult', isMinor: false, statusNorm: 'unemployed' };
  for (const pk in L.lines) { if (SKIP.test(pk)) continue; for (const e of L.lines[pk]) {
    const work = WL.isWorkLifeLine_(e.text) || WL.isWorkplaceLine_(e.text) || WORDS.test(e.text) || e.tags.indexOf('act:shift') >= 0;
    if (!work || !K.isEventEligible_(ls, K.eventClassFromTags_(e.tags))) continue;
    let reached = false;
    outer: for (const hood of ['', ...hoods]) for (const occupation of ['', ...occs]) for (const season of ['', ...seasons]) for (const undocked of [false, true])
      for (const wealth of [1, 4, 9]) for (const [married, children] of [[false, 0], [true, 2]]) for (const age of [19, 26, 40, 60]) for (const flag of [false, true]) {
        const band = age >= 60 ? 'senior' : (age < 25 ? 'youngAdult' : 'adult');
        const sc = { lifestate: 'unemployed', employerclass: 'none', employer: '', clock: 'engine', hood, occupation, season, undocked, undockedpilot: false, wealth, married, children, age, band, ageband: age >= 60 ? 'senior' : 'adult',
          retired: false, tier: 4, heritage: 'none', fame: 0, culdomain: '', displacement: 0, warmth: 50, drive: 50, fandom: 50, outabout: 50,
          transitdisrupted: flag, clubwon: flag, clubplayed: flag, asplayed: flag, oaksplayed: flag, asseason: flag, asstreak: flag ? 5 : 0, oaksstreak: flag ? 5 : 0 };
        if (K.evalContentConditions_(e.conditions, sc)) { reached = true; break outer; }
      }
    if (reached) hit.add(pk + ' | ' + e.text);
  } }
  return hit;
}
const before = sweep(live), after = sweep(K.applyFixes(live));
console.log('BEFORE the fixes: ' + before.size); [...before].forEach(x => console.log('  ' + x));
console.log('AFTER the fixes: ' + after.size); [...after].forEach(x => console.log('  ' + x));
