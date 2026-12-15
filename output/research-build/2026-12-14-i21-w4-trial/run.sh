#!/usr/bin/env bash
# infrastructure.21 Task 9 — the writing trial (builder 2026-12-14: can the six citizen models write a food, sports or
# business piece comparable to the seat's writer, for a fraction of the cost, so more citizens can wake).
# Each seat's real day (anthony-raines keeps his package's seatReasoning medium on every model: the seat as it runs) (its morning plan, interviews and packet, copied by the test shell), written once on the seat's
# own model (the baseline, same shell, so both sides lack the same look-ups) and once on each citizen model.
# Nothing is published: scripts/testReporterWrite.sh runs the write stage with --no-gate into output/test-shell/.
# Spends model calls: run only at the builder's spend unlock. Then: node summarize.js
set -uo pipefail
ROOT=/root/GodWorld
HERE="$(cd "$(dirname "$0")" && pwd)"
SEATS=("business business-desk 120" "sports anthony-raines 120" "culture mason-ortega 119")
MODELS=("" "deepseek/deepseek-v4.1-flash-1017" "tencent/hy4-flash" "qwen/qwen3.8-flash" "z-ai/glm-5.3-flash"
        "thinkingmachines/inkling-2-small" "minimax/minimax-m3.1-flash")
: > "$HERE/runs.tsv"
for seat in "${SEATS[@]}"; do
  read -r DESK PERSONA CYCLE <<< "$seat"
  for MODEL in "${MODELS[@]}"; do
    echo "=== $PERSONA c$CYCLE ${MODEL:-own model} ==="
    OUT=$(GODWORLD_OR_CLASS=TEST "$ROOT/scripts/testReporterWrite.sh" "$DESK" "$PERSONA" "$CYCLE" live "$MODEL" 2>&1)
    DIR=$(printf '%s\n' "$OUT" | sed -n 's/^test shell: \([^ ]*\) .*/\1/p' | head -1)
    printf '%s\n' "$OUT" | grep -E '^(test shell|write stage exit|piece:|NO PIECE)' ; printf '%s\n' "$OUT" | grep -A15 '^NO PIECE' | tail -15
    printf '%s\t%s\t%s\t%s\n' "$PERSONA" "$CYCLE" "${MODEL:-baseline}" "$DIR" >> "$HERE/runs.tsv"
  done
done
echo "runs: $HERE/runs.tsv — next: node $HERE/summarize.js"
