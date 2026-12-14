// engine.394 Task 4 offline proof: run setupFeedSheet_ (main vs branch) against a stand-in sheet carrying the live
// Oakland_Sports_Feed header row; record every header note it writes. No sheet, no network.
const fs = require('fs'), vm = require('vm'), cp = require('child_process');
const headers = Object.keys(JSON.parse(fs.readFileSync('/root/GodWorld/output/beats/Oakland_Sports_Feed.jsonl', 'utf8').split('\n')[0]));
function run(src) {
  const notes = {};
  const range = (r, c, nr, nc) => ({
    getValues: () => [headers.slice(0, nc || headers.length).concat(Array(Math.max(0, (nc || 0) - headers.length)).fill(''))],
    setValue() {}, setNote(n) { if (r === 1) notes[headers[c - 1]] = n; }, setDataValidation() {}, clearDataValidations() {},
    setBackground() {}, setFontColor() {}, setFontWeight() {}, setWrap() {}, setNumberFormat() {}, setFontStyle() {}, setHorizontalAlignment() {},
  });
  const sheet = { getLastRow: () => 400, getMaxRows: () => 500, getMaxColumns: () => headers.length, getLastColumn: () => headers.length,
    insertColumnsAfter() {}, getRange: (r, c, nr, nc) => range(r, c, nr, nc), setFrozenRows() {}, setColumnWidth() {}, autoResizeColumn() {} };
  const dv = { requireValueInList() { return dv; }, setAllowInvalid() { return dv; }, setHelpText() { return dv; }, build() { return {}; } };
  const ctx = { SpreadsheetApp: { newDataValidation: () => dv, getUi: () => ({ alert() {} }) }, Logger: { log() {} }, console };
  vm.createContext(ctx); vm.runInContext(src, ctx);
  ctx.setupFeedSheet_(sheet, 'Oakland', ['Oaks', "A's"], ['Downtown']);
  return notes;
}
const before = run(cp.execSync('git show main:utilities/setupSportsFeedValidation.js', { encoding: 'utf8' }));
const after = run(fs.readFileSync('utilities/setupSportsFeedValidation.js', 'utf8'));
console.log('live headers', headers.length, '| notes written: main', Object.keys(before).length, 'branch', Object.keys(after).length);
for (const h of headers) if (before[h] !== after[h]) console.log('\n## ' + h + '\n- was: ' + (before[h] || '(none)').replace(/\n/g, ' ') + '\n+ now: ' + (after[h] || '(none)').replace(/\n/g, ' '));
const same = headers.filter(h => before[h] === after[h]).length; console.log('\nunchanged notes:', same);
