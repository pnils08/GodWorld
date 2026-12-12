#!/bin/bash
# engine.403 arm c: stage 128 + entry-only + the two ruled wordings (3 files, branch e403-words). One C120 fire from a fresh live sync,
# then restore base, final sync, clear. Compared with a120 (PROD) and b120 (entry-only) from run.sh.
set -uo pipefail
D=/root/GodWorld/output/engine-sheet/2026-12-12-e403-entry; L=$D/logs
echo "RUN-WORDS START $(date)"
bash $D/push-words.sh > $L/push-words.log 2>&1 || { tail -5 $L/push-words.log; echo "push words failed — restoring"; }
grep -E "^(PROD pull|bench pull-back|markers)" $L/push-words.log | cut -c1-160
grep -q "^PUSHED_AT" $L/push-words.log && { bash $D/fire.sh c120 words 123 || echo "arm c120 stopped"; }
mv $L/push-base.log $L/push-base-restore1.log
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore rc=$? $(grep -E '^(PROD pull|bench pull-back)' $L/push-base.log | tr '\n' ' ' | cut -c1-220)"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final2.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final2.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && for c in 123 122 121 120; do node 2026-10-19-benchclear.js $c; done && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
( cd $D && CYC=120 node compare.js c120 ) > $D/RESULTS-compare-words.txt 2>&1
echo "RUN-WORDS DONE $(date)"
