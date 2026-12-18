#!/bin/bash
# GodWorld Session Startup Hook
# Routes to per-terminal boot instructions based on tmux window name.
# Falls back to an unregistered-window boot (no terminal scaffolding, no persona) if the window name has no row in .claude/TERMINAL.md.
# Injects critical project state directly into context at session start.
#
# OUTPUT MODE (S242, gov.22 T5): emits a single JSON object via `hookSpecificOutput`
# so it can ALSO set `sessionTitle` (per-terminal window chrome) + `reloadSkills:true`
# (pick up skill-file edits made since last session). Per the Claude Code SessionStart
# hook contract (v2.1.152+, code.claude.com/docs/en/hooks), stdout must be ONE valid
# JSON object for those structured fields to register — plain text and JSON cannot mix.
# The whole boot block is built by build_boot_context() and delivered as
# `additionalContext` (byte-identical to the pre-S242 plain-text payload).
# SAFETY: if `jq` is ever absent, the hook falls back to the legacy plain-text
# emission (no title/reload, but boot context unchanged) so boot never hard-breaks.

GODWORLD_ROOT="/root/GodWorld"
MAGS_DIR="$GODWORLD_ROOT/docs/mags-corliss"

# --- SESSION-START STAMP (RB-1, governance.33) ---
# Bounds the gap-log Stop-gate's "ran this session" window (scripts/gapLogGate.js
# --stop-gate). Best-effort: the Stop-gate FAILS OPEN if this is absent, so a
# write failure here can never trap a session or break boot. Rewritten on every
# SessionStart (including resume) — a resume is a fresh window for gate purposes.
date +%s > "$GODWORLD_ROOT/.claude/state/session-start.txt" 2>/dev/null || true

# Discord bot (mags-bot) is a standing pm2 service — decoupled from the Claude
# session lifecycle S252. Was: boot stopped it to free droplet memory + a clean
# session-end restarted it, so an improper close left it dead (36h outage Jun 2-4).
# Now (S264, Mike-directed): boot never STOPS it and actively ENSURES it's up — if
# it's off (crash, stray manual stop), this brings it back. `pm2 start <name>` is
# idempotent: no-op on an already-online proc (no Discord-connection bounce), start
# on a stopped one. Best-effort + backgrounded — can never block or break boot.
# S341: fds fully detached + disowned. Previously `(pm2 start ... >/dev/null 2>&1) &`
# redirected pm2's own streams but left the backgrounded subshell holding the hook's
# inherited stdout. If the harness reads the hook's pipe to EOF rather than waiting on
# process exit, a pm2 that actually has to START (vs. no-op on an online proc) can hold
# that pipe past the 10s budget and take the whole boot payload down with it.
{ pm2 start mags-bot >/dev/null 2>&1 || true; } </dev/null >/dev/null 2>&1 &
disown 2>/dev/null || true

# (JOURNAL_RECENT "Last journal" boot line retired S300 — journal froze to Mags'
# citizen page POP-00005; recent reflections come from scripts/magsPageRecall.js
# in the media boot sequence now. pipe.40 T4.)

# --- DETECT TERMINAL ---
# Resolve tmux window name if available. A terminal is registered when it has a
# row in .claude/TERMINAL.md §The terminals (2026-11-02; was a .claude/terminals/<name>/ dir).
# MAGS_ONLY is the historical name for the unregistered fallback; no persona loads.
TERMINAL_NAME=""
if [ -n "$TMUX_PANE" ]; then
  TERMINAL_NAME=$(tmux display-message -t "$TMUX_PANE" -p '#W' 2>/dev/null || echo "")
fi

FALLBACK_NOTE=""
MAGS_ONLY=""
if [ -z "$TERMINAL_NAME" ] || ! grep -qF "| \`$TERMINAL_NAME\` |" "$GODWORLD_ROOT/.claude/TERMINAL.md" 2>/dev/null; then
  ORIGINAL_NAME="$TERMINAL_NAME"
  MAGS_ONLY="yes"
  if [ -n "$ORIGINAL_NAME" ]; then
    TERMINAL_NAME="(none — unregistered window)"
    FALLBACK_NOTE=" — unregistered window '$ORIGINAL_NAME'; no terminal scaffolding loaded"
  else
    TERMINAL_NAME="(none — unregistered window)"
    FALLBACK_NOTE=" — no tmux context; no terminal scaffolding loaded"
  fi
fi

# --- THE CARRIED SET (ADR-0009 §minimal-handoff, restored S283) ---
# S276 stripped this emit but left every boot text promising "your handoff is the
# NEXT line above" — 4 consecutive engine-sheet boots handoff-blind (Mike-flagged).
# SESSION_CONTEXT.md is now a minimal handoff (9 lines, guard-enforced at close),
# so the pull is terminal-specific and a few hundred bytes: the one shared PIN
# (global sim-state — deliberately NOT per-terminal; a split would duplicate it
# 4× and rot 3 copies) + the NEXT lines.
#
# S340 (Mike-direct): the whole handoff now emits, UNGATED by terminal detection.
# Until now NEXT_LINE was gated behind `MAGS_ONLY != yes`, so a window whose tmux
# name didn't match a registered terminal booted with NO handoff at all — that is
# exactly what happened the session before this one, and it is why the file
# authored to BE the handoff was the one thing that didn't load. Emitting every
# NEXT line costs ~450 tokens against an 18.3k boot and makes a detection failure
# degrade to "I don't know my lane" instead of "I am handoff-blind." It also puts
# the kimi / codex / antigravity lanes in front of every terminal, which is the
# point of a shared handoff document.
#
# Graceful: empty if absent (boot still works off ROLLOUT).
PIN_LINE=$(grep -m1 '^\*\*PIN:\*\*' "$GODWORLD_ROOT/SESSION_CONTEXT.md" 2>/dev/null || echo "")
ALL_NEXT=$(grep '^\*\*NEXT\[' "$GODWORLD_ROOT/SESSION_CONTEXT.md" 2>/dev/null || echo "")

# This terminal's own line, still resolved separately — it is what the boot
# text means by "your handoff." (Used to also key an sl-<terminal> Supermemory
# auto-recall; that recall was cut at S341/S372 — sl-godworld is hand-write,
# on-demand only now, see below. NEXT_LINE has no Supermemory role anymore.)
NEXT_LINE=""
if [ "$MAGS_ONLY" != "yes" ]; then
  NEXT_LINE=$(grep -m1 "^\*\*NEXT\[$TERMINAL_NAME\]:\*\*" "$GODWORLD_ROOT/SESSION_CONTEXT.md" 2>/dev/null || echo "")
fi

# --- SESSION TITLE (S242, gov.22 T5) ---
# Per-terminal window chrome. Terminals are launched `claude --name "<terminal>"`,
# so this is consistent with (and usually identical to) the launch name.
if [ "$MAGS_ONLY" = "yes" ]; then
  SESSION_TITLE="unregistered"
else
  SESSION_TITLE="$TERMINAL_NAME"
fi

# --- BUILD BOOT CONTEXT ---
# Emits the full boot block to stdout. Captured by the caller into $BOOT_TEXT.
# Defined as a function so the heredocs + case statement parse normally; capturing a
# function call inside $(...) is robust where inlining heredocs inside $(...) is not.
build_boot_context() {
cat << EOF
SessionStart hook additional context: <godworld-state>

Terminal: $TERMINAL_NAME$FALLBACK_NOTE
EOF

  # Carried set: the shared PIN + EVERY NEXT line (S340, ungated — see the block
  # above). Empty values suppressed. Your own lane is called out after the list so
  # the full handoff is visible without losing which line is yours to answer for.
  if [ -n "$PIN_LINE" ]; then
    echo "$PIN_LINE"
  fi
  if [ -n "$NEXT_LINE" ]; then
    echo "$NEXT_LINE"
  elif [ -n "$ALL_NEXT" ] && [ "$MAGS_ONLY" = "yes" ]; then
    echo "$ALL_NEXT"
  fi
  if [ -n "$NEXT_LINE" ]; then
    :
  elif [ "$MAGS_ONLY" = "yes" ]; then
    echo ""
    echo "^ No terminal detected, so no lane is yours. The handoff above is still current — read it, but do not edit any NEXT line, and ask Mike which window this is before doing lane work."
  fi

  echo ""

  # Per-terminal Supermemory container pointer (S300 → trimmed S341, Mike-direct).
  # ON-DEMAND ONLY. The S313 boot auto-recall was CUT here at S341: it was the hook's
  # only network call (npx + API, ~3s warm, unbounded cold) inside a 10s hook budget,
  # and what it returned did not justify the risk — a live pull of sl-research-build
  # at S341 came back with a corrupt entry ("Mand" x40), filler ("All code committed
  # and pushed to origin/main"), and newsroom canon (Rhea gate, S332 probation) sitting
  # in a build container. Noisy and cross-contaminated, and the 0.6 similarity floor
  # passed it through. Supermemory is a write-then-query-later store, not a boot feed.
  # S372 (Mike-direct): ONE shared container for every lane — Claude terminals and
  # house-guest CLIs alike save to and search sl-godworld, so all work draws on the
  # same brain regardless of which model is reasoning. Old per-terminal sl-<terminal>
  # containers are frozen history (still queryable by their old tags by hand).
  if [ "$MAGS_ONLY" != "yes" ] && [ -n "$TERMINAL_NAME" ]; then
    # Search/save commands live in ONE place: .claude/TERMINAL.md §Boot and memory (the brain).
    :
  fi

  # --- EMIT BOOT SEQUENCE ---
  # Each terminal gets a pre-routed instruction block. Assistant does not re-detect terminal.
  # Unregistered windows get no terminal scaffolding and no persona (builder
  # sessions don't carry Mags; CLAUDE.md §What GodWorld is).
  # SESSION_CONTEXT.md read is capped to first ~80 lines (Priority + Recent Sessions) per S165 design.
  if [ "$MAGS_ONLY" = "yes" ]; then
    cat << 'BOOT'
BOOT SEQUENCE (unregistered window):
Tell Mike this window has no row in .claude/TERMINAL.md §The terminals and ask him
to reopen it as research-build or engine-sheet. No lane work until he does.

BOOT
  else
    case "$TERMINAL_NAME" in
      media|civic)
        cat << 'BOOT'
BOOT SEQUENCE: the media and civic terminals were retired 2026-08-20 (Mike-direct).
Their work moved to crons, and research-build carries whatever the crons don't.
Tell Mike this window's name is retired and ask him to reopen it as research-build
or engine-sheet. Do NOT boot a retired seat. (The newsroom and city-hall pipelines
themselves are untouched — desk agents, civic-office agents and their crons all
still run; only the human-facing seats are gone. Rules still live at
.claude/rules/newsroom.md and .claude/rules/civic.md — read them on demand.)

BOOT
        ;;
      research-build|engine-sheet)
        # One shared boot for both builder terminals; the ready check, job model
        # and review rule live in .claude/TERMINAL.md (imported by CLAUDE.md), not here.
        # Prior per-terminal text: .claude/boot-legacy/hook-boot-sequence.legacy.txt
        cat << BOOT
BOOT (${TERMINAL_NAME}): run the Ready check (.claude/TERMINAL.md) before any work. This terminal's row: .claude/TERMINAL.md §The terminals.

BOOT
        ;;
      *)
        echo "BOOT SEQUENCE: terminal '$TERMINAL_NAME' matched no case branch."
        echo "Ask Mike what terminal this is supposed to be."
        echo ""
        ;;
    esac

  fi

  # --- LEDGER NOTE (removed S247/RB-6, G-SS11) ---
  # S94 recovery complete (2026-03-14). The hook used to emit a clarifying note
  # whenever LEDGER_REPAIR.md's head still carried "DO NOT re-analyze" framing.
  # That framing was reworded to plain HISTORICAL status (same commit), so the
  # note had nothing left to clarify — block removed rather than left as a dead
  # no-op grep. Current ledger state: docs/engine/LEDGER_AUDIT.md.

  # --- FRESHNESS CHECKS (terminal-scoped) ---
  # All terminals check SESSION_CONTEXT. The media NEWSROOM_MEMORY check retired
  # 2026-08-20 with the media seat itself.
  # (JOURNAL_RECENT freshness check retired S300 — file frozen, pipe.40 T4.)
  local NOW STALE
  NOW=$(date +%s)
  STALE=""

  check_freshness() {
    local FPATH="$1"
    local THRESHOLD_HOURS="$2"
    local DISPLAY_NAME="$3"
    if [ -f "$FPATH" ]; then
      local LAST_MOD
      LAST_MOD=$(stat -c %Y "$FPATH" 2>/dev/null || echo 0)
      local AGE_HOURS=$(( (NOW - LAST_MOD) / 3600 ))
      if [ "$AGE_HOURS" -gt "$THRESHOLD_HOURS" ]; then
        STALE="${STALE}\n- ${DISPLAY_NAME}: ${AGE_HOURS}h old (threshold: ${THRESHOLD_HOURS}h)"
      fi
    else
      STALE="${STALE}\n- ${DISPLAY_NAME}: MISSING"
    fi
  }

  if [ -n "$STALE" ]; then
    echo "STALE FILES:$(echo -e "$STALE")"
    echo ""
  fi

  echo "</godworld-state>"
}

BOOT_TEXT=$(build_boot_context)

# --- PAYLOAD LOG (S341, Mike-approved) ---
# Boot has now failed to deliver this payload twice (S319 engine-sheet 2026-07-15,
# S341 research-build 2026-07-28): the hook ran and the session still came up with no
# terminal, no PIN, no NEXT. Both times it was diagnosed from scratch because nothing
# was left behind to read. This file ends that:
#   - No <godworld-state> in context BUT a fresh mtime here -> hook completed, the
#     harness dropped the delivery. Read this file; the handoff is recovered in one step.
#   - Stale mtime -> the hook itself died before finishing. Different bug, now visible.
# Written immediately before the emit, so its existence means build_boot_context()
# returned. Best-effort: a write failure here must never break boot.
printf '%s\n' "$BOOT_TEXT" > "$GODWORLD_ROOT/.claude/state/boot-payload.txt" 2>/dev/null || true

# --- EMIT ---
# Preferred: single JSON object so sessionTitle + reloadSkills register (v2.1.152+ contract).
# Fallback: legacy plain-text emission if jq is unavailable (boot context unchanged; no title/reload).
if command -v jq > /dev/null 2>&1; then
  jq -n \
    --arg ctx "$BOOT_TEXT" \
    --arg title "$SESSION_TITLE" \
    '{hookSpecificOutput: {hookEventName: "SessionStart", additionalContext: $ctx, sessionTitle: $title, reloadSkills: true}}'
else
  printf '%s\n' "$BOOT_TEXT"
fi
