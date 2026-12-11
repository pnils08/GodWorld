# engine.394 Task 5 — one player, one line: the measure (2026-12-11, research-build)

Read-only. Nothing written to any sheet, card or output store.

**Read:** live As_Roster, Oaks_Roster, As_Player_Data, Oakland_Sports_Feed, Simulation_Ledger (2026-12-11 ~12:40–13:10 CST); `output/gridiron/cards.json` (pulled 2026-12-06 21:47 — the Drive folder `13Ft4uQxLKiTeymKIKpfeIktfnKmyG0sB` has no file changed after 2026-12-05 03:47, so the pull is current); the raw Oaks cards; both `CARD_TRACKER.txt`; `Oakland_Stats_Book` (Drive spreadsheet in the same folder, last changed 2026-10-11); `output/player_truesource_mirror.json`. Ages compared as 2042 − BirthYear (the cards' "now" is 2042).

**Not compared:** A's Salary vs the card's contract, WAR, awards, attributes beyond Overall. Scripts: `diffAs.js`, `diffOaks.js` (set `TABS=<dir of pulled tabs>`), `ages.js`, `ids.js`, `led.js`; rows `as-diff.json`, `oaks-diff.txt`.

## The stores, who writes them, when

| Store | Writer | Clock | Who reads it |
|---|---|---|---|
| TrueSource cards (Drive `As`, `Oaks`) + `CARD_TRACKER.txt` | the builder, from the game screens | by hand; last change 2026-12-05 | — (the clean store, builder 2026-12-10) |
| `Oakland_Stats_Book` (same folder) | the builder | 2026-10-11 | nothing in code. Its season tabs (2041_Position_Players, 2041_Pitchers, 2041_Playoffs, 2040_Oaks) **agree with the cards** on every disputed line below; its Sheet1 is an October copy of As_Roster carrying the roster's lines |
| `output/gridiron/cards.json` | `scripts/gridironCards.js` | by hand, no cron; 2026-12-06 | `dossier_read` for seats that hold the cards (cron-desk-writer.js:963-975), `scripts/gridiron.js` |
| `As_Player_Data` tab | `gridironCards.js --write-tabs` | with the pull; stamped C119 | sheet_read for card-holding seats only (cron-desk-writer.js:942). Agrees with the cards on every row |
| `output/player_truesource_mirror.json` | `ingestPlayerTrueSource.js` | **all 29 entries are the 2026-09-26 ingest of the old folder `MLB_Roster_Data_Cards`**. The `--team-folders` mode would write it from the cards, but is held on purpose: its readers parse the old `<Name>_YYYY.txt` layout (ingestPlayerTrueSource.js:1149-1152) | Hal and Marbury slices, `sportsSubstrate.js:622`, the `dossier_read` fallback |
| `As_Roster`, `Oaks_Roster` tabs | the builder; current stats through the dashboard sports intake (stat-capture, dashboard/sportsRoutes.js:620) | by hand | the Anthony, Marbury and Ariana bags name As_Roster, **but their sheet tool cannot open it** (not on SHEET_READ_ALLOWLIST, cron-desk-writer.js:940); the P Slayer slice; gridiron.js reads Oaks_Roster |
| `Oakland_Sports_Feed` Stats cell | the builder, through the same intake | by hand, per Cycle | world summary → the gate; the sports seats' records |
| Simulation_Ledger BirthYear | intake / engine / hand fixes | live | everything that prints an age |

## A's (57 cards)

**2041 season line — the card and the Stats Book agree; As_Roster and/or the feed carry another line:**

| Player | As_Roster | Feed | Card (= Stats Book) |
|---|---|---|---|
| Benji Dillon | 9-8, 4.61, 140.2 IP, 0 SV, 120 SO, 56 BB | same (C114, C116) | 10-8, 4.43, 150.1 IP, 1 SV, 132 SO, 65 BB |
| Desmond Morton | 280 AB, .286, 80 H, 43 RBI, 25 SB | 285 AB, .291 (C113) — agrees with the card | 285, .291, 83 H, 44 RBI, 28 SB |
| JR Rosado | 55 H | 55 H, .299 (C118) | 57 H, .298 |
| Leo Valdez | AB, H, SO blank | full line (C118, C119) — agrees with the card | 555 AB, 158 H, 111 SO |
| Carmen Mesa | whole pitching line blank | 3.21, 5-3, 67 SO (C101) — agrees | 5-3, 3.21, 56 IP, 67 SO, 11 BB |

Every other card with a 2041 line agrees with As_Roster on it. Four cards have no season line at all, so there is nothing to compare: Richie Haynes, Sergio Aybar, Marco Fabregas, Giancarlo Hernandez.

**Age:** As_Roster's Age is one less than the card's on 12 rows (Ramos, Horn, Davis, Taveras, Quintero, Reyna, Rivas, Kelley, Ellis, Rosales, Coles, Gonzalez). All 12 rows carry Year 2041, and the Stats Book's 2041 tabs give the same ages, so these are each player's age in the 2041 season — true to the row's own Year, not an error. One roster age runs the other way: Giancarlo Hernandez (roster 24, card 23). **Card vs live ledger** disagrees on 8 A's, but every one is an inactive card whose file is dated to an earlier season (Devine '— 2041', Conrad '— 2039', the reformatted Ramiro, Rushing, Bubic, Miller, Kerkering and Skenes cards). The card's age is as of that season, and the ledger's 2042 age follows from it (Conrad 29 in 2039 = 32 in 2042 = 2042 − 2010), so the ledger is right. Correction 2026-12-11: no A's BirthYear changed.

**Rating:** Giancarlo Hernandez card 78 / roster 70; Mariano Rosales card 95 / roster 94.

**Mirror (old folder) vs card:** Travis Coles 215 IP vs 215.1; Vladimir Gonzalez's mirror entry has no 2041 season (2037–2039); profiles and ratings are September's (Arturo Ramos age 26, STA 88 vs today's 85). Louis Cross and Julio Valencia have mirror entries and no card.

**Identity:** 27 cards carry no POPID line. On the live ledger by name: 11 (Hendricks POP-01256, Kirkland POP-01257, Fry POP-01255, Bautista POP-01083, Ramiro POP-00085, Rushing, Bubic, Miller, Kerkering, Skenes, Conrad). **On no ledger row: 16**, among them Leo Valdez (signed C119, 6 years, $171.0M) and Peter Busch; the other 14 are past or minor-league players with inactive cards. As_Roster holds three POPIDs no ledger row carries: Buford Park POP-00059, Ross Cabral POP-00055, Carmen Mesa POP-00081 (held at intake, engine.379).

**On As_Roster with no card:** 61 rows — 10 staff, the legacy players marked Salary "traded", and these current players: Clark Saryan, Julio Valencia, Chad Tipre, Carlos Flores, Kevin Ham, Jeff Mateo, Giuseppe Santiago ($100,000 rows), Louis Cross ($12M, Year 2041).

**Status the tracker gives that no roster row shows:** Dillon a free agent; Rosado traded to STL; Mesa MLB (PHI); Busch MLB (CLE); Aitken signed with Colorado; Devine with Washington; Bautista with NYY.

## Oaks (12 roster players, 9 cards)

- **The cards carry no season stats** ("Not on screens yet"; Adash Stanley's line reads "2041 — Chicago Bulls (regular season)"). `gridironCards.js` skips every basketball card ("not a player card"), so no store a reporter can open reads an Oaks card. Contracts are "Not on screens yet" except Austin Reaves: "3 YRS | $130.45M" vs roster Salary 30,000,000.
- **Season numbers:** the feed carries a season line for 3 players (Dybantsa, Hayward, Jerome), and the roster agrees with all three. For the other roster players with numbers (Stanley, Reaves, Carter Jr., Brooks, Champagnie, Henderson, Simmons) the feed has no season line, so the roster is the only store for them.
- **Age, card vs live ledger:** AJ Dybantsa 19 / 18; Dillon Brooks 30 / 29 — both 2042 cards; set from the cards 2026-12-11 (BirthYear 2023, 2012; `apply-birthyears.js`, 2/2 read back). (Wendell Carter Jr. and Harry Hayward agree on the live ledger; the 12-06 dump had them at 32 and 22.)
- **Identity:** Ty Jerome, Justin Champagnie and Ben Simmons have no POPID on the roster and no ledger row; Dame Sarr's roster POPID POP-01025 has no ledger row. Card POPIDs read "Not on screens" for all but Stanley.
- **J. Valančiūnas** has a card and no roster or ledger row. **Dame Sarr, Coen Carr, Trevor Henderson, Ben Simmons** are on the roster with no card.

## Calls for the builder (nothing is written before he rules)

1. **The A's 2041 lines.** Rewrite As_Roster from the cards for Dillon, Morton and Rosado, and fill in Valdez and Mesa (the cards and the Stats Book agree)? The feed's Dillon and Rosado rows are past Cycles and stay as written. Ages stay true to the 2041 Year. This is a sheet write on his own tab, about 20 cells.
2. **The mirror Hal and Marbury read is September's folder.** Either teach its readers the new card layout and rebuild it from the cards, or point Hal, Marbury and `sportsSubstrate` at `cards.json`, which the card-holding seats already read.
3. **The bags name As_Roster, which the seats' sheet tool cannot open.** Open the tab to them, or point the bags at the cards / `As_Player_Data`?
4. **Players with no ledger row** — Leo Valdez, Peter Busch, Ty Jerome, Justin Champagnie, Ben Simmons, Dame Sarr, Jonas Valančiūnas (plus the roster-only IDs Park and Cabral): mint them, or leave them card- and roster-only?
5. **Oaks cards:** have the parser read the basketball cards (profile, overall, contract; no season stats yet), and settle the two age splits (Dybantsa, Brooks) on the card or on the ledger?
