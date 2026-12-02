#!/bin/bash
# ============================================================================
# tmpSweep.sh — daily cap on throwaway temp folders (builder 2026-12-01: "Go")
# ============================================================================
# The disk reached 118 GB of 160 partly from temp folders nothing removed:
#   /tmp/world-view-look/prof-*   headless Chrome profiles, one per render
#                                 (world-view/tools/view.sh; ~59 MB each)
#   /tmp/claude-0/-root-GodWorld/<session>   Claude Code session scratch
#
# Rules (measure twice):
#   - render profiles: removed when older than 2 days
#   - a session folder: removed only when NO file inside it changed in 14 days
#     (a long-lived resumed terminal keeps writing, so it is never touched)
#   - only these two locations, only direct children, never anything else
#
# Usage:
#   bash scripts/tmpSweep.sh --dry-run   # list, delete nothing
#   bash scripts/tmpSweep.sh             # the cron run
# Cron: 30 4 * * * bash /root/GodWorld/scripts/tmpSweep.sh >> /root/GodWorld/logs/tmpSweep.log 2>&1
# ============================================================================
set -u
DRY=false; [ "${1:-}" = "--dry-run" ] && DRY=true
VIEW=/tmp/world-view-look
SCRATCH=/tmp/claude-0/-root-GodWorld

echo "=== tmpSweep $(date -Is) $([ "$DRY" = true ] && echo DRY-RUN) ==="
before=$(df --output=used -BG / | tail -1 | tr -d ' G')

n=0
if [ -d "$VIEW" ]; then
  while IFS= read -r -d '' d; do
    n=$((n + 1)); [ "$DRY" = true ] || /bin/rm -rf -- "$d"
  done < <(find "$VIEW" -mindepth 1 -maxdepth 1 -type d -name 'prof-*' -mmin +2880 -print0)
fi
echo "render profiles removed: $n"

n=0
if [ -d "$SCRATCH" ]; then
  for d in "$SCRATCH"/*/; do
    d=${d%/}; [ -d "$d" ] || continue
    [ -n "$(find "$d" -mtime -14 -print -quit 2>/dev/null)" ] && continue
    n=$((n + 1)); [ "$DRY" = true ] || /bin/rm -rf -- "$d"
  done
fi
echo "session scratch folders removed: $n"

after=$(df --output=used -BG / | tail -1 | tr -d ' G')
echo "disk used: ${before}G -> ${after}G"
