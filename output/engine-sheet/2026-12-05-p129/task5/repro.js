'use strict';
// pipeline.129 Task 5 (G-EC-p125f) — offline repro. No network, no model, no Sheets, never calls main().
// A fake Undocked_Feed tab + a fake engine fire (Phase 2 reads rows at TargetCycle == the new Cycle; Phase 10 writes
// cycleCount) drive the REAL gate (scripts/undockedShowGate.js) in a temp root, with lib/sheets stubbed in the
// require cache. Two pilots a night; the fire lands at a chosen point.
//   OLD = the base commit's step 5–6 lines verbatim (enqueueStagedDir(cycle) / autoDecide(cycle) /
//         pushFeed(cycle, target), target = start read + 1), with only the temp root added.
//   NEW = gateAndPush from scripts/cron-undocked-run.js (one cycleCount read per pilot).
// Run: node output/engine-sheet/2026-12-05-p129/task5/repro.js
const fs = require('fs');
const os = require('os');
const path = require('path');

const WT = path.resolve(__dirname, '../../../..');
const ARCHIVE = '/root/GodWorld/output/spacemolt-show/staged/archive'; // read-only source of two real adapter files
const PILOT_FILES = ['undocked-pop00127-2026-12-04T02-30-33.json', 'undocked-pop00151-2026-12-05T02-30-29.json'];

// ---- fake world ------------------------------------------------------------
const world = { cycleCount: 118, tab: null, aired: {}, reads: 0 };
const sheetsStub = {
  async getSheetData(tab) {
    if (tab !== 'Undocked_Feed') throw new Error('stub: unexpected tab ' + tab);
    return world.tab.map(r => r.slice());
  },
  async appendRows(tab, rows) {
    if (tab !== 'Undocked_Feed') throw new Error('stub: unexpected tab ' + tab);
    rows.forEach(r => world.tab.push(r.slice()));
  },
  async getSheetAsObjects() { throw new Error('stub: no other sheet reads in the repro'); },
};
require.cache[path.join(WT, 'lib', 'sheets.js')] = { id: 'stub', filename: path.join(WT, 'lib', 'sheets.js'), loaded: true, exports: sheetsStub };

const G = require(path.join(WT, 'scripts', 'undockedShowGate.js'));
const RUN = require(path.join(WT, 'scripts', 'cron-undocked-run.js')); // main() is never called

// The engine fire, split at its two sheet touches.
function firePhase2() { // loadUndockedFeed_: rows with TargetCycle == the Cycle being fired
  const c = world.cycleCount + 1;
  const h = world.tab[0], iT = h.indexOf('TargetCycle'), iE = h.indexOf('EpisodeId');
  world.aired[c] = world.tab.slice(1).filter(r => Number(r[iT]) === c).map(r => r[iE]);
  world.firing = c;
}
function firePhase10() { world.cycleCount = world.firing; world.firing = null; } // cycleCount lands on the sheet
function fireWhole() { firePhase2(); firePhase10(); }

function freshRoot() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p129-t5-'));
  for (const d of ['staged', 'intake', 'feed']) fs.mkdirSync(path.join(root, 'output', 'spacemolt-show', d), { recursive: true });
  return root;
}
function stage(root, k) { // the adapter's output for pilot k lands in staged/
  fs.copyFileSync(path.join(ARCHIVE, PILOT_FILES[k]), path.join(root, 'output', 'spacemolt-show', 'staged', PILOT_FILES[k]));
}

async function oldGate(cycle, target, root) { // base dd73df960 flyOne steps 5–6, root added
  G.enqueueStagedDir(cycle, root);
  const auto = G.autoDecide(cycle, root);
  if (auto.approved.length) await G.pushFeed(cycle, target, root);
}
async function newGate(cycle, target, root) {
  await RUN.gateAndPush({ cycle, target }, {
    gate: G, root, log: m => lines.push('    ' + m),
    readCycle: async () => { world.reads++; return world.cycleCount; },
  });
}
let lines = [];

// scenario: when the fire lands relative to the two pilots
//   none     — no fire during the run (control)
//   between  — the fire runs whole during pilot 2's flight (after pilot 1's push, before pilot 2's gate)
//   inFire   — pilot 2's gate runs inside the fire: Phase 2 already read the tab, Phase 10 not yet written
async function night(mode, scenario) {
  world.cycleCount = 118; world.aired = {}; world.reads = 0; world.firing = null;
  world.tab = [G.TAB_HEADERS.slice()];
  lines = [];
  const root = freshRoot();
  const cycle = world.cycleCount;           // the run's start read (main → currentCycle)
  const target = cycle + 1;
  const gate = mode === 'old' ? oldGate : newGate;

  stage(root, 0); await gate(cycle, target, root);          // pilot 1
  if (scenario === 'between') fireWhole();
  if (scenario === 'inFire') firePhase2();
  stage(root, 1); await gate(cycle, target, root);          // pilot 2
  if (scenario === 'inFire') firePhase10();
  if (scenario === 'none') fireWhole();                      // the week's fire after the run
  fireWhole();                                               // and the next week's

  const h = world.tab[0], iT = h.indexOf('TargetCycle'), iE = h.indexOf('EpisodeId'), iP = h.indexOf('POPID');
  const airedIn = ep => Object.keys(world.aired).filter(c => world.aired[c].includes(ep));
  const intake = fs.readdirSync(path.join(root, 'output', 'spacemolt-show', 'intake'))
    .map(f => JSON.parse(fs.readFileSync(path.join(root, 'output', 'spacemolt-show', 'intake', f), 'utf8')));
  const out = world.tab.slice(1).map(r => {
    const a = airedIn(r[iE]);
    const ik = intake.find(x => x.FeedEvent && x.FeedEvent.EpisodeId === r[iE]);
    return '  ' + r[iP] + ' ' + r[iE] + '  TargetCycle=' + r[iT] + '  intake Cycle=' + (ik && ik.Cycle) +
      '  aired in fire ' + (a.length ? a.join(',') : 'NONE — ORPHANED');
  });
  fs.rmSync(root, { recursive: true, force: true });
  return { out, reads: world.reads, log: lines };
}

(async () => {
  for (const scenario of ['none', 'between', 'inFire']) {
    for (const mode of ['old', 'new']) {
      const r = await night(mode, scenario);
      console.log('[' + scenario + ' / ' + mode + ']' + (mode === 'new' ? ' (cycleCount reads by the gate: ' + r.reads + ')' : ''));
      r.log.filter(l => /cycle:|push:/.test(l)).forEach(l => console.log(l));
      r.out.forEach(l => console.log(l));
    }
  }
  // A failed re-read throws before the gate: nothing enqueued, nothing pushed, the night stays in staged/ for the
  // next run's sweep (at that run's cycle and target).
  world.tab = [G.TAB_HEADERS.slice()];
  const root = freshRoot();
  stage(root, 0);
  let err = null;
  try {
    await RUN.gateAndPush({ cycle: 118, target: 119 }, { gate: G, root, log: () => {},
      readCycle: async () => { throw new Error('World_Config.cycleCount unreadable'); } });
  } catch (e) { err = e; }
  const n = p => fs.readdirSync(path.join(root, 'output', 'spacemolt-show', p)).filter(f => f.endsWith('.json')).length;
  console.log('[readFails / new] threw: ' + (err && err.message) + ' | staged ' + n('staged') + ', intake ' + n('intake') +
    ', tab rows ' + (world.tab.length - 1));
  fs.rmSync(root, { recursive: true, force: true });
})().catch(e => { console.error(e); process.exit(1); });
