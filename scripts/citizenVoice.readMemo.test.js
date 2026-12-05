'use strict';
// infrastructure.21 (agy 2026-12-04 B2): the run's read memo must answer a read-back after a write with the written
// value — ensurePagePointer_ writes a citizen's page pointer to Simulation_Ledger and reads it back to verify; the memo
// served the copy from before the write and 29 C117–C118 interview answers were thrown away. Stubs only; no sheet.
const assert = require('assert');
const sheets = require('/root/GodWorld/lib/sheets');
let cell = '', reads = 0;
sheets.getRawSheetData = async () => { reads++; return [['POPID', 'SM'], ['POP-1', cell]]; };
sheets.getSheetAsObjects = async () => [];
sheets.updateRange = async (a1, v) => { cell = v[0][0]; };
sheets.appendRows = async () => {};
const keepUpdate = sheets.updateRange;
const cv = require('./citizenVoice');
(async () => {
  const r = await cv.withReadMemo(async () => {
    const a = await sheets.getRawSheetData('Simulation_Ledger');
    await sheets.getRawSheetData('Simulation_Ledger');
    assert.strictEqual(reads, 1, 'a tab is read once while nothing writes it');
    await sheets.updateRange('Simulation_Ledger!AW2', [['cp-POP-1']]);
    const back = await sheets.getRawSheetData('Simulation_Ledger');
    assert.strictEqual(back[1][1], 'cp-POP-1', 'the read-back after a write sees the write');
    await sheets.appendRows('Reflection_Intake', [[1]]);
    await sheets.getRawSheetData('Simulation_Ledger');
    assert.strictEqual(reads, 2, 'a write to another tab keeps this tab memoized');
    return a[1][1];
  });
  assert.strictEqual(r, '');
  assert.strictEqual(sheets.updateRange, keepUpdate, 'the write functions are restored after the memo');
  console.log('citizenVoice.readMemo.test.js: PASS');
})().catch((e) => { console.error(e); process.exit(1); });
