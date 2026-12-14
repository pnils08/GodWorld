/**
 * mediaSpreadAfter_ v3.0 — engine.391 D4 (docs/plans/2026-12-09-who-the-night-sees.md)
 *
 * MediaSpread counts sources. Until engine.391 every call added 1, and every caller passed the engine's
 * own 'SystemEngine', so ten sightings read as ten journalists to the city tier (grok fame review §3).
 * Pure: the spread after one sighting from `source`. An engine sighting is one source and adds nothing;
 * a named source adds 1. The write is the flush's (culturalFameDerived_, culturalLedger.js), as an intent.
 */
function mediaSpreadAfter_(currentSpread, source) {
  var cur = Number(currentSpread) || 0;
  var s = String(source || '').trim();
  if (!s || s === 'SystemEngine') return cur;
  return cur + 1;
}
