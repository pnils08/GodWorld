#!/usr/bin/env node
'use strict';

/**
 * undockedHealthcheck.js — UNDOCKED show canary (builder ask 2026-09-08:
 * "so we know if the show isn't running").
 *
 * Three checks, all fail-loud:
 *   1. Clerk key — GET /api/registration-code with SPACEMOLT_CLERK_API_KEY.
 *      401 = the key is dead and NO new pilot can be minted (the 2026-09-08
 *      discovery: the draw-1-era key expired/rotated silently). Any non-200
 *      is a failure worth seeing; the body is never printed beyond a
 *      redacted snippet (key material never leaves this process).
 *   2. Episode recency — newest output/spacemolt-show/episodes/ sidecar must
 *      be < 28h old (the flight runs daily 20:30). Stale = last night's
 *      pipeline broke somewhere upstream of this check.
 *   3. Episode count (pipeline.125) — when tonight's run left its receipt
 *      (logs/undocked-night.json), every flight it meant to fly must have a
 *      sidecar newer than the run's start. No receipt from tonight = skipped.
 *
 * One-shot, crontab-scheduled. Exit 0 = healthy, exit 1 = something is wrong
 * (the log line says which). Log: logs/undocked-health.log.
 */

const fs = require('fs');
const path = require('path');
const { loadClerkKey } = require('./undockedMintAccount');

const ROOT = path.resolve(__dirname, '..');
const EP_DIR = path.join(ROOT, 'output', 'spacemolt-show', 'episodes');
// pipeline.121 (agy 2026-11-29 #12): the flight runs 20:30 and this check 21:47, so tonight's sidecar is under two hours
// old when the flight landed; at 28 h last night's sidecar still passed and a crashed flight read healthy for a day
const MAX_EPISODE_AGE_MS = 6 * 60 * 60 * 1000;
// pipeline.125 (agy built-diff F3): the nightly run writes {startedAt, expected} here once it holds its lock. With two
// pilots a night, one fresh sidecar no longer proves the night landed, so tonight's sidecars are counted against it.
const NIGHT_RECEIPT = path.join(ROOT, 'logs', 'undocked-night.json');

// Pure: how many sidecars landed since the run started. null = no usable receipt from tonight (recency check only).
function nightCount(receipt, sidecarMtimes, nowMs) {
  const t0 = receipt ? Date.parse(receipt.startedAt) : NaN;
  const expected = receipt ? Number(receipt.expected) : NaN;
  if (!Number.isFinite(t0) || !(Number.isInteger(expected) && expected >= 1) || nowMs - t0 >= MAX_EPISODE_AGE_MS) return null;
  return { expected, landed: (sidecarMtimes || []).filter(m => m >= t0).length };
}

function sidecarMtimes(dir) {
  let entries;
  try { entries = fs.readdirSync(dir); } catch (_) { return []; }
  return entries.filter(f => f.endsWith('.json') && !f.startsWith('.')).map(f => fs.statSync(path.join(dir, f)).mtimeMs);
}

function classifyKeyStatus(status) {
  if (status === 200) return 'ok';
  if (status === 401 || status === 403) return 'key-dead';
  return 'server-error';
}

function newestEpisodeMtime(dir) {
  let newest = null;
  let entries;
  try { entries = fs.readdirSync(dir); } catch (_) { return null; }
  for (const f of entries) {
    if (!f.endsWith('.json') || f.startsWith('.')) continue;
    const m = fs.statSync(path.join(dir, f)).mtimeMs;
    if (newest === null || m > newest) newest = m;
  }
  return newest;
}

function episodeFresh(mtimeMs, nowMs) {
  return mtimeMs !== null && (nowMs - mtimeMs) < MAX_EPISODE_AGE_MS;
}

function log(msg) {
  console.log('[undocked-health ' + new Date().toISOString() + '] ' + msg);
}

async function main() {
  let failures = 0;

  const key = loadClerkKey();
  if (!key) {
    log('FAIL clerk-key: SPACEMOLT_CLERK_API_KEY not found in env files — minting impossible');
    failures++;
  } else {
    try {
      const r = await fetch('https://game.spacemolt.com/api/registration-code', {
        headers: { authorization: 'Bearer ' + key, accept: 'application/json' }, signal: AbortSignal.timeout(30000),
      });
      const cls = classifyKeyStatus(r.status);
      if (cls === 'ok') {
        log('ok clerk-key: registration endpoint reachable, key accepted');
      } else {
        log('FAIL clerk-key: ' + r.status + ' (' + cls + ') — pilot minting is DOWN until the key is regenerated on the website');
        failures++;
      }
    } catch (e) {
      log('FAIL clerk-key: request error — ' + (e && e.message || e));
      failures++;
    }
  }

  const newest = newestEpisodeMtime(EP_DIR);
  if (episodeFresh(newest, Date.now())) {
    log('ok episode-recency: latest sidecar ' + Math.round((Date.now() - newest) / 3600000) + 'h old');
  } else {
    log('FAIL episode-recency: ' + (newest === null
      ? 'no episode sidecars at all'
      : 'latest sidecar ' + Math.round((Date.now() - newest) / 3600000) + 'h old (>6h) — tonight\'s flight did not land'));
    failures++;
  }

  let receipt = null;
  try { receipt = JSON.parse(fs.readFileSync(NIGHT_RECEIPT, 'utf8')); } catch (_) { /* absent or unreadable: recency only */ }
  const night = nightCount(receipt, sidecarMtimes(EP_DIR), Date.now());
  if (night && night.landed >= night.expected) {
    log('ok episode-count: ' + night.landed + ' of ' + night.expected + ' flight(s) landed tonight');
  } else if (night) {
    log('FAIL episode-count: ' + night.landed + ' of ' + night.expected + ' flight(s) landed since the run started at ' + receipt.startedAt +
      ' — a pilot\'s flight did not land' + (fs.existsSync(path.join(ROOT, 'output', 'spacemolt-show', '.orchestrator.lock')) ? ' (the run still holds its lock)' : ''));
    failures++;
  }

  if (failures) {
    log('UNHEALTHY — ' + failures + ' check(s) failing');
    process.exit(1);
  }
  log('healthy');
}

module.exports = { classifyKeyStatus, newestEpisodeMtime, episodeFresh, MAX_EPISODE_AGE_MS, NIGHT_RECEIPT, nightCount };

if (require.main === module) {
  main().catch(e => { log('FATAL: ' + (e && e.message || e)); process.exit(1); });
}
