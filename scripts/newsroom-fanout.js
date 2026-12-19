#!/usr/bin/env node
/**
 * Newsroom fan-out rotation — scripts/newsroom-fanout.js
 *
 * Phase 2.3 fan-out (Mike-direct 2026-07-25): the three-wake cadence runs as a
 * daily ROTA, not one hardcoded desk. The rota selects six active wake packages
 * at the declared desk quotas. Selection inside each desk is least-recently-used,
 * computed from prior fanout files, while the downstream package-only gate
 * rejects stale or unchecked assignments without adding seats.
 *
 * grok 2026-08-06 — stink force-slot (research 2026-08-06-jax-caldera-sim-stink-audit):
 * when the deterministic stink scanner scores ≥ threshold and no firebrand force
 * landed in the last 7 days, one civic assignment becomes Jax Caldera
 * (freelance-firebrand) seeded from the top stink, with firebrand approach text.
 * Cap 1/week. Scanner failure is non-fatal (rota still builds).
 *
 * The 06:15 angle wake builds today's file if missing; report/write consume it.
 *
 * Usage:
 *   node scripts/newsroom-fanout.js [--date YYYY-MM-DD] [--force]
 *   const { buildFanout, writeFanout, loadFanout } = require('./newsroom-fanout');
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const COMPARE = path.join(ROOT, 'output', 'cron-compare');

// Daily desk quotas (sum = 6). Package expansion grows the eligible pool, never
// the number of scheduled seats.
// undocked (pipeline.60): Nia Rook's solo show seat — its own key so the show
// never competes with the culture generalist. The seat only survives fanout
// when the feed pack holds an un-recapped episode (see the story-less drop in
// buildFanout); quota 1 keeps boundDailyAssignments from treating it as an
// unknown desk and silently dropping it.
const DAILY_QUOTAS = { civic: 2, sports: 2, culture: 1, business: 1, undocked: 1 };

// pipeline.68 Task 7 — themed week (builder-ruled S433, cut 2026-09-07): one
// slot = one journalist = one article, each seat once a week on its day; Nia
// Rook daily on top when UNDOCKED has an un-recapped episode. DAILY_QUOTAS
// stays only for boundDailyAssignments (legacy fanout files) and the tests.
// Off the grid by ruling: the OakTown Echo six, podcast hosts, photographers,
// Ariana (data analyst), Rhea (copy chief). Elliot Marbury (data desk) seated
// Wednesday 2026-09-30 with MARBURY-LEP2-1 + buildMarburySlice. pipeline.73 (builder
// 2026-10-14 "That schedule works"): Tamsin Pruitt Lives Mon–Fri, Ines Sorensen Voices
// Wed–Fri here + her own Sat/Sun --persona crons (the grid has no 0/6 by design).
const WEEK_GRID = Object.freeze({
  1: ['carmen-delaine', 'business-desk', 'lila-mezran', 'trevor-shimizu', 'anthony-raines', 'tamsin-pruitt'],
  2: ['luis-navarro', 'rachel-torres', 'angela-reyes', 'selena-grant', 'tamsin-pruitt'],
  3: ['freelance-firebrand', 'noah-tan', 'elliot-marbury', 'p-slayer', 'tanya-cruz', 'tamsin-pruitt', 'ines-sorensen'],
  4: ['elliot-graye', 'simon-leary', 'hal-richmond', 'talia-finch', 'farrah-del-rio', 'anthony-raines', 'tamsin-pruitt', 'ines-sorensen'],   // Anthony Mon + Thu (builder 2026-11-24: "a Monday and Thursday wake")   // Farrah Thursdays (pipeline.111, 2026-11-24): after Carmen Mon, Luis Tue, Jax Wed
  5: ['mason-ortega', 'kai-marston', 'sharon-okafor', 'maria-keen', 'celeste-tran', 'tamsin-pruitt', 'ines-sorensen']
});
function weekdayOf(date) {
  return new Date(String(date) + 'T12:00:00Z').getUTCDay();
}
function weekParity(date) {
  const d = new Date(String(date) + 'T12:00:00Z');
  const jan1 = Date.UTC(d.getUTCFullYear(), 0, 1);
  return Math.floor((d.getTime() - jan1) / 86400000 / 7) % 2;
}
/** Today's grid seats as persona slugs; an "a|b" slot alternates by week parity. */
function gridSeatsFor(date) {
  const slots = WEEK_GRID[weekdayOf(date)] || [];
  const parity = weekParity(date);
  return slots.map(slot => slot.includes('|') ? slot.split('|')[parity] : slot);
}

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));
  return eq ? eq.slice(flag.length + 1) : def;
}

// name -> {count, last} across prior fanout files (least-recently-used rotation)
function usageHistory() {
  const hist = {};
  let files = [];
  try {
    files = fs.readdirSync(COMPARE).filter(f => /^fanout-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
  } catch (_) {}
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(COMPARE, f), 'utf8')); } catch (_) { continue; }
    const date = f.slice(7, 17);
    for (const a of (j.assignments || [])) {
      const h = hist[a.name] || { count: 0, last: null };
      h.count++;
      if (!h.last || date > h.last) h.last = date;
      hist[a.name] = h;
    }
  }
  return hist;
}

// Submission budget (headless plan "What's left" #2, S339): tally gate-cleared
// articles for a cycle from staged/*.staged.json — the probation wall is the
// source of truth for "cleared this cycle-week". Returns { total, byByline }.
// `dir` override is for tests only.
function stagedTally(cycle, dir) {
  const stagedDir = dir || path.join(COMPARE, 'staged');
  const out = { total: 0, byByline: {} };
  const seen = new Set();
  let files = [];
  try { files = fs.readdirSync(stagedDir).filter(f => require('../lib/articleIntake').isStagedSidecar(f)); } catch (_) { return out; }   // pipeline.78
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(stagedDir, f), 'utf8')); } catch (_) { continue; }
    if (String(j.cycle) !== String(cycle)) continue;
    // pipeline.78 (codex #4): one Article under two sidecar names spends one slot, as Saturday lands it once.
    const key = j.rhea && j.rhea.draftSha256;
    if (key) { if (seen.has(key)) continue; seen.add(key); }
    out.total++;
    if (j.byline) out.byByline[j.byline] = (out.byByline[j.byline] || 0) + 1;
  }
  return out;
}

// Rotation preference (S339 soft no-repeat, Mike-direct): a byline who already
// cleared an article this cycle-week drops behind fresh bylines; ties break by
// least-recently-worked, then name. SOFT by construction — when every candidate
// has filed (heavy civic cycle: 12 weekly civic slots vs 9 civic bylines), the
// sort degrades to least-staged + LRU instead of dropping the article.
function bylinePreference(stagedBy, hist) {
  return (a, b) => {
    const sa = stagedBy[a.name] || 0, sb = stagedBy[b.name] || 0;
    if (sa !== sb) return sa - sb;
    const ha = hist[a.name], hb = hist[b.name];
    const la = ha && ha.last ? ha.last : '0000-00-00';   // never-worked first
    const lb = hb && hb.last ? hb.last : '0000-00-00';
    return la.localeCompare(lb) || a.name.localeCompare(b.name);
  };
}

// ---------------------------------------------------------------------------
// Task 2.5.2 (Mike-direct S344) — EIC assignment at rota build. Mags's EIC
// function is this deterministic step: each rota entry carries an ASSIGNED
// story seed from the desk_signal lane (engine handles first — the angle the
// engine itself framed) plus the desk's research-approach prompt. The wakes
// never pick or invent the angle; the journalist creates the story FROM it.
// ---------------------------------------------------------------------------

function loadApproachMap() {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'desk-approach-map.json'), 'utf8')); }
  catch (_) { return {}; }
}

// Story refs assigned in prior fanout files for the SAME cycle — a handle
// assigned earlier this cycle-week cannot reassign (assignment dedup,
// plan pressure-test #1). Old files without a cycle field never block.
function assignedStoryRefs(cycle) {
  const taken = new Set();
  let files = [];
  try {
    files = fs.readdirSync(COMPARE).filter(f => /^fanout-\d{4}-\d{2}-\d{2}\.json$/.test(f));
  } catch (_) {}
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(COMPARE, f), 'utf8')); } catch (_) { continue; }
    if (String(j.cycle) !== String(cycle)) continue;
    for (const a of (j.assignments || [])) if (a.story && a.story.ref) taken.add(a.story.ref);
  }
  return taken;
}

// Stale-cycle guard (2026-09-09): beat slices are version-cached per cycle, so
// when the engine cycle has not advanced the seat would re-file the identical
// story. Seed dedup never sees beat refs (they bypass laneSeeds), so check the
// prior same-cycle fanouts explicitly. Keyed persona+ref (2026-09-19): a beat
// ref names the TAB (`Cultural_Ledger.jsonl @C107`), and Celeste, Kai and
// Sharon each render a different slice off that one tab — a bare-ref key let
// the first seat's ref drop the other two as "already filed". Today's file is
// excluded: a same-day --force rebuild is the same assignment, not a re-file.
function priorBeatKey(persona, ref) { return String(persona) + '\u0000' + String(ref); }
function priorBeatRefs(cycle, date) {
  const filed = new Set();
  let files = [];
  try {
    files = fs.readdirSync(COMPARE).filter(f => /^fanout-\d{4}-\d{2}-\d{2}\.json$/.test(f) && f !== 'fanout-' + date + '.json');
  } catch (_) {}
  for (const f of files) {
    let j; try { j = JSON.parse(fs.readFileSync(path.join(COMPARE, f), 'utf8')); } catch (_) { continue; }
    if (String(j.cycle) !== String(cycle)) continue;
    for (const a of (j.assignments || [])) {
      if (a.beatSlice && a.persona && a.story && a.story.ref) filed.add(priorBeatKey(a.persona, a.story.ref));
    }
  }
  return filed;
}
// Returns the already-filed ref or null.
function staleBeatRef(assignment, filedBeats) {
  if (!assignment || !assignment.beatSlice) return null;
  const ref = assignment.story && assignment.story.ref;
  return ref && filedBeats && filedBeats.has(priorBeatKey(assignment.persona, ref)) ? ref : null;
}

// Per-desk seed queue from the desk_signal lane: entries the engine framed a
// handle for lead (they carry angle + hookLine + affected citizens); the rest
// of the lane follows so every desk assigns across ALL kinds (anomalies,
// datawakes, initiatives, sports-feed rows), not audit patterns only.
// Weekday arc cadence (plan pressure-test #2): Mon/Tue assignments lead with
// cycle events (engine handles); Wed/Thu lead with FOLLOW-UPS — datawakes,
// decisions, initiatives, reactions ("what's happened since"), second-day
// journalism. Other days keep the handle-first default.
const FOLLOWUP_KINDS = new Set(['civic-datawake', 'decision', 'initiative', 'vote']);
function laneSeeds(lane, taken, date) {
  const withHandle = [], followups = [], rest = [];
  for (const e of (lane || [])) {
    if (!e || !e.ref || taken.has(e.ref)) continue;
    if (e.handle || e.framed) withHandle.push(e);   // pipeline.115: framed = checker-routed, same lead as before
    else if (FOLLOWUP_KINDS.has(e.kind)) followups.push(e);
    else rest.push(e);
  }
  const dow = date ? new Date(date + 'T12:00:00Z').getUTCDay() : 0;
  return (dow === 3 || dow === 4)                       // Wed/Thu: follow-ups lead
    ? followups.concat(withHandle, rest)
    : withHandle.concat(followups, rest);
}

function storyFromSeed(e) {
  const h = e.handle || {};
  const story = { ref: e.ref, label: e.label || null, kind: e.kind || null };
  if (h.angle) story.angle = h.angle;
  if (h.hookLine) story.hookLine = h.hookLine;
  // research.29: a lane's typed facts ride into the Packet's known claims (W1 → W3)
  if (Array.isArray(h.facts) && h.facts.length) story.facts = h.facts;
  if (Array.isArray(h.citizens) && h.citizens.length) story.citizens = h.citizens;
  if (Array.isArray(e.popids) && e.popids.length) story.popids = e.popids;
  if (e.hood) story.hood = e.hood;
  return story;
}

// Approach: persona slug key (freelance-firebrand) beats desk key so civic
// process framing cannot dilute a firebrand force/LRU slot.
function approachFor(approachMap, desk, personaSlug) {
  if (personaSlug && approachMap[personaSlug]) return approachMap[personaSlug];
  return approachMap[desk] || approachMap._default || null;
}

// ADR-0017 package-only gate. A scheduled journalist must own an active wake
// package; the old generic prompt is not a fallback. The rota builder owns seat
// selection and quotas. This gate only normalizes selected package identities
// and rejects stale/unchecked seats, so package growth can never expand a day.
function applyWakePackageGate(assignments, approachMap, packagesOverride) {
  const packagesApi = require('./newsroomWakePackages');
  const packages = packagesOverride || packagesApi.loadPackages();
  const work = (assignments || []).map(row => Object.assign({}, row));
  const active = packagesApi.activePackages(packages);
  const matchesPackage = (row, key, value) => Boolean(row) && (
    row.persona === key ||
    row.popid === value.assignment.popid ||
    row.name === value.assignment.name
  );
  for (let index = 0; index < work.length; index++) {
    const matched = active.find(({ key, value }) => matchesPackage(work[index], key, value));
    if (!matched) continue;
    const { key, value } = matched;
    work[index] = Object.assign({}, work[index], value.assignment, {
      persona: key,
      approach: approachFor(approachMap, value.assignment.desk, key),
    });
  }

  const gated = packagesApi.gateAssignments(work, packages);
  return {
    policy: 'package-only',
    assignments: gated.eligible,
    skipped: gated.skipped,
    pinned: [],
  };
}

// `requiredDaily` marks an active package as eligible for the daily rota. It no
// longer means every eligible package runs every day; DAILY_QUOTAS and LRU own
// that decision.
function activeRotaCandidates(packagesOverride) {
  const packagesApi = require('./newsroomWakePackages');
  const packages = packagesOverride || packagesApi.loadPackages();
  return packagesApi.activePackages(packages)
    .filter(({ value }) => value.requiredDaily)
    .map(({ key, value }) => Object.assign({}, value.assignment, { persona: key }));
}

// Backstop for fanout files written before the fixed-capacity package rota.
// Within a desk, a source-assigned seat outranks an approach-only seat; stable
// input order breaks ties. Unknown desks have no capacity and fail closed.
function boundDailyAssignments(assignments, quotasOverride) {
  const quotas = quotasOverride || DAILY_QUOTAS;
  const indexed = (assignments || []).map((row, index) => ({ row, index }));
  const selected = [];
  const dropped = [];
  for (const [desk, quota] of Object.entries(quotas)) {
    const deskRows = indexed.filter(item => item.row && item.row.desk === desk)
      .sort((a, b) => Number(Boolean(b.row.story)) - Number(Boolean(a.row.story)) ||
        a.index - b.index);
    selected.push(...deskRows.slice(0, quota).map(item => item.row));
    dropped.push(...deskRows.slice(quota).map(item => item.row));
  }
  const knownDesks = new Set(Object.keys(quotas));
  dropped.push(...indexed.filter(item => !item.row || !knownDesks.has(item.row.desk))
    .map(item => item.row));
  return { assignments: selected, dropped };
}

function loadFirebrandPersona() {
  try {
    const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'persona-map.json'), 'utf8'));
    const p = map['freelance-firebrand'];
    if (!p || !p.popid || !p.name) return null;
    return { slug: 'freelance-firebrand', name: p.name, popid: p.popid, beatDomain: p.beatDomain || 'CIVIC' };
  } catch (_) { return null; }
}

/**
 * If stink scanner says force and cooldown is clear, pin one civic slot to Jax
 * with the top stink story + firebrand approach. Mutates assignments in place.
 * Never throws — scanner/IO failures log and leave the LRU rota intact.
 */
function applyStinkForce(assignments, cycle, date, approachMap, takenRefs) {
  const out = { attempted: false, forced: false, reason: null, top: null, reportPath: null };
  if (cycle == null) {
    out.reason = 'no-cycle';
    return out;
  }
  out.attempted = true;
  let scanner;
  try {
    scanner = require(path.join(__dirname, 'stink-scanner'));
  } catch (e) {
    out.reason = 'scanner-load-failed: ' + e.message;
    console.error('[fanout] stink force skipped — ' + out.reason);
    return out;
  }
  let report;
  try {
    report = scanner.scanCycle(cycle);
    out.reportPath = scanner.writeReport(cycle, report);
  } catch (e) {
    out.reason = 'scan-failed: ' + e.message;
    console.error('[fanout] stink force skipped — ' + out.reason);
    return out;
  }
  out.top = report.top ? { score: report.top.score, className: report.top.className, label: report.top.label } : null;
  if (!report.shouldForce || !report.top) {
    out.reason = 'below-threshold maxScore=' + report.maxScore;
    return out;
  }
  // Exclude `date` so fanout --force same day can re-seed; other days in window block.
  const recent = scanner.recentForceCount(COMPARE, scanner.FORCE_COOLDOWN_DAYS, date, date);
  if (recent.count > 0) {
    out.reason = 'cooldown recentForce=' + recent.dates.join(',');
    return out;
  }
  const persona = loadFirebrandPersona();
  if (!persona) {
    out.reason = 'persona-map missing freelance-firebrand';
    console.error('[fanout] stink force skipped — ' + out.reason);
    return out;
  }
  // Prefer full Jax slice (citizens + scene pack) over bare stink label.
  let story = report.top.story || {
    ref: report.top.ref,
    label: report.top.label,
    kind: report.top.kind,
    angle: report.top.label,
    hood: report.top.hood
  };
  let firebrandApproach = approachFor(approachMap, 'civic', persona.slug);
  let stinkMeta = {
    className: report.top.className,
    score: report.top.score,
    label: report.top.label,
    ref: report.top.ref
  };
  try {
    const { buildJaxSlice, writeJaxSlice, assignmentFromSlice } = require(path.join(__dirname, 'buildJaxSlice'));
    const slice = buildJaxSlice(cycle, { report });
    writeJaxSlice(cycle, slice);
    const fromSlice = assignmentFromSlice(slice);
    if (fromSlice && fromSlice.story) {
      story = fromSlice.story;
      firebrandApproach = fromSlice.approach || firebrandApproach;
      stinkMeta = fromSlice.stink || stinkMeta;
    }
  } catch (e) {
    console.error('[fanout] jax slice enrich skipped: ' + e.message);
  }
  if (story.ref) takenRefs.add(story.ref);

  const forceFields = {
    desk: 'civic',
    name: persona.name,
    popid: persona.popid,
    beatDomain: 'CIVIC',
    persona: persona.slug,
    approach: firebrandApproach,
    story,
    stinkForce: true,
    stink: stinkMeta,
    jaxSlice: true
  };

  // Prefer upgrading an existing Jax slot; else replace the first civic slot;
  // else push (should not happen if civic quota filled).
  const jaxIdx = assignments.findIndex(a => a.popid === persona.popid || a.persona === persona.slug);
  if (jaxIdx >= 0) {
    const prev = assignments[jaxIdx];
    assignments[jaxIdx] = Object.assign({}, prev, forceFields, { desk: prev.desk || 'civic' });
  } else {
    const civicIdx = assignments.findIndex(a => a.desk === 'civic');
    if (civicIdx >= 0) {
      assignments[civicIdx] = forceFields;
    } else {
      assignments.unshift(forceFields);
    }
  }
  // Drop duplicate Jax if upgrade path left two (shouldn't, but fail-safe).
  const seenJax = new Set();
  for (let i = assignments.length - 1; i >= 0; i--) {
    const a = assignments[i];
    if (a.popid === persona.popid || a.persona === persona.slug) {
      if (seenJax.has(persona.popid)) assignments.splice(i, 1);
      else seenJax.add(persona.popid);
    }
  }
  out.forced = true;
  out.reason = 'forced score=' + report.top.score + ' class=' + report.top.className;
  console.error('[fanout] STINK FORCE — ' + persona.name + ' on ' +
    String(report.top.label).slice(0, 100) + ' (score ' + report.top.score + ')');
  return out;
}

const BEAT_BUILDERS = {
  'trevor-shimizu': 'buildTransitSlice',
  'lila-mezran': 'buildHealthSlice',
  'angela-reyes': 'buildSchoolsSlice',
  'noah-tan': 'buildEnvironmentSlice',
  'elliot-graye': 'buildFaithSlice',
  'rachel-torres': 'buildSafetySlice',
  'kai-marston': 'buildArtsSlice',
  'mason-ortega': 'buildFoodSlice',   // pipeline.111 (builder 2026-11-22)
  'business-desk': 'buildEconomySlice',   // pipeline.111 (builder 2026-11-22)
  'carmen-delaine': 'buildCivicSlice',   // pipeline.111 (builder 2026-11-23)
  'luis-navarro': 'buildInvestigationsSlice',   // pipeline.111 (builder 2026-11-24)
  'farrah-del-rio': 'buildOpinionSlice',
  'p-slayer': 'buildPSlayerRecord',   // pipeline.111 (builder 2026-11-25): the A's and the Oaks, read live; off buildPSlayerSlice's scored pick
  'hal-richmond': 'buildHalRecord',   // pipeline.118 fix 2 (builder 2026-11-28): the A's on the sports feed, read live; off buildHalSlice's scored pick
  'anthony-raines': 'buildAnthonyRecord',   // pipeline.111 (builder 2026-11-24): the A's on the sports feed, read live; off buildAnthonySlice's scored pick   // pipeline.111 (builder 2026-11-24)
  'freelance-firebrand': 'buildJaxRecordSlice',   // pipeline.111 (builder 2026-11-24)
  'sharon-okafor': 'buildLifestyleSlice',
  'maria-keen': 'buildNeighborhoodSlice',
  'selena-grant': 'buildSelenaRecord',   // pipeline.126 (2026-12-15): her seat from Anthony's mold; the Oaks, read live; off buildOaksBeatSlice's scored pick
  'talia-finch': 'buildTaliaRecord',   // pipeline.111 (builder 2026-11-25): the Oaks, read live
  'simon-leary': 'buildSimonRecord',   // pipeline.126 Task 5 (builder 2026-12-19): the A's and the Oaks, read live; off buildSimonSlice's scored pick
  'celeste-tran': 'buildTrendsSlice',
  'tamsin-pruitt': 'buildLivesSlice',   // pipeline.73
  'ines-sorensen': 'buildVoicesSlice',  // pipeline.73
  'elliot-marbury': 'buildMarburySlice'
};

// The beat-seat pass over the day's assignments, in place: each BEAT_BUILDERS persona is enriched from its
// slice; a seat whose builder returns null (a daily record seat with nothing new today — Lives, Voices) or
// whose slice ref was already filed this Cycle is dropped. `loadBuilder` is injectable for the tests.
function enrichBeatSeats(assignments, cycle, filedBeats, loadBuilder = slug => require(path.join(__dirname, BEAT_BUILDERS[slug]))) {
  const beatEnrich = { enriched: false, reason: 'none', seats: [], dropped: [] };
  for (let i = assignments.length - 1; i >= 0; i--) {
    const slug = assignments[i].persona;
    if (!slug || !BEAT_BUILDERS[slug]) continue;
    try {
      const { enrichAssignment } = loadBuilder(slug);
      const next = enrichAssignment(assignments[i], cycle);
      if (next === null) {
        console.error('[fanout] SEAT DROPPED ' + slug + ' — empty slice: nothing new on the record today');
        beatEnrich.dropped.push(slug + ': empty slice — nothing new on the record today');
        assignments.splice(i, 1);
        continue;
      }
      const staleRef = staleBeatRef(next, filedBeats);
      if (staleRef) {
        console.error('[fanout] SEAT DROPPED ' + slug + ' — beat slice already filed at c' + cycle +
          ' (engine cycle has not advanced; ref: ' + staleRef + ')');
        beatEnrich.dropped.push(slug + ': stale slice — already filed at c' + cycle);
        assignments.splice(i, 1);
        continue;
      }
      if (next && next.beatSlice) {
        assignments[i] = next;
        beatEnrich.enriched = true;
        beatEnrich.seats.push(slug + '/' + ((next.pulse && next.pulse.className) || '—') + ':' + ((next.pulse && next.pulse.hood) || '—'));   // pipeline.121: a slice without a pulse no longer throws and drops the seat
      }
    } catch (e) {
      console.error('[fanout] SEAT DROPPED ' + slug + ' — beat slice: ' + e.message);
      beatEnrich.dropped.push(slug + ': ' + e.message);
      assignments.splice(i, 1);
    }
  }
  beatEnrich.reason = beatEnrich.enriched ? 'seats=' + beatEnrich.seats.length + ' ' + beatEnrich.seats.join(', ')
    : (beatEnrich.dropped.length ? 'dropped: ' + beatEnrich.dropped.join('; ') : 'no beat-slice persona in rota');
  if (beatEnrich.enriched) console.error('[fanout] BEAT SLICES — ' + beatEnrich.reason);
  if (beatEnrich.dropped.length) console.error('[fanout] BEAT SLICES dropped — ' + beatEnrich.dropped.join('; '));
  return beatEnrich;
}

async function buildFanout(date) {
  const { buildBylineRoster } = require(path.join(ROOT, 'scripts', 'engine-auditor', 'bayTribuneRoster'));
  const roster = await buildBylineRoster();
  const pool = activeRotaCandidates();
  if (!pool.length) throw new Error('active wake-package rota is empty — cannot fan out');
  const rosterPopids = new Set((roster.included || []).map(row => row.popid));
  const absent = pool.filter(row => !rosterPopids.has(row.popid));
  if (absent.length) {
    // 2026-09-07 (Mike-direct: the daily news arrives, period): an active
    // package whose reporter is not on the Bay_Tribune_Oakland tab drops THAT
    // seat for the day, loudly — it no longer kills the whole rota. Found live:
    // pipeline.67 activated Selena Grant / Talia Finch without adding them to
    // the tab; unfixed, Monday's 06:15 fanout would have thrown here.
    console.error('[fanout] SEAT DROPPED — active wake package absent from canonical byline roster (add the row to Bay_Tribune_Oakland): ' +
      absent.map(row => row.persona + '/' + row.popid).join(', '));
  }
  const rosterAbsent = absent.map(row => row.persona + '/' + row.popid);
  const eligible = pool.filter(row => rosterPopids.has(row.popid));
  const hist = usageHistory();
  const getCurrentCycle = require(path.join(ROOT, 'lib', 'getCurrentCycle'));
  const cycle = getCurrentCycle({ soft: true, noArgv: true });
  const stagedBy = cycle === null ? {} : stagedTally(cycle).byByline;
  // Task 2.5.2: the day's seed material. A missing desk_signal degrades to
  // approach-only assignments — the rota never blocks on the signal file —
  // but LOUDLY: seedless days are a pipeline break upstream (/run-cycle →
  // build-world-summary didn't run for this cycle), not a normal state.
  const signal = cycle === null ? null
    : (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'output', 'desk_signal_c' + cycle + '.json'), 'utf8')); } catch (_) { return null; } })();
  if (!signal) {
    console.error('[fanout] WARNING: no output/desk_signal_c' + cycle + '.json — every assignment goes out '
      + 'APPROACH-ONLY (no assigned angle, no seed citizens). Upstream: run /engine-review + /build-world-summary for c' + cycle + '.');
  }
  const lanes = (signal && signal.lanes) || {};
  // pipeline.60: the UNDOCKED lane is feed-built, not desk_signal-built —
  // Nia's facts come only from the gate-approved feed pack. Empty slice (no
  // episode, or all recapped) leaves lanes.undocked unset, her seat draws no
  // seed, and the story-less drop below removes it for the day.
  if (cycle != null) {
    try {
      const { buildNiaSlice, writeNiaSlice } = require(path.join(__dirname, 'buildNiaSlice'));
      const niaSlice = buildNiaSlice(cycle);
      if (!niaSlice.empty) {
        writeNiaSlice(cycle, niaSlice);
        lanes.undocked = niaSlice.laneEntries;
        console.error('[fanout] UNDOCKED lane — ' + niaSlice.events.length +
          ' un-recapped episode(s) for c' + cycle);
      }
    } catch (e) {
      console.error('[fanout] nia slice skipped (non-fatal): ' + e.message);
    }
  }
  const takenRefs = cycle === null ? new Set() : assignedStoryRefs(cycle);
  const approachMap = loadApproachMap();
  const assignments = [];
  const shortfalls = [];
  const usedToday = new Set();

  // pipeline.68 Task 7 — the themed week grid replaces desk quotas + LRU.
  const gridSeats = gridSeatsFor(date);
  const seedsByDesk = {};
  for (const persona of gridSeats) {
    const j = eligible.find(row => row.persona === persona);
    if (!j) {
      const why = pool.some(row => row.persona === persona) ? 'absent from the byline roster' : 'no active wake package';
      console.error('[fanout] GRID SEAT MISSING ' + persona + ' — ' + why);
      shortfalls.push({ desk: persona, wanted: 1, got: 0, reason: why });
      continue;
    }
    if (usedToday.has(j.name)) continue;
    usedToday.add(j.name);
    const a = {
      desk: j.desk, name: j.name, popid: j.popid, beatDomain: j.beatDomain,
      persona: j.persona,
      approach: approachFor(approachMap, j.desk, j.persona),
      gridDay: weekdayOf(date)
    };
    // The editor hands each seat the next unassigned seed on its desk; the beat
    // slices (pipeline.68 T2–T4) replace it downstream for the tab-backed seats.
    // Jax is left seedless on purpose: cron-desk-run builds his stink slice
    // only when the seat carries no story.
    if (persona !== 'freelance-firebrand') {
      if (!seedsByDesk[j.desk]) seedsByDesk[j.desk] = laneSeeds(lanes[j.desk], takenRefs, date);
      const seed = seedsByDesk[j.desk].shift();
      if (seed) { a.story = storyFromSeed(seed); takenRefs.add(seed.ref); }
    }
    assignments.push(a);
  }
  // Nia Rook daily on top — dropped below when there is no un-recapped episode.
  const nia = eligible.find(row => row.persona === 'nia-rook');
  if (nia && !usedToday.has(nia.name)) {
    usedToday.add(nia.name);
    const a = {
      desk: nia.desk, name: nia.name, popid: nia.popid, beatDomain: nia.beatDomain, persona: nia.persona,
      approach: approachFor(approachMap, nia.desk, nia.persona), gridDay: weekdayOf(date)
    };
    const seed = laneSeeds(lanes[nia.desk], takenRefs, date).shift();
    if (seed) { a.story = storyFromSeed(seed); takenRefs.add(seed.ref); }
    assignments.push(a);
  }

  // pipeline.60: an undocked seat with no seed means no un-recapped episode
  // today — drop the seat entirely rather than sending an approach-only
  // no-facts recap out. This drop IS the show lane's conditional dispatch.
  for (let i = assignments.length - 1; i >= 0; i--) {
    if (assignments[i].desk === 'undocked' && !assignments[i].story) {
      console.error('[fanout] UNDOCKED seat dropped — no un-recapped episode today');
      assignments.splice(i, 1);
    }
  }

  // pipeline.68 Task 7: the grid seats Jax on his own day; no forced extra slot.
  const stinkForce = { attempted: false, forced: false, reason: 'themed-week grid — Jax seated on his day only', top: null, reportPath: null };

  // grok: enrich any P Slayer sports seat with fan-pulse slice (charge bag + prior takes).
  let pslayerEnrich = { enriched: false, reason: 'none' };
  if (cycle != null && !BEAT_BUILDERS['p-slayer']) {   // pipeline.111: his own live record (BEAT_BUILDERS) replaces the scored pick
    try {
      const { enrichAssignment, buildPSlayerSlice, writePSlayerSlice } =
        require(path.join(__dirname, 'buildPSlayerSlice'));
      const before = assignments.map(a => a.persona || a.popid);
      for (let i = 0; i < assignments.length; i++) {
        const next = enrichAssignment(assignments[i], cycle);
        if (next && next.pslayerSlice) {
          assignments[i] = next;
          pslayerEnrich = {
            enriched: true,
            reason: 'pulse=' + (next.pulse && next.pulse.className) +
              ' score=' + (next.pulse && next.pulse.score) +
              ' charge=' + (next.charge && next.charge.fanCharge)
          };
        }
      }
      // Always materialize slice artifact when sports rota ran (even if no p-slayer slot today)
      try {
        const slice = buildPSlayerSlice(cycle);
        writePSlayerSlice(cycle, slice);
      } catch (_) { /* non-fatal */ }
      if (!pslayerEnrich.enriched) {
        pslayerEnrich.reason = 'no p-slayer assignment in rota (before=' + before.join(',') + ')';
      } else {
        console.error('[fanout] P SLAYER FAN-HEAT — ' + pslayerEnrich.reason);
      }
    } catch (e) {
      pslayerEnrich = { enriched: false, reason: 'error: ' + e.message };
      console.error('[fanout] pslayer slice enrich skipped: ' + e.message);
    }
  }

  // grok pipeline.52: enrich Anthony analytic sports seat with board pulse.
  let anthonyEnrich = { enriched: false, reason: 'none' };
  if (cycle != null && !BEAT_BUILDERS['anthony-raines']) {   // pipeline.111: his own live record (BEAT_BUILDERS) replaces the scored pick
    try {
      const {
        enrichAssignment: enrichAnthony,
        buildAnthonySlice,
        writeAnthonySlice
      } = require(path.join(__dirname, 'buildAnthonySlice'));
      for (let i = 0; i < assignments.length; i++) {
        const next = enrichAnthony(assignments[i], cycle);
        if (next && next.anthonySlice) {
          assignments[i] = next;
          anthonyEnrich = {
            enriched: true,
            reason: 'pulse=' + (next.pulse && next.pulse.className) +
              ' score=' + (next.pulse && next.pulse.score) +
              ' foil=' + (next.pulse && next.pulse.foilNumber)
          };
        }
      }
      try {
        const slice = buildAnthonySlice(cycle);
        writeAnthonySlice(cycle, slice);
      } catch (_) { /* non-fatal */ }
      if (!anthonyEnrich.enriched) {
        anthonyEnrich.reason = 'no anthony-raines assignment in rota';
      } else {
        console.error('[fanout] ANTHONY ANALYTIC — ' + anthonyEnrich.reason);
      }
    } catch (e) {
      anthonyEnrich = { enriched: false, reason: 'error: ' + e.message };
      console.error('[fanout] anthony slice enrich skipped: ' + e.message);
    }
  }

  // grok pipeline.52: enrich Hal historian sports seat with archive pulse.
  let halEnrich = { enriched: false, reason: 'none' };
  if (cycle != null && !BEAT_BUILDERS['hal-richmond']) {   // pipeline.118 fix 2: his own live record (BEAT_BUILDERS) replaces the scored pick
    try {
      const {
        enrichAssignment: enrichHal,
        buildHalSlice,
        writeHalSlice
      } = require(path.join(__dirname, 'buildHalSlice'));
      for (let i = 0; i < assignments.length; i++) {
        const next = enrichHal(assignments[i], cycle);
        if (next && next.halSlice) {
          assignments[i] = next;
          halEnrich = {
            enriched: true,
            reason: 'pulse=' + (next.pulse && next.pulse.className) +
              ' score=' + (next.pulse && next.pulse.score) +
              ' close=' + (next.pulse && next.pulse.closingNote)
          };
        }
      }
      try {
        const slice = buildHalSlice(cycle);
        writeHalSlice(cycle, slice);
      } catch (_) { /* non-fatal */ }
      if (!halEnrich.enriched) {
        halEnrich.reason = 'no hal-richmond assignment in rota';
      } else {
        console.error('[fanout] HAL ARCHIVE — ' + halEnrich.reason);
      }
    } catch (e) {
      halEnrich = { enriched: false, reason: 'error: ' + e.message };
      console.error('[fanout] hal slice enrich skipped: ' + e.message);
    }
  }

  // grok pipeline.52: enrich business desk with economic / storefront pack.
  let economicEnrich = { enriched: false, reason: 'none' };
  if (cycle != null) {
    try {
      // pipeline.68 Task 2/3: the beat slice from the dump for the business
      // desk and the food variant for Mason Ortega. A missing or stale dump
      // throws out of the fanout — the rota is not staged on nothing.
      const {
        enrichAssignment: enrichEconomic,
        isBusinessDesk
      } = require(path.join(__dirname, 'buildEconomicSlice'));
      const seats = [];
      const dropped = [];
      for (let i = assignments.length - 1; i >= 0; i--) {
        // pipeline.111 (builder 2026-11-22): Mason draws his own food record (BEAT_BUILDERS), not the food variant.
        if (!isBusinessDesk(assignments[i]) || BEAT_BUILDERS[assignments[i].persona]) continue;   // a seat with its own record skips the economic slice
        try {
          const next = enrichEconomic(assignments[i], cycle);
          if (next && next.economicSlice) {
            assignments[i] = next;
            seats.push((next.persona || next.name || next.popid) + '/' + next.economicVariant + ':' + (next.pulse && next.pulse.hood));
          }
        } catch (e) {
          // Seat-scoped: this seat is not staged on nothing; every other desk runs.
          const who = assignments[i].persona || assignments[i].name || assignments[i].popid;
          console.error('[fanout] SEAT DROPPED ' + who + ' — economic slice: ' + e.message);
          dropped.push(who + ': ' + e.message);
          assignments.splice(i, 1);
        }
      }
      economicEnrich = seats.length
        ? { enriched: true, reason: 'seats=' + seats.length + ' ' + seats.join(', '), dropped }
        : { enriched: false, reason: dropped.length ? 'dropped: ' + dropped.join('; ') : 'no business desk or Mason assignment in rota', dropped };
      if (economicEnrich.enriched) console.error('[fanout] BEAT SLICE (economic/food) — ' + economicEnrich.reason);
    } catch (e) {
      economicEnrich = { enriched: false, reason: 'error: ' + e.message };
      console.error('[fanout] economic slice enrich skipped: ' + e.message);
    }
  }

  // pipeline.68 Task 4: one beat slice per journalist, from the beat dump. A
  // builder that throws (missing/stale dump) drops THAT seat with a loud log;
  // the rest of the rota is untouched.
  let beatEnrich = { enriched: false, reason: 'none', seats: [], dropped: [] };
  // pipeline.111 (builder 2026-11-24: "just read the sheets live"): the morning's copy of the sports feed, read before
  // the seats' records are built; a failed read keeps yesterday's copy and says so.
  try {
    const fl = await Promise.race([require('./sportsFeedLive').refresh(),
      new Promise((_, no) => setTimeout(() => no(new Error('no answer from Sheets in 60 s')), 60000).unref())]);   // agy step 2 #7: a stalled read never holds the rota
    console.error('[fanout] sports feed live: ' + fl.rows.length + ' public rows');
  }
  catch (e) { console.error('[fanout] sports feed live read failed — the last copy stands: ' + e.message); }
  if (cycle != null) beatEnrich = enrichBeatSeats(assignments, cycle, priorBeatRefs(cycle, date));

  // grok pipeline.52: enrich culture evening consumers with evening-life pack.
  let eveningEnrich = { enriched: false, reason: 'none', seats: [] };
  if (cycle != null) {
    try {
      const {
        enrichAssignment: enrichEvening,
        buildEveningSlice,
        writeEveningSlice,
        isEveningConsumer
      } = require(path.join(__dirname, 'buildEveningSlice'));
      const { isFoodSeat: isMason } = require(path.join(__dirname, 'buildEconomicSlice'));
      for (let i = 0; i < assignments.length; i++) {
        if (!isEveningConsumer(assignments[i])) continue;
        if (isMason(assignments[i])) continue; // Mason draws the food slice (pipeline.68 Task 3)
        if (assignments[i].beatSlice) continue; // Graye draws the faith slice (pipeline.68 Task 4)
        if (BEAT_BUILDERS[assignments[i].persona]) continue; // a seat with its own record never takes the evening pack, even on an empty day (agy 2026-11-23 #4)
        const next = enrichEvening(assignments[i], cycle);
        if (next && next.eveningSlice) {
          assignments[i] = next;
          eveningEnrich.enriched = true;
          eveningEnrich.seats.push({
            persona: next.persona || next.popid,
            bag: next.bag,
            pulse: next.pulse && next.pulse.className,
            score: next.pulse && next.pulse.score
          });
        }
      }
      try {
        const slice = buildEveningSlice(cycle);
        writeEveningSlice(cycle, slice);
      } catch (_) { /* non-fatal */ }
      if (!eveningEnrich.enriched) {
        eveningEnrich.reason = 'no evening-consumer assignment in rota';
      } else {
        eveningEnrich.reason = 'seats=' + eveningEnrich.seats.length;
        console.error('[fanout] EVENING LIFE — ' + eveningEnrich.reason +
          ' ' + eveningEnrich.seats.map(s => s.persona + '/' + s.bag + ':' + s.pulse).join(', '));
      }
    } catch (e) {
      eveningEnrich = { enriched: false, reason: 'error: ' + e.message, seats: [] };
      console.error('[fanout] evening slice enrich skipped: ' + e.message);
    }
  }

  // pipeline.52 Task 6: one shared civic substrate, then a named solo-seat
  // packet for Carmen, Luis, Trevor, Lila, Noah, or Angela. Rachel remains on
  // her completed standalone safety slice.
  let civicDomainEnrich = { enriched: false, reason: 'none', seats: [] };
  if (cycle != null) {
    try {
      const {
        enrichAssignment: enrichCivicDomain,
        buildCivicDomainSlice,
        writeCivicDomainSlice,
        isCivicDomainPersona
      } = require(path.join(__dirname, 'buildCivicDomainSlice'));
      for (let i = 0; i < assignments.length; i++) {
        if (!isCivicDomainPersona(assignments[i])) continue;
        if (assignments[i].beatSlice) continue; // tab-backed seats carry their own slice (pipeline.68 Task 4)
        const next = enrichCivicDomain(assignments[i], cycle);
        if (next && next.civicDomainSlice) {
          assignments[i] = next;
          civicDomainEnrich.enriched = true;
          civicDomainEnrich.seats.push({
            persona: next.persona,
            domain: next.pulse && next.pulse.className,
            label: next.pulse && next.pulse.label
          });
        }
      }
      // Materialize once per cycle even when no eligible civic seat made today's rota.
      try {
        const slice = buildCivicDomainSlice(cycle);
        writeCivicDomainSlice(cycle, slice);
      } catch (_) { /* non-fatal */ }
      if (!civicDomainEnrich.enriched) {
        civicDomainEnrich.reason = 'no civic-domain persona assignment in rota';
      } else {
        civicDomainEnrich.reason = 'seats=' + civicDomainEnrich.seats.length;
        console.error('[fanout] CIVIC DOMAIN — ' + civicDomainEnrich.reason + ' ' +
          civicDomainEnrich.seats.map(seat => seat.persona + '/' + seat.domain).join(', '));
      }
    } catch (e) {
      civicDomainEnrich = { enriched: false, reason: 'error: ' + e.message, seats: [] };
      console.error('[fanout] civic-domain slice enrich skipped: ' + e.message);
    }
  }

  const packageGate = applyWakePackageGate(assignments, approachMap);
  assignments.splice(0, assignments.length, ...packageGate.assignments);
  // Shortfalls are grid seats that did not land (missing package / roster row / dropped by a slice).
  const packageShortfalls = gridSeats.filter(persona => !assignments.some(a => a.persona === persona))
    .map(persona => ({ desk: persona, wanted: 1, got: 0 }));
  const seedless = assignments.filter(a => !a.story).length;
  return { date, cycle, quotas: { grid: gridSeats, weekday: weekdayOf(date) }, assignments, shortfalls: packageShortfalls,
    rotationShortfalls: shortfalls,
    rosterAbsent,                        // seats dropped for the day: package active, reporter not on the byline tab
    seedless, signalMissing: !signal,   // loud in the file too — the 06:00 digest and any reader sees a seedless day
    packageGate: {
      policy: packageGate.policy,
      pinned: packageGate.pinned,
      skipped: packageGate.skipped,
      activeAssignments: assignments.map(a => ({ name: a.name, persona: a.persona, wakePackage: a.wakePackage })),
    },
    stinkForce,
    pslayerEnrich,
    anthonyEnrich,
    halEnrich,
    economicEnrich,
    beatEnrich,
    eveningEnrich,
    civicDomainEnrich,
    builtAt: new Date().toISOString() };
}

function fanoutPath(date) { return path.join(COMPARE, 'fanout-' + date + '.json'); }

function loadFanout(date) {
  try { return JSON.parse(fs.readFileSync(fanoutPath(date), 'utf8')); } catch (_) { return null; }
}

async function writeFanout(date, force) {
  const p = fanoutPath(date);
  if (fs.existsSync(p) && !force) return JSON.parse(fs.readFileSync(p, 'utf8'));   // idempotent: today's file stands
  const fanout = await buildFanout(date);
  fs.mkdirSync(COMPARE, { recursive: true });
  fs.writeFileSync(p, JSON.stringify(fanout, null, 2));
  return fanout;
}

if (require.main === module) {
  const date = arg('--date', require('./centralDate').centralDate());   // Central date, the crontab's clock — not UTC
  const force = process.argv.includes('--force');
  writeFanout(date, force)
    .then(f => {
      console.log('fanout ' + f.date + ' — ' + f.assignments.length + ' assignments' +
        (f.shortfalls && f.shortfalls.length ? ' (SHORTFALL: ' + f.shortfalls.map(s => s.desk + ' ' + s.got + '/' + s.wanted).join(', ') + ')' : ''));
      for (const a of f.assignments) {
        console.log('  ' + a.desk.padEnd(9) + a.name.padEnd(18) + (a.popid || '-').padEnd(11) + a.beatDomain + (a.persona ? '  [persona: ' + a.persona + ']' : ''));
        if (a.story) console.log('           assigned: ' + String(a.story.angle || a.story.label || a.story.ref).slice(0, 110));
      }
      console.log('→ ' + path.relative(ROOT, fanoutPath(f.date)));
    })
    .catch(e => { console.error('fanout failed: ' + e.message); process.exit(1); });
}

module.exports = { buildFanout, enrichBeatSeats, writeFanout, loadFanout, usageHistory, stagedTally, bylinePreference,
  assignedStoryRefs, priorBeatKey, priorBeatRefs, staleBeatRef, laneSeeds, storyFromSeed, approachFor, applyStinkForce, loadFirebrandPersona,
  applyWakePackageGate, activeRotaCandidates, boundDailyAssignments, DAILY_QUOTAS, WEEK_GRID, gridSeatsFor };
