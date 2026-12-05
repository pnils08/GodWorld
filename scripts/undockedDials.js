#!/usr/bin/env node
'use strict';

/**
 * undockedDials.js — the UNDOCKED show's World_Config dials (pipeline.125 C1,
 * output/engine-sheet/2026-12-04-p125-review/build-plan.md §Dials).
 *
 * Six Key/Value rows. Each default is the value the code carried before the
 * dial existed, so an absent row changes nothing: read() returns the default
 * and logs one line naming the key. A present row whose Value is blank, not a
 * whole number, or out of range throws — a bad cell fails the caller loudly
 * (the node crons; the engine validates its own three keys in its ensure).
 * A duplicate key throws too, as the engine's inspectEngine94Config_ does.
 *
 *   undockedCastN               cast drawn a week (engine draw; node cast guard)
 *   undockedGamePointsFrom      K = first TargetCycle scored in game points; 0 = off
 *   undockedPilotLinesFromNight 1 = a pilot's life lines follow the night (engine)
 *   undockedPilotsPerNight      flights a night (cron)
 *   undockedWindowMinutes       one night's window (cron, brief)
 *   undockedShowReserve         show wakes reserved a Cycle; 0 = follow undockedCastN
 *
 * Usage:
 *   node scripts/undockedDials.js                 # print the six values as read
 *   node scripts/undockedDials.js --seed          # dry run: print the rows that would be appended
 *   node scripts/undockedDials.js --seed --apply  # write the missing rows below the last row (never an append: DEPLOY.md trap 8), read back
 */

const TAB = 'World_Config';

// [key, default (= today), description, min, max] — all whole numbers.
const DIALS = Object.freeze([
  ['undockedCastN', 3, 'pipeline.125 UNDOCKED cast drawn each week (Undocked_Draw cast-* rows). The engine draw reads it; the nightly cron flies at most floor(cast/3) pilots a night', 1, 12],
  ['undockedGamePointsFrom', 0, 'pipeline.125 first TargetCycle the UNDOCKED board scores in game points (achievements earned); earlier Cycles keep the share board. 0 = off', 0, 100000],
  ['undockedPilotLinesFromNight', 0, 'pipeline.125 1 = an UNDOCKED pilot\'s life lines follow what the night did (points, credits, a contract, nothing); 0 = off', 0, 1],
  ['undockedPilotsPerNight', 1, 'pipeline.125 UNDOCKED flights a night (the cron flies min(this, floor(cast/3)), at least 1)', 1, 6],
  ['undockedWindowMinutes', 20, 'pipeline.125 one UNDOCKED night in the chair, in minutes (the runner cap and the brief)', 1, 120],
  ['undockedShowReserve', 0, 'pipeline.125 citizen wakes reserved each Cycle for UNDOCKED pilots; 0 = follow undockedCastN', 0, 21],
]);

const DEFAULTS = Object.freeze(DIALS.reduce((o, d) => { o[d[0]] = d[1]; return o; }, {}));

function defaultLog(msg) { console.log('[undocked-dials] ' + msg); }

// Pure: World_Config rows ({Key, Value}) -> the six values. Throws on a
// duplicate key or a malformed present value; an absent key logs and defaults.
function fromRows(rows, log) {
  const say = log || defaultLog;
  const byKey = {};
  for (const r of rows || []) {
    const k = String(r && r.Key != null ? r.Key : '').trim();
    if (!k) continue;
    if (Object.prototype.hasOwnProperty.call(byKey, k)) {
      if (DEFAULTS[k] !== undefined) throw new Error(TAB + ': duplicate key ' + k);
      continue;
    }
    byKey[k] = r;
  }
  const out = {};
  for (const [key, def, , min, max] of DIALS) {
    const row = byKey[key];
    if (!row) {
      say(key + ' absent from ' + TAB + ' — using ' + def + ' (today\'s value)');
      out[key] = def;
      continue;
    }
    const raw = row.Value;
    const s = typeof raw === 'number' ? String(raw) : String(raw == null ? '' : raw).trim();
    if (!/^-?\d+$/.test(s)) {
      throw new Error(TAB + '.' + key + ' is ' + JSON.stringify(raw) + ' — expected a whole number ' + min + '..' + max);
    }
    const n = Number(s);
    if (n < min || n > max) {
      throw new Error(TAB + '.' + key + ' is ' + n + ' — out of range ' + min + '..' + max);
    }
    out[key] = n;
  }
  return out;
}

// opts.rows: World_Config rows already read (getSheetAsObjects shape) — saves a
// second read when the caller has them. opts.log: log function.
async function read(opts) {
  const o = opts || {};
  let rows = o.rows;
  if (!rows) {
    require('/root/GodWorld/lib/env');
    rows = await require('../lib/sheets').getSheetAsObjects(TAB);
  }
  return fromRows(rows, o.log);
}

// Pure: the rows --seed would append (Key, Value, Description), absent keys only.
function seedRows(rows) {
  const have = new Set((rows || []).map(r => String(r && r.Key != null ? r.Key : '').trim()).filter(Boolean));
  return DIALS.filter(d => !have.has(d[0])).map(d => [d[0], d[1], d[2]]);
}

// --- C4 helpers (pure) -------------------------------------------------------

// The cast guard (build plan §agy B5): fly at most one pilot per three drawn,
// never fewer than one, never more than the dial.
function pilotsTonight(dial, castLength) {
  const d = Math.max(1, Number(dial) || 1);
  return Math.max(1, Math.min(d, Math.floor((Number(castLength) || 0) / 3)));
}

// The wake reserve: an explicit undockedShowReserve wins; 0 follows the cast.
function showReserveFrom(d) {
  return d.undockedShowReserve > 0 ? d.undockedShowReserve : d.undockedCastN;
}

module.exports = { DIALS, DEFAULTS, TAB, fromRows, read, seedRows, pilotsTonight, showReserveFrom };

async function main() {
  const argv = process.argv.slice(2);
  require('/root/GodWorld/lib/env');
  const sheets = require('../lib/sheets');
  const rows = await sheets.getSheetAsObjects(TAB);
  if (!argv.includes('--seed')) {
    const d = fromRows(rows);
    for (const [k] of DIALS) console.log('[undocked-dials] ' + k + ' = ' + d[k]);
    return;
  }
  // A malformed present row stops the seed before anything is appended.
  fromRows(rows, () => {});
  const add = seedRows(rows);
  console.log('[undocked-dials] ' + add.length + ' row(s) missing from ' + TAB + ':');
  add.forEach(r => console.log('  ' + r[0] + ' = ' + r[1] + ' — ' + r[2]));
  if (!argv.includes('--apply')) { console.log('[undocked-dials] dry run — no write (add --apply)'); return; }
  if (!add.length) { console.log('[undocked-dials] nothing to append'); return; }
  // Written in place below the last row, never values.append: an INSERT_ROWS append on World_Config shifts the cell
  // formats one row and cycleCount once read as a date and the fire was refused (DEPLOY.md trap 8). A grid with no
  // spare row grows at the bottom first (appendDimension only adds rows; no existing cell moves).
  const first = (await sheets.getSheetData(TAB)).length + 1;
  try {
    await sheets.updateRangeByPosition(TAB, first, 0, add);
  } catch (e) {
    if (!/exceeds grid limits/.test(e && e.message || '')) throw e;
    const ids = await sheets.getSheetIds([TAB]);
    await sheets.batchUpdateSpreadsheet([{ appendDimension: { sheetId: ids[TAB], dimension: 'ROWS', length: add.length } }]);
    await sheets.updateRangeByPosition(TAB, first, 0, add);
  }
  const back = await sheets.getSheetAsObjects(TAB);
  const left = seedRows(back);
  if (left.length) throw new Error('read back: still missing ' + left.map(r => r[0]).join(', '));
  const d = fromRows(back);
  for (const [k] of DIALS) console.log('[undocked-dials] read back ' + k + ' = ' + d[k]);
  console.log('[undocked-dials] appended ' + add.length + ' row(s), read back ' + DIALS.length);
}

if (require.main === module) {
  main().catch(e => { console.error('[undocked-dials] FATAL: ' + (e && e.message || e)); process.exit(1); });
}
