# engine.394 Task 5 — one player, one line: the measure (2026-12-11, research-build)

Read-only. Nothing written to any sheet, card or output store. Live tabs pulled 2026-12-11 ~12:40 CST (`pull.js`); cards from `output/gridiron/cards.json` (pulled 2026-12-06 21:47; the Drive folder `13Ft4uQxLKiTeymKIKpfeIktfnKmyG0sB` has no file changed after 2026-12-05 03:47, so the pull is current); ledger from `output/simulation_ledger_snapshot.jsonl` (dump 2026-12-06). Ages compared as 2042 − BirthYear (the cards' "now" is 2042). Scripts: `diffAs.js`, `diffOaks.js` (set `TABS=<dir of pulled tabs>`); full rows `as-diff.json`, `oaks-diff.txt`.

## The stores, who writes them, when

| Store | Writer | Clock | Who reads it |
|---|---|---|---|
| TrueSource cards (Drive, As / Oaks) | the builder, from the game screens | by hand; last change 2026-12-05 | — (the source) |
| `output/gridiron/cards.json` | `scripts/gridironCards.js` | by hand, no cron; last pull 2026-12-06 | `dossier_read` for seats holding the cards (cron-desk-writer.js:963-975), `scripts/gridiron.js` |
| `As_Player_Data` tab | `gridironCards.js --write-tabs` | with the pull; stamped C119 | sheet_read for dossier seats only (cron-desk-writer.js:942) |
| `output/player_truesource_mirror.json` | `ingestPlayerTrueSource.js` | **all 29 entries are the 2026-09-26 ingest of the old folder `MLB_Roster_Data_Cards`**, not the TrueSource cards | Hal and Marbury slices, `sportsSubstrate.js:622`, `dossier_read` fallback |
| `As_Roster`, `Oaks_Roster` tabs | the builder; current stats through the dashboard sports intake (stat-capture, dashboard/sportsRoutes.js:620) | by hand | Anthony / Marbury / Ariana bags name As_Roster, **but sheet_read cannot open it** (not on SHEET_READ_ALLOWLIST, cron-desk-writer.js:940); P Slayer slice; gridiron.js reads Oaks_Roster |
| `Oakland_Sports_Feed` Stats cell | the builder, through the same intake | by hand, per Cycle | world summary → the gate; the sports seats' records |
| Simulation_Ledger BirthYear | intake / engine | per Cycle | everything that prints an age |

## A's (57 cards)

**Agree everywhere checked:** Hitoki Ka, Kevin Clark, Pablo Almanzar, Richie Haynes, Sergio Aybar, Sidney Tumolo, Henry Calzado, Jose Colon, Marco Fabregas, Mark Aitken, Martin Richards, Vinnie Keane.

**2041 season line — As_Roster disagrees with the card:**

| Player | As_Roster | Card |
|---|---|---|
| Benji Dillon | 9-8, 4.61 ERA, 140.2 IP, 0 SV, 120 SO, 56 BB | 10-8, 4.43, 150.1, 1 SV, 132 SO, 65 BB (the gate's C116 "canonical" line was the roster/feed one) |
| Desmond Morton | 280 AB, .286, 80 H, 43 RBI, 25 SB | 285, .291, 83, 44, 28 |
| JR Rosado | 55 H | 57 H |
| Leo Valdez | AB, H, SO blank | 555 AB, 158 H, 111 SO |
| Carmen Mesa | the whole pitching line blank | 5-3, 3.21, 56 IP, 67 SO, 11 BB |

**Age — As_Roster is one year behind on 14 rows** (Ramos, Horn, Davis, Taveras, Quintero, Reyna, Rivas, Kelley, Ellis, Rosales, Coles, Gonzalez; roster Year = 2041). The ledger agrees with the cards on all of them. Ledger vs card disagrees on one A's player: Ian Devine (card 31, ledger 32, BirthYear 2010).

**Rating:** Giancarlo Hernandez card 78 / roster 70 (age card 23 / roster 24); Mariano Rosales card 95 / roster 94.

**Mirror (old folder) vs card:** Travis Coles 215 IP vs 215.1; Vladimir Gonzalez has no 2041 season in the mirror (2037–2039 only); the mirror's profiles and ratings are the September cards (Arturo Ramos age 26, STA 88 vs today's 85). Two mirror entries have no card: Louis Cross, Julio Valencia.

**Identity:** 27 cards carry no POPID. On the ledger by name: Bobby Hendricks POP-01256, Norman Kirkland POP-01257, Tommy Fry POP-01255 (AAA), Antone Bautista POP-01083, Richie Ramiro POP-00085. **Not on the ledger at all:** Leo Valdez (active, overall 99), Peter Busch. As_Roster carries POPIDs no ledger row holds: Buford Park POP-00059, Ross Cabral POP-00055, Carmen Mesa POP-00081 (held at intake, engine.379). The other cards without a POPID are past A's (2034–2039 last seasons), none on As_Roster.

**On As_Roster with no card:** 61 rows — 10 staff, the legacy players marked Salary "traded", and current players: Clark Saryan, Julio Valencia, Chad Tipre, Carlos Flores, Kevin Ham, Jeff Mateo, Giuseppe Santiago ($100,000 rows), Louis Cross ($12M, Year 2041).

## Oaks (12 roster players, 9 cards)

- **The cards carry no season stats** ("Not on screens yet"; Adash Stanley's is his 2041 Chicago line) and **`gridironCards.js` skips every basketball card** ("not a player card") — no reporter store reads an Oaks card today.
- **Season numbers: Oaks_Roster and the feed agree** wherever the feed carries a season line (Dybantsa, Hayward, Jerome) — both are written by the same intake.
- **Age, card vs ledger:** Wendell Carter Jr. card 27 / ledger 32 (BirthYear 2010); AJ Dybantsa 19 / 18; Dillon Brooks 30 / 29; Harry Hayward 21 / 22.
- **Contract:** Austin Reaves card "3 YRS | $130.45M" vs roster Salary 30,000,000; the other cards say "Not on screens yet".
- **Identity:** Ty Jerome, Justin Champagnie, Ben Simmons have no POPID on the roster and no ledger row; Dame Sarr's roster POPID POP-01025 has no ledger row; card POPIDs read "Not on screens" for all but Stanley.
- **Card with no roster row:** J. Valančiūnas. **Roster rows with no card:** Dame Sarr, Coen Carr, Trevor Henderson, Ben Simmons.

## What goes to the builder (nothing is written before his ruling)

1. As_Roster's 2041 lines, ages and ratings — rewrite from the cards (5 lines, 14 + 1 ages, 2 ratings)?
2. The mirror Hal and Marbury read is the September folder — rebuild it from the cards, or point those seats at cards.json?
3. Oaks ages — card or ledger when they disagree (Carter 27 vs 32)?
4. The A's bags tell three seats to use As_Roster, which their sheet tool cannot open — open the tab, or point the bags at the cards?
5. Players with no ledger row (Leo Valdez, Peter Busch, Ty Jerome, Justin Champagnie, Ben Simmons, Dame Sarr, Jonas Valančiūnas; roster-only IDs Park, Cabral) — mint, or leave as roster/card-only?
