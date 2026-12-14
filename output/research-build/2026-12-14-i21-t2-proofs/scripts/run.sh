#!/usr/bin/env bash
# i21-t2 cut-1 paid proofs, from the worktree's code, writing nothing: every node process runs under the write guard
# (scripts/guard/nowrite.js — file writes only inside OUT, network only the model call and reads), no --record, record:false
# entries, the exchange on --dry-run. Billed as the TEST class. Stops when the model calls pass the budget.
WT=/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad
OUT=$WT/output/research-build/2026-12-14-i21-t2-proofs
IN=$OUT/inputs
BUDGET=148   # 150 less the 2 calls of the stopped first pass (prelim/)
cd "$WT" || exit 1
export GODWORLD_OR_CLASS=TEST
export NOWRITE_ALLOW="$OUT"
export NODE_OPTIONS="--require /root/GodWorld/scripts/guard/nowrite.js --require /tmp/claude-0/-root-GodWorld/990c71a4-c047-4750-b5d1-2ccd90cdccf5/scratchpad/proofs/observe.js"
: > "$OUT/timings.tsv"
calls() { cat "$OUT"/guard_*.log 2>/dev/null | grep -cE 'allowed.POST https://(openrouter\.ai/api/v1/chat/completions|api\.anthropic\.com/v1/messages)'; }
run() {   # run <name> <args...>
  local name=$1; shift
  local used; used=$(calls)
  if [ "$used" -ge "$BUDGET" ]; then echo "BUDGET REACHED ($used calls) — $name not run" | tee -a "$OUT/timings.tsv"; return 1; fi
  local t0; t0=$(date +%s.%N)
  OBS_LOG="$OUT/obs_$name.jsonl" NOWRITE_LOG="$OUT/guard_$name.log" node "$@" > "$OUT/$name.out" 2> "$OUT/$name.err"
  local rc=$?
  local t1; t1=$(date +%s.%N)
  local n; n=$(grep -cE 'allowed.POST https://(openrouter\.ai/api/v1/chat/completions|api\.anthropic\.com/v1/messages)' "$OUT/guard_$name.log" 2>/dev/null)
  local blocked; blocked=$(grep -c 'BLOCKED' "$OUT/guard_$name.log" 2>/dev/null)
  printf '%s\t%s\t%.1f\t%s\t%s\n' "$name" "$rc" "$(echo "$t1 - $t0" | bc)" "$n" "$blocked" | tee -a "$OUT/timings.tsv"
}
PLAIN='The Tribune is asking people around Oakland about their week. What has this week been like for you?'
for p in POP-00045 POP-00028 POP-00048 POP-00002 POP-00023 POP-00020; do
  run "a_woke_$p" scripts/citizenVoice.js --batch="$IN/woke_$p.json" || exit 0
done
for f in "$IN"/ev_tanya_*.json "$IN"/ev_built_*.json; do
  b=$(basename "$f" .json)
  run "b_$b" scripts/citizenVoice.js --batch="$f" || exit 0
done
for p in POP-00045 POP-00028 POP-00048 POP-00002 POP-00023 POP-00020 POP-00005; do
  run "c_plain_$p" scripts/citizenVoice.js --pop=$p --ask="$PLAIN" --json || exit 0
done
run x_conversation scripts/citizen-exchange.js --dry-run --format=conversation --pops=POP-00045,POP-00028 || exit 0
run x_interview scripts/citizen-exchange.js --dry-run --format=interview --pops=POP-00041 || exit 0
run x_debate scripts/citizen-exchange.js --dry-run --format=debate --pops=POP-00048,POP-00002,POP-00020 || exit 0
run d_batch6 scripts/citizenVoice.js --batch="$IN/batch6.json" || exit 0
echo "TOTAL calls $(calls)" | tee -a "$OUT/timings.tsv"
