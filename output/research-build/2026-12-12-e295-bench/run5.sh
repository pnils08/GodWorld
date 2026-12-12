#!/bin/bash
# engine.295 bench arm 5: the review-fix candidate (2dc5f20e9) + the bench copy's Oaks takings cell and running-costs dial, from a
# fresh live sync, C120. Compared to arm 4 (tip e38e2a8e4, same cells). No restore here: the engine.286 run that follows pushes base first
# and ends with the restore, resync and clear.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e295-bench; L=$D/logs
echo "RUN5 START $(date)"
bash $D/push.sh fix > $L/push-fix.log 2>&1 || { tail -5 $L/push-fix.log; echo "push fix failed — stop"; exit 1; }
grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-fix.log | cut -c1-200
bash $D/fire.sh 5 fix 119 yes yes 120 || exit 1
grep -q '"verdict": "PASS"' $L/fire-5.out || grep -q "RESUMED C120" $L/resume-5.out 2>/dev/null || { echo "arm 5 neither PASS nor resumed — stop"; exit 2; }
echo "RUN5 DONE $(date)"
