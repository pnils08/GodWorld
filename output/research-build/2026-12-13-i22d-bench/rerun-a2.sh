#!/bin/bash
# i22d: arm a was contaminated — it trusted carry-forward script properties stamped C120 by the previous bench (engine-sheet's
# e379 arm b), while b and c ghost-skipped arm a's C121 stamp and loaded live's C120 from the synced ring (fire-b/-c.out
# "ghost-skipped"). a2 = base again, now on the same footing (props stamped C121 by arm c → ghost-skip → live ring).
# Bench code is stage 146 (the restore push); fire.sh's wait reads push-base.log (that restore).
set -uo pipefail
D=/root/GodWorld/output/research-build/2026-12-13-i22d-bench; L=$D/logs
echo "A2 START $(date)"
bash $D/fire.sh a2 base; grep -q '"verdict": "PASS"' $L/fire-a2.out && echo "a2 PASS" || echo "a2 NOT PASS"
cd /root/GodWorld && node scripts/syncSandboxFromLive.js 1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA --apply > $L/sync-final2.out 2>&1; echo "final sync rc=$? $(tail -1 $L/sync-final2.out)"
( cd /root/GodWorld/output/engine-sheet && node 2026-11-05-e330-bench.js guard0 && node 2026-10-19-benchclear.js 121 && node 2026-11-05-e330-bench.js clearcp ) 2>&1 | grep -v "injected env" | cut -c1-160
echo "A2 DONE $(date)"
