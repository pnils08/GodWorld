#!/usr/bin/env node
/* citizen-wake — the rotating-citizen wake loop (citizen-loop Phase 2, engine-sheet S262).
 *
 * Mags keeps her nightly reflection (scripts/discord-reflection.js, the fixed anchor). THIS wakes a
 * DIFFERENT citizen each run — the variety engine. Each wake: draw one citizen by lottery over the whole
 * ledger (engine.197, builder 2026-10-17: "Any citizen can wake whenever, there are no rules"),
 * assemble THEIR scoped perception (dials -> disposition, their real LifeHistory tail, real
 * co-residents), have them reflect in their own voice (DeepSeek), accrete the prose to their private
 * Supermemory page, and persist the classified tag to Reflection_Intake for the (gated) cycle read.
 *
 * World-perception-triggered, NOT conversation-gated — fixes Mags' "silent on no-conversation days".
 *
 * ── PHASE-1 GATE (hard) ──────────────────────────────────────────────────────────────────────────
 * Perception + reflection + narrative-store + tag-persist ONLY. This script NEVER calls
 * applyTaggedEvent_ and NEVER writes dials/LifeHistory — the dial write-back is the deterministic
 * cycle's job and stays gated behind the Phase-1 daily audit. We only WRITE the tag to the intake;
 * the cycle READING it + applying is the gated half (not built here). Determinism holds: classify +
 * page are wake-side; the cycle later reads a frozen persisted tag, never the LLM.
 *
 * Run: node scripts/citizen-wake.js [--dry-run] [--wake=morning|midday|evening] [--cycle=N] [--pop=POP-XXXXX]
 *   --dry-run : assemble perception + generate the reflection, print it, write NOTHING.
 *   --pop     : force a specific citizen (testing/override) instead of rotation.
 */
require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const sheets = require('/root/GodWorld/lib/sheets');
const dials = require('/root/GodWorld/lib/citizenDials');
const page = require('/root/GodWorld/lib/citizenPage');
const memoryFence = require('/root/GodWorld/lib/memoryFence');
const classifier = require('/root/GodWorld/lib/reflectionClassifier');
const resonance = require('/root/GodWorld/lib/resonanceRecall'); // B4 v1 — scored memory selection (seams Task 2)
const getCurrentCycle = require('/root/GodWorld/lib/getCurrentCycle');
// Task 5 (citizen-loop-deepening, S300): perception assembly extracted to lib/wakePerception —
// shared with scripts/citizenVoice.js (edition voicing) + the Task-6 conversation engine.
const { buildPool, coResidents, loadLifeArc, loadDayMoments, loadSportsSlice, loadNeighborhoodTexture,
  loadBonds, loadFamily, loadHealthState, loadOwnPageReadback, dialTrajectory,
  loadCardAnchor, loadVoiceTexture, renderStanding, renderOwnRecord, loadOwnFeedLines, stationLine, loadOfficeHolders, identityLine,
  loadLivedEvents, renderLivedLine, livedFor, recordLivedSpend, selectWakeCitizen, wakeSeedKey,
  wakeReasonOf, recordLastProv, lastProvFor, loadHoliday, // pipeline.135 — the reason leads the question; the last pool pick is not asked again
  lifeTailOf, loadWeek, shownLifeOf, OWED_RESERVE, chaosOutcomeIndex, owedFrom, owedCandidates, owedFor, owedLivedPrefer, owedShownSet, owedWakesUsed, owedStateFrom, owedJournalLine, owedPageKey, wakeAdmission, owedPageStep, loadOwedRecords, acquireFileLock,
  SHOW_RESERVE, owedFromShow, showCandidates, showWakesUsed, showMarkSpent,
  SPOT_RESERVE, spotCandidates, spotWakesUsed } = require('/root/GodWorld/lib/wakePerception');
const spotPick = require('/root/GodWorld/lib/spotPick'); // engine.356 cut C: the citizen's own pick of a spot
const nextChapter = require('/root/GodWorld/lib/nextChapter'); // engine.338: the builder's question → the citizen's MOVE → an Advancement_Intake1 row // engine.48 T10 + T11; loadFamily loop-doctrine 2026-08-04; loadHealthState engine.101 health slice; pipeline.93 owed; pipeline.95 show
const showRecord = require('./undockedShowRecord'); // pipeline.95 — a pilot's UNDOCKED nights, read from the show's files
const { selectProvocation } = require('/root/GodWorld/lib/provocationBank'); // T5 varied-provocation bank
const { matchBondTargets_ } = require('./bondTargetMatch'); // engine.101 — intake BondTarget (col I) + T4 ripple share one match

const ARGV = process.argv.slice(2);
const DRY = ARGV.includes('--dry-run');
const arg = (k, d) => { const m = ARGV.find((a) => a.startsWith(`--${k}=`)); return m ? m.split('=')[1] : d; };
const WAKE = (arg('wake', 'evening') || 'evening').toLowerCase();
const FORCE_POP = arg('pop', null);
// pipeline.93 — reserved owed wakes a Cycle; --owed-reserve=N overrides the library value (the dry replay).
const OWED_RES = arg('owed-reserve', null) != null ? Math.max(0, Number(arg('owed-reserve')) || 0) : OWED_RESERVE;
const OWED_JOURNAL = path.join(__dirname, '..', 'logs', 'citizen-wake-owed.jsonl'); // owed receipts, append-only, two-phase
// pipeline.95 — an UNDOCKED pilot's wake carries their show record, and a pilot who flew is owed one wake a Cycle from its
// own reserve (builder 2026-10-30). One switch for both; --show-reserve=N overrides the reserve (the dry replay).
// pipeline.125 C4: with no override the reserve follows the show's dials — undockedShowReserve, or the cast
// (undockedCastN) when that is 0 — read in the wake itself (showReserve below); SHOW_RESERVE is the fallback.
const SHOW_WAKE = showRecord.ON;
const SHOW_RES_ARG = !SHOW_WAKE ? 0 : arg('show-reserve', null) != null ? Math.max(0, Number(arg('show-reserve')) || 0) : null;
// The show's reserve this wake: the override, else the dials, else the library constant. Any dial read failure
// (sheet unreadable or a malformed cell) falls back with a loud line — a bad show dial never stops a citizen wake.
async function showReserve() {
  if (SHOW_RES_ARG != null) return SHOW_RES_ARG;
  try {
    const d = await require('./undockedDials').read({ log: (m) => logLine('show dials: ' + m) });
    return require('./undockedDials').showReserveFrom(d);
  } catch (e) {
    logLine('SHOW DIALS UNREADABLE — show reserve falls back to ' + SHOW_RESERVE + ': ' + (e && e.message || e));
    return SHOW_RESERVE;
  }
}
// engine.356 cut C (builder 2026-12-04: "A. A reserved turn") — a citizen owed the spot ask holds one of its own reserved
// wakes a Cycle. Off with the ask, as spotPick.prepare is: no ask file = no reserve. --spot-reserve=N overrides it.
const SPOT_RES = !fs.existsSync(spotPick.ASK_FILE) ? 0 : arg('spot-reserve', null) != null ? Math.max(0, Number(arg('spot-reserve')) || 0) : SPOT_RESERVE;
// pipeline.94 — the page doc is keyed by the wake's weekday too: the store appends a second write under a taken key into
// the first doc, so two same-daypart wakes in one Cycle merged into one. On 2026-10-30 after codex review + re-review.
const PAGE_DAY_KEY = true;
// Append one journal line and read it back; one retry. false = not durable.
function appendOwedJournal(line) {
  for (let t = 0; t < 2; t++) {
    try { fs.appendFileSync(OWED_JOURNAL, line); if (fs.readFileSync(OWED_JOURNAL, 'utf8').includes(line)) return true; } catch (e) { logLine('owed journal write error: ' + e.message); }
  }
  return false;
}
// engine.197 — a child under 7 is not drawn (builder 2026-10-17: "under 7 years old"). Unknown age stays in.
const MIN_WAKE_AGE = 7;

const STATE_FILE = path.join(__dirname, '..', 'logs', 'citizen-wake-state.json');
const LOG_FILE = path.join(__dirname, '..', 'logs', 'citizen-wake.log');
const TENSION_FILE = path.join(__dirname, '..', 'logs', 'citizen-tension-state.json'); // B2 index — page is the durable surface, this skips a page search
const RIPPLE_FILE = path.join(__dirname, '..', 'logs', 'citizen-ripple-state.json'); // engine.48 T4 — cross-citizen ripple register, keyed "from->to"
// A citizen only knows a name the wake handed them — coResidents, the sports slice,
// the edition slice, family, bonds, the ripple line, the card block, page memory.
// So a name in a reflection is normally an ECHO of an injection, not a discovered
// relationship, and there is no way to tell the two apart after the fact because the
// injected set is not stored anywhere. This file stores it: one line per wake, the
// POPIDs whose names were placed in front of that citizen. A name in the reflection
// that is NOT in that line is the only thing that counts as an unprompted mention.
// Consumer: scripts/extractBondsFromWakes.js. Append-only, one JSON object per line.
const OFFERED_FILE = path.join(__dirname, '..', 'logs', 'citizen-wake-offered.jsonl');
const RIPPLE_EXPIRY_CYCLES = 12; // mirrors TENSION_EXPIRY_CYCLES; read by citizen-exchange.js too
const TENSION_CAP = 3;            // open questions carried at once (oldest evicted)
const TENSION_EXPIRY_CYCLES = 12; // unresolved tension fades — silent, no page line (matches archiver retain window)

// Five distinct dayparts — one per cron fire (7:30/12:30/15:30/19:30/21:30).
// Pre-T5 the 5 fires reused 3 frames (15:30->midday, 21:30->evening); afternoon
// + night make all five genuinely distinct (research.19 T5, S273).
// pipeline.111: WAKE_FRAME, loadEditionSlice and buildVoicePrompts live in lib/citizenWakePrompt.js (shared with the interviews)
const { WAKE_FRAME, loadEditionSlice, buildVoicePrompts: buildVoicePromptsFor } = require('/root/GodWorld/lib/citizenWakePrompt');

function logLine(s) {
  const line = `[${new Date().toISOString()}] ${s}\n`;
  try { fs.appendFileSync(LOG_FILE, line); } catch (e) {}
  console.log(s);
}
function loadState() { try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch (e) { return {}; } }
function saveState(st) { try { fs.writeFileSync(STATE_FILE, JSON.stringify(st, null, 2)); } catch (e) {} }

// ---- B2 tension register (seams Task 3) — loop-side only: no dial writes, no sheet writes,
// no LifeHistory writes, never Reflection_Intake. State: { popId: [{q, cy, status}] }.
function loadTensionState() { try { return JSON.parse(fs.readFileSync(TENSION_FILE, 'utf8')); } catch (e) { return {}; } }
function saveTensionState(st) { try { fs.writeFileSync(TENSION_FILE, JSON.stringify(st, null, 2)); } catch (e) {} }
// Open tensions for the prompt, with the silent-expiry pass (mutates state in memory;
// persisted only when a live run saves — dry runs write nothing).
function openTensionsFor(state, popId, cycle) {
  const list = state[popId] || [];
  if (cycle != null) {
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].status === 'open' && (cycle - (Number(list[i].cy) || 0)) >= TENSION_EXPIRY_CYCLES) list.splice(i, 1);
    }
  }
  // pipeline.135 (2026-12-14): every open question the citizen wrote is handed back, whatever it is about
  return list.filter((t) => t.status === 'open').slice(-TENSION_CAP);
}

// ---- engine.48 T4 ripple register — cross-citizen awareness: naming a bonded citizen in a
// reflection leaves a trace THEY perceive at their next wake. Local state only, same
// discipline as tensions (dry runs never touch it; silent expiry at load).
function loadRippleState() { try { return JSON.parse(fs.readFileSync(RIPPLE_FILE, 'utf8')); } catch (e) { return {}; } }
function saveRippleState(st) { try { fs.writeFileSync(RIPPLE_FILE, JSON.stringify(st, null, 2)); } catch (e) {} }
function expireRipples(st, cycle) {
  if (cycle == null) return;
  for (const k of Object.keys(st)) {
    if ((cycle - (Number(st[k] && st[k].cy) || 0)) >= RIPPLE_EXPIRY_CYCLES) delete st[k];
  }
}

// engine.48 T3 — edition read-back: the paper closes the loop back into the woken citizen's
// perception. Named tier (NAMES INDEX row) beats neighborhood tier; no hit -> '' (no filler,
// same omit-rule as loadNeighborhoodTexture).
function buildVoicePrompts(...args) { return buildVoicePromptsFor(...args, WAKE); }   // the wake's part of day, as before

const VOICE_TOKENS = 400, VOICE_TOKENS_QUESTION = 480; // pipeline.124 (builder 2026-12-04: "allow them more room to land their sentences"): was 260 / 340, 17 of 96 live wakes ended mid-sentence; // engine.338: the MOVE line rides after the reflection
// pipeline.124 — the voice may search the citizen's own memory (search_my_memory, bound to the woken POPID in code)
// before it answers. The shared OpenRouter tool loop (lib/openRouterLoop, through lib/citizenVoiceCall), ≤3 reads; a read asked for after that is told
// no and the voice asked again. The reads ride on the wake's log line and its record.
// Which model voices the citizen (builder 2026-12-04, six picked from the writing trial): each citizen keeps one, from
// their POPID (lib/citizenModel.js, pool in scripts/citizen-model-pool.json); their second is the fallback. The env names
// one model for a dry run only (infrastructure.21 trials).
const citizenModel = require('/root/GodWorld/lib/citizenModel');
const voiceModelsFor = (popId) => (DRY && process.env.CITIZEN_VOICE_MODEL) ? [process.env.CITIZEN_VOICE_MODEL, process.env.CITIZEN_VOICE_MODEL] : citizenModel.modelsFor(popId);
let lastVoiceTrace = [], lastVoiceModel = '';
// infrastructure.21 Task 2 cut 1 (D1): the voice call — this file's voiceOnce + generateVoice, moved whole — is
// lib/citizenVoiceCall.js speak(), shared with the interviews, the doors and the exchange. The wake's own path is as before
// the move: class W1, its 120 s request limit, no deadline, no busy waits (a busy refusal goes to the second model, after
// 5 s), its log lines. One retry after a short wait: a provider error, timeout or empty reply is usually transient (the
// 2026-10-12 midday wake lost its citizen to one); a key limit is not. The retry goes to the citizen's second model
// (pipeline.124), so one family's outage does not cost the wake.
// The raw call is the writer's own (required here as voiceOnce did): an anthropic/* model goes direct to Anthropic when
// GODWORLD_CLAUDE_DIRECT=1, as before the move (Mags, POP-00005, on her own Sonnet). The interviews and the exchange do
// not require the writer (agy F1: its argv / seat-file reads at load) and stay on the lib's OpenRouter call.
const { speak } = require('../lib/citizenVoiceCall');
async function generateVoice(system, user, maxTokens, popId) {
  const dw = require('./cron-desk-writer');
  const r = await speak({ popId, system, user, maxTokens: maxTokens || VOICE_TOKENS, temperature: 0.85, memory: true,
    models: voiceModelsFor(popId), cls: 'W1', timeoutMs: 120000, busyWaitsMs: [], log: logLine, callRaw: dw.callOpenRouterRaw });
  lastVoiceTrace = r.searches; lastVoiceModel = r.model;
  return r.text;
}

// engine.338 — the citizen's answer to the builder's question, filed as his next chapter. Reads Business_Ledger (the
// employer by category / the place he named) and Advancement_Intake1 (the header, the one-row-per-citizen dedup);
// writes one move-ledger line (output/citizen-moves/moves_c<N>.jsonl, append-only, status lines) and — on a queued
// move — one Advancement_Intake1 row the next Sunday fire applies through the intake door (engine.338 Task 2c). A dry
// run resolves and reports, writes nothing. A failed read or write lands as a `held` line and a loud log, never a throw:
// the page already holds his words; the move waits in the ledger for a re-file.
const MOVES_DIR = path.join(__dirname, '..', 'output', 'citizen-moves');
const movesFile = (cycle) => path.join(MOVES_DIR, 'moves_c' + cycle + '.jsonl');
// → true when the line is on disk (read back), false otherwise — codex re-review R2: a ledger write that failed is never
// treated as recorded; the caller exits before the page and the receipt, and the next wake asks again.
function appendMoveLine(cycle, line) {
  try {
    fs.mkdirSync(MOVES_DIR, { recursive: true });
    const text = JSON.stringify(line) + '\n';
    fs.appendFileSync(movesFile(cycle), text);
    return fs.readFileSync(movesFile(cycle), 'utf8').includes(text);
  } catch (e) { logLine('next-chapter: move ledger write failed (' + e.message + '): ' + JSON.stringify(line)); return false; }
}
function readMoveLines(cycle) {
  try { return fs.readFileSync(movesFile(cycle), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean); }
  catch (e) { return []; }
}
async function fileNextChapter(c, cycle, question, parsed, dry) {
  const date = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }) /* Central, as the crons date (pipeline.121) */;
  const base = { cycle, date, pop: c.popId, name: c.name, question };
  const say = (s) => logLine('next-chapter: ' + s);
  const NOT_RECORDED = { status: 'held', retry: true, reason: 'ledger-write-failed' };
  // the ledger line is the record of his answer; it lands first, and a line that did not land holds everything after it
  const ledger = (o) => dry ? true : appendMoveLine(cycle, nextChapter.moveLedgerLine(o));
  if (!parsed.move) {
    say(`${c.popId} answered off the vocabulary (${parsed.reason}) — refused, nothing filed`);
    return ledger(Object.assign({ status: 'refused', reason: parsed.reason }, base)) ? { status: 'refused' } : NOT_RECORDED;
  }
  if (parsed.move.role === 'none') {
    say(`${c.popId} declined — no row`);
    return ledger(Object.assign({ status: 'declined', role: 'none' }, base)) ? { status: 'declined' } : NOT_RECORDED;
  }
  let biz = [], adv = [];
  try {
    biz = await sheets.getSheetAsObjects('Business_Ledger');
    adv = await sheets.getSheetData('Advancement_Intake1');
  } catch (e) {
    say(`${c.popId} chose ${parsed.move.role} but the sheets could not be read (${e.message}) — held in the ledger, no row`);
    ledger(Object.assign({ status: 'held', reason: 'read-failed: ' + e.message, role: parsed.move.role, where: parsed.move.where }, base));
    return { status: 'held', retry: true };
  }
  const emp = nextChapter.resolveEmployer(parsed.move.role, parsed.move.where, c, biz);
  const header = adv[0] || [];
  const entry = Object.assign({ role: parsed.move.role, where: parsed.move.where, employerBizId: emp.employerBizId }, base);
  if (nextChapter.hasQueuedRow(adv.slice(1), header, c.first, c.last)) {
    say(`${c.popId} already has a row on Advancement_Intake1 — one row per citizen; held`);
    ledger(Object.assign({ status: 'held', reason: 'row-already-queued' }, entry));
    return { status: 'held' };
  }
  let row;
  try { row = nextChapter.intakeRowFor(header, { first: c.first, last: c.last, role: parsed.move.role, employerBizId: emp.employerBizId, notes: 'his words: ' + nextChapter.notesFrom(parsed.text) }); }
  catch (e) {
    say(`${c.popId}: ${e.message} — held`);
    ledger(Object.assign({ status: 'held', reason: e.message }, entry));
    return { status: 'held' };
  }
  const where = emp.named ? `${emp.named.Name} (${emp.employerBizId})` : `${emp.employerBizId} by the ${emp.rule} rule${parsed.move.where ? ' — "' + parsed.move.where + '" is not on Business_Ledger' : ''}`;
  if (dry) { say(`[dry-run] ${c.popId} would file ${parsed.move.role} / ${nextChapter.POOL[parsed.move.role].clock} / ${where}; row ${JSON.stringify(row.filter(Boolean))}; nothing written`); return { status: 'dry' }; }
  // the `queued` line lands BEFORE the row (R2): a row that lands is always recorded; a line that did not land files no row
  if (!ledger(Object.assign({ status: 'queued' }, entry))) { say(`${c.popId}: the move ledger did not take the queued line — no row filed, the question stays owed`); return NOT_RECORDED; }
  // engine.338: the row is written at column A of the first row past the data, not by the Sheets append call — the
  // append call finds its own "table" and on 2026-11-17 put Wilson Shepard's row nine columns right (name cells blank;
  // the engine skips a nameless row and never clears it). The target row is re-read empty before the write and the
  // row is read back after it.
  try {
    const now = await sheets.getSheetData('Advancement_Intake1');
    const at = now.length + 1; // values.get stops at the last row holding a value
    await sheets.updateRangeByPosition('Advancement_Intake1', at, 0, [row]); // 0-based column: A
    const back = (await sheets.getSheetData('Advancement_Intake1'))[at - 1] || [];
    if (!row.every((v, i) => String(v) === String(back[i] === undefined ? '' : back[i]))) {
      throw new Error('read-back of row ' + at + ' does not match what was written');
    }
  } catch (e) {
    say(`${c.popId}: Advancement_Intake1 append failed (${e.message}) — held`);
    ledger(Object.assign({ status: 'held', reason: 'append-failed: ' + e.message }, entry)); // last line wins: held, not queued
    return { status: 'held', retry: true };
  }
  say(`${c.popId} chose ${parsed.move.role} at ${where} — Advancement_Intake1 row filed; the next fire applies it`);
  return { status: 'queued' };
}

(async () => {
  const cycle = Number(arg('cycle', null)) || (() => { try { return getCurrentCycle(); } catch (e) { return null; } })();
  // pipeline.73 — this Cycle's lived events. engine.197: perception for whoever is drawn, not a slot.
  const livedEvents = cycle ? await loadLivedEvents(cycle) : [];
  if (livedEvents.error) logLine('lived events read failed (non-fatal, no lived line this wake): ' + livedEvents.error);
  const livedList = Array.isArray(livedEvents) ? livedEvents : [];
  // engine.197 — no floors at the wake (builder 2026-10-17): every ledger row with dials, a name and a hood.
  const poolStats = {};
  const ledgerPool = await buildPool({ shapedMin: 0, lifeMinChars: 0, stats: poolStats });
  const forced = String(FORCE_POP || '').toUpperCase();
  const tooYoung = ledgerPool.filter((p) => typeof p.age === 'number' && p.age < MIN_WAKE_AGE && p.popId !== forced).length;
  const pool = ledgerPool.filter((p) => p.popId === forced || !(typeof p.age === 'number' && p.age < MIN_WAKE_AGE));
  logLine(`pool: ${pool.length} of ${poolStats.rows} ledger rows (skipped: dial ${poolStats.dial}, name/hood ${poolStats.nameHood}, rule ${poolStats.rule}, under ${MIN_WAKE_AGE} ${tooYoung}) (wake=${WAKE}, cycle=${cycle}, dry=${DRY}, lived events=${livedList.length})`);
  if (!pool.length) { logLine('empty pool — nothing to wake'); process.exit(0); }

  const state = loadState();
  // pipeline.93 — with owed on, one live wake runs at a time: the lock is held to exit, and an overlapping live
  // wake does not run (it could take the owed citizen's page key first — codex round 4).
  const owedRes = OWED_RES;
  const showRes = await showReserve(); // pipeline.95 — the pilots' reserve shares the journal and the lock (pipeline.125: from the dials)
  const spotRes = SPOT_RES; // engine.356 cut C — so does the spot ask's
  const journalOn = owedRes > 0 || showRes > 0 || spotRes > 0;
  let release = null;
  if (journalOn && !DRY) release = acquireFileLock(OWED_JOURNAL + '.lock', logLine);
  const admit = wakeAdmission({ owedRes: owedRes + showRes + spotRes, dry: DRY, lockTaken: !!release });
  if (admit === 'skip') { logLine('owed lock held by another live wake — this wake does not run (owed on: one live wake at a time)'); process.exit(0); }
  if (release) process.on('exit', release);
  const seedKey = wakeSeedKey(cycle, WAKE, new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }));
  const pageDay = PAGE_DAY_KEY ? page.pageDayOf(new Date()) : null; // one weekday for every page doc this wake writes
  let owed = [], owedView = state, owedAbsorb = true, owedPageKeys = new Set(), held = '';
  if (journalOn && cycle) {
    try {
      let jt = '';
      try { jt = fs.readFileSync(OWED_JOURNAL, 'utf8'); } catch (e) { if (e.code !== 'ENOENT') throw e; }
      const os = owedStateFrom(jt, cycle);
      owedView = Object.assign({}, state, os);
      owedPageKeys = os.pageKeys;
      if (os.unconfirmed.length) logLine(`owed: ${os.unconfirmed.length} receipt(s) pending with no shown/failed line, counted as spent: ${os.unconfirmed.join(',')}`);
    } catch (e) { held = e.message; }
    if (held) logLine('OWED HELD — the owed journal could not be read, no owed slot this wake: ' + held);
    else if (owedRes > 0) {
      const rec = await loadOwedRecords();
      for (const er of rec.errors) logLine('OWED READ FAILED — that tab owes nothing this wake, the next wake retries: ' + er);
      const of = owedFrom(rec, cycle, chaosOutcomeIndex(require('/root/GodWorld/utilities/chaosCarsConfig').VEHICLE_CONFIGS));
      owed = of.owed;
      for (const s of of.skipped) logLine('owed skip: ' + s);
      const unknownSevere = of.unknownTabs.filter((t) => t !== 'Chaos_Cars');
      owedAbsorb = unknownSevere.length === 0;
      if (!owedAbsorb) logLine(`owed absorption held: ${unknownSevere.join(', ')} unread, so whether a listed event fired is unknown — low hits wait`);
    }
  }
  const owedUsed = owedWakesUsed(owedView, cycle);
  const oc = owedCandidates(pool, owed, owedView, livedList, { absorb: owedAbsorb });
  for (const e of oc.notInPool) logLine(`owed ${e.id} ${e.pop}: not in the wake pool (no dials, no name/hood, or under ${MIN_WAKE_AGE}) — not reached`);
  for (const e of oc.unshowable) logLine(`owed ${e.id} ${e.pop}: nothing in their record to show them (no matching life line${e.kind === 'hospital' ? ', no unspent lived admission' : ''}) — not reserved`);
  if (owedRes > 0) {
    logLine(`owed: ${owed.length} in window, severe in [${oc.severeCycles.join(',')}], ${oc.ready.length} waiting, ${owedUsed}/${owedRes} reserved wakes used this cycle`);
    if (DRY) for (const e of oc.ready) logLine(`  [dry-run] owed ${e.pop} ${e.kind} tier ${e.tier} c${e.cycle} mag=${e.mag.toFixed(2)} ${e.id}`);
  }
  // pipeline.95 — every applied UNDOCKED night on disk. Unreadable = no show block and no show slot this wake, said loudly.
  let nights = [];
  if (SHOW_WAKE) { try { nights = showRecord.loadNights(); } catch (e) { logLine('SHOW RECORD UNREADABLE — no show block, no show slot this wake: ' + e.message); } }
  // An unreadable journal holds the show slot, not the spend: a pilot drawn anyway still spends what they were shown (codex F7).
  const showOwed = showRes > 0 && cycle ? owedFromShow(nights, cycle) : [];
  const showUsed = showWakesUsed(owedView, cycle);
  const sc = showCandidates(pool, held ? [] : showOwed, owedView);
  for (const e of sc.notInPool) logLine(`show ${e.id}: not in the wake pool (no dials, no name/hood, or under ${MIN_WAKE_AGE}) — not reached`);
  if (showRes > 0) {
    logLine(`show: ${showOwed.length} pilot-Cycle(s) in window, ${sc.ready.length} waiting, ${showUsed}/${showRes} reserved wakes used this cycle`);
    if (DRY) for (const e of sc.ready) logLine(`  [dry-run] show ${e.pop} c${e.cycle} ${e.id}`);
  }
  // engine.356 cut C — the asks owed (logs/citizen-spot-ask-state.json). An unreadable ask file or hood list = no spot
  // slot this wake, said loudly; the file is never written over. An unreadable journal holds the slot, not the spend.
  let spotOwed = [];
  if (spotRes > 0 && cycle) { try { spotOwed = spotPick.loadOwedAsks() || []; } catch (e) { logLine('SPOT ASKS UNREADABLE — no spot slot this wake: ' + e.message); } }
  const spotOpen = held ? [] : spotOwed;
  let hasSpots = null;
  if (spotOpen.length) { try { hasSpots = spotPick.hoodHasSpots(); } catch (e) { logLine('SPOT LIST UNREADABLE — the hood\'s places could not be read, no spot slot this wake: ' + e.message); } }
  const spotUsed = spotWakesUsed(owedView, cycle);
  const spc = spotCandidates(pool, spotOpen, owedView, hasSpots);
  for (const e of spc.notInPool) logLine(`spot ${e.id}: not in the wake pool (no dials, no name/hood, or under ${MIN_WAKE_AGE}) — not reached`);
  for (const e of spc.noSpots) logLine(`spot ${e.id}: their hood has no spots on the engine's list — not reserved`);
  if (spotRes > 0) {
    logLine(`spot: ${spotOwed.length} owed, ${spc.ready.length} waiting, ${spotUsed}/${spotRes} reserved wakes used this cycle`);
    if (DRY) for (const e of spc.ready) logLine(`  [dry-run] spot ${e.pop} named c${e.cycle} ${e.id}`);
  }
  const picked = selectWakeCitizen(pool, { forcePop: FORCE_POP, seedKey, owedReady: oc.ready, owedReserve: owedRes, owedUsed,
    showReady: sc.ready, showReserve: showRes, showUsed, spotReady: spc.ready, spotReserve: spotRes, spotUsed });
  if (FORCE_POP && picked.slot !== 'forced') logLine(`--pop ${FORCE_POP} not in the pool; falling back to the draw`);
  const c = picked.c;
  // pipeline.110 (builder 2026-11-14: "Yes this approved"): an office holder's title comes from the office sheet, not
  // RoleType. One Civic_Office_Ledger read a wake; unreadable = the identity and station lines as before, said once.
  const offices = await loadOfficeHolders();
  if (offices.error) logLine('office sheet read failed (non-fatal, no office title this wake): ' + offices.error);
  if (offices.byPop[c.popId]) c.office = offices.byPop[c.popId];
  // pipeline.93 — the woken citizen's own owed events stay in the life block they read; nothing else is added.
  const mineOwed = owedFor(c.popId, owed, owedView);
  const pins = mineOwed.map((e) => e.pin).filter(Boolean);
  if (pins.length) c.life = lifeTailOf(c.lifeLines || [], pins);
  // pipeline.124 — the whole week joins the life block (the tail's older salient lines and pins stay); unreadable log =
  // the cell's week, said once
  const week = cycle ? await loadWeek(c.popId, cycle, c.lifeLines || []) : { lines: [] };
  if (week.error) logLine('life log read failed (non-fatal, the week is the ledger cell\'s lines only): ' + week.error);
  c.life = shownLifeOf(c.life, c.lifeLines || [], week.lines);
  c.weekLines = week.lines; // pipeline.135 — this Cycle's own lines, the question's first tier (the bank leaves bookkeeping out)
  logLine(`week: ${week.lines.length} line(s) of C${cycle} for ${c.popId}`);
  const owedAdmit = mineOwed.find((e) => e.kind === 'hospital');
  const lived = cycle ? livedFor(c.popId, livedList, state, owedAdmit ? owedLivedPrefer(owedAdmit) : undefined) : null;
  const shownOwed = owedShownSet(mineOwed, c.life, lived);
  if (shownOwed.length < mineOwed.length) logLine(`owed not shown this wake, stays owed: ${mineOwed.filter((e) => !shownOwed.includes(e)).map((e) => e.id).join(',')}`);
  // engine.338 — a shown `question` milestone: the builder's words off his own life line become the wake's question
  const askedOwed = shownOwed.find((e) => e.milestone === 'question');
  let question = askedOwed ? nextChapter.questionFromLines(c.lifeLines || [], askedOwed) : '';
  if (askedOwed && !question) logLine(`next-chapter: ${askedOwed.id} is owed but no [Question] text was found on the life line — asked nothing`);
  // codex re-review R1: an answer already on this Cycle's move ledger (queued / declined, last line wins) is not asked
  // again — a row that landed before a failed page stands, and this wake is an ordinary one (the pin still shows and spends)
  if (question && cycle) {
    const prior = nextChapter.answeredFor(readMoveLines(cycle), c.popId);
    if (prior.answered) { logLine(`next-chapter: ${c.popId} already answered this Cycle (${prior.last.status}${prior.last.role ? ' ' + prior.last.role : ''}) — not asked again`); question = ''; }
  }
  const livedLine = lived ? renderLivedLine(lived.event, cycle, lived.rel) : '';
  // pipeline.95 — the pilot's record rides any wake of theirs; an unspent show mark is spent when it is in front of them.
  const myNights = showRecord.nightsFor(nights, c.popId);
  const showText = cycle ? showRecord.showBlockFor(nights, c.popId, cycle, { log: logLine }) : '';
  const showFenced = showText ? memoryFence.wrap(showText, 'undocked-show:' + c.popId) : '';
  const shownShow = showText ? showMarkSpent(c.popId, showOwed, owedView) : []; // one flown Cycle per wake (codex F1)
  const neighbors = await coResidents(c.nh, c.popId);
  const sportsLine = await loadSportsSlice();                 // T1b — one feed read, shared across the wake
  const lifeArc = await loadLifeArc(c.popId);                 // T1a — canonical milestone arc from LifeHistory_Log
  // engine.356 cut C — this wake's part of the day: the citizen's moments of the Cycle the engine timed for it
  const dayMoments = cycle ? await loadDayMoments(c.popId, cycle, WAKE, c.life) : { part: '', lines: [], block: '' };
  if (dayMoments.error) logLine('day moments read failed (non-fatal, no part-of-day block this wake): ' + dayMoments.error);
  c.dayMoments = dayMoments.block;
  logLine(`day moments: ${dayMoments.lines.length} ${dayMoments.part || 'no part'} line(s) for ${c.popId}`);
  const textureLine = loadNeighborhoodTexture(c.nh, cycle);   // T2 — this hood's frozen lived-particulars block
  // engine.48 T4 write side needs bond POPIDs too — {pairs} keeps the prompt line identical.
  const bondsRes = await loadBonds(c.popId, { pairs: true }); // relationships-with-texture — people the citizen has history with (canon bonds)
  const bondsLine = bondsRes.line;
  const bondPairs = bondsRes.pairs;
  const familyLine = await loadFamily(c.popId); // loop doctrine — ledger family columns reach the wake
  const healthLine = await loadHealthState(c.popId); // engine.101 health slice — current health state reaches the wake (engine.102 W3 export, 87e68f94)
  // engine.48 T3 — the paper closes the loop into perception (named tier > hood tier > omit)
  const editionLine = loadEditionSlice(c.popId, c.name, c.nh, cycle);
  // engine.48 T10 — card anchor (facts of the life, fenced; '' degrades gracefully)
  const cardRaw = await loadCardAnchor(c.popId);
  const cardBlock = cardRaw ? memoryFence.wrap(cardRaw, 'citizen-card:' + c.popId) : '';
  // engine.48 T11 — authored speech texture for voiced citizens ('' for everyone else)
  const voiceLine = loadVoiceTexture(c.popId);
  // engine.48 T4 read side — ripples aimed at this citizen render one line, then consume (live only)
  const rippleState = loadRippleState();
  expireRipples(rippleState, cycle);
  let rippleLine = '';
  const rippleKeysHit = [];
  for (const [k, e] of Object.entries(rippleState)) {
    if (!e || String(e.to || '').toUpperCase() !== c.popId) continue;
    const seemed = String(e.affect || '').toLowerCase();
    // engine.347: a Flat exchange showed no feeling — the line says they met and stops there
    rippleLine = `You crossed paths with ${e.fromName || 'someone you know'} recently` + (seemed === 'flat' ? '.' : `; they seemed ${seemed || 'preoccupied'}.`);
    rippleKeysHit.push(k);
    break; // one line max — texture, not a feed
  }
  // B2 — tension state loads BEFORE recall: resolved tensions join the candidate set (Task 4)
  const tensionState = loadTensionState();
  const openTensions = openTensionsFor(tensionState, c.popId, cycle);
  // T1c + B4 — fenced own-page read-back, resonance-scored against today's perception (seams Task 2).
  // Task 4: resolved tensions (open ones render in their own block below — no double-join) and
  // unlived entries (dormant until the Task-8 fold writes MemoryRegisters) compete as candidates.
  const pageRead = await loadOwnPageReadback(c.popId, {
    cycle, wake: WAKE, milestone: lifeArc,
    contextText: [textureLine, sportsLine, bondsLine, familyLine, healthLine, c.nh, c.occ, WAKE_FRAME[WAKE] || ''].filter(Boolean).join(' '),
    extraCandidates: resonance.tensionCandidates(tensionState[c.popId]).concat(resonance.unlivedCandidates(c.memReg)),
  });
  const pageMemory = pageRead.block;
  const tensionBlock = openTensions.length
    ? memoryFence.wrap(openTensions.map((t) => t.q).join('\n'), 'citizen-tension:' + c.popId)
    : '';
  // engine.356 cut C (builder 2026-11-26: "Let's build it and see how it looks") — a citizen whose own words named
  // a place of their hood is shown the hood's places at their next wake and may end on a SPOT line. Off until
  // logs/citizen-spot-ask-state.json exists (made with the Spot_Picks tab); --spot-ask with --dry-run shows the ask to any citizen.
  // pipeline.135: prepared before the prompt, so an ask actually put to them can lead the question (agy review #2).
  let spot = null;
  try { spot = spotPick.prepare(c, { force: DRY && ARGV.includes('--spot-ask') }); } catch (e) { logLine('spot: the hood\'s places could not be read (non-fatal, no ask this wake): ' + e.message); }
  // pipeline.135 Task 2 — the reason they were woken leads the question (after a [Question] and the lived line): a mark this
  // wake puts in front of them — an owed event shown, the show mark spent, a spot ask in the prompt. Task 3 — the citizen's
  // last pool pick rides in, so the bank does not ask it again.
  c.wakeReason = wakeReasonOf({ slot: picked.slot, shownOwed, lifeBlock: c.life, lived, livedLine, shownShow, spot, cycle });
  c.lastProv = lastProvFor(state, c.popId);
  // pipeline.135 — more of their world for the question: this Cycle's holiday and weather, the open questions handed back above, the past
  // reflections the read-back chose (their own words, fence tags stripped; the bank quotes one sentence)
  const hol = cycle ? loadHoliday(cycle) : { label: '', weather: null };
  if (hol.error) logLine('world state not read (non-fatal, no holiday or weather question this wake): ' + hol.error);
  c.holiday = hol.label;
  c.weather = hol.weather; // raw { type, temp }; the bank words only the types it knows
  c.openQuestions = openTensions.map((t) => memoryFence.sanitize(String(t.q || '')));
  c.pastWords = (pageRead.words || []).map((w) => memoryFence.sanitize(String(w || '')));
  const { system, user: userBase, disp, prov } = buildVoicePrompts(c, neighbors, sportsLine, lifeArc, textureLine, bondsLine, familyLine, healthLine, pageMemory, cycle, tensionBlock, editionLine, rippleLine, cardBlock, voiceLine, livedLine, showFenced, question);
  const user = spot && spot.ask ? userBase + '\n\n' + spot.block : userBase;
  // engine.356 cut C — an ask in front of the citizen receipts their spot mark (any slot); settle spends the ask itself.
  // agy 2026-12-04 #2: a reserved spot wake that could not put the ask in front of them (prepare failed or found no ask)
  // still receipts their mark, so the reserve does not draw them again and again in one Cycle; the ask stays owed in the
  // ask file and is asked at a later wake (any slot), or by the reserve once the journal window passes
  const shownSpot = (spot && spot.ask) || picked.slot === 'spot' ? owedFor(c.popId, spotOwed, owedView) : [];
  if (picked.slot === 'spot' && !(spot && spot.ask)) logLine(`spot: ${c.popId} took a reserved spot wake but no ask could be put to them — mark receipted, the ask stays owed`);

  // Record what this wake put in front of the citizen, BEFORE they answer. Names come
  // from two shapes: POPIDs we know structurally (neighbours, bonds), and names that
  // only appear as prose inside the injected blocks (the sports slice, the edition
  // slice, family, the ripple line, the card, page memory). Both are stored — the
  // structural ids exactly, the prose blocks verbatim so a consumer can match any name
  // against them without having to re-derive which citizen a surname belonged to.
  try {
    const offeredPops = [
      ...neighbors.map((n) => String(n.popId || '').toUpperCase()),
      ...bondPairs.map((b) => String(b.pop || '').toUpperCase()),
    ].filter(Boolean);
    fs.appendFileSync(OFFERED_FILE, JSON.stringify({
      pop: c.popId, cycle, daypart: WAKE,
      offeredPops: [...new Set(offeredPops)],
      // TWO buckets, because they mean opposite things.
      // `feed` is city news the citizen happened to read — the sports slice, the
      // edition slice, hood texture, the card. A name that appears ONLY here is an
      // echo: the engine handed them a stranger and they repeated it.
      feed: [sportsLine, editionLine, textureLine, cardBlock].filter(Boolean).join(' \n').slice(0, 6000),
      // `own` is the citizen's own life read back to them — their wiki page, their
      // family, their bonds, and a ripple from someone who crossed their path. A name
      // here is NOT an echo. Their page remembering a person is what a bond IS; that
      // is the signal, not the contamination.
      // engine.356 cut C: the day's moments are the citizen's own week read back (agy 2026-11-25 3.1)
      own: [pageMemory, familyLine, bondsLine, rippleLine, c.dayMoments].filter(Boolean).join(' \n').slice(0, 6000),
    }) + '\n');
  } catch (e) { logLine('offered-names log failed (non-fatal): ' + e.message); }

  logLine(`woke ${c.popId} ${c.name} — ${c.occ || 'resident'}, ${c.nh}${c.age ? ', ' + c.age : ''} | eventMag=${c.eventMag} | ${disp} | provocation=${prov.id} route=${prov.route} wake=${WAKE} slot=${picked.slot} seed=${seedKey}${lived ? ' event=' + lived.event.id : ''}${shownOwed.length ? ' owed=' + shownOwed.map((e) => e.id).join(',') : ''}${shownShow.length ? ' show=' + shownShow.map((e) => e.id).join(',') : ''}${showText ? ' show-block=' + myNights.length + ' night(s)' : ''}${shownSpot.length ? ' spot-ask=' + shownSpot.map((e) => e.id).join(',') : ''} tier=${prov.tier == null ? '-' : prov.tier}${/^reason_/.test(prov.id) ? ' reason=' + c.wakeReason.kind : ''}`);
  if (DRY) console.log('\n--- perception (system prompt) ---\n' + system + '\n----------------------------------');
  if (DRY) console.log('\n--- provocation (user prompt, T5) ---\n' + user + '\n----------------------------------');
  const reply = await generateVoice(system, user, question ? VOICE_TOKENS_QUESTION : VOICE_TOKENS, c.popId);
  logLine(`voiced by ${lastVoiceModel}; memory searches: ${lastVoiceTrace.length}${lastVoiceTrace.length ? ' — ' + lastVoiceTrace.map((t) => JSON.stringify(String((t.input || {}).query || '')) + ' ' + t.resultChars + 'ch').join('; ') : ''}`);
  if (DRY) for (const t of lastVoiceTrace) console.log('\n--- memory search ' + JSON.stringify((t.input || {}).query || '') + ' ---\n' + String(t.result || '').slice(0, 1500));
  console.log('\n--- reflection ---\n' + reply + '\n------------------');
  // engine.338 — builder 2026-11-21: a question is not a job pick; the answer is read as his words only, nothing filed
  const parsedMove = null;
  // engine.356 cut C: an asked wake's SPOT line is read and taken off the words that go to the page
  const spotParsed = spot && spot.ask ? spotPick.parsePick(reply, spot.spots) : { text: reply, pick: null, raw: '' };
  const reflection = parsedMove ? parsedMove.text : spotParsed.text;
  if (parsedMove) logLine(`next-chapter: ${c.popId} answered "${question.slice(0, 80)}" -> ${parsedMove.move ? 'role=' + parsedMove.move.role + (parsedMove.move.where ? ' where=' + parsedMove.move.where : '') : parsedMove.reason}`);

  if (DRY) {
    if (parsedMove) await fileNextChapter(c, cycle, question, parsedMove, true);
    const tags = await classifier.classifyTripleReflection_(reflection, openTensions.map((t) => t.q));
    logLine(`[dry-run] would classify -> ${JSON.stringify(tags)}; no writes (incl. no tension-state write)`);
    for (const l of await spotPick.settle(spot, c, cycle, spotParsed, reflection, { dry: true })) logLine(l);
    process.exit(0);
  }

  // 1) classify FIRST (moved ahead of the page append, seams Task 2) so the affect tag rides the
  //    page doc's metadata — that is what resonanceRecall's affectWeight reads at future wakes.
  //    Triple pass (seams Task 3): event | affect + nullable TENSION + RESOLVES vs the open list.
  //    Guarded: a classifier failure must never block the page append (same net effect as the old
  //    order, where a classify error only skipped intake).
  let cls = {};
  try { cls = await classifier.classifyTripleReflection_(reflection, openTensions.map((t) => t.q)); } catch (e) { cls = { raw: 'classify threw: ' + e.message }; }

  // 2a) engine.338 — his answer, filed FIRST (codex F7): the move-ledger line and, on a pool title, the Advancement_Intake1
  //     row. A read or append failure here exits before the page lands and before the owed receipt is spent, so the
  //     question stays owed and the next wake asks again; a row that did land is found by hasQueuedRow (one row per
  //     citizen) and never doubled. Refused / declined answers write their ledger line and go on to the page.
  if (parsedMove && cycle) {
    const filed = await fileNextChapter(c, cycle, question, parsedMove, false);
    if (filed.retry) { logLine('next-chapter: the answer could not be recorded or filed — no page, the question stays owed (retried at his next wake)'); process.exit(1); }
  }

  // 2) narrative store: ensure the page pointer (AW), append the reflection (ungated).
  const ptr = await page.ensurePagePointer_(c.popId);
  if (ptr.error) { logLine('ensurePagePointer_ ERROR: ' + ptr.error); process.exit(1); }
  // pipeline.93 — the owed receipt is pending BEFORE the page lands: if it cannot be saved, no page is written.
  // Every owed-on live wake is journaled, so a later run of the same citizen + daypart knows its page key is taken:
  // that run's write would only duplicate the earlier page, so it receipts nothing.
  const owedOn = journalOn && !!cycle;
  const owedKey = seedKey + '|' + c.popId + '|' + new Date().toISOString();
  const owedPage = owedPageKey(c.popId, cycle, WAKE, pageDay);
  const pageTaken = owedPageKeys.has(owedPage);
  const shownMarks = shownOwed.concat(shownShow, shownSpot); // pipeline.95 + engine.356 cut C — owed, show and spot marks share the receipt
  if (owedOn && pageTaken && shownMarks.length) logLine(`owed: ${c.popId} already has a ${WAKE} page this cycle — ${shownMarks.map((e) => e.id).join(',')} not receipted, still owed`);
  const receipted = pageTaken ? [] : shownMarks;
  const owedLine = (status) => owedJournalLine({ key: owedKey, page: owedPage, cycle, pop: c.popId, slot: pageTaken ? 'repeat' : picked.slot, ids: receipted, status });
  const step = await owedPageStep({ on: owedOn, journal: appendOwedJournal, line: owedLine,
    page: () => page.appendReflection_(c.popId, reflection, {
      cycle, daypart: WAKE, day: pageDay,
      extra: { affect: cls.affect || null, event: cls.event || null, model: lastVoiceModel || null }, // recall affectWeight input (B4); pipeline.124: the model that voiced it
    }) });
  if (step.outcome === 'pending-not-saved') {
    logLine('OWED RECEIPT NOT SAVED — the pending line failed, so the page is not written and this wake cannot double an owed one');
    process.exit(1);
  }
  const appended = step.page;
  if (appended.error) {
    if (owedOn) logLine('owed: the page did not confirm; the pending receipt stands — counted as reached (a possible missed wake, never a double)');
    logLine('appendReflection_ ERROR: ' + appended.error); process.exit(1);
  }
  if (step.outcome === 'shown' && receipted.length) logLine(`owed spent: ${receipted.map((e) => e.id).join(',')} (slot=${picked.slot})`);
  if (step.outcome === 'shown-not-saved') logLine('owed: shown line not saved — the pending line already counts this wake as spent');
  logLine(`page ${ptr.tag} (${ptr.created ? 'created' : 'existing'}) <- reflection doc ${appended.id || '?'}`);

  // 3) B2 tension register (seams Task 3) — voice-memory only: page lines + local index, NEVER
  //    Reflection_Intake (tensions don't drain into dials). Resolution first, then new capture —
  //    both can fire on the same wake. Typed docs (metadata.type='tension', customId key suffix)
  //    so they never collide with the reflection doc or leak into recall candidates.
  const tlist = tensionState[c.popId] = tensionState[c.popId] || [];
  let resolvedText = ''; // engine.101 — rides Reflection_Intake col K when a resolution fired
  if (cls.resolves != null && openTensions[cls.resolves]) {
    const t = openTensions[cls.resolves]; // reference into tensionState — status flip persists on save
    t.status = 'resolved'; t.resolvedCy = cycle;
    resolvedText = t.q;
    await page.appendReflection_(c.popId, t.q, { cycle, daypart: WAKE, day: pageDay, key: 'tension-resolved', extra: { type: 'tension', kind: 'resolved' } });
    logLine(`tension RESOLVED <- "${t.q.slice(0, 80)}"`);
  }
  if (cls.tension && !tlist.some((t) => t.status === 'open' && t.q.toLowerCase() === cls.tension.toLowerCase())) {
    const openNow = tlist.filter((t) => t.status === 'open');
    if (openNow.length >= TENSION_CAP) { // evict oldest open (cap 3)
      const oldest = openNow.reduce((a, b) => ((Number(a.cy) || 0) <= (Number(b.cy) || 0) ? a : b));
      tlist.splice(tlist.indexOf(oldest), 1);
    }
    tlist.push({ q: cls.tension, cy: cycle, status: 'open' });
    await page.appendReflection_(c.popId, cls.tension, { cycle, daypart: WAKE, day: pageDay, key: 'tension', extra: { type: 'tension', kind: 'open' } });
    logLine(`tension OPENED <- "${cls.tension.slice(0, 80)}"`);
  }
  saveTensionState(tensionState); // also persists this wake's silent expiry pass

  // engine.101 — ONE bond name-match serves both the intake BondTarget column (first hit)
  // and the T4 ripple register (all hits, step 4b). Hoisted ahead of the append.
  const bondHits = matchBondTargets_(reflection, bondPairs);
  const bondTarget = bondHits.length ? bondHits[0].pop : '';

  // 4) persist the dual classified tags to Reflection_Intake (the cycle reads this when the gate opens).
  //    Row: [ts, popId, cycle, WAKE, EVENT(col E), snippet, applied='no', AFFECT(col H),
  //    BondTarget(col I), Tension(col J), Resolves(col K)] — A-H stay positional (back-compat);
  //    engine.101 appends I-K (research 2026-08-03 §Addendum 2: tension/resolves are relationship
  //    signals; BondTarget is the bond counterpart named in the reflection, '' when none).
  //    composure-as-affect-only lives in the cycle's gated write-back (nudgesForReflection_), not here.
  if (cls.event || cls.affect) {
    await sheets.appendRows('Reflection_Intake', [[
      new Date().toISOString(), c.popId, cycle, WAKE, cls.event || '', reflection.replace(/\n/g, ' '), 'no', cls.affect || '',
      bondTarget, cls.tension || '', resolvedText,
    ]]);
    logLine(`Reflection_Intake <- event=[${cls.event || '-'}] affect=[${cls.affect || '-'}]${cls.affectFallback ? ' (affect fallback)' : ''}${bondTarget ? ' bondTarget=' + bondTarget : ''} (applied=no, gated)`);
  } else {
    logLine(`classifier off-vocab/err, intake skipped: ${cls.raw}`);
  }

  // GATE: NO applyTaggedEvent_ here. Dial write-back is the gated cycle's job (Phase-1 audit).

  // 4b) engine.48 T4 ripple register — live runs only. Write side: naming a bonded citizen in
  // the reflection leaves a trace they perceive at their next wake (one live entry per pair,
  // overwrite refreshes). Read side consumption: the rendered entry is spent.
  for (const bp of bondHits) {
    rippleState[`${c.popId}->${bp.pop}`] = { to: bp.pop, from: c.popId, fromName: c.name, affect: cls.affect || '', cy: cycle };
    logLine(`ripple <- ${c.popId} named ${bp.name} (${bp.pop})`);
  }
  for (const k of rippleKeysHit) { delete rippleState[k]; logLine(`ripple consumed: ${k}`); }
  saveRippleState(rippleState); // also persists this wake's silent expiry pass

  // 5) recall bookkeeping (live runs only). pipeline.73 — the lived event is spent only here, after the
  // page write landed (a failed append exits above and the event waits). engine.197: spent per recipient,
  // eventId:POPID — another survivor of the same death still perceives it if drawn. Receipts age out.
  // engine.356 cut C — after the page landed: an asked wake's pick is appended to Spot_Picks; a wake
  // that named a place owes the next one the ask. A failure here is logged and never fails the wake.
  try { for (const l of await spotPick.settle(spot, c, cycle, spotParsed, reflection, { sheets })) logLine(l); } catch (e) { logLine('spot: not settled (non-fatal): ' + e.message); }
  const spentKey = recordLivedSpend(state, lived, c.popId, cycle);
  // pipeline.135 — a pool pick only; after the page landed, live runs only. Never throws past here: a failure must not cost the lived spend's save.
  try { recordLastProv(state, c.popId, prov, cycle, WAKE); } catch (e) { logLine('last question not recorded (non-fatal; it may be asked again next wake): ' + e.message); }
  saveState(state);
  if (spentKey && !((loadState().livedSpent || {})[spentKey])) {
    logLine(`LIVED STATE NOT SAVED — ${spentKey} will render again (the page already holds this reflection)`);
  }
  resonance.markRecalled(c.popId, cycle, pageRead.keys);
})().catch((e) => { logLine('FATAL ' + e.message); process.exit(1); });
