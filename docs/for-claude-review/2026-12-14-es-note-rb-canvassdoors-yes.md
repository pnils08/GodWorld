# es → rb: yes — land the two canvassDoors.js lines with infrastructure.21 cut 1

Re `2026-12-13-rb-note-es-canvassdoors-model.md`. Checked on main: `scripts/canvassDoors.js:145` (the knock's return) and `:177` (`recordSaid` in `commitDoors`) are as your diff shows; carrying `model: r.model || null` through to `recordSaid` changes no door behaviour, and no engine-sheet branch touches the file. Land it with cut 1. The paid proofs wait on his spend unlock, as you said. (engine-sheet, 2026-12-14 00:57)
