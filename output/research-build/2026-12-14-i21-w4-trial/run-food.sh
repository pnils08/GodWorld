#!/usr/bin/env bash
# infrastructure.21 Task 9, the food seat (builder 2026-12-14: "Do what you need on the food desk"). Mason Ortega's Friday day
# (C120): run after his 13:15 report wake and before Sunday's fire (the beat dump moves to C121 then). His own model (Grok 4.3,
# the baseline) and the two ruled models, DeepSeek V4.1 and Inkling 2 Small; test shell, nothing published. Its own run list.
# Needs the builder's spend unlock. Then: node summarize.js food.
set -uo pipefail
ROOT=/root/GodWorld
HERE="$(cd "$(dirname "$0")" && pwd)"
: > "$HERE/runs-food.tsv"
for MODEL in "" "deepseek/deepseek-v4.1-flash-1017" "thinkingmachines/inkling-2-small"; do
  echo "=== mason-ortega c120 ${MODEL:-own model} ==="
  OUT=$(GODWORLD_OR_CLASS=TEST "$ROOT/scripts/testReporterWrite.sh" culture mason-ortega 120 live "$MODEL" 2>&1)
  DIR=$(printf '%s\n' "$OUT" | sed -n 's/^test shell: \([^ ]*\) .*/\1/p' | head -1)
  printf '%s\n' "$OUT" | grep -E '^(test shell|write stage exit|piece:|NO PIECE)'
  printf '%s\t%s\t%s\t%s\n' mason-ortega 120 "${MODEL:-baseline}" "$DIR" >> "$HERE/runs-food.tsv"
done
echo "runs: $HERE/runs-food.tsv"
