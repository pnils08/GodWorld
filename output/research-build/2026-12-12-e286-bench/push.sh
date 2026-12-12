#!/bin/bash
# engine.286 N31 bench (research-build, 2026-12-12), from the engine.295 push. BENCH ONLY (SANDBOX 1004).
#   bash push.sh base|cand [--dry-run]
#   base = a fresh PROD pull (must equal stage125.sha256), pushed as is.
#   cand = PROD + the six engine files e286-aim changes at 5cb921d22. PROD must equal the branch point (6f8074bcf) in each.
set -euo pipefail
MODE=${1:?base|cand}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/gw-e286; MAINREF=6f8074bcf
ME=phase05-citizens/maneuverEngine.js; CL=utilities/compressLifeHistory.js
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-12-e286-bench
STAGE=$OUT/stage125.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) COMMIT=$MAINREF; WANT=""; DESC="bench = PROD stage 125 (engine.286 N31 arm a), 2026-12-12" ;;
  cand) COMMIT=5cb921d22; WANT="phase04-events/generationalEventsEngine.js phase05-citizens/bondEngine.js phase05-citizens/generationalWealthEngine.js phase05-citizens/maneuverEngine.js phase05-citizens/runCareerEngine.js utilities/compressLifeHistory.js "; DESC="bench = stage 125 + engine.286 N31 the aim (6 files at $COMMIT), arms b c d" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" = base ] || FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$FILES" = "$WANT" ] || { echo "expected [$WANT], got [$FILES] — stop"; exit 1; }
W=phase05-citizens/generationalWealthEngine.js; BD=phase05-citizens/applyBusinessDynamics.js
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-12-e295-bench
STAGE=$OUT/stage125.sha256
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) COMMIT=$MAINREF; WANT=""; DESC="bench = PROD stage 125 (engine.295 arm 1), 2026-12-12" ;;
  t2) COMMIT=5b2703dca; WANT="$GW "; DESC="bench = stage 125 + engine.295 club books (1 file at $COMMIT), arm 2" ;;
  t3) COMMIT=498031d53; WANT="$GW "; DESC="bench = stage 125 + engine.295 loss rule (1 file at $COMMIT), arm 3" ;;
  tip) COMMIT=e38e2a8e4; WANT="$BD $GW "; DESC="bench = stage 125 + engine.295 tip (2 files at $COMMIT), arm 4" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" = base ] || FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
[ "$FILES" = "$WANT" ] || { echo "expected [$WANT], got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/f29b454e-84e2-42aa-8b5a-5db073a29f6e/scratchpad/e286-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != stage125.sha256 — stop"; exit 1; }
echo "PROD pull = stage 125 ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
[ "$MODE" = base ] || echo "PROD = $MAINREF in [$FILES]"
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != stage125 — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from stage125 in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
has() { grep -qF "$1" "$W/stage/$2"; }
case $MODE in
  base) ! has "maneuverPeekAims_" $ME && ! has "RI_COL_AIM" $CL || { echo "base carries engine.286 N31 — stop"; exit 1; } ;;
  cand) has "maneuverPeekAims_" $ME && has "RI_COL_AIM" $CL && has "aim sites" $CL && has "a held setback" phase05-citizens/runCareerEngine.js || { echo "cand marker — stop"; exit 1; } ;;
esac
echo "marker ok ($MODE)"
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
