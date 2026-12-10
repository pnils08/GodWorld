#!/bin/bash
# engine.380 Task 6 bench (copied from research-build's engine.387 reset.sh): put SANDBOX 1004 back on live's state. Sync values from live, bench guard to 0, clear the fire record
# for the Cycle the bench last ran, clear any checkpoint, print state.   bash reset.sh <last bench Cycle fired> <label>
# (adapted from ../2026-12-09-e386-bench/reset.sh; helpers read from output/engine-sheet, none of them writes a file)
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-09-e380-bench; ES=/root/GodWorld/output/engine-sheet
BENCH=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
cd /root/GodWorld
echo "SYNC TARGET (write) = $BENCH (SANDBOX 1004)"
node scripts/syncSandboxFromLive.js $BENCH --apply > $D/logs/sync-$2.out 2>&1; echo "sync rc=$? $(tail -1 $D/logs/sync-$2.out)"
grep -q "Read-back verified" $D/logs/sync-$2.out || { echo "sync not verified — stop"; exit 1; }
echo "GUARD/CLEAR TARGET = bench web app + $BENCH"
( cd $ES && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js "$1" && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
node $ES/2026-12-08-e369-task3-bench/state.js 2>&1 | grep -v "injected env" | grep "^bench" | cut -c1-200
