'use strict';
// civic.51 motions — the Node mirror of the engine's mold reader
// (phase01-config/engine94SheetContract.js parseCivicMold_ / civicMolds_). One
// World_Config row per mold: civicMold_<name> = cost=<dollars>;run=<Cycles>;<channel>=<delta>[;…].
// Parity with the engine is pinned by scripts/civicFloor.test.js.
const MOLD_SHAPE = /^cost=\d+;run=\d+(;(sentiment|retail|nightlife|traffic|publicSpaces|communityEngagement|schoolQuality|health|housing|business)=-?\d*\.?\d+)+$/;
const CHANNEL_WORDS = {
  sentiment: 'mood', retail: 'retail', nightlife: 'nightlife', traffic: 'foot traffic',
  publicSpaces: 'public spaces', communityEngagement: 'community engagement', schoolQuality: 'school quality',
};
// health is not a number added to the hood: a pass eases illness there (the engine's relief map), a fail lands none of it
// housing eases the hood's HousingPressure and business lifts its shops' resting growth, both on a pass only (civic.51 M18)
const PASS_ONLY = { health: 1, housing: 1, business: 1 };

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
  const floorCycles = Number(cfg.civicMotionFloorCycles);
  if (!(floorCycles >= 0 && floorCycles <= 52 && Math.floor(floorCycles) === floorCycles)) throw new Error('civic.51: World_Config civicMotionFloorCycles missing or not 0..52');
  return { molds, failFactor, votesNeeded, floorCycles, on: Number(cfg.civicMotionsOn) === 1, sign: mayorSignFromConfig(cfg) };
}

// civic.55 — the Node mirror of the engine's civicMayorSignConfig_ (engine94SheetContract.js); parity pinned by
// scripts/civicMayorDesk.test.js. Off (absent or 0): { on: false } and nothing waits on the Mayor.
function mayorSignFromConfig(cfg) {
  const on = Number(cfg.civicMayorSignOn) === 1;
  if (!on) return { on: false, from: 0, overrideVotes: 0 };
  const from = Number(cfg.civicMayorSignFromCycle);
  if (!(from >= 1 && Math.floor(from) === from)) throw new Error('civic.55: World_Config civicMayorSignOn is 1 but civicMayorSignFromCycle is not a Cycle (>= 1)');
  const ov = Number(cfg.civicMotionOverrideVotes);
  if (!(ov >= 1 && ov <= 9 && Math.floor(ov) === ov)) throw new Error('civic.55: World_Config civicMotionOverrideVotes missing or not 1..9');
  return { on: true, from, overrideVotes: ov };
}
// civic.55 — does her signature govern a motion voted at voteCycle?
function signGoverns(sign, voteCycle) { return !!(sign && sign.on && sign.from >= 1 && Number(voteCycle) >= sign.from); }

function money(n) {
  if (n >= 1e9) return '$' + +(n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return '$' + +(n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return '$' + +(n / 1e3).toFixed(1) + 'K';
  return '$' + n;
}
const signed = n => (n > 0 ? '+' : '') + +n.toFixed(3);

// "shopping — $15M from the treasury, runs 10 Cycles. If it passes, each Cycle (fading): retail +0.1, …. If it fails: retail -0.06, …."
function moldLine(key, mold, failFactor) {
  const keys = Object.keys(mold.effects).filter(k => !PASS_ONLY[k]);
  const each = f => keys.map(k => (CHANNEL_WORDS[k] || k) + ' ' + signed(mold.effects[k] * f)).join(', ');
  const health = (mold.effects.health > 0 ? '; fewer people fall sick there' : '') +
    (mold.effects.housing > 0 ? '; housing pressure eases there' : '') +
    (mold.effects.business > 0 ? '; its shops grow faster' : '');
  return key + ' — ' + money(mold.cost) + ' from the treasury, runs ' + mold.run + ' Cycle' + (mold.run === 1 ? '' : 's') +
    '. If it passes, on its neighborhoods each Cycle (fading): ' + each(1) + health + '. If it fails: ' + each(failFactor) + ', nothing spent.';
}

// The city's money, as one line a seat is shown (builder 2026-12-01: one treasury, no district books).
// rows: City_Treasury as objects, oldest first. floorCost: what the motions on the floor would cost if all pass (omit off the floor).
function treasuryBalance(rows) {
  for (let i = (rows || []).length - 1; i >= 0; i--) {
    const raw = rows[i] && rows[i].BalanceAfter;
    const n = Number(String(raw == null ? '' : raw).replace(/[$,\s]/g, ''));
    if (String(raw == null ? '' : raw).trim() !== '' && isFinite(n)) return n;
  }
  return null;
}
function treasuryLine(rows, floorCost) {
  const bal = treasuryBalance(rows);
  if (bal === null) return '';
  return 'City treasury: ' + money(bal) + ' on hand.' + (floorCost > 0 ? ' The motions on the floor would cost ' + money(floorCost) + ' if all pass.' : '') +
    ' A motion the city cannot pay in full lands weaker by the share unpaid.';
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

// civic.55 T4 — what a motion costs: the kind's cost once; the Mayor's (ProposingOffice MAYOR-01) builds in every hood
// it names, the kind's cost once per hood. Engine twin: civicMotionCost_ (applyInitiativeImplementationEffects.js).
function motionCost(mold, proposingOffice, hoods) {
  if (!mold) return 0;
  if (String(proposingOffice == null ? '' : proposingOffice).trim() !== 'MAYOR-01') return mold.cost;
  const list = Array.isArray(hoods) ? hoods : String(hoods == null ? '' : hoods).split(/[,;]+/);
  return mold.cost * Math.max(1, list.map(h => String(h).trim()).filter(Boolean).length);
}
// civic.55 T4 — the Mayor brings a city-wide motion only while her signature is on (her desk is open)
function mayorMayPropose(cfg) { return !!(cfg && cfg.on && cfg.sign && cfg.sign.on && cfg.sign.from >= 1); }

module.exports = { motionCost, mayorMayPropose, mayorSignFromConfig, signGoverns, loadMoldsFromBeats, MOLD_SHAPE, CHANNEL_WORDS, parseMold, moldsFromConfigRows, moldLine, money, treasuryBalance, treasuryLine };
