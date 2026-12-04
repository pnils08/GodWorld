#!/bin/bash
# infrastructure.21 Task 9 + pipeline.124 — writing trial: 9 models x 4 citizens, dry (writes nothing).
# The held patch is applied only between runs that avoid the hourly civic cron (:17), which loads the same library.
cd /root/GodWorld
D=output/research-build/2026-12-03-wakes
P=$D/pipeline124-wake.patch
on()  { git apply --check $P 2>/dev/null && git apply $P; }
off() { git apply -R --check $P 2>/dev/null && git apply -R $P; }
trap off EXIT
for m in deepseek/deepseek-v4.1-flash-1017 anthropic/claude-haiku-5.5 openai/gpt-6-luna tencent/hy4-flash qwen/qwen3.8-flash z-ai/glm-5.3-flash meta/muse-ember minimax/minimax-m3.1-flash thinkingmachines/inkling-2-small; do
  for p in POP-01028 POP-00015 POP-00285 POP-00041; do
    while :; do mm=$((10#$(date +%M))); if [ $mm -ge 12 ] && [ $mm -le 24 ]; then off; sleep 30; else break; fi; done
    on
    f=$D/t2_${p}_$(echo $m | tr '/.' '--').txt
    CITIZEN_VOICE_MODEL=$m timeout 240 node scripts/citizen-wake.js --dry-run --wake=evening --pop=$p > $f 2>&1
    echo "$m $p exit $?"
    off
    sleep 10
  done
done
echo DONE
