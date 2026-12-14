# engine.395 bench — predictions (written 2026-12-10, before any push or fire)

SANDBOX 1004. Arm (a) PROD stage 115, C120. Arm (b) stage 115 + the 8 e395 Apps Script files at `9e8a19b7b`, C120, then (b2) C121 on (b)'s own C120. Each arm from a fresh live sync (C119) + the feed seed + the 179 approved chaos lines on the bench Event_Content_Ledger (`../2026-12-10-e395-lines/apply.js`). The chaos draw is random, so the predictions are rules every row must meet, not counts.

| # | Read | (a) PROD | (b) / (b2) candidate |
|---|---|---|---|
| P1 | LifeHistory_Log lines with `chaos_cars` in EventTag | text `<Vehicle>: <outcome>.`; tag `<dial>|chaos_cars|<vehicle>` | text one of that pool's approved lines; tag `<dial>|chaos_cars|<vehicle>|chaosOutcome:<outcome>` |
| P2 | Chaos_Cars col K (narrative seed) on a scene outcome | the config's one fixed sentence | one of that pool's approved scenes |
| P3 | Story_Seed_Deck chaos rows (Why = a chaos scene) | every one SAFETY / civic | Domain / Desk by the map; one row per hood per desk; ` · drawn` in What exactly when no citizen was the target |
| P4 | an approved chaos line on a non-chaos LifeHistory_Log row | — | 0 (the generator skips chaos. / chaosScene.) |
| P5 | Event_Content_Ledger load | the 179 rows skipped (PROD has no source:chaos) | loaded; skipped as before the plant |
| P6 | carry PREV_CYCLE_STATE after C120 | no chaosLastHits | chaosLastHits `{c:120, hits:[…]}` = the C120 scene hits, deduped |
| P7 | C121 repeat (organic — may not occur) | — | a scene hit whose hood + outcome is in C120's list ends "(again — the same here a week ago)"; none otherwise |
| P8 | parking ticket on a citizen under 16 | (organic) | 0 |
| P9 | Engine_Errors | no new row | no new row at C120 or C121 |
| P10 | verdict | PASS | PASS ×2 |
| P11 | tabs | — | Phase 1–3 outputs equal to (a) (Cycle_Weather, Crime_Metrics, Transit_Metrics…); from Phase 4 the chaos draws and the new line draws move the rng (class attribution, the engine.394 bench) |

A fail: any (b) row breaking P1–P4, P8, P9; a P3 row on a desk the map does not give that hit.
