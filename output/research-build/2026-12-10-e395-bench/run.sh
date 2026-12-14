#!/bin/bash
# engine.395: (a) PROD stage 115, (b) + the eight e395 files at 9e8a19b7b, each a C120 fire from a fresh live sync
# with the 179 chaos lines planted; (b) then fires C121 on its own C120 (again / the carry); then the final sync (bench code left at the candidate).   bash run.sh <fire record cycle to clear first>
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-10-e395-bench; L=$D/logs; FIRST=${1:?first clearfire cycle}
echo "RUN START $(date)"
bash $D/push.sh base > $L/push-base.log 2>&1 || { tail -5 $L/push-base.log; echo "push base failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-base.log | cut -c1-200
bash $D/fire.sh a base $FIRST || exit 1
grep -q '"verdict": "PASS"' $L/fire-a.out || grep -q "RESUMED C120" $L/resume-a.out 2>/dev/null || { echo "arm a neither PASS nor resumed — stop"; exit 2; }
bash $D/push.sh cand > $L/push-cand.log 2>&1 || { tail -5 $L/push-cand.log; echo "push cand failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|cand marker|bench pull-back|Deployed|PUSHED_AT)|@[0-9]" $L/push-cand.log | cut -c1-200
bash $D/fire.sh b cand 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-b.out || grep -q "RESUMED C120" $L/resume-b.out 2>/dev/null || echo "arm b neither PASS nor resumed — read it"
# arm b2: C121 on arm b's own C120 (no resync)
cd /root/GodWorld
node scripts/seedSandboxFeeds.js --sheet-id 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply 2>&1 | grep -v "injected env" > $L/seed-b2.log; grep -q "C121" $L/seed-b2.log || { echo "seed did not target C121 — stop"; exit 1; }
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 ) 2>&1 | grep -v "injected env" | cut -c1-160
node $D/snap.js b2-pre 2>&1 | grep -v "injected env"
( cd $D && node benchfire.js 120 "e395-b2" ) > $L/fire-b2.out 2>&1; echo "fire b2 C121 rc=$? $(date)"
grep -v "injected env" $L/fire-b2.out | grep -E '"verdict"|newEE' | head -3
if grep -q '"lifecycle": "checkpointed"' $L/fire-b2.out; then GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' $L/fire-b2.out | head -1 | cut -d'"' -f4); ( cd /root/GodWorld/output/engine-sheet && node 2026-12-05-gec101-bench/read.js resumed 121 "$GEN" 600 ) > $L/resume-b2.out 2>&1; echo "resume b2 $(tail -1 $L/resume-b2.out)"; fi
timeout 45 tail -f /dev/null
node $D/snap.js b2-post 2>&1 | grep -v "injected env"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 121 && node 2026-10-19-benchclear.js 120 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "RUN DONE $(date)"
