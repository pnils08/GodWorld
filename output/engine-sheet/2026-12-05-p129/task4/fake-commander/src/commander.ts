// pipeline.129 Task 4 smoke: the runner spawns `bun run src/commander.ts ...` in
// --commander; this stands in for the client's shutdown only (see ../../fakeClient.js).
// It never reads the key the runner puts in its env, and makes no network call.
require("../../fakeClient.js");
