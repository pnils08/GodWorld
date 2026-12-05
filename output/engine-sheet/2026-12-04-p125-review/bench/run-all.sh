#!/bin/bash
# pipeline.125 E1 sandbox proof, end to end, inside one test unlock. BENCH ONLY (SANDBOX 1004) — nothing reaches PROD.
#   bash output/engine-sheet/2026-12-04-p125-review/bench/run-all.sh
# Order (two pushes, one propagation wait each, overlapped with the sync):
#   aim → Leg A control (push f7f67c152 = stage 99, sync, fire C119, snap) → Leg A candidate (push c9a476ad5, sync, fire, snap)
#   → compare (byte-identical, no exception) → bad cell (undockedCastN = x, fire, must stop by name)
#   → Leg B (sync, plant, fire, check) → final sync from live. Bench code is left at the candidate.
# Halts on the first failure; every step is a timestamped line in run-all.log, raw output in logs/, snapshots in snaps/.
# Helpers are engine.373's (output/engine-sheet/2026-10-19-*, 2026-10-30-e317-door.js, 2026-11-05-e330-bench.js), same order
# as output/research-build/2026-12-01-e373/run.sh.
set -uo pipefail
cd /root/GodWorld
D=output/engine-sheet/2026-12-04-p125-review/bench; O=output/engine-sheet
B=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
CTL=f7f67c152; CAND=c9a476ad5
L=$D/logs; mkdir -p "$L" "$D/snaps"; LOG=$D/run-all.log
T0=$(date +%s); PUSHED_AT=0; FRC=0; FIRED_FROM=0
q() { grep -v "injected env"; }
say() { echo "[$(date +%H:%M:%S) +$(( ($(date +%s) - T0) / 60 ))m] $*" | tee -a "$LOG"; }
halt() { say "HALT: $1"; say "bench left as is for diagnosis; restore with: node scripts/syncSandboxFromLive.js $B --apply"; exit "${2:-2}"; }
cc() { node $D/read.js cycle 2>&1 | q | tail -1; }
# a failure whose evidence is already in snaps/ and logs/: put the shared bench back to live, then stop
halt_sync() { say "FAIL: $1 — evidence kept in snaps/ and logs/; syncing the bench back to live before stopping"
  node scripts/syncSandboxFromLive.js $B --apply > "$L/sync-onfail.out" 2>&1 && say "  $(q < "$L/sync-onfail.out" | grep -E '^SYNCED')" || say "  the on-fail sync failed — logs/sync-onfail.out"
  say "HALT: $1"; exit 2; }

push() {   # <commit> <label>
  say "push $2 ($1)"
  bash $D/bench-push.sh "$1" > "$L/push-$2.log" 2>&1 || halt "push $2: $(tail -3 "$L/push-$2.log" | tr '\n' ' ')"
  PUSHED_AT=$(date +%s)
  say "  $(grep -E '^(PROD pull|staged five|[0-9]+ file|bench pull-back)' "$L/push-$2.log" | tr '\n' '; ')"
}
sync_() {  # <label>
  say "sync from live ($1)"
  node scripts/syncSandboxFromLive.js $B --apply > "$L/sync-$1.out" 2>&1 || halt "sync $1: $(q < "$L/sync-$1.out" | tail -5 | tr '\n' ' ')"
  say "  $(q < "$L/sync-$1.out" | grep -E '^(SYNCED|Read-back)' | tr '\n' ' ')"
}
prep() {   # after a sync: fire guard 0, then clear the fire record and the checkpoint (DEPLOY.md trap 6)
  local G rc DOOR RC
  G=$(node $O/2026-11-05-e330-bench.js guard0 2>&1); rc=$?; G=$(echo "$G" | q | tail -1)
  [ $rc -eq 0 ] || halt "guard0: $G"
  say "  guard0 $G"
  DOOR=$(node $O/2026-10-30-e317-door.js bench 2>&1 | q | tail -1)
  RC=$(echo "$DOOR" | grep -o '"record":{"cycle":[0-9]*' | grep -o '[0-9]*$')
  if [ -n "$RC" ]; then say "  clearfire $RC: $(node $O/2026-10-19-benchclear.js "$RC" 2>&1 | q | tail -1)"; else say "  door: no record to clear"; fi
  say "  clearcheckpoint: $(node $O/2026-11-05-e330-bench.js clearcp 2>&1 | q | tail -1)"
}
waitprop() {  # the version cut's propagation window (DEPLOY.md: ~5 min from the deploy bump to the fire)
  local left=$(( 300 - ($(date +%s) - PUSHED_AT) ))
  if [ $left -gt 0 ]; then say "  propagation wait ${left}s"; sleep $left; fi
}
snapit() { # <label> [preLabel]
  local o rc; o=$(node $D/read.js snap "$@" 2>&1); rc=$?
  say "  $(echo "$o" | q | tail -1)"
  [ $rc -eq 0 ] || halt "snap $1"
}
fire() {   # <label> → FRC, FIRED_FROM
  node scripts/seedSandboxFeeds.js --sheet-id $B --apply 2>&1 | q | grep -E "^(appended|CHECK)" | sed 's/^/  seed: /' | tee -a "$LOG"
  local C; C=$(cc); [[ "$C" =~ ^[0-9]+$ ]] || halt "cycle read: $C"
  FIRED_FROM=$C
  say "fire $1: bench cycleCount $C → C$(( C + 1 ))"
  node $O/2026-10-19-benchfire.js "$C" "p125-$1" > "$L/fire-$1.out" 2>&1; FRC=$?
  say "  fire $1 rc=$FRC $(grep -o '"verdict": "[^"]*"' "$L/fire-$1.out" | head -1) $(grep -o '"wallS": [0-9]*' "$L/fire-$1.out") $(grep -o '"why": "[^"]*"' "$L/fire-$1.out" | head -1) $(grep -o '"error": "[^"]*"' "$L/fire-$1.out" | head -1) $(grep -q '"carryForward"' "$L/fire-$1.out" && echo 'carryForward-diag-present')"
}
fire_ok() {  # a fire that must land (template's checkpoint-resume handling kept)
  fire "$1"
  if [ $FRC -ne 0 ] && ! grep -q "PASS-WITH-NEW-EE" "$L/fire-$1.out"; then
    if grep -q "checkpointed at the commit boundary" "$L/fire-$1.out"; then
      for w in $(seq 1 24); do sleep 15; [ "$(cc)" = "$(( FIRED_FROM + 1 ))" ] && break; done
      [ "$(cc)" = "$(( FIRED_FROM + 1 ))" ] || halt "fire $1: checkpointed, not resumed in 6 min"
      sleep 45; say "  fire $1 checkpointed and resumed: the sheet reads C$(cc)"
    else halt "fire $1 — $(q < "$L/fire-$1.out" | tail -30 | tr '\n' ' ' | cut -c1-800)"; fi
  fi
  sleep 15
}

say "== pipeline.125 E1 bench start: control $CTL, candidate $CAND"
# preflight, nothing written: the bench scripts parse, and both staged trees build against PROD stage 99
for f in read.js plant.js; do node --check $D/$f 2>"$L/check-$f.out" || halt "$f does not parse: $(head -5 "$L/check-$f.out" | tr '\n' ' ')"; done
for f in bench-push.sh run-all.sh; do bash -n $D/$f 2>"$L/check-$f.out" || halt "$f does not parse: $(head -5 "$L/check-$f.out" | tr '\n' ' ')"; done
for c in $CTL $CAND; do bash $D/bench-push.sh $c --dry-run > "$L/dry-$c.log" 2>&1 || halt "dry run $c: $(tail -3 "$L/dry-$c.log" | tr '\n' ' ')"; done
say "preflight: scripts parse; dry runs: $(tail -1 "$L/dry-$CTL.log") / $(grep -E '^(staged five|[0-9]+ file)' "$L/dry-$CAND.log" | tr '\n' ' ')"
AIM=$(node $O/2026-10-19-aimcheck.js 2>&1 | q); echo "$AIM" > "$L/aim.out"
echo "$AIM" | grep -q "^AIM = BENCH" || halt "aim not proven: $(echo "$AIM" | tail -1)" 5
say "aim: $(echo "$AIM" | tail -1)"

say "== LEG A control: stage 99 ($CTL)"
push $CTL control; sync_ control; prep; waitprop
snapit control-0
fire_ok control
snapit control-1 control-0

say "== LEG A candidate ($CAND), switches at their seeds"
push $CAND cand; sync_ cand; prep; waitprop
snapit cand-0
fire_ok cand
snapit cand-1 cand-0

say "== LEG A compare (LifeHistory_Log new rows, Casino_Ledger, Undocked_Draw byte-identical; World_Config +3 keys at 3/0/0; 0 new Engine_Errors)"
node $D/read.js compareA control-0 control-1 cand-0 cand-1 > "$L/compareA.out" 2>&1; rc=$?
q < "$L/compareA.out" | head -60 | sed 's/^/  /' | tee -a "$LOG"
say "  $(grep '^LEG A' "$L/compareA.out")"
[ $rc -eq 0 ] || halt_sync "Leg A not identical (rc=$rc; 1 = output differs, 3 = output differs and live inputs drifted between the two syncs) — logs/compareA.out"

say "== LEG A bad cell: undockedCastN = x on the candidate bench"
CB=$(cc)
o=$(node $D/plant.js badcell 2>&1); rc=$?; say "  $(echo "$o" | q | tail -1)"; [ $rc -eq 0 ] || halt "bad cell write"
fire bad
o=$(node $D/read.js badcell "$L/fire-bad.out" "$CB" 2>&1); rc=$?; say "  bad cell: $(echo "$o" | q | tail -1)"
[ $rc -eq 0 ] || halt_sync "the bad cell did not stop the fire by name — logs/fire-bad.out"

say "== LEG B: switches on (cast 6, lines from the night, K = the fired Cycle)"
sync_ legb; prep
o=$(node $D/plant.js legb 2>&1); rc=$?; echo "$o" | q > "$L/plant-legb.out"
q < "$L/plant-legb.out" | sed 's/^/  plant: /' | tee -a "$LOG"
say "  plant rc=$rc"; [ $rc -eq 0 ] || halt "Leg B plant — logs/plant-legb.out"
snapit legb-0
fire_ok legb
snapit legb-1 legb-0
node $D/read.js legb legb-0 legb-1 > "$L/legb.out" 2>&1; rc=$?
q < "$L/legb.out" | sed 's/^/  /' | tee -a "$LOG"
say "  $(grep '^LEG B' "$L/legb.out")"
[ $rc -eq 0 ] || halt_sync "Leg B check failed — logs/legb.out"

say "== CLOSE: sync the bench back from live"
sync_ final
say "DONE in $(( ($(date +%s) - T0) / 60 )) min: bench values = live at C$(cc); bench code = candidate $CAND (e1-tree.sha256); five files e1.sha256"
