#!/bin/bash
# engine.403 step 1: the next Cycle on the arm's own previous Cycle (no resync).  bash next.sh <arm> <cycle N>
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-13-legends-bench; L=$D/logs; ARM=$1; N=$2; E=$((N-1)); LAB=$ARM$N
cd /root/GodWorld
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-$LAB.log
grep -q "C$N" $L/seed-$LAB.log || { echo "seed did not target C$N — stop"; exit 1; }
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 ) 2>&1 | grep -v "injected env" | cut -c1-160
node $D/snap.js $LAB-pre 2>&1 | grep -v "injected env"
( cd $D && node benchfire.js $E "leg-$LAB" ) > $L/fire-$LAB.out 2>&1; RC=$?
echo "fire $LAB C$N rc=$RC $(date)"; grep -v "injected env" $L/fire-$LAB.out | grep -E '"verdict"|newEE' | head -3
if grep -q '"lifecycle": "checkpointed"' $L/fire-$LAB.out; then GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-$LAB.out | head -1 | cut -d'"' -f4); ( cd /root/GodWorld/output/engine-sheet && node 2026-12-05-gec101-bench/read.js resumed $N "$GEN" 600 ) > $L/resume-$LAB.out 2>&1; echo "resume $LAB $(tail -1 $L/resume-$LAB.out)"; fi
timeout 45 tail -f /dev/null
node $D/snap.js $LAB-post 2>&1 | grep -v "injected env"
grep -q '"verdict": "PASS"' $L/fire-$LAB.out || grep -q "RESUMED" $L/resume-$LAB.out 2>/dev/null || { echo "$LAB not PASS — stop the arm"; exit 2; }
