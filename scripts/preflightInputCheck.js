#!/usr/bin/env node
/**
 * preflightInputCheck.js — canonical /pre-flight engine-input check.
 * [engine/sheet] S246 ES-7 / G-PF1 (absorbs engine.28 script half).
 *
 * Verifies the MANUAL inputs are ready before a cycle runs. The engine won't
 * fail without these — it produces a cycle with silent gaps. Replaces the
 * per-run /tmp/preflight_c<N>.js rebuild (G-PF1): one command, deterministic
 * classification, stdout report matching .claude/skills/pre-flight/SKILL.md
 * §Output + non-zero exit on NOT READY.
 *
 * Gap fixes baked in vs the pre-S246 skill text:
 *   G-PF2 — env via require('../lib/env') (sources ~/.config/godworld/.env),
 *           NOT a project-root .env (which doesn't exist).
 *   G-PF3 — Initiative output carries the §Placeholder Convention class
 *           breakdown (real / placeholder / partial-real / bloat), not a flat
 *           "all valid".
 *   G-PF11 — the deriver reads the PIN's real `canonical C<N>` format; the old
 *            `Cycle: N`-only grep matched nothing, so no-arg runs always exit 2.
 *   G-PF26 — NamesUsed resolved against the ledger at pre-flight, not first at
 *            world-summary time, after the engine already consumed the row.
 *   G-PF4 — target cycle auto-derived from SESSION_CONTEXT.md header (Cycle: N,
 *           +1 when that cycle has shipped); --cycle=<N> overrides.
 *   G-PF5 — Processed enum: a coverage row is unprocessed unless its Processed
 *           cell lowercases to 'true' (matches applyEditionCoverageEffects).
 *   G-PF6 — Initiative_Tracker keyed off the canonical InitiativeID column.
 *
 * Usage:
 *   node scripts/preflightInputCheck.js                 # auto-derive target cycle
 *   node scripts/preflightInputCheck.js --cycle=96      # explicit target
 *
 * Exit codes:
 *   0  READY (or warnings only)
 *   1  NOT READY (missing required sports cols, partial-real initiative rows, or an input tab that could not be read)
 *   2  argument / data error
 */

require('../lib/env');
const fs = require('fs');
const path = require('path');
const sheets = require('../lib/sheets');
// G-PF26: the read side's name resolver, reused verbatim — exact match or refuse,
// with the S361 legacy-typo rescue. One contract, checked earlier.
const { resolveFeedNames } = require('./buildWorldSummary');

const SPORTS_SHEET = 'Oakland_Sports_Feed';
const INITIATIVE_SHEET = 'Initiative_Tracker';
const COVERAGE_SHEET = 'Edition_Coverage_Ratings';

// Step 1 — sports feed columns.
const SPORTS_REQUIRED = ['Cycle', 'SeasonType', 'EventType', 'TeamsUsed'];
const SPORTS_RECOMMENDED = ['NamesUsed', 'Team Record', 'FanSentiment', 'PlayerMood'];

// Step 5 — §Placeholder Convention engine-critical fields (a real row needs
// Name + all four populated; missing any → partial-real / NOT READY).
const INITIATIVE_ID_COL = 'InitiativeID';
const INITIATIVE_ENGINE_CRITICAL = ['Status', 'ImplementationPhase', 'PolicyDomain', 'AffectedNeighborhoods'];

function blank(v) {
  return v == null || String(v).trim() === '';
}

function parseArgCycle() {
  const arg = process.argv.find(a => a.startsWith('--cycle='));
  if (!arg) return null;
  const n = parseInt(arg.split('=')[1], 10);
  if (!Number.isFinite(n) || n < 0) {
    console.error('[ERROR] --cycle expects a non-negative integer');
    process.exit(2);
  }
  return n;
}

// G-PF4 — derive the next-to-run cycle from SESSION_CONTEXT.md header.
// `Cycle: N` is the current cycle; if its edition has shipped (header carries a
// CANONIZED / post-publish-COMPLETE / PUBLISHED marker for cycle N) the next
// cycle to run is N+1, else N.
function deriveTargetCycle() {
  // G-PF11 (S407): this read ONLY `Cycle: N`, a token the PIN line has never
  // carried — verified 0 matches across the file's history — so the documented
  // no-argument invocation exited 2 every single time and every run needed
  // --cycle=. The PIN's actual format is `canonical C105`. Both are accepted
  // now, PIN format first since that is the line that exists.
  const scPath = path.join(__dirname, '..', 'SESSION_CONTEXT.md');
  let text = '';
  try {
    text = fs.readFileSync(scPath, 'utf8');
  } catch (e) {
    console.error('[ERROR] could not read SESSION_CONTEXT.md for cycle derivation: ' + e.message);
    console.error('        pass --cycle=<N> explicitly.');
    process.exit(2);
  }
  const lines_ = text.split('\n');
  const CYCLE_PATTERNS = [/canonical\s+C(\d+)/i, /Cycle:\s*(\d+)/];
  let header = '', m = null;
  for (const pat of CYCLE_PATTERNS) {
    const line = lines_.find(l => pat.test(l));
    if (line) { header = line; m = line.match(pat); break; }
  }
  if (!m) {
    console.error('[ERROR] no cycle found in SESSION_CONTEXT — looked for "canonical C<N>" (PIN format)');
    console.error('        and legacy "Cycle: N". Pass --cycle=<N>.');
    process.exit(2);
  }
  const current = parseInt(m[1], 10);
  const shipped = new RegExp(
    `(CYCLE\\s*${current}\\s*CANONIZED|C${current}\\s*/?post-publish\\s*COMPLETE|C${current}\\s+PUBLISHED)`, 'i'
  ).test(header);
  return { target: shipped ? current + 1 : current, current, shipped };
}

function classifyInitiativeRow(row) {
  const id = row[INITIATIVE_ID_COL];
  const name = row.Name;
  const critical = INITIATIVE_ENGINE_CRITICAL;
  const missing = critical.filter(f => blank(row[f]));

  // Decision tree (first match wins) — §Placeholder Convention.
  // 1. fully empty (incl. InitiativeID) → bloat
  if (blank(id) && blank(name) && missing.length === critical.length) return { cls: 'bloat' };
  // 2. only InitiativeID populated → placeholder
  if (!blank(id) && blank(name) && missing.length === critical.length) return { cls: 'placeholder', id };
  // 3. InitiativeID + Name, missing ≥1 engine-critical → partial-real (block)
  if (!blank(id) && !blank(name) && missing.length > 0) return { cls: 'partial-real', id, missing };
  // 4. InitiativeID + Name + all engine-critical → real
  if (!blank(id) && !blank(name) && missing.length === 0) return { cls: 'real', id };
  // anything else (e.g. Name without InitiativeID) → treat as partial/bloat-ish
  if (blank(id)) return { cls: 'bloat' };
  return { cls: 'partial-real', id, missing };
}

async function loadSheet(name) {
  try {
    return await sheets.getSheetAsObjects(name);
  } catch (e) {
    return { __error: e.message };
  }
}

async function main() {
  const overrideCycle = parseArgCycle();
  let target, derivationNote;
  if (overrideCycle != null) {
    target = overrideCycle;
    derivationNote = `--cycle=${target} (explicit)`;
  } else {
    const d = deriveTargetCycle();
    target = d.target;
    derivationNote = `auto: SESSION_CONTEXT Cycle ${d.current}${d.shipped ? ' shipped → +1' : ' not shipped → same'}`;
  }
  const prevCycle = target - 1;

  const lines = [];
  const warnings = [];
  let notReady = false;
  // governance.63 Task 2: a tab that could not be read is not a warning. The fire reads it; an unread input is NOT READY.
  const readFailed = [];

  lines.push(`PRE-FLIGHT: Cycle ${target}`);
  lines.push('='.repeat(40));
  lines.push(`Target derivation: ${derivationNote}`);
  lines.push('');

  // ── Step 1: Sports Feed ──
  const sports = await loadSheet(SPORTS_SHEET);
  if (sports.__error) {
    lines.push(`[!] Sports Feed: READ FAILED — ${sports.__error}`);
    readFailed.push(SPORTS_SHEET);
  } else {
    const rows = sports.filter(r => String(r.Cycle).match(/\d+/) && parseInt(String(r.Cycle).match(/\d+/)[0], 10) === target);
    // Sheet row for every kept row — a name defect is only fixable at its cell,
    // so "row 3" (filtered position) is useless and "E212" is the whole report.
    const sheetRowOf = new Map();
    sports.forEach((r, i) => sheetRowOf.set(r, i + 2));
    if (rows.length === 0) {
      lines.push(`[ ] Sports Feed: NO entries for C${target} — required inputs missing`);
      notReady = true;
    } else {
      const reqMissing = [];
      const recMissing = [];
      for (let i = 0; i < rows.length; i++) {
        // engine.338: a `question` row asks one citizen; it needs no club (TeamsUsed may be blank — a MUBA legend is on none)
        const isQuestion = String(rows[i].EventTrigger || '').trim().toLowerCase() === 'question';
        for (const c of SPORTS_REQUIRED) if (blank(rows[i][c]) && !(isQuestion && c === 'TeamsUsed')) reqMissing.push(`row ${i + 1}:${c}`);
        for (const c of SPORTS_RECOMMENDED) if (blank(rows[i][c])) recMissing.push(`row ${i + 1}:${c}`);
      }
      if (reqMissing.length > 0) {
        lines.push(`[ ] Sports Feed: ${rows.length} entries, MISSING required: ${reqMissing.join(', ')}`);
        notReady = true;
      } else if (recMissing.length > 0) {
        lines.push(`[!] Sports Feed: ${rows.length} entries, all required populated; thin on recommended (${recMissing.length} cells)`);
        warnings.push(`sports recommended cols thin (${recMissing.length} cells)`);
      } else {
        lines.push(`[x] Sports Feed: ${rows.length} entries, all required + recommended columns populated`);
      }
      // ── engine.247 / G-EC61: a W-L that is a valid month-day (4-1, 7-2) is stored as a DATE on
      // an automatic-format cell. Display reads (this script, every Node reader) see "7-2"; the
      // engine's getValues() sees a Date. Only an UNFORMATTED read can tell. The engine now
      // converts it back, so this is a warning — it means the column lost its plain-text format.
      try {
        const client = await sheets.getClient();
        const spreadsheetId = process.env.GODWORLD_SHEET_ID;
        const hdr = (await client.spreadsheets.values.get({ spreadsheetId, range: `${SPORTS_SHEET}!1:1` })).data.values[0];
        const col = hdr.indexOf('Team Record');
        if (col >= 0) {
          const L = sheets.columnIndexToLetter ? sheets.columnIndexToLetter(col) : String.fromCharCode(65 + col);
          const raw = (await client.spreadsheets.values.get({
            spreadsheetId, range: `${SPORTS_SHEET}!${L}2:${L}`, valueRenderOption: 'UNFORMATTED_VALUE',
          })).data.values || [];
          const dated = rows.map(r => sheetRowOf.get(r)).filter(n => raw[n - 2] && typeof raw[n - 2][0] === 'number');
          if (dated.length > 0) {
            lines.push(`[!] Sports Feed records: ${dated.length} Team Record cell(s) stored as a DATE, not text — ${L}${dated.join(`, ${L}`)} (set the column to Plain text and re-type)`);
            warnings.push(`sports Team Record stored as date (${dated.length})`);
          } else {
            lines.push('[x] Sports Feed records: every Team Record cell is stored as text');
          }
        }
      } catch (e) {
        lines.push(`[!] Sports Feed records: storage-type check failed — ${e.message}`);
        readFailed.push(SPORTS_SHEET + ' (record cells)');
      }
      // ── G-EC57: a WeekRecord on a non game-result row is refused by the engine and logged to
      // Engine_Errors (live C108 row 226). Knowable here.
      // Parity by execution: the engine's own validator, not a copy of its rule.
      const { sportsWeekForEntry_ } = require('../utilities/sportsWeekRecord.js');
      const weekRejects = [];
      for (const r of rows) {
        try { sportsWeekForEntry_({ weekRecord: r.WeekRecord, eventType: r.EventType }); }
        catch (e) { weekRejects.push(`row ${sheetRowOf.get(r)} (${r.EventType}, "${r.WeekRecord}"): ${e.message}`); }
      }
      if (weekRejects.length > 0) {
        lines.push(`[ ] Sports Feed weeks: the engine will refuse ${weekRejects.length} WeekRecord cell(s) — ${weekRejects.join('; ')}`);
        notReady = true;
      } else {
        lines.push('[x] Sports Feed weeks: every WeekRecord cell passes the engine validator');
      }
      // ── G-PF26 (S407): NamesUsed resolution at pre-flight ──
      // C105 `Oakland_Sports_Feed!E212` carried two stacked defects in one cell:
      // a missing comma merging two pitchers into one token, and a misspelling
      // under it. The engine consumed the row at Phase 2 without complaint; the
      // only thing that caught it was buildWorldSummary choosing to be loud —
      // AFTER the cycle had run. The row's angle was "the A's rotation is
      // stellar" and the sports desk could reach neither pitcher in it.
      //
      // The dashboard write path already refuses a bad name at entry, but no
      // code path can guard a human typing into the sheet, which is where this
      // one came from. So the check goes where every row passes regardless of
      // who wrote it. Same resolver the read side uses (engine.125's
      // resolveFeedNames_) — not a second opinion, the same contract moved
      // earlier. WARNING, not a blocker: a name typo degrades one story, it does
      // not corrupt engine state, and the cycle should not be held for it.
      const nameNotes = [];
      for (const r of rows) {
        const cell = 'row ' + (sheetRowOf.get(r) || '?');
        const raw = String(r.NamesUsed || '');
        // A comma-separated token with 4+ words is the missing-comma shape. The
        // resolver would try the whole merged string and just say "unresolved";
        // naming the actual defect is what makes it a 5-second fix.
        for (const tok of raw.split(/[,;](?![^(]*\))/)) {   // outside brackets only (C117 G-EC43)
          const words = tok.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
          if (words.length >= 4 && words.filter(w => /^[A-Z]/.test(w)).length >= 3) {
            nameNotes.push(`${cell}: "${tok.trim()}" looks like TWO names with a missing comma`);
          }
        }
        try { resolveFeedNames(raw, nameNotes, cell); } catch (e) {
          nameNotes.push(`${cell}: name resolver unavailable — ${e.message}`);
        }
      }
      if (nameNotes.length > 0) {
        lines.push(`[!] Sports Feed names: ${nameNotes.length} unresolved//suspect — the desk cannot interview these people`);
        for (const n of nameNotes) lines.push(`      - ${n}`);
        warnings.push(`sports feed names unresolved (${nameNotes.length})`);
      } else {
        lines.push(`[x] Sports Feed names: every NamesUsed entry resolves to a ledger citizen`);
      }
    }
  }

  // ── Step 2: Citizen Intake (G-EC56, C109) ──
  // processIntake_ (engine.51 v3) reads the `Intake` tab every fire: a row with a blank
  // IntakeStatus is pending, a Family key + Relation is a household (engine.109), an
  // honorific in First goes to review and stays there. Report what the fire will do with
  // each pending row so a dead row is seen before the fire, not after.
  const intake = await loadSheet('Intake');
  if (intake.__error) {
    lines.push(`[!] Citizen Intake: READ FAILED — ${intake.__error}`);
    readFailed.push('Intake');
  } else {
    // Same pattern as USAGE_HONORIFIC_RE (phase05-citizens/processAdvancementIntake.js) — an Apps Script global, not requirable.
    const HONORIFIC = /^(?:dr|rev|revd|fr|prof|professor|mr|mrs|ms|mx|bishop|rabbi|imam|pastor|deacon|sister|father|mother|elder|hon|sen|rep|gov|mayor|councilmember|councilman|councilwoman|capt|lt|sgt|ofc|det|chief)\.?$/i;
    const pending = intake.filter(r => !blank(r.First) || !blank(r.Last)).filter(r => blank(r.IntakeStatus));
    const stuck = intake.filter(r => /^review/i.test(String(r.IntakeStatus || ''))).length;
    const households = {};
    const dead = [];
    let singles = 0;
    for (const r of pending) {
      const name = `${String(r.First || '').trim()} ${String(r.Last || '').trim()}`.trim();
      if (blank(r.First) || blank(r.Last)) dead.push(`"${name}" needs both First and Last`);
      else if (HONORIFIC.test(String(r.First).trim())) dead.push(`"${name}" — "${String(r.First).trim()}" is an honorific, not a first name`);
      else if (!blank(r.Family) && !blank(r.Relation)) (households[String(r.Family).trim()] = households[String(r.Family).trim()] || []).push(String(r.Relation).trim().toLowerCase());
      else singles++;
    }
    const hhKeys = Object.keys(households);
    const headless = hhKeys.filter(k => households[k].filter(x => x === 'head').length !== 1);
    lines.push(`[${dead.length || headless.length ? '!' : 'x'}] Citizen Intake: ${pending.length} pending — ${hhKeys.length} household(s) (${hhKeys.reduce((n, k) => n + households[k].length, 0)} members), ${singles} single row(s), ${dead.length} the engine will send to review; ${stuck} already in review`);
    for (const d of dead) lines.push(`      - ${d}`);
    for (const k of headless) lines.push(`      - household "${k}" needs exactly one head`);
    if (dead.length) warnings.push(`intake rows headed for review (${dead.length})`);
    if (headless.length) warnings.push(`intake household without one head (${headless.length})`);
    if (stuck) warnings.push(`intake rows parked in review (${stuck}) — nothing clears them`);
  }

  // ── Steps 3-4: intakes (NOT WIRED) ──
  lines.push('[ ] Business Intake: NOT WIRED');
  lines.push('[ ] Storyline Intake: NOT WIRED');

  // ── The mint queue, its notes, the time budget (governance.63 Task 3, C118) ──
  // What C118 found only after its fire: Carmen Mesa held at the door, three more rows a blank Neighborhood from
  // holding, four arrivals whose Notes named the build and were written into their life lines, and the first log trim
  // inside a 60 s reserve. Each rule below is the engine's own, cited; a changed rule there must change here.
  const advQ = await loadSheet('Advancement_Intake1');
  const ledgerQ = advQ.__error ? null : await loadSheet('Simulation_Ledger');
  if (advQ.__error || ledgerQ.__error) {
    lines.push(`[!] Mint queue: READ FAILED — ${advQ.__error || ledgerQ.__error}`);
    readFailed.push(advQ.__error ? 'Advancement_Intake1' : 'Simulation_Ledger');
  } else {
    // normalizeCitizenName_ (phase05-citizens/processAdvancementIntake.js:300)
    const norm = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    const nameCount = new Map();
    for (const r of ledgerQ) { const k = norm(r.First) + ' ' + norm(r.Last); nameCount.set(k, (nameCount.get(k) || 0) + 1); }
    const simYear = 2040 + (Math.ceil(target / 52) - 1); // simYearFromCycle_ (phase01-config/advanceSimulationCalendar.js:331)
    // the build's own words — the same pattern buildWorldSummary.js worldLine_ strips after the fact
    const BUILD_WORDS = /\b(?:builder|research-build|engine-sheet|(?:pipeline|engine|civic|governance|research|infrastructure)\.\d+)\b/i;
    const queued = advQ.filter(r => String(r.First || '').trim() || String(r.Last || '').trim());
    const held = [], ambiguous = [], buildNotes = []; let mints = 0, updates = 0;
    const seenNew = new Set();
    for (const r of queued) {
      const name = `${String(r.First || '').trim()} ${String(r.Last || '').trim()}`.trim();
      const k = norm(r.First) + ' ' + norm(r.Last);
      const hits = nameCount.get(k) || 0;
      // Notes go into the life line on both arms: 'Added to Simulation_Ledger as Tier N. ' + notes (:1340), 'Intake at Tier N. ' + notes (:1058)
      if (BUILD_WORDS.test(String(r.Notes || ''))) buildNotes.push(`${name}: "${String(r.Notes).slice(0, 90)}"`);
      if (hits > 1) { ambiguous.push(`${name} (${hits} ledger citizens share the name — the row is skipped and cleared, :920)`); continue; }
      if (hits === 1 || seenNew.has(k)) { updates++; continue; }
      // the hold rule (:1068-1071): BirthYear > 1900, a Neighborhood, and a RoleType unless a minor
      const by = Number(r.BirthYear); const needs = [];
      if (!(by > 1900)) needs.push('BirthYear');
      if (!String(r.Neighborhood || '').trim()) needs.push('Neighborhood');
      if (!String(r.RoleType || '').trim() && !(by > 1900 && simYear - by < 18)) needs.push('RoleType');
      if (needs.length) held.push(`${name} — needs ${needs.join(', ')}`); else { mints++; seenNew.add(k); }
    }
    lines.push(`[x] Mint queue: ${queued.length} row(s) — ${mints} new citizen(s) complete, ${updates} for a citizen already on the ledger, ${held.length} the door will hold, ${ambiguous.length} ambiguous`);
    if (held.length) {
      lines.push(`[!] Mint queue: ${held.length} new-citizen row(s) will NOT mint at this fire — the door holds an incomplete row (engine.351):`);
      for (const h of [...new Set(held)]) lines.push(`      - ${h}`);
      warnings.push(`mint queue: ${held.length} row(s) will be held`);
    }
    if (ambiguous.length) {
      lines.push(`[!] Mint queue: ${ambiguous.length} row(s) match more than one citizen:`);
      for (const a of ambiguous) lines.push(`      - ${a}`);
      warnings.push(`mint queue: ${ambiguous.length} ambiguous name(s)`);
    }
    if (buildNotes.length) {
      lines.push(`[ ] Mint queue: ${buildNotes.length} row(s) carry the build's own words in Notes — the door writes Notes into the citizen's life line (NOT READY; reword the Notes cell as the world would say it):`);
      for (const b of buildNotes) lines.push(`      - ${b}`);
      notReady = true;
    }
  }

  // The life-log trim (utilities/archiveLifeHistory.js: runs last, when LifeHistory_Log holds more than CYCLE_TRIGGER_ROWS
  // = 12000 rows at the end of the fire) against the reserve the engine keeps for its tail (World_Config tailReserveMs).
  // C118: first trim, 44 s live (83 s on the bench).
  const TRIM_TRIGGER_ROWS = 12000, TRIM_RESERVE_MS = 150000;
  let logRows = null, cfgRows = null;
  try { logRows = await sheets.getSheetData('LifeHistory_Log'); cfgRows = await sheets.getSheetData('World_Config'); }
  catch (e) { lines.push(`[!] Time budget: READ FAILED — ${e.message}`); readFailed.push('LifeHistory_Log / World_Config'); }
  if (logRows && cfgRows) {
    const cIdx = logRows[0].indexOf('Cycle');
    const lastFire = cIdx >= 0 ? logRows.filter(r => Number(r[cIdx]) === prevCycle).length : 0;
    const now = logRows.length - 1;
    const reserveRow = cfgRows.find(r => String(r[0]).trim() === 'tailReserveMs');
    const reserve = reserveRow ? Number(reserveRow[1]) : NaN;
    const trimDue = now + lastFire > TRIM_TRIGGER_ROWS;
    lines.push(`[x] Time budget: LifeHistory_Log ${now} rows (+${lastFire} at C${prevCycle}) — trim ${trimDue ? 'WILL run' : 'not due'} at this fire (over ${TRIM_TRIGGER_ROWS}); tailReserveMs ${Number.isFinite(reserve) ? reserve : 'NOT SET'}`);
    if (trimDue && !(reserve >= TRIM_RESERVE_MS)) {
      lines.push(`[ ] Time budget: the log trim is due and tailReserveMs is ${Number.isFinite(reserve) ? reserve : 'not set'} — under ${TRIM_RESERVE_MS} the trim can run past the wall (NOT READY; the reserve is the builder's dial)`);
      notReady = true;
    }
  }

  // ── Step 5: Initiative Tracker ──
  const inits = await loadSheet(INITIATIVE_SHEET);
  if (inits.__error) {
    lines.push(`[!] Initiative Tracker: READ FAILED — ${inits.__error}`);
    readFailed.push(INITIATIVE_SHEET);
  } else {
    const counts = { real: 0, placeholder: 0, 'partial-real': 0, bloat: 0 };
    const placeholders = [];
    const partials = [];
    for (const row of inits) {
      const c = classifyInitiativeRow(row);
      counts[c.cls]++;
      if (c.cls === 'placeholder') placeholders.push(c.id);
      if (c.cls === 'partial-real') partials.push(c);
    }
    if (partials.length > 0) {
      lines.push(`[ ] Initiative Tracker: ${counts.real} real / ${counts.placeholder} placeholder / ${counts.bloat} bloat — ${partials.length} PARTIAL-REAL (NOT READY)`);
      for (const p of partials) lines.push(`      ${p.id}: missing ${p.missing.join(', ')}`);
      notReady = true;
    } else {
      lines.push(`[x] Initiative Tracker: ${counts.real} real / ${counts.placeholder} placeholder / ${counts.bloat} bloat`);
    }
    for (const id of placeholders) lines.push(`      INFO placeholder ${id} — reserved slot, no validation required`);
    // Currency check (S380 — the C104 miss): a shape-valid tracker can still be
    // STALE — NextActionCycle rows scheduled for a past cycle mean the civic
    // pipeline (city hall) never processed them. Not blocking: the engine loses
    // nothing (no vote trigger reads past-due NextActionCycle; city hall
    // processes late and applyTrackerUpdates G-PREP2 re-forwards the schedule)
    // — but an unattended run must SEE it, not sail through on READY.
    const stale = inits
      .map(row => ({ id: row.InitiativeID, next: parseInt(String(row.NextActionCycle || ''), 10) }))
      .filter(r => r.id && Number.isFinite(r.next) && r.next < target);
    if (stale.length > 0) {
      lines.push(`      STALE: ${stale.length} row(s) with past-due NextActionCycle (city hall behind): ` +
        stale.map(r => `${r.id}=C${r.next}`).join(', '));
      warnings.push(`initiative tracker stale — ${stale.length} past-due NextActionCycle row(s)`);
    }
  }

  // ── Step 6: Edition Coverage Ratings (previous cycle) ──
  const coverage = await loadSheet(COVERAGE_SHEET);
  if (coverage.__error) {
    lines.push(`[!] Coverage Ratings: READ FAILED — ${coverage.__error}`);
    readFailed.push(COVERAGE_SHEET);
  } else {
    const prevRows = coverage.filter(r => String(r.Cycle).match(/\d+/) && parseInt(String(r.Cycle).match(/\d+/)[0], 10) === prevCycle);
    if (prevRows.length === 0) {
      lines.push(`[!] Coverage Ratings: MISSING for C${prevCycle} (engine runs without media feedback)`);
      warnings.push(`coverage missing for C${prevCycle}`);
    } else {
      // G-PF5 — unprocessed unless Processed lowercases to 'true'.
      const unprocessed = prevRows.filter(r => String(r.Processed || '').trim().toLowerCase() !== 'true');
      const incomplete = prevRows.filter(r => blank(r.Cycle) || blank(r.Domain) || blank(r.Rating));
      if (incomplete.length > 0) {
        lines.push(`[!] Coverage Ratings: C${prevCycle} has ${incomplete.length} row(s) missing Cycle/Domain/Rating`);
        warnings.push(`coverage C${prevCycle} ${incomplete.length} incomplete rows`);
      } else {
        lines.push(`[x] Coverage Ratings: C${prevCycle} — ${prevRows.length} rows (${unprocessed.length} unprocessed, ready for engine intake)`);
      }
    }
  }

  lines.push('='.repeat(40));
  if (readFailed.length) { notReady = true; lines.push(`[ ] ${readFailed.length} input tab(s) not read: ${readFailed.join(', ')} — NOT READY (re-run; a quota error clears in a minute)`); }
  const verdict = notReady ? 'NOT READY' : (warnings.length > 0 ? 'READY (with warnings)' : 'READY');
  lines.push(verdict);
  if (warnings.length > 0) {
    lines.push('');
    lines.push('Warnings (non-blocking):');
    for (const w of warnings) lines.push(`  - ${w}`);
  }

  console.log(lines.join('\n'));
  process.exit(notReady ? 1 : 0);
}

if (require.main === module) {
  main().catch(err => { console.error('[FATAL]', err.message); process.exit(2); });
}

module.exports = { classifyInitiativeRow, deriveTargetCycle, blank };
