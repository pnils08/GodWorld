/**
 * cityTierFor_ v3.0 — engine.391 D4 (docs/plans/2026-12-09-who-the-night-sees.md)
 *
 * The cultural tier of a public figure — Local / Regional / National / Global / Iconic — from fame,
 * media count, spread (sources) and the trend word. v2.1's points, with the 120 and 200 fame bands
 * removed: the score's ceiling is 100 (engine.312, CULTURAL_FAME_CEILING), so they could never fire.
 * Until engine.391 it read spread and trend off the sheet and wrote the tier direct in Phase 7 against a
 * PROVISIONAL score. Pure now; the write is the flush's (culturalFameDerived_), as an intent.
 */
function cityTierFor_(fameScore, mediaCount, spread, trend) {
  var f = Number(fameScore) || 0, mc = Number(mediaCount) || 0, sp = Number(spread) || 1;
  var t = String(trend || 'stable').toLowerCase();
  var tierScore = 0;

  // FameScore contribution (ceiling 100: the 80 band is the last that can fire)
  if (f >= 20) tierScore += 2;
  if (f >= 40) tierScore += 4;
  if (f >= 80) tierScore += 6;

  // MediaCount contribution
  if (mc >= 5) tierScore += 2;
  if (mc >= 10) tierScore += 3;
  if (mc >= 20) tierScore += 5;
  if (mc >= 50) tierScore += 5;

  // Spread contribution (sources)
  if (sp >= 3) tierScore += 3;
  if (sp >= 6) tierScore += 5;
  if (sp >= 10) tierScore += 4;

  // Trend trajectory effects
  if (t === "viral") tierScore += 6;
  if (t === "surging") tierScore += 4;
  if (t === "rising") tierScore += 2;
  if (t === "established") tierScore += 3;
  if (t === "cooling") tierScore -= 2;
  if (t === "falling") tierScore -= 4;
  if (t === "fading") tierScore -= 6;

  if (tierScore >= 30) return "Iconic";
  if (tierScore >= 22) return "Global";
  if (tierScore >= 14) return "National";
  if (tierScore >= 6) return "Regional";
  return "Local";
}
