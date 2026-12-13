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
// The build's own words in a cell the engine writes into a citizen's line. Narrow on purpose: "builder" alone is a
// trade (a home builder, a community builder — agy 2026-11-29, review-g63-task3 #4), so it counts only as the build
// wrote it at C118: "the builder", "builder 2026-…", "(builder …". Not here: Mike, Claude (names the world has),
// bench, sandbox (words the world uses).
const BUILD_WORDS = /\bthe builder\b|\bbuilder\s+20\d\d-|\(builder\b|\bAuthored by\b|\bper user\b|\b(?:research-build|engine-sheet|codex|agy|kimi|grok)\b|\b(?:pipeline|engine|civic|governance|research|infrastructure)\.\d+\b|\bS\d{3}\b/i;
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

// engine.387: the A's / Oaks game-result rows whose club has no WeekRecord mark among `rows` (one Cycle's feed rows).
// A mark is a cell the engine accepts with games (sportsWeekForEntry_, the engine's own validator); a `none` week or a
// refused cell is no mark (G-EC57 above reports the refused ones). teamOf = normalizeOaklandFeedTeam_ (applySportsSeason.js).
function unmarkedGameRows(rows, teamOf) {
  const { sportsWeekForEntry_ } = require('../utilities/sportsWeekRecord.js');
  const club = r => { const t = teamOf(r.TeamsUsed); return t === "A's" || t === 'Oaks' ? t : ''; };
  const marked = {};
  for (const r of rows) {
    const t = club(r);
    if (!t) continue;
    let week = null;
    try { week = sportsWeekForEntry_({ weekRecord: r.WeekRecord, eventType: r.EventType }); } catch (e) { week = null; }
    if (week && week.gamesPlayed > 0) marked[t] = true;
  }
  return rows.filter(r => club(r) && String(r.EventType || '').trim().toLowerCase() === 'game-result' && !marked[club(r)]);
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
  // civic.51: a motion carries no phase and no domain by design — its engine-critical
  // cells are its Status, its hoods and its Mold.
  const critical = String(row.Type == null ? '' : row.Type).trim().toLowerCase() === 'motion'
    ? ['Status', 'AffectedNeighborhoods', 'Mold'] : INITIATIVE_ENGINE_CRITICAL;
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
        // Row by row is not the whole test: the casino folds a franchise's weekly rows together (sportsWeeklyResult_), and
        // two reports for one franchise where either is a no-games week throw 'duplicate WeekRecord' at the fire (C109,
        // three of them). The engine's own fold is run here; the franchise match is casinoTeamsMatch_ (casinoLedgerEngine.js:131).
        const { sportsWeeklyResult_ } = require('../utilities/sportsWeekRecord.js');
        const teamIs = { as: (t) => { const x = String(t || '').toLowerCase(); return !!x && (x.indexOf("a's") >= 0 || x.indexOf('athletics') >= 0 || x.indexOf(' as') >= 0 || x === 'as' || x.indexOf("a'") >= 0); },
          oaks: (t) => String(t || '').toLowerCase().indexOf('oaks') >= 0 };
        const entries = rows.map(r => ({ teamsUsed: r.TeamsUsed, weekRecord: r.WeekRecord, eventType: r.EventType, cycle: target }));
        const foldRejects = [];
        // The season pass refuses a weekly row whose team is not an Oakland franchise (applySportsSeason.js:296-299) — the
        // casino fold skips such a row, so it is asked the season's own question with the season's own team reader.
        try {
          const sv = { Logger: { log() {} } }; require('vm').createContext(sv);
          require('vm').runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase02-world-state', 'applySportsSeason.js'), 'utf8'), sv);
          for (const r of rows) { if (!String(r.WeekRecord || '').trim()) continue;
            const tm = sv.normalizeOaklandFeedTeam_(r.TeamsUsed);
            if (tm !== "A's" && tm !== 'Oaks') foldRejects.push(`row ${sheetRowOf.get(r)}: a WeekRecord on a row whose team ("${r.TeamsUsed || ''}") is not the A's or the Oaks`); }
        } catch (e) { lines.push(`[!] Sports Feed weeks: the season's team reader could not be run — ${e.message}`); warnings.push('sports weekly team check not run'); }
        for (const f of Object.keys(teamIs)) { try { sportsWeeklyResult_(entries, teamIs[f]); } catch (e) { foldRejects.push(`${f}: ${e.message}`); } }
        if (foldRejects.length) { lines.push(`[ ] Sports Feed weeks: the engine will refuse the week when it folds a franchise's rows — ${foldRejects.join('; ')}`); notReady = true; }
      }
      // ── engine.387: played = the club's WeekRecord marks (g > 0, docs/OAKLAND_SPORTS_FEED.md:204). A game-result row
      // of a club with no mark this Cycle is no game; game night, the night's sports prose and the ECL stay silent for it.
      // The season's own team reader names the club. A warning: the fire runs, the week just reads as no game.
      try {
        const sv = { Logger: { log() {} } }; require('vm').createContext(sv);
        require('vm').runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase02-world-state', 'applySportsSeason.js'), 'utf8'), sv);
        const unmarked = unmarkedGameRows(rows, sv.normalizeOaklandFeedTeam_);
        if (unmarked.length > 0) {
          lines.push(`[!] Sports Feed games: ${unmarked.length} game-result row(s) whose club has no WeekRecord mark in C${target} — ` +
            unmarked.map(r => `row ${sheetRowOf.get(r)} (${r.TeamsUsed})`).join(', ') +
            ` — this game counts as no game: game night, the night's sports prose and the ECL stay silent`);
          warnings.push(`sports game rows with no WeekRecord mark (${unmarked.length})`);
        } else {
          lines.push('[x] Sports Feed games: every A\'s / Oaks game-result row\'s club has a WeekRecord mark this Cycle');
        }
      } catch (e) { lines.push(`[!] Sports Feed games: the WeekRecord-mark check could not be run — ${e.message}`); warnings.push('sports game-mark check not run'); }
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
    // The household door copies an Intake row's Notes into the mint queue mid-fire ('Household intake C<N> — "<label>": ' + notes,
    // processAdvancementIntake.js:3023) and the mint writes them on — the queue check below never sees them.
    // a waiting row is read again every fire (queueHouseholdIntake_ :2929), so it is checked with the pending ones
    const intakeBuild = intake.filter(r => (!blank(r.First) || !blank(r.Last)) && (blank(r.IntakeStatus) || /^waiting/i.test(String(r.IntakeStatus).trim())))
      .filter(r => BUILD_WORDS.test(String(r.Notes || '')));
    if (intakeBuild.length) {
      lines.push(`[ ] Citizen Intake: ${intakeBuild.length} pending row(s) carry the build's own words in Notes (NOT READY; reword the cell as the world would say it):`);
      for (const r of intakeBuild) lines.push(`      - ${String(r.First || '').trim()} ${String(r.Last || '').trim()}: "${String(r.Notes).slice(0, 90)}"`);
      notReady = true;
    }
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
  const queueEmpty = !advQ.__error && !advQ.some(r => String(r.First || '').trim() || String(r.Last || '').trim());
  const ledgerQ = advQ.__error ? null : queueEmpty ? [] : await loadSheet('Simulation_Ledger');
  const mapQ = advQ.__error ? null : queueEmpty ? [] : await loadSheet('Neighborhood_Map');
  const bizQ = advQ.__error ? null : queueEmpty ? [] : await loadSheet('Business_Ledger');
  const qErr = [['Advancement_Intake1', advQ], ['Simulation_Ledger', ledgerQ], ['Neighborhood_Map', mapQ], ['Business_Ledger', bizQ]].find(x => x[1] && x[1].__error);
  if (qErr) {
    lines.push(`[!] Mint queue: READ FAILED — ${qErr[0]}: ${qErr[1].__error}`);
    readFailed.push(qErr[0]);
  } else {
    // the map's names and child areas, as loadCanonNeighborhoods_ reads them (canonNeighborhoodLoader.js:82, 126: ChildAreas split on ',')
    const hoodSet = new Set();
    for (const r of mapQ) { const n = String(r.Neighborhood || '').trim().toLowerCase(); if (n) hoodSet.add(n);
      for (const c of String(r.ChildAreas || '').split(',')) if (c.trim()) hoodSet.add(c.trim().toLowerCase()); }
    const bizIds = new Set(bizQ.map(r => String(r.BIZ_ID || '').trim()).filter(Boolean));
    const CLOCKS = { ENGINE: 1, GAME: 1, CIVIC: 1, MEDIA: 1 };          // MINT_CLOCK_MODES_ (:1947)
    const EMP_WORDS = { SELF_EMPLOYED: 1, UNTRACKED: 1 };                // ADV_EMPLOYER_SENTINELS_ (:1949)
    const refusals = []; let collided = 0;
    // normalizeCitizenName_ (phase05-citizens/processAdvancementIntake.js:300)
    const norm = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
    const nameCount = new Map();
    for (const r of ledgerQ) { const k = norm(r.First) + ' ' + norm(r.Last); nameCount.set(k, (nameCount.get(k) || 0) + 1); }
    const simYear = 2040 + (Math.ceil(target / 52) - 1); // simYearFromCycle_ (phase01-config/advanceSimulationCalendar.js:331)
    const queued = advQ.filter(r => String(r.First || '').trim() || String(r.Last || '').trim());
    const held = [], ambiguous = [], buildNotes = [], paidPlaced = []; let mints = 0, updates = 0;
    const seenNew = new Set();
    // engine.402 (processAdvancementIntake.js readRosterSalaries_ / rosterSalaryFor_): a GAME row for a new citizen with
    // no Neighborhood is placed by its roster pay at the mint — one roster row by First + Last, POPID blank, Salary > 0.
    // Read only when such a row is queued. The hood pick itself (placeBySalary_) runs on the fire's hood state and is
    // not replayed here: the door still holds the row when no hood's rent fits the pay.
    let archiveNames = null; const archivedNoted = [];
    let rosterBook = null;
    const rosterPayFor = async (k) => {
      if (!rosterBook) {
        rosterBook = new Map();
        for (const tab of ['As_Roster', 'Oaks_Roster']) {
          const rows = await loadSheet(tab);
          if (rows.__error) continue;                                    // the door: a missing tab or column is no salary
          for (const rr of rows) {
            if (String(rr.POPID || '').trim()) continue;
            const rk = norm(rr.First) + ' ' + norm(rr.Last);
            if (!norm(rr.First) || !norm(rr.Last)) continue;
            const v = rr.Salary; const n = typeof v === 'number' ? v : Number(String(v == null ? '' : v).replace(/[$,\s]/g, ''));
            if (!rosterBook.has(rk)) rosterBook.set(rk, []);
            rosterBook.get(rk).push(isFinite(n) && n > 0 ? n : 0);
          }
        }
      }
      const h = rosterBook.get(k);
      return (h && h.length === 1 && h[0] > 0) ? h[0] : 0;
    };
    for (const r of queued) {
      const name = `${String(r.First || '').trim()} ${String(r.Last || '').trim()}`.trim();
      const k = norm(r.First) + ' ' + norm(r.Last);
      const hits = nameCount.get(k) || 0;
      const carried = ['MatchPopId', 'MatchName', 'HouseholdKey', 'OwnerOfBizId'].some(c => String(r[c] || '').trim());
      // The door's first pass (:851-874) refuses the WHOLE queue — nothing minted, updated or cleared — on any one of
      // three cells, before a row is touched. A family / household / owner row whose name is already on the ledger is
      // exempt (the body skips it). "Existing" there is any ledger hit, an ambiguous name included.
      if (!(hits > 0 && carried)) {
        const clock = String(r.ClockMode || '').trim();
        if (clock && !CLOCKS[clock.toUpperCase()]) refusals.push(`${name}: ClockMode "${clock}" is not ENGINE, GAME, CIVIC or MEDIA`);
        if (hits > 0) {
          const emp = String(r.EmployerBizId || '').trim();
          if (emp && !EMP_WORDS[emp.toUpperCase()] && !bizIds.has(emp)) refusals.push(`${name}: EmployerBizId "${emp}" is not on Business_Ledger`);
        } else {
          const hd = String(r.Neighborhood || '').trim();
          if (hd && !hoodSet.has(hd.toLowerCase())) refusals.push(`${name}: neighborhood "${hd}" is not on Neighborhood_Map`);
        }
      }
      // a carried row whose name is already a citizen (or a mint earlier in this queue) is skipped and cleared, nothing written (:930-935)
      if (carried && (hits === 1 || seenNew.has(k))) { collided++; continue; }
      if (hits > 1) { ambiguous.push(`${name} (${hits} ledger citizens share the name — the row is skipped and cleared, :920)`); continue; }
      // Notes are written on both arms that remain: an existing citizen's log line ('Intake at Tier N. ' + notes, :1058); a mint's
      // log line (:1340) and its LifeHistory cell on the ledger ('Promoted to Tier N in Cycle C. ' + notes, :1176)
      if (BUILD_WORDS.test(String(r.Notes || ''))) buildNotes.push(`${name}: "${String(r.Notes).slice(0, 90)}"`);
      if (hits === 1 || seenNew.has(k)) { updates++; continue; }
      // the hold rule (:1068-1071): BirthYear > 1900, a Neighborhood, and a RoleType unless a minor
      const by = Number(r.BirthYear); const needs = [];
      if (!(by > 1900)) needs.push('BirthYear');
      if (!String(r.Neighborhood || '').trim()) {
        const pay = String(r.ClockMode || '').trim().toUpperCase() === 'GAME' ? await rosterPayFor(k) : 0;
        if (pay > 0) paidPlaced.push(`${name} — no Neighborhood on the row; the door places him by roster pay ($${pay.toLocaleString('en-US')}) at the mint`);
        else needs.push('Neighborhood');
      }
      if (!String(r.RoleType || '').trim() && !(by > 1900 && simYear - by < 18)) needs.push('RoleType');
      // engine.379 (the door, same file): a press note ('Media usage C…') with no BirthYear, no Neighborhood and no link,
      // for a name off the ledger and held by exactly one archived citizen, is logged to that citizen's record and cleared.
      if (needs.length && !(by > 1900) && needs.includes('Neighborhood') && !carried && /^Media usage C\d/.test(String(r.Notes || '').trim())) {
        if (archiveNames === null) {
          archiveNames = new Map();
          const arch = await loadSheet('Citizen_Archive');
          if (arch.__error) { lines.push(`[!] Mint queue: READ FAILED — Citizen_Archive: ${arch.__error}`); readFailed.push('Citizen_Archive'); }
          else {
            const latest = new Map();                                   // citizenArchiveLatestByPop_: newest exit per POPID
            for (const ar of arch) { const pop = String(ar.POPID || '').trim().toUpperCase(); if (!pop) continue;
              const ex = Number(ar.ExitCycle) || 0; if (latest.has(pop) && latest.get(pop).ex > ex) continue; latest.set(pop, { ex, ar }); }
            for (const [pop, v] of latest) { const ak = norm(v.ar.First) + ' ' + norm(v.ar.Last); if (!ak.trim()) continue;
              if (!archiveNames.has(ak)) archiveNames.set(ak, []); archiveNames.get(ak).push(pop); }
          }
        }
        const gone = archiveNames.get(k) || [];
        if (gone.length === 1) { archivedNoted.push(`${name} (${gone[0]}, left the city) — "${String(r.Notes).trim().slice(0, 80)}"`); continue; }
      }
      if (needs.length) held.push(`${name} — needs ${needs.join(', ')}`); else { mints++; seenNew.add(k); }
    }
    lines.push(`[x] Mint queue: ${queued.length} row(s) — ${mints} new citizen(s) complete, ${updates} for a citizen already on the ledger, ${held.length} the door will hold, ${ambiguous.length} ambiguous, ${collided} family/owner row(s) colliding with a citizen (skipped, cleared)`);
    if (refusals.length) {
      lines.push(`[ ] Mint queue: ${refusals.length} cell(s) the door refuses the WHOLE queue for — no row minted, updated or cleared (NOT READY; fix the cell):`);
      for (const x of refusals) lines.push(`      - ${x}`);
      notReady = true;
    }
    for (const pp of paidPlaced) lines.push(`      INFO ${pp}`);
    for (const an of archivedNoted) lines.push(`      INFO press note logged to an archived citizen's record, row cleared: ${an}`);
    if (held.length) {
      // A citizen who will not mint fails pre-flight; a step never passes over a failure (builder 2026-12-06).
      lines.push(`[ ] Mint queue: ${held.length} new-citizen row(s) will NOT mint at this fire — the door holds an incomplete row (NOT READY):`);
      for (const h of [...new Set(held)]) lines.push(`      - ${h}`);
      notReady = true;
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
  let cycCol = null, cfgRows = null;
  try {
    // header row, then the one Cycle column — not the whole ~30k-row tab
    const head = ((await sheets.getSheetData('LifeHistory_Log!1:1'))[0]) || [];
    let ci = head.indexOf('Cycle'); if (ci < 0) ci = 6;                     // archiveLifeHistory.js falls back to column 7 the same way
    const letter = sheets.columnIndexToLetter(ci);
    cycCol = await sheets.getSheetData(`LifeHistory_Log!${letter}2:${letter}`);
    cfgRows = await sheets.getSheetData('World_Config');
  } catch (e) { lines.push(`[!] Time budget: READ FAILED — ${e.message}`); readFailed.push('LifeHistory_Log / World_Config'); }
  if (cycCol && cfgRows) {
    const lastFire = cycCol.filter(r => Number(r[0]) === prevCycle).length;
    const now = cycCol.length;
    const cfg = (k) => { const row = cfgRows.find(r => String(r[0]).trim() === k); return row ? Number(row[1]) : NaN; };
    const reserve = cfg('tailReserveMs'), wall = cfg('wallBudgetMs'), save = cfg('checkpointSaveMs'), force = cfg('checkpointForce'), fault = cfg('checkpointFaultAt'), rfault = cfg('checkpointResumeFaultAt');
    const trimDue = now + lastFire > TRIM_TRIGGER_ROWS;
    lines.push(`[x] Time budget: LifeHistory_Log ${now} rows (+${lastFire} at C${prevCycle}) — trim ${trimDue ? 'WILL run' : 'not due'} at this fire (over ${TRIM_TRIGGER_ROWS}); wallBudgetMs ${wall}, tailReserveMs ${reserve}, checkpointSaveMs ${save}`);
    // checkpointGateDecision_ (phase10-persistence/cycleCheckpoint.js:288-297): the gate is armed only when all three are > 0;
    // unarmed, the tail runs whatever the clock says. checkpointForce / checkpointFaultAt are bench keys, 0 on live.
    const bad = [];
    if (!(wall > 0 && reserve > 0 && save > 0)) bad.push(`the checkpoint gate is NOT armed (wallBudgetMs ${wall}, tailReserveMs ${reserve}, checkpointSaveMs ${save} — all three must be above 0)`);
    else if (!(reserve < wall)) bad.push(`tailReserveMs ${reserve} is not under wallBudgetMs ${wall} — every fire would checkpoint`);
    if (force > 0) bad.push(`checkpointForce is ${force} — a bench key, 0 on live`);
    if (fault > 0) bad.push(`checkpointFaultAt is ${fault} — a bench key, 0 on live`);
    if (rfault > 0) bad.push(`checkpointResumeFaultAt is ${rfault} — a bench key, 0 on live`);
    if (trimDue && !(reserve >= TRIM_RESERVE_MS)) bad.push(`the log trim is due and tailReserveMs is ${Number.isFinite(reserve) ? reserve : 'not set'} — under ${TRIM_RESERVE_MS} the trim can run past the wall`);
    for (const b of bad) lines.push(`[ ] Time budget: ${b} (NOT READY; these are the builder's dials)`);
    if (bad.length) notReady = true;
    // Two more settings a fire throws on. The clock: Phase 1 stops the fire unless cycleCount is the Cycle before the one
    // admitted (godWorldEngine2.js assertFireConfigLoaded_). The approval dials: getApprovalStateConfig_
    // (updateCivicApprovalRatings.js:118) throws on a missing or out-of-range key — the engine's own function is loaded and run.
    const cc = cfg('cycleCount');
    if (cc !== target - 1) { lines.push(`[ ] World_Config: cycleCount reads ${cc} — a fire now would be C${cc + 1}, not C${target} (NOT READY)`); notReady = true; }
    // the config as loadConfig_ builds it (godWorldEngine2.js:1024-1034): key trimmed, a string that parses as a number becomes one
    const conf = {};
    for (const r of cfgRows.slice(1)) { const k = String(r[0] || '').trim(); if (!k) continue; let v = r[1]; if (typeof v === 'string') { const n = parseFloat(v); if (!isNaN(n)) v = n; } conf[k] = v; }
    const dialErrs = [];
    for (const [file, fn] of [['updateCivicApprovalRatings.js', 'getApprovalStateConfig_'], ['updateCivicApprovalRatings.js', 'getApprovalCeilingConfig_'], ['civicInitiativeEngine.js', 'getCivicStallDials_']]) {
      try { const vmCtx = {}; require('vm').createContext(vmCtx);
        require('vm').runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', file), 'utf8'), vmCtx);
        vmCtx[fn]({ config: conf });
      } catch (e) { dialErrs.push(e.message); }
    }
    if (dialErrs.length) { for (const m of dialErrs) lines.push(`[ ] World_Config: ${m} — the phase throws on it at the fire (NOT READY)`); notReady = true; }
    else lines.push(`[x] World_Config: cycleCount ${cc}; the approval, ceiling and stall dials read whole`);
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
    // The vote reader's own test (civicInitiativeEngine.js civicTrackerUnreadable_, loaded and run, not copied): a row with a
    // cell it cannot read is not processed at the fire — no vote, no stage move — and only says so on Engine_Errors.
    try {
      const vmCtx = {}; require('vm').createContext(vmCtx);
      require('vm').runInContext(fs.readFileSync(path.join(__dirname, '..', 'phase05-citizens', 'civicInitiativeEngine.js'), 'utf8'), vmCtx);
      const raw = await sheets.getSheetData(INITIATIVE_SHEET);
      const ix = (h) => raw[0].indexOf(h);
      const gone = ['InitiativeID', 'Name', 'Status', 'Type', 'VoteCycle'].filter(h => ix(h) < 0);
      if (gone.length) throw new Error('column(s) missing: ' + gone.join(', '));
      // The API hands back the cell as displayed; the engine reads the value. A whole number shown as 118.0 or 1,118 is 118 to
      // the engine, so it is turned back into a number before the engine's test sees it (agy 2026-11-29, fold review #3).
      const asValue = (c) => (typeof c === 'string' && /^\d{1,3}(,\d{3})*(\.0+)?$|^\d+\.0+$/.test(c.trim())) ? Number(c.replace(/,/g, '')) : c;
      const badCells = vmCtx.civicTrackerUnreadable_(raw.slice(1).map(r => r.map(asValue)), { id: ix('InitiativeID'), name: ix('Name'), status: ix('Status'), type: ix('Type'),
        voteCycle: ix('VoteCycle'), overrideVoteCycle: ix('OverrideVoteCycle'), policyDomain: ix('PolicyDomain'), renewVote: ix('RenewalVoteCycle') });
      if (badCells.length) {
        lines.push(`[!] Initiative Tracker: ${badCells.length} cell(s) the vote engine cannot read — each row sits out this fire:`);
        for (const b of badCells) lines.push(`      - ${b.text}`);
        warnings.push(`initiative tracker: ${badCells.length} unreadable cell(s)`);
      } else lines.push('[x] Initiative Tracker: every row readable by the vote engine');
    } catch (e) { lines.push(`[!] Initiative Tracker: READ FAILED — the vote engine's cell check — ${e.message}`); readFailed.push(INITIATIVE_SHEET + ' (vote reader)'); }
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
      // applyEditionCoverageEffects.js: a Domain outside DOMAIN_RULES takes the default rule (:220), a Rating that is not a
      // number becomes 0 and one outside -5..5 is clamped (:95, 102-103) — all three silently. The domain list is read off the engine file.
      const covSrc = fs.readFileSync(path.join(__dirname, '..', 'phase02-world-state', 'applyEditionCoverageEffects.js'), 'utf8');
      const rulesBlock = covSrc.slice(covSrc.indexOf('var DOMAIN_RULES = {'), covSrc.indexOf('var DEFAULT_RULE'));
      const domains = new Set((rulesBlock.match(/^\s{4}'([A-Z_]+)':\s*\{/gm) || []).map(m => m.match(/'([A-Z_]+)'/)[1]));
      // plus the domains the rater may write that take the engine's default rule by design (ENVIRONMENT, GENERAL, FAITH …)
      const raterList = (fs.readFileSync(path.join(__dirname, 'rateEditionCoverage.js'), 'utf8').match(/var DOMAIN_TRACKER_COLUMNS = \[([\s\S]*?)\];/) || [])[1] || '';
      for (const w of raterList.match(/'([A-Z_]+)'/g) || []) domains.add(w.replace(/'/g, ''));
      const odd = [];
      // the engine takes in unprocessed rows stamped this Cycle as well as the last (:90)
      const cycOf = (r) => { const m = String(r.Cycle).match(/\d+/); return m ? parseInt(m[0], 10) : NaN; };
      for (const r of coverage.filter(x => cycOf(x) === prevCycle || cycOf(x) === target)) {
        const dom = String(r.Domain || '').trim().toUpperCase(), rt = parseInt(r.Rating, 10);
        if (domains.size && dom && !domains.has(dom)) odd.push(`Domain "${r.Domain}" is not a domain the rater may write — the engine gives it the default weight`);
        if (!blank(r.Rating) && isNaN(rt)) odd.push(`${r.Domain}: Rating "${r.Rating}" is not a number — read as 0`);
        else if (rt < -5 || rt > 5) odd.push(`${r.Domain}: Rating ${r.Rating} is outside -5..5 — clamped`);
      }
      if (!domains.size) { lines.push('[!] Coverage Ratings: the engine\'s domain list could not be read off its file — domains not checked'); warnings.push('coverage domains not checked'); }
      if (odd.length) { lines.push(`[!] Coverage Ratings: ${odd.length} cell(s) the engine reads differently than written:`); for (const o of odd) lines.push(`      - ${o}`); warnings.push(`coverage: ${odd.length} odd cell(s)`); }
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

module.exports = { classifyInitiativeRow, deriveTargetCycle, blank, BUILD_WORDS, unmarkedGameRows };
