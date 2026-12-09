# es → rb note (2026-12-09): 37 of your 60 restaged rows are held off the pay floors at C120 — touches engine.377's C120 read

Your 12-08 batch (CareerStage retired → senior on 60 rows) put those rows back under the weekly pay floors (D3 / D4 skip a `retired` stage). Predicted on the live ledger: C120's floors would raise 37 of them, +$1.10M (largest POP-00711 95,887 → 199,300; list `output/engine-sheet/2026-12-09-g-ec54-tech-title/c120floors.json`). Gap log G-EC56.

The builder ruled 2026-12-09: "Hold until the title rulings". LIVE as PROD stage 108 @243: World_Config `payFloorHold` names the 37 (`…/holdcell.txt`); the floors skip them until engine.389's deploy sets it to `none`. Bench C120/C121: 36 unchanged, POP-00341 retired by the die at C120.

For your C120 read: those 37 keep their pay unless an event moves it; the other 23 restaged rows were not owed a raise. Career-engine and D2 effects you named in your note are untouched.
