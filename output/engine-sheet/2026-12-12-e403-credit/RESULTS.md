# engine.403 debt-cost bench — the housing number out of creditFactorFor_. SANDBOX 1004, 2026-12-12 23:41–23:54 (engine-sheet)

One arm: o = PROD stage 136 + 1 file at `c9bb6f43b` (`phase05-citizens/generationalWealthEngine.js`), fresh live sync, one C120 fire. PASS, 0 new Engine_Errors. Bench restored to stage 136, resynced, cleared.

The change itself is proven by `scripts/debtLean.test.js` (88/88; fails on the old file). One arm only: debt rolls compare against the changed chance, so a second arm would differ by design, and the live ledger is being edited between syncs.
