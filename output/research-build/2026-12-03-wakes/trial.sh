#!/bin/bash
# pipeline.124 Task 8 — dry wakes, 4 citizens x 4 models. Dry: writes nothing to the sheet, the page or the state files.
cd /root/GodWorld
D=output/research-build/2026-12-03-wakes
for m in deepseek/deepseek-v4-flash-0731 deepseek/deepseek-v4.1-flash-1017 openai/gpt-6-luna xiaomi/mimo-v2.6-flash; do
  for p in POP-01028 POP-00015 POP-00285 POP-00041; do
    f=$D/dry_${p}_$(echo $m | tr '/.' '--').txt
    echo "== $m $p" 
    CITIZEN_VOICE_MODEL=$m timeout 300 node scripts/citizen-wake.js --dry-run --wake=evening --pop=$p > $f 2>&1
    echo "exit $? $(grep -c . $f) lines"
    sleep 20
  done
done
echo DONE
