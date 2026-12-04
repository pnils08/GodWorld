#!/bin/bash
# pipeline.124 — landing check: one dry wake per pool model, each on the model the picker gives that citizen (no override).
cd /root/GodWorld
D=output/research-build/2026-12-03-wakes
P=$D/pipeline124-wake.patch
on()  { git apply --check $P 2>/dev/null && git apply $P; }
off() { git apply -R --check $P 2>/dev/null && git apply -R $P; }
trap off EXIT
for p in POP-00300 POP-00301 POP-00303 POP-00304 POP-00306 POP-00335; do
  while :; do mm=$((10#$(date +%M))); if [ $mm -ge 12 ] && [ $mm -le 24 ]; then off; sleep 30; else break; fi; done
  on
  timeout 240 node scripts/citizen-wake.js --dry-run --wake=evening --pop=$p > $D/t4_$p.txt 2>&1
  echo "$p exit $?"
  off
  sleep 10
done
echo DONE
