#!/bin/bash
# engine.95 G-EC101 sandbox proof, end to end, inside one test unlock. BENCH ONLY (SANDBOX 1004) — nothing reaches PROD.
#   bash output/engine-sheet/2026-12-05-gec101-bench/run.sh > output/engine-sheet/2026-12-05-gec101-bench/run.stdout 2>&1
# Candidate: PROD stage 100 (e1-prod.sha256) + phase10-persistence/cycleCheckpoint.js at 48e8b4ff3 — the checkpoint payload
# carries lhWho (lifeHistoryWhoMap_) and resumeCore_ hands it to the executor as ctx._lhWho.
# Order (one push, one propagation wait, overlapped with the first sync):
#   preflight (parse, dry-run push) → aim → push 48e8b4ff3
#   → FORCED arm: sync, prep, checkpointForce 1, snap, fire (must checkpoint, forced) → wait for the resume → snap
#   → CLEAN arm: sync, prep, checkpointForce 0, snap, fire (must not checkpoint; one rerun if it checkpoints on the clock) → snap
#   → compare (read.js compare = compare.js) → final sync from live (checkpointForce back to live's value) → PASS / FAIL.
# Halts on the first failure; every step is a timestamped line in run.log, raw output in logs/, snapshots in snaps/.
# Bench code is left at the candidate (gec101-tree.sha256). Helpers are the 2026-12-04 bench's (run-all.sh), same order.
set -uo pipefail
cd /root/GodWorld
D=output/engine-sheet/2026-12-05-gec101-bench; O=output/engine-sheet
B=1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA
FIX=48e8b4ff3
L=$D/logs; mkdir -p "$L" "$D/snaps"; LOG=$D/run.log
T0=$(date +%s); PUSHED_AT=0; FRC=0; FIRED_FROM=0; FORCE_SET=0
q() { grep -v "injected env"; }
say() { echo "[$(date +%H:%M:%S) +$(( ($(date +%s) - T0) / 60 ))m] $*" | tee -a "$LOG"; }
forcenote() { [ $FORCE_SET -eq 1 ] && say "NOTE: checkpointForce may still be 1 on the shared bench — a sync from live resets it (if a resume may be pending, clear the checkpoint first: node $O/2026-11-05-e330-bench.js clearcp)"; return 0; }
halt() { say "HALT: $1"; forcenote; say "bench left as is for diagnosis; restore with: node scripts/syncSandboxFromLive.js $B --apply"; exit "${2:-2}"; }
# a halt with a resume possibly pending: no sync advice (a sync under a pending resume lands the payload on a fresh sheet)
halt_pending() { say "HALT: $1"; say "bench left as is; checkpointForce may still be 1 — after the checkpoint is cleared, a sync from live resets both"; exit 2; }
cc() { node $D/read.js cycle 2>&1 | q | tail -1; }
# a failure whose evidence is already in snaps/ and logs/ and with no resume pending: put the shared bench back to live, then stop
halt_sync() { say "FAIL: $1 — evidence kept in snaps/ and logs/; syncing the bench back to live before stopping"
  node scripts/syncSandboxFromLive.js $B --apply > "$L/sync-onfail.out" 2>&1 && { FORCE_SET=0; say "  $(q < "$L/sync-onfail.out" | grep -E '^SYNCED')"; } || say "  the on-fail sync failed — logs/sync-onfail.out"
  say "HALT: $1"; forcenote; exit 2; }

push() {   # <commit> <label>
  say "push $2 ($1)"
  bash $D/bench-push.sh "$1" > "$L/push-$2.log" 2>&1 || halt "push $2: $(tail -3 "$L/push-$2.log" | tr '\n' ' ')"
  PUSHED_AT=$(date +%s)
  say "  $(grep -E '^(PROD pull|staged |[0-9]+ file|bench pull-back)' "$L/push-$2.log" | tr '\n' '; ')"
}
sync_() {  # <label>
  say "sync from live ($1)"
  node scripts/syncSandboxFromLive.js $B --apply > "$L/sync-$1.out" 2>&1 || halt "sync $1: $(q < "$L/sync-$1.out" | tail -5 | tr '\n' ' ')"
  FORCE_SET=0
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
force() {  # <0|1> — World_Config checkpointForce in place by its row, read back
  local o rc; o=$(node $D/plant.js force "$1" 2>&1); rc=$?
  [ "$1" = "1" ] && FORCE_SET=1
  say "  $(echo "$o" | q | tail -1)"
  [ $rc -eq 0 ] || halt "checkpointForce $1 write / read-back"
  [ "$1" = "0" ] && FORCE_SET=0
  return 0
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
fire() {   # <label> → FRC, FIRED_FROM; raw JSON in logs/fire-<label>.out
  node scripts/seedSandboxFeeds.js --sheet-id $B --apply 2>&1 | q | grep -E "^(appended|CHECK)" | sed 's/^/  seed: /' | tee -a "$LOG"
  local C; C=$(cc); [[ "$C" =~ ^[0-9]+$ ]] || halt "cycle read: $C"
  FIRED_FROM=$C
  say "fire $1: bench cycleCount $C → C$(( C + 1 ))"
  node $O/2026-10-19-benchfire.js "$C" "gec101-$1" > "$L/fire-$1.out" 2>&1; FRC=$?
  say "  fire $1 rc=$FRC $(grep -o '"verdict": "[^"]*"' "$L/fire-$1.out" | head -1) $(grep -o '"wallS": [0-9]*' "$L/fire-$1.out") $(grep -o '"lifecycle": "[^"]*"' "$L/fire-$1.out" | head -1) $(grep -o '"forced": [a-z]*' "$L/fire-$1.out" | head -1) $(grep -o '"saveMs": [0-9]*' "$L/fire-$1.out" | head -1) $(grep -o '"why": "[^"]*"' "$L/fire-$1.out" | head -1) $(grep -o '"error": "[^"]*"' "$L/fire-$1.out" | head -1)"
}
checkpointed() { grep -q '"lifecycle": "checkpointed"' "$L/fire-$1.out" || grep -q "checkpointed at the commit boundary" "$L/fire-$1.out"; }
waitresume() {  # <label> — cycleCount = N+1 AND the Phase11-CheckpointResumed row for this gen (the last write of resumeCore_)
  local GEN o rc
  GEN=$(grep -o '"gen": "c[0-9]*-[0-9]*"' "$L/fire-$1.out" | head -1 | cut -d'"' -f4); GEN=${GEN:-any}
  say "  fire $1 checkpointed (gen $GEN); waiting for the resume trigger (up to 8 min)"
  o=$(node $D/read.js resumed $(( FIRED_FROM + 1 )) "$GEN" 480 2>&1); rc=$?; echo "$o" > "$L/resume-$1.out"
  say "  $(echo "$o" | q | tail -1)"
  [ $rc -eq 0 ] || halt_pending "fire $1: checkpointed, not resumed (rc=$rc, logs/resume-$1.out). A resume may still be pending: do NOT sync yet — clear the checkpoint first (node $O/2026-11-05-e330-bench.js clearcp), then sync from live"
  sleep 10
}

clean_arm() {  # <label> → 0 = an unbroken fire, snapped; 9 = it checkpointed on the clock (resume waited out, snapped nothing)
  say "== CLEAN arm ($1): checkpointForce 0, the fire must run unbroken"
  sync_ "$1"; prep; force 0
  snapit "$1-0"
  fire "$1"
  if checkpointed "$1"; then
    grep -q '"forced": true' "$L/fire-$1.out" && halt "clean fire $1 took the FORCED checkpoint branch with checkpointForce 0 read back — logs/fire-$1.out"
    say "  clean fire $1 checkpointed ON THE CLOCK (forced false: elapsed + tailReserveMs past wallBudgetMs at the gate) — not an unbroken reference"
    waitresume "$1"
    return 9
  fi
  if [ $FRC -ne 0 ] && ! grep -q "PASS-WITH-NEW-EE" "$L/fire-$1.out"; then
    halt_sync "clean fire $1 — $(q < "$L/fire-$1.out" | tail -30 | tr '\n' ' ' | cut -c1-800)"
  fi
  grep -q "PASS-WITH-NEW-EE" "$L/fire-$1.out" && say "  clean fire $1 wrote new Engine_Errors rows — the compare names them (clean arm must have 0)"
  sleep 15
  snapit "$1-1" "$1-0"
  return 0
}

say "== engine.95 G-EC101 bench start: PROD stage 100 + $FIX (one file: phase10-persistence/cycleCheckpoint.js)"
# preflight, nothing written to a sheet: the bench scripts parse, and the staged tree builds against PROD stage 100
for f in read.js plant.js compare.js; do node --check $D/$f 2>"$L/check-$f.out" || halt "$f does not parse: $(head -5 "$L/check-$f.out" | tr '\n' ' ')"; done
for f in bench-push.sh run.sh; do bash -n $D/$f 2>"$L/check-$f.out" || halt "$f does not parse: $(head -5 "$L/check-$f.out" | tr '\n' ' ')"; done
bash $D/bench-push.sh $FIX --dry-run > "$L/dry-$FIX.log" 2>&1 || halt "dry run $FIX: $(tail -3 "$L/dry-$FIX.log" | tr '\n' ' ')"
say "preflight: scripts parse; dry run: $(grep -E '^(PROD pull|staged |[0-9]+ file)' "$L/dry-$FIX.log" | tr '\n' ' ')"
AIM=$(node $O/2026-10-19-aimcheck.js 2>&1 | q); echo "$AIM" > "$L/aim.out"
echo "$AIM" | grep -q "^AIM = BENCH" || halt "aim not proven: $(echo "$AIM" | tail -1)" 5
say "aim: $(echo "$AIM" | tail -1)"

push $FIX fix

say "== FORCED arm: checkpointForce 1, the fire must checkpoint at the commit boundary and resume"
sync_ forced; prep; force 1; waitprop
snapit forced-0
fire forced
if ! checkpointed forced; then
  if [ $FRC -eq 0 ] || grep -q "PASS-WITH-NEW-EE" "$L/fire-forced.out"; then
    halt_sync "the FORCED arm did not checkpoint (the fire ran unbroken with checkpointForce 1 read back) — logs/fire-forced.out"
  fi
  halt "the FORCED arm did not checkpoint and the fire failed — $(q < "$L/fire-forced.out" | tail -30 | tr '\n' ' ' | cut -c1-800)"
fi
grep -q '"forced": true' "$L/fire-forced.out" || say "  WARN: the fire output does not show forced:true (non-JSON body?) — the compare checks the checkpoint note for ', forced'"
waitresume forced
snapit forced-1 forced-0

CL=clean
clean_arm clean; r=$?
if [ $r -eq 9 ]; then
  say "  rerunning the clean arm once (the clock trip is the bench's speed, not the fix)"
  CL=clean2; clean_arm clean2; r=$?
  [ $r -eq 9 ] && halt_sync "the clean arm checkpointed on the clock twice — no unbroken reference this unlock. Option (widens the World_Config diff by one key): disarm the gate on the clean arm with checkpointSaveMs 0"
fi

say "== COMPARE (LifeHistory_Log row for row; blank on-ledger Name/Neighborhood; Relocation hoods; Casino_Ledger, Undocked_Draw identical; World_Config only checkpointForce/lastRun; Engine_Errors)"
node $D/read.js compare forced-0 forced-1 $CL-0 $CL-1 > "$L/compare.out" 2>&1; rc=$?
q < "$L/compare.out" | head -80 | sed 's/^/  /' | tee -a "$LOG"
VERDICT=$(grep '^GEC101:' "$L/compare.out")
SAVE=$(grep -o '"saveMs": [0-9]*' "$L/fire-forced.out" | head -1 | grep -o '[0-9]*$')
say "  verdict line: ${VERDICT:-none}"
[ $rc -eq 0 ] || halt_sync "compare rc=$rc (1 = FAIL, 3 = outputs differ and live's Simulation_Ledger drifted between the two syncs) — logs/compare.out; saveMs ${SAVE:-unread}; ${VERDICT:-no GEC101 line (compare crashed? logs/compare.out)}"

say "== CLOSE: sync the bench back from live"
sync_ final
say "  $(node $D/read.js forcecmp 2>&1 | q | tail -1)"
say "DONE in $(( ($(date +%s) - T0) / 60 )) min: bench values = live at C$(cc); bench code = PROD stage 100 + $FIX (gec101-tree.sha256)"
say "saveMs (forced fire's checkpoint) = ${SAVE:-unread} ms (must stay under 6000)"
say "$VERDICT"
