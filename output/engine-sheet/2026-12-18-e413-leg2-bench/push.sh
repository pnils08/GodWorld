#!/bin/bash
# engine.413 Leg 2 bench (engine-sheet, 2026-12-18): ages 5-17 off the adult texture pools. Adapted from the Leg 1 push.
# BENCH ONLY (SANDBOX 1004).  bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal the base manifest), pushed as is.
#   cand = PROD + the eight engine files Leg 2 changes (the Leg 2 commit's own diff, on main).
#          PROD must equal main in those files.
# Push to the bench script, pull back, require byte equality with the staged manifest, cut a bench version.
set -euo pipefail
MODE=${1:?base|cand|cand2}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/GodWorld; COMMIT=${COMMIT:?set COMMIT to the reviewed candidate}; MAINREF=2bc470f7a^   # the Leg 2 commit's own diff; its parent = PROD stage 169 in the 8 files (git diff 880bb0468 2bc470f7a^ -- the 8 is empty). research-build's 641cdf18c sits between and is not in this push
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/engine-sheet/2026-12-18-e413-leg2-bench
STAGE=$OUT/${BASEMAN:?set BASEMAN to the PROD stage manifest file name}
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD base $BASEMAN (engine.413 Leg 2 bench base), 2026-12-18" ;;
  cand) DESC="bench = PROD base $BASEMAN + engine.413 Leg 2 (8 files at $COMMIT)" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" != base ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
WANTFILES="phase01-config/engine94SheetContract.js phase04-events/generateGenericCitizenMicroEvent.js phase05-citizens/migrationTrackingEngine.js phase05-citizens/runHouseholdEngine.js phase05-citizens/runNeighborhoodEngine.js phase05-citizens/runRelationshipEngine.js utilities/citizenDialMap.js utilities/ownEventsAge.js "
[ "$MODE" = base ] || [ "$FILES" = "$WANTFILES" ] || { echo "expected the eight files, got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/s/187559460909/scratchpad/e413l2push-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != the base manifest — stop"; exit 1; }
echo "PROD pull = the PROD base ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
done
for f in $FILES; do git -C $WT diff "$MAINREF" "$COMMIT" -- "$f" | patch -s --no-backup-if-mismatch -p1 -d "$W/stage" || { echo "branch diff for $f does not apply to PROD — stop"; exit 1; }; done
[ "$MODE" != base ] && echo "PROD = PROD + the branch's own diff ($MAINREF..$COMMIT) in the changed files"
for f in $FILES; do find "$W/stage" -name '*.rej' -o -name '*.orig' | grep -q . && { echo "patch left rejects — stop"; exit 1; }; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != the base — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from the base in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
if [ "$MODE" = cand ]; then
  grep -qF "function rowUnderAdultTextureAge_" "$W/stage/utilities/ownEventsAge.js" && grep -qF "'youthTextureOnlyOn', 0" "$W/stage/phase01-config/engine94SheetContract.js" && [ "$(grep -l "youthTextureOnlyOn) === 1" "$W"/stage/phase0*/*.js "$W"/stage/utilities/*.js | wc -l)" = 6 ] || { echo "cand marker missing — stop"; exit 1; }
  echo "cand marker ok"
else
  ! grep -qF "youthTextureOnlyOn" "$W/stage/phase01-config/engine94SheetContract.js" || { echo "base already carries the change — stop"; exit 1; }
  grep -qF "function rowUnderOwnEventsAge_" "$W/stage/utilities/ownEventsAge.js" || { echo "base is not stage 169+ — stop"; exit 1; }
fi
echo "manifest written: $MAN ($(wc -l < "$MAN") files)"
if [ "$DRY" = "--dry-run" ]; then echo "dry run: stopping before the push"; exit 0; fi
printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > "$W/stage/.clasp.json"
grep -q "$PROD_ID" "$W/stage/.clasp.json" && { echo "bench staging carries the PROD id — stop"; exit 1; }
grep -q "$BENCH_ID" "$W/stage/.clasp.json" || { echo "bench staging does not carry the bench id — stop"; exit 1; }
echo "PUSH TARGET scriptId (staged .clasp.json): $(grep -o '"scriptId":"[^"]*"' "$W/stage/.clasp.json") — SANDBOX, prod id absent"
echo "deployments before:"; ( cd "$W/stage" && "$CLASP" deployments | grep "$BENCH_DEP" )
cp "$W/stage/appsscript.json" "$W/manifest.orig"; printf '\n' >> "$W/stage/appsscript.json"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
cp "$W/manifest.orig" "$W/stage/appsscript.json"
grep -q "$BENCH_ID" "$W/stage/.clasp.json" && ! grep -q "$PROD_ID" "$W/stage/.clasp.json" || { echo "clasp.json changed — stop"; exit 1; }
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" push --force | tail -1 )
( cd "$W/pullback" && printf '{"scriptId":"%s","rootDir":""}' "$BENCH_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/pullback" | diff -q - "$MAN" >/dev/null || { echo "PULL-BACK MISMATCH — bench is not the manifest"; exit 1; }
echo "bench pull-back byte-identical to $MAN"
echo "DEPLOY TARGET scriptId: $(grep -o '"scriptId":"[^"]*"' "$W/stage/.clasp.json")"
( cd "$W/stage" && CLAUDE_CTL=1 "$CLASP" deploy -i "$BENCH_DEP" -d "$DESC" | tail -1 )
echo "deployments after:"; ( cd "$W/pullback" && "$CLASP" deployments | grep "$BENCH_DEP" )
echo "PUSHED_AT $(date +%s) $(date)"
