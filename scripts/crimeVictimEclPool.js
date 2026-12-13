'use strict';
/**
 * engine.398 — the crime victim lines for Event_Content_Ledger (the 24 lines approved word for word 2026-12-13; agy draft
 * output/antigravity/2026-12-13-draft-e398-victim-lines.md; plan docs/plans/2026-12-13-crime-has-victims.md §The approved
 * lines). Copied from the plan's tables, never retyped.
 *
 * Pools `crime.victim.property`, `crime.victim.violent`, `crime.victim.disorder`, drawn only by the victim pass
 * (phase05-citizens/crimeVictimEngine.js crimeVictimLine_), never by the event generator (it skips `crime.victim.*`).
 * The tag in front of the line ([Setback], [Crime-Hurt], [Friction]) and the [Money] line are written by the pass; a row
 * is the sentence only. The three lines that assume a job carry ECL Conditions (plan Design 3): property 1 and violent 4
 * `lifestate=working`; disorder 5 (coworkers) `employerclass=biz|untracked`.
 *
 *   node scripts/crimeVictimEclPool.js                                # validate + print
 *   node scripts/undockedEclPoolApply.js --pool crimeVictim           # dry-run vs the tab
 *   node scripts/undockedEclPoolApply.js --pool crimeVictim --apply   # append missing — after PROD carries source:crimeVictim
 */
const U = require('./undockedEclPool');
const HDR = U.HDR;
const SOURCE = 'source:crimeVictim';
const LINES = {
  'crime.victim.property': [
    "came out of work to a cut lock on the rack and walked home carrying their bike helmet",
    "had their phone lifted near the train doors and borrowed a clerk's line at the station to call home",
    "watched a neighbor's porch recording of their package being taken and locked the side gate twice before bed",
    "came back to a broken car window and an empty trunk, then called a glass shop from the curb",
    "turned back to their patio table to find their coat stolen and shivered all the way through the ride home",
    "had a satchel snatched off their shoulder near the crosswalk and stood under a streetlight giving an officer the details",
    "found the shed door open and their lawn gear gone, then spent the afternoon fitting a heavier bolt",
    "felt a tug at their coat on the bus stairs and called their bank from the stop to freeze their cards"
  ],
  'crime.victim.violent': [
    "got shoved against a storefront in a scuffle and spent the evening icing a sore wrist after a clinic check",
    "got knocked down on the station stairs in a confrontation and rested a bruised hip at home after urgent care",
    "took a stray elbow outside a late show, had a cut lip checked, and still felt shaken at breakfast",
    "got pushed into a supply counter closing up work and took an ice pack home after the nurse cleared them",
    "took a hard shove near their front gate, got their bruised ribs checked at a clinic, and went straight home",
    "twisted an ankle pulling back from a lunge at the corner and came home from urgent care in a brace",
    "got slammed against a bus rail in an altercation, had a sore shoulder wrapped, and asked a friend for a ride",
    "stumbled against a parked fender in a late-night tussle, had medics check a bruised jaw, and went home shaken"
  ],
  'crime.victim.disorder': [
    "stood inside behind the chain while someone shouted on the landing and waited an hour after it cleared to sleep",
    "listened to a loud fight break out below their window and made tea long after the voices finally moved on",
    "heard glass shatter two doors down at midnight and stepped out at dawn to sweep stray shards off the sidewalk",
    "sat up while a restless crowd lingered on the corner for hours and only closed the blinds once the street emptied",
    "locked the work door early when a shouting match hit the curb and waited inside with coworkers until it cleared",
    "crossed to the far side of the bus shelter when a rowdy group blocked the bench and caught the next ride",
    "waited inside the cafe while a loud argument flared on the sidewalk and walked home by a quieter street",
    "heard someone pound on the lobby door before dawn and sat at the kitchen table with the radio low until light"
  ],
};
// who a line fits, by its place in its pool (1-based, the plan's numbering) -> the tab's Conditions cell
const CONDITIONS = {
  'crime.victim.property': { 1: 'lifestate=working' },
  'crime.victim.violent': { 4: 'lifestate=working' },
  'crime.victim.disorder': { 5: 'employerclass=biz|untracked' },
};
const ROWS = [];
Object.keys(LINES).forEach(function (key) {
  LINES[key].forEach(function (text, i) {
    ROWS.push({ Kind: 'line', PoolKey: key, Slot: '', Text: text, Weight: '1', Conditions: CONDITIONS[key][i + 1] || '',
      Tags: SOURCE + ',ecl:kind:' + key.split('.')[2], Grain: 'citizen', Active: 'yes' });
  });
});
// the words a line must not carry: deadBranchScan's life verbs, and the fourth wall (casinoEclPool.js)
const BANNED = /divorc|married|wedding|funeral|\bdied\b|born|videogame|video game|commander|mcp__|openrouter/i;
const COND_OK = { 'lifestate=working': 1, 'employerclass=biz|untracked': 1 };

function validateRows(rows) {
  const errors = [];
  const list = rows || ROWS;
  list.forEach(function (r, i) {
    if (r.Kind !== 'line') errors.push(i + ': Kind');
    if (!LINES[r.PoolKey]) errors.push(i + ': PoolKey ' + r.PoolKey);
    if (!r.Text) errors.push(i + ': empty Text');
    if (String(r.Text).indexOf('$') >= 0) errors.push(i + ': $ never draws');
    if (/[{}]/.test(String(r.Text))) errors.push(i + ': no brace tokens');
    if (BANNED.test(r.Text)) errors.push(i + ': banned word');
    if (U.firstTag(r.Tags) !== SOURCE) errors.push(i + ': first tag');
    if (r.Tags !== SOURCE + ',ecl:kind:' + String(r.PoolKey).split('.')[2]) errors.push(i + ': Tags');
    if (r.Conditions && !COND_OK[r.Conditions]) errors.push(i + ': Conditions ' + r.Conditions);
    const pos = LINES[r.PoolKey] ? LINES[r.PoolKey].indexOf(r.Text) : -1;
    if (pos < 0) errors.push(i + ': text not one of the approved lines');
    else if ((CONDITIONS[r.PoolKey][pos + 1] || '') !== String(r.Conditions || '')) errors.push(i + ': Conditions do not match the line');
  });
  return { valid: !errors.length, ok: !errors.length, errors: errors, count: list.length };
}
function toSheetValues(rows) {
  return (rows || ROWS).map(function (r) { return HDR.map(function (h) { return r[h] == null ? '' : r[h]; }); });
}

module.exports = { HDR, ROWS, LINES, CONDITIONS, SOURCE, validateRows, toSheetValues, firstTag: U.firstTag };

if (require.main === module) {
  const v = validateRows(ROWS);
  ROWS.forEach(function (r) { console.log('[' + r.PoolKey + '] ' + (r.Conditions ? '(' + r.Conditions + ') ' : '') + r.Text); });
  console.log(v.ok ? 'OK ' + v.count + ' rows' : 'ERRORS\n  ' + v.errors.join('\n  '));
  if (!v.ok) process.exit(1);
}
