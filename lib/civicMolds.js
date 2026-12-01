'use strict';
// civic.51 motions — the Node mirror of the engine's mold reader
// (phase01-config/engine94SheetContract.js parseCivicMold_ / civicMolds_). One
// World_Config row per mold: civicMold_<name> = cost=<dollars>;run=<Cycles>;<channel>=<delta>[;…].
// Parity with the engine is pinned by scripts/civicFloor.test.js.
const MOLD_SHAPE = /^cost=\d+;run=\d+(;(sentiment|retail|nightlife|traffic|publicSpaces|communityEngagement|schoolQuality)=-?\d*\.?\d+)+$/;
const CHANNEL_WORDS = {
  sentiment: 'mood', retail: 'retail', nightlife: 'nightlife', traffic: 'foot traffic',
  publicSpaces: 'public spaces', communityEngagement: 'community engagement', schoolQuality: 'school quality',
};

function parseMold(text) {
  const raw = String(text == null ? '' : text).trim();
  if (!MOLD_SHAPE.test(raw)) throw new Error('civic.51: malformed mold text on World_Config (not cost=;run=;channel=…) — "' + raw.slice(0, 60) + '"');
  const out = { cost: 0, run: 0, effects: {} };
  for (const part of raw.split(';')) {
    const [k, v] = part.split('=');
    const n = Number(v);
    if (k === 'cost') out.cost = n; else if (k === 'run') out.run = n; else out.effects[k] = n;
  }
  if (!(out.run >= 1)) throw new Error('civic.51: malformed mold on World_Config — run is missing or under 1 Cycle');
  return out;
}

// rows: World_Config as [[Key, Value, …], …] (header row tolerated) or [{Key, Value}, …]
function moldsFromConfigRows(rows) {
  const cfg = {};
  for (const r of rows || []) {
    const k = String(Array.isArray(r) ? r[0] : r && r.Key || '').trim();
    if (k) cfg[k] = Array.isArray(r) ? r[1] : r.Value;
  }
  const molds = {};
  for (const k of Object.keys(cfg)) {
    const m = /^civicMold_([a-z][a-z0-9-]*)$/.exec(k);
    if (m) molds[m[1]] = parseMold(cfg[k]);
  }
  const failFactor = Number(cfg.civicMoldFailFactor), votesNeeded = Number(cfg.civicMotionVotesNeeded);
  if (!(failFactor >= -1 && failFactor <= 0)) throw new Error('civic.51: World_Config civicMoldFailFactor missing or outside -1..0');
  if (!(votesNeeded >= 1 && votesNeeded <= 9 && Math.floor(votesNeeded) === votesNeeded)) throw new Error('civic.51: World_Config civicMotionVotesNeeded missing or not 1..9');
  return { molds, failFactor, votesNeeded, on: Number(cfg.civicMotionsOn) === 1 };
}

function money(n) {
  if (n >= 1e9) return '$' + +(n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + +(n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return '$' + +(n / 1e3).toFixed(1) + 'K';
  return '$' + n;
}
const signed = n => (n > 0 ? '+' : '') + +n.toFixed(3);

// "shopping — $15M from the treasury, runs 10 Cycles. If it passes, each Cycle (fading): retail +0.1, …. If it fails: retail -0.06, …."
function moldLine(key, mold, failFactor) {
  const each = f => Object.keys(mold.effects).map(k => (CHANNEL_WORDS[k] || k) + ' ' + signed(mold.effects[k] * f)).join(', ');
  return key + ' — ' + money(mold.cost) + ' from the treasury, runs ' + mold.run + ' Cycle' + (mold.run === 1 ? '' : 's') +
    '. If it passes, on its neighborhoods each Cycle (fading): ' + each(1) + '. If it fails: ' + each(failFactor) + ', nothing spent.';
}

// The weekday pack and the Sunday fold read the molds off the weekly dump (output/beats/Civic_Motion_Config.jsonl — the motion keys of World_Config only).
// null = no dump, no mold keys yet, or a malformed one: every caller then behaves as before motions.
function loadMoldsFromBeats(root) {
  const fs = require('fs'), path = require('path');
  const f = path.join(root, 'output', 'beats', 'Civic_Motion_Config.jsonl');
  if (!fs.existsSync(f)) return null;
  try {
    const rows = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
    return moldsFromConfigRows(rows);
  } catch (_) { return null; }
}

module.exports = { loadMoldsFromBeats, MOLD_SHAPE, CHANNEL_WORDS, parseMold, moldsFromConfigRows, moldLine, money };
