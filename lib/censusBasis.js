'use strict';
/**
 * censusBasis — pipeline.133 (docs/plans/2026-12-12-the-hood-table-counts-every-resident.md, Design 4).
 *
 * Care_Justice_Census stamps every row with the method its counts were made on
 * (MethodVersion: cj-2 = the old hood table, cj-3 = every resident). When the
 * method at the current beat dump's Cycle differs from the method at the prev/
 * dump's Cycle, last week's Neighborhood_Demographics is not a baseline for this
 * week's: the counts were restated, not moved.
 *
 * Both methods are read from the current dump's Care_Justice_Census.jsonl (the tab
 * dump holds many Cycles), one city hospital `all` row per Cycle. Anything that
 * cannot be read — no meta, no census, no such row, two such rows, a blank
 * version — is { changed: false } (no change is claimed that the record does not show).
 *
 * Only fs and path: lib/ and scripts/ readers both require it.
 */
const fs = require('fs');
const path = require('path');

function readJsonSoft(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; }
}
function readJsonlSoft(file) {
  try {
    return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(function (l) {
      try { return JSON.parse(l); } catch (_) { return null; }
    }).filter(Boolean);
  } catch (_) { return null; }
}

/** The census method at a Cycle: the one city hospital `all` row's MethodVersion, trimmed; null when unreadable. */
function censusMethodAt(rows, cycle) {
  if (!Array.isArray(rows) || !Number.isFinite(Number(cycle))) return null;
  const hits = rows.filter(function (r) {
    return r && String(r.Cycle == null ? '' : r.Cycle).trim() !== '' && Number(r.Cycle) === Number(cycle) &&
      r.System === 'hospital' && r.GeographicScope === 'city' && r.IntakeType === 'all';
  });
  if (hits.length !== 1) return null;
  const v = String(hits[0].MethodVersion == null ? '' : hits[0].MethodVersion).trim();
  return v || null;
}

/**
 * @param {string} beatsDir output/beats (holds meta.json, Care_Justice_Census.jsonl, prev/meta.json)
 * @return {{changed: boolean, cycle: number|null, prevCycle: number|null, method: string|null, prevMethod: string|null}}
 */
function demographicsBasisChange(beatsDir) {
  const out = { changed: false, cycle: null, prevCycle: null, method: null, prevMethod: null };
  const meta = readJsonSoft(path.join(beatsDir, 'meta.json'));
  const prevMeta = readJsonSoft(path.join(beatsDir, 'prev', 'meta.json'));
  if (!meta || !prevMeta || meta.cycle == null || prevMeta.cycle == null) return out;
  out.cycle = Number(meta.cycle);
  out.prevCycle = Number(prevMeta.cycle);
  const rows = readJsonlSoft(path.join(beatsDir, 'Care_Justice_Census.jsonl'));
  if (!rows) return out;
  out.method = censusMethodAt(rows, out.cycle);
  out.prevMethod = censusMethodAt(rows, out.prevCycle);
  out.changed = out.method != null && out.prevMethod != null && out.method !== out.prevMethod;
  return out;
}

module.exports = { censusMethodAt, demographicsBasisChange };
