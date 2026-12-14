#!/bin/bash
# infrastructure.22 + pipeline.134 bench (research-build, 2026-12-13 evening). From the i22c push.sh. BENCH ONLY (SANDBOX 1004).
#   bash push.sh base|cand1|cand2 [--dry-run]
#   base  = a fresh PROD pull (must equal $STAGE = stage 146), pushed as is.
#   cand1 = PROD + the media-seen line (2 files) at 89a9b8efe (ca9ea7160 merged onto main at stage 146).
#   cand2 = cand1 + pipeline.134 Task 4, the dead storyline-* types out (5 files) at the branch head. PROD must equal main in each changed file.
set -euo pipefail
MODE=${1:?base|cand1|cand2}; DRY=${2:-}
CLASP=/root/GodWorld/node_modules/.bin/clasp
WT=/root/gw-i22-seen; MAINREF=main
case $MODE in cand1) COMMIT=89a9b8efe ;; cand2) COMMIT=$(git -C $WT rev-parse --short i22-seen-p134) ;; *) COMMIT=none ;; esac
NEWFILE=__none__
PROD_ID=1hL59VnByrXfWdz6EKZZQ1ss8DH1PFfDT9vVDvmjqHY_pwLyTB_N1iKW5
BENCH_ID=1gbJmGeDilxIhe25TC8SrSei89uJTEgVYgN2aOClEHHKJiykADzPVAIC2
BENCH_DEP=AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC
OUT=/root/GodWorld/output/research-build/2026-12-13-i22d-bench
STAGE=${STAGE:?set STAGE (the PROD manifest)}
MAN=$OUT/bench-pushed-$MODE.sha256
case $MODE in
  base) DESC="bench = PROD stage 146 (i22d bench base / restore)" ;;
  cand1) DESC="bench = PROD + infrastructure.22 media-seen line ($COMMIT)" ;;
  cand2) DESC="bench = PROD + media-seen + pipeline.134 dead storyline types out ($COMMIT)" ;;
  *) echo "mode"; exit 1 ;;
esac
FILES=""; [ "$MODE" != base ] && FILES=$(git -C $WT diff --name-only $MAINREF $COMMIT -- 'phase*' utilities schemas | grep -v '\.test\.js$' | grep -v '\.md$' | sort | tr '\n' ' ')
echo "MODE $MODE COMMIT $COMMIT FILES [$FILES]"
case $MODE in
  cand1) WANT="phase05-citizens/processAdvancementIntake.js phase07-evening-media/mediaRoomIntake.js " ;;
  cand2) WANT="phase05-citizens/processAdvancementIntake.js phase07-evening-media/applyStorySeeds.js phase07-evening-media/mediaRoomIntake.js phase07-evening-media/storyHook.js utilities/bylineEngine.js " ;;
  *) WANT="" ;;
esac
[ "$FILES" = "$WANT" ] || { echo "expected [$WANT], got [$FILES] — stop"; exit 1; }
W=/tmp/claude-0/-root-GodWorld/990c71a4-c047-4750-b5d1-2ccd90cdccf5/scratchpad/i22dx-$MODE-$(date +%s); mkdir -p "$W/stage" "$W/pullback"; echo "STAGE_DIR $W/stage"
tree() { ( cd "$1" && find . -type f ! -name .clasp.json | sort | xargs sha256sum ); }
( cd "$W/stage" && printf '{"scriptId":"%s","rootDir":""}' "$PROD_ID" > .clasp.json && "$CLASP" pull >/dev/null )
tree "$W/stage" > "$OUT/prod-pull-$MODE.sha256"
diff -q "$OUT/prod-pull-$MODE.sha256" "$STAGE" >/dev/null || { echo "PROD pull != $STAGE — stop"; exit 1; }
echo "PROD pull = $(basename $STAGE) ($(wc -l < "$STAGE") files)"
for f in $FILES; do
  [ "$f" = "$NEWFILE" ] && { [ -f "$W/stage/$f" ] && { echo "$f already in PROD — stop"; exit 1; }; continue; }
  [ -f "$W/stage/$f" ] || { echo "$f not in the PROD tree — stop"; exit 1; }
  git -C /root/GodWorld show "$MAINREF:$f" | cmp -s - "$W/stage/$f" || { echo "PROD $f != $MAINREF — stop"; exit 1; }
done
[ "$MODE" != base ] && echo "PROD = $MAINREF in the changed file"
for f in $FILES; do mkdir -p "$W/stage/$(dirname $f)"; git -C $WT show "$COMMIT:$f" > "$W/stage/$f"; done
tree "$W/stage" > "$MAN"
WANTLIST=$(awk '{print $2}' "$STAGE")
[ "$(echo "$WANTLIST" | sort)" = "$(awk '{print $2}' "$MAN" | sort)" ] || { echo "file list != PROD manifest — stop"; exit 1; }
DIFFS=$( { diff <(sort -k2 "$STAGE") <(sort -k2 "$MAN") || true; } | grep '^>' | awk '{print $3}' | sed 's|^\./||' | sort | tr '\n' ' ' || true)
[ "$(echo $DIFFS)" = "$(echo $FILES)" ] || { echo "differing files [$DIFFS] != [$FILES] — stop"; exit 1; }
echo "staged differs from the PROD manifest in exactly $(echo $FILES | wc -w) files: [$DIFFS]"
has() { grep -qF "$1" "$W/stage/$2"; }
if [ "$MODE" != base ]; then
  has "MEDIA_SEEN_LINES_" phase05-citizens/processAdvancementIntake.js && ! has "function flagCitizenForTierReview_" phase07-evening-media/mediaRoomIntake.js || { echo "cand marker missing — stop"; exit 1; }
  echo "cand marker ok (media-seen lines, no tier-review intake row)"
  if [ "$MODE" = cand2 ]; then ! has "storyline-followup': true" utilities/bylineEngine.js && ! has "function setupStorylineValidation_" phase07-evening-media/mediaRoomIntake.js || { echo "cand2 marker missing — stop"; exit 1; }; echo "cand2 marker ok (storyline types out)"; else has "function setupStorylineValidation_" phase07-evening-media/mediaRoomIntake.js || { echo "cand1 carries the storyline cut — stop"; exit 1; }; fi
else
  has "function flagCitizenForTierReview_" phase07-evening-media/mediaRoomIntake.js || { echo "base carries the media-seen candidate — stop"; exit 1; }
  echo "base marker ok"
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
