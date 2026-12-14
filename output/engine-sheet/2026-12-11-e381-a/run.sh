#!/bin/bash
# engine.381 A alone: planted pair. Push base -> fire a (plant) -> push cand -> fire b (plant) -> restore base -> final sync -> compare.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-11-e381-a; L=$D/logs
echo "RUN START $(date)"
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; exit 1; }
grep -E "^(PROD pull|bench pull-back|Deployed)" $L/push-base.log | cut -c1-160
bash $D/fire-plant.sh a base 120 || { echo "arm a stopped"; exit 1; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|bench pull-back|Deployed)" $L/push-cand.log | cut -c1-160
bash $D/fire-plant.sh b cand 120 || echo "arm b stopped — restoring base anyway"
mv $L/push-base.log $L/push-base-first.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(bench pull-back|Deployed)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && node compare.js a b ) > $D/RESULTS-compare.txt 2>&1
echo "RUN DONE $(date)"
