---
title: Go Dark Checklist
created: 2026-11-28
updated: 2026-11-28
type: reference
tags: [infrastructure, shutdown, reversible]
sources:
  - crontab -l, read 2026-11-28 (49 active lines)
  - pm2 ls, read 2026-11-28 (godworld-dashboard, mags-bot, wd-cards-daemon)
  - systemctl running services, read 2026-11-28 (pm2-root, tailscaled, droplet-agent, fail2ban)
  - tmux godworld windows, read 2026-11-28 (research-build, agy-rb, engine-sheet, agy-es, aider-all)
  - scripts/backup.sh, scripts/snapshot-droplet.sh, scripts/backupSpreadsheet.js
pointers:
  - "[[DEPLOY]] — the engine side (Apps Script) is untouched by this list"
---

# Go Dark Checklist

Builder 2026-11-28: "Write up the checklist and save it." Every step is reversible. Nothing is deleted (CLAUDE.md Rule 2). Nothing here has been run.

## What runs today

| Kind | What | Count |
|---|---|---|
| Scheduled jobs (root crontab) | newsroom angle/report/write fan-outs; Ines and Nia desk runs; citizen wakes (morning, midday, night); work wakes; citizen exchange; city hall (tick, datawake, chain, status); Saturday run and its daily step; daily news; article delivery; canon ingest sweep; lore run; UNDOCKED run + healthcheck; Gridiron questions; pre-Saturday sweep; Discord reflection; newsroom digest; moltbook heartbeat; bond graph; brain sync; cycle compaction; claude-mem restart + monthly check; md staleness; backup, snapshot, health check, weekly maintenance | 49 lines |
| Always-on programs (pm2) | mags-bot, godworld-dashboard, wd-cards-daemon | 3 |
| Terminals (tmux `godworld`) | research-build, agy-rb, engine-sheet, agy-es, aider-all | 5 windows |
| Paid services the jobs call | OpenRouter, Anthropic API, Supermemory, NotebookLM, DigitalOcean droplet, Tailscale | — |
| The world | Google Sheets + Apps Script engine; moves only when a Cycle is fired from the sheet | held at C117 |

## Steps

### 1. Save a copy

- [ ] Sheets: `node scripts/backupSpreadsheet.js` (Drive duplicate + local CSVs). Not on any cron today; run by hand.
- [ ] Server files: `bash scripts/backup.sh` (also on the 05:00 cron).
- [ ] Server image: `./scripts/snapshot-droplet.sh` (also 1st of the month 03:00 UTC; keeps one; builder 2026-12-01).
- [ ] Repo: commit what is loose, then push. Local commits from both terminals sit in the stack; push once, from one terminal.

### 2. Pause the scheduled jobs

- [ ] Save the schedule: `crontab -l > /root/crontab-before-dark-2026-11-28.txt`
- [ ] Check the file is whole: `wc -l` on it matches `crontab -l | wc -l`.
- [ ] Option A, everything off: `crontab -r`.
- [ ] Option B, keep the world safe while quiet: load a copy holding only the backup, snapshot and health-check lines (`grep -E 'backup.sh|snapshot-droplet|server-health-check' file > keep.txt; crontab keep.txt`).
- **Undo:** `crontab /root/crontab-before-dark-2026-11-28.txt`

### 3. Stop the always-on programs

- [ ] `pm2 stop mags-bot godworld-dashboard wd-cards-daemon`
- [ ] `pm2 save` so a reboot keeps them stopped.
- **Undo:** `pm2 start mags-bot godworld-dashboard wd-cards-daemon && pm2 save`

### 4. Close the terminals

- [ ] Each Claude terminal ends with `/session-end` or is closed; it resumes with `claude --resume "<name>"`.
- [ ] `tmux kill-session -t godworld` once nothing is mid-run.
- **Undo:** recreate the windows per `.claude/TERMINAL.md` §The terminals.

### 5. Stop the spend

- [ ] After steps 2–3, OpenRouter, Anthropic API, Supermemory and NotebookLM usage falls to what you do by hand. Pausing or cancelling a plan is done in each account, not on the server.
- [ ] Server: keep it running to come back fast, or power it off after the step-1 snapshot (a snapshot costs far less than a running droplet). Powered off, nothing on it runs and the Tailscale address goes dark.
- **Undo:** power the droplet on (or restore the snapshot); steps 2–3 undo.

### 6. The world

- The sheets stay as they are. The engine does not move unless a Cycle is fired from the sheet. No step here touches the Apps Script project or its triggers.

## Coming back

1. Power on the server (if off).
2. `crontab /root/crontab-before-dark-2026-11-28.txt`
3. `pm2 start mags-bot godworld-dashboard wd-cards-daemon && pm2 save`
4. Open the terminals; boot runs the ready check.
