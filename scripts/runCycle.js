#!/usr/bin/env node
// runCycle.js — the /run-cycle step runner. Every step of the chain runs
// through here, in order; a step refuses to start until every step before it
// has passed its gate (governance.59, builder 2026-11-09: "Hook every step of
// the run-cycle skill to where you can't advance until the step right before
// is completed").
//
// Usage:
//   node scripts/runCycle.js status <XX>              where the C<XX> chain stands and the next step
//   node scripts/runCycle.js step <id> <XX> [args]    run one step; extra args pass to its script
//   node scripts/runCycle.js list                     the step order
//
// Each step runs the command the skill names, checks the skill's own gate for
// that step, and records the outcome in output/run-cycle/c<XX>.json. Steps
// with no script (4.1 engine review, 6.1 close) check the file the session
// wrote. scripts/runCycleGuard.js (PreToolUse hook, Claude and codex) blocks
// running a step's script by hand while a chain is open, so this runner is the
// only way through. Cycles before FIRST_ENFORCED were run before the gate
// existed and carry no record.
//
// Exit: 0 step passed / status printed · 1 step failed its gate · 2 refused
// (a step before it has not passed, or bad arguments).

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const STATE_DIR = process.env.RUN_CYCLE_STATE_DIR || path.join(ROOT, 'output', 'run-cycle');  // env: tests only
const FIRST_ENFORCED = 116;

const out = (...p) => path.join(ROOT, 'output', ...p);
const readJson = (p) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; } };
const readJsonl = (p) => { try { return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch (_) { return null; } };
const mtime = (p) => { try { return fs.statSync(p).mtimeMs; } catch (_) { return 0; } };

// Step 5.56 gate (builder 2026-11-18): the roster the reporters and the world-view read is built off the
// Simulation_Ledger by the beat dump. A roster of zero people, or a worker at a business the Business_Ledger
// does not hold, is the dump reading the ledger wrong — the step fails rather than hand it on.
// governance.63 Task 4: what the fire did with its inputs, read off the copies the crons are about to read (and two
// live tabs). Pure: rows in, { fail, notes } out. `fail` stops Step 5.56 — a citizen the fire minted who is not on the
// snapshot means the dump read the ledger wrong. `notes` are named on the step's line for the gap log and the builder;
// they are the world's state, not the dump's fault, and nothing here edits them.
function postFireGate(d, cycle, buildWords) {
  const fail = [], notes = [];
  // a copy that could not be read is not an empty one
  for (const k of ['snapshot', 'log', 'initiatives']) if (!Array.isArray(d[k]) || !d[k].length) fail.push(`the ${k} copy is missing or empty`);
  if (!Array.isArray(d.archive)) fail.push('the archive copy could not be read');   // empty is a legal archive
  if (fail.length) return { fail, notes };
  // the archive holds a citizen who died or left at this same fire (archiveCitizenExits_ moves the row before the dump)
  const onLedger = new Set(d.snapshot.concat(d.archive).map(r => String(r.POPID || '').trim()));
  const log = d.log.filter(r => Number(r.Cycle) === cycle);
  // Everyone the fire wrote a life line for is on one of the two copies — this covers the mints with no intake line
  // (a birth, an emergence, a wedding's new spouse). A civic challenger is minted with no log row and is not seen here.
  const unknown = [...new Set(log.map(r => String(r.POPID || '').trim()).filter(id => /^POP-\d+$/.test(id) && !onLedger.has(id)))];
  if (unknown.length) fail.push(`${unknown.length} citizen(s) with a life line at C${cycle} are on neither the ledger snapshot nor the archive: ${unknown.slice(0, 8).join(', ')}`);
  // a mint's log line: 'Added to Simulation_Ledger as Tier N. ' + notes (processAdvancementIntake.js:1340)
  const mints = log.filter(r => /^Added to Simulation_Ledger\b/.test(String(r.EventText || '')));
  const born = log.filter(r => String(r.EventTag || '') === 'Birth' && /^born to\b/i.test(String(r.EventText || ''))).length;
  const emerged = log.filter(r => /^Emerged into Tier-/.test(String(r.EventText || ''))).length;
  notes.push(`${mints.length} arrival(s) through intake, ${born} birth(s), ${emerged} emerged`);
  const leaked = log.filter(r => buildWords && buildWords.test(String(r.EventText || '')));
  if (leaked.length) notes.push(`BUILD WORDS in ${leaked.length} life line(s) written at this fire (${[...new Set(leaked.map(r => r.POPID))].join(', ')}) — the builder's call; the summary strips them, the log and the citizen's page do not`);
  // a row voted at this fire whose phase still says the vote is ahead (C118: INIT-009 passed, Funded, 'vote-scheduled')
  const stale = d.initiatives.filter(r => Number(r.VoteCycle) === cycle && /^(passed|failed)$/i.test(String(r.Status || '').trim())
    && /^vote-(scheduled|ready)$/i.test(String(r.ImplementationPhase || '').trim()));
  // an override settled at this fire, the same way
  const staleOv = d.initiatives.filter(r => Number(r.OverrideVoteCycle) === cycle && /^override-(passed|failed)$/i.test(String(r.Status || '').trim())
    && /^vote-(scheduled|ready)$/i.test(String(r.ImplementationPhase || '').trim()));
  const allStale = stale.concat(staleOv);
  if (allStale.length) notes.push(`voted at C${cycle} with the phase still ahead of the vote: ${allStale.map(r => `${r.InitiativeID} ${r.Status}/${r.ImplementationPhase}`).join(', ')} — city hall reads the phase`);
  // a renewal vote dated this Cycle or earlier with no outcome written: city hall keeps printing 'renewal vote C<N>' (buildCivicOfficeSlice.js renewalStampText)
  const renew = d.initiatives.filter(r => /^\d+$/.test(String(r.RenewalVoteCycle == null ? '' : r.RenewalVoteCycle).trim()) && Number(r.RenewalVoteCycle) >= 1
    && Number(r.RenewalVoteCycle) <= cycle && !String(r.RenewalOutcome == null ? '' : r.RenewalOutcome).trim());
  if (renew.length) notes.push(`renewal vote dated C${cycle} or earlier with no outcome: ${renew.map(r => `${r.InitiativeID} C${r.RenewalVoteCycle}`).join(', ')}`);
  // A row whose next action is dated before this Cycle: city hall did not act on it at its last run. Dated this Cycle is the
  // normal state on a fire Sunday (C118: all eight passed rows read 118, the work this Sunday's chain is about to do), though
  // city hall's clock (buildCivicOfficeSlice.js trackerClock) words both as past-due.
  const behind = d.initiatives.filter(r => !/^(failed|withdrawn|rejected|expired|cancell?ed|closed|completed)$/i.test(String(r.Status || '').trim())
    && /^\d+$/.test(String(r.NextActionCycle == null ? '' : r.NextActionCycle).trim()) && Number(r.NextActionCycle) < cycle);
  if (behind.length) notes.push(`next action dated before C${cycle} (city hall behind): ${behind.map(r => `${r.InitiativeID} C${r.NextActionCycle}`).join(', ')}`);
  // coverage the fire should have taken in (applyEditionCoverageEffects marks Processed)
  // the fire reads rows stamped the last Cycle or this one (:90) and skips a row with no Domain before marking it (:105)
  const cycOf = (r) => { const m = String(r.Cycle).match(/\d+/); return m ? Number(m[0]) : NaN; };
  const cov = (d.coverage || []).filter(r => (cycOf(r) === cycle - 1 || cycOf(r) === cycle) && String(r.Domain || '').trim());
  const unread = cov.filter(r => String(r.Processed || '').trim().toLowerCase() !== 'true');
  if (unread.length) notes.push(`${unread.length} of ${cov.length} coverage row(s) for C${cycle - 1} / C${cycle} NOT taken in by the fire`);
  // what the fire itself logged as an error at this Cycle (Step 3 reads only the tab's row count)
  const errs = (d.errors || []).filter(r => Number(r.Cycle) === cycle);
  if (errs.length) notes.push(`${errs.length} Engine_Errors row(s) for C${cycle}: ${errs.slice(0, 3).map(r => `${r.Phase}: ${String(r.Error || '').slice(0, 90)}`).join(' | ')}`);
  // rows the mint door left waiting (engine.351 writes 'waiting — needs …' on IntakeStatus)
  const held = (d.queue || []).filter(r => /^waiting\b/i.test(String(r.IntakeStatus || '').trim()));
  if (held.length) notes.push(`held at the mint door: ${[...new Set(held.map(r => `${String(r.First || '').trim()} ${String(r.Last || '').trim()} (${String(r.IntakeStatus).trim()})`))].join('; ')}`);
  return { fail, notes };
}

function rosterGate(roster, biz) {
  if (!Array.isArray(roster) || !Array.isArray(biz)) return { ok: false, detail: 'beat dump has no readable Employment_Roster.jsonl / Business_Ledger.jsonl' };
  if (!roster.length) return { ok: false, detail: 'Employment_Roster.jsonl is empty — no citizen has a tracked employer on the ledger read' };
  const ids = new Set(biz.map((b) => String(b.BIZ_ID || '').trim()).filter(Boolean));
  const dangling = roster.filter((r) => !ids.has(String(r.BIZ_ID || '').trim()));
  if (dangling.length) return { ok: false, detail: `${dangling.length} roster worker(s) at a business the Business_Ledger does not hold (first: ${dangling[0].POP_ID} at ${dangling[0].BIZ_ID})` };
  return { ok: true, detail: `roster ${roster.length} workers at ${new Set(roster.map((r) => r.BIZ_ID)).size} businesses` };
}

// C117 gap log G-EC42d (builder 2026-11-23 "go on 8"): Step 5.55 hit the Sheets
// read-per-minute quota twice and passed on a 45 s retry by hand. A step whose
// scripts only read the sheet and rewrite their own files waits out the minute and
// runs again, twice at most. Steps that post, spend or append (5 world-data POSTs,
// 5.5 model call, 5.58 page publish, 5.6 sheet append) never retry on their own.
const QUOTA_RE = /Quota exceeded for quota metric '[^']*Read requests/i;
const QUOTA_RETRY_STEPS = new Set(['1', '2.5', '3.5', '4', '5.56', '5.55', '5.7', '5.8', '5.85', '6']);
const QUOTA_WAIT_SEC = Number(process.env.RUN_CYCLE_QUOTA_WAIT_SEC || 65);   // env: tests only
let CURRENT_STEP = null;

function run(args, opts = {}) {
  for (let attempt = 0; ; attempt++) {
    const r = spawnSync('node', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: (opts.timeoutSec || 600) * 1000 });
    if (r.stdout) process.stdout.write(r.stdout);
    if (r.stderr) process.stderr.write(r.stderr);
    const out = (r.stdout || '') + (r.stderr || '');
    if (attempt < 2 && QUOTA_RETRY_STEPS.has(CURRENT_STEP) && QUOTA_RE.test(out)) {
      console.error(`[runCycle] Sheets read quota hit in Step ${CURRENT_STEP} (${args[0]}) — waiting ${QUOTA_WAIT_SEC} s, retry ${attempt + 1} of 2`);
      spawnSync('sleep', [String(QUOTA_WAIT_SEC)]);
      continue;
    }
    return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error, quotaRetries: attempt };
  }
}

// A step returns { ok, outcome, detail }. outcome names which arm of the
// skill's gate it met ('pass', 'no-journal', ...); ok=false stops the chain.
const STEPS = [
  // pipeline.111 (builder 2026-11-24: "every Sunday before the cycle"): Gridiron Analytics pulls the team cards from the
  // sports folder and writes <Team>_Player_Data. A failed pull never holds the fire: last week's record stands, and the
  // step's detail says so.
  { id: '1', title: 'Pre-flight', scripts: ['gridironCards', 'preflightInputCheck'],
    run: async (c, prior) => {
      // C119 (2026-12-06): the check was re-run two minutes after the fire, failed on the now-fired world, and wrote that
      // over the pre-fire pass — the chain stuck at Step 1 with no way to pass (cycleCount is no longer C(N-1)). Once the
      // fire has happened the inputs cannot be checked: the step does not re-run, it records that, with what it held before.
      require('../lib/env');
      const cfgRows = await require('../lib/sheets').getSheetData('World_Config');
      const cc = Number((cfgRows.find(r => String(r[0]).trim() === 'cycleCount') || [])[1]);
      if (cc === c.cycle) {
        const was = prior ? `${prior.outcome} at ${prior.at}: ${prior.detail}` : 'never run';
        return { ok: true, outcome: 'fired-before-check', detail: `C${c.cycle} already fired — inputs not re-checked; last result before this: ${was}` };
      }
      // civic.52 (builder 2026-12-07: "City hall runs before the cycle"): the hall that read C(N-1) writes the tracker
      // before this fire. The check comes first — the pre-flight below reads the tracker the hall writes. Disk-only
      // status; a hall not yet run is started here (--pre-fire) and the step is re-run when it has written.
      const civic = require('./cron-civic-run');
      const hall = civic.hallBeforeFireStatus(c.cycle - 1);
      if (hall.launch) hall.detail += ` (pid ${civic.launchHallBeforeFire(c.cycle - 1)}; logs/civic-cron.log)`;
      if (!hall.done) return { ok: false, outcome: 'city-hall-' + hall.outcome, detail: `NOT READY — city hall: ${hall.detail}` };
      const hallLine = `city hall: ${hall.outcome} — ${hall.detail}`;
      const g = run(['scripts/gridironCards.js', '--write-tabs'], { timeoutSec: 300 });
      // every team's line, the one that wrote nothing included (C118: "Oaks: no players in the folder" never showed), and the count of cards the reader skipped
      const skippedCards = ((g.stdout || '').split(/^skipped:\n/m)[1] || '').split('\n').filter(l => /^\s{2}\S/.test(l)).length;
      const pulled = g.status === 0 ? ((g.stdout || '').match(/^[^\s:][^:\n]*: (?:\d+ players written|no players).*$/gm) || []).join('; ') + (skippedCards ? `; ${skippedCards} card(s) skipped by the reader` : '') : `card pull exit ${g.status} — Gridiron keeps last week's record`;
      const r = run(['scripts/preflightInputCheck.js', `--cycle=${c.cycle}`]);
      return r.status === 0 ? { ok: true, outcome: 'pass', detail: 'READY · ' + hallLine + ' · ' + pulled } : { ok: false, detail: `pre-flight exit ${r.status} (NOT READY) · ` + hallLine + ' · ' + pulled }; } },

  { id: '2', title: 'Pre-mortem', scripts: ['preMortemScan'],
    // C117 gap log G-EC42a: the scan's "engine changes since last cycle" date is the moment the
    // previous chain confirmed its fire on the sheet (that record's Step 3); --since on the
    // command line still wins. preMortemScan's own fallback (SESSION_CONTEXT "Last Updated:")
    // no longer exists, so without this the window was always unresolved.
    run: (c) => {
      const prevFire = ((loadState(c.cycle - 1).steps || {})['3'] || {}).at;
      const since = c.args.some(a => a.startsWith('--since=')) || !prevFire ? [] : ['--since=' + prevFire];
      const r = run(['scripts/preMortemScan.js', ...since, ...c.args]);
      fs.writeFileSync(out('pre_mortem_scan.txt'), r.stdout + r.stderr);
      return r.status === 0 ? { ok: true, outcome: 'pass', detail: 'no CRITICAL' } : { ok: false, detail: `pre-mortem exit ${r.status} (CRITICAL findings — fix before the fire)` }; } },

  { id: '2.5', title: 'Hand writes since the last fire', scripts: ['engineAuditor'],
    run: (c) => {
      if (c.args.includes('--rebase')) {
        const rb = run(['scripts/engineAuditor.js', '--hand-write-check', ...c.args]);
        if (rb.status !== 0) return { ok: false, detail: `rebase exit ${rb.status}` };
      }
      const r = run(['scripts/engineAuditor.js', '--hand-write-check']);
      const m = (r.stdout + r.stderr).match(/hand-write-check C(\d+)/);
      if (r.status === 0 && m && Number(m[1]) === c.cycle - 1) return { ok: true, outcome: 'pass', detail: `C${c.cycle - 1} close CLEAN` };
      const fired = r.stderr.match(/missing — live reads C(\d+)/);
      if (fired && Number(fired[1]) === c.cycle) {
        // governance.59 N2 (builder 2026-12-05: "Allow, recorded"): a fire before this check no longer holds the week open.
        // The step passes with its own outcome so the record says the C(N-1) close was never checked; hand writes made
        // between the fires, if any, are not known.
        return { ok: true, outcome: 'fired-before-check', detail: `C${c.cycle} fired before this check ran — the C${c.cycle - 1} close was not checked; any hand writes between the fires are unknown` };
      }
      return { ok: false, detail: `hand-write check exit ${r.status} — explain each cell, then: node scripts/runCycle.js step 2.5 ${c.cycle} --rebase --why "<what wrote them>"` };
    } },

  { id: '3', title: 'Fire confirmed on the live sheet', scripts: [],
    run: async (c) => {
      require('../lib/env');
      const sheets = require('../lib/sheets');
      const [map, errs] = await Promise.all([sheets.getSheetAsObjects('Neighborhood_Map'), sheets.getSheetData('Engine_Errors')]);
      const max = Math.max(...map.map(r => Number(r.Cycle)).filter(Number.isFinite));
      const errorRows = Math.max(0, errs.length - 1);
      return max === c.cycle ? { ok: true, outcome: 'pass', detail: `Neighborhood_Map max Cycle ${max}; Engine_Errors ${errorRows} rows` }
        : { ok: false, detail: `live Neighborhood_Map reads C${max}, not C${c.cycle} — the builder has not fired yet` };
    } },

  { id: '3.5', title: 'Execution log to disk', scripts: ['fetchExecutionLog'],
    run: (c) => { const r = run(['scripts/fetchExecutionLog.js', String(c.cycle), '--summary', ...c.args]);
      const p = out(`execution_log_c${c.cycle}.txt`);
      const text = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
      if (r.status !== 0 || !/Execution started/.test(text) || !/Cycle completed\./.test(text)) return { ok: false, detail: 'execution log not on disk with "Execution started" … "Cycle completed" — ask the builder to export it, then re-run with --file <drive id>' };
      const failed = (r.stdout.match(/"?failedPhases"?:\s*\[([^\]]*)\]/) || [])[1];
      return failed && failed.trim() ? { ok: false, detail: `failed phases: ${failed}` } : { ok: true, outcome: 'pass', detail: 'Cycle completed, 0 failed phases' }; } },

  { id: '4', title: 'Engine audit', scripts: [],  // engineAuditor is claimed by 2.5; the guard treats both modes as chain scripts
    run: (c) => { const t0 = Date.now(); run(['scripts/engineAuditor.js']);
      const a = readJson(out(`engine_audit_c${c.cycle}.json`));
      if (!a || Number(a.cycle) !== c.cycle || mtime(out(`engine_audit_c${c.cycle}.json`)) < t0) return { ok: false, detail: `engine_audit_c${c.cycle}.json not written for C${c.cycle} this run` };
      // the file is { cycle, briefs: [...] } (engineAuditor.js writer; cron-civic-run.js reads .briefs)
      const bf = readJson(out(`baseline_briefs_c${c.cycle}.json`));
      if (mtime(out(`baseline_briefs_c${c.cycle}.json`)) < t0 || !bf || !Array.isArray(bf.briefs) || Number(bf.cycle) !== c.cycle) return { ok: false, detail: `baseline_briefs_c${c.cycle}.json not written this run with a briefs list at C${c.cycle} (required by the civic chain)` };
      // governance.62 (builder 2026-11-23 "Go on 11"): the review is drafted from the audit, the
      // execution log and this record; the session writes only §Calls. Never overwrites written calls.
      const dr = run(['scripts/draftEngineReview.js', String(c.cycle)]);
      const drNote = dr.status === 0 ? 'review drafted' : `review draft failed (exit ${dr.status}) — write it by hand`;
      return { ok: true, outcome: 'pass', detail: `${(a.patterns || []).length} patterns; ${drNote}` }; } },

  { id: '4.1', title: 'Engine review written', scripts: [],
    run: (c) => { const p = out(`engine_review_c${c.cycle}.md`);
      if (!(mtime(p) && mtime(p) >= mtime(out(`engine_audit_c${c.cycle}.json`))))
        return { ok: false, detail: `write output/engine_review_c${c.cycle}.md from this cycle's audit (per /engine-review), then re-run this step` };
      // governance.62: the drafted review is not the review until the session has written its calls
      if (/CALLS-PENDING/.test(fs.readFileSync(p, 'utf8')))
        return { ok: false, detail: `engine_review_c${c.cycle}.md is the draft — write §Calls (real / mechanism / routed per finding), then re-run this step` };
      return { ok: true, outcome: 'pass', detail: path.basename(p) }; } },

  // governance.63 Task 1 (C118): the dumps run BEFORE the world summary. The summary resolves the sports feed's
  // names against the ledger snapshot (resolveFeedNames_ -> canon-name-check), and built first it read last week's:
  // C118's desk signal said Tommy Fry "does NOT resolve" at the fire that minted him. The civic tick still waits for
  // all three (summary, audit, beats at C<N> — cron-civic-run.js engineInputsMissing); the summary is now the last
  // to land, so the chain starts on a complete set. Neither dump reads the summary or the desk signal.
  { id: '5.56', title: 'Ledger snapshot + beat dump', scripts: ['dumpLedger', 'dumpBeatTabs'],
    run: async (c) => { const t0 = Date.now(); const dl = run(['scripts/dumpLedger.js', String(c.cycle), '--quiet']); const db = run(['scripts/dumpBeatTabs.js', String(c.cycle), '--quiet']);
      // A dump that aborts leaves the last good copy in place; on a re-run that copy already stamps this Cycle, so the
      // stamp alone passed an aborted dump (agy 2026-11-29, whole-diff #1). The exit and this run's own write are asked.
      if (dl.status !== 0) return { ok: false, detail: `dumpLedger exit ${dl.status}` };
      if (db.status !== 0) return { ok: false, detail: `dumpBeatTabs exit ${db.status} — the beat dump on disk is the earlier one` };
      const s = readJson(out('simulation_ledger_snapshot.meta.json')) || {}; const b = readJson(out('beats', 'meta.json')) || {};
      if (Number(s.cycle) !== c.cycle || Date.parse(s.generatedAt) < t0) return { ok: false, detail: `ledger snapshot meta reads C${s.cycle} @ ${s.generatedAt}` };
      if (Number(b.cycle) !== c.cycle || Number(b.prevCycle) !== c.cycle - 1 || !(Date.parse(b.generatedAt) >= t0)) return { ok: false, detail: `beat dump meta reads C${b.cycle} (prev C${b.prevCycle}) @ ${b.generatedAt}` };
      const ro = rosterGate(readJsonl(out('beats', 'Employment_Roster.jsonl')), readJsonl(out('beats', 'Business_Ledger.jsonl')));
      if (!ro.ok) return { ok: false, detail: ro.detail };
      require('../lib/env'); const sheets = require('../lib/sheets');
      // Three live reads straight after ~40 by the dumps: a quota refusal waits and retries here, in place — failing
      // the step would re-run both dumps (agy 2026-11-29, Task 4 #1). The spawned scripts' retry does not reach this.
      const live = async (tab) => { for (let n = 0; ; n++) { try { return await sheets.getSheetAsObjects(tab); }
        catch (e) { if (n >= 2 || !QUOTA_RE.test(String(e.message))) throw e; console.error(`[runCycle] Sheets read quota hit reading ${tab} — waiting ${QUOTA_WAIT_SEC} s, retry ${n + 1} of 2`); spawnSync('sleep', [String(QUOTA_WAIT_SEC)]); } } };
      const coverage = await live('Edition_Coverage_Ratings'), queue = await live('Advancement_Intake1'), errors = await live('Engine_Errors');
      const pf = postFireGate({ snapshot: readJsonl(out('simulation_ledger_snapshot.jsonl')), archive: readJsonl(out('citizen_archive_snapshot.jsonl')), log: readJsonl(out('beats', 'LifeHistory_Log.jsonl')),
        initiatives: readJsonl(out('beats', 'Initiative_Tracker.jsonl')), coverage, queue, errors }, c.cycle, require('./preflightInputCheck').BUILD_WORDS);
      if (pf.fail.length) return { ok: false, detail: pf.fail.join('; ') };
      return { ok: true, outcome: 'pass', detail: `snapshot C${c.cycle}; beats C${c.cycle}, prev C${c.cycle - 1}; ${ro.detail}; after the fire: ${pf.notes.join(' · ')}` }; } },

  { id: '5', title: 'World summary + world-data ingest', scripts: ['buildWorldSummary'],
    run: async (c) => { const t0 = Date.now(); const r = run(['scripts/buildWorldSummary.js', String(c.cycle)]);
      const p = out(`world_summary_c${c.cycle}.md`); const sigP = out(`desk_signal_c${c.cycle}.json`); const sig = readJson(sigP);
      if (r.status !== 0) return { ok: false, detail: `buildWorldSummary exit ${r.status}` };
      if (mtime(p) < t0 || mtime(sigP) < t0) return { ok: false, detail: `world_summary_c${c.cycle}.md / desk_signal_c${c.cycle}.json not written this run` };
      if (!sig || !sig.meta || Number(sig.meta.cycle) !== c.cycle) return { ok: false, detail: `desk_signal_c${c.cycle}.json stamps C${sig && sig.meta && sig.meta.cycle}` };
      if (!new RegExp(`Neighborhood_Map cycle ${c.cycle}\\b`).test(fs.readFileSync(p, 'utf8'))) return { ok: false, detail: `world_summary_c${c.cycle}.md does not carry the C${c.cycle} neighborhood snapshot` };
      const ids = await ingestSummary(c.cycle, fs.readFileSync(p, 'utf8'));
      return ids.every(Boolean) ? { ok: true, outcome: 'pass', detail: `ingested wd-summary ${ids[0]}, wd-snapshot ${ids[1]}` }
        : { ok: false, detail: `world-data ingest returned no id (${ids.map(String).join(', ')}) — re-run this step` }; } },

  // The Oakland week page (builder 2026-11-23 "go on 9"): built as soon as its inputs are on disk — the dumps
  // (5.56) and the world summary's chaos events (5). Its own step so the result has its own line. It never holds
  // the chain (the skill's §The Oakland week page): a failed build or check passes as 'page-not-ready' and the
  // close message says last week's page stays up. Publishing is a session action (the Artifact tool).
  { id: '5.57', title: 'Oakland week page', scripts: [],
    run: (c) => { const t0 = Date.now(); const wv = run(['world-view/build.js']);
      const page = path.join(ROOT, 'world-view', 'oakland-week.html');
      // the check reads the build as a module and never opens the page: the file itself is looked at here
      const written = wv.status === 0 && mtime(page) >= t0 && fs.statSync(page).size > 500000;
      const ck = written ? run(['scripts/worldViewCheck.js']) : null;
      if (ck && ck.status === 0 && new RegExp('PASS world-view C' + c.cycle + '\\b').test(ck.stdout)) return { ok: true, outcome: 'pass', detail: `built + PASS C${c.cycle} — publish it` };
      const fails = ck ? ((ck.stdout + ck.stderr).match(/^FAIL .*$/gm) || []) : [];
      return { ok: true, outcome: 'page-not-ready', detail: `NOT ready (${wv.status !== 0 ? 'build exit ' + wv.status : !written ? 'page file not written whole this run' : fails.length + ' check failure(s): ' + fails.slice(0, 2).join(' | ')}) — last week's page stays up; one line in the gap log` }; } },

  { id: '5.5', title: 'Neighborhood texture', scripts: ['buildNeighborhoodTexture'],
    // The script's own wording check (a system word or a bare decimal in what a resident "notices") only warned, and the
    // text went on to every wake and into world_state (C118: Rockridge, KONO "Retail activity is picking up"). One
    // re-run is asked for — the text is regenerated whole; a second warned run passes as 'warned' with the hoods named,
    // for the gap log. Never loops: the check also fires on plain uses of a word.
    run: (c, prior) => { const t0 = Date.now(); const r = run(['scripts/buildNeighborhoodTexture.js', String(c.cycle)]);
      if (r.status !== 0 || mtime(out(`neighborhood_texture_c${c.cycle}.md`)) < t0) return { ok: false, detail: `texture exit ${r.status}; file not written this run` };
      const leaks = (r.stderr.match(/^\s+(.+): possible metric\/system-word leak$/gm) || []).map(l => l.trim().replace(/: possible.*/, ''));
      if (!leaks.length) return { ok: true, outcome: 'pass', detail: `neighborhood_texture_c${c.cycle}.md` };
      if (prior && prior.outcome === 'retry' && Date.now() - Date.parse(prior.at) < 3600000) return { ok: true, outcome: 'warned', detail: `system wording still in ${leaks.join(', ')} after a re-run — one line in the gap log` };
      return { ok: false, outcome: 'retry', detail: `system wording in ${leaks.join(', ')} — re-run this step once` }; } },

  { id: '5.55', title: 'Voice disposition cache', scripts: ['refreshVoiceDispositionCache'],
    run: (c) => { const rv = run(['scripts/refreshVoiceDispositionCache.js', '--live', String(c.cycle)]);
      if (rv.status !== 0) return { ok: false, detail: `refreshVoiceDispositionCache exit ${rv.status}` };
      const dir = out('voice-disposition-cache');
      const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.md')) : [];
      const stale = files.filter(f => !fs.readFileSync(path.join(dir, f), 'utf8').includes(`Refreshed: c${c.cycle}`));
      return files.length && !stale.length ? { ok: true, outcome: 'pass', detail: `${files.length} files at c${c.cycle}` }
        : { ok: false, detail: files.length ? `not at c${c.cycle}: ${stale.join(', ')}` : 'no cache files' }; } },

  { id: '5.58', title: 'Civis Systems Journal', scripts: ['civisJournal'],
    run: (c, prior) => civisOutcome(c, run(['scripts/civisJournal.js', '--cycle', String(c.cycle)]), prior) },

  { id: '5.6', title: 'Content-ledger drafter', scripts: ['draftContentRows'],
    run: (c) => { const r = run(['scripts/draftContentRows.js', '--cycle', String(c.cycle), '--apply'], { timeoutSec: 600 });
      const m = r.stdout.match(/wrote \+ verified (\d+) rows/);
      return r.status === 0 && m ? { ok: true, outcome: 'pass', detail: `${m[1]} rows written + verified` }
        : { ok: false, detail: `drafter exit ${r.status}${/ERR/.test(r.stderr) ? ' (ERR — OpenRouter unreachable?)' : ''}; no verified write` }; } },

  { id: '5.7', title: 'Initiative packets', scripts: ['buildInitiativePackets'],
    run: (c) => { const t0 = Date.now(); const r = run(['scripts/buildInitiativePackets.js', String(c.cycle)]);
      return r.status === 0 && mtime(out('initiative_tracker.json')) >= t0 ? { ok: true, outcome: 'pass', detail: 'initiative_tracker.json regenerated' }
        : { ok: false, detail: `exit ${r.status}; initiative_tracker.json not regenerated` }; } },

  { id: '5.8', title: 'Desk packets + base_context', scripts: ['buildDeskPackets'],
    run: (c) => { const t0 = Date.now(); const r = run(['scripts/buildDeskPackets.js', String(c.cycle)]);
      const b = readJson(out('desk-packets', 'base_context.json'));
      const cyc = b && b.baseContext && Number(b.baseContext.cycle);
      if (r.status !== 0 || mtime(out('desk-packets', 'base_context.json')) < t0) return { ok: false, detail: `buildDeskPackets exit ${r.status}; base_context.json not written this run` };
      return cyc === c.cycle ? { ok: true, outcome: 'pass', detail: `baseContext.cycle ${cyc}` } : { ok: false, detail: `baseContext.cycle reads ${cyc}` }; } },

  { id: '5.85', title: 'World-state fold', scripts: ['buildWorldState'],
    run: (c) => { const r = run(['scripts/buildWorldState.js', String(c.cycle)]);
      const w = readJson(out('world_state.json'));
      const ok = r.status === 0 && new RegExp(`cycle ${c.cycle}\\b`).test(r.stdout) && /canon current/.test(r.stdout) && w && w.meta && Number(w.meta.cycle) === c.cycle;
      return ok ? { ok: true, outcome: 'pass', detail: 'canon current' } : { ok: false, detail: 'fold not written at this cycle with canon current' }; } },

  { id: '6', title: 'Gap log (mechanical pass)', scripts: ['engineCycleAudit'],
    run: (c) => { const t0 = Date.now(); const r = run(['scripts/engineCycleAudit.js', String(c.cycle), '--write']);
      return r.status === 0 && mtime(out(`production_log_run_cycle_c${c.cycle}_gaps.md`)) >= t0 ? { ok: true, outcome: 'pass', detail: (r.stdout.match(/\d+ mechanical entries[^\n]*/) || [''])[0] }
        : { ok: false, detail: `engineCycleAudit exit ${r.status}; gap log not written this run` }; } },

  { id: '6.1', title: 'Gap log judgment + reads this fire owes', scripts: [],
    run: (c) => closeOutcome(c) },
];

const ORDER = STEPS.map(s => s.id);

// --- Step 5 ingest: the two world-data POSTs the skill's curl loop made -----
async function ingestSummary(cycle, summary) {
  require('../lib/env');
  const key = process.env.SUPERMEMORY_CC_API_KEY;
  if (!key) return [null, null];
  const snapshot = (summary.split('\n').find(l => l.startsWith('Snapshot: Cycle ')) || '');
  const docs = [['wd-summary', summary, 'cycle_summary'], ['wd-snapshot', snapshot, 'cycle_snapshot']];
  const ids = [];
  for (const [tag, content, type] of docs) {
    if (!content) { ids.push(null); continue; }
    try {
      const res = await fetch('https://api.supermemory.ai/v3/documents', {
        method: 'POST', signal: AbortSignal.timeout(60000),
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, containerTags: ['world-data', tag], metadata: { type, cycle: String(cycle) } }),
      });
      const j = await res.json().catch(() => ({}));
      ids.push(j.id || null);
    } catch (_) { ids.push(null); }
  }
  return ids;
}

// --- Step 5.58: the skill's outcome table, both gate arms -------------------
function civisOutcome(c, r, prior) {
  const last = r.stdout.trim().split('\n').pop() || '';
  let j = null; try { j = JSON.parse(last); } catch (_) { /* not the result line */ }
  const retried = prior && prior.outcome === 'retry';
  if (j && (j.path || j.skipped === 'already-recorded')) {
    const rec = readJson(out('civis-journal', `civis_journal_c${c.cycle}.json`));
    const okKeys = rec && Number(rec.cycle) === c.cycle && rec.replayKey === `POP-00789:C${c.cycle}:journal` && rec.pageCustomId === `cp-POP-00789-c${c.cycle}-journal`
      && fs.existsSync(out('civis-journal', `civis_journal_c${c.cycle}.md`));
    return okKeys ? { ok: true, outcome: 'journal', detail: 'journal written, keys match' } : { ok: false, detail: 'journal files missing or carry the wrong keys — read both before touching them' };
  }
  if (j && j.skipped === 'model-failure') {
    return retried ? { ok: true, outcome: 'no-journal', detail: 'model-failure twice — no journal this week; log it in the Step 6 gap log' }
      : { ok: false, outcome: 'retry', detail: 'model-failure — re-run this step once' };
  }
  if (j && j.skipped === 'assertion-failure') {
    return /Civis Sonnet failed or returned invalid output/.test(r.stderr) && !retried ? { ok: false, outcome: 'retry', detail: 'assertion-failure and Sonnet never got a turn — re-run this step once' }
      : { ok: true, outcome: 'no-journal', detail: 'assertion-failure — no journal this week; log it in the Step 6 gap log' };
  }
  const err = r.stderr;
  if (/audit has no patterns/.test(err)) return { ok: true, outcome: 'no-journal', detail: 'quiet audit — no journal this week' };
  const absent = err.match(/audit target absent from current beat dump: ([^\n]*)/);
  if (absent) return { ok: true, outcome: 'no-journal', detail: `defect: audit target absent from the beat dump: ${absent[1]} — file it; no journal this week` };
  return { ok: false, detail: `civisJournal exit ${r.status}: ${(err.match(/civisJournal failed:[^\n]*/) || [last])[0]} — fix the step that owns the input and re-run` };
}

// --- Step 6.1: judgment entries written, HIGH pointer, owed reads done ------
function closeOutcome(c) {
  const p = out(`production_log_run_cycle_c${c.cycle}_gaps.md`);
  const text = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  const marker = text.indexOf('<!-- end mechanical pass');
  const below = marker >= 0 ? text.slice(marker) : '';
  const zeroMech = /0 mechanical gaps observed/.test(text);
  if (!zeroMech && !/\[judgment\]/.test(below.replace(/Tag each entry `\[judgment\]`/, ''))) return { ok: false, detail: `append the [judgment] entries below the end-of-mechanical-pass marker in ${path.basename(p)}` };
  const high = Number((text.match(/\*\*Mechanical pass:\*\* \d+ entries \(HIGH (\d+)/) || [])[1] || 0);
  if (high > 0) {
    const rollout = fs.readFileSync(path.join(ROOT, 'docs', 'engine', 'ROLLOUT_PLAN.md'), 'utf8');
    if (!rollout.includes(`RUN-CYCLE C${c.cycle} GAP LOG`)) return { ok: false, detail: `${high} HIGH finding(s): add the ROLLOUT pointer "RUN-CYCLE C${c.cycle} GAP LOG — …"` };
  }
  // The reads this chain's own Cycle owes, matched on C{XX} and the fire's local date (Step 3's confirm). Not the PIN's
  // next fire: a session-end that moves the PIN on (C119: PIN to C120 before 6.1 ran) left the step unpassable.
  const fired = (loadState(c.cycle).steps['3'] || {}).at;
  const date = fired ? new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago' }).format(new Date(fired)) : null;
  const owed = require('./docLoopStatus').dueRows(fs.readFileSync(path.join(ROOT, 'docs', 'engine', 'ROLLOUT_PLAN.md'), 'utf8'), { cycle: c.cycle, date });
  if (owed.length) return { ok: false, detail: `${owed.length} ROLLOUT read(s) still owed at C${c.cycle}${date ? ' (' + date + ')' : ''} — read each on live, then flip or re-date its row:\n` +
    owed.map((r) => `  ${r.id} [${r.terminal}] ${r.item}`).join('\n') };
  return { ok: true, outcome: 'pass', detail: `judgment entries in; ${high} HIGH; 0 reads owed at C${c.cycle}` };
}

// --- chain record -------------------------------------------------------------
const statePath = (cycle) => path.join(STATE_DIR, `c${cycle}.json`);
function loadState(cycle) { return readJson(statePath(cycle)) || { cycle, steps: {} }; }
function saveState(st) { fs.mkdirSync(STATE_DIR, { recursive: true }); fs.writeFileSync(statePath(st.cycle), JSON.stringify(st, null, 2) + '\n'); }
const passed = (rec) => !!(rec && rec.ok);
const isClosed = (st) => passed(st.steps['6.1']);

// The first step before `id` (in chain order) that has not passed, or null.
function blocker(st, id) {
  for (const prev of ORDER.slice(0, ORDER.indexOf(id))) if (!passed(st.steps[prev])) return prev;
  return null;
}
// A closed chain has no next step, whatever steps were added to the order after it closed.
function nextStep(st) { return isClosed(st) ? null : (ORDER.find(id => !passed(st.steps[id])) || null); }
const firstAbsent = (st) => ORDER.find(id => !st.steps[id]) || null;

function printStatus(cycle) {
  const st = loadState(cycle);
  console.log(`run-cycle C${cycle}${cycle < FIRST_ENFORCED ? ' (before the gate existed — no record)' : ''}`);
  for (const s of STEPS) {
    const rec = st.steps[s.id];
    const mark = passed(rec) ? 'done' : rec ? 'FAILED' : '—';
    console.log(`  ${s.id.padEnd(5)} ${mark.padEnd(7)} ${s.title}${rec ? ` · ${rec.outcome || ''} ${rec.detail || ''}`.replace(/\s+/g, ' ') : ''}${rec ? ` · ${rec.at}` : ''}`);
  }
  const n = nextStep(st);
  // A chain closed before a step existed (C116–C118 carry no 5.57) is closed: the close is Step 6.1, and the
  // absent step is named, never offered as "next" — running it now would rebuild this week's page under an old Cycle.
  const gone = isClosed(st) ? firstAbsent(st) : null;
  console.log(isClosed(st) ? `C${cycle} chain closed.${gone ? ` (no record for Step ${gone} — the step did not exist then)` : ''}`
    : `next: node scripts/runCycle.js step ${n} ${cycle}`);
}

async function runStep(id, cycle, args) {
  const step = STEPS.find(s => s.id === id);
  if (!step) { console.error(`unknown step "${id}". Order: ${ORDER.join(' → ')}`); return 2; }
  const st = loadState(cycle);
  // agy 2026-11-29 (review-g63-task1-order #2): a chain that closed before this step existed is not given it now —
  // `step 5.57 117` would rebuild the page from this week's dumps and write the result into C117's record.
  if (isClosed(st) && !st.steps[id]) {
    console.error(`REFUSED: C${cycle} chain closed without Step ${id} (${step.title}) — the step did not exist then. A closed record takes no new steps.`);
    return 2;
  }
  const b = blocker(st, id);
  if (b) {
    console.error(`REFUSED: Step ${id} (${step.title}) cannot start — Step ${b} (${STEPS.find(s => s.id === b).title}) has not passed for C${cycle}.`);
    console.error(`next: node scripts/runCycle.js step ${nextStep(st)} ${cycle}`);
    return 2;
  }
  console.log(`=== C${cycle} Step ${id}: ${step.title}`);
  let res;
  CURRENT_STEP = id;
  try { res = await step.run({ cycle, args }, st.steps[id]); }
  catch (e) { res = { ok: false, detail: `threw: ${e.message}` }; }
  st.steps[id] = { ok: !!res.ok, outcome: res.outcome || (res.ok ? 'pass' : 'fail'), detail: res.detail || '', at: new Date().toISOString() };
  saveState(st);
  console.log(`=== Step ${id} ${res.ok ? 'PASSED' : 'FAILED'}: ${res.detail || ''}`);
  if (res.ok) { const n = nextStep(st); console.log(n ? `next: node scripts/runCycle.js step ${n} ${cycle}` : `C${cycle} chain closed.`); }
  return res.ok ? 0 : 1;
}

async function main(argv) {
  const [cmd, a, b, ...rest] = argv;
  if (cmd === 'list') { for (const s of STEPS) console.log(`${s.id.padEnd(5)} ${s.title}`); return 0; }
  if (cmd === 'status' && /^\d+$/.test(a || '')) { printStatus(Number(a)); return 0; }
  if (cmd === 'step' && a && /^\d+$/.test(b || '')) return runStep(a, Number(b), rest);
  console.error('Usage: node scripts/runCycle.js status <XX> | step <id> <XX> [args] | list');
  return 2;
}

module.exports = { rosterGate, postFireGate, STEPS, ORDER, FIRST_ENFORCED, STATE_DIR, loadState, isClosed, blocker, nextStep, civisOutcome };

if (require.main === module) main(process.argv.slice(2)).then(code => process.exit(code));
