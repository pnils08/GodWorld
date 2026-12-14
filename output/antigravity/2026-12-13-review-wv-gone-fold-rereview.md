# Re-review of fold `f2a8127aa` (`wv-c120`)

Reviewed read-only on `/root/GodWorld-wv120` (`git -C /root/GodWorld-wv120 show f2a8127aa`, `world-view/README.md` §Someone who left this week, `world-view/build.js`, `scripts/worldViewCheck.js`, `scripts/worldViewCheck.test.js`, `phase05-citizens/casinoLedgerEngine.js`, and `node --test /root/GodWorld-wv120/scripts/worldView*.test.js` — 52/52 pass: 46/46 + 6/6).

| # | Status | file:line | Assessment |
|---|---|---|---|
| 1 | Folded correctly | `world-view/build.js:90-96,1030`; `scripts/worldViewCheck.js:143-150` | Both now share the exact `isGoneRow` rule (`/^\d+$/` on trimmed `ExitCycle`, `Number(ExitCycle) === Number(cycle)`, `/^POP-\d{5}$/` on `POPID`) and compare `Number(am.cycle) !== Number(CYCLE)`. `"120.0"`, blank, text, and malformed `POPID`s are rejected identically by both. |
| 2 | Folded correctly | `world-view/build.js:261-265,397`; `scripts/worldViewCheck.js:529-541` | `loose.forEach` resolves `G = goneNow.get(id)`, uses `nameOnRecord(id)`, and records `role` from `(L || G).RoleType` in `notShown`. `checkWorldView` resolves `rowOf(id) = ledger.get(id) || gone.get(id)` for both `nameOf` and `RoleType`, covering both locationless lines and `CAP = 140` overflow. |
| 3 | Folded correctly | `scripts/worldViewCheck.js:147-150` | Duplicate `POPID` with `ExitCycle === cycle` in `Citizen_Archive` now fails `source` (`two rows have <id> leaving in C<cycle>`). |
| 4 | Folded correctly | `world-view/build.js:808` | `r.scope === 'citizen'` chaos cars now use `nameOnRecord(r.id) || r.id`, so a gone citizen gets their archive name instead of raw `POP-XXXXX`. |
| 5 | Folded / left with valid reason | `world-view/build.js:195,370,997`; `scripts/worldViewCheck.js:218,248,316-320` | `nightAt` (`:195`) and `offices.money` (`:370`) folded to `nameOnRecord`. `undocked` (`:997`) left blank on `role` when pilot is gone: reason holds — `build.js` uses `n.holder` from the show's record and `worldViewCheck.js:320` gates `u.role` on `L` (ledger), so build and check agree. |
| 6 | Folded / left with valid reasons | `world-view/build.js:178,282,286-287,409`; `scripts/worldViewCheck.js:495-500,722,750-752`; `phase05-citizens/casinoLedgerEngine.js:560` | `looks(id)` (`build.js:282`) folded to `L || goneNow.get(id)` for `g`/`ab` while keeping `fun` gated on `L` (matching `worldViewCheck.js:750`, where absent `ledger` row gives `NaN >= 60` = `false`). `With <name>` (`wn` at `:287,409`) and `betsOf` (`casinoBetWords_(..., nameOfEarly)` at `:178`) left with reasons that hold: build and check agree on omitting `wn`, and `casinoBetWords_` falls back to `'a pilot'` cleanly. |
| 7 | Folded correctly | `scripts/worldViewCheck.js:480-482`; `world-view/build.js:227` | Surviving housemate checks exclude `gone.has(m)` from both `missing` (`unresolved member ids`) and `expected` (`p.home.with`), matching `build.js:227` (`nameOf` omits gone members). |
| 8 | Folded correctly | `scripts/worldViewCheck.test.js:598-619` | Added failing cases for `band`, all seven remaining forbidden ledger fields (`hh`, `home`, `emp`, `fmr`, `runs`, `bio`, `tier`), empty `ArchiveReason` defaulting to `'gone'`, `ExitCycle: '115.0'` and `''`, duplicate same-cycle `Citizen_Archive` row (`source`), `notShown` for unplaced gone citizen, and surviving housemate with gone member in `Household_Ledger.Members` (`home`). Each fails for the exact rule asserted. (End-to-end `build.js` + `checkWorldView` on a synthetic gone fixture remains outside unit tests; bench C120 verified per commit.) |

## Regressions introduced by the fold

None found across `world-view/build.js`, `scripts/worldViewCheck.js`, and `scripts/worldViewCheck.test.js` (`node --test /root/GodWorld-wv120/scripts/worldView*.test.js`: 52/52 pass).

PASS
