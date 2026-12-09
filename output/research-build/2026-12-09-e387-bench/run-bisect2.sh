#!/bin/bash
# engine.387 draw bisect, bench only: arm S (applySportsSeason + sportsWeekRecord at 7b9736ee0), arm G (generateCitizensEvents
# at 7b9736ee0), then base (stage 109 — also the final restore). Each: push (pull-back verified), resync, pre snapshot, the
# same seeded C120 feeds, one fire, post snapshot. The -pre snapshots must match across the three before a pair is trusted.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-09-e387-bench
for ARM in armSGT armP7 bisB2; do
  MODE=$ARM; [ $ARM = bisB2 ] && MODE=base
  echo "== $ARM ($MODE) $(date)"
  bash $D/push.sh $MODE > $D/logs/push-$ARM.log 2>&1 || { tail -5 $D/logs/push-$ARM.log; echo "push failed — stop"; exit 1; }
  grep -E "^(staged|markers|PUSH TARGET|bench pull-back|DEPLOY TARGET|Deployed|PUSHED_AT)" $D/logs/push-$ARM.log
  bash $D/reset.sh 120 $ARM || exit 1
  node $D/snap.js $ARM-pre 2>&1 | grep -v "injected env"
  bash $D/fire.sh 119 $ARM f1
  grep -q '"verdict": "PASS"' $D/logs/fire-$ARM-c120.out || grep -q "RESUMED C120" $D/logs/resume-$ARM-c120.out 2>/dev/null || echo "$ARM neither PASS nor resumed"
done
bash $D/reset.sh 120 final5 || exit 1
echo "BISECT DONE $(date)"
