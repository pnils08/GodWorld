'use strict';
/**
 * engine.373 — the casino's lines for Event_Content_Ledger (builder 2026-12-01: "may be able to use the ECL to have
 * variables in the events").
 *
 * Pools `casino.bet`, `casino.win`, `casino.loss`, `casino.void`, drawn only by the casino
 * (phase05-citizens/casinoLedgerEngine.js casinoEclText_), never by the event generator (it skips `casino.*`).
 * Brace tokens filled by the casino after the pick: {stake} {payout} {on} {why}. A row missing a token its pool
 * needs never draws (casinoLine_ / casinoBetLine_ / casinoVoidLine_ name them); a `$` never draws.
 * The tag in front of the line ([Casino-Bet], [Casino-Win-M], …) is written by the casino; a row is the sentence only.
 * `{on}` reads "the Oaks to win their next game" / "Dana Ruiz to score over 42.5 points on UNDOCKED", so it only
 * follows "on".
 *
 *   node scripts/casinoEclPool.js                              # validate + print
 *   node scripts/undockedEclPoolApply.js --pool casino          # dry-run vs the tab
 *   node scripts/undockedEclPoolApply.js --pool casino --apply  # append missing — after PROD carries source:casino
 * Plan: docs/plans/2026-12-01-a-bet-is-a-life-event.md D5.
 */
const U = require('./undockedEclPool');
const HDR = U.HDR;
const NEED = {
  'casino.bet': ['{on}', '{stake}'],
  'casino.win': ['{on}', '{payout}'],
  'casino.loss': ['{on}', '{stake}'],
  'casino.void': ['{on}', '{why}'],
};
const LINES = {
  'casino.bet': [
    'put {stake} at the window on {on}',
    'slid {stake} across the counter on {on}',
    'took {stake} of the week to the window and put it on {on}',
    'laid {stake} on {on} and told nobody',
  ],
  'casino.win': [
    'the window paid {payout} on {on} — the week changed color',
    'cashed the slip for {payout}, a bet on {on}',
    'walked out {payout} heavier on a bet on {on}',
  ],
  'casino.loss': [
    'the slip came back empty — {stake} on {on}, gone',
    'tore up the slip — {stake} on {on}',
    'lost {stake} on {on} and did the math on the walk home',
    'the house kept the {stake} on {on}',
  ],
  'casino.void': [
    'the slip came back: {why}; the {stake} on {on} was never spent',
    'got the {stake} back on {on}: {why}',
    'the window handed back the {stake} on {on} — {why}',
  ],
};
const ROWS = [];
Object.keys(LINES).forEach(function (key) {
  LINES[key].forEach(function (text) {
    ROWS.push({ Kind: 'line', PoolKey: key, Slot: '', Text: text, Weight: '1', Conditions: '',
      Tags: 'source:casino,ecl:kind:' + key.split('.')[1], Grain: 'citizen', Active: 'yes' });
  });
});
// the words a line must not carry: deadBranchScan's life verbs, and the fourth wall
const BANNED = /divorc|married|wedding|funeral|\bdied\b|born|videogame|video game|commander|mcp__|openrouter/i;

function validateRows(rows) {
  const errors = [];
  (rows || ROWS).forEach(function (r, i) {
    if (r.Kind !== 'line') errors.push(i + ': Kind');
    if (!NEED[r.PoolKey]) errors.push(i + ': PoolKey ' + r.PoolKey);
    if (!r.Text) errors.push(i + ': empty Text');
    if (String(r.Text).indexOf('$') >= 0) errors.push(i + ': $ never draws');
    (NEED[r.PoolKey] || []).forEach(function (t) { if (String(r.Text).indexOf(t) < 0) errors.push(i + ': missing ' + t); });
    if (/\{on\}/.test(r.Text) && !/\bon \{on\}/.test(r.Text)) errors.push(i + ': {on} must follow "on"');
    if (BANNED.test(r.Text)) errors.push(i + ': banned word');
    if (U.firstTag(r.Tags) !== 'source:casino') errors.push(i + ': first tag');
  });
  return { valid: !errors.length, ok: !errors.length, errors: errors, count: (rows || ROWS).length };
}
function toSheetValues(rows) {
  return (rows || ROWS).map(function (r) { return HDR.map(function (h) { return r[h] == null ? '' : r[h]; }); });
}

module.exports = { HDR, ROWS, LINES, NEED, validateRows, toSheetValues, firstTag: U.firstTag };

if (require.main === module) {
  const v = validateRows(ROWS);
  ROWS.forEach(function (r) { console.log('[' + r.PoolKey + '] ' + r.Text); });
  console.log(v.ok ? 'OK ' + v.count + ' rows' : 'ERRORS\n  ' + v.errors.join('\n  '));
  if (!v.ok) process.exit(1);
}
