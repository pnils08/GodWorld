#!/usr/bin/env node
'use strict';

/**
 * undockedStandings.js — UNDOCKED standings recompute (plan §2.5 decision 3,
 * docs/plans/2026-08-07-spacemolt-game-show.md; Mike sign-off 2026-08-18).
 *
 * Deterministic full recompute: Undocked_Feed rows -> Undocked_Standings tab.
 * No incremental state, no "applied" bookkeeping — every run derives the whole
 * table from the feed tab, so a re-run after any upstream correction converges
 * (same doctrine as loadUndockedFeed_: the tab is the authority).
 *
 * This is the accumulation layer only — the casino-4b substrate and the future
 * mobility engine's input. NOTHING promotes on these numbers yet (§2.4 build
 * split: the mobility engine gets its own daylight design).
 *
 * Columns: Rank, POPID, Holder, Episodes, PointsTotal, CreditsTotal,
 * CombatTotal, MishapTotal, BestMagnitude, LastAiredCycle, CyclesLed,
 * CurrentStreak.
 *  - Rank/CyclesLed/CurrentStreak rank on cumulative PointsTotal (the game's
 *    own achievement points), then CreditsTotal, then POPID so the output is
 *    stable under re-runs (builder ruling C, research.31, 2026-10-30).
 *  - CyclesLed replays aired cycles in order: after each TargetCycle's rows
 *    land, the leader logs one led cycle. CurrentStreak is the run of
 *    consecutive aired cycles led up to the latest one. A cycle that aired
 *    before POINTS_FROM_CYCLE keeps the leader it was awarded under the credits
 *    board ("Eric Taveras should not lose what he was awarded" — builder
 *    2026-10-30); from it on, the leader is the points board's.
 *  - pipeline.125 C5 (builder 2026-12-04: "keep weeks already awarded; ties
 *    broken by credits, then first to reach the score"). K = World_Config
 *    undockedGamePointsFrom (0 = off). Two point accumulators, both summed from
 *    the first row: share = Σ(PointsShare ?? PointsDelta), game = Σ PointsDelta.
 *    Aired cycle c < 114 leads by credits; 114 <= c < K (any c >= 114 when K = 0)
 *    by share, then credits, then POPID; c >= K by game, then credits, then
 *    first to reach (the tab row index where the pilot's game total last rose —
 *    the latest of their rows with PointsDelta > 0 among those counted; earlier
 *    row wins; no game points = last), then POPID. The ranked board uses the
 *    game rule once the World_Config cycleCount >= K (the engine's own flip),
 *    else the share rule; PointsTotal is that board's points. Same rule as the
 *    engine loader's leader (loadEventContentLedger.js, pipeline.125 E1).
 *  - pipeline.129 (builder 2026-12-05: "Aired + week so far"): only aired rows
 *    count — TargetCycle <= World_Config cycleCount, the engine loader's cut —
 *    for every column, the replay included. Rows past the cut are the week so
 *    far: in the sidecar beside the board (Week* per row, `week` by POPID),
 *    never ranked, never on the tab.
 *  - Blank CreditsDelta / PointsDelta is NOT zero (nullable by contract) — it
 *    just doesn't move the total. Episodes still counts the flight. A blank
 *    PointsDelta means the pilot's account was not read that night; the next
 *    daily settle fills it. The sidecar carries PointsPending (count of such
 *    nights) so a reader can say the total is not final (codex research.31 F7).
 *
 *  - pipeline.130 (builder 2026-12-05: "Recount after the fire"): --if-behind
 *    recounts only when the world's cycleCount differs from the sidecar's
 *    airedThrough (a fire moved it; no sidecar or an older one counts as
 *    behind), and stands down while the nightly run holds its lock (that run
 *    recounts at its end). Silent when the board is current. Run every 5
 *    minutes by cron, so a Sunday fire's week is on the board before the next
 *    wake reads it, not at 20:30.
 *
 * Usage: node scripts/undockedStandings.js [--dry-run] [--if-behind]
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const sheets = require('../lib/sheets');

const FEED_TAB = 'Undocked_Feed';
const TAB = 'Undocked_Standings';
// Local sidecar (plan (a′) piece 4, 2026-09-08): the same recompute, written
// where the slice builders can read it without a live-sheet call — Nia's
// slice reads this file, never the tab (her data contract is local packs).
const SIDECAR = path.join(__dirname, '..', 'output', 'spacemolt-show', 'standings.json');
// The points board was ruled mid-cycle 114 (C113 had already aired). Cycles
// through 113 were led, and named on air, under the credits board.
const POINTS_FROM_CYCLE = 114;
const HEADERS = ['Rank', 'POPID', 'Holder', 'Episodes', 'PointsTotal', 'CreditsTotal',
  'CombatTotal', 'MishapTotal', 'BestMagnitude', 'LastAiredCycle',
  'CyclesLed', 'CurrentStreak'];

function num(v) {
  if (v === '' || v == null) return null;
  const n = Number(v);
  return isNaN(n) ? null : n;
}

// opts: {gameFrom: K, cycle: World_Config cycleCount}. Absent = K 0: the board
// as before pipeline.125.
function compute(feedRows, opts) {
  const K = Number(opts && opts.gameFrom) || 0;
  const worldCycle = opts && opts.cycle != null ? Number(opts.cycle) : null;
  const gameBoard = K > 0 && worldCycle != null && worldCycle >= K;
  const hdr = feedRows[0];
  const col = name => hdr.indexOf(name);
  const iTarget = col('TargetCycle'), iPop = col('POPID'), iHolder = col('Holder'),
        iEp = col('EpisodeId'), iCredits = col('CreditsDelta'), iPoints = col('PointsDelta'),
        iCombat = col('CombatEvents'), iMishap = col('MishapCount'), iMag = col('Magnitude'),
        iShare = col('PointsShare');
  if (iTarget < 0 || iPop < 0 || iEp < 0) {
    throw new Error(FEED_TAB + ' missing TargetCycle/POPID/EpisodeId — refusing to compute');
  }

  const events = [];
  // pipeline.129 Task 3 (G-EC-p125c; builder 2026-12-05: "Aired + week so far"): the board counts only rows that
  // have aired — TargetCycle <= the world's cycle, the engine loader's cut (loadUndockedFeed_) — so the board, its
  // led weeks and its streak name the leader the citizens' lines name. Before, every tab row counted: a mid-week
  // night could tip the board's leader away from the engine's, and the led-weeks replay counted the week not yet
  // aired as led. A row past the cut goes to `week` (the week so far, beside the board, never ranked).
  const week = {};
  for (let r = 1; r < feedRows.length; r++) {
    const row = feedRows[r];
    const pop = String(row[iPop] == null ? '' : row[iPop]).trim().toUpperCase();
    const ep = String(row[iEp] == null ? '' : row[iEp]).trim();
    const target = num(row[iTarget]);
    if (!pop || !ep || target == null) continue;
    if (worldCycle != null && target > worldCycle) {
      const w = week[pop] || (week[pop] = { holder: '', nights: 0, points: 0, pointsPending: 0, credits: 0, target });
      w.nights++;
      const h = iHolder >= 0 ? String(row[iHolder] || '').trim() : '';
      if (h) w.holder = h;
      const pts = iPoints >= 0 ? num(row[iPoints]) : null;
      if (pts != null) w.points = Math.round((w.points + pts) * 100) / 100; else w.pointsPending++;
      const cr = num(row[iCredits]);
      if (cr != null) w.credits += cr;
      if (target > w.target) w.target = target;
      continue;
    }
    events.push({
      pop, ep, target,
      holder: iHolder >= 0 ? String(row[iHolder] || '').trim() : '',
      credits: num(row[iCredits]),
      points: iPoints >= 0 ? num(row[iPoints]) : null,
      share: iShare >= 0 ? num(row[iShare]) : null,
      row: r, // the tab's physical row order (P1: flight order) — "first to reach"
      combat: num(row[iCombat]) || 0,
      mishaps: num(row[iMishap]) || 0,
      magnitude: num(row[iMag]),
    });
  }

  const pilots = {};
  const byCycle = {};
  for (const e of events) {
    const p = pilots[e.pop] || (pilots[e.pop] = {
      pop: e.pop, holder: '', episodes: 0, points: 0, sharePoints: 0, pointsPending: 0, credits: 0, combat: 0,
      mishaps: 0, bestMag: null, lastAired: null, reach: null,
    });
    p.episodes++;
    if (e.holder) p.holder = e.holder;
    if (e.credits != null) p.credits += e.credits;
    if (e.points != null) p.points += e.points;
    else p.pointsPending++;
    const sv = e.share != null ? e.share : e.points;
    if (sv != null) p.sharePoints += sv;
    if (e.points > 0 && (p.reach == null || e.row > p.reach)) p.reach = e.row;
    p.combat += e.combat;
    p.mishaps += e.mishaps;
    if (e.magnitude != null && (p.bestMag == null || e.magnitude > p.bestMag)) p.bestMag = e.magnitude;
    if (p.lastAired == null || e.target > p.lastAired) p.lastAired = e.target;
    (byCycle[e.target] || (byCycle[e.target] = [])).push(e);
  }

  // Replay aired cycles for CyclesLed / CurrentStreak.
  const cycles = Object.keys(byCycle).map(Number).sort((a, b) => a - b);
  const running = {};
  const runningPts = {};  // share accumulator: Σ(PointsShare ?? PointsDelta)
  const runningGame = {}; // game accumulator: Σ PointsDelta
  const reach = {};       // latest counted row with PointsDelta > 0
  const led = {};
  let lastLeader = null;
  let streak = 0;
  for (const c of cycles) {
    for (const e of byCycle[c]) {
      if (e.credits != null) running[e.pop] = (running[e.pop] || 0) + e.credits;
      else if (!(e.pop in running)) running[e.pop] = 0;
      runningPts[e.pop] = (runningPts[e.pop] || 0) + ((e.share != null ? e.share : e.points) || 0);
      runningGame[e.pop] = (runningGame[e.pop] || 0) + (e.points || 0);
      if (e.points > 0 && (reach[e.pop] == null || e.row > reach[e.pop])) reach[e.pop] = e.row;
    }
    const byGame = K > 0 && c >= K;
    const byPoints = c >= POINTS_FROM_CYCLE;
    const leader = Object.keys(running).sort(byGame
      ? (a, b) => gameOrder(runningGame[a], runningGame[b], running[a], running[b], reach[a], reach[b], a, b)
      : (a, b) => (byPoints ? (runningPts[b] - runningPts[a]) : 0) || (running[b] - running[a]) || (a < b ? -1 : 1))[0];
    if (leader) {
      led[leader] = (led[leader] || 0) + 1;
      streak = leader === lastLeader ? streak + 1 : 1;
      lastLeader = leader;
    }
  }

  const ranked = Object.values(pilots).sort(gameBoard
    ? (a, b) => gameOrder(a.points, b.points, a.credits, b.credits, a.reach, b.reach, a.pop, b.pop)
    : (a, b) => (b.sharePoints - a.sharePoints) || (b.credits - a.credits) || (a.pop < b.pop ? -1 : 1));
  const rows = ranked.map((p, i) => [
    i + 1, p.pop, p.holder, p.episodes, gameBoard ? p.points : p.sharePoints, p.credits, p.combat, p.mishaps,
    p.bestMag == null ? '' : p.bestMag, p.lastAired == null ? '' : p.lastAired,
    led[p.pop] || 0, p.pop === lastLeader ? streak : 0,
  ]);
  // Sidecar-only (not a tab column): nights whose points are not read yet.
  rows.pending = Object.fromEntries(ranked.map(p => [p.pop, p.pointsPending]));
  rows.board = gameBoard ? 'game' : 'share';
  // Sidecar-only: the week so far, by POPID — every pilot with a row past the cut, on the board or not yet.
  rows.week = week;
  return rows;
}

// pipeline.125 C5 (build plan §agy B7) — the game board's order, the same in
// the engine loader: game points desc, credits desc, first to reach asc (the
// row index; a pilot with no game points has none and sorts last), POPID asc.
function gameOrder(ptsA, ptsB, crA, crB, reachA, reachB, popA, popB) {
  if (ptsB !== ptsA) return ptsB - ptsA;
  if (crB !== crA) return crB - crA;
  const ra = reachA == null ? Infinity : reachA, rb = reachB == null ? Infinity : reachB;
  if (ra !== rb) return ra < rb ? -1 : 1;
  return popA < popB ? -1 : popA > popB ? 1 : 0;
}

// research.31: the live grid was exactly 11 columns wide (2026-10-30) and the
// board is now 12. Widen it (appendDimension only adds), never shrink.
async function writeGrown(tab, values) {
  try {
    await sheets.updateRangeByPosition(tab, 1, 0, values); // startCol is 0-indexed: col A
  } catch (e) {
    const m = /exceeds grid limits.*max columns: (\d+)/i.exec(e && e.message || '');
    const need = m ? values[0].length - Number(m[1]) : 0;
    if (!(need > 0)) throw e;
    const ids = await sheets.getSheetIds([tab]);
    await sheets.batchUpdateSpreadsheet([{ appendDimension: {
      sheetId: ids[tab], dimension: 'COLUMNS', length: need } }]);
    await sheets.updateRangeByPosition(tab, 1, 0, values);
  }
}

// pipeline.130: the board is behind when the sidecar's cut is not the world's cycle. No sidecar, an unreadable one, or
// one written before UNDOCKED-STANDINGS/3 (no airedThrough) is behind — a recount is always safe (full recompute).
function boardBehind(sidecar, cycle) {
  return !(sidecar && Number(sidecar.airedThrough) === Number(cycle));
}
function cutOf(side) {
  return side && side.airedThrough != null ? 'board aired through C' + side.airedThrough : 'no board cut on file';
}
function readSidecar(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}
// The nightly run's lock (cron-undocked-run.js LOCK) with a live pid: that run pushes rows and recounts at its end, so a
// recount now could write a board missing its newest row. A lock whose pid is gone is not held (the runner clears it).
const RUN_LOCK = path.join(__dirname, '..', 'output', 'spacemolt-show', '.orchestrator.lock');
function runHolding(lockPath) {
  let pid;
  try { pid = Number(String(fs.readFileSync(lockPath, 'utf8')).trim()); } catch (e) { return false; }
  if (!(Number.isInteger(pid) && pid > 0)) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return !!(e && e.code === 'EPERM'); }
}

async function main() {
  const dryRun = process.argv.includes('--dry-run');
  const ifBehind = process.argv.includes('--if-behind');
  // pipeline.125 C5: K and the world's cycle from World_Config (one read).
  const cfg = await sheets.getSheetAsObjects('World_Config');
  const cc = cfg.find(r => String(r.Key) === 'cycleCount');
  const cycle = cc ? Number(cc.Value) : NaN;
  // pipeline.129 Task 3: the cycle is the board's cut (aired = TargetCycle <= cycle) whatever K is — no cycle, no board.
  if (!(Number.isFinite(cycle) && cycle >= 1)) throw new Error('World_Config.cycleCount unreadable — the board cannot tell which nights have aired');
  if (ifBehind) {
    const side = readSidecar(SIDECAR);
    if (!boardBehind(side, cycle)) return; // current: no line, no write (runs every 5 minutes)
    if (runHolding(RUN_LOCK)) {
      console.log('[standings ' + new Date().toISOString() + '] behind (' + cutOf(side) + ', world C' + cycle +
        ') — the nightly run holds its lock and recounts at its end; standing down');
      return;
    }
    console.log('[standings ' + new Date().toISOString() + '] behind: ' + cutOf(side) + ', world C' + cycle + ' — recounting');
  }
  const K = (await require('./undockedDials').read({ rows: cfg, log: m => console.log('[standings] dials: ' + m) })).undockedGamePointsFrom;
  const feed = await sheets.getSheetData(FEED_TAB);
  if (!feed || !feed.length) throw new Error(FEED_TAB + ' unreadable — refusing to compute');
  const rows = compute(feed, { gameFrom: K, cycle });
  console.log('[standings] aired through C' + cycle + '; the week so far (not ranked): ' +
    (Object.keys(rows.week).length ? Object.entries(rows.week).map(([p, w]) => (w.holder || p) + ' ' + w.nights + ' night(s), ' +
      w.points + ' pts' + (w.pointsPending ? ' (+' + w.pointsPending + ' unread)' : '')).join('; ') : 'none'));
  if (K > 0) console.log('[standings] game points from TargetCycle ' + K + '; cycle ' + cycle + ' — the board ranks on ' + rows.board + ' points');
  // Feed rows pushed before the holder fix carry a blank Holder; resolve by POPID
  // against the ledger (the world's record) so the board never shows a bare ID.
  // pipeline.129 (agy F4): the week so far is named the same way.
  const led = (rows.some(r => !r[2]) || Object.values(rows.week).some(w => !w.holder)) ? await sheets.getSheetData('Simulation_Ledger') : null;
  if (led && led.length) {
    const h = led[0], iP = h.indexOf('POPID'), iF = h.indexOf('First'), iL = h.indexOf('Last');
    const byPop = {};
    for (let i = 1; i < led.length; i++) {
      const id = String(led[i][iP] || '').trim().toUpperCase();
      if (id) byPop[id] = (String(led[i][iF] || '').trim() + ' ' + String(led[i][iL] || '').trim()).trim();
    }
    rows.forEach(r => { if (!r[2] && byPop[r[1]]) r[2] = byPop[r[1]]; });
    Object.entries(rows.week).forEach(([p, w]) => { if (!w.holder && byPop[p]) w.holder = byPop[p]; });
  }
  console.log('[standings] ' + rows.length + ' pilot(s):');
  rows.forEach(r => console.log('  #' + r[0] + ' ' + r[2] + ' (' + r[1] + ') — ' +
    r[3] + ' ep, points ' + r[4] + ', credits ' + r[5] + ', led ' + r[10] + ', streak ' + r[11]));
  if (dryRun) { console.log('[standings] dry-run — no write'); return; }

  const existing = await sheets.getSheetData(TAB).catch(() => null);
  if (!existing) {
    await sheets.createSheet(TAB, HEADERS);
  }
  // Full overwrite from row 1; pad with blank rows so a shrinking table never
  // leaves stale pilots behind (recompute means recompute).
  const values = [HEADERS].concat(rows);
  const oldLen = existing ? existing.length : 0;
  while (values.length < oldLen) values.push(HEADERS.map(() => ''));
  await writeGrown(TAB, values);

  // Verify-after-write (engine rule): read back and confirm shape.
  const back = await sheets.getSheetData(TAB);
  // pipeline.130 (agy F2b): count the read-back rows that carry a POPID this run wrote — the same rows compute()
  // emits, whatever their shape — so a row the board accepts can never fail its own verify every 5 minutes.
  const wrote = new Set(rows.map(r => String(r[1])));
  const gotRows = back.slice(1).filter(r => wrote.has(String(r[1] || ''))).length;
  if (gotRows !== rows.length) {
    throw new Error('verify failed: wrote ' + rows.length + ' pilot rows, read back ' + gotRows);
  }
  console.log('[standings] ' + TAB + ' updated + verified (' + rows.length + ' rows)');

  // Sidecar for the slice builders (same data, local file, no sheet read).
  // Written whole (temp + rename, pipeline.125 C4): a two-pilot night ends near
  // the 21:30 wake, which reads this file (undockedShowRecord) — never a torn one.
  fs.mkdirSync(path.dirname(SIDECAR), { recursive: true });
  const tmp = SIDECAR + '.tmp.' + process.pid; // pipeline.130 (agy F2a): two overlapping recounts never share a temp file
  // UNDOCKED-STANDINGS/3 (pipeline.129): rows = the aired board (TargetCycle <= airedThrough); each row carries the
  // pilot's week so far beside it (Week*: nights past the cut, their read points, unread nights, credits — never
  // ranked); `week` holds every pilot with nights past the cut, newcomers not yet on the board included.
  const wk = p => rows.week[p] || null;
  fs.writeFileSync(tmp, JSON.stringify({
    v: 'UNDOCKED-STANDINGS/3',
    computedAt: new Date().toISOString(),
    airedThrough: cycle,
    week: Object.fromEntries(Object.entries(rows.week).map(([p, w]) => [p, {
      Holder: w.holder, TargetCycle: w.target, Nights: w.nights, Points: w.points, PointsPending: w.pointsPending, Credits: w.credits,
    }])),
    rows: rows.map(r => ({
      Rank: r[0], POPID: r[1], Holder: r[2], Episodes: r[3], PointsTotal: r[4], CreditsTotal: r[5],
      CombatTotal: r[6], MishapTotal: r[7],
      BestMagnitude: r[8] === '' ? null : r[8], LastAiredCycle: r[9] === '' ? null : r[9],
      CyclesLed: r[10], CurrentStreak: r[11], PointsPending: rows.pending[r[1]] || 0,
      WeekNights: wk(r[1]) ? wk(r[1]).nights : 0, WeekPoints: wk(r[1]) ? wk(r[1]).points : 0,
      WeekPointsPending: wk(r[1]) ? wk(r[1]).pointsPending : 0, WeekCredits: wk(r[1]) ? wk(r[1]).credits : 0,
    })),
  }, null, 2) + '\n');
  fs.renameSync(tmp, SIDECAR);
  console.log('[standings] sidecar written: ' + path.relative(path.join(__dirname, '..'), SIDECAR));
}

module.exports = { compute, gameOrder, HEADERS, POINTS_FROM_CYCLE, boardBehind, runHolding };

if (require.main === module) {
  main().catch(e => {
    console.error('[standings ' + new Date().toISOString() + '] FATAL: ' + (e && e.message || e)); // agy F1: dated on a 5-min cron
    process.exit(1);
  });
}
