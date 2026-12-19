#!/usr/bin/env node
/**
 * Single-Desk Headless Run (chain) — scripts/cron-desk-run.js
 *
 * Task 4 of docs/plans/2026-07-20-headless-newsroom-pipeline.md. The atomic unit
 * of the continuous newsroom: ONE journalist wakes, writes, is canon-gated, and
 * the result is routed. Chains the two proven pieces:
 *   1. cron-desk-writer.js  (writer-worker; model per desk-model-map.json)
 *   2. cron-rhea-gate.js    (independent headless Rhea canon/fact gate)
 * then routes: pass -> output/cron-compare/published/ ; flagged -> .../flagged/.
 *
 * This is glue over verified scripts — no model logic of its own. In Phase 2 a
 * per-wake cron calls this per active journalist; "published" articles then
 * ingest to canon (ingest mechanism = open question in the plan).
 *
 * Usage:
 *   node scripts/cron-desk-run.js --desk sports
 *   node scripts/cron-desk-run.js --desk business --gate-model haiku
 *   node scripts/cron-desk-run.js --wake --desk civic [--no-gate] [--persona freelance-firebrand]
 *
 * Phase 2.3 three-wake cadence (2026-07-24) — one stage per cron call:
 *   node scripts/cron-desk-run.js --stage=angle  --desk civic --persona freelance-firebrand
 *   node scripts/cron-desk-run.js --stage=report --desk civic --persona freelance-firebrand
 *   node scripts/cron-desk-run.js --stage=write  --desk civic --persona freelance-firebrand [--no-gate]
 * Stages hand off via output/cron-compare/<stem>.angle.json / .packet.json;
 * write requires both (no angle/packet, no filing on stale data).
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const ASK_ARGV_MAX = 100 * 1024;   // under the kernel's 128 KiB single-argument cap, with room for the rest of argv
const articleContamination = require('./articleContamination');
const sentBack = require('../lib/sentBack');   // pipeline.114: a flagged piece goes back to its writer
const { centralDate } = require('./centralDate');   // the newsroom's day is the Central date the crontab runs on, not the UTC date

const ROOT = path.join(__dirname, '..');
// Test shell (scripts/testReporterWrite.sh, builder 2026-11-10: "make a test
// shell"): GODWORLD_TEST_COMPARE_DIR points the whole run at a scratch copy, so
// one reporter's write can be run and read without touching the live folder,
// the sheet or the reporter's page.
const TEST_SHELL = process.env.GODWORLD_TEST_COMPARE_DIR || null;
const COMPARE = TEST_SHELL || path.join(ROOT, 'output', 'cron-compare');
// Test shell only (pipeline.111): GODWORLD_TEST_ANGLE=free-rows|free-week runs the morning stage with nothing
// assigned (livedExperiencePacket buildFreeAnglePacket). Read only with the test folder set, so a scheduled
// run can never take it.
const TEST_ANGLE = TEST_SHELL ? (process.env.GODWORLD_TEST_ANGLE || null) : null;
if (TEST_ANGLE && !['free-rows', 'free-week'].includes(TEST_ANGLE)) {
  throw new Error('GODWORLD_TEST_ANGLE must be free-rows or free-week');
}
// Test shell only (infrastructure.21 Tasks 5 / 9, the class trials): GODWORLD_TEST_MODELS='{"write":"org/model"}' (or
// "angle") runs the seat's package on another model for that stage. Read only with the test folder set, so a scheduled
// run can never take it; a stage outside the package's model stages or a model without an org/ prefix throws.
const TEST_MODELS = (() => {
  const raw = TEST_SHELL ? process.env.GODWORLD_TEST_MODELS : null;
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  for (const [stage, model] of Object.entries(parsed)) {
    if (!['angle', 'write'].includes(stage)) throw new Error('GODWORLD_TEST_MODELS: no model stage ' + stage);
    if (!/^[a-z0-9-]+\/[A-Za-z0-9._:-]+$/.test(String(model))) throw new Error('GODWORLD_TEST_MODELS: bad model ' + model);
  }
  return parsed;
})();
function withTestModels(pkg) {
  if (!TEST_MODELS || !pkg) return pkg;
  const models = Object.assign({}, pkg.models);
  for (const [stage, model] of Object.entries(TEST_MODELS)) models[stage] = { provider: 'openrouter', model };
  return Object.assign({}, pkg, { models });
}
const PUBLISHED = path.join(COMPARE, 'published');
const FLAGGED = path.join(COMPARE, 'flagged');
const STAGED = path.join(COMPARE, 'staged');   // Phase 2 probation wall (S332): M–F articles stage here, NOT canon-ingested
const STAGED_PACKETS = path.join(COMPARE, 'staged-packets');   // pipeline.78: per-filing write Packet
const SAMPLES = path.join(COMPARE, 'samples');
// pipeline.68 Task 4 — one beat slice per journalist, built from the beat dump
// (scripts/dumpBeatTabs.js). Each builder fails loud on a missing or stale dump;
// that failure is scoped to the one seat's wake, never the run.
const BEAT_BUILDERS = {
  'trevor-shimizu': 'buildTransitSlice',
  'lila-mezran': 'buildHealthSlice',
  'angela-reyes': 'buildSchoolsSlice',
  'noah-tan': 'buildEnvironmentSlice',
  'elliot-graye': 'buildFaithSlice',
  'rachel-torres': 'buildSafetySlice',
  'kai-marston': 'buildArtsSlice',
  'mason-ortega': 'buildFoodSlice',   // pipeline.111 (builder 2026-11-22): his own record, off the business desk's food variant
  'business-desk': 'buildEconomySlice',   // pipeline.111 (builder 2026-11-22): Jordan's own economy record
  'carmen-delaine': 'buildCivicSlice',   // pipeline.111 (builder 2026-11-23): her own civic record, off the civic-domain pick
  'luis-navarro': 'buildInvestigationsSlice',   // pipeline.111 (builder 2026-11-24): his own record, off the anomaly pick
  'farrah-del-rio': 'buildOpinionSlice',
  'p-slayer': 'buildPSlayerRecord',   // pipeline.111 (builder 2026-11-25): the A's and the Oaks, read live; off buildPSlayerSlice's scored pick
  'hal-richmond': 'buildHalRecord',   // pipeline.118 fix 2 (builder 2026-11-28): the A's on the sports feed, read live; off buildHalSlice's scored pick
  'anthony-raines': 'buildAnthonyRecord',   // pipeline.111 (builder 2026-11-24): the A's on the sports feed, read live; off buildAnthonySlice's scored pick   // pipeline.111 (builder 2026-11-24): the opinion column's week
  'freelance-firebrand': 'buildJaxRecordSlice',   // pipeline.111 (builder 2026-11-24): Jax's record, off the scored stink pick (buildJaxSlice kept for pipeline.115)
  'sharon-okafor': 'buildLifestyleSlice',
  'maria-keen': 'buildNeighborhoodSlice',
  'selena-grant': 'buildSelenaRecord',   // pipeline.126 (2026-12-15): her seat from Anthony's mold; the Oaks, read live
  'talia-finch': 'buildTaliaRecord',   // pipeline.111 (builder 2026-11-25): the Oaks, read live; off buildOaksGroundSlice's mood-word pick
  'simon-leary': 'buildSimonRecord',   // pipeline.126 Task 5 (builder 2026-12-19): the A's and the Oaks, read live; off buildSimonSlice's scored pick
  'celeste-tran': 'buildTrendsSlice',
  'elliot-marbury': 'buildMarburySlice',
  'tamsin-pruitt': 'buildLivesSlice',   // pipeline.73 Lives — daily, Mon–Fri grid
  'ines-sorensen': 'buildVoicesSlice'   // pipeline.73 Voices — Wed–Fri grid + own Sat/Sun crons
};
const BEAT_NAME_RE = /hal\s*richmond|p\.?\s*slayer|anthony\s*raines|jax\s*caldera|carmen\s*delaine|luis\s*navarro|farrah\s*del\s*rio|elliot\s*marbury|trevor\s*shimizu|lila\s*mezran|angela\s*reyes|noah\s*tan|elliot\s*graye|rachel\s*torres|kai\s*marston|sharon\s*okafor|maria\s*keen|selena\s*grant|talia\s*finch|celeste\s*tran|tamsin\s*pruitt|ines\s*sorensen/i;
function beatSlugForName(name) {
  const n = String(name || '');
  if (/hal\s*richmond/i.test(n)) return 'hal-richmond';
  if (/p\.?\s*slayer/i.test(n)) return 'p-slayer';
  if (/anthony\s*raines/i.test(n)) return 'anthony-raines';
  if (/jax\s*caldera/i.test(n)) return 'freelance-firebrand';
  if (/carmen\s*delaine/i.test(n)) return 'carmen-delaine';
  if (/luis\s*navarro/i.test(n)) return 'luis-navarro';
  if (/farrah\s*del\s*rio/i.test(n)) return 'farrah-del-rio';
  if (/elliot\s*marbury/i.test(n)) return 'elliot-marbury';
  if (/trevor\s*shimizu/i.test(n)) return 'trevor-shimizu';
  if (/lila\s*mezran/i.test(n)) return 'lila-mezran';
  if (/angela\s*reyes/i.test(n)) return 'angela-reyes';
  if (/noah\s*tan/i.test(n)) return 'noah-tan';
  if (/elliot\s*graye/i.test(n)) return 'elliot-graye';
  if (/rachel\s*torres/i.test(n)) return 'rachel-torres';
  if (/kai\s*marston/i.test(n)) return 'kai-marston';
  if (/sharon\s*okafor/i.test(n)) return 'sharon-okafor';
  if (/maria\s*keen/i.test(n)) return 'maria-keen';
  if (/selena\s*grant/i.test(n)) return 'selena-grant';
  if (/talia\s*finch/i.test(n)) return 'talia-finch';
  if (/celeste\s*tran/i.test(n)) return 'celeste-tran';
  if (/tamsin\s*pruitt/i.test(n)) return 'tamsin-pruitt';
  if (/ines\s*sorensen/i.test(n)) return 'ines-sorensen';
  return null;
} // --no-gate ungated review samples (S332): never canon

function exactRheaProof(rhea, articleText, manifestId) {
  const articleSha256 = crypto.createHash('sha256').update(articleText).digest('hex');
  if (!rhea || rhea.pass !== true) return { ok: false, articleSha256, reason: 'Rhea did not pass' };
  if (!rhea.draftSha256 || rhea.draftSha256 !== articleSha256) {
    return { ok: false, articleSha256, reason: 'Rhea verdict hash does not match Article' };
  }
  // codex pipeline.76 #3: a writer-tools run amends the manifest; the pass must be for THIS one.
  if (manifestId && !(rhea.reviewProfile && rhea.reviewProfile.manifestId === manifestId)) {
    return { ok: false, articleSha256, reason: 'Rhea verdict manifest does not match the Packet' };
  }
  return { ok: true, articleSha256 };
}

function stagedRheaProof(rhea, articleSha256, verdictPath) {
  return {
    pass: true,
    model: rhea.model || null,
    manifestId: rhea.reviewProfile && rhea.reviewProfile.manifestId || null,
    draftSha256: articleSha256,
    verdict: path.relative(ROOT, verdictPath),
    ranAt: rhea.ranAt || null,
    // pipeline.79 (builder 2026-10-15): the grade travels with the filing — Saturday ranks on it,
    // and the root verdict a rerun overwrites can't speak for an earlier filing.
    ...(rhea.contractScore && Number.isInteger(rhea.contractScore.score) ? { contractScore: rhea.contractScore } : {})
  };
}

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));   // also accept --flag=value (2026-07-24: a missed parse silently ran the wrong mode)
  return eq ? eq.slice(flag.length + 1) : def;
}
const DESK = arg('--desk', 'sports');
const GATE_MODEL = arg('--gate-model', 'sonnet');   // authoritative gate; 'haiku' to cost-test
// --gate-backend (2026-07-25): 'claude' (claude -p tool harness) or 'api' (raw
// OpenRouter, deterministic pre-checks + injected context). API gate model must
// be a different family than the writer — enforced fail-loud inside the gate.
const GATE_BACKEND = arg('--gate-backend', 'claude');
const GATE_API_MODEL = arg('--gate-api-model', 'google/gemini-3.7-flash');
// --no-gate (S332): skip the Rhea gate for SAMPLE generation only. The gate runs
// on `claude -p` (Claude Code / subscription), so it cannot run while Mike's
// subscription usage is depleted; the writer + quotes run on raw API keys. Ungated
// output is NOT canon — it routes to samples/ marked ungated, for review only.
const NO_GATE = process.argv.includes('--no-gate');
const DRY_RUN = process.argv.includes('--dry-run');
// --regate: re-run W3's gate and everything after it on the draft and W3 state already on disk —
// no writer call, no rebuilt Packet (C111 Carmen, after the invented-voice wall was trued to the
// S515 ruling). Requires --only, so it touches one seat.
const REGATE = process.argv.includes('--regate');
// Submission budget (headless plan "What's left" #2, S339): hard weekly ceiling
// on gate-cleared (staged) articles per cycle-week — the ~20–28/wk cost envelope.
// At the cap a write wake exits BEFORE any writer spend. --no-gate samples are
// exempt (they never stage). Override: --budget-cap N or NEWSROOM_WEEKLY_CAP env.
const WEEKLY_CAP = parseInt(arg('--budget-cap', process.env.NEWSROOM_WEEKLY_CAP || '40'), 10);
// --persona (S332 firebrand lane, plumbed 2026-07-24): run an authored reporter's
// adversarial stance instead of the desk skill. Forwarded to cron-desk-writer.js;
// also keys the draft/artifact filenames so persona runs never overwrite desk runs.
const PERSONA = arg('--persona', null);
const OUT_TAG = (PERSONA ? PERSONA + '_' : '');
// --stage (Phase 2.3, 2026-07-24): run ONE stage of the three-wake cadence
// (angle -> report -> write) instead of the full chain. Stages hand off via
// output/cron-compare/<stem>.angle.json / .packet.json artifacts.
const STAGE = arg('--stage', null);   // 'angle' | 'report' | 'write'
// Test shell only (scripts/testReporterDay.sh): one saved fanout assignment handed to a single stage,
// so angle -> report -> write run for one seat with the seat context the fanout gives it.
const TEST_ASSIGNMENT_FILE = arg('--test-assignment', null);
// pipeline.54 / ADR-0017. An explicit flag remains a samples-only evaluation
// override. Live scheduled fanout gets its Packet contract and models from the
// journalist's active wake package instead; no package means no scheduled wake.
const PACKET_CONTRACT_FLAG = arg('--packet-contract', null);
// Task 17 fixed-Packet model comparison. This override is deliberately narrower
// than the package registry: it can run only an isolated, ungated W1 evaluation
// with a unique artifact tag. It cannot alter a scheduled route or stage output.
const ANGLE_MODEL_OVERRIDE = arg('--angle-model', null);
const EVALUATION_TAG = arg('--evaluation-tag', null);
const EVALUATE_PACKAGE = arg('--evaluate-package', null);
// pipeline.89 cut 3: calls a seat with no tools of its own gets for canon_recall alone (the C113 test used 6).
const RECALL_ONLY_CALLS = 4;
const wakePackages = require('./newsroomWakePackages');
const sourcingModes = require('./newsroomSourcing');
const interviewContract = require('./newsroomInterviewContract');
let ACTIVE_WAKE_PACKAGE = null;
let SEAT_FILE = null;     // pipeline.111 — set per wake by activateWakeContext
let FREE_ANGLE = null;    // the seat picks its own story: test shell's free variants, or a seat-file seat
let PACKET_CONTRACT = null;
let PACKET_ACTIVE = false;
let livedPacket = require('./livedExperiencePacket');

function activateWakeContext(assign, personaSlug) {
  const packageAssignment = assign || (personaSlug ? { persona: personaSlug } : null);
  if (EVALUATE_PACKAGE) {
    const all = wakePackages.loadPackages();
    const candidate = all[EVALUATE_PACKAGE];
    if (!candidate) throw new Error('evaluation package not found: ' + EVALUATE_PACKAGE);
    if (packageAssignment && packageAssignment.persona && packageAssignment.persona !== candidate.persona) {
      throw new Error('evaluation package/persona mismatch');
    }
    ACTIVE_WAKE_PACKAGE = candidate;
  } else {
    ACTIVE_WAKE_PACKAGE = wakePackages.packageForAssignment(packageAssignment);
  }
  if (TEST_MODELS && ACTIVE_WAKE_PACKAGE) {
    ACTIVE_WAKE_PACKAGE = withTestModels(ACTIVE_WAKE_PACKAGE);
    console.error('[test-shell] package models: ' + JSON.stringify(TEST_MODELS));
  }
  PACKET_CONTRACT = PACKET_CONTRACT_FLAG ||
    (ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.packetContract) || null;
  // pipeline.111 (builder 2026-11-21): a seat with a seat file wakes as the reporter — its own pick off its own
  // record, its seat file as who it is, its job and its tools at every stage. Test shell: the file the caller names.
  SEAT_FILE = (TEST_SHELL && process.env.GODWORLD_TEST_PROMPT === 'seat' && process.env.GODWORLD_TEST_SEAT_BOOT) ||
    (ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatFile ? path.join(ROOT, ACTIVE_WAKE_PACKAGE.seatFile) : null);
  FREE_ANGLE = TEST_ANGLE || (SEAT_FILE ? 'free-rows' : null);
  PACKET_ACTIVE = PACKET_CONTRACT === 'v1' || PACKET_CONTRACT === 'v2';
  livedPacket = PACKET_CONTRACT === 'v2'
    ? require('./livedExperiencePacketV2')
    : require('./livedExperiencePacket');
  return {
    wakePackage: ACTIVE_WAKE_PACKAGE,
    packetContract: PACKET_CONTRACT,
    packetActive: PACKET_ACTIVE,
    livedPacket,
  };
}
// --fanout (Mike-direct 2026-07-25): run the stage for every PACKAGE-ELIGIBLE
// assignment in today's rotation file. ADR-0017 forbids a legacy generic
// fallback for unupgraded journalists.
const FANOUT = process.argv.includes('--fanout');

// Persona registry (Phase 2.3): personas are real ledger citizens (Jax = POP-00799),
// so a persona run's byline + author-side self-record come from this map, not the
// desk roster. Fail-loud on an unmapped persona. slug defaults to the CLI --persona.
function personaInfo(slug) {
  const s = slug === undefined ? PERSONA : slug;
  if (!s) return null;
  const map = JSON.parse(fs.readFileSync(path.join(__dirname, 'persona-map.json'), 'utf8'));
  const p = map[s];
  if (!p) throw new Error('persona "' + s + '" not found in scripts/persona-map.json');
  return p;
}

const log = (...a) => console.log('[run]', new Date().toISOString(), ...a);

// engine.81 (S336): delegates to lib/getCurrentCycle — ONE cycle source, with
// the base_context divergence guard. noArgv: this cron parses its own flags.
const getCurrentCycle = require('../lib/getCurrentCycle');
function detectCycle() {
  const c = getCurrentCycle({ soft: true, noArgv: true });
  return c === null ? 'current' : String(c);
}
function deskRoute(desk, persona) {
  const m = JSON.parse(fs.readFileSync(path.join(__dirname, 'desk-model-map.json'), 'utf8'));
  // Persona key wins (freelance-firebrand heat model) — do not inherit civic DeepSeek.
  if (persona && m[persona]) return m[persona];
  return m[desk] || m._default;
}
// infrastructure.21 Task 11 (ruled 2026-12-14): the stages this seat's package sends to the Anthropic API (its Sonnet seats).
function stageOnCredit(stage) {
  return !!(ACTIVE_WAKE_PACKAGE && Array.isArray(ACTIVE_WAKE_PACKAGE.anthropicDirect) && ACTIVE_WAKE_PACKAGE.anthropicDirect.includes(stage));
}
function stageRoute(desk, persona, stage) {
  return ACTIVE_WAKE_PACKAGE
    ? wakePackages.routeFor(ACTIVE_WAKE_PACKAGE, stage)
    : deskRoute(desk, persona);
}
const slug = m => m.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
function readJson(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; } }
// pipeline.87 (rb 2026-10-25): a stage artifact must be UNSPENT. The stem carries the Cycle, not the
// day, so when a multi-day seat's angle fails (Ines Sun 10-25: three llama runs, none a plan) the next
// stage found Saturday's angle.json under the same stem and would have filed a second piece on a plan
// that had already produced a staged filing. Age is the wrong test (agy HOLD #1: the Saturday 12:00
// sweep legitimately retries a Friday seat 22h+ later): the test is whether a STAGED filing for this
// stem is newer than the artifact. A flagged or failed write leaves no staged file, so retries stay
// open; a plan that already filed is spent and the seat sits out loud. --regate re-gates a draft on
// disk and never consumes a plan, so it is exempt.
function requireUnspentArtifact(p, label, runStage, stem, opts) {
  if (!fs.existsSync(p)) throw new Error('no ' + label + ' artifact at ' + path.relative(ROOT, p) + ' — run --stage=' + runStage + ' first');
  const stagedDir = (opts && opts.stagedDir) || STAGED;
  const artifactMs = fs.statSync(p).mtimeMs;
  let spentBy = null;
  try {
    for (const f of fs.readdirSync(stagedDir)) {
      if (!f.startsWith(stem)) continue;
      const ms = fs.statSync(path.join(stagedDir, f)).mtimeMs;
      if (ms > artifactMs && (!spentBy || ms > spentBy.ms)) spentBy = { file: f, ms };
    }
  } catch (_) { /* no staged dir yet = nothing filed */ }
  if (spentBy) {
    throw new Error('spent ' + label + ' artifact at ' + path.relative(ROOT, p) + ' (written ' + new Date(artifactMs).toISOString() +
      ') — already filed as staged/' + spentBy.file + ' at ' + new Date(spentBy.ms).toISOString() +
      '; today\'s --stage=' + runStage + ' did not land, not filing twice on one plan');
  }
  return p;
}

function validateWakeHandoff(angle, packet, expected) {
  const want = expected || {};
  const errors = [];
  if (!angle || angle.stage !== 'angle') errors.push('angle stage missing or invalid');
  if (!packet || packet.stage !== 'report') errors.push('report stage missing or invalid');
  if (errors.length) throw new Error('invalid wake handoff: ' + errors.join('; '));

  const cycle = String(want.cycle);
  if (String(angle.cycle) !== cycle || String(packet.cycle) !== cycle) {
    errors.push('Cycle mismatch');
  }
  if (String(angle.persona || '') !== String(want.persona || '') ||
      String(packet.persona || '') !== String(want.persona || '')) {
    errors.push('persona mismatch');
  }
  if (angle.packetContract !== packet.packetContract) errors.push('Packet contract mismatch');
  if (want.anglePath && packet.angle !== want.anglePath) errors.push('angle pointer mismatch');

  const angleTime = Date.parse(angle.ranAt);
  const packetTime = Date.parse(packet.ranAt);
  if (!Number.isFinite(angleTime) || !Number.isFinite(packetTime) || packetTime <= angleTime) {
    errors.push('report packet is not newer than angle');
  }

  if (want.reporter && want.reporter.popid) {
    if (!angle.reporter || angle.reporter.popid !== want.reporter.popid ||
        !packet.reporter || packet.reporter.popid !== want.reporter.popid) {
      errors.push('reporter POPID mismatch');
    }
  }
  const angleStory = angle.assignment && angle.assignment.story;
  const packetStory = packet.assignment && packet.assignment.story;
  if (JSON.stringify(angleStory || null) !== JSON.stringify(packetStory || null)) {
    errors.push('assigned story mismatch');
  }
  if (errors.length) throw new Error('invalid wake handoff: ' + errors.join('; '));
  return true;
}

// engine.88 (S339): journalist usage→tier→fame. A gate-PASSED (staged) article
// earns its author one Citizen_Media_Usage row, UsageType 'byline-landed'.
// Phase 5 processMediaUsage_ counts it into the author's SL UsageCount next
// cycle; the existing 3/6/9 tier bars + engine.69 decay do the rest. Saturday
// edition selection adds 'byline-published' on top (ingestPublishedEntities.js).
// Idempotent on (CitizenName, UsageType, Context=stage stem) so a rerun of the
// same wake never double-counts. Row is header-mapped, robust to column order.
// A failed append NEVER blocks article routing — logged, reported in the record.
async function recordBylineUsage(cycle, byline, context) {
  if (TEST_SHELL) return { recorded: false, reason: 'test shell — no sheet write' };
  if (!byline || !byline.name) return { recorded: false, reason: 'no byline' };
  try {
    const sheets = require(path.join(ROOT, 'lib', 'sheets'));
    const data = await sheets.getRawSheetData('Citizen_Media_Usage');
    const h = data[0] || [];
    const iN = h.indexOf('CitizenName'), iT = h.indexOf('UsageType'), iC = h.indexOf('Context');
    if (iN < 0 || iT < 0) return { recorded: false, reason: 'Citizen_Media_Usage headers missing CitizenName/UsageType' };
    const { modelFreeStem } = require(path.join(ROOT, 'lib', 'mags'));
    const key = modelFreeStem(context);   // pipeline.99: rows written before the cut carry the model; both forms match
    const dup = data.slice(1).some(r =>
      String(r[iN] || '').trim() === byline.name &&
      String(r[iT] || '').trim() === 'byline-landed' &&
      (iC < 0 || modelFreeStem(String(r[iC] || '').trim()) === key));
    if (dup) return { recorded: false, reason: 'duplicate — this stem already credited' };
    const row = h.map(col => {
      switch (String(col).trim()) {
        case 'Timestamp':   return 'C' + cycle;       // sim clock, never Gregorian
        case 'Cycle':       return String(cycle);
        case 'CitizenName': return byline.name;
        case 'UsageType':   return 'byline-landed';
        case 'Context':     return key;
        case 'Reporter':    return byline.name;
        default:            return '';
      }
    });
    await sheets.appendRows('Citizen_Media_Usage', [row]);
    return { recorded: true };
  } catch (e) {
    return { recorded: false, reason: e.message };
  }
}

// ===========================================================================
// PHASE 2 — daily writer-wake chain (--wake). Assembles the six layers over the
// pieces proven in Phase 1 + W5. Additive: without --wake, main() below runs the
// original Task-4 write→gate→route unchanged.
// ===========================================================================

// desk_signal lane → Bay_Tribune_Oakland beatDomain(s) for byline selection.
// The civic lane spans the whole civic-affairs family of beats (buildBylineRoster
// classifies RoleType into these), so rotation has real depth. sports is Paulson's
// domain (excluded from the Tribune byline pool) and carries no popids anyway.
const LANE_DOMAINS = {
  civic:    ['CIVIC', 'HEALTH', 'SAFETY', 'INFRASTRUCTURE', 'EDUCATION', 'ENVIRONMENT'],
  culture:  ['CULTURE', 'COMMUNITY'],
  business: ['ECONOMIC', 'GENERAL'],
  sports:   ['SPORTS']  // 2026-08-07: real sports bylines (was empty / Paulson-exclude hangover)
};
const QUOTE_CITIZEN_CAP = 4;   // per wake — keep the DeepSeek quote pre-pass cheap

// Extract the citizenVoice --batch JSON array from stdout. The `[dotenv@…]`
// startup banner also prints to stdout with inline brackets, so a greedy
// /\[[\s\S]*\]/ grabs the banner and fails to parse. JSON.stringify(_,null,2)
// puts the array's own `[` and `]` each on their own line — the banner never
// does — so anchor on the bare-bracket lines.
function parseBatchResults(out) {
  const lines = String(out).split('\n');
  let end = -1;
  for (let i = lines.length - 1; i >= 0; i--) { if (lines[i].trim() === ']') { end = i; break; } }
  let start = -1;
  for (let i = end; i >= 0; i--) { if (lines[i].trim() === '[') { start = i; break; } }
  if (start < 0 || end <= start) return [];
  let parsed;
  try { parsed = JSON.parse(lines.slice(start, end + 1).join('\n')); } catch (_) { return []; }
  return Array.isArray(parsed) ? parsed : [];
}

function parseBatchQuotes(out) {
  return parseBatchResults(out).filter(q => q.quote && !q.fallback);
}

// Least-used-wins rotation: tally finalAssignment bylines across recent shadow logs.
function readBylineUsage() {
  const usage = {};
  let logs = [];
  try {
    logs = fs.readdirSync(path.join(ROOT, 'output'))
      .filter(f => /^byline_shadow_log_c\d+\.json$/.test(f))
      .sort().slice(-6);
  } catch (_) {}
  for (const f of logs) {
    const j = readJson(path.join(ROOT, 'output', f));
    const rows = Array.isArray(j) ? j : (j && Array.isArray(j.entries) ? j.entries : []);
    for (const r of rows) {
      const name = r && (r.finalAssignment || r.byline || r.assigned);
      if (name) usage[name] = (usage[name] || 0) + 1;
    }
  }
  return usage;
}

// Layer 1 — pick a beat-matched, eligible, POPID-linked byline, least-used first.
// S339 soft no-repeat: bylines with no staged article this cycle-week come first;
// when all have filed, degrades to least-staged + least-used (never drops the article).
async function resolveByline(desk, lane, cycle) {
  const { buildBylineRoster } = require(path.join(ROOT, 'scripts', 'engine-auditor', 'bayTribuneRoster'));
  const roster = await buildBylineRoster();
  const domains = LANE_DOMAINS[desk] || [];
  let pool = (roster.included || []).filter(j => j.popid && domains.includes(j.beatDomain));
  if (!pool.length) pool = (roster.included || []).filter(j => j.popid && j.beatDomain === 'GENERAL');
  if (!pool.length) return null;   // no eligible byline — caller handles fallback
  const usage = readBylineUsage();
  const stagedBy = require('./newsroom-fanout').stagedTally(cycle).byByline;
  pool.sort((a, b) => (stagedBy[a.name] || 0) - (stagedBy[b.name] || 0)
    || (usage[a.name] || 0) - (usage[b.name] || 0) || a.name.localeCompare(b.name));
  const pick = pool[0];
  if (stagedBy[pick.name]) log('[budget] all ' + desk + ' bylines already filed c' + cycle + ' — soft fallback: ' + pick.name + ' repeats');
  return { name: pick.name, popid: pick.popid, beatDomain: pick.beatDomain, usageCount: usage[pick.name] || 0 };
}

// S339 budget gate — call at the top of any wake that can spend writer tokens.
// Returns true when the wake should stop (cap reached). --no-gate samples never
// stage, so they don't consume budget and aren't gated.
function budgetReached(cycle) {
  if (NO_GATE) return false;
  const t = require('./newsroom-fanout').stagedTally(cycle);
  if (t.total >= WEEKLY_CAP) {
    console.log('[budget] weekly cap reached — ' + t.total + '/' + WEEKLY_CAP + ' staged for c' + cycle + '. Skipping wake, no writer spend.');
    return true;
  }
  log('[budget] ' + t.total + '/' + WEEKLY_CAP + ' staged for c' + cycle);
  return false;
}

// Interview rest-cycles (REST_CAP / interviewTally, 2026-08-01) removed by pipeline.81 S3 (builder
// 2026-10-16): "I drop any guard on a citizen being interviewed. If they are in the whatever wakes them
// wakes them." QUOTE_CITIZEN_CAP stays — it is the per-wake budget, not a guard on a citizen.

// Layer 4 — collect the affected citizens (distinct POPIDs, capped) and their
// reaction ask. Task 2.5.4: the assigned story's citizens fill the pool FIRST —
// they are the engine's actual affected residents for this angle — with the
// lane's popids as fallback. Kills the fabricated-resident class at the root.
// pipeline.89 — the Voices seat picks from a roster; her angle's targets are the citizens in play.
function isVoicesSeat() {
  return !!(ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.persona === 'ines-sorensen');
}

function collectQuoteAsks(lane, persona, story, angleArt) {
  const asks = [];
  // A records seat (wake package `sourcing: "records"`) reports the record and
  // the numbers; the people belong to the seats that carry them.
  if (ACTIVE_WAKE_PACKAGE && wakePackages.sourcingFor(ACTIVE_WAKE_PACKAGE) === 'records') {
    log('records seat — no citizen interviews');
    return asks;
  }
  const seen = new Set();
  const exactPacketCandidates = ((angleArt && angleArt.inputPacket &&
    angleArt.inputPacket.exposure && angleArt.inputPacket.exposure.candidates) || [])
    .filter(c => c && /^(?:POP-|TEST-)/i.test(String(c.pop || '')));
  const slice = angleArt && (angleArt.beatSlice || angleArt.jaxSlice || angleArt.pslayerSlice ||
    angleArt.economicSlice || angleArt.safetySlice || angleArt.eveningSlice ||
    angleArt.civicDomainSlice);
  if (PACKET_ACTIVE && (!angleArt || !angleArt.sourcingPool)) {
    throw new Error('W2 requires the fixed W1 sourcing pool');
  }
  const pool = PACKET_ACTIVE ? angleArt.sourcingPool : null;
  const w1ByPop = new Map(exactPacketCandidates.map(c => [c.pop, c]));
  const filled = PACKET_ACTIVE
    ? (pool.candidates || []).filter(c => {
      const w1 = w1ByPop.get(c.pop);
      return w1 && w1.sourceKind === c.sourceKind &&
        JSON.stringify(w1.evidence) === JSON.stringify(c.evidence);
    })
    : story ? livedPacket.candidateRows(story, slice) : [];
  // pipeline.81 S3 (builder 2026-10-16): no guard on a citizen the slice names — the 2026-09-30
  // proximity exclusion is gone. An office record is a document, not a citizen, and stays out; so does
  // a ledger fill-in no slice named (livedPacket.isLedgerFillCandidate).
  const packetCandidates = new Map();
  // pipeline.121 (builder 2026-11-29: "live interview, its more entertaining that way"): a seat reporter who puts a
  // question to an official is put through to them live, as Farrah is. Carmen's three C117 questions to Webb, Okoro and
  // Carter were dropped for their office statements. The statement still rides as the record; the official answers too.
  const askedOfficials = new Set(PACKET_ACTIVE && angleArt && angleArt.freeAngle && angleArt.angleRead && angleArt.angleRead.plan &&
    Array.isArray(angleArt.angleRead.plan.targets) ? angleArt.angleRead.plan.targets.map(t => t && t.pop).filter(Boolean) : []);
  for (const c of filled) {
    if (!c || !c.pop || livedPacket.isLedgerFillCandidate(c)) continue;
    if (c.sourceKind !== 'office-record' || askedOfficials.has(c.pop)) packetCandidates.set(c.pop, c);
  }
  // pipeline.111: a free seat's own picks outside the record (written at W1, re-checked against the ledger here)
  if (PACKET_ACTIVE && angleArt && angleArt.freeAngle) {
    for (const c of angleArt.reporterPicks || []) {
      const fresh = c && livedPacket.reporterPickCandidate({ pop: c.pop, basis: c.evidence && c.evidence.basis }, angleArt && angleArt.cycle);
      if (fresh && !packetCandidates.has(fresh.pop)) packetCandidates.set(fresh.pop, fresh);
    }
  }
  const push = (pop, label) => {
    if (!pop || seen.has(pop) || asks.length >= QUOTE_CITIZEN_CAP) return;
    if (persona && persona.popid && String(pop).toUpperCase() === String(persona.popid).toUpperCase()) return;
    seen.add(pop);
    // Phase 2.3: voice the ask in the persona's register — the question's voice
    // shapes the answer's friction (the Antigravity/Jax lesson, 2026-07-24).
    const l = String(label || '').slice(0, 160);
    let askText;
    let inputPacket = null;
    let ownWake = null;   // pipeline.111: a seat-file interview wakes the citizen as their own cron (citizenVoice wakeForInterview)
    if (PACKET_ACTIVE) {
      const candidate = packetCandidates.get(pop);
      if (!candidate) throw new Error('W2 target is outside fixed sourcing pool: ' + pop);
      inputPacket = interviewContract.prepareInterviewPacket(livedPacket.buildReportPacket({
        cycle: angleArt && angleArt.cycle,
        desk: angleArt && angleArt.desk,
        reporter: persona,
        angleInput: angleArt && angleArt.inputPacket,
        anglePlan: angleArt && angleArt.angleRead && angleArt.angleRead.plan,
        story,
        candidate,
      }));
      if (SEAT_FILE) {   // pipeline.111: their own life and the reporter's own question, not the reporter's plan
        const target = ((angleArt && angleArt.angleRead && angleArt.angleRead.plan && angleArt.angleRead.plan.targets) || []).find(t => t && t.pop === pop);
        inputPacket = livedPacket.assertBase(interviewContract.ownLifeInterviewPacket(inputPacket, target && target.question), 'W2');
        ownWake = { reporter: persona && persona.name || null, question: String(target && target.question || '').trim() };
      }
      askText = livedPacket.prompt(inputPacket);
    } else {
      askText = persona
        ? 'I\'m ' + persona.name + ' — Tribune. Something smells off about "' + l + '" and I\'m not letting it go. What have you seen with your own eyes?'
        : 'The Tribune is looking into this in your part of Oakland: "' + l + '". Speak about how it touches your life.';
    }
    asks.push({ pop, ask: askText,
      ...(inputPacket ? { packetContract: livedPacket.VERSION, inputPacket, evidenceBound: true,
        interviewMode: interviewContract.isInterviewPacket(inputPacket),
        livedContextAllowed: interviewContract.hasLivedEvidence(inputPacket),
        ownLife: interviewContract.isOwnLifePacket(inputPacket),
        ...(ownWake ? { ownWake } : {}) } : {}),
      record: !NO_GATE, maxTokens: PACKET_ACTIVE ? 800 : 200 });
  };
  if (story) {
    const targetPops = PACKET_ACTIVE && angleArt && angleArt.angleRead &&
      angleArt.angleRead.plan && Array.isArray(angleArt.angleRead.plan.targets)
      ? angleArt.angleRead.plan.targets
        .map(target => target && target.pop)
        .filter(pop => {
          if (pop && !packetCandidates.has(pop)) log('WARN angle target outside the sourcing pool dropped: ' + pop);
          return pop && packetCandidates.has(pop);
        })
      : [];
    // pipeline.89: Ines's pool is the whole roster; only the citizens her angle names are asked.
    const plannedPops = (isVoicesSeat() || (angleArt && angleArt.freeAngle))   // a free pick asks only whom it named
      ? [...new Set(targetPops)]
      : [...new Set(targetPops.concat([...packetCandidates.keys()]))];
    for (const pop of plannedPops) {
      if (packetCandidates.has(pop)) push(pop, story.angle || story.label);
    }
  }
  if (!PACKET_ACTIVE) {
    for (const e of lane) {
      for (const pop of (e.popids || [])) push(pop, e.label);
      if (asks.length >= QUOTE_CITIZEN_CAP) break;
    }
  }
  return asks;
}

function runCitizenQuotePass(asks, cycle, stem) {
  if (!asks.length) {
    log('no candidate citizens in the lane this cycle — packet will be quoteless');
    return { quotes: [], interviews: [] };
  }
  const asksPath = path.join(COMPARE, stem + 'asks.json');
  fs.writeFileSync(asksPath, JSON.stringify(asks, null, 2));
  log('citizenVoice --batch ' + asks.length + ' (record=' + asks.some(a => a.record) + ')');
  const out = execFileSync('node', [path.join(ROOT, 'scripts', 'citizenVoice.js'),
    '--batch=' + asksPath, '--cycle=' + cycle], { cwd: ROOT, encoding: 'utf8', timeout: 600000 });
  let interviews = [];
  let quotes = [];
  if (PACKET_ACTIVE) {
    const inputByPop = new Map(asks.map(a => [a.pop, a.inputPacket]));
    const ownWakeByPop = new Set(asks.filter(a => a.ownWake).map(a => a.pop));
    interviews = parseBatchResults(out).map(q => {
      const inputPacket = inputByPop.get(q.pop);
      if (!q.quote || q.fallback) return { ...q, claims: null,
        ...(livedPacket.VERSION === 'LEP/2' ? { inputPacket } : {}) };
      try {
        const claims = ownWakeByPop.has(q.pop)
          ? interviewContract.ownWakeClaims(q.quote, inputPacket)   // pipeline.111: their own words, as the wake speaks
          : interviewContract.isInterviewPacket(inputPacket)
          ? interviewContract.validateInterviewOutput(q.quote, inputPacket)
          : livedPacket.validateReportOutput(q.quote, inputPacket);
        return { ...q, raw: q.quote, quote: claims.publishableQuote, claims,
          ...(livedPacket.VERSION === 'LEP/2' ? { inputPacket } : {}) };
      } catch (e) {
        return { ...q, raw: q.quote, quote: null, claims: null,
          ...(livedPacket.VERSION === 'LEP/2' ? { inputPacket } : {}),
          fallback: 'contract-invalid: ' + e.message };
      }
    });
    quotes = interviews.filter(q => q.quote && q.claims && !q.fallback);
  } else {
    quotes = parseBatchQuotes(out);
  }
  log('quotes landed: ' + quotes.length + '/' + asks.length + (quotes.length ? ' (' + quotes.map(q => q.name).join(', ') + ')' : ''));
  return { quotes, interviews };
}

function assertPublishableQuotesStrict(quotes, stage) {
  if (!Array.isArray(quotes) || !quotes.length) {
    throw new Error(stage + ': zero publishable answers — fail closed, do not open W3');
  }
}

// Builder ruling 2026-09-30: no citizen is a legal state for a story — it
// files without a quote. This used to fail the wake closed, which is what the
// bystander bench was built to dodge. The W3 manifest audit still blocks any
// quotation that no citizen gave.
function noteQuoteState(quotes, stage) {
  if (!PACKET_ACTIVE) return;
  if (!Array.isArray(quotes) || !quotes.length) log(stage + ': no citizen on the record — filing without a quote');
}

function writeCitizenArc(stem, args) {
  const quotes = (args.quotes || []).filter(q => q && q.quote && q.pop);
  if (!quotes.length) return null;
  const story = args.story || {};
  const first = quotes[0];
  const dest = path.join(COMPARE, stem + 'arc.json');
  // engine.270: a quote pass mints no storyline. It used to open a thread
  // named `hood + first quoted citizen + kind`, which tracked who was asked,
  // not what happened. The arc seed still carries the citizen's words.
  const arc = {
    status: 'arc-seed',
    cycle: String(args.cycle),
    desk: args.desk || null,
    persona: args.persona || null,
    hood: story.hood || null,
    quotes: quotes.map(q => ({
      pop: q.pop, name: q.name, quote: String(q.quote).replace(/\s+/g, ' ').trim()
    })),
    claim: String(first.quote).replace(/\s+/g, ' ').trim(),
    src: 'citizenVoice PRESS c' + args.cycle,
    ranAt: new Date().toISOString()
  };
  fs.writeFileSync(dest, JSON.stringify(arc, null, 2));
  log('citizen arc seed (' + quotes.length + ' quote(s)) → ' + path.relative(ROOT, dest));
  return dest;
}

// pipeline.41 Task 8 (live wire, S424): the citizen-loop tension register as
// WRITE-stage color for citizens already interviewed this cycle. READ-ONLY —
// never writes TENSION_FILE (resolving a tension is the citizen loop's state,
// not the newsroom's); fail-open (missing/malformed file -> no block, never
// throws); bounded to citizens already in `quotes` (inherits all existing
// interview-selection safety, no new citizen-surfacing path). Same 12-cycle
// staleness window citizenVoice.js/personaProvider.js apply on the write side.
const TENSION_FILE = path.join(ROOT, 'logs', 'citizen-tension-state.json');
const TENSION_STALE_CYCLES = 12;
function openTensionFor(pop, cycle) {
  if (!pop) return null;
  try {
    const state = JSON.parse(fs.readFileSync(TENSION_FILE, 'utf8'));
    const list = Array.isArray(state[pop]) ? state[pop] : [];
    const open = list.filter(t => t && t.status === 'open' && t.q &&
      (Number(cycle) - (Number(t.cy) || 0)) <= TENSION_STALE_CYCLES);
    if (!open.length) return null;
    open.sort((a, b) => (Number(b.cy) || 0) - (Number(a.cy) || 0));
    return open[0];
  } catch (_) { return null; }
}

// Layer 3 — compose the injected state: byline note + lane pointers + real quotes.
// This REPLACES the 40k world_summary blob as the writer's injected state.
// Task 2.5.2/2.5.3: an assigned story leads the state — the angle is the
// editor's, the words are the reporter's — and the color doctrine draws the
// wall: canon facts immutable, scene texture free.
// wallPosts: HARD-INJECTED social wiki wall lines (reporterWall) — not optional tool.
function buildLaneState(desk, cycle, lane, byline, quotes, persona, angleRead, assignment, wallBlock) {
  const L = [];
  // R3 — identity-load provenance for the state artifact: how much of each
  // citizen surface actually resolved against the ledger. Rendered as an HTML
  // comment at the tail (same stripped-before-publication class as the
  // SELF-SCORE footer) — greppable in the artifact trail, invisible in prose.
  const profileStamp = { assignment: null, lane: null, quotes: null };
  const story = assignment && assignment.story;
  if (story) {
    const brief = citizenBrief(story.citizens, story.popids);
    if (brief.total) profileStamp.assignment = brief.resolved + '/' + brief.total;
    L.push('### YOUR ASSIGNMENT (from your editor — the angle is fixed; the story is yours)');
    L.push('ANGLE: ' + (story.angle || story.label));
    if (story.hookLine) L.push('HOOK: ' + story.hookLine);
    if (brief.names.length) L.push('AFFECTED CITIZENS (real people from the record — your sources): ' + brief.names.join('; '));
    if (brief.profiles.length) {
      L.push('WHO THEY ARE (ledger record — these facts are immutable; never contradict them):');
      for (const p of brief.profiles) L.push('  - ' + p);
    }
    if (story.hood) L.push('WHERE: ' + story.hood);
    if (assignment.approach) L.push('APPROACH: ' + assignment.approach);
    if (assignment.canonFacts && assignment.canonFacts.length) {
      L.push('');
      L.push('CANON FACTS (researched wake 1 — validated against the record; cite them, never bend them):');
      for (const f of assignment.canonFacts) L.push('  - ' + f.fact + '  [' + f.ref + ']');
    }
    L.push('');
    L.push('THE WALL: facts from the record — names, ages, roles, neighborhoods, numbers, events — are');
    L.push('load-bearing and immutable. Never bend one, never invent a statistic, never import a');
    L.push('real-world person. Never print internal IDs (POP-numbers) or raw system decimals in prose.');
    L.push('Everything else is yours: the weather that day, the street sounds, what the block felt');
    L.push('like. That color is the job — invent it freely so long as it contradicts nothing.');
    L.push('');
  }
  // pipeline.68 Task 2/3: the beat slice for the business desk, and the food
  // variant for Mason Ortega. Built from the beat-tab dump; a missing or stale
  // dump throws here on purpose — no seat is staged on nothing.
  const foodSeat = !SEAT_FILE && !!(persona && persona.name && /mason\s*ortega/i.test(persona.name));   // a seat-file Mason reads his own food record (pipeline.111)
  if ((desk === 'business' && !SEAT_FILE) || foodSeat) {   // a seat-file Jordan reads his own economy record (pipeline.111)
    const { loadEconomicSlice } = require(path.join(__dirname, 'buildEconomicSlice'));
    const es = loadEconomicSlice(cycle, { foodFilter: foodSeat });
    if (es && !es.empty) {
      L.push(foodSeat
        ? '### FOOD & HOSPITALITY SLICE (kitchens as workplaces — one neighborhood from the ledger)'
        : '### BUSINESS SLICE (one neighborhood, its businesses, the people who work there)');
      L.push('WHERE: ' + es.hood);
      L.push('HOOK: ' + es.story.hookLine);
      L.push('BUSINESSES ON THE LEDGER AND WHO WORKS THERE (real — do not invent a name, a role or a place):');
      for (const a of es.prewrite.anchorFacts) L.push('  - ' + a);
      if ((es.seeds || []).length) {
        L.push('ENGINE COLOUR LINES (the engine\'s own texture for these citizens this cycle — use or ignore):');
        for (const sd of es.seeds.slice(0, 2)) for (const e of sd.citizenEvents.slice(0, 4)) L.push('  - ' + e);
      }
      L.push('THE ROOM IS YOURS: ' + (foodSeat
        ? 'the line on a Tuesday, the regulars, the walk-in, the tip jar, what the cook is worried about.'
        : 'the counter, the hiring board, the back office, what the owner is worried about.'));
      L.push('');
    }
  }
  if (persona) {
    // Stance anchor (Phase 2.3, 2026-07-24 tuning fix): the injected lane is
    // EVIDENCE, not assignments. Without this the desk framing dilutes the
    // persona's adversarial stance back into roundup.
    L.push('YOU ARE ' + persona.name.toUpperCase() + '. The material below is evidence, not assignments.');
    L.push('Find the contradiction in it and write INTO it — name who must answer, and demand');
    L.push('the answer. Never file the roundup. Anonymous scene texture you observed is yours');
    L.push('(that\'s what you saw); named people come from the storyline record and the quoted');
    L.push('citizens below.');
    if (persona.name && /jax|caldera/i.test(persona.name)) {
      L.push('HEAT: short, hot, first-person. Specific bar/street open. Lead with what does not line up.');
      L.push('Do the count in prose — no bullet inventory of numbers. Translate officialese into the street read.');
      L.push('If signals fight (decay vs recovery, money vs jobs, illness with no owner) — that fight IS the story.');
      L.push('Sign off with the tipline. Never sand the contradiction into a process status piece.');   // no handed closing (2026-11-11)
      L.push('RoleType lines are immutable — soft side-work color must not replace someone\'s career.');
      // Inject Jax stink-slice scene pack when present (buildJaxSlice).
      try {
        const { loadJaxSlice } = require(path.join(__dirname, 'buildJaxSlice'));
        const js = loadJaxSlice(cycle);
        if (js && !js.empty && js.scene) {
          L.push('');
          L.push('### JAX STINK SLICE (assignment + color room — not a Mags desk-slice)');
          if (js.contradiction) {
            L.push('CONTRADICTION A: ' + js.contradiction.a);
            L.push('CONTRADICTION B: ' + js.contradiction.b);
            L.push('FRAME: ' + js.contradiction.frame);
          }
          if (js.scene.weather) L.push('WEATHER: ' + js.scene.weather);
          if (js.scene.neighborhoodTexture) L.push('HOOD TEXTURE: ' + js.scene.neighborhoodTexture);
          if (js.scene.whoLivedIt && js.scene.whoLivedIt.length) {
            L.push('WHO LIVED IT (hood): ' + js.scene.whoLivedIt.slice(0, 5).join(' | '));
          }
          if (js.bonds && js.bonds.length) {
            L.push('BONDS: ' + js.bonds.slice(0, 6).map(b => b.aName + '↔' + b.bName + '(' + b.type + ')').join('; '));
          }
          L.push('COLOR: ' + (js.scene.colorRoom || ''));
        }
      } catch (_) { /* optional */ }
    } else if (persona.name && /p\.?\s*slayer/i.test(persona.name) && !BEAT_BUILDERS['p-slayer']) {
      L.push('HEAT: first-person I/we fan column. Gut or Oakland sensory open. Charge most of the time.');
      L.push('Friction pivot required. Metrics are foils, not Anthony analysis. Hate-the-move / I-was-wrong arc OK.');
      L.push('ONE column — not multi-voice sports-desk average.');
      // Inject fan-pulse slice when present (buildPSlayerSlice).
      try {
        const { loadPSlayerSlice } = require(path.join(__dirname, 'buildPSlayerSlice'));
        const ps = loadPSlayerSlice(cycle);
        if (ps && !ps.empty) {
          L.push('');
          L.push('### P SLAYER FAN-PULSE SLICE (charge assignment — not a Mags desk-slice, not Jax stink)');
          L.push('PULSE: ' + ps.pulse.className + ' · score ' + ps.pulse.score + ' · ' + ps.pulse.label);
          if (ps.charge) {
            L.push('BAG MODES: ' + (ps.charge.bagModes || []).map(m => m.id + ' ' + m.name).join('; '));
            L.push('FAN CHARGE: ' + ps.charge.fanCharge);
            if (ps.charge.foilNumber) L.push('FOIL NUMBER: ' + ps.charge.foilNumber);
            L.push('CENTRAL FEELING: ' + ps.charge.centralFeeling);
          }
          if (ps.friction) {
            L.push('FRICTION A: ' + ps.friction.a);
            L.push('FRICTION B: ' + ps.friction.b);
            L.push('FRAME: ' + ps.friction.frame);
          }
          if (ps.priorTakes && ps.priorTakes.length) {
            L.push('PRIOR TAKES:');
            for (const p of ps.priorTakes.slice(0, 3)) {
              L.push('  - C' + (p.cycle != null ? p.cycle : '?') + ' ' + p.headline + ' [' + p.why + ']');
            }
          }
          if (ps.prewrite && ps.prewrite.anchorFacts) {
            L.push('ANCHOR FACTS (feed only):');
            for (const a of ps.prewrite.anchorFacts.slice(0, 4)) L.push('  - ' + a);
          }
          if (ps.scene && ps.scene.colorRoom) L.push('COLOR: ' + ps.scene.colorRoom);
        }
      } catch (_) { /* optional */ }
    } else if (persona.name && /anthony\s*raines/i.test(persona.name) && !BEAT_BUILDERS['anthony-raines']) {
      L.push('STANCE: third-person analytic beat. One claim on verifiable numbers. Fit and process over bleacher heat.');
      L.push('Never invent contracts/stats. ONE piece — not multi-voice sports-desk average.');
      // grok pipeline.52: analytic pack from shared sports substrate + analysis bag.
      try {
        const { loadAnthonySlice } = require(path.join(__dirname, 'buildAnthonySlice'));
        const ant = loadAnthonySlice(cycle);
        if (ant && !ant.empty) {
          L.push('');
          L.push('### ANTHONY ANALYTIC SLICE (board assignment — not fan heat, not Hal elegy)');
          L.push('PULSE: ' + ant.pulse.className + ' · score ' + ant.pulse.score + ' · ' + ant.pulse.label);
          if (ant.bag && ant.bag.tools) {
            L.push('BAG TOOLS: ' + ant.bag.tools.map(t => t.id + ' ' + t.name).join('; '));
          }
          if (ant.bag && ant.bag.claim) L.push('CLAIM: ' + ant.bag.claim);
          if (ant.pulse.foilNumber) L.push('FOIL (feed only): ' + ant.pulse.foilNumber);
          if (ant.prewrite && ant.prewrite.lineFacts) {
            L.push('LINE FACTS (feed only):');
            for (const f of ant.prewrite.lineFacts.slice(0, 5)) L.push('  - ' + f);
          }
          if (ant.prewrite && ant.prewrite.missing) {
            L.push('MISSING (do not invent): ' + ant.prewrite.missing.slice(0, 3).join('; '));
          }
          if (ant.players && ant.players.length) {
            L.push('PLAYERS: ' + ant.players.slice(0, 6).map(p =>
              p.name + (p.popid ? ' (' + p.popid + ')' : '')).join('; '));
          }
          if (ant.scene && ant.scene.colorRoom) L.push('COLOR: ' + ant.scene.colorRoom);
        }
      } catch (_) { /* optional */ }
    } else if (persona.name && /hal\s*richmond/i.test(persona.name) && !BEAT_BUILDERS['hal-richmond']) {
      L.push('STANCE: senior historian on the Origins bar. Third-person biography, first person at most once. Present fact then the ground the man came from. Literary, not wire.');
      L.push('Numbers plain as the record prints them. ONE piece — not multi-voice sports-desk average. Never business desk.');
      // grok pipeline.52: archive pack from shared sports substrate + HAL_ARCHIVE_BAG.
      try {
        const { loadHalSlice } = require(path.join(__dirname, 'buildHalSlice'));
        const hs = loadHalSlice(cycle);
        if (hs && !hs.empty) {
          L.push('');
          L.push('### HAL ARCHIVE SLICE (historian assignment — not fan heat, not Anthony board, not business)');
          L.push('PULSE: ' + hs.pulse.className + ' · score ' + hs.pulse.score + ' · ' + hs.pulse.label);
          L.push('CLOSING NOTE: ' + hs.pulse.closingNote);
          if (hs.bag && hs.bag.modes) {
            L.push('BAG MODES: ' + hs.bag.modes.map(m => m.id + ' ' + m.name).join('; '));
          }
          if (hs.bag && hs.bag.historicalAnchor) L.push('HISTORICAL ANCHOR: ' + hs.bag.historicalAnchor);
          if (hs.prewrite && hs.prewrite.presentFacts) {
            L.push('PRESENT FACTS (feed only):');
            for (const f of hs.prewrite.presentFacts.slice(0, 4)) L.push('  - ' + f);
          }
          if (hs.pulse.foilNumber) L.push('RECEIPT (feed only): ' + hs.pulse.foilNumber);
          if (hs.priorTakes && hs.priorTakes.length) {
            L.push('PRIOR FILINGS:');
            for (const p of hs.priorTakes.slice(0, 3)) {
              L.push('  - C' + (p.cycle != null ? p.cycle : '?') + ' ' + p.headline + ' [' + p.why + ']');
            }
          }
          if (hs.players && hs.players.length) {
            L.push('PLAYERS: ' + hs.players.slice(0, 6).map(p =>
              p.name + (p.popid ? ' (' + p.popid + ')' : '')).join('; '));
          }
          if (hs.scene && hs.scene.colorRoom) L.push('COLOR: ' + hs.scene.colorRoom);
        }
      } catch (_) { /* optional */ }
    } else if (persona.name && /carmen\s*delaine/i.test(persona.name)) {
      L.push('STANCE: third-person civic ledger. Money, clocks, vote math. Accretion not press-release.');
      L.push('ONE piece — not multi-voice civic-desk average.');
    } else if (persona.name && /luis\s*navarro/i.test(persona.name)) {
      L.push('STANCE: investigation. Know/don\'t-know. Silence clocks. Fair pressure, not Jax theater.');
      L.push('ONE piece — not multi-voice civic-desk average.');
    } else if (persona.name && /trevor\s*shimizu/i.test(persona.name)) {
      L.push('STANCE: systems/infrastructure. Timestamp + pattern. Dry, technical.');
      L.push('ONE piece — not multi-voice civic-desk average.');
    } else if (persona.name && /rachel\s*torres/i.test(persona.name)) {
      L.push('STANCE: public safety. Incident structure + classification gaps. Measured.');
      L.push('ONE piece — not multi-voice civic-desk average.');
    } else if (persona.name && /lila\s*mezran/i.test(persona.name)) {
      L.push('STANCE: health. Clinical calm + human cost. Packet counts only. No diagnosis.');
      L.push('ONE piece — not multi-voice civic-desk average.');
    } else if (persona.name && /maria\s*keen/i.test(persona.name)) {
      L.push('STANCE: culture ground. First-person witness. One block one truth.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /elliot\s*graye/i.test(persona.name)) {
      L.push('STANCE: faith/quiet work. Dignity. The week\'s events and congregations on this slice are real; the rest of the room is yours.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /kai\s*marston/i.test(persona.name)) {
      L.push('STANCE: arts present-tense. Neighborhood act not gallery PR.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /mason\s*ortega/i.test(persona.name)) {
      L.push('STANCE: kitchens as workplaces — the people on this slice are real, the rest of the room is yours.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /angela\s*reyes/i.test(persona.name)) {
      L.push('STANCE: education stability. Warm brief. No invented scores.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /noah\s*tan/i.test(persona.name)) {
      L.push('STANCE: weather/environment science-first ground translation.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /tanya\s*cruz/i.test(persona.name)) {
      L.push('STANCE: sideline dispatch. Clubhouse signal. Packet quotes only.');
      L.push('ONE piece — not multi-voice sports-desk average.');
    } else if (persona.name && /selena\s*grant/i.test(persona.name)) {
      L.push('STANCE: Oaks beat analyst. The second club, board read. Feed numbers only — never invent a stat.');
      L.push('ONE piece — not multi-voice sports-desk average.');
    } else if (persona.name && /talia\s*finch/i.test(persona.name)) {
      L.push('STANCE: Oaks ground. The street around the park, first-person. The record is context, the people are the story.');
      L.push('ONE piece — not multi-voice sports-desk average.');
    } else if (persona.name && /celeste\s*tran/i.test(persona.name)) {
      L.push('STANCE: social trends. Fast, reactive, grounded — a trend claim needs a window and a number from the slice.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /tamsin\s*pruitt/i.test(persona.name)) {
      L.push('STANCE: lives. The person and the event first, plain; one true detail from the slice; what came next only if the record says. Each person their own passage. Never a trend, never a number first.');
      L.push('ONE piece — the day\'s page of lives, not a roundup and not a feature on one person.');
    } else if (persona.name && /ines\s*sorensen/i.test(persona.name)) {
      L.push('STANCE: voices. The citizen\'s own line first, verbatim, before their name; one plain clause on who they are; what in the city they were answering. Never paraphrase, never count, never explain what they meant.');
      L.push('ONE piece — two to four people, each their own passage, the words are the product.');
    } else if (persona.name && /simon\s*leary/i.test(persona.name)) {
      L.push('STANCE: long view. Sports as civic architecture. Quiet continuity.');
      L.push('ONE piece — not multi-voice sports-desk average.');
    } else if (persona.name && /elliot\s*marbury/i.test(persona.name)) {
      L.push('STANCE: deep analysis data desk. As_Roster+TrueSource audit. Show sample floors.');
      L.push('ONE memo-grade piece for canon path — not multi-voice sports-desk footnote.');
    } else if (persona.name && /ariana\s*reyes/i.test(persona.name)) {
      L.push('STANCE: sports analytics deep. As_Roster+TrueSource. Sample floors. Sports-lane memo.');
      L.push('ONE memo-grade piece for canon path — not multi-voice sports-desk average.');
    } else if (persona.name && /sharon\s*okafor/i.test(persona.name)) {
      L.push('STANCE: lifestyle behavior patterns. Warm analytical. Packet venues/people.');
      L.push('ONE piece — not multi-voice culture-desk average.');
    } else if (persona.name && /(dj\s*)?hartley|deshawn\s*hartley/i.test(persona.name)) {
      L.push('STANCE: senior photographer. Visual record/prompts. Not prose articles.');
      L.push('ONE visual assignment set — not multi-voice desk average.');
    }
    // pipeline.68 Task 4: the journalist's own beat slice (facts + people + the room line).
    // The typed packet already carries these; this block is the readable brief for the writer.
    if (BEAT_NAME_RE.test(persona.name || '')) {
      try {
        const slug = beatSlugForName(persona.name);
        const { loadSlice } = require(path.join(__dirname, BEAT_BUILDERS[slug]));
        const bs = loadSlice(cycle);
        if (bs && !bs.empty) {
          L.push('');
          L.push('### YOUR BEAT SLICE (' + bs.seat.domain + ' — one file, yours; facts are the rows below)');
          if (bs.hood) L.push('WHERE: ' + bs.hood);
          L.push('HOOK: ' + bs.story.hookLine);
          L.push('FACTS (real — every line is a row on the record):');
          for (const f of bs.prewrite.anchorFacts.slice(0, bs.prewrite.factCap || 12)) L.push('  - ' + f);
          if (bs.citizens.length) {
            L.push('PEOPLE ON THE RECORD (your sources — never invent another):');
            for (const c of bs.citizens.slice(0, bs.prewrite.peopleCap || 10)) L.push('  - ' + c.profile + (c.work ? ' — ' + c.work : ''));   // pipeline.131 Cut 2
          }
          if (bs.prewrite.note) L.push('NOTE: ' + bs.prewrite.note);
          if ((bs.prewrite.hooks || []).length) {
            L.push('CITY HOOKS FOR YOU (colour, not fact):');
            for (const h of bs.prewrite.hooks.slice(0, 3)) L.push('  - ' + h.text);
          }
          if ((bs.prewrite.pageVoices || []).length) {
            L.push('THE PAGES SAY (the citizens\' own words — colour and sourcing, never a number in print):');
            for (const v of bs.prewrite.pageVoices.slice(0, 5)) L.push('  - ' + v);
          }
          L.push('THE ROOM IS YOURS: ' + bs.prewrite.roomIsYours);
          L.push('');
        }
      } catch (e) { log('[beat-slice] write-stage render skipped for ' + persona.name + ': ' + e.message); }
    }
    // pipeline.52 Task 6: selected packet from the shared civic substrate — Carmen and Luis
    // (the tab-backed seats moved to their own beat slices, pipeline.68 Task 4).
    // pipeline.111: Carmen (buildCivicSlice) and Luis (buildInvestigationsSlice) read their own records; a civic seat
    // back off BEAT_BUILDERS falls through to the shared packet here.
    if (/carmen\s*delaine|luis\s*navarro/i.test(persona.name || '') && !BEAT_BUILDERS[beatSlugForName(persona.name)]) {
      try {
        const {
          CIVIC_SEATS,
          loadCivicDomainSlice,
          packetForPersona
        } = require(path.join(__dirname, 'buildCivicDomainSlice'));
        const slug = Object.keys(CIVIC_SEATS).find(key => CIVIC_SEATS[key].name === persona.name);
        const packet = slug && packetForPersona(loadCivicDomainSlice(cycle), slug);
        if (packet) {
          L.push('');
          L.push('### CIVIC DOMAIN SLICE (shared substrate — selected for this solo seat)');
          L.push('DOMAIN: ' + packet.seat.domain);
          L.push('PULSE: ' + packet.pulse.label);
          if (packet.story.hookLine) L.push('HOOK: ' + packet.story.hookLine);
          L.push('ANCHORS:');
          for (const fact of packet.prewrite.anchorFacts.slice(0, 4)) L.push('  - ' + fact);
          if (packet.candidates.length > 1) {
            L.push('OTHER RECORD CANDIDATES:');
            for (const candidate of packet.candidates.slice(1, 4)) {
              L.push('  - ' + candidate.label + ' [' + candidate.ref + ']');
            }
          }
        }
      } catch (_) { /* optional local pack */ }
    }
    // grok pipeline.52: economic pack when this is a business-desk assignment (desk via assignment approach).
    // (Persona-named inject for culture evening follows; business often has no solo persona.)
    // grok pipeline.52: shared evening-life pack for culture consumers (kai/sharon/maria/graye).
    // Mason Ortega left this pack for the food slice (pipeline.68 Task 3); Elliot Graye for the faith slice (Task 4).
    if (persona.name &&
        /sharon\s*okafor/i.test(persona.name)) {   // Maria and Kai left the evening pack: Sharon covers nightlife and the TV/movie slate (pipeline.111, builder 2026-11-21/22)
      try {
        const { loadEveningSlice, pickPulseForPersona, EVENING_CONSUMERS } =
          require(path.join(__dirname, 'buildEveningSlice'));
        const es = loadEveningSlice(cycle);
        if (es && !es.empty) {
          const slug = Object.keys(EVENING_CONSUMERS).find(s =>
            EVENING_CONSUMERS[s].popid === persona.popid ||
            new RegExp(EVENING_CONSUMERS[s].name.split(' ')[0], 'i').test(persona.name)
          );
          const pulse = pickPulseForPersona(es.pulses || [], slug) ||
            (es.pulses && es.pulses[0]);
          L.push('');
          L.push('### EVENING LIFE SLICE (shared culture pack — not a Mags desk-slice)');
          if (pulse) {
            L.push('PULSE: ' + pulse.className + ' · score ' + pulse.score + ' · ' + pulse.label);
            if (pulse.angle) L.push('ANGLE: ' + pulse.angle);
            if (pulse.hookLine) L.push('HOOK: ' + pulse.hookLine);
            if (pulse.sceneBits && pulse.sceneBits.length) {
              L.push('SCENE:');
              for (const b of pulse.sceneBits.slice(0, 6)) L.push('  - ' + b);
            }
          } else if (es.pulse) {
            L.push('PULSE: ' + es.pulse.className + ' · score ' + es.pulse.score + ' · ' + es.pulse.label);
          }
          if (es.recommend && es.recommend.bag) {
            L.push('RECOMMENDED BAG (fit, not force): ' + es.recommend.bag +
              (es.recommend.slug ? ' (`' + es.recommend.slug + '`)' : '') +
              ' — ' + (es.recommend.reason || ''));
          }
          const t = es.texture || {};
          if ((t.restaurants || []).length) {
            L.push('RESTAURANTS (named only): ' +
              t.restaurants.map(v => v.name + (v.hood ? ' (' + v.hood + ')' : '')).join('; '));
          }
          if ((t.nightlife || []).length) {
            L.push('NIGHTLIFE (named only): ' +
              t.nightlife.map(v => v.name + (v.hood ? ' (' + v.hood + ')' : '')).join('; '));
          }
          if (t.nightlifeMeta && (t.nightlifeMeta.volume != null || t.nightlifeMeta.vibe)) {
            L.push('NIGHTLIFE META: volume ' + (t.nightlifeMeta.volume ?? '—') +
              ', vibe ' + (t.nightlifeMeta.vibe || '—') +
              ', movement ' + (t.nightlifeMeta.movement || '—') +
              ' — figures are Civis Systems city data and may be cited by name; lead with the people, not the index.');
          }
          if ((t.cityEvents || []).length) L.push('CITY EVENTS: ' + t.cityEvents.join('; '));
          if ((t.tv || []).length) L.push('TV SLATE: ' + t.tv.join('; '));
          if ((t.movies || []).length) L.push('MOVIES: ' + t.movies.join('; '));
          if ((es.signals && es.signals.sightings || []).length) {
            L.push('SIGHTINGS:');
            for (const s of es.signals.sightings.slice(0, 4)) {
              L.push('  - ' + (s.name || '?') + (s.venue ? ' @ ' + s.venue : '') +
                (s.hood ? ' (' + s.hood + ')' : ''));
            }
          }
          if (es.scene && es.scene.colorRoom) L.push('COLOR: ' + es.scene.colorRoom);
          L.push('Never invent venues, employees, or neighbors. Named places only from this pack.');
        }
      } catch (_) { /* optional */ }
    }
    L.push('');
  }
  if (angleRead) {
    // Phase 2.3: the reporter's own angle-wake read — this IS the story. Applies
    // to personas AND fan-out roster reporters (their angle wake ran too).
    L.push('### Your own read on this cycle (from your earlier wake — this IS the story, report it out)');
    L.push(angleRead);
    L.push('');
  }
  L.push('## ' + desk.toUpperCase() + ' desk — your lane for cycle ' + cycle);
  L.push('');
  if (byline) {
    // Author-only. Do NOT include the POPID here — a "Name (POP-…)" token reads to
    // the writer as an allowed CITIZEN to name/quote, which invented a fake resident
    // and tripped the canon gate (S332 c102). The byline is who WRITES, never a source.
    L.push('BYLINE (the reporter writing this — write in their voice; NEVER name or quote them in the body): ' + byline.name);
    L.push('');
  }
  // Social wiki wall — mandatory first-wake hook when loaded (journalist = citizen).
  if (wallBlock) {
    L.push(wallBlock);
    L.push('');
  }
  L.push('This is your beat\'s signal for the cycle — POINTERS. Reach the raw material yourself');
  L.push('(read the referenced files with your tools for depth). Do NOT invent events not named here.');
  L.push('');
  L.push('### Your storylines (desk_signal lane)');
  // S361 — a storyline named people and handed over nothing but their name, so the
  // writer invented the rest (a 10-year-old became a hardware-store owner of 17
  // years; residents were invented for a hood the lane named with nobody attached).
  // Grok's Jax pack already had the answer: attach the ledger profile to the people
  // in the assignment. Same profilesFor already used for quotes — it simply never
  // reached this block.
  const laneProfiles = new Map();
  const running = loadStorylines(cycle, desk);
  const lanePops = [...new Set(lane.flatMap(e => e.popids || []))];
  if (lanePops.length) {
    try {
      for (const line of require('./canon-name-check').profilesForPopids(lanePops)) {
        const m = String(line).match(/popid: (POP-\d+)/);
        if (m) laneProfiles.set(m[1], line);
      }
    } catch (e) {
      // R3 — was a silent swallow; an unresolved lane reads as "no ledger
      // record" downstream, which is exactly the invented-bio invite.
      log('[profiles] lane resolver unavailable — entries render without profiles: ' + e.message);
    }
    profileStamp.lane = laneProfiles.size + '/' + lanePops.length;
    if (laneProfiles.size < lanePops.length) {
      log('[profiles] lane citizens resolved ' + laneProfiles.size + '/' + lanePops.length
        + ' — NO LEDGER PROFILE: ' + lanePops.filter(p => !laneProfiles.has(p)).join(', '));
    }
  }
  for (const e of lane) {
    const tags = [e.kind, e.hood].filter(Boolean).join(' · ');
    L.push('- ' + (e.label || '(no label)') + (tags ? '  [' + tags + ']' : ''));
    L.push('  ref: ' + e.ref);
    const known = (e.popids || []).map(p => laneProfiles.get(p)).filter(Boolean);
    for (const p of known) L.push('    who: ' + p.replace(/; popid: POP-\d+/, ''));
  }
  L.push('');
  // engine.270 — what is already running on this beat. These are ENGINE events
  // with their own start and end; the writer is told, and asked for nothing.
  const runningLines = storylineLines(running);
  if (runningLines.length) {
    L.push('### Running stories on your beat');
    L.push('Events the city is already living through, and where each one stands. Background for');
    L.push('your piece — you do not label, open or close them.');
    L.push('');
    for (const line of runningLines) L.push('- ' + line);
    L.push('');
  }
  if (laneProfiles.size) {
    L.push('The `who:` lines are the ledger record — immutable. Never give a named person a job,');
    L.push('an age, or a history that contradicts them. Street and scene texture around them is');
    L.push('yours to write; their life is not.');
    L.push('');
  }
  if (quotes && quotes.length) {
    L.push('### Citizen sources for this piece — these are REAL people, already interviewed');
    L.push('Quote FROM these people, by name, when you need a resident voice. Do NOT invent other');
    L.push('residents or attribute a quote to anyone not listed here. If you need no quote, use none —');
    L.push('but never fabricate a source when these are provided. Never print their ID numbers.');
    L.push('');
    // POPIDs deliberately absent from the RENDERED state — "Name (POP-…)" taught
    // the writer to print literal POPIDs in prose (gate flag class, first 2.5.2
    // live run). They still key the lookup: batch quotes carry .pop, and the
    // POPID-keyed path is the one a name typo can't derail (R1). citizenBrief
    // strips the id from every profile line it returns.
    const qBrief = citizenBrief(quotes.map(q => q.name + (q.pop ? ' (' + q.pop + ')' : '')));
    const qProfiles = qBrief.profiles;
    if (qBrief.total) profileStamp.quotes = qBrief.resolved + '/' + qBrief.total;
    for (const q of quotes) {
      L.push('- ' + q.name + ': "' + String(q.quote).replace(/\s+/g, ' ').trim() + '"'); // the quote carries the temperament already (builder ruling 2026-09-08: the writer hears a person, not a dial)
      const tension = openTensionFor(q.pop, cycle);
      if (tension) {
        L.push('    (' + q.name + ' has also been privately sitting with an open question this cycle: "' +
          String(tension.q).replace(/\s+/g, ' ').trim() +
          '" — texture only, never something they said publicly; do not quote it or attribute it as a statement)');
      }
    }
    if (qProfiles.length) {
      L.push('');
      L.push('Who they are (ledger record — immutable, never contradict):');
      for (const p of qProfiles) L.push('  - ' + p);
    }
    L.push('');
  } else {
    L.push('### Citizen sources');
    L.push('No pre-interviewed residents this wake. Do NOT invent named residents — write from the');
    L.push('storyline facts and official record only; leave resident reaction as an open question.');
    L.push('');
  }
  // Task 2.5.3 — the room's wire: what colleagues already filed this cycle.
  const wire = readWire(cycle, 10);
  if (wire.length) {
    L.push('### The room\'s wire — already filed this cycle (do NOT re-report these; new angles only)');
    for (const w of wire) L.push(w);
    L.push('');
  }
  // pipeline.45 Phase 2 — previous day's staged filings for THIS desk ride the
  // wake state (Mike-direct 2026-08-04, supersedes the S332 zero-staged-
  // retrieval wall in-week): the newsroom's own prior filings, retrievable as
  // "what we've filed this week", never as canon fact.
  const filings = yesterdaysFilings(desk, cycle);
  if (filings.length) {
    L.push('### Your desk\'s filings from yesterday (our own prior reporting this week — NOT');
    L.push('established canon: follow the thread, reference it as "our reporting", but never');
    L.push('treat an unverified claim from it as settled fact; do NOT re-report the same story)');
    for (const f of filings) {
      L.push('');
      L.push('FILED: "' + f.headline + '"' + (f.byline ? ' — ' + f.byline : ''));
      if (f.intakeBlock) L.push(f.intakeBlock);
      if (f.excerpt) L.push(f.excerpt);
    }
    L.push('');
  }
  // pipeline.45 Phase 1 — INTAKE block: the machine-parseable index of the
  // piece. Parsed by lib/articleIntake.js at the gate; ids deliberately NOT
  // asked for — the writer state carries no POPIDs (prose-leak class) and the
  // gate resolves name->id deterministically into the .staged.json sidecar.
  L.push('END your article with this exact two-part tail (working metadata, not prose):');
  L.push('');
  L.push('First, an INTAKE section indexing what you printed. Strict line grammar — one fact');
  L.push('per line, pipe-separated fields, nothing else in the section:');
  L.push('## INTAKE');
  L.push('NAMES: <citizen name as printed> | <quoted-source OR subject OR mentioned>');
  L.push('BIZ: <business/org name as printed> | <quoted-source OR subject OR mentioned>');
  L.push('HOOD: <one neighborhood the story lives in>');
  L.push('CLAIM: <one load-bearing fact or number from your article> | <the source ref backing it, from your state above>');
  L.push('One NAMES line per named citizen, one BIZ line per named business/org, one HOOD line');
  L.push('per neighborhood, one CLAIM line per load-bearing fact. Index ONLY what your article');
  L.push('actually prints — never add a person or claim to INTAKE that is not in the piece.');
  L.push('Every person you print is a citizen — athletes, pilots, officials, anyone from your feeds — one NAMES line each, quoted or not.');
  L.push('');
  // Task 2.5.3 — self-scoring footer (pressure-test #6): declared, machine-
  // checkable, stripped before publication by the Saturday compile.
  L.push('Second, this exact one-line footer:');
  L.push('<!-- SELF-SCORE: question-answered=yes|no; affected-citizen-shown=yes|no; sim-state-cited=yes|no -->');
  L.push('');
  // R3 provenance stamp — identity-load resolution counts for this state.
  const stampParts = [];
  if (profileStamp.assignment) stampParts.push('assignment ' + profileStamp.assignment);
  if (profileStamp.lane) stampParts.push('lane ' + profileStamp.lane);
  if (profileStamp.quotes) stampParts.push('quotes ' + profileStamp.quotes);
  if (stampParts.length) L.push('<!-- profiles: ' + stampParts.join(' · ') + ' (c' + cycle + ') -->');
  return L.join('\n');
}

// ---------------------------------------------------------------------------
// Phase 2.3 — three-wake cadence (angle -> report -> write), 2026-07-24
// Each stage is a small, separately-inspectable artifact; cron fans them across
// the day (06:00 / 13:00 / 18:00) and the morning digest reviews the results.
// ---------------------------------------------------------------------------

// engine.270 — storylines ride desk_signal as a SIBLING of lanes, never inside
// one: six scripts consume the lanes and treat every entry as an assignable
// cycle signal. Absent key (a pre-v1.3 signal, or the feed-built undocked lane) => [].
function loadStorylines(cycle, desk) {
  const signal = readJson(path.join(ROOT, 'output', 'desk_signal_c' + cycle + '.json'));
  const all = signal && signal.storylines;
  return (all && Array.isArray(all[desk || DESK])) ? all[desk || DESK] : [];
}

// One plain line per running story: what it is, where it stands, how long.
// No engine ID — an ID in the writer's state ends up printed in the article.
function storylineLines(entries) {
  return (entries || []).filter(e => e && e.name).map(e => {
    const where = (e.hoods || []).length ? ' [' + e.hoods.join(', ') + ']' : '';
    // firstSeen = the stage's start is not on record (it was running when
    // tracking began), so it has no age: a stage running since C82 must not
    // reach a writer as "week 1" or "week 5" (engine.270 D2).
    if (e.status === 'closed') {
      return e.name + where + ' — ENDED this week' + (e.firstSeen ? '' : ' after ' + e.age + ' week(s)') +
        (e.movedTo ? '; now ' + e.movedTo : '');
    }
    // An initiative stage's name already ends in its stage.
    if (e.firstSeen) return e.name + where + ' — under way';
    const stage = e.type === 'initiative-stage' ? '' : (e.stage || 'running') + ', ';
    return e.name + where + ' — ' + stage + 'week ' + e.age;
  });
}

// Which storyline is this assignment ABOUT? Evidence only: the assignment's
// ref against the engine's registry. null => cycle reaction, no storyline.
function storylineTagFor(story, cycle) {
  const signal = readJson(path.join(ROOT, 'output', 'desk_signal_c' + cycle + '.json'));
  const registry = signal && signal.storylineRegistry;
  if (!story || !Array.isArray(registry)) return null;
  const hit = require(path.join(__dirname, 'buildWorldSummary')).resolveStoryline(story, registry);
  if (!hit) return null;
  return { slug: hit.id, verb: hit.status === 'closed' ? 'closed' : (hit.hasLedgerRow ? 'advanced' : 'opened') };
}

// Nia's record as lines for her free brief: each lane entry's angle and facts, sourced to the entry (pipeline.111).
function undockedRecordLines(lane) {
  const out = [];
  for (const e of lane || []) {
    // pipeline.121 (agy 2026-11-29 #1): the weekly digest's lane is its weekly slice, whose record rides on .story (angle +
    // facts), not .handle — every Saturday since her seat file the weekly W1 crashed "nothing on the record to show the seat"
    const h = (e && (e.handle || e.story)) || {};
    const src = (e && (e.ref || (e.story && e.story.ref))) || 'undocked record';
    if (h.angle) out.push({ text: String(h.angle), src });
    for (const f of h.facts || []) out.push({ text: String(f), src });
  }
  return out;
}

function loadLane(cycle, desk, beatDomain) {
  // pipeline.60: the undocked lane is feed-built (Nia's data contract — facts
  // only from the gate-approved feed pack), independent of desk_signal. The
  // fanout angle wake wrote the day's slice; report/write reuse it (W1 owns
  // the assignment). null => every stage skips cleanly => conditional dispatch.
  if ((desk || DESK) === 'undocked') {
    const { loadNiaSlice } = require(path.join(__dirname, 'buildNiaSlice'));
    const niaSlice = loadNiaSlice(cycle);
    return (niaSlice && !niaSlice.empty && (niaSlice.laneEntries || []).length)
      ? niaSlice.laneEntries : null;
  }
  // (e) NEXT BUILD (2026-09-25): the weekly leaderboard/digest — its own desk
  // key, dispatched by direct --persona invocation (own Saturday-morning
  // crontab triple, no --fanout), never in daily rota. buildNiaWeeklySlice is
  // the source of truth; this truthy sentinel just satisfies the "no lane, no
  // wake" guard shared by every stage — runAngle re-derives the real story.
  if ((desk || DESK) === 'undocked-digest') {
    const { buildNiaWeeklySlice } = require(path.join(__dirname, 'buildNiaSlice'));
    const weekly = buildNiaWeeklySlice(cycle);
    return (weekly && !weekly.empty) ? [weekly] : null;
  }
  const signalPath = path.join(ROOT, 'output', 'desk_signal_c' + cycle + '.json');
  const signal = readJson(signalPath);
  if (!signal || !signal.lanes) throw new Error('no desk_signal at ' + path.relative(ROOT, signalPath) + ' — run buildWorldSummary first');
  // A desk with no desk_signal lane of its own reads its beat domain's lane
  // (2026-09-19): Celeste Tran is Wire/Social by section, CULTURE by beat
  // (AGENT_NEWSROOM.md, her IDENTITY.md). Keyed on the desk alone, every wake
  // skipped "not an error" while her trends slice built fine — zero pieces.
  let laneKey = desk || DESK;
  const domainKey = beatDomain ? String(beatDomain).toLowerCase() : null;
  if (!signal.lanes[laneKey] && domainKey && signal.lanes[domainKey]) {
    console.log('[lane] no "' + laneKey + '" lane in desk_signal — reading beat domain lane "' + domainKey + '"');
    laneKey = domainKey;
  }
  const lane = (signal.lanes[laneKey] || []).slice();
  // civic.15 Task 3.1 (S344): the civic lane also carries today's office
  // datawakes — an office-holder voicing their domain's live numbers is beat
  // signal for the civic desk. Additive; absent dir or no wakes = no-op.
  if (laneKey === 'civic') {
    // Sunday chain decisions (S344): desk_signal is built BEFORE city hall
    // runs, so the close stage exports the cycle's decisions as lane entries.
    const civicFirst = [];
    // civic.52: the hall this week's fire ran (hall C-1 from the cutover; before it, hall C ran after the fire)
    const dl = readJson(path.join(ROOT, 'output', 'cron-civic', 'decisions_lane_c' + require('./civicHallCycle').hallFedInto(cycle) + '.json'));
    // popids deliberately dropped: the official ALREADY spoke this cycle (their
    // words are in the label + ref file). Leaving their POPIDs in would spend the
    // 4-citizen quote pre-pass re-interviewing officials and crowd out the
    // affected residents the civic beat requires (feedback_civic-story-needs-
    // affected-citizen). Government leads the story; residents still get quoted.
    if (dl && Array.isArray(dl.entries)) civicFirst.push(...dl.entries.map(e => ({ ...e, popids: [] })));
    const dwDir = path.join(ROOT, 'output', 'cron-civic', 'datawake');
    const today = centralDate();
    if (fs.existsSync(dwDir)) {
      for (const f of fs.readdirSync(dwDir)) {
        if (!f.endsWith('_' + today + '.json')) continue;
        const w = readJson(path.join(dwDir, f));
        if (!w || !w.statement) continue;
        civicFirst.push({
          label: w.holder + ' (' + w.title + '): ' + (w.numberMoved || String(w.statement).slice(0, 100)),
          kind: 'civic-datawake',
          ref: 'output/cron-civic/datawake/' + f,
          popids: w.popid ? [w.popid] : [],
        });
      }
    }
    // PREPEND, not append (S344 verification catch): the angle wake digests
    // only lane.slice(0,12) and collectQuoteAsks caps at 4 citizens, so
    // appended civic entries sat at index 53+ and the story-picking reporter
    // never saw city hall at all. Government action leads the civic beat.
    if (civicFirst.length) lane.unshift(...civicFirst);
  }
  return lane.length ? lane : null;
}

// tag discriminates same-desk same-cycle artifacts: persona slug in single-desk
// mode (OUT_TAG), reporter name-slug in fanout mode (two civic journalists must
// not share one stem and clobber each other's angle/packet).
function stageStem(cycle, desk, tag) {
  const t = tag !== undefined ? (tag ? tag + '_' : '') : OUT_TAG;
  return (desk || DESK) + '_c' + cycle + '_' + t;
}
const nameSlug = n => String(n || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function wakeStageStem(cycle, desk, assign, personaSlug) {
  if (assign && !personaSlug) {
    const tag = nameSlug(assign.name) + (PACKET_ACTIVE ? '-packet-' + PACKET_CONTRACT : '');
    return stageStem(cycle, desk, tag);
  }
  const base = assign ? stageStem(cycle, desk, personaSlug) : stageStem(cycle, desk);
  return PACKET_ACTIVE ? base + 'packet-' + PACKET_CONTRACT + '_' : base;
}

function evaluationStem(stem, tag) {
  if (!tag) return stem;
  const safe = nameSlug(tag);
  if (!safe || safe.length > 48) throw new Error('evaluation tag must be 1-48 slug characters');
  return stem + 'benchmark-' + safe + '_';
}

function validateAngleEvaluationOptions(opts) {
  const o = opts || {};
  if (o.packageKey && !o.model) return true;
  if (!o.model && !o.tag) return true;
  if (!o.model || !o.tag) throw new Error('--angle-model and --evaluation-tag must be supplied together');
  if (o.stage !== 'angle' || o.packetContract !== 'v2' || !o.noGate || o.fanout) {
    throw new Error('--angle-model requires --stage=angle --packet-contract=v2 --no-gate and forbids --fanout');
  }
  if (!/^[a-z0-9._-]+\/[a-z0-9._-]+$/i.test(o.model)) {
    throw new Error('--angle-model must be an explicit provider/model route');
  }
  evaluationStem('', o.tag);
  return true;
}

function validatePackageEvaluationOptions(opts) {
  const o = opts || {};
  if (!o.packageKey) return true;
  if (!o.tag || !o.noGate || !['angle', 'report', 'write'].includes(o.stage) || o.fanout) {
    throw new Error('--evaluate-package requires --evaluation-tag --no-gate, one --stage, and forbids --fanout');
  }
  evaluationStem('', o.tag);
  return true;
}

function selectTypedSlice(slices) {
  return (slices || []).find(slice => slice && !slice.empty) || null;
}

function writerArtifactTag(assign, personaSlug) {
  if (!assign || personaSlug) return null;
  const tag = nameSlug(assign.name);
  if (!tag) throw new Error('fan-out assignment has no usable reporter name');
  if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(tag)) {
    throw new Error('fan-out reporter slug exceeds the writer tag contract');
  }
  return tag;
}

function buildWriterArgs(desk, stateFile, personaSlug, artifactTag, routeOverride, cycle) {
  const route = routeOverride || deskRoute(desk, personaSlug);
  return [
    path.join(ROOT, 'scripts', 'cron-desk-writer.js'),
    '--desk', desk,
    ...(cycle != null && /^\d+$/.test(String(cycle)) ? ['--cycle', String(cycle)] : []),   // agy P Slayer #1: the writer writes the run's Cycle
    '--state-file', stateFile,
    ...(personaSlug ? ['--persona', personaSlug] : []),
    ...(artifactTag ? ['--artifact-tag', artifactTag] : []),
    // Explicit route so persona model is never lost if writer defaults shift.
    ...(route && route.provider ? ['--provider', route.provider] : []),
    ...(route && route.model ? ['--model', route.model] : []),
  ];
}

// Review copies accumulate (Mike-direct 2026-07-24): a same-cycle rerun must not
// clobber the earlier sample/staged copy — suffix -HHMM when the name is taken.
function uniqueDest(dir, name) {
  const p = path.join(dir, name);
  if (!fs.existsSync(p)) return p;
  const stamp = new Date().toISOString().slice(11, 16).replace(':', '');
  // pipeline.78 (codex #4): two reruns in one minute took the same -HHMM name and overwrote.
  for (let n = Number(stamp); ; n++) {
    const q = path.join(dir, name.replace(/\.md$/, '-' + String(n).padStart(4, '0') + '.md'));
    if (!fs.existsSync(q)) return q;
  }
}

// pipeline.75 — deterministic draft checks (builder 2026-10-14: "add any automation checks
// that may help them"). Pure; runWrite applies them before disposition and the fan-out
// summary totals them. thin flags the draft; verbatim slice text is WARN-only
// for a week (rb reads the hit rate before it blocks); a cap hit is counted, never fatal.
const THIN_WORDS = 150;
const VERBATIM_RUN = 6;
const VERBATIM_SRC = /Who Lived It|LifeHistory|Lived_Events/i;
// The Article body for these checks: everything above ## INTAKE, minus code fences and HTML
// comments. Not articleContamination.proseOnly — that stops at the first *** divider or a long
// # rule, which would count half an article and flag it thin (codex pipeline.75 #4).
function checkBody(text) {
  return String(text || '').split(/^##\s+INTAKE\s*$/im)[0]
    .replace(/```[\s\S]*?```/g, '').replace(/<!--[\s\S]*?-->/g, '').trim();
}
function draftWordCount(text) {
  return (checkBody(text).match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length;
}
function thinCheck(text, targetWords, floor) {
  const words = draftWordCount(text);
  const min = Number.isInteger(floor) && floor > 0 ? floor : THIN_WORDS; // package thinFloor, else 150
  return { words, floor: min, thin: words < min,
    reason: words < min ? 'thin: ' + words + ' words (floor ' + min + ', seat target ' + (targetWords || 'unset') + ')' : null };
}
function wordsOf(text) {
  return String(text || '').toLowerCase().replace(/[’']/g, '').match(/[a-z0-9]+/g) || [];
}
// A packet fact sourced from a citizen's event record ("Name — event text") reprinted on the
// page: the engine's own sentence as prose. Noah C111 printed "limited social activity because
// of winter mood" for "limited social activity due to winter mood" — no 6-word exact run, so
// the test is near-verbatim: one prose sentence carrying >= 80% of the event's content words
// (4+ of them), or any exact run of VERBATIM_RUN words. The name is meant to print; only the
// event text counts.
const VERBATIM_STOP = new Set(['the', 'and', 'for', 'due', 'with', 'from', 'into', 'onto', 'that', 'this',
  'was', 'were', 'has', 'had', 'have', 'their', 'his', 'her', 'its', 'after', 'before', 'over', 'about']);
function verbatimSliceRuns(text, packet) {
  const rows = [].concat((packet && packet.known) || [],
    (packet && packet.manifest && packet.manifest.approvedFacts) || []);
  const proseText = checkBody(text);
  const prose = ' ' + wordsOf(proseText).join(' ') + ' ';
  const sentences = proseText.split(/(?<=[.!?])\s+|\n+/).map(x => new Set(wordsOf(x)));
  const hits = [];
  const seen = new Set();
  for (const row of rows) {
    if (!row || !VERBATIM_SRC.test(String(row.src || ''))) continue;
    const full = String(row.text || '');
    if (seen.has(full)) continue;
    seen.add(full);
    const event = full.includes(' — ') ? full.split(' — ').slice(1).join(' — ') : full;
    const w = wordsOf(event);
    let run = null;
    for (let i = 0; !run && i + VERBATIM_RUN <= w.length; i++) {
      const r = w.slice(i, i + VERBATIM_RUN).join(' ');
      if (prose.includes(' ' + r + ' ')) run = r;
    }
    const content = [...new Set(w.filter(x => x.length >= 3 && !VERBATIM_STOP.has(x)))];
    if (!run && content.length >= 4) {
      const need = Math.ceil(content.length * 0.8);
      const sent = sentences.find(set => content.filter(x => set.has(x)).length >= need);
      if (sent) run = content.filter(x => sent.has(x)).join(' ');
    }
    if (run) hits.push({ text: full.slice(0, 160), run });
  }
  return hits;
}
// usage = citizenVoice --json envelope's { completion, maxTokens, finish }
function angleCapHit(usage) {
  if (!usage) return false;
  return usage.finish === 'length' || (usage.maxTokens > 0 && usage.completion >= usage.maxTokens);
}
function fanoutCheckTotals(seats) {
  const list = (seats || []).filter(Boolean);
  return {
    seats: list.length,
    toolSeats: list.filter(x => x.toolCalls > 0).length,
    capHits: list.reduce((a, x) => a + (Number(x.capHits) || 0), 0),
    thin: list.filter(x => x.thin).length,
    verbatim: list.filter(x => x.verbatim && x.verbatim.length).length,
    graded: list.filter(x => Number.isInteger(x.contractScore)).length,
    gradeSum: list.reduce((a, x) => a + (Number.isInteger(x.contractScore) ? x.contractScore : 0), 0),
    gradeMax: [...new Set(list.filter(x => Number.isInteger(x.contractScore)).map(x => x.contractMax || 4))].sort(),
  };
}
function formatCheckTotals(t, stage) {
  if (stage === 'angle') return 'cap-hits ' + t.capHits;
  return 'tools ' + t.toolSeats + '/' + t.seats + ' · cap-hits ' + t.capHits + ' · thin ' + t.thin +
    ' · verbatim ' + t.verbatim + ' (warn)' +
    (t.graded ? ' · graded ' + t.graded + ' avg ' + (t.gradeSum / t.graded).toFixed(1) + '/' + ((t.gradeMax || []).join('|') || 4) : '');   // out of 3 from 2026-11-11
}
let SEAT_CHECKS = null; // the current seat's checks; the fan-out loop collects it after each seat

// pipeline.77 — reward-loop group helpers. The page line and the W1 read are one format.
function gradedLine(cs) {
  return 'graded: ' + gradeText(cs);
}
// pipeline.112: what the reporter's page holds for a grade — the score and what fell short, no label in front.
// The doc is a grade by its key (…-graded[-persona]) and its metadata (kind graded); gradedLine is the same
// words with the kind in front, for the log and the next wake's ask.
function gradeText(cs) {
  return cs.score + '/' + (cs.max || 4) + ' — ' + (cs.short || 'nothing fell short');
}
// pipeline.122 Task 5 (builder 2026-11-30: "I think it's both right , the reporter line and the board"): what
// Saturday's desk read made of this seat's filings last Cycle, said once at the planning wake. It reports a result
// and gives no instruction. Pure: the curation record in, one paragraph or '' out. A record written before the
// world read (no `read` on its rows) says nothing.
function saturdayReadLine(curation, persona) {
  if (!curation || !persona || !Array.isArray(curation.ranked)) return '';
  // one writer, one read: Nia's daily and weekly seats each hear of both (agy second read F4.2)
  const seat = p => String(p || '').replace(/-weekly$/, '');
  const mine = curation.ranked.filter(r => r && seat(r.persona) === seat(persona) && r.read && Number.isInteger(r.read.strength));
  if (!mine.length) return '';
  const best = mine.slice().sort((x, y) => (y.read.strength * 10 + (y.read.reach || 0)) - (x.read.strength * 10 + (x.read.reach || 0)))[0];
  const printed = new Set(curation.selected || []);
  const slot = ((curation.slots || []).find(x => x.stem === best.stem) || {}).slot;
  const ran = printed.has(best.stem) ? 'It ran in the Pulse' + (slot && slot !== 'open' ? ', the ' + slot + ' slot' : '') + '.'
    : mine.some(r => printed.has(r.stem)) ? 'It did not run in the Pulse; another of yours did.'
    : 'None of yours ran in the Pulse.';
  const who = (best.read.who || []).filter(Boolean).slice(0, 3).join(', ');
  const how = String(best.read.how || '').trim();
  return 'Saturday\'s desk read of what you filed last Cycle (' + mine.length + (mine.length === 1 ? ' piece' : ' pieces') + '). ' +
    (mine.length === 1 ? 'Your piece' : 'The one that read strongest') + (who ? ', on ' + who : '') + ': ' +
    (how ? '"' + how.replace(/"/g, "'") + '" ' : '') +
    'Read as a life, ' + best.read.strength + ' of 3. Reach into the city\'s past, ' + (best.read.reach || 0) +
    ' of 3 (0 is this moment only, 3 is a long arc tied to now). ' +
    (typeof best.read.voiceRight === 'boolean' ? 'Read with the byline off beside three other reporters, it was ' + (best.read.voiceRight ? 'taken for yours' : 'taken for ' + (best.read.voiceAs || 'someone else') + '\'s') +
      (best.read.voiceWhy ? ': "' + String(best.read.voiceWhy).replace(/"/g, "'") + '"' : '.') + ' ' : '') + ran;
}

function lastGradedLine(posts, persona) {
  // pipeline.80: a rerun in the same Cycle upserts the same page key and Supermemory appends
  // ("old\n\n---\n\nnew") — the newest grade is the LAST graded line in the newest doc.
  // pipeline.79 (codex #4): with a persona, only that package's grade docs (graded-<persona>, or
  // the pre-key 'graded' docs of the first five seats) — Nia's daily and weekly seats share a POPID.
  for (const p of posts || []) {
    const id = String(p && p.customId || '');
    if (persona && id && !(id.endsWith('-graded-' + persona) || id.endsWith('-graded'))) continue;
    // pipeline.112: a grade doc is keyed -PRESS-graded[-persona] and its line is "3/3 — …", no label in front
    // (scan 2026-11-19: every grade doc keyed, none labelled). A rerun appends into the Cycle's doc.
    if (!/-PRESS-graded(?:-|$)/.test(id)) continue;
    const hits = String(p && p.content || '').match(/^\d\/[34]\b.*$/gm);   // out of 3 from 2026-11-11, 4 before
    if (!hits) continue;
    let last = hits[hits.length - 1].trim();
    // plan Task 1 (b): the score from the doc's metadata (the newest write's — the store merges it); the line's own
    // score stands when metadata has none.
    const m = p && p.metadata;
    if (m && Number.isInteger(Number(m.score)) && m.score !== '' && m.score != null) {
      last = last.replace(/^\d\/[34]\b/, Number(m.score) + '/' + (Number(m.scoreMax) || 4));
    }
    return ('graded: ' + last).slice(0, 300);
  }
  return null;
}
// One line per seat per run, the watch file through C113 (rb reads it into the row).
function appendRewardLoopRead(cycle, row) {
  try {
    fs.appendFileSync(path.join(COMPARE, 'reward-loop-c' + cycle + '.jsonl'), JSON.stringify(row) + '\n');
  } catch (e) { log('reward-loop read not written (non-fatal): ' + e.message); }
}

// WAKE 1 — ANGLE: the reporter's own citizen voice reads the beat and says what
// smells off (the Antigravity/Jax pattern: ask in the reporter's lingo, get
// friction leads back in their voice). Persona reporters get their authored
// stance; roster reporters answer as themselves. Deterministic assembly otherwise.
// assign (fanout mode): {desk, name, popid, beatDomain, persona} from newsroom-fanout.
// pipeline.70 — the citizens' own pages reach the newsroom: mirror the page docs to the local index
// (scripts/scanCitizenPages.js --dump, the only network step, best-effort — an outage means
// yesterday's index, never a dead fanout), count the pulse off the index, rebuild Celeste's slice so
// THE PAGES SAY and the top voices ride today's wake. Runs once per angle fanout, BEFORE the W1
// sourcing pools are built: the pool is fixed at W1 and W2 requires byte-identical evidence, so the
// index must not move between the two stages — the report stage never refreshes it.
async function refreshCitizenPages(cycle) {
  // Test shell: the live index and the pulse / trends slices must not move under the day's real seats.
  if (TEST_SHELL) { log('[pages] refresh skipped in test shell; using the index and slices on disk'); return; }
  if (cycle == null) return;
  // Two minutes for the whole refresh (2026-11-11: the store hung and this awaited it before any reporter woke).
  try { await require('./scanCitizenPages').dumpIndex({ quiet: true, budgetMs: 120000 }); }
  catch (e) { log('[pages] index refresh skipped (using the index on disk): ' + e.message); }
  try {
    const pulse = require('./buildPulseSlice');
    const trends = require('./buildTrendsSlice');
    const p = pulse.write(cycle, pulse.build(cycle));
    trends.writeTrendsSlice(cycle, trends.buildTrendsSlice(cycle));
    log('[pages] pulse c' + cycle + ' → ' + path.relative(ROOT, p.json) + '; trends slice rebuilt');
  } catch (e) { log('[pages] pulse skipped: ' + e.message); }
}

// Test shell only: the seat's short written background for a nothing-assigned morning, from the text file the
// caller names in GODWORLD_TEST_BACKGROUND. No file named, no background.
function testBackground() {
  const file = TEST_ANGLE && process.env.GODWORLD_TEST_BACKGROUND;
  return file ? (fs.readFileSync(file, 'utf8').trim() || null) : null;
}

// Test shell only (free-week): the city's week as the daily show carries it — the world summary's sections with
// the audit, approval and initiative blocks already stripped (notebooklmDailyNews.js) — one line a claim, a
// table row spelled out against its header.
function cityWeekLines(cycle) {
  const news = require('./notebooklmDailyNews');
  const file = path.join(ROOT, 'output', 'world_summary_c' + cycle + '.md');
  const sections = news.worldRecordSources(news.stripDailyNoise(fs.readFileSync(file, 'utf8')), cycle);
  const cells = row => row.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim());
  const lines = [];
  for (const section of sections) {
    const name = String(section.label || '').replace(/^Cycle \d+ opens — /, '');
    const body = String(section.text || '').split('\n').map(l => l.trim());
    let sub = '';
    let header = null;
    for (let i = 0; i < body.length; i++) {
      const line = body[i];
      if (!line || /^# /.test(line)) { header = null; continue; }
      if (/^#{2,4} /.test(line)) { sub = line.replace(/^#+\s*/, ''); header = null; continue; }
      const src = 'world summary C' + cycle + ' — ' + name + (sub ? ' / ' + sub : '');
      if (line.startsWith('|')) {
        if (/^\|[\s:|-]+\|$/.test(line)) continue;                       // the rule under a table header
        if (!header && /^\|[\s:|-]+\|$/.test(body[i + 1] || '')) { header = cells(line); continue; }
        const row = cells(line);
        lines.push({ text: header ? row.map((c, k) => (header[k] || '') + ': ' + c).join('; ') : row.join(' | '), src });
        continue;
      }
      header = null;
      lines.push({ text: line.replace(/^[-*]\s+/, ''), src });
    }
  }
  return lines;
}

// pipeline.73 daily record seats (Lives, Voices): nothing new on the record today → the seat sits the day
// out, never the generic desk packet (C112 Friday: Tamsin wrote 45 words on "one world event" and it reached
// canon). Each stage checks for itself, so a --persona weekend run needs no angle artifact to skip cleanly.
// loadSlice throws on a missing or stale dump by design — that stays loud.
function seatSitsOut(personaSlug, cycle, stage) {
  if (!personaSlug || !BEAT_BUILDERS[personaSlug]) return false;
  const mod = require(path.join(__dirname, BEAT_BUILDERS[personaSlug]));
  if (!mod.sitsOutWhenEmpty || mod.loadSlice(cycle)) return false;
  console.log('[' + stage + '] ' + personaSlug + ' sits the day out — nothing new on the record for c' + cycle + ' (not an error).');
  return true;
}

// pipeline.111 (builder 2026-11-23: "go, build the morning tool loop, the idea is to allow them to dig and and be
// journlists"): a seat-file reporter plans her morning with her tools — the same four the writer holds (canon_recall,
// canon_search, citizen_lookup, sheet_read incl. Cultural_Ledger), through the writer's shared loop, up to
// SEAT_MORNING_CALLS reads. Who she is is the sheet line and Essence (reporterIdentity) plus her seat file; the ask is
// the morning Packet. Returns the citizenVoice --json envelope the angle stage already reads.
const SEAT_MORNING_CALLS = 6;
// pipeline.111 (builder 2026-11-24: "turn her thinking on to medium effort"): a seat's thinking effort, set per package
// (seatReasoning low|medium|high); unset = thinking off, as before. Used at the morning plan and the write.
function seatReasoning() {
  const r = ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatReasoning;
  return /^(low|medium|high)$/.test(String(r || '')) ? String(r) : null;
}
async function seatMorningPlan(asker, ask, model, maxTokens, cycle) {
  const W = require('./cron-desk-writer');
  const agentDir = path.join(ROOT, '.claude', 'agents', String(personaSlugForSeat()).replace(/-weekly$/, ''));   // Nia's weekly is her own folder
  const noEssence = !!(ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatEssence === false);
  const who = await require('./reporterIdentity').reporterIdentity({ popid: asker.popid, agentDir: noEssence ? null : agentDir });
  const system = (who.block ? who.block + '\n\n' : '') + fs.readFileSync(SEAT_FILE, 'utf8').trim() +
    '\n\nThis is your morning. Read what you want with your tools, then answer with the plan the Packet asks for.';
  // agy pass 2 #2.2: one ask counter for the whole morning (a resampled plan does not get fresh asks).
  if (!SEAT_MORNING_ASKS) SEAT_MORNING_ASKS = require('./workerAsk').askExecutor({ name: asker.name }, cycle, log);
  const asks = SEAT_MORNING_ASKS;
  const exec = (name, input) => name === 'ask_worker' ? asks.run(input)
    : name === 'canon_recall' ? W.toolCanonRecall(input, Number(cycle))   // agy pass 2 #2.1: bounded to this Cycle
    : name === 'canon_search' ? W.toolSearchWorld({ query: input.query })
    : name === 'citizen_lookup' ? W.toolCitizenLookup(input)
    : name === 'sheet_read' ? W.toolSheetRead(input, { seat: true, dossier: !!(ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatDossier === true), roster: !!(ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.rosterTabs === true) })   // Cultural_Ledger, as the seat writer reads it
    : name === 'memory_recall' && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatMemory === true ? W.toolMemoryRecall(asker.popid, input)
    : name === 'dossier_read' && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatDossier === true ? W.toolDossierRead(input).text   // pipeline.111: the team cards
    : 'unknown tool ' + name;
  // pipeline.111: Nia keeps her aired-only tools at the morning too (the show's approved history, a citizen, past coverage)
  const nia = /^nia-rook/.test(personaSlugForSeat());
  const niaExec = (name, input) => name === 'undocked_history' ? require('./undockedHistory').readHistory(input, Number(cycle))
    : name === 'citizen_lookup' ? W.toolCitizenLookup({ name: input && input.name })
    : name === 'canon_recall' ? W.toolCanonRecall(input, Number(cycle)) : 'tool unavailable for Nia Rook';
  const viaCredit = stageOnCredit('angle') && /^anthropic\//.test(String(model || ''));   // agy #1: named before the reset below
  W.setClaudeDirect(stageOnCredit('angle'));   // infrastructure.21 Task 11: this seat's morning on the Anthropic API when its package says so
  let r;
  try {
  r = await W.openRouterToolLoop({ cls: 'W3', model, system, user: ask + '\n\nReturn ONLY the JSON requested by packet.output.',
    maxToolCalls: SEAT_MORNING_CALLS, maxTokens, timeoutMs: 180000, ...(seatReasoning() ? { body: { reasoning: { effort: seatReasoning() } } } : {}), toolset: nia ? [W.UNDOCKED_HISTORY_TOOL, W.OPENROUTER_TOOLS.find(t => t.function.name === 'citizen_lookup'), W.CANON_RECALL_TOOL]
      : W.OPENROUTER_TOOLS.map(t => ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.rosterTabs === true ? W.rosterSheetTool(t) : t).concat([W.CANON_RECALL_TOOL, require('./workerAsk').askWorkerTool()], ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatDossier === true ? [W.DOSSIER_TOOL] : [], ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatMemory === true ? W.MEMORY_TOOLS.filter(t => t.function.name === 'memory_recall') : []), exec: nia ? niaExec : exec, traceResults: true });
  } finally { W.setClaudeDirect(false); }
  if (seatReasoning()) log('morning thinking ' + seatReasoning() + ': ' + (r.thinkingOut || 0) + ' reasoning tokens of ' + r.usageOut + ' out');
  if (typeof r.billedUsd === 'number') log('morning cost: $' + r.billedUsd.toFixed(4) + ' (' + r.usageIn + ' in, ' + r.usageOut + ' out) via ' + (viaCredit ? 'anthropic' : 'openrouter'));
  log('morning tools: ' + r.trace.length + ' call(s)' + (r.trace.length ? ' — ' + r.trace.map(c => c.tool + '(' + JSON.stringify(c.input).slice(0, 60) + ')').join('; ') : ''));
  SEAT_MORNING_TRACE = r.trace.map(({ resultHead, ...rest }) => rest);
  return { popId: asker.popid, name: asker.name, text: r.text,
    // agy pass 2 #4.2: a loop that ran out of turns is a cut-off plan, counted as a cap hit like a length stop
    usage: { completion: r.usageOut, maxTokens, finish: r.finishReason === 'tool-turns-exhausted' ? 'length' : (r.finishReason || null) } };
}
function livedPacketV2Module() { return require('./livedExperiencePacketV2'); }
let SEAT_MORNING_TRACE = null;
let SEAT_MORNING_ASKS = null;   // reset at each runAngle
let SEAT_SLUG = null;
function personaSlugForSeat() { return SEAT_SLUG; }

async function runAngle(assign) {
  SEAT_MORNING_TRACE = null; SEAT_MORNING_ASKS = null;
  SEAT_CHECKS = null;
  let angleCapHits = 0; // pipeline.75 — rides the angle artifact into the write record
  const cycle = arg('--cycle', null) || detectCycle();
  const desk = assign ? assign.desk : DESK;
  const personaSlug = assign ? assign.persona : PERSONA;
  activateWakeContext(assign, personaSlug);
  const stem = evaluationStem(wakeStageStem(cycle, desk, assign, personaSlug), EVALUATION_TAG);
  console.log('Wake 1 ANGLE — ' + desk + ' c' + cycle + (personaSlug ? ' (' + personaSlug + ')' : '') + (assign ? ' [' + assign.name + ']' : ''));
  console.log('===================================');
  const lane = loadLane(cycle, desk, assign && assign.beatDomain);
  if (!lane) { console.log('[angle] no "' + desk + '" lane in desk_signal — skipping (not an error).'); return; }
  if (seatSitsOut(personaSlug, cycle, 'angle')) return;
  // R2 — ledger snapshot freshness before any profile resolution this wake
  // (S252/S329 pattern; desk doctrine: refresh + degrade-not-drop, never halt)
  if (!TEST_SHELL) require('./canon-name-check').ensureLedgerSnapshot(cycle);
  // pipeline.73: a direct --persona angle (Ines's Sat/Sun runs) refreshes the page index too — the
  // fanout does it once before its loop; without this a weekend seat reads Friday's pages.
  if (!assign && PERSONA) await refreshCitizenPages(cycle);
  const persona = personaInfo(personaSlug);
  const asker = persona || (assign ? { name: assign.name, popid: assign.popid } : null);
  const digest = lane.slice(0, 12).map(e => '- ' + (e.label || '(no label)') + (e.hood ? ' [' + e.hood + ']' : '')).join('\n');
  // Social wiki wall (cp-POP-*) — HARD load before angle, not optional tool.
  let wallBlock = null;
  let wallMeta = null;
  if (asker && asker.popid && !PACKET_ACTIVE) {
    try {
      const { loadReporterWall, formatWallBlock, wallAskSnippet, ensureReporterWall } =
        require(path.join(__dirname, 'reporterWall'));
      if (!TEST_SHELL) await ensureReporterWall(asker.popid);
      const wall = await loadReporterWall(asker.popid, 6);
      wallMeta = { tag: wall.tag, postCount: wall.posts.length, error: wall.error || null };
      wallBlock = formatWallBlock(wall, { name: asker.name });
      log('reporter wall: ' + (wall.tag || asker.popid) + ' posts=' + wall.posts.length +
        (wall.error ? ' err=' + wall.error : ''));
      // stash snippet for ask construction
      asker._wallSnippet = wallAskSnippet(wall, 3);
    } catch (e) {
      log('reporter wall load failed (non-fatal): ' + e.message);
    }
  }
  // Task 2.5.2/2.5.3 wake-1 shape: an ASSIGNED reporter opens the assignment and
  // plans the chase in their own voice — they never pick the angle. Personas keep
  // their authored smells-off stance (persona-only, per the plan's lane note).
  // grok: firebrand prefers Jax stink-slice over free civic firehose / Mags civic slice.
  // grok: p-slayer prefers fan-pulse slice (feed heat + charge bag) over soft sports seed.
  // grok pipeline.52: culture evening consumers prefer evening-life pack over bare hood seed.
  let story = assign && assign.story;
  let approach = assign && assign.approach;
  let jaxSlice = null;
  let pslayerSlice = null;
  let eveningSlice = null;
  let anthonySlice = null;
  let halSlice = null;
  let tanyaSlice = null;
  let simonSlice = null;
  let economicSlice = null;
  let safetySlice = null;
  let civicDomainSlice = null;
  // Mason Ortega is not an evening consumer any more — he draws the food
  // variant of the economic slice (pipeline.68 Task 3).
  // Elliot Graye draws the faith slice (pipeline.68 Task 4), not the evening pack.
  const EVENING_SLUGS = {
    'sharon-okafor': 1
    // Maria and Kai left the evening pack: Sharon covers nightlife (pipeline.111, builder 2026-11-21/22)
  };
  let beatSlice = null;
  if (personaSlug === 'freelance-firebrand' && !story && !BEAT_BUILDERS[personaSlug]) {   // pipeline.111: off BEAT_BUILDERS, the old scored pack
    try {
      const { loadJaxSlice } = require(path.join(__dirname, 'buildJaxSlice'));
      jaxSlice = loadJaxSlice(cycle);
      if (jaxSlice && !jaxSlice.empty) {
        story = jaxSlice.story;
        approach = jaxSlice.approach || approach;
        log('jax slice loaded — stink ' + jaxSlice.stink.className + ' score ' + jaxSlice.stink.score);
      }
    } catch (e) {
      log('jax slice load failed (non-fatal): ' + e.message);
    }
  } else if (personaSlug === 'freelance-firebrand' && story && !BEAT_BUILDERS[personaSlug]) {
    try {
      const { loadJaxSlice } = require(path.join(__dirname, 'buildJaxSlice'));
      jaxSlice = loadJaxSlice(cycle);
    } catch (_) { /* optional scene pack */ }
  } else if (personaSlug === 'p-slayer' && !BEAT_BUILDERS[personaSlug]) {   // pipeline.111: off BEAT_BUILDERS, the old scored pick
    try {
      const { loadPSlayerSlice } = require(path.join(__dirname, 'buildPSlayerSlice'));
      pslayerSlice = loadPSlayerSlice(cycle);
      if (pslayerSlice && !pslayerSlice.empty) {
        // Fan-heat pulse wins over generic sports lane seed when present.
        story = pslayerSlice.story || story;
        approach = pslayerSlice.approach || approach;
        log('pslayer slice loaded — pulse ' + pslayerSlice.pulse.className +
          ' score ' + pslayerSlice.pulse.score + ' charge ' + pslayerSlice.charge.fanCharge);
      }
    } catch (e) {
      log('pslayer slice load failed (non-fatal): ' + e.message);
    }
  } else if (personaSlug === 'anthony-raines' && !BEAT_BUILDERS[personaSlug]) {   // pipeline.111: off BEAT_BUILDERS, the old scored pick
    try {
      const { loadAnthonySlice } = require(path.join(__dirname, 'buildAnthonySlice'));
      anthonySlice = loadAnthonySlice(cycle);
      if (anthonySlice && !anthonySlice.empty) {
        story = anthonySlice.story || story;
        approach = anthonySlice.approach || approach;
        log('anthony slice loaded — pulse ' + anthonySlice.pulse.className +
          ' score ' + anthonySlice.pulse.score +
          ' foil ' + (anthonySlice.pulse.foilNumber || '—'));
      }
    } catch (e) {
      log('anthony slice load failed (non-fatal): ' + e.message);
    }
  } else if (personaSlug === 'hal-richmond' && !BEAT_BUILDERS[personaSlug]) {   // pipeline.118 fix 2: off BEAT_BUILDERS, the old scored pick
    try {
      const { loadHalSlice } = require(path.join(__dirname, 'buildHalSlice'));
      halSlice = loadHalSlice(cycle);
      if (halSlice && !halSlice.empty) {
        story = halSlice.story || story;
        approach = halSlice.approach || approach;
        log('hal slice loaded — pulse ' + halSlice.pulse.className +
          ' score ' + halSlice.pulse.score +
          ' close ' + (halSlice.pulse.closingNote || '—'));
      }
    } catch (e) {
      log('hal slice load failed (non-fatal): ' + e.message);
    }
  } else if (personaSlug === 'tanya-cruz') {
    try {
      const { loadTanyaSlice } = require(path.join(__dirname, 'buildTanyaSlice'));
      tanyaSlice = loadTanyaSlice(cycle);
      if (tanyaSlice && !tanyaSlice.empty) {
        story = tanyaSlice.story || story;
        approach = tanyaSlice.approach || approach;
        log('tanya slice loaded — pulse ' + tanyaSlice.pulse.className +
          ' score ' + tanyaSlice.pulse.score);
      }
    } catch (e) {
      log('tanya slice load failed (non-fatal): ' + e.message);
    }
  } else if (personaSlug === 'nia-rook-weekly') {
    // (e) NEXT BUILD: direct --persona invocation, never fanout — no assign.story
    // to inherit, so this branch is the ONLY place the weekly digest's story is
    // built. Frozen to disk so wake-2/wake-3 read the same roster wake-1 saw.
    try {
      const { buildNiaWeeklySlice, writeNiaWeeklySlice } = require(path.join(__dirname, 'buildNiaSlice'));
      const weeklySlice = buildNiaWeeklySlice(cycle);
      if (weeklySlice && !weeklySlice.empty) {
        writeNiaWeeklySlice(cycle, weeklySlice);
        story = weeklySlice.story || story;
        log('nia weekly slice loaded — pilots ' + weeklySlice.pilots.length + ' (' +
          weeklySlice.pilots.map(p => p.name).join(', ') + ')');
      }
    } catch (e) {
      log('nia weekly slice load failed (non-fatal): ' + e.message);
    }
  } else if (personaSlug === 'simon-leary' && !BEAT_BUILDERS[personaSlug]) {   // pipeline.126: off BEAT_BUILDERS, the old scored pick
    try {
      const { loadSimonSlice } = require(path.join(__dirname, 'buildSimonSlice'));
      simonSlice = loadSimonSlice(cycle);
      if (simonSlice && !simonSlice.empty) {
        story = simonSlice.story || story;
        approach = simonSlice.approach || approach;
        log('simon slice loaded — pulse ' + simonSlice.pulse.className +
          ' score ' + simonSlice.pulse.score);
      }
    } catch (e) {
      log('simon slice load failed (non-fatal): ' + e.message);
    }
  } else if ((desk === 'business' || personaSlug === 'mason-ortega') && !BEAT_BUILDERS[personaSlug]) {
    // pipeline.68: beat slice from the dump. A missing or stale dump throws —
    // the seat does not run on the old signal-only slice or on nothing.
    const { loadEconomicSlice } = require(path.join(__dirname, 'buildEconomicSlice'));
    economicSlice = loadEconomicSlice(cycle, { foodFilter: personaSlug === 'mason-ortega' && !BEAT_BUILDERS[personaSlug] });
    if (economicSlice && !economicSlice.empty) {
      story = economicSlice.story || story;
      approach = economicSlice.approach || approach;
      log('economic slice loaded [' + economicSlice.variant + '] — hood ' + economicSlice.hood +
        ' businesses ' + economicSlice.businesses.length +
        ' workers ' + economicSlice.story.citizens.length);
    }
  } else if (personaSlug && EVENING_SLUGS[personaSlug]) {
    try {
      const {
        loadEveningSlice, assignmentFromSlice
      } = require(path.join(__dirname, 'buildEveningSlice'));
      eveningSlice = loadEveningSlice(cycle);
      if (eveningSlice && !eveningSlice.empty) {
        const from = assignmentFromSlice(eveningSlice, personaSlug);
        if (from) {
          // Graye keeps a prior non-faith story when pack has no faith heat.
          if (personaSlug === 'elliot-graye' && from.pulse &&
              from.pulse.className !== 'faith-overlap' && story) {
            approach = from.approach || approach;
          } else {
            story = from.story || story;
            approach = from.approach || approach;
          }
          eveningSlice = Object.assign({}, eveningSlice, {
            prewrite: from.packetPrewrite || eveningSlice.prewrite,
            packetSeat: {
              persona: personaSlug,
              bag: from.bag,
              bagDoc: from.bagDoc,
              pulseClass: from.pulse && from.pulse.className,
              pulseLabel: from.pulse && from.pulse.label,
            }
          });
        }
        log('evening slice loaded — pulse ' +
          (eveningSlice.pulse && eveningSlice.pulse.className) +
          ' score ' + (eveningSlice.pulse && eveningSlice.pulse.score) +
          ' bag=' + ((from && from.bag) ||
            (eveningSlice.recommend && eveningSlice.recommend.bag) || '—'));
      }
    } catch (e) {
      log('evening slice load failed (non-fatal): ' + e.message);
    }
  } else if (personaSlug && BEAT_BUILDERS[personaSlug]) {
    // pipeline.68 Task 4 — the journalist's own beat slice. No try/catch: a
    // missing or stale dump fails this one wake, loudly, and nothing else.
    const { loadSlice } = require(path.join(__dirname, BEAT_BUILDERS[personaSlug]));
    beatSlice = loadSlice(cycle);
    if (beatSlice && !beatSlice.empty) {
      story = beatSlice.story || story;
      approach = beatSlice.approach || approach;
      log('beat slice loaded [' + beatSlice.kind + '] — ' + personaSlug + ' hood ' + (beatSlice.hood || '—') +
        ' facts ' + beatSlice.facts.length + ' people ' + beatSlice.citizens.length);
    }
  } else if (personaSlug && /^(carmen-delaine|luis-navarro)$/.test(personaSlug)) {
    try {
      const { loadCivicDomainSlice, packetForPersona } = require(path.join(__dirname, 'buildCivicDomainSlice'));
      civicDomainSlice = loadCivicDomainSlice(cycle);
      const packet = packetForPersona(civicDomainSlice, personaSlug);
      if (packet) {
        story = packet.story || story;
        approach = packet.approach || approach;
        civicDomainSlice = Object.assign({}, civicDomainSlice, { packetSeat: packet });
        log('civic-domain slice loaded — ' + personaSlug + ' pulse ' + packet.pulse.className +
          ' ref ' + packet.pulse.source);
      }
    } catch (e) { log('civic-domain slice load failed (non-fatal): ' + e.message); }
  }
  // The culture-lane seats (kai/sharon/maria) ride the evening pack AND their
  // own beat slice (2026-09-14 culture lane): the else-if chain above serves
  // the pack, this serves the slice. The slice leads the typed packet
  // (selectTypedSlice reads beatSlice first); the pack stays as texture.
  // No try/catch — same rule as every beat seat: a missing/stale dump fails
  // this one wake, loudly, and nothing else.
  if (!beatSlice && personaSlug && BEAT_BUILDERS[personaSlug]) {
    const { loadSlice } = require(path.join(__dirname, BEAT_BUILDERS[personaSlug]));
    const bs = loadSlice(cycle);
    if (bs && !bs.empty) {
      beatSlice = bs;
      story = beatSlice.story || story;
      approach = beatSlice.approach || approach;
      log('beat slice loaded [' + beatSlice.kind + '] — ' + personaSlug + ' hood ' + (beatSlice.hood || '—') +
        ' facts ' + beatSlice.facts.length + ' people ' + beatSlice.citizens.length);
    }
  }
  let angleRead = null;
  let inputPacket = null;
  const typedSlice = selectTypedSlice([beatSlice, jaxSlice, pslayerSlice, anthonySlice,
    halSlice, tanyaSlice, simonSlice, economicSlice, safetySlice, eveningSlice, civicDomainSlice]);
  const sourcingPool = PACKET_ACTIVE && story
    ? sourcingModes.buildPool({ mode: ACTIVE_WAKE_PACKAGE
      ? wakePackages.sourcingFor(ACTIVE_WAKE_PACKAGE) : 'named',
      story, slice: typedSlice, cycle, seat: personaSlug || '', root: ROOT })
    : null;
  if (asker) {
    const brief = story ? citizenBrief(story.citizens, story.popids) : { names: [], profiles: [] };
    // grok 2026-08-06: persona + stink seed → lead with the contradiction (not free
    // digest only, not civic "official action first"). Roster + story stays EIC-fixed.
    // Persona without story keeps the original smells-off digest ask.
    // grok 2026-08-07: p-slayer gets fan-heat ask (not Jax stink register).
    let ask;
    if (persona && personaSlug === 'p-slayer' && story && !BEAT_BUILDERS[personaSlug]) {
      const sceneBits = [];
      if (pslayerSlice) {
        if (pslayerSlice.pulse) {
          sceneBits.push('PULSE CLASS: ' + pslayerSlice.pulse.className + ' · score ' + pslayerSlice.pulse.score);
          if (pslayerSlice.pulse.record) {
            sceneBits.push('RECORD/STREAK: ' + pslayerSlice.pulse.record + ' / ' + (pslayerSlice.pulse.streak || '—'));
          }
          if (pslayerSlice.pulse.fanSentiment) {
            sceneBits.push('FAN SENTIMENT: ' + pslayerSlice.pulse.fanSentiment +
              (pslayerSlice.pulse.mood ? ' · mood ' + pslayerSlice.pulse.mood : ''));
          }
        }
        if (pslayerSlice.charge) {
          sceneBits.push('BAG MODES: ' + (pslayerSlice.charge.bagModes || []).map(m => m.id + ' ' + m.name).join('; '));
          sceneBits.push('FAN CHARGE: ' + pslayerSlice.charge.fanCharge);
          if (pslayerSlice.charge.foilNumber) sceneBits.push('FOIL NUMBER: ' + pslayerSlice.charge.foilNumber);
        }
        if (pslayerSlice.friction) {
          sceneBits.push('FRICTION A: ' + pslayerSlice.friction.a);
          sceneBits.push('FRICTION B: ' + pslayerSlice.friction.b);
          sceneBits.push('FRAME: ' + pslayerSlice.friction.frame);
        }
        if (pslayerSlice.priorTakes && pslayerSlice.priorTakes.length) {
          sceneBits.push('PRIOR TAKES (eat or double down):');
          for (const p of pslayerSlice.priorTakes.slice(0, 3)) {
            sceneBits.push('  - C' + (p.cycle != null ? p.cycle : '?') + ' ' + p.headline + ' [' + p.why + ']');
          }
        }
      }
      ask = 'You\'re ' + asker.name + '. This is the fan-heat pulse you\'re writing into — not the press box:\n' +
        'PULSE: ' + (story.angle || story.label) +
        (story.pulseClass ? '\nCLASS: ' + story.pulseClass : '') +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (brief.names.length ? '\nPLAYERS / NAMES (feed + ledger — do not invent):\n' +
          brief.names.map(n => '  - ' + n).join('\n') : '') +
        (story.hood ? '\nWHERE (feed neighborhood): ' + story.hood : '') +
        (sceneBits.length ? '\nCHARGE PACK:\n' + sceneBits.join('\n') : '') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nIn your own voice (I/we): what does this feel like in the stands, which charge-bag mode you\'re riding, ' +
        'and what prior take you\'re eating or doubling down on? Name the friction pivot. ' +
        'Do not open with FO process or Anthony board math. One heat. End on dare, confession, or update.';
    } else if (persona && personaSlug === 'anthony-raines' && story && !BEAT_BUILDERS[personaSlug]) {
      const sceneBits = [];
      if (anthonySlice && !anthonySlice.empty) {
        if (anthonySlice.pulse) {
          sceneBits.push('PULSE CLASS: ' + anthonySlice.pulse.className + ' · score ' + anthonySlice.pulse.score);
          if (anthonySlice.pulse.foilNumber) sceneBits.push('FOIL (feed): ' + anthonySlice.pulse.foilNumber);
          if (anthonySlice.pulse.record) {
            sceneBits.push('RECORD/STREAK: ' + anthonySlice.pulse.record + ' / ' +
              (anthonySlice.pulse.streak || '—'));
          }
        }
        if (anthonySlice.bag && anthonySlice.bag.tools) {
          sceneBits.push('BAG TOOLS: ' + anthonySlice.bag.tools.map(t => t.id + ' ' + t.name).join('; '));
        }
        if (anthonySlice.bag && anthonySlice.bag.claim) sceneBits.push('CLAIM: ' + anthonySlice.bag.claim);
        if (anthonySlice.prewrite && anthonySlice.prewrite.lineFacts) {
          sceneBits.push('LINE FACTS:');
          for (const f of anthonySlice.prewrite.lineFacts.slice(0, 4)) sceneBits.push('  - ' + f);
        }
        if (anthonySlice.prewrite && anthonySlice.prewrite.missing) {
          sceneBits.push('MISSING: ' + anthonySlice.prewrite.missing.slice(0, 3).join('; '));
        }
      }
      ask = 'You\'re ' + asker.name + '. This is the analytic board pulse — not the bleachers:\n' +
        'PULSE: ' + (story.angle || story.label) +
        (story.pulseClass ? '\nCLASS: ' + story.pulseClass : '') +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (brief.names.length ? '\nPLAYERS / NAMES (feed + ledger — do not invent):\n' +
          brief.names.map(n => '  - ' + n).join('\n') : '') +
        (story.hood ? '\nWHERE: ' + story.hood : '') +
        (sceneBits.length ? '\nBOARD PACK:\n' + sceneBits.join('\n') : '') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nIn third person: what is the one evaluative claim, which bag tools you ride, and which feed line numbers ' +
        'must appear? Do not open with fan we or Hal elegy. Never invent x-stats. One argument spine.';
    } else if (persona && personaSlug === 'hal-richmond' && story && !BEAT_BUILDERS[personaSlug]) {
      const sceneBits = [];
      if (halSlice && !halSlice.empty) {
        if (halSlice.pulse) {
          sceneBits.push('PULSE CLASS: ' + halSlice.pulse.className + ' · score ' + halSlice.pulse.score);
          sceneBits.push('CLOSING NOTE: ' + halSlice.pulse.closingNote);
          if (halSlice.pulse.foilNumber) sceneBits.push('RECEIPT (feed): ' + halSlice.pulse.foilNumber);
        }
        if (halSlice.bag && halSlice.bag.modes) {
          sceneBits.push('BAG MODES: ' + halSlice.bag.modes.map(m => m.id + ' ' + m.name).join('; '));
        }
        if (halSlice.bag && halSlice.bag.historicalAnchor) {
          sceneBits.push('HISTORICAL ANCHOR: ' + halSlice.bag.historicalAnchor);
        }
        if (halSlice.prewrite && halSlice.prewrite.presentFacts) {
          sceneBits.push('PRESENT FACTS:');
          for (const f of halSlice.prewrite.presentFacts.slice(0, 4)) sceneBits.push('  - ' + f);
        }
        if (halSlice.priorTakes && halSlice.priorTakes.length) {
          sceneBits.push('PRIOR FILINGS:');
          for (const p of halSlice.priorTakes.slice(0, 3)) {
            sceneBits.push('  - C' + (p.cycle != null ? p.cycle : '?') + ' ' + p.headline);
          }
        }
      }
      ask = 'You\'re ' + asker.name + '. This is the archive pulse — present fact first, then time:\n' +
        'PULSE: ' + (story.angle || story.label) +
        (story.pulseClass ? '\nCLASS: ' + story.pulseClass : '') +
        (story.closingNote ? '\nCLOSING NOTE: ' + story.closingNote : '') +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (brief.names.length ? '\nPLAYERS / NAMES (feed + ledger — do not invent):\n' +
          brief.names.map(n => '  - ' + n).join('\n') : '') +
        (story.hood ? '\nWHERE: ' + story.hood : '') +
        (sceneBits.length ? '\nARCHIVE PACK:\n' + sceneBits.join('\n') : '') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nIn third person: name the present fact, the origin you will read from the archive before you write him, ' +
        'and the closing note you ride. Not fan we. Not Anthony board. Not business storefront. Not wire copy.';
    } else if (((desk === 'business' || personaSlug === 'mason-ortega') && !BEAT_BUILDERS[personaSlug]) && story && economicSlice && !economicSlice.empty) {
      const food = economicSlice.variant === 'food';
      const sceneBits = economicSlice.prewrite.anchorFacts.slice();
      for (const sd of (economicSlice.seeds || []).slice(0, 2)) {
        for (const e of sd.citizenEvents.slice(0, 3)) sceneBits.push('ENGINE COLOUR: ' + e);
      }
      ask = 'You\'re ' + asker.name + '. This is ' + economicSlice.hood + (food ? ' — its kitchens' : ' — its businesses') +
        ' and the people who work there, straight off the ledger:\n' +
        'ANGLE: ' + (story.angle || story.label) +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (brief.names.length ? '\nNAMES ON THE SLICE (real — never invent another):\n' + brief.names.map(n => '  - ' + n).join('\n') : '') +
        '\nWHERE: ' + economicSlice.hood +
        (sceneBits.length ? '\n' + (food ? 'KITCHENS' : 'BUSINESSES') + ' AND WHO WORKS THERE:\n' + sceneBits.map(b => '  - ' + b).join('\n') : '') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        (food
          ? '\n\nIn your own voice: which kitchen are you standing in, whose shift is it, and what is true about the work tonight? ' +
            'The room, the regulars, the pace, the worry — yours to paint. One kitchen. Not a review. Not multi-voice culture average.'
          : '\n\nIn your own voice: which business are you standing in, who on the roster is your source, and what is true about the block? ' +
            'The counter, the hiring board, the worry — yours to paint. One claim about how the block is moving. Not civic process filler.');
    } else if (persona && EVENING_SLUGS[personaSlug] && story) {
      const sceneBits = [];
      if (eveningSlice && !eveningSlice.empty) {
        if (eveningSlice.pulse) {
          sceneBits.push('TOP PULSE: ' + eveningSlice.pulse.className + ' · score ' + eveningSlice.pulse.score +
            ' · ' + eveningSlice.pulse.label);
        }
        if (story.pulseClass) sceneBits.push('YOUR PULSE CLASS: ' + story.pulseClass);
        if (eveningSlice.recommend && eveningSlice.recommend.bag) {
          sceneBits.push('RECOMMENDED BAG: ' + eveningSlice.recommend.bag +
            (eveningSlice.recommend.slug ? ' (`' + eveningSlice.recommend.slug + '`)' : ''));
        }
        const t = eveningSlice.texture || {};
        if ((t.restaurants || []).length) {
          sceneBits.push('RESTAURANTS: ' +
            t.restaurants.map(v => v.name + (v.hood ? ' (' + v.hood + ')' : '')).join('; '));
        }
        if ((t.nightlife || []).length) {
          sceneBits.push('NIGHTLIFE: ' +
            t.nightlife.map(v => v.name + (v.hood ? ' (' + v.hood + ')' : '')).join('; '));
        }
        if (t.nightlifeMeta && t.nightlifeMeta.vibe) {
          sceneBits.push('NIGHT META: volume ' + (t.nightlifeMeta.volume ?? '—') +
            ', vibe ' + t.nightlifeMeta.vibe + ', movement ' + (t.nightlifeMeta.movement || '—'));
        }
        if ((t.cityEvents || []).length) sceneBits.push('CITY EVENTS: ' + t.cityEvents.join('; '));
        if ((eveningSlice.signals && eveningSlice.signals.sightings || []).length) {
          for (const s of eveningSlice.signals.sightings.slice(0, 3)) {
            sceneBits.push('SIGHTING: ' + (s.name || '?') + (s.venue ? ' @ ' + s.venue : ''));
          }
        }
      }
      ask = 'You\'re ' + asker.name + '. This is the evening-life pulse you\'re writing into — named places only:\n' +
        'PULSE: ' + (story.angle || story.label) +
        (story.pulseClass ? '\nCLASS: ' + story.pulseClass : '') +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (story.venue || story.named ? '\nNAMED: ' + (story.venue || story.named) : '') +
        (brief.names.length ? '\nNAMES (packet only — do not invent):\n' +
          brief.names.map(n => '  - ' + n).join('\n') : '') +
        (story.hood ? '\nWHERE: ' + story.hood : '') +
        (sceneBits.length ? '\nEVENING PACK:\n' + sceneBits.join('\n') : '') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nIn your own voice: which named room or sighting are you standing in, what is true there tonight, ' +
        'and what question or image ends the piece? Never invent venues or employees. One pulse. Not multi-voice culture average.';
    } else if (persona && civicDomainSlice && civicDomainSlice.packetSeat && story) {
      const packet = civicDomainSlice.packetSeat;
      const sceneBits = [
        'DOMAIN: ' + packet.seat.domain,
        'PULSE: ' + packet.pulse.label,
        'ANCHORS:\n' + packet.prewrite.anchorFacts.map(f => '  - ' + f).join('\n')
      ];
      if (packet.candidates.length > 1) {
        sceneBits.push('OTHER CANDIDATES:\n' + packet.candidates.slice(1, 4)
          .map(candidate => '  - ' + candidate.label + ' [' + candidate.ref + ']').join('\n'));
      }
      ask = 'You\'re ' + asker.name + '. This is the supplied civic-domain record for your solo beat:\n' +
        'SIGNAL: ' + (story.angle || story.label) +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (brief.names.length ? '\nAFFECTED CITIZENS (packet only):\n' + brief.names.map(n => '  - ' + n).join('\n') : '') +
        (story.hood ? '\nWHERE: ' + story.hood : '') +
        '\nCIVIC DOMAIN PACK:\n' + sceneBits.join('\n') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nIn your own beat voice: state the one record-backed claim, identify what remains unestablished, ' +
        'and name the next record or affected resident to pursue. No invented official action, metrics, votes, or outcomes. One civic domain story, not a desk roundup.';
    } else if (persona && beatSlice && !beatSlice.empty && story) {
      // pipeline.68 Task 4 — the journalist's own beat slice (legacy free-text ask;
      // under packet-v2 the typed packet below replaces it).
      const facts = beatSlice.prewrite.anchorFacts.slice(0, beatSlice.prewrite.factCap || 12);
      ask = 'You\'re ' + asker.name + '. This is your ' + beatSlice.seat.domain + ' beat this cycle, straight off the record:\n' +
        'ANGLE: ' + (story.angle || story.label) +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (beatSlice.hood ? '\nWHERE: ' + beatSlice.hood : '') +
        (facts.length ? '\nFACTS (real — every line is a row on the record):\n' + facts.map(f => '  - ' + f).join('\n') : '') +
        (brief.names.length ? '\nPEOPLE ON THE RECORD (your sources — never invent another):\n' + brief.names.map(n => '  - ' + n).join('\n') : '') +
        (beatSlice.prewrite.note ? '\nNOTE: ' + beatSlice.prewrite.note : '') +
        ((beatSlice.prewrite.pageVoices || []).length ? '\nTHE PAGES SAY (the citizens\' own words — colour and sourcing, never a number in print):\n' +
          beatSlice.prewrite.pageVoices.slice(0, 5).map(v => '  - ' + v).join('\n') : '') +
        '\nTHE ROOM IS YOURS: ' + beatSlice.prewrite.roomIsYours +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nIn your own voice: which row are you standing in, who on the record is your source, and what is true there today? One beat, one claim, the room painted freely.';
    } else if (persona && story) {
      const sceneBits = [];
      if (jaxSlice && jaxSlice.scene) {
        if (jaxSlice.scene.weather) sceneBits.push('WEATHER: ' + jaxSlice.scene.weather);
        if (jaxSlice.scene.neighborhoodTexture) sceneBits.push('HOOD TEXTURE: ' + jaxSlice.scene.neighborhoodTexture);
        if (jaxSlice.contradiction) {
          sceneBits.push('CONTRADICTION A: ' + jaxSlice.contradiction.a);
          sceneBits.push('CONTRADICTION B: ' + jaxSlice.contradiction.b);
        }
      }
      ask = 'You\'re ' + asker.name + '. Something stinks and this is the lead you\'re not walking past:\n' +
        'STINK: ' + (story.angle || story.label) +
        (story.stinkClass ? '\nCLASS: ' + story.stinkClass : '') +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (brief.names.length ? '\nAFFECTED CITIZENS (real, from the record): ' + brief.names.join('; ') : '') +
        (brief.profiles.length ? '\nWHO THEY ARE (ledger — RoleType immutable):\n' + brief.profiles.map(p => '  - ' + p).join('\n') : '') +
        (story.hood ? '\nWHERE: ' + story.hood : '') +
        (sceneBits.length ? '\nSCENE PACK:\n' + sceneBits.join('\n') : '') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nIn your own voice: what does not line up, who should answer, and what question ends the piece? ' +
        'Hook your wall posts for continuity (do not amnesia). Color the room from the scene pack without inventing careers or named people. ' +
        'Do not file a process roundup. One stink. Name names of canon officials only.';
    } else if (!persona && story) {
      ask = 'You\'re ' + asker.name + ', ' + desk + ' desk. Your editor just handed you today\'s assignment:\n' +
        'ASSIGNED ANGLE: ' + (story.angle || story.label) +
        (story.hookLine ? '\nHOOK: ' + story.hookLine : '') +
        (brief.names.length ? '\nAFFECTED CITIZENS (real, from the record): ' + brief.names.join('; ') : '') +
        (brief.profiles.length ? '\nWHO THEY ARE (ledger — plan around who they actually are):\n' + brief.profiles.map(p => '  - ' + p).join('\n') : '') +
        (story.hood ? '\nWHERE: ' + story.hood : '') +
        (approach ? '\n\n' + approach : '') +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nThe angle is fixed — the story is yours to create from it. In your own voice: how do you ' +
        'chase this today? What will you verify in the record first, and who do you want to talk to?';
    } else {
      ask = 'You\'re ' + asker.name + ', between stories. This is the ' + desk + ' beat\'s raw signal this cycle:\n' + digest +
        (asker._wallSnippet ? '\n\n' + asker._wallSnippet : '') +
        '\n\nWhat\'s smelling off to you? Point at the ONE thing nobody\'s touching — and name who should answer for it.';
    }
    if (PACKET_ACTIVE) {
      inputPacket = livedPacket.buildAnglePacket({
        cycle, desk, reporter: asker, story, approach,
        slice: typedSlice, lane,
        candidates: sourcingPool ? sourcingPool.candidates : [],
        ...(FREE_ANGLE ? { free: Object.assign(FREE_ANGLE === 'free-week' ? { week: cityWeekLines(cycle) } : { rows: true },
          // agy 2026-11-25 #5.2: a records seat interviews nobody, so its plan is not told it may name people
          ACTIVE_WAKE_PACKAGE && wakePackages.sourcingFor(ACTIVE_WAKE_PACKAGE) === 'records' ? { interviews: false } : {},
          // pipeline.111 (2026-11-24, Nia's first day on her seat file: "free W1 Packet has nothing on the record"): the
          // UNDOCKED record is its lane entries, not a prewrite summary — every episode and the standings are her rows
          (desk === 'undocked' || desk === 'undocked-digest') ? { week: undockedRecordLines(lane) } : {},
          { background: testBackground() }) } : {}),
      });
      ask = livedPacket.prompt(inputPacket);
      // pipeline.77 — the reward-loop group reads its own last grade before planning. A test-shell seat with
      // nothing assigned is told nothing about how to plan.
      if (!FREE_ANGLE && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.rewardLoop && asker && asker.popid) {
        try {
          const { recentPage_ } = require(path.join(ROOT, 'lib', 'citizenPage'));
          const page = await recentPage_(asker.popid, 12);
          const last = lastGradedLine((page && page.results || []).map(d => ({ content: d.content, customId: d.customId, metadata: d.metadata })),
            ACTIVE_WAKE_PACKAGE.persona);
          if (last) {
            ask += '\n\nYour last piece came back from the desk ' + last.replace(/^graded:/, 'graded') +
              '. Plan this one so it does what the contract asks.';
            log('reward loop: last grade read — ' + last);
          } else log('reward loop: no graded line on the page yet');
        } catch (e) { log('reward loop grade read failed (non-fatal): ' + e.message); }
      }
    }
    // builder 2026-12-19: a seat that picks its own story is told who the paper has just written about (lib/recentlyProfiled).
    // In this morning's prompt only, never on the record. Not the sports and UNDOCKED seats (their people are the beat) and
    // not Lives (its record hands it the people).
    if (PACKET_ACTIVE && FREE_ANGLE && !/^(sports|undocked)/.test(desk) && personaSlug !== 'tamsin-pruitt') {
      try {
        const RP = require('../lib/recentlyProfiled');
        const recent = RP.recentlyProfiled(ROOT, cycle);
        if (recent.length) { ask += '\n\n' + RP.noticeLine(recent); log('recently written about: ' + recent.map(r => r.name).join(', ')); }
      } catch (e) { log('recently written about: read failed (non-fatal): ' + e.message); }
    }
    // pipeline.122 Task 5: every seat with a persona hears Saturday's read of its last Cycle. Not in a test shell.
    if (PACKET_ACTIVE && !TEST_SHELL && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.persona) {
      try {
        const line = saturdayReadLine(readJson(path.join(ROOT, 'output', 'edition_curation_c' + (Number(cycle) - 1) + '.json')), ACTIVE_WAKE_PACKAGE.persona);
        if (line) { ask += '\n\n' + line; log('saturday read told: ' + line); }
        else log('saturday read: nothing for this seat from c' + (Number(cycle) - 1));
      } catch (e) { log('saturday read line failed (non-fatal): ' + e.message); }
    }
    log('asking ' + asker.name + ' (' + asker.popid + ') ' +
      (PACKET_ACTIVE ? 'for a typed reporter plan...' : 'what smells off...'));
    const angleModel = ANGLE_MODEL_OVERRIDE ||
      (ACTIVE_WAKE_PACKAGE ? wakePackages.routeFor(ACTIVE_WAKE_PACKAGE, 'angle').model : null);
    // One resample on a bad sample (S388). Before this the block was straight-line:
    // a single unlucky generation threw here and killed the whole wake, because
    // report and write both hard-depend on the angle artifact. 2026-08-21 is the
    // proof — Hal Richmond failed W1 once and the day recorded three red rows off
    // one bad draw. Deliberately a PLAIN resample on the same prompt: feeding the
    // validation error back to the model would teach it to keyword-stuff whatever
    // the checker greps for, which is precisely the drift the checker exists to
    // catch. A resample fixes an unlucky draw; it cannot fix a reporter genuinely
    // off-assignment, and that one still fails closed on the second attempt.
    const ANGLE_ATTEMPTS = 2;
    let angleErr = null;
    SEAT_CHECKS = { stage: 'angle', capHits: 0 };
    let lastAngleRaw = null;
    for (let attempt = 1; attempt <= ANGLE_ATTEMPTS; attempt++) {
      lastAngleRaw = null;
      try {
        // A single argv string is capped at 128 KiB (MAX_ARG_STRLEN); Ines's whole-roster Voices ask
        // (244 citizens with page excerpts, ~390 KB) tripped E2BIG on 2026-10-28 and she never wrote.
        // Over the cap the ask goes on stdin (citizenVoice --stdin); under it nothing changes.
        const askOnStdin = Buffer.byteLength(ask, 'utf8') > ASK_ARGV_MAX;
        SEAT_SLUG = personaSlug;
        const out = SEAT_FILE ? JSON.stringify(await seatMorningPlan(asker, ask, angleModel, seatReasoning() ? 8000 : 4000, cycle)) : execFileSync('node', [path.join(ROOT, 'scripts', 'citizenVoice.js'),
          '--pop=' + asker.popid, ...(askOnStdin ? ['--stdin'] : ['--ask=' + ask]), '--cycle=' + cycle, '--json',
          '--cls=W3',   // infrastructure.21 Task 3: the reporter's morning is billed as W3, not as a citizen speaking
          '--reporter-morning',   // infrastructure.21 Task 2: her plan on the angle model (citizenVoice generate), not a citizen's answer
          // pipeline.111: the reporter's morning plan on her seat file, not her citizen life (citizenVoice --seat-file).
          ...(SEAT_FILE ? ['--seat-file=' + SEAT_FILE] : []),
          ...(SEAT_FILE && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatEssence === false ? ['--no-essence'] : []),   // bio = the seat file only
          ...(PACKET_ACTIVE ? ['--evidence-bound'] : []),
          ...(angleModel ? ['--model=' + angleModel] : []),
          // pipeline.74 — 700 truncated DeepSeek v4-flash plans mid-JSON (7 of 12 calls stopped at
          // exactly 700, 10-13/10-14; resample hit the same wall). Its whole plans ran 532–658+ where
          // deepseek-chat ran 353–547. A cut plan is worthless; the chase is clipped to 700 chars downstream.
          // pipeline.111: a seat-file reporter's plan reads the whole record; Sonnet 5.5 spent 1600 before its JSON
          // closed (Maria, test shell 2026-11-22, finish=length twice).
          '--max-tokens=' + (SEAT_FILE ? '4000' : PACKET_ACTIVE ? '1600' : '320')],
          { cwd: ROOT, encoding: 'utf8', timeout: 300000, ...(askOnStdin ? { input: ask } : {}) });
        const outTrim = out.trim();
        // tolerate dotenv banner lines before the JSON — line-anchored: the rotating
        // dotenv tip sometimes contains "{ debug: true }" mid-line, so first-'{' slicing
        // randomly broke here ("Expected property name or '}' at position 2").
        const jsonStart = outTrim.search(/^\{/m);
        if (jsonStart === -1) throw new Error('citizenVoice --json returned no JSON envelope: ' + outTrim.slice(0, 200));
        const r = JSON.parse(outTrim.slice(jsonStart));
        if (angleCapHit(r.usage)) {
          SEAT_CHECKS.capHits++;
          angleCapHits++;
          log('angle attempt ' + attempt + ' CAP HIT: completion=' + r.usage.completion + ' of max ' + r.usage.maxTokens +
            (r.usage.finish ? ' (finish=' + r.usage.finish + ')' : ''));
        }
        lastAngleRaw = String(r.text);
        const plan = PACKET_ACTIVE ? livedPacket.validateAngleOutput(r.text, inputPacket) : null;
        // pipeline.77 (codex #4): the grade is feedback for planning, never plan text that rides to W3.
        if (plan && /\bgraded:?\s*\d\s*\/\s*[34]\b/i.test(JSON.stringify(plan))) {   // out of 3 from 2026-11-11 (codex F5)
          throw new Error('W1 plan echoes the desk grade — resampling');
        }
        const passed = !!(plan && plan.pass);   // test shell, nothing assigned: the seat's reason is its whole answer
        angleRead = { name: r.name, popid: r.popId,
          text: passed ? plan.why : (PACKET_ACTIVE ? livedPacket.reporterChaseText(plan) : r.text),
          ...(plan ? { plan } : {}) };
        if (PACKET_ACTIVE && !passed && livedPacket.chaseIsJsonShaped(angleRead.text)) {
          throw new Error('W1 chase is JSON-shaped — refusing to write story §2');
        }
        log('angle read: "' + String(r.text).replace(/\s+/g, ' ').slice(0, 140) + '..."' +
          (attempt > 1 ? ' [resample ' + attempt + '/' + ANGLE_ATTEMPTS + ']' : ''));
        angleErr = null;
        break;
      } catch (e) {
        angleErr = e;
        angleRead = null;
        if (lastAngleRaw) log('angle attempt ' + attempt + ' raw output: ' + lastAngleRaw.replace(/\s+/g, ' ').slice(0, 400));
        if (attempt < ANGLE_ATTEMPTS) {
          log('angle attempt ' + attempt + '/' + ANGLE_ATTEMPTS + ' failed: ' +
            String(e && e.message || e).replace(/\s+/g, ' ').slice(0, 160) + ' — resampling');
        }
      }
    }
    // Still fails closed: the last error propagates unchanged, so a real
    // off-assignment plan lands in flagged/ exactly as it did before.
    if (angleErr) throw angleErr;
  }
  // Task 2.5.3 §2 — canon research through the 2.5.5 tool loop, validated
  // deterministically. Non-fatal: a research failure never kills the wake.
  // The persona gate is deliberate (pipeline.75 decision, engine-sheet 2026-10-14): the researcher
  // runs a live canon_search tool loop, and every scheduled fan-out seat is a persona seat whose
  // Packet is the evidence boundary (ADR-0017, zero live research tools at W3). It runs on the
  // non-persona desk wake — benchmarks and evaluations (business C110, 2026-10-06/07). Putting it
  // on persona seats rides the builder's tools decision (pipeline.75 A/B), not a code call.
  // Test shell, nothing assigned: the seat's own pick is the story the report and write stages carry
  // ("W1 owns the assignment"); a pass leaves no story and ends the seat's day.
  const ownPlan = FREE_ANGLE && angleRead && angleRead.plan;
  let reporterPicks = [];
  if (ownPlan && ownPlan.pass) {
    story = null;
    approach = null;
    console.log('[angle] ' + personaSlug + ' passes the day — ' + ownPlan.why);
  } else if (ownPlan) {
    // agy 2026-11-25 #2: the people W1 showed (the plan packet caps them at peopleCap), not the whole pool — a pick past
    // the cap is a pick of their own and rides as one, or W2 (which matches the pool to W1's list) drops it
    const byPop = new Map(((inputPacket && inputPacket.exposure && inputPacket.exposure.candidates) || []).map(c => [c.pop, c]));
    // pipeline.111 (builder 2026-11-25: "take the restriction out, keep the cap"): a pick outside the record's people
    // rides to W2 as its own candidate, asked from their own life
    reporterPicks = ownPlan.targets.filter(t => t && t.pop && !byPop.has(t.pop))
      .map(t => livedPacket.reporterPickCandidate(t, cycle)).filter(Boolean);
    for (const c of reporterPicks) byPop.set(c.pop, c);
    if (reporterPicks.length) log('own picks outside the record: ' + reporterPicks.map(c => c.name + ' (' + c.pop + ')').join(', '));
    const pops = ownPlan.targets.map(t => t.pop);
    story = { kind: 'own-pick', ref: 'own pick, C' + cycle, label: ownPlan.focus, angle: ownPlan.focus, hood: null,
      citizens: pops.map(pop => ((byPop.get(pop) && byPop.get(pop).name) || pop) + ' (' + pop + ')'), popids: pops };
    approach = null;
  }
  let canonResearch = null;
  if (!persona && story) {
    try { canonResearch = await runCanonResearch(cycle, desk, story, asker, stem); }
    catch (e) { log('canon research failed (non-fatal): ' + e.message); }
  }
  const anglePath = path.join(COMPARE, stem + 'angle.json');
  fs.mkdirSync(COMPARE, { recursive: true });
  fs.writeFileSync(anglePath, JSON.stringify({
    stage: 'angle', desk, cycle, persona: personaSlug,
    ...(FREE_ANGLE ? { freeAngle: FREE_ANGLE, pass: !!(ownPlan && ownPlan.pass), reporterPicks } : {}),
    // agy pass 2 #2.2/#4.3: the morning's reads and the workers' finished answers ride to W3 (quoted there, they join the manifest).
    ...(SEAT_FILE ? { morningTools: SEAT_MORNING_TRACE || [], workerAnswers: (SEAT_MORNING_ASKS && SEAT_MORNING_ASKS.answers) || [],
      workerAsksUsed: SEAT_MORNING_ASKS ? SEAT_MORNING_ASKS.used() : 0 } : {}),
    ...(PACKET_ACTIVE ? { packetContract: livedPacket.VERSION, inputPacket, sourcingPool } : {}),
    reporter: assign ? { name: assign.name, popid: assign.popid } : (persona ? { name: persona.name, popid: persona.popid } : null),
    assignment: story ? { story, approach } : null,   // Task 2.5.2: the EIC assignment rides the handoff
    jaxSlice: jaxSlice ? {
      stink: jaxSlice.stink,
      contradiction: jaxSlice.contradiction,
      scene: jaxSlice.scene,
      citizens: jaxSlice.citizens,
      bonds: (jaxSlice.bonds || []).slice(0, 12),
      gaps: jaxSlice.gaps
    } : null,
    pslayerSlice: pslayerSlice && !pslayerSlice.empty ? {
      pulse: pslayerSlice.pulse,
      charge: pslayerSlice.charge,
      prewrite: pslayerSlice.prewrite,
      friction: pslayerSlice.friction,
      priorTakes: pslayerSlice.priorTakes,
      players: pslayerSlice.players,
      scene: pslayerSlice.scene,
      candidates: (pslayerSlice.candidates || []).slice(0, 6)
    } : null,
    eveningSlice: eveningSlice && !eveningSlice.empty ? {
      pulse: eveningSlice.pulse,
      recommend: eveningSlice.recommend,
      prewrite: eveningSlice.prewrite,
      texture: eveningSlice.texture,
      signals: {
        fameCount: eveningSlice.signals && eveningSlice.signals.fameCount,
        sightingCount: eveningSlice.signals && eveningSlice.signals.sightingCount,
        sightings: (eveningSlice.signals && eveningSlice.signals.sightings || []).slice(0, 6)
      },
      scene: eveningSlice.scene,
      candidates: (eveningSlice.candidates || []).slice(0, 8),
      perSeat: eveningSlice.perSeat
    } : null,
    anthonySlice: anthonySlice && !anthonySlice.empty ? {
      pulse: anthonySlice.pulse,
      bag: anthonySlice.bag,
      prewrite: anthonySlice.prewrite,
      friction: anthonySlice.friction,
      players: anthonySlice.players,
      scene: anthonySlice.scene,
      candidates: (anthonySlice.candidates || []).slice(0, 6)
    } : null,
    halSlice: halSlice && !halSlice.empty ? {
      pulse: halSlice.pulse,
      bag: halSlice.bag,
      prewrite: halSlice.prewrite,
      friction: halSlice.friction,
      priorTakes: (halSlice.priorTakes || []).slice(0, 4),
      players: halSlice.players,
      scene: halSlice.scene,
      candidates: (halSlice.candidates || []).slice(0, 6)
    } : null,
    simonSlice: simonSlice && !simonSlice.empty ? {
      pulse: simonSlice.pulse,
      prewrite: simonSlice.prewrite,
      players: simonSlice.players,
      scene: simonSlice.scene,
      candidates: (simonSlice.candidates || []).slice(0, 6)
    } : null,
    economicSlice: economicSlice && !economicSlice.empty ? {
      version: economicSlice.version,
      variant: economicSlice.variant,
      hood: economicSlice.hood,
      pulse: economicSlice.pulse,
      prewrite: economicSlice.prewrite,
      businesses: economicSlice.businesses.map(b => ({
        bizId: b.bizId, name: b.name, sector: b.sector,
        staff: b.staff.slice(0, 4).map(s => ({ popid: s.popid, name: s.name, role: s.role }))
      })),
      seeds: (economicSlice.seeds || []).map(sd => ({ seedId: sd.seedId, hood: sd.hood, citizens: sd.citizens })),
      rotation: economicSlice.rotation,
      candidates: (economicSlice.candidates || []).slice(0, 8)
    } : null,
    beatSlice: beatSlice && !beatSlice.empty ? {
      version: beatSlice.version,
      kind: beatSlice.kind,
      seat: beatSlice.seat,
      hood: beatSlice.hood,
      pulse: beatSlice.pulse,
      prewrite: beatSlice.prewrite,
      citizens: beatSlice.citizens.slice(0, beatSlice.prewrite.peopleCap || 12),
      pointers: beatSlice.pointers
    } : null,
    safetySlice: safetySlice && !safetySlice.empty ? {
      pulse: safetySlice.pulse,
      prewrite: safetySlice.prewrite,
      candidates: (safetySlice.candidates || []).slice(0, 8),
      scene: safetySlice.scene,
      pointers: safetySlice.pointers
    } : null,
    civicDomainSlice: civicDomainSlice && civicDomainSlice.packetSeat ? {
      seat: civicDomainSlice.packetSeat.seat,
      pulse: civicDomainSlice.packetSeat.pulse,
      prewrite: civicDomainSlice.packetSeat.prewrite,
      candidates: (civicDomainSlice.packetSeat.candidates || []).slice(0, 8),
      pointers: civicDomainSlice.packetSeat.pointers
    } : null,
    reporterWall: wallMeta,
    canonResearch,                                    // Task 2.5.3 §2: ≥3 validated canon facts + tool trace
    angleRead,
    lanePicks: lane.slice(0, 5).map(e => ({ label: e.label, kind: e.kind, hood: e.hood, ref: e.ref, popids: e.popids || [] })),
    laneEntries: lane.length,
    angleCapHits,
    ranAt: new Date().toISOString()
  }, null, 2));
  console.log('angle → ' + path.relative(ROOT, anglePath));
  // Task 2.5.3 — one growing template per story: wake 1 opens it (§1 assignment
  // + §2 the reporter's plan); wake 2 appends interviews; wake 3 appends the
  // article pointer. Uniform shape, one inspectable doc per story.
  storyDocOpen(stem, { desk, cycle, reporter: asker, story, approach, angleRead });
  if (canonResearch) {
    storyDocAppend(stem, '§2b CANON RESEARCH (wake 1 — validated, refs resolve, ≥1 deep thread)',
      canonResearch.facts.map(f => '- ' + f.fact + '\n  ref: ' + f.ref).join('\n') +
      '\n\nselection: ' + canonResearch.source +
      '\nnlm archive brief: ' + (canonResearch.nlmBrief || 'none (grep floor only)') +
      (canonResearch.trace.length
        ? '\ntool trace (2.5.5 scoreboard): ' + canonResearch.trace.map(t => t.tool + '(' + JSON.stringify(t.input) + ')→' + t.resultChars + 'ch').join('; ')
        : '\ntool trace: none — composed from the gathered floor'));
  }
}

// Task 2.5.3 §3 — the assignment's citizens presented WITH their ledger
// profiles. Names alone invited invented bios (first live run: the writer made
// 10-year-old student Tomas Renteria a long-time hardware-store owner); the
// profile line is the deterministic kill for that class. POPIDs are stripped
// from every writer-facing surface — literals in prose are a gate flag.
// R1 (Row 35 trace): resolution is POPID-keyed FIRST — engine-side citizen
// strings carry "Name (POP-x)", and a name round-trip is exactly where a
// typo'd feed row loses the person (the S361 lane-block doctrine, applied to
// the assignment surface it never reached). Name-keyed profilesFor stays as
// the fallback for pop-less or unresolved entries. Resolution misses are
// logged, never swallowed — a citizen with NO LEDGER PROFILE is precisely the
// case a writer will hallucinate a bio for.
// 2026-10-20: `popids` rides alongside by index, the same zip livedExperiencePacket
// already does — a slice that keeps its citizen strings POPID-free (Nia's cast
// pilot: "Name — role, UNDOCKED cast pilot", pinned by buildNiaSlice.test) resolved
// 0/1 every day because the name-keyed fallback saw the whole string as the name.
function citizenBrief(citizens, popids) {
  const pops = Array.isArray(popids) ? popids : [];
  const parsed = (citizens || []).map((raw, i) => {
    const s = String(raw);
    const pm = s.match(/\(?(POP-\d+)\)?/i);
    const sidePop = pops[i] ? String(pops[i]).match(/POP-\d+/i) : null;
    return {
      popid: pm ? pm[1].toUpperCase() : (sidePop ? sidePop[0].toUpperCase() : null),
      name: s.replace(/\s*\(POP-[\d]+\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
    };
  }).filter(c => c.name || c.popid);
  const names = parsed.map(c => c.name).filter(Boolean);
  const cnc = require('./canon-name-check');
  const byPop = new Map();    // POPID -> profile line
  const byName = new Map();   // lowercase profile name-head -> profile line
  try {
    for (const line of cnc.profilesForPopids(parsed.map(c => c.popid).filter(Boolean))) {
      const m = String(line).match(/popid: (POP-\d+)/);
      if (m) byPop.set(m[1], line);
    }
  } catch (e) {
    log('[profiles] POPID resolver unavailable (' + e.message + ') — falling back to name-keyed profiles');
  }
  try {
    for (const line of cnc.profilesFor(names)) {
      const head = String(line).split(' — ')[0].toLowerCase();
      if (head) byName.set(head, line);
    }
  } catch (e) {
    log('[profiles] name resolver unavailable (' + e.message + ') — continuing with POPID-keyed profiles only');
  }
  const profiles = [];
  const seen = new Set();
  const missing = [];
  for (const c of parsed) {
    const line = (c.popid && byPop.get(c.popid)) || byName.get(c.name.toLowerCase());
    if (line) {
      // dedupe on identity, not line text — the POPID-keyed and name-keyed
      // resolvers format the same person differently ("age:" vs "born:")
      const idm = String(line).match(/popid: (POP-\d+)/);
      const key = idm ? idm[1] : line;
      if (seen.has(key)) continue;
      seen.add(key);
      // writer-facing surfaces never carry the popid literal (gate flag class)
      profiles.push(line.replace(/; popid: POP-\d+/, ''));
    } else missing.push(c.name || c.popid);
  }
  if (parsed.length) {
    log('[profiles] citizens resolved ' + (parsed.length - missing.length) + '/' + parsed.length
      + (missing.length ? ' — NO LEDGER PROFILE: ' + missing.join('; ') : ''));
  }
  return { names, profiles, resolved: parsed.length - missing.length, total: parsed.length, missing };
}

// ---------------------------------------------------------------------------
// Task 2.5.3 §2 — canon research, mechanically enforced. The raw-API model
// cannot search on its own initiative alone, so the SCRIPT gathers the floor
// (edition-archive grep + world-summary slices + the assignment's evidence
// ref) and the model selects + cites its facts through the bounded 2.5.5 tool
// loop — digging PAST the floor is the point. The depth validator is the
// deterministic wall: ≥3 facts, every ref resolves, ≥2 distinct sources,
// ≥1 predating the current cycle (pressure-test #3 — same-paragraph citation
// gaming fails).
// ---------------------------------------------------------------------------
function grepLines(args, capN) {
  try {
    const out = execFileSync('grep', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    return out.split('\n').filter(Boolean).slice(0, capN);
  } catch (_) { return []; }   // grep exit 1 = no match
}

function gatherCanonCandidates(cycle, story) {
  const terms = [];
  if (story.hood) terms.push(...String(story.hood).split(',').map(s => s.trim()).filter(Boolean));
  const { profilesFor } = require('./canon-name-check');
  const names = (story.citizens || []).map(c => String(c).replace(/\s*\(POP-[\d]+\)\s*/g, '').trim()).filter(Boolean);
  const lines = [];
  for (const t of terms.slice(0, 2)) {
    for (const l of grepLines(['-rni', '-m', '2', '--include=*.txt', '--', t, 'editions'], 6)) lines.push(l);
  }
  for (const n of names.slice(0, 3)) {
    for (const l of grepLines(['-rni', '-m', '1', '--include=*.txt', '--', n, 'editions'], 3)) lines.push(l);
  }
  for (const t of terms.slice(0, 1)) {
    for (const l of grepLines(['-ni', '-m', '4', '--', t, 'output/world_summary_c' + cycle + '.md'], 4)) {
      lines.push('output/world_summary_c' + cycle + '.md:' + l);
    }
  }
  const profiles = profilesFor(names);
  return { lines: [...new Set(lines)].slice(0, 16), profiles };
}

// ref shapes accepted: "editions/foo.txt:123: text", "output/world_summary_c102.md:9",
// or the assignment's own evidence ref. A ref resolves when its file exists.
// pipeline.115 (builder 2026-11-22, narrow cut): the reporter's evidence ref
// is the city record (sheet + rows), never a pointer into the engine's review
// file. The raw ref stays on the story for dedup; this is what they see and cite.
function storyRecordRef(ref) {
  return require(path.join(__dirname, 'beatSliceKit')).recordRef(ref);
}
function refFile(ref) {
  const head = String(ref || '').split(/[\s;]/)[0];
  return head.split(':')[0];
}
function refCycleNum(ref) {
  const m = String(ref || '').match(/_c?(\d+)[_.]/) || String(ref || '').match(/c(\d+)/i);
  return m ? parseInt(m[1], 10) : null;
}
function validateCanonFacts(facts, cycle, storyRef) {
  const errs = [];
  const list = Array.isArray(facts) ? facts.filter(f => f && f.fact && f.ref) : [];
  if (list.length < 3) errs.push('fewer than 3 facts with fact+ref');
  const files = new Set();
  let priorCount = 0;
  for (const f of list) {
    const file = refFile(f.ref);
    const isStoryRef = storyRef && String(f.ref).startsWith(refFile(storyRef));
    if (!isStoryRef && !fs.existsSync(path.join(ROOT, file))) errs.push('ref does not resolve: ' + f.ref);
    files.add(file);
    const cn = refCycleNum(f.ref);
    if (cn !== null && cn < parseInt(cycle, 10)) priorCount++;
  }
  if (files.size < 2) errs.push('facts span fewer than 2 distinct sources');
  if (!priorCount) errs.push('no fact predates the current cycle (deep-thread rule)');
  return { ok: errs.length === 0, errs, facts: list };
}

// pipeline.51b — NotebookLM archive continuity joins the canon-research floor.
// The published-record notebook answers a per-assignment continuity query; the
// cited answer is saved as a ref-able file in the run dir so the validator
// accepts it like any other source. Non-blocking by bridge contract: auth rot
// (cookies die every 2-4 weeks), rate limits, and CLI absence all degrade to
// the grep floor — a hard NLM gate would kill every wake the week auth expires.
function nlmCanonBrief(cycle, story, stem) {
  try {
    const cfg = readJson(path.join(ROOT, 'config/notebooklm.json'));
    if (!cfg || !cfg.notebookId) return null;
    const { NLM, nlm } = require('./notebooklmPush');
    if (!fs.existsSync(NLM)) return null;
    const names = (story.citizens || []).map(c => String(c).replace(/\s*\(POP-[\d]+\)\s*/g, '').trim()).filter(Boolean);
    const prompt = [
      'Using only the published sources in this notebook, prepare a cited continuity brief for this newsroom assignment for Cycle ' + cycle + ':',
      '- Assignment: ' + (story.angle || story.label) + (story.hood ? ' — ' + story.hood : ''),
      names.length ? '- Named citizens: ' + names.slice(0, 5).join(', ') : null,
      'Trace prior events, promises, institutions, and unresolved storylines that bear on this assignment.',
      'Separate direct published fact from inference. Do not invent missing history, quotes, figures, or current-cycle outcomes.'
    ].filter(Boolean).join('\n');
    const q = nlm(['notebook', 'query', cfg.notebookId, prompt, '--json', '--timeout', '180'], { timeoutMs: 200 * 1000 });
    if (!q.ok) { log('[research] nlm archive query skipped (non-fatal): ' + q.out.slice(0, 160)); return null; }
    let answer = '';
    try {
      const j = JSON.parse(q.out);
      answer = String(j.answer || j.response || j.text || '').trim();
    } catch (_) {}
    if (!answer) return null;
    const file = path.join(COMPARE, stem + 'nlm-canon.md');
    fs.mkdirSync(COMPARE, { recursive: true });
    fs.writeFileSync(file,
      '# Archive continuity brief — NotebookLM over the published record\n\n' +
      'Assignment: ' + (story.angle || story.label) + '\nCycle: ' + cycle + '\n\n' + answer + '\n');
    return { rel: path.relative(ROOT, file), answer };
  } catch (e) {
    log('[research] nlm archive query failed (non-fatal): ' + e.message);
    return null;
  }
}

async function runCanonResearch(cycle, desk, story, reporter, stem) {
  const { openRouterToolLoop } = require('./cron-desk-writer');
  const cand = gatherCanonCandidates(cycle, story);
  const brief = stem ? nlmCanonBrief(cycle, story, stem) : null;
  const briefLines = brief
    ? brief.answer.slice(0, 2400).split('\n').slice(0, 40)
      .map((l, i) => String(i + 1).padStart(3) + ': ' + l)
    : [];
  const material = [
    'CANDIDATE MATERIAL (each line is "file:line: text" — usable as a ref):',
    ...cand.lines.map(l => '- ' + l.slice(0, 300)),
    '',
    'LEDGER PROFILES (immutable):',
    ...cand.profiles.map(p => '- ' + p),
    '',
    ...(brief ? [
      'ARCHIVE CONTINUITY BRIEF (NotebookLM synthesis over the published record — cite a line as "' + brief.rel + ':<line>"):',
      ...briefLines,
      '',
    ] : []),
    'ASSIGNMENT EVIDENCE REF (usable as a ref): ' + storyRecordRef(story.ref)
  ].join('\n');
  const system = 'You are a newsroom researcher. You verify against the record and cite precisely. Return ONLY strict JSON.';
  const user = 'Assignment (' + desk + ' desk): ' + (story.angle || story.label) +
    (story.hood ? ' — ' + story.hood : '') + '\n\n' + material +
    '\n\nSelect AT LEAST 3 canon facts that ground this assignment — current AND deep threads. Rules:\n' +
    '- every fact carries a ref: a file:line from the material, the assignment evidence ref, or a file you found via canon_search\n' +
    (brief ? '- the archive continuity brief is the deepest source here — prefer its threads where they are specific\n' : '') +
    '- facts must span at least 2 distinct source files\n' +
    '- at least 1 fact must come from a PAST cycle (an earlier edition or earlier-cycle file)\n' +
    '- use canon_search to dig past the material where it runs thin\n' +
    'Return ONLY JSON: {"facts":[{"fact":"...","ref":"..."}]}';
  let trace = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const r = await openRouterToolLoop({ cls: 'W9', model: 'deepseek/deepseek-v4.1-flash-1017', system, user, maxToolCalls: 3, maxTokens: 900 });
    trace = trace.concat(r.trace);
    let parsed = null;
    try {
      const m = String(r.text).match(/\{[\s\S]*\}/);
      parsed = m ? JSON.parse(m[0]) : null;
    } catch (_) {}
    const v = validateCanonFacts(parsed && parsed.facts, cycle, storyRecordRef(story.ref));
    if (v.ok) return { facts: v.facts, source: 'model', trace, nlmBrief: brief ? brief.rel : null };
    log('[research] attempt ' + (attempt + 1) + ' failed validation: ' + v.errs.join('; '));
  }
  // Deterministic fallback — the floor itself, validator-passing by construction:
  // one edition line (prior cycle), one world-summary line (current), the evidence ref.
  const fallback = [];
  const editionLine = cand.lines.find(l => l.startsWith('editions/'));
  const summaryLine = cand.lines.find(l => l.startsWith('output/world_summary'));
  if (editionLine) fallback.push({ fact: editionLine.split(':').slice(2).join(':').trim().slice(0, 200), ref: editionLine.split(':').slice(0, 2).join(':') });
  if (summaryLine) fallback.push({ fact: summaryLine.split(':').slice(2).join(':').trim().slice(0, 200), ref: summaryLine.split(':').slice(0, 2).join(':') });
  fallback.push({ fact: story.label || story.angle, ref: storyRecordRef(story.ref) });
  const v = validateCanonFacts(fallback, cycle, storyRecordRef(story.ref));
  return { facts: fallback, source: 'script-fallback' + (v.ok ? '' : ' (validator: ' + v.errs.join('; ') + ')'), trace, nlmBrief: brief ? brief.rel : null };
}

// ---------------------------------------------------------------------------
// pipeline.45 Phase 2 — daily continuity feed: yesterday's staged filings for
// one desk, bounded (≤3 filings, headline + INTAKE + 600-char excerpt) so the
// pack never regrows the 40k blob. Content comes from the ARTICLE TEXT — the
// model-form, id-free INTAKE — never the sidecar `intake:` object, which
// carries resolved POPIDs (prose-leak class; ids stay out of writer state).
// ---------------------------------------------------------------------------
const FILINGS_MAX = 3, FILINGS_EXCERPT_CAP = 600;
function yesterdaysFilings(desk, cycle) {
  const out = [];
  try {
    if (!fs.existsSync(STAGED)) return out;
    const yday = centralDate(1);
    for (const f of fs.readdirSync(STAGED)) {
      if (!require('../lib/articleIntake').isStagedSidecar(f) || out.length >= FILINGS_MAX) continue;   // pipeline.78
      const side = readJson(path.join(STAGED, f));
      if (!side || side.desk !== desk || String(side.cycle) !== String(cycle)) continue;
      // the Central date the filing was staged on, not its UTC stamp: the write wake stages after 18:00 Central, when
      // the UTC date is already the next day — read by its stamp, most of a desk's filings were never "yesterday's"
      if (centralDate(0, new Date(side.stagedAt)) !== yday) continue;
      const artPath = path.join(ROOT, side.article || '');
      if (!fs.existsSync(artPath)) continue;
      const text = fs.readFileSync(artPath, 'utf8');
      const headline = String(text.split('\n').find(l => l.trim()) || '')
        .replace(/^#+\s*/, '').replace(/[*_`]/g, '').slice(0, 90).trim();
      // split body / INTAKE on the block heading; strip the self-score comment
      const m = text.match(/^##\s+INTAKE\s*$/im);
      const body = (m ? text.slice(0, m.index) : text).trim();
      const intakeBlock = m ? text.slice(m.index).replace(/<!--[\s\S]*?-->/g, '').trim() : null;
      const excerpt = body.length > FILINGS_EXCERPT_CAP
        ? body.slice(0, FILINGS_EXCERPT_CAP).replace(/\S+$/, '').trim() + ' […]'
        : body;
      out.push({ headline, byline: side.byline || null, intakeBlock, excerpt });
    }
  } catch (e) { log('yesterdays-filings read failed (non-fatal): ' + e.message); }
  return out;
}

// ---------------------------------------------------------------------------
// Task 2.5.3 — media-room wire pulse: every STAGED filing appends a one-line
// entry to the cycle's production log (newest first, under one AUTO header);
// wake 3 reads the current wire so each writer knows what the room already
// filed (kills five-articles-one-story). Sim clock only — no Gregorian dates.
// ---------------------------------------------------------------------------
const WIRE_HEADER = '## Newsroom wire (AUTO — cron-desk-run.js)';
function wirePath(cycle) { return path.join(ROOT, 'output', 'production_log_c' + cycle + '.md'); }
function appendWireEntry(cycle, line) {
  try {
    // Test shell: the entry lands in the shell's own log; readWire still reads the live wire.
    const p = TEST_SHELL ? path.join(TEST_SHELL, 'production_log_c' + cycle + '.md') : wirePath(cycle);
    let txt = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '# Production log — C' + cycle + '\n';
    if (!txt.includes(WIRE_HEADER)) txt = txt.trimEnd() + '\n\n' + WIRE_HEADER + '\n';
    const lines = txt.split('\n');
    lines.splice(lines.findIndex(l => l.trim() === WIRE_HEADER) + 1, 0, line);
    fs.writeFileSync(p, lines.join('\n'));
  } catch (e) { log('wire append failed (non-fatal): ' + e.message); }
}
function readWire(cycle, max) {
  try {
    const txt = fs.readFileSync(wirePath(cycle), 'utf8');
    const lines = txt.split('\n');
    const start = lines.findIndex(l => l.trim() === WIRE_HEADER);
    if (start < 0) return [];
    const out = [];
    for (let i = start + 1; i < lines.length && out.length < (max || 12); i++) {
      if (/^## /.test(lines[i])) break;
      if (lines[i].trim().startsWith('- ')) out.push(lines[i].trim());
    }
    return out;
  } catch (_) { return []; }
}

// ---------------------------------------------------------------------------
// pipeline.89 (builder 2026-10-28, "Go"): what the writers couldn't find.
// The pieces already say it — "the tracker doesn't show it", "the registry
// doesn't hold one", "the records searched do not say how the trend field is
// calculated" — and the tool trace says it when a call comes back empty. This
// is the detector only: it lifts those sentences and calls into the cycle's
// production log under their own header. Sorting them into code / tool / data
// / design is the review pass (docs/plans/GAP_LOG_TRIAGE_PLAYBOOK.md), never
// this code. Zero model calls.
// ---------------------------------------------------------------------------
const GAPS_HEADER = "## What the writers couldn't find (AUTO — cron-desk-run.js)";
const ABSENCE_SOURCE = '(?:record|records|tracker|table|ledger|registry|slice|row|rows|sheet|feed|roster|map|archive|page|packet|register)';
const ABSENCE_RES = [
  new RegExp('\\b' + ABSENCE_SOURCE + '\\b[^.!?]{0,40}\\b(?:do(?:es)? not|did not|doesn\'t|didn\'t|don\'t|won\'t|has not|hasn\'t|have not|haven\'t)\\b[^.!?]{0,24}\\b(?:say|hold|show|carry|list|name|record|give|tell|include|contain|explain|reach|exist|have|offer|answer|track|note)', 'i'),
  new RegExp('\\b(?:nothing|no (?:row|entry|record|line|figure|number|name|statement|filing|page|trace|sign|mention)|not (?:a |one |any )?(?:word|line|row|entry|record|mention|figure|number|statement|filing|trace|sign))\\b[^.!?]{0,30}\\b(?:in|on|from) (?:the |any |that )?' + ABSENCE_SOURCE + '\\b', 'i'),
  /\b(?:could not|couldn't|cannot|can't|unable to|was not able to|were not able to) (?:find|locate|verify|confirm|trace)\b/i,
  /\b(?:is|are|was|were) not (?:recorded|listed|on the table|on file|available|documented|in the record|in the ledger|in the tracker|in the registry|on the roster|on the sheet)\b/i,
  /\b(?:I|we) (?:looked|searched|checked|asked)\b[^.!?]{0,60}\b(?:nothing|no |none|empty|not there|came back)/i,
  /\b(?:records? searched|the search|a search) (?:do|does|did|turned up|returned) (?:not|nothing)\b/i,
  /\bno (?:disk )?hits?\b/i,
  /\bthe (?:paper|Tribune) (?:has not|hasn't|has never|never) (?:printed|covered|run|named)\b/i,
];
function absenceLines(text, max) {
  const body = String(text || '')
    .replace(/<!--[\s\S]*?-->/g, ' ')             // SELF-SCORE footer and any comment
    .replace(/^#+ .*$/gm, ' ')                      // headings are titles, not claims
    .replace(/[*_`]/g, '')
    .replace(/\s+/g, ' ');
  const out = [];
  for (const raw of body.split(/(?<=[.!?])\s+/)) {
    const sent = raw.trim();
    if (sent.length < 12) continue;
    if (!ABSENCE_RES.some(re => re.test(sent))) continue;
    if (out.some(o => o.startsWith(sent.slice(0, 120)))) continue;   // a deck that repeats the lede
    out.push(sent.length > 200 ? sent.slice(0, 197) + '…' : sent);
    if (out.length >= (max || 8)) break;
  }
  return out;
}
const THIN_RESULT_RE = /^(?:\(search failed|\(empty|\(none|\(no |No disk hits|No match|no rows? match|0 file\(s\)|0 rows?|not found|No .{0,30} found|\(unknown)/i;
function thinToolCalls(calls) {
  const out = [];
  for (const c of (Array.isArray(calls) ? calls : [])) {
    const head = String(c.resultHead || '').replace(/\s+/g, ' ').trim();
    const chars = Number(c.resultChars) || head.length;
    const thin = THIN_RESULT_RE.test(head) || chars < 120;
    if (!thin) continue;
    const input = c.input && typeof c.input === 'object'
      ? Object.values(c.input).filter(v => typeof v === 'string').join(' ') : String(c.input || '');
    out.push({ tool: c.tool, input: input.slice(0, 80), note: head ? head.slice(0, 90) : chars + ' chars' });
  }
  return out;
}
function formatGapsEntry(cycle, desk, bylineName, disposition, sentences, thinCalls) {
  if (!sentences.length && !thinCalls.length) return null;
  const lines = ['- c' + cycle + ' ' + desk + ' | ' + bylineName + ' (' + disposition + ')'];
  for (const s of sentences) lines.push('  - said: "' + s.replace(/"/g, '\'') + '"');
  for (const t of thinCalls) lines.push('  - tool: ' + t.tool + ' "' + t.input.replace(/"/g, '\'') + '" → ' + t.note.replace(/"/g, '\''));
  return lines.join('\n');
}
// Same file and mechanics as the wire; its own header so readWire (which stops
// at the next "## ") never reads a gap line as a filing.
function appendGapsEntry(cycle, entry, filePath) {
  if (!entry) return false;
  try {
    const p = filePath || wirePath(cycle);
    let txt = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '# Production log — C' + cycle + '\n';
    if (!txt.includes(GAPS_HEADER)) txt = txt.trimEnd() + '\n\n' + GAPS_HEADER + '\n';
    const lines = txt.split('\n');
    lines.splice(lines.findIndex(l => l.trim() === GAPS_HEADER) + 1, 0, entry);
    fs.writeFileSync(p, lines.join('\n'));
    return true;
  } catch (e) { log('gaps append failed (non-fatal): ' + e.message); return false; }
}

// ---------------------------------------------------------------------------
// Task 2.5.3 — the growing story template (docs/media/wake_templates/
// STORY_TEMPLATE.md defines the shape). Each wake appends its section in order;
// the doc is the per-story audit trail the Saturday compile reads.
// ---------------------------------------------------------------------------
function storyDocPath(stem) { return path.join(COMPARE, stem + 'story.md'); }

function humanChaseOrThrow(text) {
  const chaseText = text ? String(text).trim() : '';
  if (!chaseText) throw new Error('W1 chase missing — refusing to write story §2');
  if (livedPacket.chaseIsJsonShaped(chaseText)) {
    throw new Error('W1 chase is JSON-shaped — refusing to write story §2');
  }
  return chaseText;
}

function storyDocOpen(stem, s) {
  const L = [];
  L.push('# STORY — ' + s.desk + ' c' + s.cycle + (s.reporter ? ' — ' + s.reporter.name : ''));
  L.push('');
  L.push('## §1 ASSIGNMENT');
  if (s.story) {
    L.push('- ANGLE (assigned by the editor — fixed): ' + (s.story.angle || s.story.label));
    if (s.story.hookLine) L.push('- HOOK: ' + s.story.hookLine);
    if (s.story.citizens && s.story.citizens.length) L.push('- AFFECTED CITIZENS: ' + s.story.citizens.join('; '));
    if (s.story.hood) L.push('- WHERE: ' + s.story.hood);
    L.push('- SOURCE: ' + storyRecordRef(s.story.ref));
  } else {
    L.push('- OPEN BEAT (no seed this wake) — reporter\'s own read leads.');
  }
  if (s.approach) L.push('- DESK APPROACH: ' + s.approach);
  L.push('');
  L.push('## §2 THE REPORTER\'S PLAN (wake 1, their own voice)');
  const raw = s.angleRead && s.angleRead.text ? String(s.angleRead.text).trim() : '';
  L.push(PACKET_ACTIVE ? humanChaseOrThrow(raw) : (raw || '(no angle read this wake)'));
  L.push('');
  fs.writeFileSync(storyDocPath(stem), L.join('\n'));
}

function storyDocAppend(stem, header, body) {
  const p = storyDocPath(stem);
  if (!fs.existsSync(p)) return;   // wake 1 didn't open one (old artifact chain) — skip quietly
  try { fs.appendFileSync(p, '## ' + header + '\n' + body + '\n\n'); } catch (e) { log('story doc append failed (non-fatal): ' + e.message); }
}

// WAKE 2 — REPORT: persona-voiced questions to the affected citizens (batch
// quote pass) → packet.json. Requires the angle artifact (stage discipline).
async function runReport(assign) {
  const cycle = arg('--cycle', null) || detectCycle();
  const desk = assign ? assign.desk : DESK;
  const personaSlug = assign ? assign.persona : PERSONA;
  activateWakeContext(assign, personaSlug);
  const stem = evaluationStem(wakeStageStem(cycle, desk, assign, personaSlug), EVALUATION_TAG);
  console.log('Wake 2 REPORT — ' + desk + ' c' + cycle + (personaSlug ? ' (' + personaSlug + ')' : '') + (assign ? ' [' + assign.name + ']' : ''));
  console.log('===================================');
  const anglePath = path.join(COMPARE, stem + 'angle.json');
  if (seatSitsOut(personaSlug, cycle, 'report')) return;
  requireUnspentArtifact(anglePath, 'angle', 'angle', stem);
  const lane = loadLane(cycle, desk, assign && assign.beatDomain);
  if (!lane) { console.log('[report] no "' + desk + '" lane in desk_signal — skipping (not an error).'); return; }
  const persona = personaInfo(personaSlug);
  // voice the asks in the reporter's register even without an authored persona —
  // the question's voice shapes the answer's friction (the Antigravity/Jax lesson)
  const askVoice = persona || (assign ? { name: assign.name } : null);
  // Task 2.5.4: the assignment's citizens lead the quote pool. The assignment
  // rides the angle artifact (wake-1 handoff), so a report wake fired without
  // today's fanout entry still sees it.
  const angleArt = readJson(anglePath);
  if (angleArt && angleArt.pass) { console.log('[report] ' + personaSlug + ' passed the day at the angle stage — nothing to report.'); return; }
  // W1 owns the assignment. Fanout assign.story is only a W1 seed; using it
  // at W2 swapped Almanzar/Nightline for leftover desk-signal rows.
  const story = (angleArt && angleArt.assignment && angleArt.assignment.story)
    || (assign && assign.story) || null;
  const asks = collectQuoteAsks(lane, askVoice, story, angleArt);
  log('quote pre-pass (reporter-voiced): ' + asks.length + ' citizen(s)...');
  const officeRecords = (angleArt.sourcingPool && angleArt.sourcingPool.officeRecords || []);
  for (const record of officeRecords) {
    if (!sourcingModes.verifyOfficeRecord(record, cycle, ROOT)) {
      throw new Error('office-record failed exact-cycle provenance check: ' + record.statementId);
    }
  }
  const pass = runCitizenQuotePass(asks, cycle, stem);
  const interviews = pass.interviews;
  const quotes = pass.quotes.concat(officeRecords.map(record => ({
    pop: record.holderPopid, name: record.speakerName, quote: record.quote,
    sourceKind: 'office-record', officeRecord: record,
  })));
  const officeSilence = angleArt.sourcingPool && angleArt.sourcingPool.mode === 'offices' &&
    !officeRecords.length ? 'no matching current-cycle office statement; tier-2 adapter unavailable' : null;
  if (officeSilence) log('office silence: ' + officeSilence);
  const packetPath = path.join(COMPARE, stem + 'packet.json');
  fs.writeFileSync(packetPath, JSON.stringify({
    stage: 'report', desk, cycle, persona: personaSlug,
    ...(PACKET_ACTIVE ? { packetContract: livedPacket.VERSION } : {}),
    reporter: assign ? { name: assign.name, popid: assign.popid } : (persona ? { name: persona.name, popid: persona.popid } : null),
    assignment: story ? { story } : null,   // Task 2.5.4: what the quote pool was seeded from
    angle: path.relative(ROOT, anglePath),
    quotesRequested: asks.length + officeRecords.length, quotesLanded: quotes.length, quotes,
    officeRecords, officeSilence,
    ...(PACKET_ACTIVE ? { interviews } : {}),
    ranAt: new Date().toISOString()
  }, null, 2));
  console.log('packet → ' + path.relative(ROOT, packetPath) + ' (' + quotes.length + ' quotes)');
  writeCitizenArc(stem, {
    cycle, desk, persona: personaSlug, story, quotes
  });
  // Task 2.5.3 — §3: the interviews land in the growing story doc.
  storyDocAppend(stem, '§3 INTERVIEWS (wake 2 — real citizens, real quotes)',
    quotes.map(q => '- ' + q.name + ' (' + q.pop + '): "' + String(q.quote).replace(/\s+/g, ' ').trim() + '"').join('\n'));
  noteQuoteState(quotes, 'W2');
}

// pipeline.45 Phase 1 — enrich the parsed INTAKE with ids for the sidecar.
// The model emits no ids (prose-leak class); quoted-source ids come from the
// wake-2 packet (exact records), the rest resolve against the ledger snapshot.
// bizId stays null until a business snapshot exists (Saturday sheets
// bind-point). Downstream consumers read THIS object, never the prose.
// (e) NEXT BUILD (2026-09-25, plan §(e)): the whole reason this piece exists is
// that model-tagged INTAKE roles are unreliable — c108 proves the model tags
// its own profiled pilot 'quoted-source', identical to any color citizen, even
// when the article is plainly about them (renderPacketIntake's subject/source
// map collapses to 'quoted-source' the moment a person has both a tag and a
// landed quote — a separate defect, out of scope here). So credit for the
// weekly digest is asserted here, deterministically, after the model/renderer
// have already run — never left to what either of them wrote. Every week's
// pilot whose name the article actually prints gets upserted as 'subject'
// (ROLE_TO_USAGE maps that to 'featured' at the Saturday canon door, no
// Saturday-side change needed). "Index only what the article prints" is
// honored by the name-in-text guard.
function injectPrintedCitizens(intake, draftText, byline) {
  if (!intake || !Array.isArray(intake.names)) return intake;
  // rb landing flag (2026-10-16): the floor must never cost a filing its sidecar — a missing or
  // malformed snapshot skips the floor (the model's own INTAKE stands) instead of throwing
  // after the Article is already on disk (desk doctrine: degrade, do not drop).
  try {
  const cnc = require('./canon-name-check');
  const body = checkBody(draftText);
  const author = String((byline && byline.name) || byline || '');
  const excluded = new Set([author, ...cnc.checkText(author).verified].map(n => n.toLowerCase()));
  const existing = new Set(intake.names.map(n => String(n.name).toLowerCase()));
  const activeNames = new Set(), activeIds = new Set();
  // Resolve against the same local ledger; archive-only / non-Active rows earn no floor credit.
  const rows = fs.readFileSync(path.join(ROOT, 'output', 'simulation_ledger_snapshot.jsonl'), 'utf8');
  for (const line of rows.split('\n').filter(Boolean)) {
    const row = JSON.parse(line);
    if (row.Status !== 'Active' && row.Status !== 'Unemployed') continue; // engine.390 U7: reporters can source someone out of work
    activeIds.add(String(row.POPID || '').trim());
    for (const name of [row.Name, [row.First, row.Last].filter(Boolean).join(' ')]) {
      const key = String(name || '').replace(/\s+/g, ' ').trim().toLowerCase();
      if (key) { activeNames.add(key); activeNames.add(key.replace(/\.+$/, '')); }
    }
  }
  const added = [];
  for (const r of cnc.resolveCitizens(cnc.checkText(body).verified)) {
    const key = r.name.toLowerCase();
    if (!body.includes(r.name) || excluded.has(key) || existing.has(key) || !activeNames.has(key)) continue;
    // codex Saturday-readers review (2026-10-16, hunt 2): a name two Active citizens share
    // (Bruce Wright POP-00965 / POP-01085 at C111) can earn no usage row (null POPID) and
    // would hard-fail the whole filing at Saturday's auditOne — so the floor never admits it.
    // The model may still index it by hand; a floor entry always carries a resolved id.
    if (r.ambiguous || !r.popid || !activeIds.has(r.popid)) continue;
    intake.names.push({ name: r.name, role: 'mentioned', popid: r.popid, floor: true });
    existing.add(key);
    added.push(r.name);
  }
  log('intake floor: +' + added.length + ' printed citizens — ' + added.join(', '));
  return intake;
  } catch (e) {
    log('intake floor skipped (non-fatal): ' + (e && e.message || e));
    return intake;
  }
}

function injectWeeklyPilotCredit(intake, draftText, pilots) {
  if (!intake || !Array.isArray(intake.names) || !Array.isArray(pilots)) return intake;
  const body = String(draftText || '');
  for (const p of pilots) {
    if (!p || !p.name || !p.POPID || !body.includes(p.name)) continue;
    const existing = intake.names.find(n => n.popid === p.POPID ||
      String(n.name).toLowerCase() === String(p.name).toLowerCase());
    if (existing) {
      existing.role = 'subject';
      if (!existing.popid) existing.popid = p.POPID;
    } else {
      intake.names.push({ name: p.name, role: 'subject', popid: p.POPID });
    }
  }
  return intake;
}

// engine.270: `storylineTag` is the assignment's evidence-resolved storyline
// ({slug, verb} or null). A STORYLINE line in the draft is ignored — the model
// does not decide what story it is in.
function buildIntakeSidecar(draftText, quotes, storylineTag) {
  const parsed = require('../lib/articleIntake').parse(draftText);
  if (!parsed.found) return null;
  const byQuote = new Map((quotes || []).filter(q => q.pop).map(q => [String(q.name).toLowerCase(), q.pop]));
  const resolved = new Map(require('./canon-name-check').resolveCitizens(parsed.names.map(n => n.name))
    .map(r => [String(r.name).toLowerCase(), r]));
  return {
    names: parsed.names.map(n => {
      const k = String(n.name).toLowerCase();
      const r = resolved.get(k);
      return { name: n.name, role: n.role,
        popid: n.popid || byQuote.get(k) || (r && r.popid) || null,
        ...(r && r.ambiguous ? { ambiguous: true } : {}) };
    }),
    businesses: parsed.businesses.map(b => ({ name: b.name, bizId: b.bizId, role: b.role })),
    storylines: storylineTag && storylineTag.slug ? [{ slug: storylineTag.slug, verb: storylineTag.verb }] : [],
    hoods: parsed.hoods.map(h => h.name),
    claims: parsed.claims.map(c => ({ claim: c.claim, sourceRef: c.sourceRef }))
  };
}

// WAKE 3 — WRITE (+ gate + route + self-record): requires angle + packet
// artifacts — no angle, no write (no filing on stale data).
async function runWrite(assign) {
  SEAT_CHECKS = null;
  const cycle = arg('--cycle', null) || detectCycle();
  const desk = assign ? assign.desk : DESK;
  const personaSlug = assign ? assign.persona : PERSONA;
  activateWakeContext(assign, personaSlug);
  const stem = evaluationStem(wakeStageStem(cycle, desk, assign, personaSlug), EVALUATION_TAG);
  console.log('Wake 3 WRITE — ' + desk + ' c' + cycle + (personaSlug ? ' (' + personaSlug + ')' : '') + (assign ? ' [' + assign.name + ']' : ''));
  console.log('===================================');
  const anglePath = path.join(COMPARE, stem + 'angle.json');
  const packetPath = path.join(COMPARE, stem + 'packet.json');
  if (seatSitsOut(personaSlug, cycle, 'write')) return;
  // pipeline.111 (agy 2026-11-23 #1): a seat that passed at W1 has no packet — report returns before writing one — so
  // the pass is read before the packet is required, or a pass ends the day as a FAILED write.
  {
    const passedAngle = fs.existsSync(anglePath) ? readJson(anglePath) : null;
    if (passedAngle && passedAngle.pass) { console.log('[write] ' + personaSlug + ' passed the day at the angle stage — nothing to write.'); return; }
  }
  if (!REGATE) {
    requireUnspentArtifact(anglePath, 'angle', 'angle', stem);
    requireUnspentArtifact(packetPath, 'packet', 'report', stem);
  } else {
    for (const [pp, label, st] of [[anglePath, 'angle', 'angle'], [packetPath, 'packet', 'report']]) {
      if (!fs.existsSync(pp)) throw new Error('no ' + label + ' artifact at ' + path.relative(ROOT, pp) + ' — run --stage=' + st + ' first');
    }
  }
  const lane = loadLane(cycle, desk, assign && assign.beatDomain);
  if (!lane) { console.log('[write] no "' + desk + '" lane in desk_signal — skipping (not an error).'); return; }
  if (budgetReached(cycle)) return;   // S339 submission budget — exit before writer spend
  // R2 — ledger snapshot freshness (S252/S329 pattern; degrade-not-drop)
  if (!TEST_SHELL) require('./canon-name-check').ensureLedgerSnapshot(cycle);
  const angle = readJson(anglePath);
  if (angle && angle.pass) { console.log('[write] ' + personaSlug + ' passed the day at the angle stage — nothing to write.'); return; }
  const packet = readJson(packetPath);
  for (const record of packet && packet.officeRecords || []) {
    if (!(angle && angle.sourcingPool && angle.sourcingPool.officeRecords || [])
      .some(allowed => JSON.stringify(allowed) === JSON.stringify(record)) ||
        !sourcingModes.verifyOfficeRecord(record, cycle, ROOT) ||
        !(packet.quotes || []).some(q => q.sourceKind === 'office-record' &&
          q.officeRecord && q.officeRecord.statementId === record.statementId &&
          q.quote === record.quote && q.pop === record.holderPopid)) {
      throw new Error('W3 office-record provenance mismatch: ' + record.statementId);
    }
  }
  if (angle && angle.assignment && angle.assignment.story && packet) {
    const packed = packet.assignment && packet.assignment.story;
    if (JSON.stringify(packed || null) !== JSON.stringify(angle.assignment.story)) {
      log('handoff repair: W1 assignment replaces drifted W2 story');
      packet.assignment = Object.assign({}, packet.assignment || {}, {
        story: angle.assignment.story
      });
    }
  }
  validateWakeHandoff(angle, packet, {
    cycle,
    persona: personaSlug,
    reporter: assign || null,
    anglePath: path.relative(ROOT, anglePath),
  });
  const persona = personaInfo(personaSlug);
  const route = stageRoute(desk, personaSlug, 'write');
  const draftName = stem + slug(route.model) + '.md';
  const draftPath = path.join(COMPARE, draftName);
  const base = draftName.replace(/\.md$/, '');

  // byline: persona's own ledger identity when set, else the fan-out assignment's
  // reporter (the rotation already picked least-used), else the desk roster
  const byline = persona
    ? { name: persona.name, popid: persona.popid, beatDomain: persona.beatDomain }
    : assign
      ? { name: assign.name, popid: assign.popid, beatDomain: assign.beatDomain }
      : await resolveByline(desk, lane, cycle);
  log('byline: ' + (byline ? byline.name + ' (' + byline.popid + (persona ? ', persona' : (assign ? ', fanout ' + byline.beatDomain : ', ' + byline.beatDomain + ', used ' + byline.usageCount)) + ')' : 'NONE — fallback, no self-record'));

  let quotes = (packet && packet.quotes) || [];
  if (PACKET_ACTIVE) {
    noteQuoteState(quotes, 'W3');
  } else if (!quotes.length) {
    const story = (packet && packet.assignment && packet.assignment.story)
      || (angle && angle.assignment && angle.assignment.story) || null;
    const askVoice = personaInfo(personaSlug) || (assign ? { name: assign.name } : null);
    const asks = collectQuoteAsks(lane, askVoice, story, angle);
    if (DRY_RUN) {
      log('W3 last-chance would interview: ' + asks.map(a => a.pop).join(', '));
    } else {
      log('W3 last-chance: packet had 0 quotes — calling citizenVoice');
      const pass = runCitizenQuotePass(asks, cycle, stem);
      quotes = pass.quotes;
      packet.quotes = quotes;
      packet.quotesRequested = asks.length;
      packet.quotesLanded = quotes.length;
      if (pass.interviews) packet.interviews = pass.interviews;
      fs.writeFileSync(packetPath, JSON.stringify(packet, null, 2));
      writeCitizenArc(stem, {
        cycle, desk, persona: personaSlug,
        story: (packet.assignment && packet.assignment.story) || (angle.assignment && angle.assignment.story),
        quotes
      });
    }
  }
  // Task 2.5.2: the assignment reaches the writer — from today's fanout entry,
  // falling back to the wake-1 angle artifact's copy. The wake-1 canon facts
  // (2.5.3 §2) ride along whichever path supplied the assignment.
  const assignment = (angle && angle.assignment)
    || (assign && assign.story ? { story: assign.story, approach: assign.approach } : null);
  if (assignment && angle && angle.canonResearch && Array.isArray(angle.canonResearch.facts)) {
    assignment.canonFacts = angle.canonResearch.facts;
  }
  // Social wiki wall — HARD inject into writer state (not optional memory_recall).
  let wallBlock = null;
  if (byline && byline.popid && !PACKET_ACTIVE) {
    try {
      const { loadReporterWall, formatWallBlock, ensureReporterWall } =
        require(path.join(__dirname, 'reporterWall'));
      if (!TEST_SHELL) await ensureReporterWall(byline.popid);
      const wall = await loadReporterWall(byline.popid, 6);
      wallBlock = formatWallBlock(wall, { name: byline.name });
      log('reporter wall: ' + (wall.tag || byline.popid) + ' posts=' + wall.posts.length);
    } catch (e) {
      log('reporter wall load failed (non-fatal): ' + e.message);
    }
  }
  const stateFile = path.join(COMPARE, base + (PACKET_ACTIVE ? '.state.json' : '.state.md'));
  let writePacket = null;
  // pipeline.89: the Packet follows her pick — the roster drops out, every self-initiated page of each
  // citizen her angle named goes in whole. No pick that resolves to a page is a failed day, not a substitute.
  let voicesPicked = null;
  // Test shell only: a free pick, or the bare writer prompt on a seat's own saved day (testReporterWrite.sh bare).
  const bareWrite = !!(SEAT_FILE || (TEST_SHELL && ((angle && angle.freeAngle) || process.env.GODWORLD_TEST_PROMPT === 'bare')));
  if (PACKET_ACTIVE && isVoicesSeat()) {
    const voices = require('./buildVoicesSlice');
    const picks = ((angle && angle.angleRead && angle.angleRead.plan && angle.angleRead.plan.targets) || [])
      .map(t => t && t.pop).filter(Boolean);
    const pages = voices.pagesForPicks(picks);
    if (!pages.length) throw new Error('Voices: the angle names no citizen with a page on the record (targets: ' + (picks.join(', ') || 'none') + ')');
    const input = JSON.parse(JSON.stringify(angle.inputPacket));
    if (input.task && input.task.creativeBrief) input.task.creativeBrief.facts = [];   // the roster stays at W1
    input.known = (input.known || [])
      .concat(pages.map(f => ({ t: 'FACT', text: f.text.replace(/\s+/g, ' ').trim(), src: f.src })))
      .concat(voices.workForPages(pages));   // pipeline.131 Cut 8: where each picked citizen works — name only, no count
    voicesPicked = { angleInput: input, pages };
    log('Voices: ' + new Set(pages.map(f => f.popid)).size + ' picked citizen(s), ' + pages.length + ' page(s) whole into the Packet');
  }
  if (PACKET_ACTIVE) {
    writePacket = livedPacket.buildWritePacket({
      cycle, desk, reporter: byline,
      story: assignment && assignment.story,
      approach: bareWrite ? null : (assignment && assignment.approach),
      angleInput: voicesPicked ? voicesPicked.angleInput : angle && angle.inputPacket,
      anglePlan: angle && angle.angleRead && angle.angleRead.plan,
      interviews: packet && packet.interviews || [],
      officeRecords: packet && packet.officeRecords || [],
      lane,
      // engine.270: running stories ride the Packet as plain lines.
      runningStories: storylineLines(loadStorylines(cycle, desk)),
      // Test shell, a seat that picked for itself: the seat file's purpose, voice, opening, length and texture
      // lists stay in the file; only its id, canon policy and canon blockers ride.
      reviewProfile: bareWrite ? bareReviewProfile(ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.reviewProfile)
        : (ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.reviewProfile),
      ...(bareWrite ? { bare: true } : {}),
    });
    if (REGATE && fs.existsSync(stateFile)) writePacket = readJson(stateFile) || writePacket; // the state the writer saw
    else {
      // agy pass 2 #2.2: a worker the reporter asked in the morning is on the record for W3 too — its finished answer
      // joins the manifest as that worker's quote before the writer sees the Packet.
      if (SEAT_FILE && angle && Array.isArray(angle.workerAnswers) && angle.workerAnswers.length && writePacket && writePacket.v === 'LEP/2') {
        writePacket = livedPacketV2Module().appendWorkerQuotes(writePacket, angle.workerAnswers, cycle).packet;
        log('morning worker answers → manifest: ' + angle.workerAnswers.map(a => a.name).join(', '));
      }
      fs.writeFileSync(stateFile, JSON.stringify(writePacket, null, 2));
    }
  } else {
    fs.writeFileSync(stateFile, buildLaneState(desk, cycle, lane, byline, quotes, persona,
      angle && angle.angleRead ? angle.angleRead.text : null, assignment, wallBlock));
  }
  log('writing on ' + (PACKET_ACTIVE ? 'typed Packet' : 'lane') + ' (' + fs.statSync(stateFile).size +
    ' B injected state' + (persona ? ' + stance anchor' : '') + (wallBlock ? ' + wall' : '') + ')...');
  const baseArtifactTag = writerArtifactTag(assign, personaSlug);
  const artifactTag = PACKET_ACTIVE
    ? (baseArtifactTag ? baseArtifactTag + '-packet-' + PACKET_CONTRACT : 'packet-' + PACKET_CONTRACT)
    : baseArtifactTag;
  const writerArgs = buildWriterArgs(
    desk,
    path.relative(ROOT, stateFile),
    personaSlug,
    artifactTag,
    route,
    cycle
  );
  // Task 2.5.5: hand the writer the byline's POPID so the memory tool pair
  // (own citizen page, cp-<popid>) joins the tool loop.
  if (PACKET_ACTIVE) writerArgs.push('--strict-source-hygiene', '--packet-only');
  if (SEAT_FILE) writerArgs.push('--seat-file', SEAT_FILE);
  if (SEAT_FILE && seatReasoning()) writerArgs.push('--reasoning', seatReasoning());
  if (stageOnCredit('write')) writerArgs.push('--claude-direct');   // infrastructure.21 Task 11: the write (and a send-back) on the Anthropic API
  if (SEAT_FILE && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatMemory === true) writerArgs.push('--seat-memory');
  if (SEAT_FILE && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatDossier === true) writerArgs.push('--seat-dossier');
  if (ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.rosterTabs === true) writerArgs.push('--roster-tabs');   // engine.394: the clubs' roster tabs on sheet_read   // pipeline.111: the team cards   // pipeline.111: the seat prompt
  if (SEAT_FILE && angle && Number(angle.workerAsksUsed) > 0) writerArgs.push('--asks-used', String(Number(angle.workerAsksUsed)));   // the ask cap is per wake
  if (SEAT_FILE && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.seatEssence === false) writerArgs.push('--no-essence');   // Celeste (builder 2026-11-22: "archived only")
  // pipeline.76 — the package's own writer tools (its grant).
  const ownTools = PACKET_ACTIVE && ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.writerTools &&
    ACTIVE_WAKE_PACKAGE.writerTools.maxToolCalls || 0;
  // pipeline.89 cut 3, live (builder 2026-11-11, "Yes" to the past-stories tool for every reporter): every
  // packet writer can ask the paper what it already published (canon_recall). A seat with tools of its own
  // keeps its cap and gets the tool added; a seat with none holds this one alone, at RECALL_ONLY_CALLS.
  const writerTools = PACKET_ACTIVE ? (ownTools || RECALL_ONLY_CALLS) : 0;
  if (writerTools) {
    writerArgs.push('--writer-tools', String(writerTools), '--canon-recall');
    log('writer tools ON: max ' + writerTools + ' calls' + (ownTools ? ' (package) + canon_recall' : ' (canon_recall only)'));
  }
  // pipeline.77 — the reward-loop group: rubric at W3, contract score at the gate, grade carried.
  const rewardLoop = PACKET_ACTIVE && !!(ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.rewardLoop);
  if (rewardLoop) { writerArgs.push('--rubric'); log('reward loop ON (package): rubric shown, contract scored, grade carried'); }
  else if (byline && byline.popid) writerArgs.push('--byline-popid', byline.popid);
  // Live W3 is always the persona writer. Packet-only + auditArticle +
  // contamination scan remain the hard walls.
  if (DRY_RUN) {
    log('DRY-RUN write — no model call');
    log('writer: ' + writerArgs.join(' '));
    log('writingMode: ' + (writePacket && writePacket.task && writePacket.task.writingMode || 'none'));
    log('goal: ' + (writePacket && writePacket.task && writePacket.task.goal || 'none'));
    log('quotes: ' + quotes.length);
    log('draft would be: ' + path.relative(ROOT, draftPath));
    return;
  }
  if (REGATE) {
    if (!arg('--only', null)) throw new Error('--regate re-gates one seat: pass --only "<name>"');
    if (!fs.existsSync(draftPath)) throw new Error('--regate: no draft at ' + path.relative(ROOT, draftPath));
    log('REGATE — reusing the draft and W3 state on disk; writer not called');
  } else {
    // pipeline.121 (agy 2026-11-29 #4): the draft name is the cycle's, so a seat that files on several days finds the
    // last day's draft still there. Tamsin's empty 11-25 write re-staged 11-24's piece (same bytes), delivered and
    // ingested it twice. The old draft is set aside first, so an empty write reads as no draft.
    if (fs.existsSync(draftPath)) {
      const aside = draftPath.replace(/\.md$/, '') + '.prior-' + fs.statSync(draftPath).mtimeMs.toFixed(0) + '.md';
      fs.renameSync(draftPath, aside);
      log('earlier draft set aside: ' + path.relative(ROOT, aside));
    }
    execFileSync('node', writerArgs, { cwd: ROOT, stdio: 'inherit', timeout: 600000 });
  }
  if (!fs.existsSync(draftPath)) throw new Error('writer produced no draft at ' + path.relative(ROOT, draftPath));
  // pipeline.76 — a writer-tools run amends the claim manifest in the state file; every check
  // below (contamination, verbatim, Rhea's --article-packet) reads the amended Packet.
  if (writerTools) writePacket = readJson(stateFile) || writePacket;

  // pipeline.89 (builder 2026-10-25) — gate 'off': no Rhea verdict on this seat's path. The
  // contamination wall stays and decides staged vs flagged; the contract grade still runs below.
  const gateOff = !!(ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.gate === 'off');
  // pipeline.114: the checks and the gate, on the first draft and again on each fix of a piece the desk sent back.
  const gateDraft = () => {
    const draftText = fs.readFileSync(draftPath, 'utf8');
    const shape = require('./livedArticleShape').isSummaryArticle(draftText);
    const s344Gate = PACKET_ACTIVE ? require('./s344ArticleGate').evaluate(draftText, {
      desk,
      assignment: assignment && assignment.story && (assignment.story.angle || assignment.story.label) || '',
      quotes,
      packet: writePacket,
      requireQuote: false,
    }) : { fail: false, findings: [] };
    if (!PACKET_ACTIVE && shape.fail) {
      throw new Error('W3 refused summary article: ' + shape.reasons.join(','));
    }

    const contamination = articleContamination.scanFile(draftPath, { desk, packet: writePacket });
    if (contamination.fail) {
      log('deterministic contamination blocker: ' + contamination.findings
        .map(row => row.check + '=' + row.issue).join('; '));
    }
    if (s344Gate.fail) {
      log('s344 slot findings (non-blocking): ' + s344Gate.findings
        .map(row => row.check + '=' + row.issue).join('; '));
    }
    if (s344Gate.observations && s344Gate.observations.length) {
      log('s344 slot observations: ' + s344Gate.observations
        .map(row => row.check + '=' + row.issue).join('; '));
    }
    if (PACKET_ACTIVE && shape.fail) {
      log('article shape notes (non-blocking): ' + shape.reasons.join(','));
    }
    if (PACKET_ACTIVE && shape.observations && shape.observations.length) {
      log('article shape observations: ' + shape.observations.join(','));
    }

    // pipeline.75 — deterministic checks. thin flags the draft whatever Rhea says; verbatim slice
    // text is a WARN in the record only. The engine-term check was retired 2026-10-18 (builder:
    // ledger terms are not contamination; there is no engine-words gate).
    const targetWords = writePacket && writePacket.reviewProfile && writePacket.reviewProfile.articleContract &&
      writePacket.reviewProfile.articleContract.targetWords || null;
    const thin = thinCheck(draftText, targetWords, ACTIVE_WAKE_PACKAGE && ACTIVE_WAKE_PACKAGE.thinFloor);
    const verbatim = PACKET_ACTIVE ? verbatimSliceRuns(draftText, writePacket) : [];
    const checkFlags = thin.thin ? [thin.reason] : [];
    if (checkFlags.length) log('deterministic check flags: ' + checkFlags.join('; '));
    if (verbatim.length) log('WARN verbatim slice text: ' + verbatim.map(h => '"' + h.run + '"').join('; '));

    // gate (skipped for --no-gate samples)
    //
    // pipeline.62 — Rhea is the gate. Two things skip her, both §4.7 doctrine:
    //   1. the contamination wall — a second Oakland printed over the sheet
    //      (real-world entities, imported blight, lattice speech, invented
    //      voices, repair chrome), which explicitly overrides a Rhea pass;
    //   2. a genuine assignment swap — a faith coverage-gap INTAKE stapled to a
    //      transit story. That is a contradiction of the recorded assignment,
    //      and Rhea reads the draft, not the assignment pairing, so she cannot
    //      catch it herself.
    // Slot findings (missing '?', assignment-token overlap, phase words in a
    // lede) are observations for the log, never a reason a draft goes unseen.
    let rhea = null, pass = false, rheaProof = null;
    let blockedContractScore = null; // pipeline.77
    const assignmentSwap = PACKET_ACTIVE &&
      s344Gate.findings.some(row => row.issue === 'assignment-intake-mismatch');
    if (assignmentSwap) log('assignment swap — INTAKE does not belong to this story; Rhea skipped');
    const skipRhea = contamination.fail || assignmentSwap || gateOff;
    if (gateOff && !NO_GATE) log('gate OFF for this seat (pipeline.89) — contamination wall only, no Rhea verdict');
    if (NO_GATE) {
      log('gate SKIPPED (--no-gate sample) — output is ungated, NOT canon');
    } else if (!skipRhea) {
      // codex pipeline.76 #3: a fresh verdict or none — a stale same-name verdict is never re-read.
      fs.rmSync(path.join(COMPARE, base + '.rhea.json'), { force: true });
      log('gating...');
      try {
        execFileSync('node', [path.join(ROOT, 'scripts', 'cron-rhea-gate.js'), '--draft', path.relative(ROOT, draftPath),
          '--model', GATE_MODEL, '--backend', GATE_BACKEND, '--api-model', GATE_API_MODEL, '--cycle', cycle,
          ...(personaSlug ? ['--persona', personaSlug] : []),
          ...(PACKET_ACTIVE ? ['--article-packet', path.relative(ROOT, stateFile)] : []),
          // pipeline.45: the wake-2 packet backs the INTAKE quoted-source check.
          '--packet', path.relative(ROOT, packetPath),
          // Task 2.5.3: wake-1 validated canon facts ride into the gate as
          // verified prior coverage (cited history is not a contradiction).
          ...(angle && angle.canonResearch ? ['--canon-facts', path.relative(ROOT, anglePath)] : []),
          ...(rewardLoop ? ['--contract-score'] : [])],
          { cwd: ROOT, stdio: 'inherit', timeout: 600000 });
      } catch (_) { /* gate exit 2/3 — verdict json still written */ }
      const verdictPath = path.join(COMPARE, base + '.rhea.json');
      rhea = readJson(verdictPath);
      rheaProof = exactRheaProof(rhea, fs.readFileSync(draftPath, 'utf8'),
        writerTools && writePacket && writePacket.manifest ? writePacket.manifest.id : null);
      pass = rheaProof.ok;
      if (rhea && rhea.pass === true && !pass) log('Rhea pass rejected: ' + rheaProof.reason);
    } else if (rewardLoop) {
      // pipeline.77: blocked before Rhea, still graded for shape (C111 Carmen: contamination flag, no grade).
      try {
        execFileSync('node', [path.join(ROOT, 'scripts', 'cron-rhea-gate.js'), '--draft', path.relative(ROOT, draftPath),
          '--contract-only', '--backend', GATE_BACKEND, '--api-model', GATE_API_MODEL, '--cycle', cycle,
          ...(personaSlug ? ['--persona', personaSlug] : [])], { cwd: ROOT, stdio: 'inherit', timeout: 300000 });
        const co = readJson(path.join(COMPARE, base + '.contract.json'));
        if (co && co.contractScore) blockedContractScore = co.contractScore;
      } catch (e) { log('contract score (no Rhea) failed (non-fatal): ' + e.message); }
    }
    if (gateOff && !NO_GATE && !contamination.fail) {
      // The filing carries a proof-shaped record (hash + grade) so Saturday's and the router's
      // exact-hash readers take it; `gate: 'off'` says no model read it. No verdict file exists.
      rheaProof = { ok: true, articleSha256: crypto.createHash('sha256').update(fs.readFileSync(draftPath, 'utf8')).digest('hex') };
      pass = true;
    }
    if (pass && checkFlags.length) { pass = false; log('Rhea pass overridden by deterministic checks: ' + checkFlags.join('; ')); }
    return { contamination, targetWords, thin, verbatim, checkFlags, rhea, pass, rheaProof, blockedContractScore, assignmentSwap };
  };
  let gate = gateDraft();
  // pipeline.114 (builder 2026-11-19/20: "All crons get failed articles returned to them already"; "didn't finish the
  // build"): a flagged piece goes back to the journalist who wrote it — his piece as filed, every finding the gate
  // returned, the grade — he fixes that piece and it is gated again. It goes back while each fix clears findings; a
  // fix with as many as the piece before ends the return (lib/sentBack.js goesBack). Every round is kept on file.
  const rounds = [];
  let findingsBefore = null;
  // A re-gate keeps the writer out; the test shell alone may let the return run on a draft already on disk
  // (GODWORLD_TEST_SENT_BACK=1), so the loop is proven on a real flagged piece before a live run.
  const returnAllowed = !REGATE || (TEST_SHELL && process.env.GODWORLD_TEST_SENT_BACK === '1');
  while (!NO_GATE && returnAllowed && sentBack.goesBack(gate, findingsBefore)) {
    const n = rounds.length + 1;
    const keptFile = path.join(COMPARE, base + '.sent-back-' + n + '.md');
    const noteFile = path.join(COMPARE, base + '.sent-back-' + n + '.json');
    fs.copyFileSync(draftPath, keptFile);
    const note = sentBack.noteOf(fs.readFileSync(draftPath, 'utf8'), gate);
    fs.writeFileSync(noteFile, JSON.stringify(note, null, 2));
    rounds.push({ round: n, draft: path.relative(ROOT, keptFile), findings: note.findings.length, failing: sentBack.failingOf(gate), grade: note.grade,
      rheaPass: gate.rhea ? gate.rhea.pass : null });
    findingsBefore = sentBack.failingOf(gate);   // the stop rule counts what fails the piece, not notes
    log('sent back to ' + (byline ? byline.name : desk) + ' (' + n + '): ' + note.findings.length + ' finding(s)' +
      (note.grade ? ', graded ' + note.grade.score + '/' + note.grade.max : ''));
    try {
      execFileSync('node', writerArgs.concat(['--sent-back', path.relative(ROOT, noteFile)]), { cwd: ROOT, stdio: 'inherit', timeout: 600000 });
    } catch (e) {
      log('the fix did not come back (' + e.message + '); the piece as filed stands');
      fs.copyFileSync(keptFile, draftPath);
      break;
    }
    if (!fs.existsSync(draftPath) || fs.readFileSync(draftPath, 'utf8') === fs.readFileSync(keptFile, 'utf8')) {
      log('the fix came back unchanged; the piece as filed stands');
      fs.copyFileSync(keptFile, draftPath);
      break;
    }
    if (writerTools) writePacket = readJson(stateFile) || writePacket;
    gate = gateDraft();
    const kept = sentBack.keptOf(fs.readFileSync(keptFile, 'utf8'), fs.readFileSync(draftPath, 'utf8'));
    rounds[rounds.length - 1].kept = kept;   // paragraphs the fix left word for word
    log('fix ' + n + ' gated: ' + (gate.pass ? 'PASS' : sentBack.findingsOf(gate).length + ' finding(s)') +
      ' — kept ' + kept.kept + ' of ' + kept.filed + ' paragraphs as filed (' + kept.fix + ' in the fix)');
  }
  const { contamination, targetWords, thin, verbatim, checkFlags, rhea, pass, rheaProof, blockedContractScore } = gate;

  // route (the wall — identical semantics to runWake)
  const destDir = NO_GATE ? SAMPLES : (pass ? STAGED : FLAGGED);
  fs.mkdirSync(destDir, { recursive: true });
  const stagedName = (NO_GATE || pass) ? base + (NO_GATE ? '.sample.md' : '.staged.md') : draftName;
  const destPath = uniqueDest(destDir, stagedName);
  fs.copyFileSync(draftPath, destPath);
  if (NO_GATE) {
    fs.writeFileSync(path.join(SAMPLES, base + '.sample.json'), JSON.stringify({
      status: 'ungated-sample', desk, cycle, persona: personaSlug, byline: byline ? byline.name : null, bylinePopid: byline ? byline.popid : null,
      article: path.relative(ROOT, destPath),
      quotesLanded: quotes.length,
      note: 'UNGATED sample (--no-gate, S332): writer+quotes ran on raw API; the Rhea gate was skipped (needs subscription). NOT canon, review-only.',
      builtAt: new Date().toISOString()
    }, null, 2));
  } else if (pass) {
    if (voicesPicked) {
      try { require('./buildVoicesSlice').recordRan(voicesPicked.pages, cycle); }
      catch (e) { log('voices memory not written (non-fatal): ' + e.message); }
    }
    const bylineUsage = await recordBylineUsage(cycle, byline, base);   // engine.88: author earns byline-landed
    log('byline-landed: ' + (bylineUsage.recorded ? 'recorded for ' + byline.name : 'skipped — ' + bylineUsage.reason));
    // S492 fix: the sidecar used to sit at a FIXED base+'.staged.json' path
    // while its own .md got a uniqueDest suffix on collision — so a desk
    // that files more than once per cycle (Nia draining her UNDOCKED backlog
    // one pilot per day is the confirmed case) had every earlier day's
    // sidecar overwritten in place. The .md survived under a suffixed name;
    // its Citizen_Media_Usage credit did not, because cron-saturday-run's
    // stepSheets reads sidecars, not markdown. Naming the sidecar off
    // destPath's own (possibly suffixed) basename keeps the two files paired
    // 1:1, so every gate-passed filing survives to Saturday, not just
    // whichever one last held the plain name. Confirmed empirically: c105's
    // Marcus Walker (POP-00962) filing staged clean and correctly-attributed
    // (undocked_..._staged-2321.md) but left no sidecar once Sep 4's Dane
    // re-filing overwrote undocked_..._staged.json; his UsageCount stayed
    // blank despite the interview and draft both being real.
    const sidecarPath = path.join(STAGED, path.basename(destPath).replace(/\.md$/, '.json'));
    const draftBody = fs.readFileSync(draftPath, 'utf8');
    let intake = buildIntakeSidecar(draftBody, quotes,
      storylineTagFor(assignment && assignment.story, cycle));
    intake = injectPrintedCitizens(intake, draftBody, byline);
    if (desk === 'undocked-digest') {
      try {
        const { loadNiaWeeklySlice } = require(path.join(__dirname, 'buildNiaSlice'));
        const weekly = loadNiaWeeklySlice(cycle);
        intake = injectWeeklyPilotCredit(intake, draftBody, weekly && weekly.pilots);
      } catch (e) { log('weekly credit injection skipped (non-fatal): ' + e.message); }
    }
    fs.writeFileSync(sidecarPath, JSON.stringify({
      status: 'staged', desk, cycle, persona: personaSlug, byline: byline ? byline.name : null, bylinePopid: byline ? byline.popid : null,
      article: path.relative(ROOT, destPath),
      bylineUsage,
      // pipeline.45 Phase 1: the id-enriched INTAKE — the one surface the
      // Saturday run (sheets, Supermemory tags, EIC audit) reads.
      intake,
      rhea: gateOff
        ? { pass: true, gate: 'off', model: null, manifestId: null, draftSha256: rheaProof.articleSha256, verdict: null,
            ranAt: new Date().toISOString(),
            ...(blockedContractScore && Number.isInteger(blockedContractScore.score) ? { contractScore: blockedContractScore } : {}) }
        : stagedRheaProof(rhea, rheaProof.articleSha256,
          path.join(COMPARE, base + '.rhea.json')),
      note: 'M–F probation wall (S332): retrievable by the Saturday compile ONLY; NOT canon fact. Reporters/sift must not cite staged drafts.',
      ...(rounds.length ? { sentBack: rounds } : {}),   // pipeline.114: the rounds this piece went back to its writer
      stagedAt: new Date().toISOString()
    }, null, 2));
    // pipeline.78 (codex #3): bind this filing's own Packet — Saturday's contamination re-scan
    // reads it, not the root state a later write of the same base overwrites.
    if (PACKET_ACTIVE && writePacket && typeof writePacket === 'object') {
      fs.mkdirSync(STAGED_PACKETS, { recursive: true });
      fs.writeFileSync(path.join(STAGED_PACKETS, require('../lib/articleIntake').stagedPacketName(destPath)),
        JSON.stringify(writePacket, null, 2));
    }
    // Task 2.5.3 — wire pulse: the staged filing hits the room's wire.
    const headline = String(fs.readFileSync(draftPath, 'utf8').split('\n').find(l => l.trim()) || '')
      .replace(/^#+\s*/, '').replace(/[*_`]/g, '').slice(0, 90).trim();
    appendWireEntry(cycle, '- c' + cycle + ' ' + desk + ' | ' + (byline ? byline.name : 'desk') + ': "' + headline + '" (staged)');
  } else {
    // pipeline.75 (codex #3): a check-flagged draft carries its check reasons — delivery prints
    // this file's flags, and a Rhea PASS summary alone would read as no reason at all.
    fs.writeFileSync(path.join(FLAGGED, base + '.flags.json'),
      JSON.stringify({ draft: draftName,
        flags: checkFlags.map(f => ({ severity: 'high', claim: 'deterministic check', issue: f }))
          .concat((rhea && rhea.flags) || []),
        checkFlags,
        contamination: contamination.findings,
        summary: contamination.fail ? 'deterministic world-contamination blocker failed' :
          checkFlags.length ? 'deterministic checks: ' + checkFlags.join('; ') :
          (rhea && rhea.summary) || 'no rhea verdict',
        sentBack: rounds }, null, 2));
  }

  // pipeline.60: Nia filed on this cycle's un-recapped episodes — mark them in
  // the recap ledger so tomorrow's slice doesn't re-litigate them. Staged AND
  // flagged both count as filed (a flagged draft is a human recovery step, not
  // an automatic re-run). EpisodeIds ride the lane refs ('undocked:<id>').
  // (e) NEXT BUILD: the weekly digest marks its OWN idempotency key
  // ('weekly-c<N>', from buildNiaSlice's weeklyKey) — never a real EpisodeId —
  // so it can never suppress or re-litigate a daily recap; it only stops
  // itself from re-filing the same cycle's digest on a cron re-run.
  if ((personaSlug === 'nia-rook' || personaSlug === 'nia-rook-weekly') && !NO_GATE) {
    try {
      const { markRecapped, weeklyKey } = require(path.join(__dirname, 'buildNiaSlice'));
      const ids = personaSlug === 'nia-rook-weekly'
        ? [weeklyKey(cycle)]
        : lane.map(e => e && e.ref).filter(r => /^undocked:/.test(r || '')).map(r => r.slice('undocked:'.length));
      markRecapped(ids, { cycle, stem: base, disposition: pass ? 'staged' : 'flagged' });
      log('recap ledger: marked ' + ids.length + ' episode(s)/digest filed');
    } catch (e) {
      log('recap ledger mark failed (non-fatal): ' + e.message);
    }
  }

  // reporter self-record (author-side; persona POPID when set)
  let selfRecord = null;
  if (byline && pass && !TEST_SHELL) {
    const headline = (() => {
      const first = fs.readFileSync(draftPath, 'utf8').split('\n').find(l => l.trim());
      return String(first || '').replace(/^#+\s*/, '').replace(/[*_`]/g, '').slice(0, 100).trim() || (desk + ' filing c' + cycle);
    })();
    log('reporter self-record: ' + byline.name + ' <- "' + headline + '"');
    try {
      const out = execFileSync('node', [path.join(ROOT, 'scripts', 'citizenVoice.js'),
        '--pop=' + byline.popid, '--record-text=' + headline, '--record-kind=filed', '--cycle=' + cycle],
        { cwd: ROOT, encoding: 'utf8', timeout: 300000 });
      selfRecord = { recorded: true, out: out.trim().slice(-200) };
    } catch (e) { selfRecord = { recorded: false, reason: e.status === 2 ? 'no-dials (fallback)' : e.message }; log('self-record fallback: ' + (selfRecord.reason)); }
  }

  // pipeline.77 — the grade rides the reporter's own page into the next W1, pass or flag alike
  // (a flagged piece's shape is still feedback). Same --record-text path as "filed:".
  const contractScore = rewardLoop && (rhea && rhea.contractScore || blockedContractScore) || null;
  let gradeRecord = null;
  if (!TEST_SHELL && rewardLoop && byline && contractScore && Number.isInteger(contractScore.score)) {
    const gradeLine = gradedLine(contractScore);
    try {
      execFileSync('node', [path.join(ROOT, 'scripts', 'citizenVoice.js'),
        '--pop=' + byline.popid, '--record-text=' + gradeText(contractScore), '--record-kind=graded',
        '--record-score=' + contractScore.score, '--record-max=' + (contractScore.max || 4), '--cycle=' + cycle,
        ...(personaSlug ? ['--page-key=graded-' + personaSlug + '-' + new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }).replace(/[^0-9]/g, '')] : [])],   // agy Anthony step 4 #5: Monday's grade survives Thursday's
        { cwd: ROOT, encoding: 'utf8', timeout: 300000 });
      gradeRecord = { recorded: true, line: gradeLine };
      log('reporter grade carried: ' + gradeLine);
    } catch (e) { gradeRecord = { recorded: false, line: gradeLine, reason: e.message }; log('grade carry failed (non-fatal): ' + e.message); }
  }

  // Task 2.5.3 — self-scoring footer check (pressure-test #6, deterministic).
  const footerPresent = /<!--\s*SELF-SCORE:/.test(fs.readFileSync(draftPath, 'utf8'));
  // Task 2.5.5 — tool-use scoreboard column (pressure-test #5): did the writer dig?
  const traceStem = artifactTag ? desk + '_c' + cycle + '_' + artifactTag : desk + '_c' + cycle;
  const traceArt = personaSlug ? readJson(path.join(COMPARE, traceStem + '_' + personaSlug + '.tooltrace.json'))
    : readJson(path.join(COMPARE, traceStem + '.tooltrace.json'));
  const record = {
    mode: 'wake-write', desk, cycle,
    provider: route.provider,
    model: route.model,
    configuredWriterModel: route.model,
    gateModel: GATE_BACKEND === 'api' ? GATE_API_MODEL : GATE_MODEL,
    persona: personaSlug,
    byline: byline ? { name: byline.name, popid: byline.popid, beatDomain: byline.beatDomain } : null,
    laneEntries: lane.length, quotesLanded: quotes.length,
    disposition: NO_GATE ? 'ungated-sample' : (pass ? 'staged' : 'flagged'),
    rheaPass: rhea ? rhea.pass : null, rheaFlagCount: rhea ? rhea.flagCount : null,
    contamination,
    footerPresent: rewardLoop ? null : footerPresent,
    toolUse: traceArt ? traceArt.calls.map(t => t.tool) : [],
    // pipeline.75 checks
    toolCalls: traceArt ? traceArt.calls.length : 0,
    wordCount: thin.words, targetWords,
    capHit: Number(angle && angle.angleCapHits) || 0,
    checkFlags, verbatimWarn: verbatim,
    // pipeline.77 group — shape score from the gate; the SELF-SCORE footer is retired for the group
    rewardLoop, contractScore, gradeRecord,
    article: path.relative(ROOT, destPath),
    sentBack: rounds,   // pipeline.114
    selfRecord, ranAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(COMPARE, base + '.wake.json'), JSON.stringify(record, null, 2));
  // pipeline.89 — what this writer said they couldn't find, plus the calls that came back empty.
  try {
    const gapsEntry = formatGapsEntry(cycle, desk, byline ? byline.name : 'desk', record.disposition,
      absenceLines(fs.readFileSync(draftPath, 'utf8')), thinToolCalls(traceArt ? traceArt.calls : []));
    // Test shell: the gap note stays in the shell's own log. Before 2026-11-11 it reached the live production log
    // (14 "(ungated-sample)" entries in C114/C115, removed the same night).
    const gapsFile = TEST_SHELL ? path.join(TEST_SHELL, 'production_log_c' + cycle + '.md') : undefined;
    if (appendGapsEntry(cycle, gapsEntry, gapsFile)) log('gaps logged: ' + gapsEntry.split('\n').length + ' line(s) → ' + (TEST_SHELL ? 'test-shell log' : 'production log'));
  } catch (e) { log('gaps extract failed (non-fatal): ' + e.message); }
  SEAT_CHECKS = { stage: 'write', toolCalls: record.toolCalls, capHits: record.capHit, thin: thin.thin,
    verbatim, words: thin.words,
    contractScore: contractScore && Number.isInteger(contractScore.score) ? contractScore.score : null,
    contractMax: contractScore && Number.isInteger(contractScore.score) ? (contractScore.max || 4) : null };
  if (rewardLoop) appendRewardLoopRead(cycle, {
    date: centralDate(), name: byline && byline.name, persona: personaSlug, model: route.model,
    contractScore: contractScore ? (contractScore.error ? { error: contractScore.error } : {
      score: contractScore.score, max: contractScore.max || 4, opened: contractScore.opened,
      purposeMet: contractScore.purposeMet, inTarget: contractScore.inTarget, short: contractScore.short }) : null,
    rheaPass: rhea ? rhea.pass : null, disposition: record.disposition, words: thin.words,
    thin: thin.thin, verbatim: verbatim.length, toolCalls: record.toolCalls, capHit: record.capHit,
    // pipeline.114: each time the piece went back — the findings and grade it went back with; the row's own grade is the last
    sentBack: rounds.map((r) => ({ round: r.round, findings: r.findings, score: r.grade ? r.grade.score : null, rheaPass: r.rheaPass })) });
  // Task 2.5.3 — §4 closes the growing story doc: where the article landed.
  storyDocAppend(stem, '§4 THE ARTICLE (wake 3)',
    '- draft: ' + path.relative(ROOT, destPath) + '\n- disposition: ' + record.disposition +
    (rhea ? '\n- rhea: ' + (rhea.pass ? 'PASS' : 'flagged (' + rhea.flagCount + ')') : '') +
    '\n- self-score footer: ' + (rewardLoop ? 'retired (reward loop — score in .wake.json contractScore)' : (footerPresent ? 'present' : 'MISSING')) +
    '\n- tool use: ' + (record.toolUse.length ? record.toolUse.join(', ') : 'none'));
  console.log('\n=== write disposition: ' + record.disposition.toUpperCase() + ' ===');
  console.log(JSON.stringify(record, null, 2));
}

async function runWake() {
  const cycle = arg('--cycle', null) || detectCycle();
  const signalPath = path.join(ROOT, 'output', 'desk_signal_c' + cycle + '.json');
  const signal = readJson(signalPath);
  if (!signal || !signal.lanes) throw new Error('no desk_signal at ' + path.relative(ROOT, signalPath) + ' — run buildWorldSummary first');

  const lane = signal.lanes[DESK];
  console.log('Daily Writer-Wake — ' + DESK + ' c' + cycle);
  console.log('===================================');
  if (!lane || !lane.length) {   // guarded skip, not a crash (chicago/letters have no lane)
    console.log('[wake] no "' + DESK + '" lane in desk_signal — skipping (not an error).');
    return;
  }
  if (budgetReached(cycle)) return;   // S339 submission budget — exit before writer spend
  // R2 — ledger snapshot freshness (S252/S329 pattern; degrade-not-drop)
  if (!TEST_SHELL) require('./canon-name-check').ensureLedgerSnapshot(cycle);
  const route = deskRoute(DESK);
  const draftName = DESK + '_c' + cycle + '_' + OUT_TAG + slug(route.model) + '.md';
  const draftPath = path.join(COMPARE, draftName);
  const base = draftName.replace(/\.md$/, '');

  // 1. LAYER 1 — byline (persona's own ledger identity when --persona is set)
  log('resolving byline...');
  const wakePersona = personaInfo();
  const byline = wakePersona
    ? { name: wakePersona.name, popid: wakePersona.popid, beatDomain: wakePersona.beatDomain }
    : await resolveByline(DESK, lane, cycle);
  log('byline: ' + (byline ? byline.name + ' (' + byline.popid + (wakePersona ? ', persona' : ', ' + byline.beatDomain + ', used ' + byline.usageCount) + ')' : 'NONE — fallback, no self-record'));

  // 2. LAYER 4 — citizen quote pre-pass (real POPID-linked voices, recorded PRESS)
  const asks = collectQuoteAsks(lane, wakePersona);
  let quotes = [];
  if (asks.length) {
    log('quote pre-pass: ' + asks.length + ' citizen(s)...');
    const asksPath = path.join(COMPARE, base + '.asks.json');
    fs.mkdirSync(COMPARE, { recursive: true });
    fs.writeFileSync(asksPath, JSON.stringify(asks, null, 2));
    try {
      const out = execFileSync('node', [path.join(ROOT, 'scripts', 'citizenVoice.js'),
        '--batch=' + asksPath, '--cycle=' + cycle], { cwd: ROOT, encoding: 'utf8', timeout: 600000 });
      quotes = parseBatchQuotes(out);
      log('quote parse: ' + quotes.length + ' usable of batch output');
      log('quotes landed: ' + quotes.length + '/' + asks.length + (quotes.length ? ' (' + quotes.map(q => q.name).join(', ') + ')' : ''));
    } catch (e) { log('quote pre-pass failed (non-fatal): ' + e.message); }
  }

  // 3. LAYER 3 — write on-lane (inject the lane + quotes, NOT the 40k blob)
  const stateFile = path.join(COMPARE, base + '.state.md');
  fs.writeFileSync(stateFile, buildLaneState(DESK, cycle, lane, byline, quotes, wakePersona, null));
  log('writing on lane (' + fs.statSync(stateFile).size + ' B injected state' + (wakePersona ? ' + stance anchor' : '') + ')...');
  execFileSync('node', [path.join(ROOT, 'scripts', 'cron-desk-writer.js'), '--desk', DESK,
    '--state-file', path.relative(ROOT, stateFile),
    ...(PERSONA ? ['--persona', PERSONA] : [])], { cwd: ROOT, stdio: 'inherit', timeout: 600000 });
  if (!fs.existsSync(draftPath)) throw new Error('writer produced no draft at ' + path.relative(ROOT, draftPath));

  const contamination = articleContamination.scanFile(draftPath, { desk: DESK });
  if (contamination.fail) {
    log('deterministic contamination blocker: ' + contamination.findings
      .map(row => row.check + '=' + row.issue).join('; '));
  }

  // 4. LAYER 2 — gate (existing headless Rhea). Skipped for --no-gate samples
  // (gate needs the subscription; writer/quotes are API-only).
  let rhea = null, pass = false, rheaProof = null;
  if (NO_GATE) {
    log('gate SKIPPED (--no-gate sample) — output is ungated, NOT canon');
  } else if (!contamination.fail) {
    log('gating...');
    try {
      execFileSync('node', [path.join(ROOT, 'scripts', 'cron-rhea-gate.js'), '--draft', path.relative(ROOT, draftPath),
        '--model', GATE_MODEL, '--backend', GATE_BACKEND, '--api-model', GATE_API_MODEL, '--cycle', cycle], { cwd: ROOT, stdio: 'inherit', timeout: 600000 });
    } catch (_) { /* gate exit 2/3 — verdict json still written */ }
    const verdictPath = path.join(COMPARE, base + '.rhea.json');
    rhea = readJson(verdictPath);
    rheaProof = exactRheaProof(rhea, fs.readFileSync(draftPath, 'utf8'));
    pass = rheaProof.ok;
    if (rhea && rhea.pass === true && !pass) log('Rhea pass rejected: ' + rheaProof.reason);
  }

  // 5. LAYER 5 — THE WALL: stage (probation), never canon-ingest here.
  // --no-gate samples go to samples/ (ungated, review-only, never canon).
  const destDir = NO_GATE ? SAMPLES : (pass ? STAGED : FLAGGED);
  fs.mkdirSync(destDir, { recursive: true });
  const stagedName = (NO_GATE || pass) ? base + (NO_GATE ? '.sample.md' : '.staged.md') : draftName;
  const destPath = uniqueDest(destDir, stagedName);   // 2026-07-25: a rerun must not clobber the earlier review copy
  fs.copyFileSync(draftPath, destPath);
  if (NO_GATE) {
    fs.writeFileSync(path.join(SAMPLES, base + '.sample.json'), JSON.stringify({
      status: 'ungated-sample', desk: DESK, cycle, byline: byline ? byline.name : null, bylinePopid: byline ? byline.popid : null,
      article: path.relative(ROOT, destPath),
      quotesLanded: quotes.length,
      note: 'UNGATED sample (--no-gate, S332): writer+quotes ran on raw API; the Rhea gate was skipped (needs subscription). NOT canon, review-only.',
      builtAt: new Date().toISOString()
    }, null, 2));
  } else if (pass) {
    const bylineUsage = await recordBylineUsage(cycle, byline, base);   // engine.88: author earns byline-landed
    log('byline-landed: ' + (bylineUsage.recorded ? 'recorded for ' + byline.name : 'skipped — ' + bylineUsage.reason));
    // S492 fix — same sidecar/destPath pairing bug as runWrite above.
    const sidecarPath = path.join(STAGED, path.basename(destPath).replace(/\.md$/, '.json'));
    fs.writeFileSync(sidecarPath, JSON.stringify({
      status: 'staged', desk: DESK, cycle, byline: byline ? byline.name : null, bylinePopid: byline ? byline.popid : null,
      article: path.relative(ROOT, destPath),
      bylineUsage,
      rhea: stagedRheaProof(rhea, rheaProof.articleSha256,
        path.join(COMPARE, base + '.rhea.json')),
      note: 'M–F probation wall (S332): retrievable by the Saturday compile ONLY; NOT canon fact. Reporters/sift must not cite staged drafts.',
      stagedAt: new Date().toISOString()
    }, null, 2));
  } else {
    fs.writeFileSync(path.join(FLAGGED, base + '.flags.json'),
      JSON.stringify({ draft: draftName, flags: (rhea && rhea.flags) || [],
        contamination: contamination.findings,
        summary: contamination.fail ? 'deterministic world-contamination blocker failed' :
          (rhea && rhea.summary) || 'no rhea verdict' }, null, 2));
  }

  // 6. LAYER 5 — reporter records their own filing (page + gated intake, author-side)
  let selfRecord = null;
  if (byline && pass && !TEST_SHELL) {
    const headline = (() => {
      const first = fs.readFileSync(draftPath, 'utf8').split('\n').find(l => l.trim());
      return String(first || '').replace(/^#+\s*/, '').replace(/[*_`]/g, '').slice(0, 100).trim() || (DESK + ' filing c' + cycle);
    })();
    log('reporter self-record: ' + byline.name + ' <- "' + headline + '"');
    try {
      const out = execFileSync('node', [path.join(ROOT, 'scripts', 'citizenVoice.js'),
        '--pop=' + byline.popid, '--record-text=' + headline, '--record-kind=filed', '--cycle=' + cycle],
        { cwd: ROOT, encoding: 'utf8', timeout: 300000 });
      selfRecord = { recorded: true, out: out.trim().slice(-200) };
    } catch (e) { selfRecord = { recorded: false, reason: e.status === 2 ? 'no-dials (fallback)' : e.message }; log('self-record fallback: ' + (selfRecord.reason)); }
  }

  const record = {
    mode: 'wake', desk: DESK, cycle, provider: route.provider, model: route.model, gateModel: GATE_BACKEND === 'api' ? GATE_API_MODEL : GATE_MODEL,
    persona: PERSONA,
    byline: byline ? { name: byline.name, popid: byline.popid, beatDomain: byline.beatDomain } : null,
    laneEntries: lane.length, quotesRequested: asks.length, quotesLanded: quotes.length,
    disposition: NO_GATE ? 'ungated-sample' : (pass ? 'staged' : 'flagged'),
    rheaPass: rhea ? rhea.pass : null, rheaFlagCount: rhea ? rhea.flagCount : null,
    contamination,
    article: path.relative(ROOT, destPath),
    selfRecord, ranAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(COMPARE, base + '.wake.json'), JSON.stringify(record, null, 2));
  console.log('\n=== wake disposition: ' + record.disposition.toUpperCase() + ' ===');
  console.log(JSON.stringify(record, null, 2));
}

function main() {
  const cycle = arg('--cycle', null) || detectCycle();
  const route = deskRoute(DESK);
  const draftName = DESK + '_c' + cycle + '_' + OUT_TAG + slug(route.model) + '.md';
  const draftPath = path.join(COMPARE, draftName);
  const base = draftName.replace(/\.md$/, '');

  console.log('Single-Desk Headless Run — ' + DESK + ' c' + cycle);
  console.log('===================================');
  console.log('write: ' + route.provider + '/' + route.model + ' · gate: ' + GATE_MODEL);

  // 1. WRITE (model resolved from the desk-model-map inside the writer)
  log('writing...');
  execFileSync('node', [path.join(__dirname, 'cron-desk-writer.js'), '--desk', DESK,
    ...(PERSONA ? ['--persona', PERSONA] : [])],
    { cwd: ROOT, stdio: 'inherit', timeout: 600000 });
  if (!fs.existsSync(draftPath)) throw new Error('writer produced no draft at ' + path.relative(ROOT, draftPath));

  // 2. GATE (independent Rhea; non-zero exit = flagged/parse, not fatal here)
  log('gating...');
  try {
    execFileSync('node', [path.join(__dirname, 'cron-rhea-gate.js'), '--draft', path.relative(ROOT, draftPath),
      '--model', GATE_MODEL, '--backend', GATE_BACKEND, '--api-model', GATE_API_MODEL, '--cycle', cycle], { cwd: ROOT, stdio: 'inherit', timeout: 600000 });
  } catch (_) { /* gate exits 2 (flagged) / 3 (parse) — verdict json is still written */ }

  const rhea = readJson(path.join(COMPARE, base + '.rhea.json'));
  const scorecard = readJson(path.join(COMPARE, base + '.scorecard.json'));

  // 3. ROUTE
  const pass = rhea && rhea.pass === true;
  const destDir = pass ? PUBLISHED : FLAGGED;
  fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(draftPath, path.join(destDir, draftName));
  if (!pass) {
    fs.writeFileSync(path.join(FLAGGED, base + '.flags.json'),
      JSON.stringify({ draft: draftName, flags: (rhea && rhea.flags) || [], summary: (rhea && rhea.summary) || 'no rhea verdict' }, null, 2));
  }

  const record = {
    desk: DESK, cycle, provider: route.provider, model: route.model, gateModel: GATE_BACKEND === 'api' ? GATE_API_MODEL : GATE_MODEL,
    disposition: pass ? 'published' : 'flagged',
    rheaPass: rhea ? rhea.pass : null,
    rheaFlagCount: rhea ? rhea.flagCount : null,
    rheaHighSeverity: rhea ? rhea.highSeverityCount : null,
    scorecard: scorecard ? {
      reporterVoice: scorecard.reporterVoice, factsCorrect: scorecard.factsCorrect,
      hallucinationCount: scorecard.hallucinationCount, wordCount: scorecard.wordCount,
      apiCostUsd: scorecard.apiCostUsd
    } : null,
    gateCostUsd: rhea ? rhea.apiCostUsd : null,
    draft: path.relative(ROOT, path.join(destDir, draftName)),
    ranAt: new Date().toISOString()
  };
  fs.writeFileSync(path.join(COMPARE, base + '.run.json'), JSON.stringify(record, null, 2));

  console.log('\n=== disposition: ' + record.disposition.toUpperCase() + ' ===');
  console.log(JSON.stringify(record, null, 2));
}

// ---------------------------------------------------------------------------
// Fan-out runner (Phase 2.3, Mike-direct 2026-07-25): one stage × today's full
// rotation. The angle wake builds today's fanout file if missing; report/write
// require it. One assignment's failure never kills the rest of the rota.
// ---------------------------------------------------------------------------
async function runFanoutStage() {
  // --date YYYY-MM-DD replays a past day's rotation (a missed seat re-run with --only); default is today.
  const dateArg = arg('--date', null);
  if (dateArg && !/^\d{4}-\d{2}-\d{2}$/.test(dateArg)) throw new Error('--date must be YYYY-MM-DD');
  const date = dateArg || centralDate();
  const fanoutApi = require('./newsroom-fanout');
  let fanout = fanoutApi.loadFanout(date);
  if (!fanout) {
    if (STAGE !== 'angle') throw new Error('no fanout file for ' + date + ' — the angle wake builds it');
    log('no fanout file for ' + date + ' — building the rotation...');
    fanout = await fanoutApi.writeFanout(date);
    console.log('fanout built: ' + fanout.assignments.length + ' assignments → output/cron-compare/fanout-' + date + '.json');
  }
  const only = arg('--only', null);
  const limit = parseInt(arg('--limit', '0'), 10);
  let list = fanout.assignments || [];
  if (only) list = list.filter(a => a.name === only || a.persona === only || a.desk === only);
  const packageGate = wakePackages.gateAssignments(list);
  for (const skipped of packageGate.skipped) {
    log('[package-gate] skipped ' + skipped.name + ' (' + skipped.desk + '): ' + skipped.reason);
  }
  list = packageGate.eligible;
  // pipeline.68 Task 7: a grid-built fanout (quotas.grid) is already one seat per
  // journalist on its day — never re-cap it by the old desk quotas (Monday carries
  // three civic seats, Friday four culture seats). The cap stays for legacy files.
  if (!only && !(fanout.quotas && Array.isArray(fanout.quotas.grid))) {
    const bounded = fanoutApi.boundDailyAssignments(list);
    if (bounded.dropped.length) {
      log('[fanout-cap] dropped ' + bounded.dropped.length + ' assignment(s) from oversized saved rota: ' +
        bounded.dropped.filter(Boolean).map(a => a.name + '/' + a.desk).join(', '));
    }
    list = bounded.assignments;
  }
  if (limit > 0) list = list.slice(0, limit);
  console.log('Fan-out ' + STAGE.toUpperCase() + ' — ' + date + ', ' + list.length + ' assignment(s)');
  console.log('===================================');
  if (STAGE === 'angle') await refreshCitizenPages(fanout.cycle);
  const results = [];
  for (const a of list) {
    SEAT_CHECKS = null;
    try {
      if (STAGE === 'angle') await runAngle(a);
      else if (STAGE === 'report') await runReport(a);
      else await runWrite(a);
      results.push({ name: a.name, desk: a.desk, ok: true, checks: SEAT_CHECKS });
    } catch (e) {
      console.error('[fanout] ' + a.name + ' (' + a.desk + ') FAILED: ' + e.message);
      results.push({ name: a.name, desk: a.desk, ok: false, error: e.message, checks: SEAT_CHECKS });
    }
  }
  // pipeline.75 — the check totals ride the summary line and the failure ping.
  const checkTotals = STAGE === 'report' ? null : fanoutCheckTotals(results.map(r => r.checks));
  const rPath = path.join(COMPARE, 'fanout-' + date + '.' + STAGE + '.results.json');
  fs.writeFileSync(rPath, JSON.stringify({ date, stage: STAGE, results, checkTotals, ranAt: new Date().toISOString() }, null, 2));
  const failed = results.filter(r => !r.ok);
  console.log('\n=== fan-out ' + STAGE + ': ' + (results.length - failed.length) + '/' + results.length + ' ok' +
    (failed.length ? ' — FAILED: ' + failed.map(f => f.name).join(', ') : '') +
    (checkTotals ? ' · ' + formatCheckTotals(checkTotals, STAGE) : '') + ' ===');
  console.log('results → ' + path.relative(ROOT, rPath));
  if (STAGE === 'angle') logSportsRowDelivery(fanout.cycle);
  if (failed.length) await notifyFanoutFailures(date, failed, results.length, checkTotals);
}

// Sports row delivery (Mike-asked 2026-09-19): after the angle wake builds the
// day's slices, log which writers have received each of the Cycle's
// Oakland_Sports_Feed rows. Cumulative through the week — each sports seat's
// files appear on its grid day, so Thursday's line is the week's verdict.
// A STRANDED row reached no writer. Never fails the wake.
function logSportsRowDelivery(cycle) {
  try {
    if (!cycle) return;
    const report = require('./sportsSubstrate').feedRowDelivery(cycle, { root: ROOT });
    const file = path.join(COMPARE, 'sports_row_delivery_c' + cycle + '.json');
    fs.writeFileSync(file, JSON.stringify(Object.assign({ loggedAt: new Date().toISOString() }, report), null, 2));
    console.log('\n[sports-rows] C' + cycle + ': ' + report.rows.length + ' feed row(s), ' +
      (report.rows.length - report.stranded) + ' reached a writer, ' + report.stranded + ' STRANDED · writers with files so far: ' +
      (report.writersWithFiles.join(', ') || 'none'));
    for (const r of report.rows) {
      console.log('  [sports-rows] ' + r.n + ' ' + r.team + ' ' + r.eventType + ' "' + r.snippet + '" → ' +
        (r.stranded ? 'STRANDED' : r.unprobeable ? '(no StoryAngle/Notes to trace)' : r.writers.join(', ')));
    }
    console.log('  [sports-rows] → ' + path.relative(ROOT, file));
  } catch (e) {
    console.error('[sports-rows] delivery log skipped: ' + e.message);
  }
}

// Failure ping (2026-07-26): a failed wake should reach Mike's phone, not wait
// for a terminal boot to read the log. Webhook pattern per notify-paulson-interview.js.
// Non-blocking: a dead webhook must never fail the wake itself.
function notifyFanoutFailures(date, failed, total, checkTotals) {
  return new Promise((resolve) => {
    const webhookUrl = process.env.DISCORD_WEBHOOK_URL;
    if (!webhookUrl) { console.log('[fanout] failure ping skipped: DISCORD_WEBHOOK_URL not set'); return resolve(); }
    const lines = ['**NEWSROOM WAKE FAILURES — ' + date + ' ' + STAGE + '** (' + failed.length + '/' + total + ')'];
    for (const f of failed) lines.push('- ' + f.name + ' (' + f.desk + '): ' + String(f.error).slice(0, 140));
    if (checkTotals) lines.push('checks: ' + formatCheckTotals(checkTotals, STAGE));
    lines.push('log: `logs/newsroom-fanout.log` — recover: `cron-desk-run.js --stage=' + STAGE + ' --fanout --only "<name>"' +
      (STAGE === 'write' ? ' --gate-backend api' : '') + '`');   // the default claude gate may not grade a Claude-written draft
    const parsed = new URL(webhookUrl);
    const payload = JSON.stringify({ content: lines.join('\n') });
    const req = https.request({
      hostname: parsed.hostname, path: parsed.pathname, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) }
    }, (res) => { res.resume(); res.on('end', () => { console.log('[fanout] failure ping sent (' + res.statusCode + ')'); resolve(); }); });
    req.on('error', (e) => { console.log('[fanout] failure ping failed (non-blocking): ' + e.message); resolve(); });
    req.write(payload); req.end();
  });
}

const WAKE = process.argv.includes('--wake');
if (STAGE && !['angle', 'report', 'write'].includes(STAGE)) {
  console.error('[run] unknown --stage "' + STAGE + '" (want angle | report | write)');
  process.exit(1);
}
if (PACKET_CONTRACT_FLAG && !['v1', 'v2'].includes(PACKET_CONTRACT_FLAG)) {
  console.error('[run] unknown --packet-contract "' + PACKET_CONTRACT_FLAG + '" (want v1 or v2)');
  process.exit(1);
}
if (PACKET_CONTRACT_FLAG && !NO_GATE) {
  console.error('[run] explicit --packet-contract=' + PACKET_CONTRACT_FLAG + ' is evaluation-only and requires --no-gate');
  process.exit(1);
}
if (PACKET_CONTRACT_FLAG && !STAGE) {
  console.error('[run] explicit --packet-contract=' + PACKET_CONTRACT_FLAG + ' requires one --stage=angle|report|write');
  process.exit(1);
}
try {
  validateAngleEvaluationOptions({
    model: ANGLE_MODEL_OVERRIDE,
    tag: EVALUATION_TAG,
    stage: STAGE,
    packetContract: PACKET_CONTRACT_FLAG,
    noGate: NO_GATE,
    fanout: FANOUT,
    packageKey: EVALUATE_PACKAGE,
  });
  validatePackageEvaluationOptions({
    packageKey: EVALUATE_PACKAGE,
    tag: EVALUATION_TAG,
    stage: STAGE,
    noGate: NO_GATE,
    fanout: FANOUT,
  });
} catch (e) {
  console.error('[run] ' + e.message);
  process.exit(1);
}
// Test shell only: the saved fanout assignment scripts/testReporterDay.sh hands to one stage. Refused
// outside the shell, with the gate on or under --fanout, so a scheduled run can never take it.
function bareReviewProfile(profile) {
  if (!profile) return null;
  return { id: profile.id, canonPolicy: profile.canonPolicy, canonBlockers: profile.canonBlockers || [] };
}

function loadTestAssignment() {
  if (!TEST_ASSIGNMENT_FILE) return undefined;
  // No evaluation tag: the writer names its draft without one, so a tagged stem never met the draft
  // (2026-11-14, first whole-day run). The shell folder is the isolation; the stems are the live ones.
  if (!TEST_SHELL || !NO_GATE || !STAGE || FANOUT || EVALUATION_TAG) {
    throw new Error('--test-assignment requires the test-shell env, --no-gate and one --stage; --fanout and --evaluation-tag are forbidden');
  }
  const file = path.resolve(TEST_ASSIGNMENT_FILE);
  if (!file.startsWith(path.resolve(TEST_SHELL) + path.sep)) throw new Error('--test-assignment must sit inside GODWORLD_TEST_COMPARE_DIR');
  const assignment = readJson(file);
  if (!assignment || assignment.desk !== DESK || assignment.persona !== PERSONA ||
      !assignment.name || !assignment.popid || !assignment.beatDomain) {
    throw new Error('--test-assignment must match --desk/--persona and carry name, popid, beatDomain');
  }
  return assignment;
}

if (require.main === module) {
  Promise.resolve()
    .then(() => {
      const testAssignment = loadTestAssignment();
      return STAGE && FANOUT ? runFanoutStage()
        : STAGE === 'angle' ? runAngle(testAssignment)
        : STAGE === 'report' ? runReport(testAssignment)
        : STAGE === 'write' ? runWrite(testAssignment)
        : (WAKE ? runWake() : main());
    })
    .catch(err => { console.error('[run] Fatal:', err.message); process.exit(1); });
}

module.exports = {
  saturdayReadLine, // pipeline.122 Task 5
  cityWeekLines, // pipeline.111 test shell
  undockedRecordLines, // pipeline.121: the weekly digest's W1 record
  requireUnspentArtifact, // pipeline.87
  stageStem,
  nameSlug,
  writerArtifactTag,
  evaluationStem,
  validateAngleEvaluationOptions,
  validatePackageEvaluationOptions,
  selectTypedSlice,
  buildWriterArgs,
  collectQuoteAsks,
  activateWakeContext,
  stageOnCredit,
  stageRoute,
  loadLane,
  yesterdaysFilings,
  buildIntakeSidecar,
  injectPrintedCitizens,
  injectWeeklyPilotCredit,
  writeCitizenArc,
  storylineLines,
  storylineTagFor,
  validateWakeHandoff,
  exactRheaProof,
  stagedRheaProof,
  storyDocOpen,
  storyDocPath,
  humanChaseOrThrow,
  noteQuoteState,
  assertPublishableQuotesStrict,
  // pipeline.75 checks
  checkBody, draftWordCount, thinCheck, verbatimSliceRuns, angleCapHit,
  fanoutCheckTotals, formatCheckTotals, THIN_WORDS,
  gradedLine, gradeText, lastGradedLine, // pipeline.77
  absenceLines, thinToolCalls, formatGapsEntry, appendGapsEntry, GAPS_HEADER, // pipeline.89 gaps
};
