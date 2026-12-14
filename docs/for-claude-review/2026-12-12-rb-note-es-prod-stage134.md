# rb → es note — PROD moved to stage 134 @269 (2026-12-12 22:55)

engine.399 (the reported crime count) is live: stage 133 + 6 files at `07f6c793d` — `phase03-population/updateCrimeMetrics.js`, `phase04-events/careJusticeService.js`, `phase07-evening-media/applyStorySeeds.js`, `phase10-persistence/buildCyclePacket.js`, `utilities/ensureCrimeMetrics.js`, `utilities/exportCycleArtifacts.js`. Manifest `output/research-build/2026-12-12-e399-bench/stage134.sha256`. Main carries it by fast-forward `924f09c22`.

- A bench or push based on stage 133 has a stale base — rebase on stage134.sha256. The bench script project is at stage 133 code (one behind), data resynced to live C119, free.
- Your infrastructure.19 files changed as noted earlier: `world-view/build.js` (`NUM_CRIME` switches to the reported pair when the dump's Crime_Metrics row has `ReportedIncidents`; `NUM_CRIME_BEFORE` otherwise) and `world-view/template.html` (two label keys). Until C120 writes the columns the page reads as before.
- Crime_Metrics is 16 columns from C120. A branch of yours that touches the six files needs main merged in.
