#!/usr/bin/env node
/**
 * applyTrackerUpdates.js — Write initiative agent decisions back to Google Sheets
 *
 * Reads decisions_c{XX}.json from each initiative agent directory, extracts
 * trackerUpdates, and writes them to the Initiative_Tracker sheet. This closes
 * the feedback loop: agent decisions actually change the world.
 *
 * S215 (civic.9b) — additionally walks voice statement JSONs under
 * output/civic-voice/*_c{XX}.json and enforces the trackerOwner schema
 * (`primary` / `secondary` / `advisory`) from
 * docs/archive/plans/2026-05-11-civic-tracker-collision-schema.md. During the
 * deprecation window (C94-C95), missing `trackerOwner` defaults to `primary`
 * with a per-statement deprecation warning and collisions downgrade to
 * warnings (not failures). Strict enforcement engages once voice agents
 * migrate to carry the field; until then the existing decisions-JSON write
 * path remains authoritative.
 *
 * Usage:
 *   node scripts/applyTrackerUpdates.js [cycle]           # Dry run (default)
 *   node scripts/applyTrackerUpdates.js [cycle] --apply    # Write to sheet
 *
 * Reads from:
 *   output/city-civic-database/initiatives/{agent}/decisions_c{XX}.json  (write source)
 *   output/civic-voice/{office}_c{XX}.json                               (schema layer)
 *
 * Writes to:
 *   Initiative_Tracker sheet — columns: ImplementationPhase, MilestoneNotes,
 *   NextScheduledAction, NextActionCycle, LastUpdated
 *   output/civic_sentiment_c{XX}.json (apply-only post-S215)
 *
 * Run AFTER: initiative agents produce decisions
 * Run BEFORE: next cycle's buildInitiativePackets.js
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const sheets = require('../lib/sheets');
// G-R3 (S246 ES-5) — reuse assembleDecisions' canonical voice-statement
// attribution (3-signal fallback incl. project-file + topic) so cascade
// sentiment counts every initiative the cascade touched, not just the subset
// whose statements carry an explicit InitiativeID. Safe to import: its main run
// is require.main-guarded.
const assemble = require('./assembleDecisions');
const C = require('../lib/initiativePhaseContract'); // S265 civic.14 Phase 3 — phase canonicalization

const ROOT = path.resolve(__dirname, '..');

/**
 * engine.138 / G-PF18 — carry civic voice sentiment to the engine.
 *
 * Phase2-CivicSentiment reads ctx.config.civicVoiceSentiment, which loadConfig_
 * populates from World_Config at Phase 1. Two keys, upserted together so the
 * score and the cycle it belongs to can never drift apart: the engine refuses a
 * score whose stamp is more than one cycle behind it.
 */
async function writeCivicSentimentToConfig(score, cycle) {
  const TAB = 'World_Config';
  const KEY_SCORE = 'civicVoiceSentiment';
  const KEY_CYCLE = 'civicVoiceSentimentCycle';
  const DESCRIPTIONS = {
    [KEY_SCORE]: 'Civic voice sentiment, statement-weighted across the cascade (written by applyTrackerUpdates.js --apply; read by Phase2-CivicSentiment)',
    [KEY_CYCLE]: 'Cycle the civicVoiceSentiment score was computed for — the engine refuses a score more than one cycle stale',
  };
  const values = { [KEY_SCORE]: Number(score.toFixed(3)), [KEY_CYCLE]: cycle };

  const rows = await sheets.getRawSheetData(TAB);
  if (!rows || rows.length < 2) {
    console.log(`  WARNING: ${TAB} unreadable — civic sentiment NOT carried to the engine.`);
    return;
  }
  const header = rows[0].map(h => String(h).trim());
  const iKey = header.indexOf('Key');
  const iVal = header.indexOf('Value');
  const iDesc = header.indexOf('Description');
  if (iKey < 0 || iVal < 0) {
    console.log(`  WARNING: ${TAB} has no Key/Value columns — civic sentiment NOT carried to the engine.`);
    return;
  }

  for (const key of [KEY_SCORE, KEY_CYCLE]) {
    let sheetRow = -1;
    for (let r = 1; r < rows.length; r++) {
      if (String(rows[r][iKey] || '').trim() === key) { sheetRow = r + 1; break; }
    }
    if (sheetRow > 0) {
      await sheets.updateCell(TAB, sheetRow, 'Value', values[key]);  // column NAME, not index
    } else {
      const row = new Array(header.length).fill('');
      row[iKey] = key;
      row[iVal] = values[key];
      if (iDesc >= 0) row[iDesc] = DESCRIPTIONS[key];
      await sheets.appendRows(TAB, [row]);
    }
  }
  console.log(`  World_Config: ${KEY_SCORE}=${values[KEY_SCORE]}, ${KEY_CYCLE}=${cycle} — carried to the engine.`);
}

/**
 * engine.238 — the Police Chief's patrol strategy, carried to the engine.
 * derivePatrolStrategy_ (updateCrimeMetrics.js) reads ctx.config.patrolStrategy
 * from World_Config at the next fire. Same upsert shape as the civic sentiment
 * carry above. Returns true on a written (or unchanged) value, else a reason.
 */
async function writePatrolStrategyToConfig(strategy, cycle) {
  const TAB = 'World_Config';
  const values = { patrolStrategy: strategy, patrolStrategyCycle: cycle };
  const DESCRIPTIONS = {
    patrolStrategy: 'Police patrol posture set by the Police Chief\'s patrol move (engine.238; written by applyTrackerUpdates.js at the close; read by derivePatrolStrategy_)',
    patrolStrategyCycle: 'Close cycle that set patrolStrategy',
  };
  const rows = await sheets.getRawSheetData(TAB);
  if (!rows || rows.length < 2) return TAB + ' unreadable';
  const header = rows[0].map(h => String(h).trim());
  const iKey = header.indexOf('Key'), iVal = header.indexOf('Value'), iDesc = header.indexOf('Description');
  if (iKey < 0 || iVal < 0) return TAB + ' has no Key/Value columns';
  for (const key of Object.keys(values)) {
    let sheetRow = -1;
    for (let r = 1; r < rows.length; r++) if (String(rows[r][iKey] || '').trim() === key) { sheetRow = r + 1; break; }
    if (sheetRow > 0) await sheets.updateCell(TAB, sheetRow, 'Value', values[key]);
    else {
      const row = new Array(header.length).fill('');
      row[iKey] = key; row[iVal] = values[key];
      if (iDesc >= 0) row[iDesc] = DESCRIPTIONS[key];
      await sheets.appendRows(TAB, [row]);
    }
  }
  console.log(`  World_Config: patrolStrategy=${strategy} (set at the C${cycle} close) — carried to the engine.`);
  return true;
}

const DECISIONS_DIR = path.join(ROOT, 'output/city-civic-database/initiatives');
const VOICE_DIR = path.join(ROOT, 'output/civic-voice');
const SHEET_NAME = 'Initiative_Tracker';
const APPLY = process.argv.includes('--apply');
// civic.44: --exclude INIT-005[,INIT-xxx] — rows the gate's scoped sanity FAIL
// named; their decisions stay staged on disk and are never read into the write.
const EXCLUDE = new Set((() => { const i = process.argv.indexOf('--exclude'); return i > -1 && process.argv[i + 1] ? process.argv[i + 1].split(',').map(s => s.trim()).filter(Boolean) : []; })());

// Write-surface allowlist — the ONLY Initiative_Tracker columns the gate may
// write. Enforced in normalizeTrackerWrite.setField (defense: a field outside
// this list throws rather than silently writing). VoteCycle added S265 for the
// G-PREP1 vote-scheduled stamp. civic.38 Task 2 step 3: LastWorkCycle +
// LastWorkSeat (the fold's work-move fields; columns arrive with Task 4's
// schema cut — until then normalize warns and skips) and Status under a
// transition table with exactly one legal edge (proposed → pending-vote,
// refused unless the same write stamps VoteCycle).
const WRITEBACK_FIELDS = [
  'ImplementationPhase',
  'MilestoneNotes',
  'NextScheduledAction',
  'NextActionCycle',
  'VoteCycle',
  'LastWorkCycle',
  'LastWorkSeat',
  'Status',
  // Initiatives in the World Job 6 — the renew sweep stages the vote; the
  // engine self-arms these columns and writes the outcome + credit itself.
  'RenewalVoteCycle',
  'RenewalAmount',
  'RenewalOutcome',
  'RenewalCreditCycle'
];

// ─────────────────────────────────────────────────────────────────────────────
// Writer-normalization gate (S265 civic.14 Phase 3, engine-sheet — D-3.3)
//
// Canonicalizes what reaches the sheet so a drifted agent emission can't write a
// dark phase or leave the tracker stale. Pure function (testable): takes the
// statement's trackerUpdates + the current sheet row + the cycle, returns the
// field-diff to write plus any warnings. Defense-in-depth behind the pre-assembly
// validator (validateTrackerUpdates.js): the validator FLAGS pre-write, this gate
// FIXES on write. Behaviors:
//   - ImplementationPhase → canonicalized to §2 (variant/partial mapped); an
//     UNRESOLVABLE phase is NOT written (leaves the prior value, loud warn) so
//     the engine never gets a dark string (G-R1).
//   - vote-scheduled advance with no VoteCycle → stamp VoteCycle + NextActionCycle
//     = cycle+1, so the vote-trigger is deterministic not Mara-inferred (G-PREP1).
//   - any write with a stale/empty NextActionCycle → advance to cycle+1 (G-PREP2).
//   - a phase advance with no MilestoneNotes → stamp "C<cycle>: advanced to <phase>"
//     so the cycle's motion is recorded, never silently lost (G-R3).
function normalizeTrackerWrite(trackerUpdates, currentRow, cycle, opts) {
  const tu = trackerUpdates || {};
  const voteStaging = !!(opts && opts.voteStaging);
  const cur = currentRow || {};
  const updates = {};
  const warnings = [];
  const changes = [];
  const setField = (field, newVal) => {
    if (WRITEBACK_FIELDS.indexOf(field) === -1) {
      throw new Error(`normalizeTrackerWrite: "${field}" is not in the WRITEBACK_FIELDS allowlist`);
    }
    const v = String(newVal);
    const old = cur[field] != null ? String(cur[field]) : '';
    if (v !== old) { updates[field] = v; changes.push({ field, old, new: v }); }
  };

  // ImplementationPhase — canonicalize before write.
  let finalPhase = (cur.ImplementationPhase || '').toLowerCase();
  // civic.38 ruling 6 / Job 3: once voted, a staged row's phase has one owner —
  // the engine's Phase-5 stage handler (stand-up, build open, stall, revival). A
  // gavel stamp here would open a clinic before its build ran or undo a stall.
  // Pre-vote (Proposed) rows keep the gavel's vote-scheduling phases.
  const ownedStage = ['Funded', 'Standing', 'Delivering'].includes(String(cur.Stage || '').trim());
  // civic.51 (builder 2026-11-27: "Propose / vote / pass-fail. Anything else is
  // you adding on"; "the idea is the vote , the color about filing has zero to do
  // with the sim , that's just canon for depth"): an unvoted row's phase moves
  // only with its vote. A `stalled` stamped on a Proposed row by a gavel's story
  // reached hood effects (intensity -0.5, no status gate) and approval; a
  // `vote-scheduled` stamped alone left a vote date on a row still `proposed`.
  // Only the script-staged vote write (call-vote / petition sweep, marked by the
  // caller) may set the phase here. The office's words still land in MilestoneNotes.
  const unvoted = String(cur.Stage || '').trim() === 'Proposed';
  if (ownedStage && tu.ImplementationPhase != null && String(tu.ImplementationPhase).trim() !== '') {
    warnings.push(`ImplementationPhase "${tu.ImplementationPhase}" NOT written — Stage ${String(cur.Stage).trim()} rows are phased by the engine; prior value "${cur.ImplementationPhase || ''}" kept.`);
  } else if (unvoted && !voteStaging && tu.ImplementationPhase != null && String(tu.ImplementationPhase).trim() !== '') {
    warnings.push(`ImplementationPhase "${tu.ImplementationPhase}" NOT written — a Proposed row's phase moves only with its vote; prior value "${cur.ImplementationPhase || ''}" kept.`);
  } else if (tu.ImplementationPhase != null && String(tu.ImplementationPhase).trim() !== '') {
    const res = C.canonicalizePhase(tu.ImplementationPhase);
    if (res.how === 'none') {
      warnings.push(`UNRESOLVABLE ImplementationPhase "${res.original}" — NOT written (engine would zero it); prior value "${cur.ImplementationPhase || ''}" kept. Emit a §2 phase or propose adding it.`);
    } else {
      if (res.how === 'variant' || res.how === 'partial') {
        warnings.push(`ImplementationPhase "${res.original}" normalized → "${res.canonical}" (${res.how}).`);
      }
      setField('ImplementationPhase', res.canonical);
      finalPhase = res.canonical;
    }
  }

  // Plain writeback fields (MilestoneNotes / NextScheduledAction).
  // G-R2 (S301): MilestoneNotes carries a ≤~200-char one-sentence cap
  // (trackerOwner contract §26) the project agents chronically overrun
  // (C100: OARI ~1624c) — the operator was hand-trimming every cycle.
  // Deterministic trim: cut at the last sentence end within the cap when one
  // exists, else at a word boundary + ellipsis; warn with the original length.
  const MILESTONE_NOTES_CAP = 200;
  ['MilestoneNotes', 'NextScheduledAction'].forEach((field) => {
    if (tu[field] === undefined) return;
    let val = tu[field];
    if (field === 'MilestoneNotes' && typeof val === 'string' && val.length > MILESTONE_NOTES_CAP) {
      const window = val.slice(0, MILESTONE_NOTES_CAP);
      const sentenceEnd = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '));
      const trimmed = sentenceEnd > 40
        ? window.slice(0, sentenceEnd + 1)
        : window.slice(0, window.lastIndexOf(' ') > 40 ? window.lastIndexOf(' ') : MILESTONE_NOTES_CAP).trimEnd() + '…';
      warnings.push(`MilestoneNotes over cap (${val.length}c > ${MILESTONE_NOTES_CAP}c) → trimmed to ${trimmed.length}c.`);
      val = trimmed;
    }
    // MilestoneNotes is the row's running record: the week's line is ADDED under what
    // is there, never written over it (C109: the apply would have replaced the C108
    // conversion rulings and the charter scope on INIT-001/002/003 with one sentence).
    // A re-run with the same line is a no-op.
    if (field === 'MilestoneNotes' && typeof val === 'string') {
      const have = cur.MilestoneNotes != null ? String(cur.MilestoneNotes).replace(/\s+$/, '') : '';
      if (have) val = have.split('\n').some(l => l.trim() === val.trim()) ? have : have + '\n' + val;
    }
    setField(field, val);
  });
  // NextActionCycle — validate it's a forward cycle int; a garbage/stale emitted
  // value (e.g. "99abc", or a cycle already past) falls back to cycle+1 rather
  // than writing the bad literal (S265 review LOW fix).
  // Forward means STRICTLY beyond this cycle. The chain for cycle N runs after
  // engine N fired and before engine N+1; a value of N is already past when the
  // next fire reads it (updateCivicApprovalRatings_ classifyInitiativeMotion_:
  // `< cycle` → silence; civicInitiativeEngine.js S409: "a chain re-arm lands
  // strictly beyond it"). C106: INIT-007 was touched and left at 106.
  if (tu.NextActionCycle !== undefined) {
    const n = parseInt(tu.NextActionCycle, 10);
    if (Number.isFinite(n) && n > cycle) setField('NextActionCycle', n);
    else { setField('NextActionCycle', cycle + 1); warnings.push(`NextActionCycle "${tu.NextActionCycle}" invalid/stale → ${cycle + 1}.`); }
  }

  // G-PREP1 — vote-scheduled needs a deterministic VoteCycle + NextActionCycle.
  // Respect an emitted VoteCycle; otherwise stamp cycle+1 when the row has none.
  // civic.51: on an unvoted row the stamp belongs to the vote-staging write alone —
  // a note written onto a row already reading `vote-scheduled` stamps no date.
  if (finalPhase === 'vote-scheduled' && (!unvoted || voteStaging)) {
    const emittedVote = tu.VoteCycle != null ? String(tu.VoteCycle).trim() : '';
    const curVote = cur.VoteCycle != null ? String(cur.VoteCycle).trim() : '';
    // civic.51: an emitted date is a whole Cycle after this one or it is not written —
    // `C118` landed verbatim and the engine read it as undated. A refused date falls
    // to the stamp below, as if none was emitted.
    const voteN = /^[0-9]+$/.test(emittedVote) ? Number(emittedVote) : NaN;
    if (emittedVote && !(voteN > cycle)) warnings.push(`VoteCycle "${tu.VoteCycle}" is not a Cycle after ${cycle} — NOT written.`);
    if (voteN > cycle) setField('VoteCycle', voteN);
    else if (!curVote || curVote === '-') setField('VoteCycle', cycle + 1);
    if (updates.NextActionCycle === undefined && tu.NextActionCycle === undefined) setField('NextActionCycle', cycle + 1);
  }

  // civic.38 Task 2 step 3 — the fold's work-move fields. Both columns arrive
  // with Task 4's schema cut; until the sheet carries them, warn and skip
  // (writing a column the sheet doesn't have would fail at updateRowFields).
  ['LastWorkCycle', 'LastWorkSeat'].forEach((field) => {
    if (tu[field] === undefined) return;
    if (!(field in cur)) {
      warnings.push(field + ' emitted but the tracker has no ' + field + ' column yet (Task 4 schema cut) — NOT written.');
      return;
    }
    if (field === 'LastWorkCycle') {
      const n = parseInt(tu[field], 10);
      if (!Number.isFinite(n) || n < 1) { warnings.push(`LastWorkCycle "${tu[field]}" not a positive cycle int — NOT written.`); return; }
      setField(field, n);
      return;
    }
    setField(field, tu[field]);
  });

  // Initiatives in the World Job 6 — the renew sweep's four fields. The columns
  // self-arm at the engine's next fire; until the sheet carries them, warn and
  // skip (same defense as LastWorkCycle). The vote cycle must be forward; a
  // blank outcome/credit is a real write (it clears last renewal's receipts so
  // the engine's re-fire gate reads clean).
  if (tu.RenewalVoteCycle !== undefined) {
    const missing = ['RenewalVoteCycle', 'RenewalAmount', 'RenewalOutcome', 'RenewalCreditCycle'].filter(f => !(f in cur));
    const n = parseInt(tu.RenewalVoteCycle, 10);
    if (missing.length) {
      warnings.push('renewal staged but the tracker has no ' + missing.join('/') + ' column yet (engine self-arms at its next fire) — NOT written.');
    } else if (!Number.isFinite(n) || n <= cycle) {
      warnings.push(`RenewalVoteCycle "${tu.RenewalVoteCycle}" not a forward cycle — renewal NOT written.`);
    } else if (tu.RenewalAmount == null || String(tu.RenewalAmount).trim() === '') {
      warnings.push('RenewalVoteCycle staged with no RenewalAmount — renewal NOT written.');
    } else {
      setField('RenewalVoteCycle', n);
      setField('RenewalAmount', String(tu.RenewalAmount).trim());
      setField('RenewalOutcome', '');
      setField('RenewalCreditCycle', '');
    }
  }

  // civic.38 Task 2 step 3 — Status under a transition table with exactly one
  // legal edge: proposed → pending-vote, and only in the same write that
  // stamps VoteCycle (Task 2 step 5: the petition counter's gated write — the
  // seat never schedules its own vote). Anything else is refused loudly.
  if (tu.Status != null && String(tu.Status).trim() !== '') {
    const from = String(cur.Status || '').trim();
    const to = String(tu.Status).trim();
    const stampsVote = updates.VoteCycle !== undefined;
    if (from === 'proposed' && to === 'pending-vote' && stampsVote) {
      setField('Status', 'pending-vote');
    } else {
      warnings.push(`Status transition "${from}" → "${to}" REFUSED — the only legal edge is proposed → pending-vote in the same write that stamps VoteCycle.`);
    }
  }

  // G-PREP2 — any write must leave NextActionCycle forward, never stale.
  // Same rule as above: a touched row whose clock reads THIS cycle is silence
  // at the next fire, so it advances too.
  if (Object.keys(updates).length > 0 && updates.NextActionCycle === undefined && tu.NextActionCycle === undefined) {
    const curNext = parseInt(cur.NextActionCycle, 10);
    if (!Number.isFinite(curNext) || curNext <= cycle) setField('NextActionCycle', cycle + 1);
  }

  // G-R3 — a phase advance with no MilestoneNotes records the cycle's motion.
  if (updates.ImplementationPhase !== undefined && updates.MilestoneNotes === undefined && tu.MilestoneNotes === undefined) {
    setField('MilestoneNotes', `C${cycle}: advanced to ${updates.ImplementationPhase}`);
  }

  return { updates, warnings, changes };
}

// RB-4/ES-5 trackerOwner contract (S246; audit reconciled engine.20e, S256):
// trackerOwner names the INITIATIVE a statement owns (e.g. "INIT-002"), or
// "none"/absent — it is NOT the stale S215 primary/secondary/advisory role enum.
// A well-formed INIT-XXX or "none"/absent is valid; anything else (e.g. an
// office name like "okoro" leaking into the field) is a real schema violation.
const OWNER_FORM = /^INIT-\d+$/i;
const isValidOwnerForm = (v) => !v || v === 'none' || OWNER_FORM.test(v);
const SECONDARY_FOLD_CAP = 3;

const getCurrentCycle = require('../lib/getCurrentCycle');
const CYCLE = getCurrentCycle();

function findDecisionFiles(cycle) {
  const files = [];
  if (!fs.existsSync(DECISIONS_DIR)) return files;

  const agents = fs.readdirSync(DECISIONS_DIR).filter(d =>
    d !== '_candidates' &&   // civic.38 Task 2 — candidate rows are their own channel, never a decisions envelope
    fs.statSync(path.join(DECISIONS_DIR, d)).isDirectory()
  );

  for (const agent of agents) {
    const decFile = path.join(DECISIONS_DIR, agent, `decisions_c${cycle}.json`);
    if (fs.existsSync(decFile)) {
      try {
        const data = JSON.parse(fs.readFileSync(decFile, 'utf-8'));
        const initId = data.initiative || data.initiativeId;
        if (EXCLUDE.has(initId)) { console.log(`  EXCLUDED ${initId} (${agent}) — sanity-read FAIL-SCOPED; decision stays staged, row not written`); continue; }
        if (data.trackerUpdates && Object.keys(data.trackerUpdates).length > 0) {
          files.push({
            agent,
            initiativeId: data.initiative || data.initiativeId,
            cycle: data.cycle,
            trackerUpdates: data.trackerUpdates,
            // civic.51: the script-staged vote write's own marks (call-vote / petition sweep)
            _callVote: data._callVote, _petitionGate: data._petitionGate,
            file: decFile
          });
        }
      } catch (e) {
        console.warn(`  WARNING: Could not parse ${decFile}: ${e.message}`);
      }
    }
  }
  return files;
}

// ─────────────────────────────────────────────────────────────────────────────
// Voice-statement schema audit (S215, civic.9b)
//
// Walks voice JSONs, surfaces trackerOwner-schema violations + collisions
// before the write phase runs. Returns { collisions, deprecation, byInitiative }.
// Side effects: prints schema state per statement; never blocks the write path
// during the deprecation window.
// ─────────────────────────────────────────────────────────────────────────────
function auditVoiceStatementSchema(cycle) {
  const byInitiative = {};
  let totalStatements = 0;
  let missingOwnerCount = 0;
  const deprecation = [];
  const collisions = [];

  if (!fs.existsSync(VOICE_DIR)) {
    return { collisions, deprecation, byInitiative, totalStatements };
  }

  const voiceFiles = fs.readdirSync(VOICE_DIR)
    .filter(f => f.endsWith(`_c${cycle}.json`));

  for (const f of voiceFiles) {
    const fp = path.join(VOICE_DIR, f);
    let data;
    try {
      data = JSON.parse(fs.readFileSync(fp, 'utf-8'));
    } catch (e) {
      console.warn(`  WARNING: Could not parse voice file ${f}: ${e.message}`);
      continue;
    }
    const statements = Array.isArray(data) ? data : (data.statements || []);
    for (const s of statements) {
      if (!s || !s.trackerUpdates || Object.keys(s.trackerUpdates).length === 0) continue;
      totalStatements++;
      // Resolve initiative ID from trackerUpdates first; fall back to first
      // relatedInitiatives entry; final fallback to UNKNOWN (caught downstream).
      const initId = s.trackerUpdates.InitiativeID
        || s.trackerUpdates.initiative
        || (s.relatedInitiatives || [])[0]
        || 'UNKNOWN';

      const rawOwner = s.trackerOwner;
      const ownerNorm = (rawOwner || '').toUpperCase(); // '' | 'NONE' | 'INIT-002' | malformed
      if (!rawOwner) {
        // No trackerOwner stamped. Under the RB-4/ES-5 contract the owning
        // project agent MUST carry its INIT-XXX or assembleDecisions can't pick
        // it as primary — the root of the G-R2 phase-drop (owned by civic.14).
        // Record as missing; it is NOT a violation and gets no default role.
        missingOwnerCount++;
        deprecation.push({
          office: s.office,
          statementId: s.statementId,
          initiative: initId,
          topic: s.topic,
        });
      } else if (!isValidOwnerForm(rawOwner)) {
        // Malformed value (office name, stale S215 role token, etc.). THIS is
        // the real schema violation the audit exists to surface — e.g. okoro
        // emitting trackerOwner="okoro" instead of "none".
        console.warn(`  SCHEMA VIOLATION: ${s.statementId} on ${initId} has trackerOwner="${rawOwner}" — expected an INIT-XXX id or "none".`);
      }
      // A statement OWNS its touched initiative iff trackerOwner names that init.
      const ownsInit = OWNER_FORM.test(rawOwner || '') && ownerNorm === String(initId).toUpperCase();

      if (!byInitiative[initId]) byInitiative[initId] = [];
      byInitiative[initId].push({
        office: s.office,
        statementId: s.statementId,
        topic: s.topic,
        owner: ownerNorm,
        ownsInit,
        trackerUpdates: s.trackerUpdates,
        ownerMissing: !rawOwner,
      });
    }
  }

  // Collision detection — >1 statement claiming ownership (trackerOwner===INIT)
  // of the SAME initiative. Under the contract each initiative has exactly one
  // owning project agent; two explicit owner-claims is always strict.
  for (const initId of Object.keys(byInitiative)) {
    const owners = byInitiative[initId].filter(s => s.ownsInit);
    if (owners.length > 1) {
      collisions.push({
        initiative: initId,
        primaries: owners.map(s => ({
          office: s.office,
          statementId: s.statementId,
          topic: s.topic,
          explicitField: true,
        })),
        strict: true,
      });
    }
  }

  return {
    collisions,
    deprecation,
    byInitiative,
    totalStatements,
    allMissing: missingOwnerCount === totalStatements && totalStatements > 0,
  };
}

function summarizeSchemaAudit(audit) {
  if (audit.totalStatements === 0) {
    console.log('  Voice schema: 0 statements with trackerUpdates — schema audit skipped.\n');
    return;
  }
  console.log(`  Voice schema: ${audit.totalStatements} statements with trackerUpdates across ${Object.keys(audit.byInitiative).length} initiatives.`);
  if (audit.allMissing) {
    console.log(`  MISSING-OWNER: 0 of ${audit.totalStatements} statements carry trackerOwner — ` +
      `owner-dispatch is dark; assembleDecisions falls back to priority weighting ` +
      `(G-R2 phase-drop risk; owned by civic.14).`);
  } else if (audit.deprecation.length > 0) {
    console.log(`  MISSING-OWNER: ${audit.deprecation.length} of ${audit.totalStatements} statements lack trackerOwner; their initiatives can't be owner-dispatched (civic.14):`);
    for (const d of audit.deprecation.slice(0, 8)) {
      console.log(`    - ${d.statementId} (${d.office}) on ${d.initiative}: ${d.topic}`);
    }
    if (audit.deprecation.length > 8) {
      console.log(`    ... ${audit.deprecation.length - 8} more`);
    }
  }
  if (audit.collisions.length > 0) {
    console.log('');
    for (const c of audit.collisions) {
      console.log(`  OWNER COLLISION on ${c.initiative} (cycle ${CYCLE}): ${c.primaries.length} statements claim trackerOwner==="${c.initiative}":`);
      for (let i = 0; i < c.primaries.length; i++) {
        const p = c.primaries[i];
        console.log(`    Owner claim ${i + 1}: ${p.office} — ${p.statementId} (topic: "${p.topic}")`);
      }
      console.log(`    Resolution: exactly one project agent owns an initiative — clear trackerOwner on the non-owning statement(s).`);
    }
  }
  console.log('');
}

async function main() {
  console.log(`\n=== applyTrackerUpdates.js — Cycle ${CYCLE} ${APPLY ? '(LIVE WRITE)' : '(DRY RUN)'} ===\n`);

  // civic.52: hall C writes only while the live sheet reads C — after fire C, before fire C+1. Every stamp below
  // (NextActionCycle / VoteCycle > C) is reckoned for fire C+1; written after it, they land already past
  // (agy civic.52 plan review F1). One read, on the write path only.
  if (APPLY) {
    const cfg = await sheets.getSheetData('World_Config');
    const live = Number((cfg.find(r => String(r[0]).trim() === 'cycleCount') || [])[1]);
    if (live !== Number(CYCLE)) {
      console.error(`NOT WRITTEN — cycle mismatch: the live sheet reads C${live}, this hall is C${CYCLE}. A hall writes only between its own fire and the next one.`);
      process.exit(1);
    }
  }

  // S304 G-INIT1 — structural pre-write validation. The S265 validator was
  // never wired into any run path, so C100's stabilization-fund schema drift
  // (nested trackerUpdates.fields{}) sailed through and INIT-001 went dark on
  // C99 data. Running it here makes the gate unskippable for every tracker
  // write; --skip-validator is the explicit operator override.
  if (!process.argv.includes('--skip-validator')) {
    const validator = require('./validateTrackerUpdates');
    const vres = validator.validateCycle(CYCLE);
    if (vres.violations.length > 0) {
      console.error(`VALIDATION FAILED — ${vres.violations.length} HARD violation(s) for cycle ${CYCLE}:`);
      vres.violations.forEach(v => console.error(`  ✗ [${v.code}] ${v.source}\n      ${v.detail}`));
      console.error('\nResolve the agent output (or rerun with --skip-validator to override) before writing the tracker.');
      process.exit(1);
    }
    if (vres.warnings.length > 0) {
      vres.warnings.forEach(w => console.log(`  ! [${w.code}] ${w.source} — ${w.detail}`));
      console.log('');
    }
  }

  // S215 civic.9b — voice schema audit. Surface collisions + deprecation
  // pre-flight; non-blocking during the C94-C95 transition.
  const audit = auditVoiceStatementSchema(CYCLE);
  summarizeSchemaAudit(audit);

  // Find all decision files with tracker updates (existing write path)
  const decisions = findDecisionFiles(CYCLE);

  if (decisions.length === 0) {
    // Try previous cycle if current has none. civic.38 Task 2 step 3: the
    // fallback never replays fold-produced fields — a work move is a one-time
    // action, not a standing decision, so LastWorkCycle/LastWorkSeat are
    // stripped from any carried-forward file.
    const prevDecisions = findDecisionFiles(CYCLE - 1);
    for (const p of prevDecisions) {
      if (p.trackerUpdates) {
        delete p.trackerUpdates.LastWorkCycle;
        delete p.trackerUpdates.LastWorkSeat;
      }
    }
    const usable = prevDecisions.filter(p => p.trackerUpdates && Object.keys(p.trackerUpdates).length > 0);
    if (usable.length > 0) {
      console.log(`No decisions for C${CYCLE}. Found ${usable.length} from C${CYCLE - 1} (fold fields stripped).`);
      decisions.push(...usable);
    } else {
      console.log('No decision files with trackerUpdates found.');
      process.exit(0);
    }
  }

  console.log(`Found ${decisions.length} initiative decisions with tracker updates:\n`);

  // Read current tracker state from sheet
  let trackerRows;
  try {
    trackerRows = await sheets.getSheetAsObjects(SHEET_NAME);
  } catch (e) {
    console.error(`ERROR: Could not read ${SHEET_NAME}: ${e.message}`);
    process.exit(1);
  }

  console.log(`Initiative_Tracker: ${trackerRows.length} rows\n`);

  let updatedCount = 0;
  let skippedCount = 0;
  // civic.38 Task 2 step 3 — per-row write outcomes feed the move ledger
  // (applied / failed) after --apply. 'current' (no changes needed) counts as
  // applied: the fold is idempotent and a chain re-run must not flip a move
  // to failed.
  const writeOutcome = {};
  // Job 6: did the renew sweep's staging actually land (the gate can skip it)?
  const renewOutcome = {};

  for (const dec of decisions) {
    console.log(`--- ${dec.agent} (${dec.initiativeId}) ---`);
    console.log(`  File: ${path.basename(dec.file)}`);

    // S215 civic.9b — secondary fold-in. NOTE (engine.20e, S256): under the
    // RB-4/ES-5 contract `owner` is now a normalized INIT-XXX, never the S215
    // role token 'secondary', so this filter yields [] and the fold-in is inert
    // — left intact (zero change to sheet writes); its redesign belongs to
    // civic.14, which owns the ownership contract end-to-end.
    const voiceStmts = audit.byInitiative[dec.initiativeId] || [];
    const secondaries = voiceStmts.filter(s => s.owner === 'secondary');
    const folded = secondaries.slice(0, SECONDARY_FOLD_CAP);
    const overflow = secondaries.slice(SECONDARY_FOLD_CAP);
    if (folded.length > 0) {
      const baseNote = (dec.trackerUpdates.MilestoneNotes || '').trim();
      const appended = folded
        .map(s => {
          const note = (s.trackerUpdates.MilestoneNotes || '').trim();
          return note ? `Also weighed in: ${s.office} — ${note}` : null;
        })
        .filter(Boolean);
      if (appended.length > 0) {
        dec.trackerUpdates.MilestoneNotes = baseNote
          ? `${baseNote} | ${appended.join(' | ')}`
          : appended.join(' | ');
        console.log(`  Folded ${appended.length} secondary note(s): ${folded.map(s => s.office).join(', ')}`);
      }
    }
    if (overflow.length > 0) {
      console.log(`  Demoted ${overflow.length} overflow secondary/secondaries to advisory: ${overflow.map(s => s.office + ' (' + s.statementId + ')').join(', ')}`);
    }

    // Find matching row by InitiativeID
    const rowIndex = trackerRows.findIndex(r =>
      r.InitiativeID === dec.initiativeId ||
      r.ID === dec.initiativeId ||
      r.id === dec.initiativeId
    );

    if (rowIndex === -1) {
      console.log(`  SKIP: No matching row for ${dec.initiativeId} in ${SHEET_NAME}`);
      writeOutcome[dec.initiativeId] = 'no matching tracker row';
      skippedCount++;
      continue;
    }

    // Row number on the sheet (1-indexed, +2 for header row and 0-index offset)
    const sheetRow = rowIndex + 2;
    const currentRow = trackerRows[rowIndex];

    // Build the update fields via the writer-normalization gate (S265 civic.14
    // Phase 3): canonicalize phase, stamp vote-cycle, advance NextActionCycle,
    // record motion in MilestoneNotes. Replaces the old verbatim WRITEBACK_FIELDS
    // copy that let drifted phases reach the sheet and the engine zero them.
    const { updates, warnings: gateWarnings, changes } = normalizeTrackerWrite(dec.trackerUpdates, currentRow, CYCLE,
      { voteStaging: !!(dec._callVote || dec._petitionGate) });
    changes.forEach(ch => console.log(`  ${ch.field}: "${ch.old}" → "${ch.new}"`));
    gateWarnings.forEach(w => console.log(`  ⚠ ${w}`));
    if (dec.trackerUpdates && dec.trackerUpdates.RenewalVoteCycle !== undefined) {
      const staged = updates.RenewalVoteCycle !== undefined ||
        String(currentRow.RenewalVoteCycle == null ? '' : currentRow.RenewalVoteCycle) === String(dec.trackerUpdates.RenewalVoteCycle);
      renewOutcome[dec.initiativeId] = staged ? true : (gateWarnings.find(w => /renewal|Renewal/.test(w)) || 'renewal not written');
    }

    // Always update LastUpdated
    const today = new Date().toLocaleDateString('en-US');
    if (Object.keys(updates).length > 0) {
      updates['LastUpdated'] = today;
    }

    if (Object.keys(updates).length === 0) {
      console.log('  No changes needed (already current)');
      writeOutcome[dec.initiativeId] = true;
      skippedCount++;
      continue;
    }

    if (APPLY) {
      try {
        await sheets.updateRowFields(SHEET_NAME, sheetRow, updates);
        console.log(`  WRITTEN to row ${sheetRow} (${Object.keys(updates).length} fields)`);
        writeOutcome[dec.initiativeId] = true;
        updatedCount++;
      } catch (e) {
        console.error(`  ERROR writing row ${sheetRow}: ${e.message}`);
        writeOutcome[dec.initiativeId] = e.message;
      }
    } else {
      console.log(`  WOULD WRITE to row ${sheetRow} (${Object.keys(updates).length} fields)`);
      writeOutcome[dec.initiativeId] = true;
      updatedCount++;
    }
    console.log('');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // civic.38 Task 2 step 4 — CANDIDATE ROWS. `propose` moves folded Sunday
  // become full tracker rows via createInitiative (Status=proposed, Stage=Proposed, blank
  // VoteCycle, opening phase per the contract's lifecycle arc). Dry-run prints
  // the would-be rows; append only under --apply after the same clerk verdict
  // + gate as any other write. Retry identity: a candidate whose
  // ProposingOffice + ProposedCycle + normalized Name already exists is
  // skipped, so a chain re-run appends nothing.
  // ═══════════════════════════════════════════════════════════════════════════
  const CANDIDATES_FILE = path.join(DECISIONS_DIR, '_candidates', `candidates_c${CYCLE}.json`);
  const candidateOutcome = {};
  const candDoc = fs.existsSync(CANDIDATES_FILE)
    ? JSON.parse(fs.readFileSync(CANDIDATES_FILE, 'utf8'))
    : null;
  const candList = candDoc && candDoc.candidates ? Object.values(candDoc.candidates) : [];
  if (candList.length) {
    console.log(`\n=== Candidate rows (civic.38 propose moves) — ${candList.length} on file ===\n`);
    const createInit = require('./createInitiative');
    const slice = require('./buildCivicOfficeSlice');
    const { categoryIssue, budgetIssue } = require('./civicInterventionValidation');
    const seats = createInit.loadOfficeSeats();
    let auditForFold = null;
    try { auditForFold = JSON.parse(fs.readFileSync(path.join(ROOT, 'output', 'engine_audit_c' + CYCLE + '.json'), 'utf8')); } catch (_) { /* no audit on disk */ }
    slice.requireCycle(auditForFold, CYCLE, 'candidate geography audit');
    const c2p = slice.childToParentFromAudit(auditForFold);
    const normName = s => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const existingKeys = new Set(trackerRows.map(r =>
      [String(r.ProposingOffice || ''), String(r.ProposedCycle || ''), normName(r.Name)].join('|')));
    const appendedRows = [];
    let headers = null;
    if (APPLY) {
      const raw = await sheets.getRawSheetData(SHEET_NAME);
      headers = raw && raw[0] ? raw[0].map(h => String(h).trim()) : null;
      if (!headers || !headers.length) {
        console.error('  ERROR: could not read tracker header row — candidates NOT appended.');
      }
    }
    for (const cand of candList) {
      const moveId = cand.moveId || '?';
      if (cand.status && cand.status !== 'pending') { console.log(`  SKIP ${moveId}: status ${cand.status}`); continue; }
      // Job 2: category (no menu) + budget band, re-checked at the mint.
      const issue = categoryIssue(cand.category) || budgetIssue(cand.category, cand.budget);
      if (issue) {
        console.log(`  REFUSED ${moveId}: ${issue} (category "${cand.category}", budget "${cand.budget}")`);
        candidateOutcome[moveId] = issue;
        continue;
      }
      const hoodsFolded = [...new Set((cand.hoods || []).map(h => slice.foldHood(h, c2p)))];
      const spec = {
        name: cand.title,
        // Every seat-proposed row mints as `vote` (lib catalog note: the stage
        // model's Funded clears on a passed vote).
        type: 'vote',
        policyDomain: String(cand.category).trim().toLowerCase(),
        affectedNeighborhoods: hoodsFolded.join(', '),
        proposedCycle: CYCLE,
        proposingOffice: cand.proposingOffice,
        notes: String(cand.problem || '').slice(0, 200),
        // engine.255 Task 9: the seat's validated budget rides the fold into
        // the mint; createInitiative stores it canonically or refuses loudly.
        budget: cand.budget,
      };
      const key = [String(cand.proposingOffice || ''), String(CYCLE), normName(cand.title)].join('|');
      if (existingKeys.has(key)) {
        console.log(`  SKIP ${moveId}: "${cand.title}" already on the tracker for ${cand.proposingOffice} C${CYCLE} (retry identity — nothing appended)`);
        candidateOutcome[moveId] = true;
        continue;
      }
      try {
        const built = createInit.createInitiative({
          headers: headers || createInit.TRACKER_HEADERS,
          rows: trackerRows.concat(appendedRows), seats, spec,
        });
        console.log(`  ${APPLY ? 'APPEND' : 'WOULD APPEND'} ${built.row.InitiativeID} "${built.row.Name}" [${built.row.Type}/${built.row.PolicyDomain}] ${built.row.AffectedNeighborhoods} — ${built.row.ProposingOffice}, phase ${built.row.ImplementationPhase}, Status proposed, Stage ${built.row.Stage}`);
        if (APPLY && headers) {
          await sheets.appendRows(SHEET_NAME, [built.values]);
          console.log(`  APPENDED to ${SHEET_NAME}`);
          appendedRows.push(built.row);
          existingKeys.add(key);
        }
        candidateOutcome[moveId] = true;
      } catch (e) {
        console.error(`  REFUSED ${moveId}: ${e.message}`);
        candidateOutcome[moveId] = e.message;
      }
    }
  }

  // civic.38 Task 2 step 3 — post-apply move-ledger outcomes. Append-only:
  // each move's result is a NEW line for its moveId (a reader folds
  // last-line-wins). APPLY only — a dry run posts nothing.
  if (APPLY) {
    const manifestPath = path.join(ROOT, 'output', 'cron-civic', 'moves', `fold_c${CYCLE}.json`);
    if (fs.existsSync(manifestPath)) {
      const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      // civic.40: the close for CYCLE folds the week filed under CYCLE−1; outcomes go
      // back to that week's ledger file. A pre-civic.40 manifest has no moveCycle.
      const MOVE_CYCLE = manifest.moveCycle != null ? Number(manifest.moveCycle) : CYCLE;
      const at = new Date().toISOString();
      const lines = [];
      for (const [initId, moveIds] of Object.entries(manifest.work || {})) {
        const ok = writeOutcome[initId];
        for (const id of moveIds) {
          lines.push({ moveId: id, cycle: MOVE_CYCLE, closeCycle: CYCLE, status: ok === true ? 'applied' : 'failed',
            detail: ok === true ? `LastWorkCycle/LastWorkSeat written for ${initId}` : 'write failed: ' + (ok || 'row not processed'), at });
        }
      }
      for (const id of manifest.candidates || []) {
        const ok = candidateOutcome[id];
        if (ok === undefined) continue;
        lines.push({ moveId: id, cycle: MOVE_CYCLE, closeCycle: CYCLE, status: ok === true ? 'applied' : 'failed',
          detail: ok === true ? 'candidate row appended to Initiative_Tracker' : String(ok), at });
      }
      // game-loop amendment 2026-09-21 — call-vote moves scheduled by the
      // Sunday sweep get their outcome from the row write like a work move.
      for (const [initId, id] of Object.entries(manifest.callVotes || {})) {
        const ok = writeOutcome[initId];
        lines.push({ moveId: id, cycle: MOVE_CYCLE, closeCycle: CYCLE, status: ok === true ? 'applied' : 'failed',
          detail: ok === true ? `vote scheduled for ${initId} (VoteCycle ${CYCLE + 1})` : 'write failed: ' + (ok || 'row not processed'), at });
      }
      // Initiatives in the World Job 6 — renew moves staged by the Sunday sweep.
      for (const [initId, id] of Object.entries(manifest.renewals || {})) {
        const ok = writeOutcome[initId] === true ? renewOutcome[initId] : writeOutcome[initId];
        lines.push({ moveId: id, cycle: MOVE_CYCLE, closeCycle: CYCLE, status: ok === true ? 'applied' : 'failed',
          detail: ok === true ? `renewal vote staged for ${initId} (RenewalVoteCycle ${CYCLE + 1})` : 'write failed: ' + (ok || 'row not processed'), at });
      }
      // engine.238 — the chief's patrol strategy.
      if (manifest.patrol && manifest.patrol.moveId && manifest.patrol.strategy) {
        let ok;
        try { ok = await writePatrolStrategyToConfig(manifest.patrol.strategy, CYCLE); }
        catch (e) { ok = 'write threw: ' + e.message; }
        if (ok === true) {
          const statePath = path.join(ROOT, 'output', 'cron-civic', 'patrol_state.json');
          fs.writeFileSync(statePath, JSON.stringify({ strategy: manifest.patrol.strategy, setAtClose: CYCLE,
            moveId: manifest.patrol.moveId, note: manifest.patrol.note || '', agentDir: manifest.patrol.agentDir || null }, null, 2) + '\n');
        }
        lines.push({ moveId: manifest.patrol.moveId, cycle: MOVE_CYCLE, closeCycle: CYCLE, status: ok === true ? 'applied' : 'failed',
          detail: ok === true ? `patrol strategy ${manifest.patrol.strategy} from the next fire` : 'write failed: ' + ok, at });
        for (const id of manifest.patrolSuperseded || []) {
          lines.push({ moveId: id, cycle: MOVE_CYCLE, closeCycle: CYCLE, status: 'superseded', detail: 'a later patrol move the same week stands', at });
        }
      }
      if (lines.length) {
        const ledgerFile = path.join(ROOT, 'output', 'cron-civic', 'moves', `moves_c${MOVE_CYCLE}.jsonl`);
        fs.mkdirSync(path.dirname(ledgerFile), { recursive: true });
        fs.appendFileSync(ledgerFile, lines.map(l => JSON.stringify(l)).join('\n') + '\n');
        console.log(`\nMove ledger: ${lines.filter(l => l.status === 'applied').length} applied / ${lines.filter(l => l.status === 'failed').length} failed → ${path.relative(ROOT, ledgerFile)}`);
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // CIVIC VOICE SENTIMENT — aggregate across the whole cascade (S137b; G-R3 S246)
  // ═══════════════════════════════════════════════════════════════════════════

  // G-R3 (S246 ES-5): pre-fix sentiment scored only the `decisions` that hit the
  // tracker-write path (C95: 2 of 4, because (a) it iterated decisions not the
  // cascade and (b) brittle substring matching missed phase variants like
  // `design-development-active` / `active-construction-phase-2-planning`). With
  // 40 voice statements across 11 agents, deriving city temperature from 2
  // decisions undercounts the cascade by an order of magnitude. Fix: score EVERY
  // initiative that drew voice activity (audit.byInitiative), weight by statement
  // count (volume = cascade weight), and match phases by KEYWORD TOKEN so name
  // variants resolve. Engine Phase 2 reads civicVoiceSentiment.

  const PHASE_SENTIMENT = {
    'disbursement-active': 0.8, 'dispatch-live': 0.8, 'operational': 0.7,
    'construction-active': 0.6, 'implementation-active': 0.6, 'pilot-active': 0.5,
    'pilot_evaluation': 0.5, 'complete': 0.5, 'design-phase': 0.2,
    'visioning-complete': 0.1, 'legislation-filed': 0.1, 'vote-ready': 0.3,
    'vote-scheduled': 0, 'announced': 0, 'visioning': 0,
    'stalled': -0.6, 'blocked': -0.8, 'suspended': -0.7, 'defunded': -1.0
  };
  // Token fallback (checked in order) — resolves phase-name variants the exact
  // table misses. e.g. 'design-development-active' → design 0.3;
  // 'active-construction-phase-2-planning' → construction 0.6.
  const PHASE_TOKENS = [
    [/defund/, -1.0], [/block/, -0.8], [/suspend/, -0.7], [/stall/, -0.6],
    [/disburs/, 0.8], [/dispatch|live/, 0.8], [/operational/, 0.7],
    [/construction/, 0.6], [/implementation/, 0.6], [/pilot/, 0.5],
    [/complete/, 0.5], [/vote-ready|vote_ready/, 0.3], [/design/, 0.3],
    [/legislation|visioning/, 0.1], [/announce|vote-sched/, 0.0],
  ];
  function phaseScore(phase) {
    if (!phase) return undefined;
    if (PHASE_SENTIMENT[phase] !== undefined) return PHASE_SENTIMENT[phase];
    for (const pk of Object.keys(PHASE_SENTIMENT)) if (phase.indexOf(pk) >= 0) return PHASE_SENTIMENT[pk];
    for (const [re, s] of PHASE_TOKENS) if (re.test(phase)) return s;
    return undefined;
  }
  function phaseForInitiative(initId) {
    const dec = decisions.find(d => d.initiativeId === initId);
    let phase = dec ? (dec.trackerUpdates.ImplementationPhase || '').toLowerCase() : '';
    if (!phase) {
      const row = trackerRows.find(r => r.InitiativeID === initId || r.ID === initId || r.id === initId);
      if (row) phase = (row.ImplementationPhase || '').toLowerCase();
    }
    return phase;
  }

  // Cascade attribution via assembleDecisions' 3-signal grouping (project-file +
  // topic fallbacks) — the audit's narrower InitiativeID-only resolution drops
  // owner statements (no explicit InitiativeID) to UNKNOWN, which is what
  // undercounted sentiment to 2. Fall back to the audit if the grouping is empty.
  let cascadeCounts = {};
  try {
    const groups = assemble.buildGroups(assemble.loadVoiceFiles(CYCLE));
    for (const [initId, grp] of groups.entries()) cascadeCounts[initId] = grp.length;
  } catch (e) {
    console.warn(`  WARN: cascade grouping failed (${e.message}); falling back to audit attribution`);
    for (const k of Object.keys(audit.byInitiative)) cascadeCounts[k] = audit.byInitiative[k].length;
  }

  // Score across every initiative the cascade touched, weighted by statement count.
  const initiativesWithActivity = Object.keys(cascadeCounts).filter(k => k && k !== 'UNKNOWN');
  let weightedSum = 0, weightTotal = 0, initiativesScored = 0;
  const unscored = [];
  for (const initId of initiativesWithActivity) {
    const weight = cascadeCounts[initId]; // statement count
    const score = phaseScore(phaseForInitiative(initId));
    if (score === undefined) { unscored.push(initId); continue; }
    weightedSum += score * weight;
    weightTotal += weight;
    initiativesScored++;
  }
  const civicSentiment = weightTotal > 0 ? weightedSum / weightTotal : 0;
  const statementsScored = initiativesWithActivity
    .filter(k => unscored.indexOf(k) === -1)
    .reduce((n, k) => n + cascadeCounts[k], 0);
  const sentimentFile = path.join(ROOT, 'output', `civic_sentiment_c${CYCLE}.json`);

  const sentimentData = {
    cycle: CYCLE,
    civicVoiceSentiment: parseFloat(civicSentiment.toFixed(3)),
    statementsScored,
    initiativesScored,
    decisionsScored: initiativesScored, // back-compat field name
    derivation: 'statement-weighted across cascade (G-R3 S246)',
    timestamp: new Date().toISOString()
  };

  // S215 civic.9b (G-R15) — sentiment write is APPLY-gated (dry-run contract).
  console.log(`\nCivic Voice Sentiment: ${civicSentiment.toFixed(3)} (statement-weighted across ${initiativesScored} initiatives / ${statementsScored} statements)`);
  if (unscored.length > 0) console.log(`  (unscored — no resolvable phase: ${unscored.join(', ')})`);
  if (APPLY) {
    fs.writeFileSync(sentimentFile, JSON.stringify(sentimentData, null, 2));
    console.log(`Written to: ${path.basename(sentimentFile)}`);
    // engine.138 / G-PF18 — the JSON file above is a local artifact the LIVE
    // engine can never read: Apps Script has no filesystem, so Phase 2's
    // loadCivicVoiceSentiment_ defaulted to 0 for the entire life of the
    // feature. The sheet is the carrier that actually reaches the world.
    await writeCivicSentimentToConfig(civicSentiment, CYCLE);
  } else {
    console.log(`(dry-run — sentiment file NOT written, World_Config NOT touched; use --apply to persist)`);
  }

  console.log(`\n=== Summary ===`);
  console.log(`Updated: ${updatedCount} | Skipped: ${skippedCount} | Total: ${decisions.length}`);
  if (audit.collisions.length > 0) {
    const strictCount = audit.collisions.filter(c => c.strict).length;
    if (strictCount > 0) {
      console.log(`Schema collisions (strict, post-migration): ${strictCount} — fix upstream voice agents and re-run.`);
    } else {
      console.log(`Schema collisions (deprecation-warning): ${audit.collisions.length} — pre-migration default-primary expected.`);
    }
  }
  if (!APPLY && updatedCount > 0) {
    console.log(`\nDry run — use --apply to write to ${SHEET_NAME}`);
  }
  console.log('');
}

if (require.main === module) {
  main().catch(e => { console.error(e); process.exit(1); });
}

// S265 civic.14 Phase 3 — exported for unit testing the write-normalization gate.
module.exports = { normalizeTrackerWrite };
