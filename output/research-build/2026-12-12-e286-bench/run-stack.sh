#!/bin/bash
# Stack arm s: stage 125 + engine.295 (club books, review fixes) and engine.286 (the aim, review fixes) merged (becb5668f on
# stack-e295-e286), from a fresh live sync, with the twelve aimed wake rows AND the bench copy's Oaks takings cell + running-costs
# dial. Expect: = engine.286 arm c on everything the aim touches, = engine.295 arm 5 on everything the club books touch.
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-12-e286-bench; L=$D/logs
echo "STACK START $(date)"
bash $D/push.sh stack > $L/push-stack.log 2>&1 || { tail -5 $L/push-stack.log; echo "push stack failed"; }
grep -E "^(PROD pull|staged|marker|bench pull-back|PUSHED_AT)" $L/push-stack.log | cut -c1-200
grep -q "^PUSHED_AT" $L/push-stack.log && CELLS=1 bash $D/fire.sh s stack 119 yes aims 120; echo "ARM s rc=$?"
bash $D/push.sh base > $L/push-base.log 2>&1; echo "restore push rc=$? $(grep -E '^(bench pull-back|PUSHED_AT)' $L/push-base.log | tr '\n' ' ' | cut -c1-200)"
cd /root/GodWorld
node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 120; node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-220
echo "STACK DONE $(date)"
