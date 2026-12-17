# engine.374 T9 bench — storms and floods by WeatherZone (SANDBOX 1004, 2026-12-17 15:30–15:58, research-build)

a = PROD stage 163; b = + Task 9's own diff in 4 files (a3407ace5..bdc767d1a). Each arm one live sync + C121.

**READ PASS.** a/b: 84 IDENTICAL, 3 SAME-BUT-TIME, 7 DIFFERENT — every difference is a clock or a generated id:
World_Config +2 rows in b (hoodWxFloodZones 'waterfront,bay-fog,lake', hoodWxStormZones 'waterfront,bay-fog,hills') + lastRun;
Cultural_Ledger CUL-ID ×2; Story_Hook_Deck HookId ×47; Riley_Digest WorldEvents (event timestamps); Engine_Run_Log;
Engine_Errors +2 in b = the engine.95 checkpoint + resume notes (b crossed the time split; resumed). No ctx.rng draw added, so the
world is byte-equal otherwise. C121 had no storm or flood (expected — ~1 a year each); who they name rests on
engine374HoodWeather T6 (520-Cycle run: same fire Cycles as before, hoods = the zone lists). Restored to stage 163, resynced, C121–C124 cleared.
