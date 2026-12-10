/**
 * trendTrajectoryFor_ v3.0 — engine.391 D4 (docs/plans/2026-12-09-who-the-night-sees.md)
 *
 * The trend word from the Cycle's fame change: viral / surging / rising / stable / cooling / falling /
 * fading / established. The bands are v2.2's, unchanged. Until engine.391 it read the score and media
 * count off the sheet and wrote the word direct in Phase 7 against a PROVISIONAL score (grok fame review
 * §3). Pure now: prevScore = the pre-Cycle sheet score, fameScore = the flushed final, mediaCount = this
 * Cycle's (after tonight's sightings), spread = MediaSpread. The write is the flush's, as an intent.
 */
function trendTrajectoryFor_(prevScore, fameScore, mediaCount, spread) {
  var delta = (Number(fameScore) || 0) - (Number(prevScore) || 0);
  var mc = Number(mediaCount) || 0;
  var sp = Number(spread) || 1;
  var trend;

  // === Fame momentum ===
  if (delta >= 15) trend = "viral";
  else if (delta >= 10) trend = "surging";
  else if (delta >= 3) trend = "rising";
  else if (delta <= -8) trend = "fading";
  else if (delta <= -5) trend = "falling";
  else if (delta <= -1) trend = "cooling";
  else trend = "stable";

  // === Media reach modifications ===
  if (sp >= 5 && delta >= 3) trend = "surging";
  if (sp >= 8 && delta >= 5) trend = "viral";
  if (sp >= 5 && delta <= 0) trend = "cooling";

  // === Media volume ===
  if (mc >= 15 && delta >= 2) trend = "viral";
  else if (mc >= 10 && delta >= 2) trend = "surging";

  // === Sustained presence ===
  if (mc >= 20 && Math.abs(delta) <= 2) trend = "established";

  return trend;
}
