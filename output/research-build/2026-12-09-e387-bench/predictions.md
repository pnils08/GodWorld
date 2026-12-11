# Predictions, written before the fires (engine.387 Task 8, 2026-12-09)

Calendar: C120 = year position 16 (no holiday; 16 % 4 = 0, not First Friday); C121 = position 17. Fire 1 is a no-calendar week.
Feeds, every arm: live's synced C120 Oaks `rumor` row (early-season, WeekRecord blank) stays; + feed.js f1 Oaks `game-result`
playoffs `H:W` (fire 1) / f2 Oaks `season-state` playoffs `none` (fire 2); the generic seeder skips the Oaks, adds an A's
off-season `season-state none` row and the ratings/byline rows. Live already has 3 aired Undocked_Feed rows at TargetCycle 120.

Part (i) t12 vs t123, C120 (Acceptance 9): LifeHistory_Log C120 rows match one for one on POPID, Name, EventText,
Neighborhood, Cycle, WithPopId; EventTag equal once place: tags are removed; PlaceId differs only on evening nightOut /
dinedOut / sawFamous rows (the visit lines now carry place:). t123's PREV_EVENING_JSON C120 carries clubNight
{Oaks: played true, phase playoffs; A's played false} and nightClubPhase playoffs; t12's carries neither.

Part (ii) candidate fire 1 (C120):
- Riley_Digest NightLife volume = snapshot nightlifeVolume; Riley T = EveningMedia streaming (A1).
- vibe game-night; one sports texture (Texture_Trigger_Log), one sports hook, a playoffs story seed, broadcast suffix (A2).
- snapshot clubNight Oaks played true / playoffs, nightClubPhase playoffs (A3); gameWeek marks on moved places.
- Engine_Run_Log: "game-week bars N" N > 0 (Oaks H:W home win, venue KONO) (A4).
- EveningMedia tv[0] = UNDOCKED, in snapshot.tv (A5).
Baseline fire 1: vibe game-night too (PROD reads S.sportsSeason = deepest phase = playoffs), streaming its own pick,
volume overwritten by cityEveningSystems.
Part (ii) fire 2 (C121, season-state g=0): candidate — no sports texture/hook/seed/suffix, vibe not game-night/sports-fever,
no pool:Playoffs / pool:SportsBase city event; mood rows eligible only in evening.mood.game-night (the carried vibe);
rows 335/1166 eligible > 0 for Jack London residents. Baseline fire 2 — PROD still fires the playoffs prose off S.sportsSeason
(the season-state row's SeasonType playoffs) with no game: the leak Task 2 closes.
