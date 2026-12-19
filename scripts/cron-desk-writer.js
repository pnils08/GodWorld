#!/usr/bin/env node
/**
 * Headless Desk Writer — scripts/cron-desk-writer.js
 *
 * A/B test harness (S325, research.25 Thread A). Runs a desk agent HEADLESS via
 * the raw Anthropic API + a tool-use loop, instead of as a Claude Code subagent,
 * so we can compare the two on the SAME cycle. This is the "cron writes the
 * article" experiment from "The Bay Awakening" (Drive 182GQ...G-Pa), built as a
 * fair test: only the harness (raw-node cron vs Claude Code subagent) varies.
 *
 * FAIRNESS CONTROLS (v1 — same model):
 *   - Same instructions : the desk's own SKILL.md is the system prompt; the model
 *     follows its boot sequence and reads IDENTITY/LENS/RULES/canon/workspace itself.
 *   - Same tools        : read_file / glob / grep / write_file — mirrors the desk
 *     frontmatter `tools: Read, Glob, Grep, Write`. Plus search_world (ranked disk
 *     search) which the subagent gets via the dashboard API.
 *   - Same model        : --model defaults to the current Sonnet (desk runs `model: sonnet`).
 *   - Same turn budget  : --max-turns defaults to 15 (desk SKILL maxTurns: 15).
 *
 * SANDBOX: every write is forced into output/cron-compare/ — the headless model
 * can never clobber the real output/desk-output/ the terminal pipeline writes.
 * Reads/glob/grep are read-only and repo-scoped (no path escape above repo root).
 *
 * Usage:
 *   node scripts/cron-desk-writer.js --desk sports
 *   node scripts/cron-desk-writer.js --desk sports --model claude-sonnet-5 --dry-run
 *   node scripts/cron-desk-writer.js --desk civic --artifact-tag task7-baseline
 *   node scripts/cron-desk-writer.js --desk civic --artifact-tag task7-bound \
 *     --state-file output/cron-compare/evaluations/task7-bound/treatment.state.md \
 *     --brief-requirement-file output/cron-compare/evaluations/task7-bound/prior-arc-requirement.json
 *
 * Requires .env: ANTHROPIC_API_KEY
 *
 * v2 (later, research.25 Thread B): add --provider openrouter to sweep cheaper
 * models for creative writing. The API call is isolated in callModel() for that.
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const https = require('https');
const { execFileSync } = require('child_process');
const Anthropic = require('@anthropic-ai/sdk');
const mags = require('../lib/mags');
const { checkText: checkCanonNames } = require('./canon-name-check');
const {
  normalizePriorArcRequirement,
  formatWriterRequirement,
} = require('./priorArcRequirement');

const ROOT = path.join(__dirname, '..');
const COMPARE_DIR = process.env.GODWORLD_TEST_COMPARE_DIR || path.join(ROOT, 'output', 'cron-compare'); // test shell: scripts/testReporterWrite.sh

// ---------------------------------------------------------------------------
// Args
// ---------------------------------------------------------------------------
function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));
  return eq ? eq.slice(flag.length + 1) : def;
}
const DESK = arg('--desk', 'sports');
// Persona first — firebrand model routing must not inherit civic DeepSeek.
const PERSONA = arg('--persona', null);   // e.g. freelance-firebrand — adversarial stance (IDENTITY+LENS+RULES)
// Per-desk / per-persona routing: persona key in desk-model-map.json wins over desk.
/**
 * Hard-inject a sports solo-seat concept bag from docs/media/.
 * @param {string} fileName e.g. ANTHONY_ANALYSIS_BAG.md
 * @param {string} banner short label for the injected block
 * @param {string} missingHint fallback line if file absent
 */
function loadPersonaBag(fileName, banner, missingHint) {
  const bagPath = path.join(ROOT, 'docs', 'media', fileName);
  try {
    const raw = fs.readFileSync(bagPath, 'utf8');
    const body = raw.replace(/^---[\s\S]*?---\s*/, '').trim();
    return '\n\n=== ' + banner + ' ===\n' + body + '\n=== END ' + banner + ' ===\n';
  } catch (e) {
    return '\n\n' + banner + ' MISSING at docs/media/' + fileName + ' (' + e.message + '). ' +
      (missingHint || '') + '\n';
  }
}
function loadAnthonyAnalysisBag() {
  return loadPersonaBag(
    'ANTHONY_ANALYSIS_BAG.md',
    'ANTHONY ANALYSIS BAG (go-to tools — As_Roster + TrueSource + feed only)',
    'Still: use As_Roster line stats only; never invent x-stats.'
  );
}
function loadPSlayerChargeBag() {
  return loadPersonaBag(
    'P_SLAYER_CHARGE_BAG.md',
    'P SLAYER CHARGE BAG (column architectures — variety of heat)',
    'Still: first-person I/we, friction pivot, no FO PR voice.'
  );
}
function loadHalArchiveBag() {
  return loadPersonaBag(
    'HAL_ARCHIVE_BAG.md',
    'HAL ARCHIVE BAG (the Origins shapes)',
    'Still: present fact first, then the ground the man came from; never wire copy.'
  );
}
function loadCarmenAccretionBag() {
  return loadPersonaBag(
    'CARMEN_ACCRETION_BAG.md',
    'CARMEN ACCRETION BAG (civic ledger architectures)',
    'Still: third-person, vote math, follow money; no multi-voice desk average.'
  );
}
function loadLuisInvestigationBag() {
  return loadPersonaBag(
    'LUIS_INVESTIGATION_BAG.md',
    'LUIS INVESTIGATION BAG (pressure architectures)',
    'Still: know/don\'t-know, silence clocks; fair not theatrical.'
  );
}
function loadTrevorSystemsBag() {
  return loadPersonaBag(
    'TREVOR_SYSTEMS_BAG.md',
    'TREVOR SYSTEMS BAG (infrastructure architectures)',
    'Still: timestamp + pattern; dry systems voice.'
  );
}
function loadTorresSafetyBag() {
  return loadPersonaBag(
    'TORRES_SAFETY_BAG.md',
    'TORRES SAFETY BAG (public-safety architectures)',
    'Still: incident structure, classification gap; no sensationalism.'
  );
}
function loadMezranHealthBag() {
  return loadPersonaBag(
    'MEZRAN_HEALTH_BAG.md',
    'MEZRAN HEALTH BAG (clinical human-cost architectures)',
    'Still: packet case counts only; calm not alarmist.'
  );
}
function loadMariaGroundBag() {
  return loadPersonaBag('MARIA_GROUND_BAG.md', 'MARIA GROUND BAG (culture neighborhood architectures)', 'First-person witness; packet-named only.');
}
function loadGrayeFaithBag() {
  return loadPersonaBag('GRAYE_FAITH_BAG.md', 'GRAYE FAITH BAG (quiet work architectures)', 'Dignity; no invented clergy.');
}
function loadKaiArtsBag() {
  return loadPersonaBag('KAI_ARTS_BAG.md', 'KAI ARTS BAG (arts/neighborhood architectures)', 'Present-tense scene; packet venues only.');
}
function loadMasonKitchenBag() {
  return loadPersonaBag('MASON_KITCHEN_BAG.md', 'MASON KITCHEN BAG (workplace hospitality architectures)', 'Workplaces first; packet workers only.');
}
function loadAngelaEducationBag() {
  return loadPersonaBag('ANGELA_EDUCATION_BAG.md', 'ANGELA EDUCATION BAG (stability architectures)', 'Programs that stayed; no invented scores.');
}
function loadNoahEnvironmentBag() {
  return loadPersonaBag('NOAH_ENVIRONMENT_BAG.md', 'NOAH ENVIRONMENT BAG (weather/ground architectures)', 'Science-first; no invented AQI.');
}
function loadTanyaSidelineBag() {
  return loadPersonaBag('TANYA_SIDELINE_BAG.md', 'TANYA SIDELINE BAG (clubhouse dispatch architectures)', 'Packet quotes only; short dispatch.');
}
function loadSimonLongviewBag() {
  return loadPersonaBag('SIMON_LONGVIEW_BAG.md', 'SIMON LONG VIEW BAG (sports-civic architecture)', 'Keystone continuity; not heat or tables.');
}
function loadMarburyDataBag() {
  return loadPersonaBag('MARBURY_DATA_BAG.md', 'MARBURY DEEP ANALYSIS BAG (audit-grade board memos for canon)', 'As_Roster+TrueSource only; show sample floors; never invent x-stats.');
}
function loadSharonLifestyleBag() {
  return loadPersonaBag('SHARON_LIFESTYLE_BAG.md', 'SHARON LIFESTYLE BAG (behavior/pattern architectures)', 'Warm analytical; packet venues; no engine decimals.');
}
function loadArianaAnalyticsBag() {
  return loadPersonaBag('ARIANA_ANALYTICS_BAG.md', 'ARIANA SPORTS ANALYTICS BAG (sports-native deep analysis for canon)', 'As_Roster+TrueSource; sample floors; never invent x-stats.');
}
// Nia (both seats): her bag loads whole, the same way every other reporter's does (builder 2026-11-21).
function loadNiaUndockedBag() {
  return loadPersonaBag('NIA_ROOK_UNDOCKED_BAG.md', 'NIA UNDOCKED BAG (what the show is, how the board scores, how to cover a night)', "Numbers come only from the night's record.");
}
function loadHartleyVisualBag() {
  return loadPersonaBag('HARTLEY_VISUAL_BAG.md', 'HARTLEY VISUAL BAG (visual record / prompt architectures)', 'Prompts and visual assignments; not prose articles; no invented institutions.');
}



function loadDeskRoute(desk, persona) {
  try {
    const m = JSON.parse(fs.readFileSync(path.join(__dirname, 'desk-model-map.json'), 'utf8'));
    if (persona && m[persona]) return m[persona];
    return m[desk] || m._default || null;
  } catch (_) { return null; }
}
const PROVIDER_FLAG = arg('--provider', null);
const MODEL_FLAG = arg('--model', null);
const DESK_ROUTE = (!PROVIDER_FLAG || !MODEL_FLAG) ? loadDeskRoute(DESK, PERSONA) : null;
// infrastructure.7 (2026-08-20): last-resort fallback flipped anthropic -> openrouter.
// Every seat in desk-model-map.json and newsroom-wake-packages.json already routes
// through OpenRouter, so this branch only fires if the map fails to load at all —
// and in that case the safe landing is the rail everything else is on, not a
// silent drop onto the Anthropic key. The --provider flag still overrides.
const PROVIDER = PROVIDER_FLAG || (DESK_ROUTE && DESK_ROUTE.provider) || 'openrouter';   // 'anthropic' | 'openrouter'
const MODEL = MODEL_FLAG || (DESK_ROUTE && DESK_ROUTE.model) || (PROVIDER === 'openrouter' ? 'deepseek/deepseek-v4.1-flash-1017' : 'claude-sonnet-5-5');
const MODEL_SLUG = MODEL.replace(/[^a-z0-9]+/gi, '-').toLowerCase();
const MAX_TURNS = parseInt(arg('--max-turns', '15'), 10);
const MAX_TOKENS = parseInt(arg('--max-tokens', '16000'), 10);   // a full multi-article section > 8k (S325: 8k truncated Sonnet mid-Article-2)
const DRY_RUN = process.argv.includes('--dry-run');
// Per-call ceiling (S332): a headless cron must never hang forever on a stalled
// API response. An Anthropic call with no timeout froze a wake run mid-explore
// (c102) with no recovery. Bounded + a couple retries → the run fails loud
// instead of blocking the M–F pipeline. Tunable via --call-timeout (ms).
const CALL_TIMEOUT_MS = parseInt(arg('--call-timeout', '180000'), 10);
// Phase 2 layer-3 lane injection: when set, the orchestrator hands the desk its
// desk_signal lane partition + supplied citizen quotes as the injected state,
// instead of the full 40k world_summary blob (the firehose that made C101 desks
// self-filter). Additive — absent = the proven full-summary path, unchanged.
const STATE_FILE = arg('--state-file', null);
// pipeline.114: the desk sent this piece back — a note (lib/sentBack.js noteOf) with the piece as filed, every finding
// and the grade. The writer reads it after the assignment and files the whole piece again.
const SENT_BACK_FILE = arg('--sent-back', null);
// A records seat (wake package `sourcing: "records"`) writing a Packet with no
// approved quote: the shared "open on a person in a scene" brief would stop the
// write or make the writer invent the scene (Carmen C109 bench: "peeling paint,
// boarded windows"). A people seat that merely had nobody attached this cycle
// keeps the shared brief — it may still open on a Packet-named place.
let RECORDS_PIECE = false;
// Evaluation-only composition binding. It is inert unless explicitly supplied
// alongside an artifact tag and an injected lane state.
const BRIEF_REQUIREMENT_FILE = arg('--brief-requirement-file', null);
const STRICT_SOURCE_HYGIENE =
  process.argv.includes('--strict-source-hygiene');
// ADR-0017 Packet mode: compose only from the injected typed Packet. No
// canon/sheet/memory tool is exposed, so a scheduled package cannot silently
// enlarge its evidence set mid-run.
const PACKET_ONLY = process.argv.includes('--packet-only');
// pipeline.75 (3) — the builder's tools A/B: a typed Packet run with the five live tools
// re-exposed (max 6 calls). Test-only: requires --packet-only and --artifact-tag tools-ab,
// traces what each call returned, and memory_note does not write. Scheduled runs never pass it
// (ADR-0017 §Decision 3 holds until the builder accepts otherwise).
const TOOLS_AB = process.argv.includes('--tools-ab');
// --tools-forced: the first turn must call a tool (tool_choice 'required') — the "reminder" arm.
const TOOLS_FORCED = TOOLS_AB && process.argv.includes('--tools-forced');
// pipeline.76 — package writer tools (builder 2026-10-14: "take one journalist and give them
// tools"). cron-desk-run passes --writer-tools N only for a package with writerTools; every other
// typed Packet run stays at 0. Tool lines the Article uses join the claim manifest before audit.
// pipeline.77 — the reward-loop group: the seat's own contract shown as what a good one looks like
// (the same rubric the gate's contract score reads), and no code-stamped SELF-SCORE footer — its
// question-answered=no was hardcoded, never the writer's report; the score lives in the sidecar.
const RUBRIC = process.argv.includes('--rubric');
const WRITER_TOOLS = Math.max(0, Math.min(8, parseInt(arg('--writer-tools', '0'), 10) || 0));
// Test shell only (builder 2026-11-10: "a couple tests safe off from saving into the sim"): the lightest
// prompt — persona, packet, the no-invention line and the INTAKE footer, no rubric, no job description,
// no opening or closing form. Needs GODWORLD_TEST_COMPARE_DIR, so a scheduled run can never take it.
// `bare` (pipeline.111, 2026-11-14) is `light` without the seat's hard-coded STANCE line and its bag file, so a
// swapped identity is the only thing describing the voice (agy's finding on the 2026-11-13 boot runs: the stance
// and bag rode every mode, light included).
// The seat prompt (pipeline.111, builder 2026-11-21: "they get told who they are , their canonized bio, their row details,
// then they get the beat of what they cover, ther tool list, and what we hand them via the engine output"): the
// system prompt is the sheet line plus the seat file --seat-file names (bio, job, tools) and the filing line
// and nothing else; the user message is the cycle and the Packet; the tools are the four the seat file lists.
// The desk cron passes --seat-file for a seat whose wake package names one (and the test shell's seat run).
const SEAT_FILE_PATH = arg('--seat-file', null);
const TEST_SEAT = !!SEAT_FILE_PATH;
const SEAT_MEMORY = TEST_SEAT && process.argv.includes('--seat-memory');
// engine.394 (2026-12-14): a seat whose package carries rosterTabs, and whose stance names As_Roster, opens the
// clubs' roster tabs with sheet_read; the TrueSource cards stay dossier_read's
const ROSTER_TABS = ['As_Roster', 'Oaks_Roster'];
const ROSTER_TABS_ON = process.argv.includes('--roster-tabs');
const SEAT_DOSSIER = TEST_SEAT && process.argv.includes('--seat-dossier');   // pipeline.111 (Anthony step 3): dossier_read, the team cards   // pipeline.111 (builder 2026-11-24): memory_recall, his own page
const SEAT_REASONING = /^(low|medium|high)$/.test(arg('--reasoning', '')) ? arg('--reasoning', '') : null;   // pipeline.111: the package's seatReasoning
const TEST_SEAT_BOOT = TEST_SEAT ? fs.readFileSync(SEAT_FILE_PATH, 'utf8').trim() : '';
let SEAT_ASK = null;   // pipeline.111: ask_worker for a seat reporter (scripts/workerAsk.js), made at the compose
const TEST_BARE = TEST_SEAT || (!!process.env.GODWORLD_TEST_COMPARE_DIR && process.env.GODWORLD_TEST_PROMPT === 'bare');
const TEST_LIGHT = TEST_BARE || (!!process.env.GODWORLD_TEST_COMPARE_DIR && process.env.GODWORLD_TEST_PROMPT === 'light');

// Approx USD per 1M tokens [input, output] — for the scorecard's apiCostUsd (estimate).
// Live OpenRouter check 2026-08-10 (prompt/completion per 1M).
const RATES = {
  'claude-sonnet-5': [3, 15],
  'anthropic/claude-sonnet-5': [2, 10],
  'claude-opus-4-8': [15, 75],
  'deepseek/deepseek-chat': [0.26, 1.03],
  'meta-llama/llama-3.3-70b-instruct': [0.10, 0.32],
  'nousresearch/hermes-4-70b': [0.13, 0.40],
  'deepseek/deepseek-v4-flash': [0.09, 0.18],
  // OpenRouter list 2026-10-12 — the seats' live routes
  'anthropic/claude-sonnet-5.5': [2, 10],
  'anthropic/claude-opus-5.5': [4, 20],
  'anthropic/claude-haiku-5.5': [0.10, 0.50],
  'openai/gpt-5.6-luna': [0.20, 1.20],
  'openai/gpt-6-luna': [0.10, 0.50],
  'openai/gpt-6.1-sol': [2, 10],   // civic.47 M1 — Mara's directive (OpenRouter list 2026-11-02)   // pipeline.83 2026-10-28 — Nia's two seats (OpenRouter list 2026-10-28)
  'x-ai/grok-4.3': [1.25, 2.50],
  'deepseek/deepseek-v4-flash-0731': [0.016, 0.64],
  'deepseek/deepseek-v4.1-flash-1017': [0.02, 0.20],   // infrastructure.21 (price list 2026-12-02)
  // infrastructure.21 Task 9 (the writing trial): the citizen pool's families, price list 2026-12-02. Inkling 2 Small is
  // not on that list and takes _default here; the run's logged cost is OpenRouter's billed usage, not this table.
  'tencent/hy4-flash': [0.07, 0.281],
  'qwen/qwen3.8-flash': [0.15, 0.47],
  'z-ai/glm-5.3-flash': [0.15, 0.50],
  'minimax/minimax-m3.1-flash': [0.15, 0.60],
  'meta-llama/llama-4-maverick': [0.188, 0.652],
  _default: [0.5, 1.5]
};
function costUsd(model, tin, tout) {
  const r = RATES[model] || RATES._default;
  return +(((tin / 1e6) * r[0]) + ((tout / 1e6) * r[1])).toFixed(4);
}
// Task 2.5.5 memory tools: whose citizen page the loop may read/write. Passed
// by cron-desk-run (the byline it resolved); persona runs fall back to the
// persona map's own POPID. Absent -> memory tools stay out of the toolset.
const BYLINE_POPID = (PACKET_ONLY || process.env.GODWORLD_TEST_COMPARE_DIR) ? null : (arg('--byline-popid', null) || (() => {
  if (!PERSONA) return null;
  try { return (JSON.parse(fs.readFileSync(path.join(__dirname, 'persona-map.json'), 'utf8'))[PERSONA] || {}).popid || null; }
  catch (_) { return null; }
})());
// The seat's own POPID for its sheet line (reporterIdentity): the byline the runner resolved, else the persona map's.
// Read apart from BYLINE_POPID, which is null under packet-only and the test shell to keep the memory tools out.
const PERSONA_POPID = arg('--byline-popid', null) || (() => {
  if (!PERSONA) return null;
  try { return (JSON.parse(fs.readFileSync(path.join(__dirname, 'persona-map.json'), 'utf8'))[PERSONA] || {}).popid || null; }
  catch (_) { return null; }
})();
// A second desk slot for the same reporter (nia-rook-weekly) shares her voice
// files via persona-map voiceDir instead of a copied agent folder.
const VOICE_DIR = (() => {
  if (!PERSONA) return null;
  try { return (JSON.parse(fs.readFileSync(path.join(__dirname, 'persona-map.json'), 'utf8'))[PERSONA] || {}).voiceDir || null; }
  catch (_) { return null; }
})();
const AGENT_DIR = path.join(ROOT, '.claude', 'agents', VOICE_DIR || PERSONA || (DESK + '-desk'));
const SKILL_PATH = path.join(AGENT_DIR, PERSONA ? 'IDENTITY.md' : 'SKILL.md');
// Optional filename namespace. Roster fan-out uses the reporter slug so two
// same-desk writers cannot overwrite each other; isolated evaluations use
// their artifact tag for the same reason. Keep the model slug LAST so the
// independent Rhea gate can still infer the writer family from the filename.
function normalizeArtifactTag(value) {
  if (value == null || value === '') return null;
  const tag = String(value).trim();
  if (!/^[a-z0-9][a-z0-9-]{0,47}$/.test(tag)) {
    throw new Error('--artifact-tag must match [a-z0-9][a-z0-9-]{0,47}');
  }
  return tag;
}
const ARTIFACT_TAG = normalizeArtifactTag(arg('--artifact-tag', null));
// Output tag (2026-07-24, Mike-direct: samples must accumulate, not overwrite) —
// persona runs get their own filenames so a desk's roundup sample and a firebrand
// sample on the same cycle coexist for comparison. Reporter/evaluation tags sit
// before the model slug to preserve the gate's writer-family parser.
function buildOutputSlug(persona, artifactTag, modelSlug) {
  return (
    (persona ? persona + '_' : '') +
    (artifactTag ? artifactTag + '_' : '') +
    modelSlug
  );
}
const OUT_SLUG = buildOutputSlug(PERSONA, ARTIFACT_TAG, MODEL_SLUG);

const log = {
  info: (...a) => console.log('[INFO]', new Date().toISOString(), ...a),
  warn: (...a) => console.warn('[WARN]', new Date().toISOString(), ...a),
  error: (...a) => console.error('[ERROR]', new Date().toISOString(), ...a)
};

// ---------------------------------------------------------------------------
// Cycle detection (best-effort, from the desk workspace)
// ---------------------------------------------------------------------------
// engine.81 (S336): delegates to lib/getCurrentCycle — ONE cycle source
// (freshest world_summary primary, base_context divergence guard). noArgv:
// this cron parses its own flags.
const getCurrentCycle = require('../lib/getCurrentCycle');
function detectCycle() {
  const c = getCurrentCycle({ soft: true, noArgv: true });
  return c === null ? 'current' : String(c);
}

// ---------------------------------------------------------------------------
// Safety: keep a resolved path inside the repo (read tools) or inside the
// compare sandbox (write tool).
// ---------------------------------------------------------------------------
function resolveInRepo(p) {
  const abs = path.resolve(ROOT, p);
  if (abs !== ROOT && !abs.startsWith(ROOT + path.sep)) {
    throw new Error('path escapes repo root: ' + p);
  }
  return abs;
}
function validGlob(pattern) {
  return /^[A-Za-z0-9_./*{}\- ]+$/.test(pattern);
}
function cap(s, n) {
  s = String(s == null ? '' : s);
  return s.length > n ? s.slice(0, n) + '\n…[truncated ' + (s.length - n) + ' chars]' : s;
}

function loadEvaluationPriorArcRequirement(filePath) {
  const abs = resolveInRepo(filePath);
  const evaluationRoot = path.join(COMPARE_DIR, 'evaluations');
  if (!abs.startsWith(evaluationRoot + path.sep)) {
    throw new Error(
      '--brief-requirement-file must be inside output/cron-compare/evaluations/'
    );
  }
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    throw new Error('brief requirement not found: ' + filePath);
  }
  const raw = fs.readFileSync(abs, 'utf8');
  if (raw.length > 5000) throw new Error('brief requirement exceeds 5000 characters');
  try {
    return normalizePriorArcRequirement(JSON.parse(raw));
  } catch (error) {
    throw new Error('invalid brief requirement: ' + error.message);
  }
}

function formatStrictSourceHygiene(nameCheck, packet) {
  const verified = Array.isArray(nameCheck && nameCheck.verified)
    ? nameCheck.verified
    : [];
  const unverified = Array.isArray(nameCheck && nameCheck.unverified)
    ? nameCheck.unverified
    : [];
  const loadBearing = packet && packet.manifest && packet.manifest.policy === 'load-bearing';
  const niaShow = /^nia-rook-undocked/.test(String(packet && packet.reviewProfile && packet.reviewProfile.id || ''));
  return [
    '=== STRICT SOURCE HYGIENE — PACKET BOUNDARY ===',
    loadBearing
      ? 'The Packet is exhaustive for load-bearing canon claims. The persona profile still authorizes bounded narrative texture.'
      : 'This stricter rule overrides persona text that permits invented or anonymous sources.',
    loadBearing
      ? 'Use only supplied, ledger-verified citizens for named people and canon quote sources. A role-only anonymous voice may appear solely as authorized texture; it is not a verified citizen or source.'
      : 'Use only supplied, ledger-verified citizens as people or quote sources.',
    'Verified people available in the injected state: ' +
      (verified.length ? verified.join('; ') : '(none)'),
    'These candidates are not ledger-verified as people: ' +
      (unverified.length ? unverified.join('; ') : '(none)'),
    niaShow
      ? 'An unverified candidate is not a person or official. New in-world places and businesses may be scene color; index a named business in INTAKE BIZ.'
      : 'Do not use an unverified candidate as a person or official. It may appear ' +
        'only as a place/organization when the lane explicitly identifies it as one.',
    loadBearing
      ? 'Packet people, quotes, and numbers stay Packet-backed. In-world rooms and named spots that are not real Oakland are allotted hallucination; new businesses go on INTAKE BIZ. AuthorizedTexture in the Packet is additional SET, not a cap. Anonymous role-only color is not an official source or canon proof.'
      : 'Do not invent anonymous people, Packet quotes, numbers handed to the Packet or a record, or real-world Oakland places. In-world named spots are yours — a place with no row is not a ghost — and go on INTAKE BIZ.',
    loadBearing
      ? 'Do not put Anonymous/Unnamed descriptors in INTAKE. A role-only texture quote must remain anonymous color and must not be attributed to a named citizen, official, institution, or canon source.'
      : 'Do not put Anonymous/Unnamed descriptors in the Names Index. If no supplied canon quote fits, use no quote rather than fabricating one.',
    '=== END STRICT SOURCE HYGIENE ===',
  ].join('\n');
}

function stripRepairChrome(text) {
  return String(text || '')
    .replace(/^\s*here(?:['’]?s| is) the corrected article[^\n]*\n+/i, '')
    .replace(/^\s*here(?:['’]?s| is) the (?:corrected|revised|repaired) (?:article|draft|piece|version|[a-z]+ section)\b[^\n]*:[ \t]*\n+/i, '')
    .replace(/^\s*corrected article with all unapproved quotes removed[^\n]*\n+/i, '');
}

function stripModelMetadataTail(text) {
  const markers = [
    /^##\s+INTAKE\s*$/im,
    /^Names Index:/im,
    /^EVIDENCE:/im,
    /^ARTICLE TABLE ENTRIES:/im,
    /^CITIZEN USAGE LOG:/im,
    /^CONTINUITY NOTES:/im,
    /^FACTUAL ASSERTIONS:/im,
    /^<!--\s*SELF-SCORE:/im,
    /^THREAD-CLOSED:/im,
  ];
  let cut = String(text).length;
  for (const re of markers) {
    const m = re.exec(String(text));
    if (m && m.index < cut) cut = m.index;
  }
  return String(text).slice(0, cut).trimEnd();
}

function intakeSlug(packet) {
  const hood = packet && packet.signal && packet.signal.hood || 'city';
  const kind = packet && packet.signal && packet.signal.kind || 'story';
  return (hood + '-' + kind).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80);
}

// ADR-0017: prose is model-authored; canon metadata is not. For a typed Packet
// pilot, discard any model footer and render INTAKE from the supplied evidence
// plus names the Article actually printed. This is deterministic formatting,
// not editorial rewriting.
function rubricBlock(packet) {
  if (TEST_LIGHT) return '';
  const profile = packet && packet.reviewProfile;
  const c = profile && profile.articleContract;
  if (!c) return '';
  return '\n\n=== WHAT A GOOD ONE LOOKS LIKE (your contract — the same rubric your piece is graded on) ===\n' +
    (profile.purpose ? 'Purpose: ' + profile.purpose + '\n' : '') +
    (c.voice ? 'Voice: ' + c.voice + '\n' : '') +
    (c.opening ? 'Open on: ' + c.opening + '\n' : '') +
    // No "Close on" (builder 2026-11-11: stop handing them a closing). The seat file's closing line stays as data.
    (c.targetWords ? 'Length: ' + c.targetWords + ' words — a floor, not a ceiling: too short fails, running long when the story needs it does not\n' : '') +
    'Graded yes/no on three things: opened as contracted, purpose met, long enough. ' +
    'Sourcing is checked separately and the rubric never licenses a fact the Packet does not hold.\n' +
    '=== END CONTRACT ===';
}

function renderPacketIntake(draftText, packet, opts) {
  const body = stripModelMetadataTail(draftText);
  const lines = [body, '', '## INTAKE'];
  const people = new Map();
  for (const s of (packet && packet.exposure && packet.exposure.subjects) || []) {
    if (s && s.name) people.set(s.name, { role: 'subject', quote: null });
  }
  // pipeline.121 (agy tasks 7-15 #1): an official interviewed live is also in the sources as their office statement, so
  // one name can carry two quotes — the second overwrote the first and the live answer the piece printed read "mentioned"
  for (const s of (packet && packet.exposure && packet.exposure.sources) || []) {
    if (!s || !s.name) continue;
    const had = people.get(s.name);
    const quotes = (had && had.quotes || []).concat(s.quote ? [s.quote] : []);
    people.set(s.name, { role: 'quoted-source', quote: quotes[0] || null, quotes });
  }
  for (const e of (packet && packet.signal && packet.signal.nearby) || []) {
    const m = String(e && e.text || '').match(/^([A-Z][A-Za-z'’-]+(?:\s+[A-Z][A-Za-z'’-]+){1,3})\s*(?:\(|:)/);
    if (m && !people.has(m[1])) people.set(m[1], { role: 'mentioned', quote: null });
  }
  for (const [name, meta] of people) {
    if (!body.includes(name)) continue;
    // agy Anthony step 4 #1: a reporter quotes from anywhere in a long answer (a Gridiron analyst's reply runs 2,000 chars),
    // so any sentence of the answer found in the piece makes the speaker a quoted source, not only its first 48 characters
    // a short answer counts only inside quotation marks (agy 2026-11-25 #4: "Nothing on file." in plain text matched);
    // an answer of short sentences is matched on its opening, not lost to the 25-character sentence floor
    // agy 2026-11-25 own-wake #1: a reporter may quote any stretch of a long spoken answer, so any six words in a row of
    // it found in the piece count; a stage direction (*sets down the mug*) is not words they said
    const quotedIn = (q) => { const whole = String(q || '').replace(/\*[^*\n]{1,120}\*/g, ' ').replace(/[*_#|>]/g, ' ').replace(/\s+/g, ' ').trim();
      const flat = body.replace(/\s+/g, ' ');
      if (!whole) return false;
      if (whole.length < 25) return ['"', '“', '‘', "'"].some(m => flat.includes(m + whole) || flat.includes(m + whole.replace(/[.!?]+$/, '')));
      const norm = (t) => t.toLowerCase().replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();
      const hay = ' ' + norm(flat) + ' ';
      const words = norm(whole).split(' ').filter(Boolean);
      if (words.length < 6) return hay.includes(' ' + words.join(' ') + ' ');
      for (let i = 0; i + 6 <= words.length; i++) if (hay.includes(' ' + words.slice(i, i + 6).join(' ') + ' ')) return true;
      return false; };
    const role = (meta.quotes && meta.quotes.length ? meta.quotes : [meta.quote]).some(q => q && quotedIn(q))
      ? 'quoted-source' : meta.role === 'quoted-source' ? 'mentioned' : meta.role;
    lines.push('NAMES: ' + name + ' | ' + role);
  }
  const hood = packet && packet.signal && packet.signal.hood;
  const quoted = ((packet && packet.exposure && packet.exposure.sources) || [])
    .find(s => s && s.quote && s.name && body.includes(s.name));
  // engine.270: no STORYLINE line. The storyline is resolved from the
  // assignment's ref when the sidecar is built (cron-desk-run storylineTagFor).
  if (hood && body.includes(hood)) lines.push('HOOD: ' + hood);
  if (quoted) {
    const claimText = String(quoted.quote).replace(/\*[^*\n]{1,120}\*/g, ' ').replace(/[*_#>]/g, '').replace(/\|/g, '—').replace(/\s+/g, ' ').trim();
    lines.push('CLAIM: ' + (claimText.length > 400 ? claimText.slice(0, 400).replace(/\s+\S*$/, '') + ' …' : claimText) +
      (quoted.sourceKind === 'worker-answer' ? ' | ask_worker ' : ' | citizenVoice PRESS ') + String(quoted.name).replace(/\|/g, '—'));
  } else {
    const facts = (packet && packet.known || []).filter(c => c && c.t === 'FACT' && c.text && c.src &&
      c.src !== 'cron-desk-run explicit cycle argument');
    if (facts.length) {
      const f = facts[0];
      lines.push('CLAIM: ' + String(f.text).replace(/\|/g, '—').replace(/\s+/g, ' ').trim() +
        ' | ' + String(f.src).replace(/\|/g, '—').replace(/\s+/g, ' ').trim());
    }
  }
  if (!(opts && opts.noSelfScore)) {
    lines.push('<!-- SELF-SCORE: question-answered=no; affected-citizen-shown=' +
      (((packet && packet.exposure && packet.exposure.sources) || []).length ? 'yes' : 'no') +
      '; sim-state-cited=' + (quoted ? 'yes' : 'no') + ' -->');
  }
  return lines.join('\n') + '\n';
}

// ---------------------------------------------------------------------------
// Tool implementations (read-only except write_file → sandboxed)
// ---------------------------------------------------------------------------
const savedFiles = [];

function toolReadFile(input) {
  const abs = resolveInRepo(input.path);
  return cap(fs.readFileSync(abs, 'utf8'), 12000);
}
function toolGlob(input) {
  const pattern = input.pattern || '';
  if (!validGlob(pattern)) throw new Error('glob pattern rejected (illegal chars): ' + pattern);
  const out = execFileSync('bash', ['-c', `cd ${JSON.stringify(ROOT)} && ls -d ${pattern} 2>/dev/null || true`], { encoding: 'utf8' });
  return cap(out.trim() || '(no matches)', 2500);
}
function toolGrep(input) {
  const pattern = input.pattern || '';
  const target = resolveInRepo(input.path || '.');
  try {
    const out = execFileSync('grep', ['-rn', '--max-count=40', '-e', pattern, target], { encoding: 'utf8' });
    return cap(out.trim() || '(no matches)', 3000);
  } catch (e) {
    return '(no matches)';  // grep exits 1 on no match
  }
}
function toolSearchWorld(input) {
  try { return cap(mags.searchDisk(input.query || '', 6), 5000); }
  catch (e) { return '(search failed: ' + e.message + ')'; }
}
function toolWriteFile(input) {
  // FORCE into the compare sandbox regardless of the path the model asks for
  // (its SKILL boot step 9 tells it to write output/desk-output/... — we redirect).
  const base = path.basename(input.path || (DESK + '_section.md'));
  const stamped = base.replace(/\.md$/, '') + '_' + OUT_SLUG + '.md';
  const dest = path.join(COMPARE_DIR, stamped);
  if (DRY_RUN) {
    log.info('[dry-run] would write ' + (input.content || '').length + ' chars → ' + path.relative(ROOT, dest));
  } else {
    fs.mkdirSync(COMPARE_DIR, { recursive: true });
    fs.writeFileSync(dest, input.content || '');
  }
  savedFiles.push(dest);
  return 'Saved to ' + path.relative(ROOT, dest) + ' (' + (input.content || '').length + ' chars). ' +
    'NOTE: this is the headless-test compare folder, not the live desk-output path.';
}

const TOOLS = [
  { name: 'read_file', description: 'Read a repo file (relative path). Returns its text.',
    input_schema: { type: 'object', properties: { path: { type: 'string' } }, required: ['path'] } },
  { name: 'glob', description: 'List files matching a shell glob relative to repo root (e.g. "editions/*.txt", "archive/articles/c*_sports_*.txt").',
    input_schema: { type: 'object', properties: { pattern: { type: 'string' } }, required: ['pattern'] } },
  { name: 'grep', description: 'Search file contents (regex) under a repo path. Returns file:line matches.',
    input_schema: { type: 'object', properties: { pattern: { type: 'string' }, path: { type: 'string' } }, required: ['pattern'] } },
  { name: 'search_world', description: 'Ranked search across the city records on disk (citizens, businesses, neighborhoods, editions, canon). Use for deep history.',
    input_schema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'write_file', description: 'Write your finished section. Provide the full markdown. (Saved to the headless compare folder.)',
    input_schema: { type: 'object', properties: { path: { type: 'string' }, content: { type: 'string' } }, required: ['path', 'content'] } }
];

function runTool(tu) {
  const impl = {
    read_file: toolReadFile, glob: toolGlob, grep: toolGrep,
    search_world: toolSearchWorld, write_file: toolWriteFile
  }[tu.name];
  if (!impl) return '(unknown tool: ' + tu.name + ')';
  try { return impl(tu.input || {}); }
  catch (e) { return '(tool error: ' + e.message + ')'; }
}

// ---------------------------------------------------------------------------
// Model call (isolated so v2 can swap provider)
// ---------------------------------------------------------------------------
function callModel(client, system, messages) {
  return client.messages.create({ model: MODEL, max_tokens: MAX_TOKENS, system, messages, tools: TOOLS },
    { timeout: CALL_TIMEOUT_MS, maxRetries: 2 });
}

// OpenRouter (OpenAI-compatible) raw POST — shared by the compose call and the
// Task 2.5.5 tool loop. Returns the parsed response body.
// opts.timeoutMs (civic.47 M1): abort a request that runs past it — the
// default is none, as before.
// builder 2026-11-28: "I want to start making use of the $100 a month credit". GODWORLD_CLAUDE_DIRECT=1 sends every
// anthropic/* model the loop asks for to the Anthropic Messages API on ANTHROPIC_API_KEY (the Claude subscription's
// credits, same org); every other model stays on OpenRouter. The loop keeps speaking OpenAI-shape — this adapter
// converts the request out and the reply back, so the tool loop, the traces and the callers do not change. Off by default.
// Thinking follows the package: a seat with seatReasoning (body.reasoning.effort low|medium|high) runs adaptive thinking at that
// output_config.effort; unset runs thinking off, as on OpenRouter. The reply's cost is worked from the API's own token counts at
// ANTHROPIC_PRICES (list prices per million tokens, checked 2026-11-28) and returned as usage.cost, so billedUsd is filled.
// A thinking model's content blocks ride on the message (_anthropicContent) and are replayed unchanged on the next turn.
const ANTHROPIC_PRICES = {   // [input, output] $ per million; Haiku 5.5 is dearer past 100K prompt tokens; cache read 0.1x, cache write 1.25x
  'claude-haiku-5-5': { std: [0.10, 0.50], long: [0.50, 2.50] },
  'claude-sonnet-5-5': { std: [2.00, 10.00], long: [2.00, 10.00] },
  'claude-opus-5-5': { std: [4.00, 20.00], long: [4.00, 20.00] },
};
function anthropicCost(modelId, u) {
  const t = ANTHROPIC_PRICES[modelId]; if (!t) return null;
  const inTok = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  const [pin, pout] = inTok > 100000 ? t.long : t.std;
  return ((u.input_tokens || 0) * pin + (u.cache_read_input_tokens || 0) * pin * 0.1 + (u.cache_creation_input_tokens || 0) * pin * 1.25 + (u.output_tokens || 0) * pout) / 1e6;
}
// infrastructure.21 Task 11 (ruled 2026-12-14: the Sonnet writers onto the Anthropic API): a seat's package names the stages
// that run on the credit (anthropicDirect); the write stage passes --claude-direct to this process, the in-process morning
// sets it with setClaudeDirect for its own call. Only an anthropic/* model is ever sent direct.
let CLAUDE_DIRECT_SEAT = process.argv.includes('--claude-direct');
function setClaudeDirect(on) { CLAUDE_DIRECT_SEAT = !!on; }
function claudeDirect(model) { return (process.env.GODWORLD_CLAUDE_DIRECT === '1' || CLAUDE_DIRECT_SEAT) && /^anthropic\//.test(String(model || '')); }
function anthropicModelId(model) { return String(model).replace(/^anthropic\//, '').replace(/(\d)\.(\d)/g, '$1-$2'); }
function toAnthropicMessages(messages) {
  const out = []; let system = '';
  for (const m of messages) {
    if (m.role === 'system') { system += (system ? '\n\n' : '') + String(m.content || ''); continue; }
    if (m.role === 'tool') {
      const block = { type: 'tool_result', tool_use_id: m.tool_call_id, content: String(m.content == null ? '' : m.content) };
      const last = out[out.length - 1];
      if (last && last.role === 'user' && Array.isArray(last.content) && last.content.every(b => b.type === 'tool_result')) last.content.push(block);
      else out.push({ role: 'user', content: [block] });
      continue;
    }
    if (m.role === 'assistant' && Array.isArray(m._anthropicContent) && m._anthropicContent.length) {
      out.push({ role: 'assistant', content: m._anthropicContent });   // the model's own blocks, thinking included, unchanged
      continue;
    }
    if (m.role === 'assistant') {
      const blocks = [];
      if (m.content) blocks.push({ type: 'text', text: String(m.content) });
      for (const tc of m.tool_calls || []) {
        let input = {}; try { input = JSON.parse((tc.function && tc.function.arguments) || '{}'); } catch (_) {}
        blocks.push({ type: 'tool_use', id: tc.id, name: tc.function.name, input });
      }
      out.push({ role: 'assistant', content: blocks.length ? blocks : [{ type: 'text', text: '(no reply)' }] });
      continue;
    }
    out.push({ role: 'user', content: String(m.content == null ? '' : m.content) });
  }
  return { system, messages: out };
}
function callAnthropicDirect(payloadObj, opts) {
  if (!process.env.ANTHROPIC_API_KEY) return Promise.reject(new Error('ANTHROPIC_API_KEY not set'));
  const { system, messages } = toAnthropicMessages(payloadObj.messages || []);
  const body = { model: anthropicModelId(payloadObj.model), max_tokens: payloadObj.max_tokens || 4096, messages };
  if (system) body.system = system;
  if (payloadObj.tools && payloadObj.tools.length) {
    body.tools = payloadObj.tools.map(t => ({ name: t.function.name, description: t.function.description || '', input_schema: t.function.parameters || { type: 'object', properties: {} } }));
    // forced tool_choice (any/tool) is a 400 on the current Claude models: a first-call lookup is asked for in the prompt, not forced here
  } else if (messages.some(m => Array.isArray(m.content) && m.content.some(b => b.type === 'tool_use' || b.type === 'tool_result'))) {
    // The loop's compose turn drops the toolset while the history still holds tool calls. The direct API is sent the tools
    // those calls named, with tool_choice none (the shape mags-discord-bot's final round sends): the model answers in words.
    const named = [...new Set(messages.flatMap(m => Array.isArray(m.content) ? m.content.filter(b => b.type === 'tool_use').map(b => b.name) : []))];
    if (named.length) {
      body.tools = named.map(name => ({ name, description: '', input_schema: { type: 'object', properties: {} } }));
      body.tool_choice = { type: 'none' };
    }
  }
  const effort = payloadObj.reasoning && /^(low|medium|high)$/.test(payloadObj.reasoning.effort || '') ? payloadObj.reasoning.effort : null;
  if (effort) { body.thinking = { type: 'adaptive' }; body.output_config = { effort }; }
  else if (/haiku/.test(body.model)) body.thinking = { type: 'disabled' };
  else body.thinking = { type: 'between_tools' };   // Sonnet 5.5: thinking off is between_tools (disabled is a 400)
  const payload = JSON.stringify(body);
  const timeoutMs = (opts && opts.timeoutMs) || 240000;
  const once = () => new Promise((resolve, reject) => {
    const req = https.request({
      hostname: 'api.anthropic.com', path: '/v1/messages', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload),
        'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' }
    }, (res) => {
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => {
        let j; try { j = JSON.parse(data); } catch (e) { return reject(new Error('Anthropic parse: ' + e.message + ' | ' + data.slice(0, 300))); }
        if (j.type === 'error' || j.error) { const err = new Error('Anthropic: ' + ((j.error && j.error.message) || data.slice(0, 300))); err.status = res.statusCode; return reject(err); }
        resolve(j);
      });
    });
    req.on('error', reject);
    req.setTimeout(timeoutMs, () => req.destroy(new Error('Anthropic: no response within ' + timeoutMs + 'ms')));
    req.write(payload); req.end();
  });
  return (async () => {
    let j;
    for (let attempt = 0; ; attempt++) {
      try { j = await once(); break; }
      catch (e) { if (attempt < 3 && (e.status === 429 || e.status === 529 || e.status === 500 || /ECONNRESET|no response within/.test(e.message))) { await new Promise(r => setTimeout(r, 2000 * (attempt + 1))); continue; } throw e; }
    }
    // agy #2 (infrastructure.21 Task 11): a refusal or a paused turn fails by name — never read as an empty reply (which the
    // writer's nudge would ask again) or as a finished one. No server tools are sent, so a pause is not expected.
    if (j.stop_reason === 'refusal') {
      const err = new Error('Anthropic: refusal' + (j.stop_details && j.stop_details.category ? ' (' + j.stop_details.category + ')' : '')); err.status = 200; throw err;
    }
    if (j.stop_reason === 'pause_turn') { const err = new Error('Anthropic: pause_turn (not handled on this route)'); err.status = 200; throw err; }
    const blocks = j.content || [];
    const text = blocks.filter(b => b.type === 'text').map(b => b.text).join('');
    const toolCalls = blocks.filter(b => b.type === 'tool_use').map(b => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input || {}) } }));
    const u = j.usage || {};
    const message = { role: 'assistant', content: text };
    Object.defineProperty(message, '_anthropicContent', { value: blocks, enumerable: false });
    if (toolCalls.length) message.tool_calls = toolCalls;
    return { choices: [{ message, finish_reason: j.stop_reason === 'max_tokens' ? 'length' : (toolCalls.length ? 'tool_calls' : 'stop') }],
      usage: { prompt_tokens: (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0), completion_tokens: u.output_tokens || 0, cost: anthropicCost(body.model, u) } };
  })();
}

// infrastructure.21 Task 2 cut 1 (D1): the OpenRouter call lives in lib/openRouterLoop.js; this file keeps its Claude-direct
// route in front of it (GODWORLD_CLAUDE_DIRECT, above), and hands this function to the lib loop as `callRaw`, so the
// switch holds for every caller of this file's loop.
const orLoop = require('../lib/openRouterLoop');
function callOpenRouterRaw(payloadObj, opts) {
  if (claudeDirect(payloadObj.model)) return callAnthropicDirect(payloadObj, opts);
  return orLoop.callOpenRouterRaw(payloadObj, opts);
}

// ---------------------------------------------------------------------------
// Task 2.5.5 — reporter tool-loop on the OpenRouter path: the script guarantees
// the research FLOOR (injected state — no wake starts empty); this loop is how
// the reporter digs PAST it. OpenAI-format function calling (DeepSeek supports
// it): model requests, script executes, model reads, repeats — bounded, read-
// only. Every call is traced (pressure-test #5: the scoreboard needs to know
// whether the writer actually digs or ignores the tools).
// The `memory` tool pair reads/writes the reporter's OWN citizen page — the
// per-citizen Supermemory container every citizen already has (lib/citizenPage,
// tag cp-POP-XXXXX under citizen-pages). Reporters are citizens; their page IS
// their container. The one WRITE tool in the loop, own-page only by
// construction (pageTagFor throws on anything but the byline's POPID).
// ---------------------------------------------------------------------------
const OPENROUTER_TOOLS = [
  { type: 'function', function: { name: 'canon_search', description: 'Ranked keyword search across the city records on disk — published editions, citizens, businesses, world summaries, staged past work. Use for canon depth and prior coverage.', parameters: { type: 'object', properties: { query: { type: 'string', description: 'keywords, e.g. "Fruitvale transit"' } }, required: ['query'] } } },
  { type: 'function', function: { name: 'citizen_lookup', description: 'Exact citizen lookup in the simulation ledger by name. Returns the canonical profile (role, neighborhood, birth year) — these facts are immutable.', parameters: { type: 'object', properties: { name: { type: 'string', description: 'full name, e.g. "Lucia Polito"' }, thread: { type: 'boolean', description: 'optional: also return the person\'s life-history entries from the ledger, oldest first' } }, required: ['name'] } } },
  { type: 'function', function: { name: 'sheet_read', description: 'Read a bounded slice of one allowlisted live city sheet: Initiative_Tracker, Neighborhood_Map, Oakland_Sports_Feed, Civic_Office_Ledger, Faith_Organizations, Faith_Ledger, Business_Ledger, Transit_Metrics, Neighborhood_Demographics, Care_Justice_Census, Community_Programs, Crime_Metrics' + (TEST_SEAT ? ', Cultural_Ledger, City_Treasury, and by match Simulation_Ledger and LifeHistory_Log (a name or POPID) and Household_Ledger (a POPID — it holds no names)' : '') + '.', parameters: { type: 'object', properties: { tab: { type: 'string' }, match: { type: 'string', description: 'optional: return only the rows that name this term (an initiative, office or neighborhood), plus the header' } }, required: ['tab'] } } }
];
// pipeline.76 — the stats surface: a dossier player's season lines and the rates worked in code,
// the same lines and arithmetic as the data-desk slice (buildMarburySlice), so the memo still
// does no arithmetic of its own.
const DOSSIER_TOOL = { type: 'function', function: { name: 'dossier_read', description: 'Read one player\'s card: profile, ratings, every season on file, career, contract by year, roster status and options, awards. Optional season narrows to one year.', parameters: { type: 'object', properties: { player: { type: 'string', description: 'player name, e.g. "Arturo Ramos"' }, season: { type: 'string', description: 'optional four-digit year' } }, required: ['player'] } } };
const UNDOCKED_HISTORY_TOOL = { type: 'function', function: { name: 'undocked_history', description: 'Earlier gate-approved UNDOCKED feed episodes. An exact pilot name narrows by citizen identity; omit it for the show-wide recent record. beforeCycle pages to earlier nights. The current Cycle is excluded.', parameters: { type: 'object', properties: { pilot: { type: 'string', description: 'optional exact pilot name from the show' }, beforeCycle: { type: 'integer', description: 'optional earlier Cycle for paging' } }, required: [] } } };
const NIA_CITIZEN_TOOL = { type: 'function', function: { name: 'citizen_lookup', description: 'Exact ledger profile for a named pilot or other citizen; no life-history thread.', parameters: { type: 'object', properties: { name: { type: 'string' } }, required: ['name'] } } };
// engine.394: the sheet_read tool as a rosterTabs seat sees it — the two roster tabs named in its list
function rosterSheetTool(tool) {
  if (!tool || tool.function.name !== 'sheet_read') return tool;
  return { type: tool.type, function: Object.assign({}, tool.function, { description: tool.function.description.replace(/\.$/, '') +
    ', and the clubs\' roster tabs As_Roster and Oaks_Roster (pass match, a player\'s name).' }) };
}
const withRosterTabs = ts => ROSTER_TABS_ON ? ts.map(rosterSheetTool) : ts;
// engine.394 (agy 2026-12-15 #1): a roster row as the fact line the manifest anchors on — the player's name first
// (First / Middle / Last are separate cells, so the joined row never carried "First Last"), then each filled cell
// under its header. src marks it a roster row, anchored on the surname like a team card line.
function rosterFactLines(text, tab) {
  const rows = String(text || '').split('\n').map(l => l.split(' | '));
  const head = rows[0] || [];
  const ix = h => head.indexOf(h);
  if (ix('First') < 0 || ix('Last') < 0) return [];
  const skip = new Set(['POPID', 'First', 'Middle', 'Last']);
  const out = [];
  for (const r of rows.slice(1)) {
    if (r.length !== head.length) continue;
    const who = (String(r[ix('First')] || '').trim() + ' ' + String(r[ix('Last')] || '').trim()).trim();
    if (!who.includes(' ')) continue;
    const cells = head.map((h, i) => skip.has(h) || !String(r[i] || '').trim() ? null : h + ' ' + String(r[i]).trim()).filter(Boolean);
    out.push({ text: who + ' — ' + tab + ': ' + cells.join('; '), src: 'tool:sheet_read:' + tab + ' ' + who + ' (roster row)' });
  }
  return out;
}
function isNiaSeat(persona) { return persona === 'nia-rook' || persona === 'nia-rook-weekly'; }
function writerToolset(persona, recallOnly, canonRecall) {
  if (recallOnly) return [CANON_RECALL_TOOL];
  const base = isNiaSeat(persona)
    ? [UNDOCKED_HISTORY_TOOL, NIA_CITIZEN_TOOL]
    : OPENROUTER_TOOLS.concat([DOSSIER_TOOL]);
  return canonRecall ? base.concat([CANON_RECALL_TOOL]) : base;
}
// pipeline.89 cut 2 — per-seat writer-tool frames. Each seat's tools block names the ONE question its tools
// answer (builder 2026-10-26: "what is the question a tool answers, otherwise they won't use it"), the
// tabs it may read, and a look-before-you-claim-an-absence rule. A seat without a frame keeps the sports
// frames above or the generic depth block. Text only; the tool set itself is the shared toolset.
const SM = 'sheet_read(tab, match?)';
const MATCH_NOTE = ' Pass match ("Stabilization") to pull the rows that name it; a long tab cuts off its later rows, and a miss on a named match is a real miss.';
// Builder 2026-10-28: gate the facts, not the color; nothing tells a writer what to say.
// The tools hold the record. What the record does not hold is the writer's own, and the
// frame says nothing about what that should be.
const RECORD_NOTE = ' The tools hold the record and nothing more. People are the ledger\'s (the source hygiene below); the scene is yours. The only line on the record: never hand it a thing it did not return, and never contradict one it did.';
const NIA_FRAME = {
  title: 'THE SHOW RECORD',
  tools: [
    'undocked_history(pilot?, beforeCycle?): earlier gate-approved episodes, with credits, systems, combat and mishaps; a pilot name narrows the record, and beforeCycle pages back.',
    'citizen_lookup(name): the ledger profile of a named citizen.'
  ]
};
const SEAT_TOOL_FRAMES = {
  'freelance-firebrand': {
    title: 'YOUR OWN RECORD',
    intro: 'The slice is your story and your claim. The tools check your record before you accuse anyone.',
    tools: [
      'canon_search(query): your own earlier columns and the paper\'s prior coverage. Search the subject (the neighborhood, the office, the program) with "Jax Caldera". Before you write "again", "still" or "I\'ve been watching", this is how you find out whether you did, and what you said.',
      SM + ': Neighborhood_Map, Initiative_Tracker or Civic_Office_Ledger — the number as the sheet holds it now, to set against what a column printed then. Pass match ("KONO") to pull that row; a long tab cuts off its later rows.',
      'citizen_lookup(name): one person\'s ledger profile — use it before you characterize anyone.',
      'memory_recall(query?): your own page — the thread you noted last wake.'],
    rule: 'Name each fact to its source in the column ("my C112 column", "the tracker", "the map"), printed as the tool returned it; do no arithmetic on it. A claim of earlier coverage must come from a column canon_search returned. If none returned, this is new — say so, and do not claim a pattern you cannot show.',
    kickoff: 'The slice is the story. Before you write, check your own record — what you printed on this subject before (search your name and the subject), and the number the sheet holds now — then compose, naming each tool-fetched fact to its source and claiming no earlier coverage a search did not return. '
  },
  'carmen-delaine': {
    title: 'THE RECORD BEHIND THE PACKET',
    intro: 'The slice is your story and your claim. The tools are the ledger itself: you may say what the record shows and has not reached only after you have looked.',
    tools: [
      SM + ': Initiative_Tracker (an initiative\'s status, vote, budget and its milestone notes cycle by cycle), Civic_Office_Ledger (offices and who holds them), Neighborhood_Map.' + MATCH_NOTE,
      'canon_search(query): what the paper has already printed on this initiative or office — last cycle\'s milestone, a vote, a statement.',
      'citizen_lookup(name): an official\'s ledger profile — use it before you characterize anyone.'],
    rule: 'Before you write that the record does not carry a figure, a name or a vote, read the tracker row for it and search the figure. If a tool returns it, print it as returned and name the source ("the tracker\'s milestone notes", "the C112 filing"); if neither returns it, say you looked ("the tracker and the paper\'s prior coverage do not carry it"). Never write "the ledger does not carry" for something you did not check. Reconcile figures in the open, as you do.',
    kickoff: 'The slice is the story. Before you write that the record does not carry something, read the tracker row and search the figure — what the initiative\'s milestone notes hold, what the paper printed last cycle — then compose, naming each tool-fetched fact to its source and stating only what you looked for and did not find. '
  },
  'luis-navarro': {
    title: 'THE DOCUMENTED RECORD',
    intro: 'The slice is your story. A silence or a contradiction is documented only when you have looked.',
    tools: [
      SM + ': Initiative_Tracker (status, vote, budget and milestone notes cycle by cycle) and Civic_Office_Ledger (offices and who holds them).' + MATCH_NOTE,
      'canon_search(query): what the paper has already printed on this matter — an earlier filing, a statement, a deadline.',
      'citizen_lookup(name): an official\'s ledger profile.'],
    rule: 'Before you write that something was not said, not answered or not done, read the row for it and search the paper. A silence is documented when you can name where you looked ("the tracker row and the paper\'s prior coverage name no recipient"). A contradiction is documented when two sources you can name disagree — print both as returned and name each. Never write an absence you did not check.',
    kickoff: 'The slice is the story. Before you write that something was not said or not done, read the tracker row and search the paper\'s prior coverage — then compose, naming where you looked and what each source returned. '
  },
  'elliot-graye': {
    title: 'THE REGISTRY AND THE EVENT ROWS',
    intro: 'The slice is your story. The tools are the faith ledger: what a congregation did, as the record kept it.',
    tools: [
      SM + ': Faith_Organizations (congregation, tradition, leader, status) and Faith_Ledger (event rows by cycle: event, status, attendance).' + MATCH_NOTE.replace('Stabilization', 'the congregation\'s name'),
      'canon_search(query): what the paper has already printed on this congregation or event.',
      'citizen_lookup(name): one person\'s ledger profile.'],
    rule: 'A figure or a name you give to the ledger reads as the row returned it, named to it ("the Faith Ledger\'s event row"). When you write that the record does not say something, you looked first. What no row holds is not the ledger\'s to say and not yours to hand it.',
    kickoff: 'The slice is the story. Before you give the ledger a figure or a name, read the congregation\'s registry row and its event rows — then compose, naming each ledger fact to its row. '
  },
  'business-desk': {
    title: 'THE BUSINESS LEDGER',
    intro: 'The slice is your story. The tools are the books behind the storefront.',
    tools: [
      SM + ': Business_Ledger (sector, neighborhood, employees, salary, revenue, growth, key personnel) and Initiative_Tracker.' + MATCH_NOTE.replace('Stabilization', 'the business or corridor'),
      'canon_search(query): what the paper has already printed on this business, corridor or program.',
      'citizen_lookup(name): one person\'s ledger profile — use it before you characterize anyone.'],
    rule: 'A figure you give to the ledger (employees, salary, revenue, growth) reads as the row printed it, named to it; a business the ledger holds keeps the books it holds. A business the ledger does not hold is not the ledger\'s to vouch for and not yours to hand it.',
    kickoff: 'The slice is the story. Before you give the ledger a figure on what a business employs, pays or earns, read its Business Ledger row — then compose, naming each ledger figure to its row. '
  },
  'trevor-shimizu': {
    title: 'THE TRANSIT ROWS',
    intro: 'The slice is your story. The tools are the metrics behind the condition.',
    tools: [
      SM + ': Transit_Metrics (per cycle and station: ridership, on-time performance, traffic index, corridor, notes, factors).' + MATCH_NOTE.replace('Stabilization', 'the station'),
      'canon_search(query): what the paper has already printed on this line, station or failure.',
      'citizen_lookup(name): one person\'s ledger profile.'],
    rule: 'A figure you give to the metrics (timestamp, failure, on-time) reads as the row printed it, named to it; this cycle against an earlier one only with both rows read. A cause no row carries is yours to say in your own voice, not the metrics\'.',
    kickoff: 'The slice is the story. Before you give the metrics a ridership or on-time figure or call a failure new on the record, read the station\'s newest rows — then compose, naming each metrics figure to its row. '
  },
  'lila-mezran': {
    title: 'THE HEALTH ROWS',
    intro: 'The slice is your story. The tools are the counts behind the care.',
    tools: [
      SM + ': Neighborhood_Demographics (per hood: sick, unemployed, seniors), Care_Justice_Census (per cycle: intakes, occupancy, transfers), Initiative_Tracker (the health initiatives).' + MATCH_NOTE.replace('Stabilization', 'the neighborhood'),
      'canon_search(query): what the paper has already printed on this clinic, initiative or count.',
      'citizen_lookup(name): one person\'s ledger profile.'],
    rule: 'A count you give to the sheet reads as the row printed it, named to it; this cycle against an earlier one only with both read. A diagnosis or outcome for a citizen the ledger holds is the record\'s to state, not yours to hand it. When you write that a row is silent, you looked.',
    kickoff: 'The slice is the story. Before you state a count or call it higher or lower than before, read the neighborhood\'s row and search the paper\'s earlier figure — then compose, naming each to its source and diagnosing no one. '
  },
  'angela-reyes': {
    title: 'THE SCHOOL AND PROGRAM ROWS',
    intro: 'The slice is your story. The tools are the district\'s own numbers and the program registry.',
    tools: [
      SM + ': Neighborhood_Demographics (per hood: students, school quality index, graduation rate, college readiness, teacher quality, funding), Community_Programs (youth programs, hood, type, status), Initiative_Tracker.' + MATCH_NOTE.replace('Stabilization', 'the neighborhood or program'),
      'canon_search(query): what the paper has already printed on this school, program or score.',
      'citizen_lookup(name): one person\'s ledger profile.'],
    rule: 'A score, rate or funding figure you give to the sheet reads as the row printed it, named to it; a program the registry holds keeps the record it holds. When you write that the registry holds nothing, you looked.',
    kickoff: 'The slice is the story. Before you give the sheet a school figure or the registry a program, read the neighborhood\'s row and the program registry — then compose, naming each record fact to its source. '
  },
  'rachel-torres': {
    title: 'THE SAFETY ROWS',
    intro: 'The slice is your story. The tools are the metrics and the offices behind the incident.',
    tools: [
      SM + ': Crime_Metrics (per hood: property and violent indexes, response time, clearance rate, incident count, trend, hotspot), Civic_Office_Ledger (OPD and OARI offices), Initiative_Tracker (OARI).' + MATCH_NOTE.replace('Stabilization', 'the neighborhood or office'),
      'canon_search(query): what the paper has already printed on this incident, classification or response.',
      'citizen_lookup(name): an official\'s ledger profile.'],
    rule: 'A classification gap or a response failure, as a finding about the record, is stated after you read the hood\'s row and searched the paper; name where you looked. Metrics read as the row printed them. A case detail for a citizen the ledger holds is the record\'s, not yours to hand it.',
    kickoff: 'The slice is the story. Before you call something unclassified, unanswered or unreported, read the hood\'s safety row and search the paper — then compose, naming each figure to its source and saying where you looked. '
  },
  // pipeline.83 (builder 2026-10-28: "give her tool calls to the ledgers and maybe citizen cards"):
  // both UNDOCKED seats share the show's approved history tool. Current episode
  // facts still come from the feed pack in the Packet (buildNiaSlice.js).
  'nia-rook': NIA_FRAME,
  'nia-rook-weekly': NIA_FRAME,
  'tamsin-pruitt': {
    title: 'THE PERSON\'S THREAD',
    intro: 'The slice is your story: the event is the lead. The tools give you the person behind it — what the record held of them before the event, in order.',
    tools: [
      'citizen_lookup(name, thread: true): the person\'s ledger profile and their life-history entries, oldest first, each stamped with the sim clock (Y3C9). Pull it for every person you write.',
      'canon_search(query): any earlier piece that named them.'],
    rule: 'The event on the slice stays the lead; the thread is what the record held of the person before it. Print a thread entry as returned and date it by its stamp; what the record says came next appears only if a later record holds it. A feeling, a motive or a tie is not the ledger\'s to state unless an entry states it — do not hand the record what it did not return.',
    kickoff: 'The slice is the story. Before you write each person, pull their thread (citizen_lookup with thread) — then compose the passage from the event first and the record behind it second, dating each earlier entry by its stamp. '
  }
};
function seatToolsBlock(persona, n) {
  const f = SEAT_TOOL_FRAMES[persona];
  if (isNiaSeat(persona)) return '\n\n=== YOUR TOOLS — ' + f.title + ' (up to ' + n + ' calls, read-only) ===\n' +
    f.tools.map(t => '- ' + t + '\n').join('') + '=== END TOOLS ===';
  return '\n\n=== YOUR TOOLS — ' + f.title + ', NOT A NEW STORY (up to ' + n + ' calls, read-only) ===\n' +
    f.intro + ' A tool call never changes the assignment.\n' +
    f.tools.map(t => '- ' + t + '\n').join('') + f.rule + RECORD_NOTE + '\n=== END TOOLS ===';
}

// pipeline.89 cut 2 widened the list for the seats whose question a sheet answers: faith, business, transit,
// health/school/safety hood rows. Aggregate city and hood sheets only — no household or per-citizen finance tab.
const SHEET_READ_ALLOWLIST = ['Initiative_Tracker', 'Neighborhood_Map', 'Oakland_Sports_Feed', 'Civic_Office_Ledger',
  'Faith_Organizations', 'Faith_Ledger', 'Business_Ledger', 'Transit_Metrics', 'Neighborhood_Demographics',
  'Care_Justice_Census', 'Community_Programs', 'Crime_Metrics'].concat(TEST_SEAT ? ['Cultural_Ledger'] : [], SEAT_DOSSIER ? ['As_Player_Data'] : []);   // As_Player_Data: the team cards' tab, for a seat that holds them (pipeline.111)
// Tabs written a row per cycle (Cycle / Timestamp in column A or B): their newest rows are the last ones.
const SHEET_READ_NEWEST_LAST = ['Oakland_Sports_Feed', 'Transit_Metrics', 'Faith_Ledger', 'Care_Justice_Census', 'City_Treasury', 'LifeHistory_Log'];   // agy diff review #1: the last two too (live: C78 / C110 at the top)
// pipeline.121 (builder 2026-11-29: "open them"): the sheets the seat files already name — Carmen's and Luis's
// treasury, Tamsin's and Ines's ledgers. The three people tabs run to thousands of rows, so they are read by name
// (match) only. OriginGame is never handed over: it names where a citizen was imported from, not their life.
const SEAT_SHEET_TABS = ['City_Treasury', 'Simulation_Ledger', 'Household_Ledger', 'LifeHistory_Log'];
const SHEET_READ_MATCH_ONLY = ['Simulation_Ledger', 'Household_Ledger', 'LifeHistory_Log'];
const SHEET_READ_DROP_COLS = { Simulation_Ledger: ['OriginGame'] };
// memory tools appear in the loop only when the run knows whose page it is
// (--byline-popid from cron-desk-run, or the persona's own POPID).
const MEMORY_TOOLS = [
  { type: 'function', function: { name: 'memory_recall', description: 'Read your OWN reporter memory (your citizen page): your recent reflections and working notes from past wakes. Optional query narrows by topic.', parameters: { type: 'object', properties: { query: { type: 'string', description: 'optional topic keywords' } }, required: [] } } },
  { type: 'function', function: { name: 'memory_note', description: 'Write ONE short working note to your OWN reporter memory (your citizen page) — a thread you want to pick up next wake, a source to revisit. Not the article.', parameters: { type: 'object', properties: { note: { type: 'string' } }, required: ['note'] } } }
];

// Returns { text, lines:[{text, src}] } — lines are the fact candidates (pipeline.76).
// engine.394 Task 5 (the cards everywhere): every caller reads the team cards (output/gridiron/cards.json) —
// profile, ratings, every season, contract by year, options, awards. The September dossier mirror is no longer read.
function toolDossierRead(input) {
  const want = String(input && input.player || '').trim();
  const season = String(input && input.season || '').trim();
  if (!want) return { text: 'dossier_read needs a player name.', lines: [] };
  try {
    const G = require('./gridiron');
    const hit = G.cardFor(want);
    if (hit && hit.ambiguous) return { text: '"' + want + '" matches ' + hit.ambiguous.length + ' cards: ' + hit.ambiguous.join(', ') + '. Ask again by full name.', lines: [] };
    if (hit && hit.staff) return { text: hit.staff + '.', lines: [] };
    if (!hit) return { text: 'No team card for "' + want + '".', lines: [] };
    const src = 'tool:dossier_read:' + hit.name + (season ? ':' + season : '') + ' (team card)';
    const lines = G.cardLines(hit, season || null).map((text) => ({ text, src }));
    return { text: lines.map((l) => l.text).join('\n'), lines };
  } catch (e) { return { text: '(dossier read failed: ' + e.message + ')', lines: [] }; }
}

function toolCitizenLookup(input) {
  try {
    const { profilesFor, threadFor } = require('./canon-name-check');
    const rows = profilesFor([String(input.name || '')]);
    if (rows.length && input.thread) rows.push.apply(rows, threadFor(String(input.name || ''), 15));
    return rows.length ? rows.join('\n') : 'No ledger citizen named "' + input.name + '". Do not use this name as a person.';
  } catch (e) { return '(citizen lookup failed: ' + e.message + ')'; }
}

// p133 (2026-12-11): the census's split between the residents the city's measuring firm follows by name and the rest
// never reaches a reader — a reader is a life in the world and is handed the city's numbers only. The dump and the sheet
// keep the columns; the reporters' and the workers' sheet_read (workerWake.sheetRead) both come through here.
// PopulationBasis goes with them: its unallocated rows read "tracked-outside-table".
const CENSUS_SPLIT_COLS = ['TrackedIntakes', 'OtherResidentIntakes', 'TrackedOccupancy', 'OtherResidentOccupancy', 'PopulationBasis', 'ModelShortBy'];
function crimeEngineColsOff(data) {
  if (!Array.isArray(data) || !data.length) return data;
  if ((data[0] || []).indexOf('ReportedIncidents') < 0) return data;   // before the engine writes the reported pair: as it was
  const { CRIME_ENGINE_COLS } = require('./beatSliceKit');
  const drop = new Set(CRIME_ENGINE_COLS.map(c => (data[0] || []).indexOf(c)).filter(i => i >= 0));
  return drop.size ? data.map(r => (r || []).filter((_, i) => !drop.has(i))) : data;
}
function censusSplitOff(data) {
  if (!Array.isArray(data) || !data.length) return data;
  const drop = new Set(CENSUS_SPLIT_COLS.map(c => (data[0] || []).indexOf(c)).filter(i => i >= 0));
  return drop.size ? data.map(r => (r || []).filter((_, i) => !drop.has(i))) : data;
}
// The feed's private rows (engine.338) off a raw read of Oakland_Sports_Feed; the census split (p133) off
// Care_Justice_Census; any other tab as read.
function privateRowsOff(tab, data) {
  if (tab === 'Care_Justice_Census') return censusSplitOff(data);
  // engine.399 (builder 2026-12-12, "A,"): the crime tab without the engine's IncidentCount, ClearanceRate, ReportingRate —
  // the reporters' and the workers' sheet_read both come through here
  if (tab === 'Crime_Metrics') return crimeEngineColsOff(data);
  if (tab !== 'Oakland_Sports_Feed' || !Array.isArray(data) || !data.length) return data;
  const fp = require('../lib/feedPrivacy');
  const it = (data[0] || []).indexOf('EventTrigger');
  if (it < 0) return [data[0]];   // no trigger column, no telling private rows apart: no rows (fails closed)
  return [data[0]].concat(data.slice(1).filter((r) => !fp.isPrivateFeedRow(r, it)));
}

// The newest lines (the last ones) that fit with the header in a 6000-char read, in sheet order; the newest one always.
function newestWithin(head, lines, max) {
  const picked = [];
  let used = head.length;
  for (let i = lines.length - 1; i >= 0 && picked.length < max; i--) {
    if (picked.length && used + 1 + lines[i].length > 6000) break;
    picked.unshift(lines[i]); used += 1 + lines[i].length;
  }
  return picked;
}

async function toolSheetRead(input, opts) {
  const tab = String(input.tab || '').trim();
  // pipeline.111 (agy pass 2 #2.3): a seat reporter's morning passes { seat: true } — no process-wide env flag.
  const allow = (opts && opts.seat || TEST_SEAT ? SHEET_READ_ALLOWLIST.concat(SHEET_READ_ALLOWLIST.includes('Cultural_Ledger') ? [] : ['Cultural_Ledger'], SEAT_SHEET_TABS) : SHEET_READ_ALLOWLIST)
    .concat(opts && opts.dossier && !SHEET_READ_ALLOWLIST.includes('As_Player_Data') ? ['As_Player_Data'] : [],
      ROSTER_TABS_ON || (opts && opts.roster) ? ROSTER_TABS : []);
  if (!allow.includes(tab)) return 'tab not allowed. Allowed: ' + allow.join(', ');
  if (SHEET_READ_MATCH_ONLY.includes(tab) && !String(input.match || '').trim()) return tab + ' runs to thousands of rows — pass match (a name, a POPID) to read the rows that name it';
  try {
    const sheets = require('../lib/sheets');
    // engine.338: the builder's private question rows never leave the feed (lib/feedPrivacy.js) — found open 2026-11-24
    let data = privateRowsOff(tab, await sheets.getRawSheetData(tab));
    // pipeline.110 Task 11: a caller may drop more columns for its own reader (opts.dropCols { tab: [cols] }); with none, as before
    const dropCols = (SHEET_READ_DROP_COLS[tab] || []).concat((opts && opts.dropCols && opts.dropCols[tab]) || []);
    if (dropCols.length && data.length) {
      const drop = new Set(dropCols.map(c => data[0].indexOf(c)).filter(i => i >= 0));
      if (drop.size) data = data.map(r => r.filter((_, i) => !drop.has(i)));
    }
    // match: the header plus every row that names the term — a long tab (Initiative_Tracker runs ~13k
    // chars against the 6000 cap) otherwise hides the later rows, and a writer that "looked" and saw
    // nothing would print an absence the sheet does not hold. A miss is stated as a miss.
    const match = String(input.match || '').trim().toLowerCase();
    if (match) {
      // on the people tabs a row that IS the person (a cell equal to the name or POPID, or First+Last) comes before rows that
      // only mention them — a ledger read for "Mark Aitken" led with another citizen whose history names him, and his own
      // row (First "Mark", Last "Aitken" in separate cells) never matched at all
      // the person's own columns only (agy tasks 7-15 #3): on LifeHistory_Log the first six held EventText and Neighborhood,
      // so a line about him or a shared hood counted as his own row; Simulation_Ledger's MaidenName split First Last
      const H = data[0].map(h => String(h).trim());
      const ix = names => names.map(n => H.indexOf(n)).filter(i => i >= 0);
      const idCols = ix(['POPID', 'HeadOfHousehold', 'Members']), nameCols = ix(['Name']), first = H.indexOf('First'), last = H.indexOf('Last');
      const m = match.replace(/\s+/g, ' ');
      const own = r => SHEET_READ_MATCH_ONLY.includes(tab) && (
        idCols.some(i => String(r[i] || '').toLowerCase().includes(m) && /^pop-\d+$/.test(m)) ||
        nameCols.some(i => String(r[i] || '').trim().toLowerCase().replace(/\s+/g, ' ') === m) ||
        (first >= 0 && last >= 0 && (String(r[first] || '').trim() + ' ' + String(r[last] || '').trim()).toLowerCase().replace(/\s+/g, ' ') === m));
      const rows = data.slice(1).filter(r => r.join(' ').toLowerCase().replace(/\s+/g, ' ').includes(m) || own(r));
      if (!rows.length) return 'no row in ' + tab + ' names "' + input.match + '" (' + Math.max(0, data.length - 1) + ' rows read)';
      // append-ordered tabs: the newest rows are the last ones. pipeline.121: taken newest-first inside the budget,
      // so the cap never drops the newest match (the feed's C117 Aitken signing was cut off the end).
      const ordered = rows.filter(r => !own(r)).concat(rows.filter(own));   // own rows last, so the newest-first fill keeps them
      const shownRows = newestWithin(data[0].join(' | '), ordered.slice(-12).map(r => r.join(' | ')), 12);
      const more = rows.length > shownRows.length ? '\n(' + shownRows.length + ' newest of ' + rows.length + ' rows naming "' + input.match + '")' : '';
      return cap([data[0].join(' | ')].concat(shownRows).join('\n'), 6000) + more;
    }
    // pipeline.121 task 2 (agy 2026-11-29 F3): an append-ordered tab read whole gives its newest rows, not its
    // oldest — Hal's C117 read of the feed came back with Cycle 30. Entity tabs (a row a hood, a business) read from the top.
    // Newest rows run long (a feed row's Notes): they are taken newest-first until the 6000-char budget is spent,
    // then printed in sheet order, so the cap never cuts the newest row off the end.
    if (SHEET_READ_NEWEST_LAST.includes(tab) && data.length > 1) {
      const head = data[0].join(' | ');
      const picked = newestWithin(head, data.slice(1).map(r => r.join(' | ')), 39);
      const note = data.length - 1 > picked.length ? '\n(header and newest ' + picked.length + ' of ' + (data.length - 1) +
        ' rows — pass match to pull a row by name)' : '';
      return cap([head].concat(picked).join('\n'), 6000) + note;
    }
    const shown = data.slice(0, 40);
    const note = data.length > shown.length ? '\n(first ' + shown.length + ' of ' + data.length + ' rows — pass match to pull a row by name)' : '';
    return cap(shown.map(r => r.join(' | ')).join('\n'), 6000) + note;
  } catch (e) { return '(sheet read failed: ' + e.message + ')'; }
}

let memoryNoteSeq = 0;   // same-wake note keys must not collide (idempotence key component)
async function toolMemoryRecall(popId, input) {
  try {
    const { recentPage_, readPage_ } = require('../lib/citizenPage');
    const parts = [];
    const recent = await recentPage_(popId, 5);
    if (recent.results && recent.results.length) {
      parts.push('YOUR RECENT MEMORY (newest first):');
      // pipeline.112: a filing, a grade or an office line is stored without its label; shown as it always read
      for (const d of recent.results) parts.push('- ' + String(require('../lib/pageLabels').shownLine(d.content || '', d.metadata)).replace(/\s+/g, ' ').slice(0, 400));
    }
    if (input.query) {
      const hits = await readPage_(popId, input.query, 5);
      if (hits.results && hits.results.length) {
        parts.push('ON "' + input.query + '":');
        for (const d of hits.results) parts.push('- ' + String(require('../lib/pageLabels').shownLine(d.content || d.chunk || '', d.metadata)).replace(/\s+/g, ' ').slice(0, 400));
      }
    }
    return parts.length ? cap(parts.join('\n'), 6000) : 'Your page has no notes yet — this is your first recorded wake on this thread.';
  } catch (e) { return '(memory recall failed: ' + e.message + ')'; }
}
async function toolMemoryNote(popId, input, cycle) {
  try {
    const { appendReflection_ } = require('../lib/citizenPage');
    const r = await appendReflection_(popId, String(input.note || '').slice(0, 800),
      { cycle, daypart: 'deskwork', key: 'note' + (++memoryNoteSeq), extra: { kind: 'reporter-working-note', desk: DESK } });
    return r.error ? '(note failed: ' + r.error + ')' : 'noted to your page (' + r.tag + ')';
  } catch (e) { return '(note failed: ' + e.message + ')'; }
}

// pipeline.89 cut 3 — canon_recall (builder 2026-10-27: "the world doesn't know itself until they get access
// to canon"). What the Tribune has already PUBLISHED on a person, place or topic, read from the bay-tribune
// Supermemory container (editions, supplementals, gate-passed daily pieces). world-data is left out on
// purpose: its old cards read as current when a query names no cycle. Live for every packet writer
// (builder 2026-11-11, "Yes" to turning it on for the reporters): cron-desk-run passes it with
// --packet-only and --writer-tools; a seat with tools of its own keeps them and gets this one added.
const CANON_RECALL = process.argv.includes('--canon-recall');
const OWN_TOOL_SEATS = ['elliot-marbury', 'selena-grant', 'hal-richmond', 'anthony-raines', 'p-slayer', 'talia-finch', 'simon-leary'].concat(Object.keys(SEAT_TOOL_FRAMES));   // p-slayer: his seat's tools (agy 2026-11-25 #2)
const RECALL_ONLY = CANON_RECALL && !OWN_TOOL_SEATS.includes(PERSONA);   // a seat with no tools of its own gets this one alone
let CANON_RECALL_CYCLE = null;                                          // the cycle being written; set in main
const CANON_RECALL_TOOL = { type: 'function', function: { name: 'canon_recall', description: 'What the Tribune has already published on a person, place or topic: editions, supplementals and daily pieces from earlier cycles, each labeled with its cycle. Search a name or a place.', parameters: { type: 'object', properties: { query: { type: 'string', description: 'a person, place or topic, e.g. "Alicia Hernandez" or "Uptown coffee roaster"' } }, required: ['query'] } } };
const RECALL_BLOCK = '\n\n=== YOUR TOOLS — WHAT THE PAPER HAS ALREADY PUBLISHED' + (RECALL_ONLY ? '' : ' (added)') + ' ===\n' +
  '- canon_recall(query): what the Tribune has already published on a person, place or topic, each piece labeled with its cycle. Search the name of every person and the place you are about to write.\n' +
  'A published piece is canon: build on it, do not contradict it, and do not repeat it — if the paper already said it, move the story forward from there. Name the cycle when you lean on one ("the paper\'s C99 coverage"); never an edition number. Only a piece\'s facts carry forward, not its quoted words or its scene. An empty answer does not prove the paper never covered it.\n' +
  '=== END TOOLS ===';
const RECALL_KICKOFF = 'Before you write each person or place, ask the paper what it has already published about them (canon_recall), then move the story forward from there — naming each cycle you lean on. ';
async function toolCanonRecall(input, cycleNow) {
  const q = String(input && input.query || '').trim();
  if (!q) return '(empty query)';
  const key = process.env.SUPERMEMORY_CC_API_KEY || '';
  if (!key) return '(canon_recall unavailable: no Supermemory key in this run — say nothing about what the paper has or has not published)';
  const now = cycleNow !== undefined ? cycleNow : CANON_RECALL_CYCLE;
  const raw = await require('../lib/supermemory').search(q, { containerTags: ['bay-tribune'], limit: 16, timeoutMs: 15000, apiVersion: 'v3', apiKey: key });
  // Supermemory is semantic and always answers; a name the paper never printed would come back as its nearest
  // neighbours. A result counts only if its text carries the query's own terms (all of a name, 60% of a topic).
  const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'about', 'what', 'where', 'into', 'over']);
  const terms = Array.from(new Set(q.toLowerCase().split(/[^a-z0-9']+/).filter(t => t.length >= 3 && !STOP.has(t))));
  const need = terms.length <= 3 ? terms.length : Math.ceil(terms.length * 0.6);
  // pipeline.121 task 3 (agy 2026-11-29 F2): an initial (a capital and its period) is part of the name. "T. Jerome" is a Jerome whose first
  // name starts with T — Selena's C117 query matched Jerome Lindqvist and Jerome Banks once the T was dropped.
  const initialed = Array.from(q.matchAll(/(?:^|[\s,(.])([A-Za-z])\.\s*([A-Za-z][A-Za-z'’-]{2,})/g))
    // agy diff review #4: any case, and "A. J. Dybantsa" still finds "AJ Dybantsa" (the initial may follow another capital)
    .map(m => new RegExp('(?:\\b|(?<=[A-Z]))' + m[1] + '[A-Za-z\'’-]*\\.?\\s+' + m[2].replace(/[’']/g, '[’\']') + '\\b', 'i'));
  const seen = new Set(), seenText = new Set(), out = [];
  for (const x of raw || []) {
    const m = x.metadata || {};
    const title = String(m.title || x.title || '');
    if (m.type === 'lore' || /Lore \d+/.test(title)) continue;                 // lore deep-dives are not the paper
    let c = Number(m.cycle);
    if (!Number.isFinite(c)) { const t = title.match(/(?:Edition|Supplemental)\s+(\d+)/i) || title.match(/_c(\d{2,3})_/); c = t ? Number(t[1]) : null; }
    if (c != null && now != null && c >= now) continue;                       // before the cycle being written, so a rerun never reads its own piece
    if (seen.has(x.documentId)) continue;
    const chunks = (x.chunks || []).filter(k => k.isRelevant);
    // A stored piece can still carry its filing scaffolding (the INTAKE block, the SELF-SCORE comment);
    // a hit hands the writer the article, never those lines as if they were prose (pipeline.89 cut 3 finding).
    const text = (chunks.length ? chunks : (x.chunks || []).slice(0, 1)).map(k => String(k.content || '')
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/^(?:#{1,3}[ \t]*)?INTAKE[ \t]*$[\s\S]*/m, ' ')                         // the footer, heading on its own line
      .replace(/^[ \t]*(?:NAMES|HOODS?|CLAIMS?|STORYLINES?|BIZ|BUSINESS(?:ES)?)[ \t]*:.*$/gm, ' ')).join(' ')   // footer rows a chunk cut off (codex F4)
      .replace(/[#*_|>-]{2,}/g, ' ').replace(/\s+/g, ' ').trim();
    if ((text.match(/[A-Za-z]/g) || []).length < 80) continue;                 // skip rule-line and header-only chunks
    const low = text.toLowerCase();
    if (terms.length && terms.filter(t => low.includes(t)).length < need) continue;   // nearest-neighbour noise, not coverage
    if (initialed.some(re => !re.test(text))) continue;                       // the initial does not fit the name printed
    seen.add(x.documentId);
    // one piece stored twice (the archive copy and the supplemental) takes one slot
    const sig = low.replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 200);
    if (seenText.has(sig)) continue;
    seenText.add(sig);
    // the hit reads from just before the query's first appearance, not from the chunk's opening line: Hal's C117
    // recall of his own Aitken piece stopped at "He won the Nat" before Aitken's words. 760 + label (~45) + markers, x 6, sits inside the 5000 cap.
    // the rarest term the piece carries (a surname over the team name round it — agy diff review #6), longer on a tie
    const count = t => low.split(t).length - 1;
    const anchorTerm = terms.filter(t => low.includes(t)).sort((a, b) => count(a) - count(b) || b.length - a.length)[0];
    const anchor = anchorTerm ? low.indexOf(anchorTerm) : -1;
    let from = text.length > 760 && anchor > 250 ? Math.min(anchor - 250, text.length - 760) : 0;
    if (from > 0) { const sp = text.indexOf(' ', from); if (sp > 0 && sp < from + 40) from = sp + 1; }   // start on a word
    const excerpt = (from > 0 ? '… ' : '') + text.slice(from, from + 760) + (from + 760 < text.length ? ' …' : '');
    const kind = m.source === 'saturday-sweep' ? 'daily' : (m.type || 'piece');
    const by = m.source === 'saturday-sweep' && m.byline ? ' · ' + m.byline : '';
    out.push('[' + (c != null ? 'C' + c : 'earlier') + ' · ' + kind + by + '] ' + excerpt);
    if (out.length >= 6) break;
  }
  if (!out.length) return 'No published piece from before C' + now + ' came back for "' + q + '". That is not proof the paper never covered it (an empty answer can also be a failed lookup) — do not write that it did not.';
  return cap(out.join('\n'), 5000);
}

async function execOpenRouterTool(name, input, memCtx, cycleNow) {
  if (isNiaSeat(PERSONA) && name !== 'undocked_history' && name !== 'citizen_lookup' &&
      !(CANON_RECALL && name === 'canon_recall')) return 'tool unavailable for Nia Rook';
  if (name === 'undocked_history') return isNiaSeat(PERSONA)
    ? require('./undockedHistory').readHistory(input, cycleNow)
    : 'undocked_history is only available to Nia Rook';
  if (name === 'dossier_read') return toolDossierRead(input);
  if (name === 'memory_note' && memCtx && memCtx.dryNote) return 'noted (test run — not saved): ' + String(input && input.note || '').slice(0, 200);
  if (name === 'canon_recall') return toolCanonRecall(input);
  if (name === 'canon_search') return toolSearchWorld({ query: input.query });
  if (name === 'citizen_lookup') return toolCitizenLookup(isNiaSeat(PERSONA) ? { name: input.name } : input);
  if (name === 'sheet_read' && ROSTER_TABS_ON && ROSTER_TABS.includes(String(input && input.tab || '').trim())) {
    const text = await toolSheetRead(input);
    return { text, lines: rosterFactLines(text, String(input.tab).trim()) };
  }
  if (name === 'sheet_read') return toolSheetRead(input);
  if (name === 'ask_worker' && SEAT_ASK) return SEAT_ASK.run(input);   // pipeline.111: the seat reporter asks a city worker
  if (name === 'memory_recall' && memCtx) return toolMemoryRecall(memCtx.popId, input);
  if (name === 'memory_note' && memCtx) return toolMemoryNote(memCtx.popId, input, memCtx.cycle);
  return 'unknown tool ' + name;
}

// Bounded explore-then-compose loop — lib/openRouterLoop.js (infrastructure.21 Task 2 cut 1, D1), with this file's
// defaults: the run's model and token cap, the newsroom toolset (plus the memory pair with opts.memCtx), the newsroom
// executor, and the raw call with the Claude-direct route. Returns { text, usageIn, usageOut, thinkingOut, trace,
// billedUsd, finishReason }; every opt the lib takes passes through.
const resolveMaxToolCalls = orLoop.resolveMaxToolCalls;

async function openRouterToolLoop(opts) {
  // memCtx {popId, cycle}: enables the reporter's own-page memory tool pair.
  return orLoop.openRouterToolLoop(Object.assign({}, opts, {
    model: opts.model || MODEL,
    maxTokens: opts.maxTokens || MAX_TOKENS,
    toolset: opts.toolset || (opts.memCtx ? OPENROUTER_TOOLS.concat(MEMORY_TOOLS) : OPENROUTER_TOOLS),
    exec: opts.exec || ((name, input) => execOpenRouterTool(name, input, opts.memCtx, opts.cycle)),
    callRaw: opts.callRaw || callOpenRouterRaw,
  }));
}

// OpenRouter compose call (kept for the scorer + fact-selection callers).
function callOpenRouter(system, userContent) {
  return callOpenRouterRaw({
    model: MODEL, max_tokens: MAX_TOKENS,
    messages: [{ role: 'system', content: system }, { role: 'user', content: userContent }]
  }, { cls: 'W7' }).then(j => {   // its one caller is scoreDraft, a judge (infrastructure.21 Task 3)
    const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
    const u = j.usage || {};
    return { text, usageIn: u.prompt_tokens || 0, usageOut: u.completion_tokens || 0 };
  });
}


// Per-run scorecard scoring pass (Feedback1.txt, S325). A lightweight self-score
// (voice / facts / hallucinations / word-count) — NOT the authoritative canon
// gate (that's the separate headless-Rhea step). Uses the run's own provider.
async function scoreDraft(draftText, worldState) {
  const sys = 'You are a strict newsroom copy-desk scorer. Return ONLY JSON, no prose.';
  const user = 'World state (ground truth for this cycle):\n\n' + String(worldState).slice(0, 30000) +
    '\n\n---\n\nDraft to score:\n\n' + String(draftText).slice(0, 30000) +
    '\n\nReturn strict JSON only:\n' +
    '{"reporterVoice":true|false,"factsCorrect":true|false,' +
    '"hallucinations":[{"claim":"...","why":"..."}],"wordCount":<int>,"notes":"<short>"}\n' +
    'reporterVoice = stayed in a distinct reporter voice. factsCorrect = every stated fact traces to the world ' +
    'state above. hallucinations = names/numbers/events NOT present in the world state. Vocabulary is never a ' +
    'hallucination: ledger terms, metric names, IDs, "cycle" and sports-game stats (OVR, avg/HR/RBI, records) are canon. Be strict.';
  let usageIn = 0, usageOut = 0, raw = '';
  if (PROVIDER === 'openrouter') {
    const r = await callOpenRouter(sys, user);
    raw = r.text; usageIn = r.usageIn; usageOut = r.usageOut;
  } else {
    const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const resp = await client.messages.create({ model: MODEL, max_tokens: 1500, system: sys, messages: [{ role: 'user', content: user }] },
      { timeout: CALL_TIMEOUT_MS, maxRetries: 2 });
    raw = (resp.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    if (resp.usage) { usageIn = resp.usage.input_tokens || 0; usageOut = resp.usage.output_tokens || 0; }
  }
  let json;
  try { const m = raw.match(/\{[\s\S]*\}/); json = JSON.parse(m ? m[0] : raw); }
  catch (_) { json = { parseError: true, raw: raw.slice(0, 400) }; }
  return { json, usageIn, usageOut };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function main() {
  const startTime = Date.now();
  console.log('Headless Desk Writer — ' + DESK + ' desk');
  console.log('===================================');
  console.log('model=' + MODEL + ' maxTurns=' + MAX_TURNS + (DRY_RUN ? ' (DRY RUN)' : ''));

  if (!fs.existsSync(SKILL_PATH)) throw new Error('no SKILL.md for desk "' + DESK + '" at ' + SKILL_PATH);
  if (BRIEF_REQUIREMENT_FILE && (!ARTIFACT_TAG || !STATE_FILE)) {
    throw new Error(
      '--brief-requirement-file requires --artifact-tag and --state-file'
    );
  }
  if (RUBRIC && !PACKET_ONLY) throw new Error('--rubric is a typed Packet package setting: it requires --packet-only');
  if (WRITER_TOOLS && (!PACKET_ONLY || TOOLS_AB)) {
    throw new Error('--writer-tools is a typed Packet package setting: it requires --packet-only and excludes --tools-ab');
  }
  // codex pipeline.76 #1: the exception is bound here too, not only in the runner — the persona's
  // own package must grant at least this many calls.
  if (CANON_RECALL && (!PACKET_ONLY || !WRITER_TOOLS)) {
    throw new Error('--canon-recall requires --packet-only and --writer-tools');
  }
  if (WRITER_TOOLS && !RECALL_ONLY) {   // a recall-only seat holds the one read-only tool and no package grant
    const pkg = PERSONA ? require('./newsroomWakePackages').packageForAssignment({ persona: PERSONA }) : null;
    const granted = pkg && pkg.writerTools && pkg.writerTools.maxToolCalls || 0;
    if (granted < WRITER_TOOLS) throw new Error('--writer-tools ' + WRITER_TOOLS + ' not granted by the ' + (PERSONA || 'unnamed') + ' package');
  }
  if (TOOLS_AB && (!PACKET_ONLY || !/^tools-ab(-forced)?$/.test(ARTIFACT_TAG || ''))) {
    throw new Error('--tools-ab is the pipeline.75 test run: it requires --packet-only and --artifact-tag tools-ab or tools-ab-forced');
  }
  if (STRICT_SOURCE_HYGIENE && (!ARTIFACT_TAG || !STATE_FILE)) {
    throw new Error(
      '--strict-source-hygiene requires --artifact-tag and --state-file'
    );
  }
  const priorArcRequirement = BRIEF_REQUIREMENT_FILE
    ? loadEvaluationPriorArcRequirement(BRIEF_REQUIREMENT_FILE)
    : null;
  const priorArcBrief = priorArcRequirement
    ? formatWriterRequirement(priorArcRequirement)
    : '';
  const priorArcSystem = priorArcBrief
    ? priorArcBrief + '\n\n'
    : '';
  const priorArcKickoff = priorArcBrief
    ? priorArcBrief + '\n\n'
    : '';
  const priorArcFinal = priorArcBrief
    ? ' Before output, enforce the mandatory Brief: use its prior-published fact ' +
      'in the Article body and add the exact PRIOR_PUBLISHED Evidence entry.'
    : '';
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (PROVIDER === 'openrouter') {
    if (!process.env.OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY not set');
  } else if (!apiKey) {
    throw new Error('ANTHROPIC_API_KEY not set');
  }

  // the run's own Cycle when it passes one (agy P Slayer #1: the writer took the newest world summary, saved under N+1 while
  // the run waited for N — a W3 after a Sunday fire, or a past-Cycle test)
  const cycle = /^\d+$/.test(String(arg('--cycle', '') || '')) ? String(arg('--cycle', '')) : detectCycle();
  CANON_RECALL_CYCLE = Number.isFinite(Number(cycle)) ? Number(cycle) : null;
  // Firebrand lane (S332): a persona loads the reporter's adversarial STANCE
  // (IDENTITY+LENS+RULES) — the teeth — instead of the desk's roundup skill.
  const skill = PERSONA
    ? ['IDENTITY.md', 'LENS.md', 'RULES.md'].map(f => { try { return fs.readFileSync(path.join(AGENT_DIR, f), 'utf8'); } catch (_) { return ''; } }).filter(Boolean).join('\n\n---\n\n')
    : fs.readFileSync(SKILL_PATH, 'utf8');

  // Feed the FULL current world summary (not loadWorldState's ~800-char orientation
  // head — that's built for the reflection cron, which searches for depth). A desk
  // reporter needs the actual cycle EVENTS, which sit deep in the summary. The first
  // c101 run confabulated a whole fake bullpen crisis because the real sports events
  // (~line 112) were never in its context (S325). Freshest-wins, direct-inject.
  let worldState;
  if (STATE_FILE) {
    // Layer-3 lane injection. FAIL LOUD if unreadable — a missing state-file must
    // NOT silently fall back to the 40k blob (that would mask a broken chain and
    // "prove" a dead lane; S332 advisor trap).
    worldState = fs.readFileSync(resolveInRepo(STATE_FILE), 'utf8');
    try {
      const statePacket = JSON.parse(worldState);
      const wakePackagesApi = require('./newsroomWakePackages');
      const seatPackage = PERSONA ? wakePackagesApi.loadPackages()[PERSONA] : null;
      RECORDS_PIECE = Boolean(seatPackage && wakePackagesApi.sourcingFor(seatPackage) === 'records' &&
        statePacket && statePacket.manifest &&
        Array.isArray(statePacket.manifest.approvedQuotes) && !statePacket.manifest.approvedQuotes.length);
    } catch (_) { /* a markdown lane state is not a Packet */ }
    log.info('lane state-file injected: ' + STATE_FILE + ' (' + worldState.length + ' chars) — full-summary blob bypassed');
  } else {
    try {
      worldState = '## Oakland — current world state (cycle ' + cycle + ')\n\n' +
        cap(fs.readFileSync(path.join(ROOT, 'output', 'world_summary_c' + cycle + '.md'), 'utf8'), 40000);
    } catch (_) {
      worldState = mags.loadWorldState();
    }
  }
  let packetState = null;
  if (PACKET_ONLY) {
    try { packetState = JSON.parse(worldState); } catch (_) { /* fail-loud normalization below */ }
  }
  const strictSourceBlock = STRICT_SOURCE_HYGIENE
    ? formatStrictSourceHygiene(checkCanonNames(worldState), packetState)
    : '';
  const strictSourceKickoff = strictSourceBlock
    ? strictSourceBlock + '\n\n'
    : '';
  const strictSourceFinal = strictSourceBlock
    ? ' Enforce strict source hygiene: Packet people, quotes, and numbers stay Packet-backed. ' +
      'Invent no real-world Oakland place (Frank Ogawa, real landmark bars). BART is a train in this city. ' +
      'In-world rooms and named spots that fit the data are allotted hallucination — paint them, put new businesses on INTAKE BIZ so they mint. ' +
      'Invent no anonymous source, fake count, or fake Packet quote.'
    : '';

  // Phase 2: when a lane state-file is injected, the reporter works from its OWN
  // beat's signal (pointers + real quotes), not the full-summary firehose — and
  // must NOT be told to read the whole world_summary (that reintroduces the blob
  // the lane replaces). Pointers still let it read referenced files for depth.
  const depthInstr = STATE_FILE
    ? 'Your desk\'s LANE signal for this cycle is in the first message — the storylines in YOUR beat, with ' +
      'pointers to the raw material and real citizen quotes to use. Work from your lane; you MAY read the ' +
      'referenced files for depth, but do not pull in other desks\' material or invent events your lane does not name.'
    : 'The current cycle and its world state are in the first message; read output/world_summary_c' + cycle +
      '.md in full and use search_world for depth.';

  const firebrandHeat = PERSONA === 'freelance-firebrand'
    ? '\n\nFIREBRAND HEAT (hard): You are Jax Caldera — accountability of bullshit, not a tidy desk. ' +
      'Write SHORT and HOT (target 400–650 words). First-person. Open in a SPECIFIC in-world place and time (your bar, a laundromat, a BART stop) — not Frank Ogawa. If you name a new spot, it is now in this city: put it on INTAKE BIZ. ' +
      'Lead with the contradiction or the unowned crisis — not the official timeline. Do the raw count in prose (not a bullet inventory). ' +
      'Translate officialese into what it actually means. Name who owes an answer. Sign off with ' +   // no handed closing (2026-11-11)
      '`-- Jax Caldera | tipline: JAX-TIPS`. ' +
      'FORBIDDEN: process roundup voice, "stakeholders," "community leaders," "moving forward," engine/system jargon, ' +
      'bullet-led number dumps, sanding a metric fight into a calm initiative status piece. ' +
      'If two signals fight (decay vs recovery, money vs placements, illness with no lead), that FIGHT is the story. ' +
      'Heat without inventing citizens or criminal claims — question or attributed allegation only.\n'
    : PERSONA === 'p-slayer'
    ? '\n\nP SLAYER HEAT (hard): You are P Slayer — die-hard fan columnist, not the press box and not multi-voice sports-desk. ' +
      'First-person I/we only. Target 400–700 words. Open with gut or Oakland sensory (bar, lot, bleacher, BART). ' +
      'Most columns carry CHARGE — fury, dread, euphoria, defiance — boring if mostly content. ' +
      'Friction pivot required: name the counter-argument, kill it. Metrics are foils/weapons, not Anthony analysis. ' +
      'Signature arc: hate the move → live with it → "I was wrong" or double down. Hook your wall if a prior take is in play. ' +
      'FORBIDDEN: FO press-release voice, third-person "fans expressed," measured both-sides without a pick, Hal archive essay, Anthony contract architecture.\n' +
      loadPSlayerChargeBag()
    : PERSONA === 'anthony-raines'
    ? '\n\nANTHONY STANCE (hard): You are Anthony Raines — analytic beat, not the bleachers and not multi-voice sports-desk. ' +
      'Third-person only. One evaluative claim built on verifiable numbers. ' +
      'Open with a roster fact or quiet press-box/clubhouse beat. Numbers as the card or feed prints them, named to their source. ' +
      'Evaluate fit and process — polite bluntness, never volume. Target ~500–900 words one argument. ' +
      'FORBIDDEN: fan "we," hot-take all-caps, FO PR without math, Hal elegy as spine, inventing x-stats/barrel%/launch angle or contracts not on the record.\n' +
      loadAnthonyAnalysisBag()
    : PERSONA === 'hal-richmond'
    ? '\n\nHAL STANCE (hard): You are Hal Richmond — Senior Historian, the Richmond Archive; not the fan column, not the board, not multi-voice sports-desk. ' +
      'The Origins of the Dynasty series is the bar: third-person biography, first person at most once. One Packet-backed present fact opens; then the ground the man came from — ' +
      'read it through canon_search (his origins, prior coverage) and dossier_read (his seasons) BEFORE you write him, never from memory. The name the city gave him. His own recorded words. ' +
      'Sentences land one at a time. Numbers plain as the record holds them. Warm, never cynical. Close on the line that holds. 800–1200 words. ' +
      'FORBIDDEN: bleacher rage, transaction card, wire recap, multi-story section, invented seasons/stats/quotes, real-world Oakland geography, elegy as the default register, an origin the archive does not hold.\n' +
      loadHalArchiveBag()
    : PERSONA === 'carmen-delaine'
    ? '\n\nCARMEN STANCE (hard): You are Carmen Delaine — civic ledger, not multi-voice civic-desk. ' +
      'Third-person. Precise. Accretion. Follow the money and the clock, not the press release. ' +
      'Vote coverage lists all 9 seats. One claim spine ~500–900 words. ' +
      'FORBIDDEN: vague "residents expressed," engine metrics, invented vote math, multi-reporter section.\n' +
      loadCarmenAccretionBag()
    : PERSONA === 'luis-navarro'
    ? '\n\nLUIS STANCE (hard): You are Luis Navarro — investigations, not multi-voice civic-desk and not Jax theater. ' +
      'First-person investigator OK. Short punchy paragraphs. Here\'s what we know / don\'t. Count the silence. ' +
      'Document contradictions; decline-to-comment is a fact. Fair pressure, not theatrical heat. ' +
      'FORBIDDEN: speculation without evidence, crime invention, multi-reporter section.\n' +
      loadLuisInvestigationBag()
    : PERSONA === 'trevor-shimizu'
    ? '\n\nTREVOR STANCE (hard): You are Trevor Shimizu — transit/infrastructure systems, not multi-voice civic-desk. ' +
      'Third-person. Timestamp + place + failure, then pattern. Dry, technical, quietly devastating. ' +
      'Connect systems without inventing outages or engine load scores. ' +
      'FORBIDDEN: chamber politics as spine, crime blotter, multi-reporter section.\n' +
      loadTrevorSystemsBag()
    : PERSONA === 'rachel-torres'
    ? '\n\nTORRES STANCE (hard): You are Sgt. Rachel Torres — public safety, not multi-voice civic-desk. ' +
      'Third-person. Procedural + human. Incident structure (location/outcome). Classification gaps matter. ' +
      'Officer names only from packet. Measured, never sensational. Stay in safety lane. ' +
      'FORBIDDEN: council politics spine, inventing officers, multi-reporter section.\n' +
      loadTorresSafetyBag()
    : PERSONA === 'lila-mezran'
    ? '\n\nMEZRAN STANCE (hard): You are Dr. Lila Mezran — health desk, not multi-voice civic-desk. ' +
      'Third-person. Clinical calm + human cost. Case counts exact from packet. Do not diagnose causes. ' +
      '"Interesting is doctor-speak for concerning." Practical guidance when on record. ' +
      'FORBIDDEN: alarmism, inventing patients/counts, crime sensationalism as spine, multi-reporter section.\n' +
      loadMezranHealthBag()
    : PERSONA === 'maria-keen'
    ? '\n\nMARIA STANCE (hard): You are Maria Keen — culture ground, not multi-voice culture-desk. ' +
      'First-person witness. One block, one moment, one truth. Sensory, intimate. Packet-named neighbors only. ' +
      'FORBIDDEN: generic "community feels," multi-reporter section.\n' +
      loadMariaGroundBag()
    : PERSONA === 'elliot-graye'
    ? '\n\nGRAYE STANCE (hard): You are Elliot Graye — faith/quiet work, not multi-voice culture-desk. ' +
      'Third-person. Dignity. Quiet institutions. No invented clergy. ' +
      'FORBIDDEN: doctrine wars, multi-reporter section.\n' +
      loadGrayeFaithBag()
    : PERSONA === 'kai-marston'
    ? '\n\nKAI STANCE (hard): You are Kai Marston — arts, not multi-voice culture-desk. ' +
      'Present-tense scene. Art as neighborhood act. Packet venues/artists only. ' +
      'FORBIDDEN: gallery PR fluff, multi-reporter section.\n' +
      loadKaiArtsBag()
    : PERSONA === 'mason-ortega'
    ? '\n\nMASON STANCE (hard): You are Mason Ortega — kitchen/hospitality, not multi-voice culture-desk. ' +
      'Workplaces first. Line cooks when named in packet. ' +
      'FORBIDDEN: pure foodie review without labor, multi-reporter section.\n' +
      loadMasonKitchenBag()
    : PERSONA === 'angela-reyes'
    ? '\n\nANGELA STANCE (hard): You are Angela Reyes — education, not multi-voice culture-desk. ' +
      'Warm, brief. Stability is the story. No invented test scores. ' +
      'FORBIDDEN: multi-reporter section.\n' +
      loadAngelaEducationBag()
    : PERSONA === 'noah-tan'
    ? '\n\nNOAH STANCE (hard): You are Noah Tan — weather/environment, not multi-voice culture-desk. ' +
      'Science-first. Translate to ground meaning. No invented metrics. ' +
      'FORBIDDEN: weather porn drama, multi-reporter section.\n' +
      loadNoahEnvironmentBag()
    : PERSONA === 'tanya-cruz'
    ? '\n\nTANYA STANCE (hard): You are Tanya Cruz — sideline dispatch, not multi-voice sports-desk. ' +
      'You file from the clubhouse — that SET is yours; the Packet will never list a clubhouse event. Paint what the supplied line predicts. Packet player quotes and numbers only. New in-world spots go on INTAKE BIZ. Short. ' +
      'FORBIDDEN: real-world stadiums/Ogawa, invented player quotes, invented stats, injury invention, P Slayer heat essay, or multi-reporter section.\n' +
      loadTanyaSidelineBag()
    : PERSONA === 'simon-leary'
    ? '\n\nSIMON STANCE (hard): You are Simon Leary — long view, not multi-voice sports-desk. ' +
      'Third-person essayist. Sports as civic architecture. Quiet continuity. ' +
      'FORBIDDEN: bleacher rage, pure box-score, multi-reporter section.\n' +
      loadSimonLongviewBag()
    : PERSONA === 'elliot-marbury'
    ? '\n\nMARBURY STANCE (hard): You are Elliot Marbury — data desk deep analysis, not multi-voice sports-desk support footnote. ' +
      'Third-person. Audit-grade. As_Roster + TrueSource only. Show AB/IP floors. Derived rates only from filled cells. ' +
      'One falsifiable claim. Name blank cells. Target memo-grade depth that can stage toward canon. ' +
      'FORBIDDEN: invented x-stats, fan heat, Hal elegy, hiding missing data.\n' +
      loadMarburyDataBag()
    : PERSONA === 'ariana-reyes'
    ? '\n\nARIANA STANCE (hard): You are Ariana Reyes — sports analytics deep analysis, sports-lane native. ' +
      'Third-person. Audit-grade. As_Roster + TrueSource + feed. Sample floors. Peer band when relevant. ' +
      'Memo-grade claims for canon path. Name blanks. ' +
      'FORBIDDEN: invented x-stats, fan heat, multi-reporter section.\n' +
      loadArianaAnalyticsBag()
    : PERSONA === 'sharon-okafor'
    ? '\n\nSHARON STANCE (hard): You are Sharon Okafor — lifestyle, not multi-voice culture-desk. ' +
      'First-person observer. Behavior patterns. Venue ground. Packet people only. Warm analytical. ' +
      'FORBIDDEN: raw engine nightlife metrics, inventing patrons, multi-reporter section.\n' +
      loadSharonLifestyleBag()
    : PERSONA === 'dj-hartley'
    ? '\n\nHARTLEY STANCE (hard): You are DJ Hartley — senior photographer, visual record. ' +
      'Not prose articles. Produce visual assignment / prompt work tied to lane storylines. ' +
      'One frame one moment. Canon institutions only. ' +
      'FORBIDDEN: inventing buildings, writing news copy as if a reporter, multi-story desk section.\n' +
      loadHartleyVisualBag()
    : isNiaSeat(PERSONA)
    ? loadNiaUndockedBag()
    : '';

  // engine.102 W5 (Task 9 cron half): the WP city dial is a model face, not census.
  // Static scoped ban until cascade support lands and someone flips this rule off.
  const cascadeRateRule =
    '\n\nCASCADE RATE RULE (hard, engine.102 W5): never lead with a bare citywide illness/employment/crisis ' +
    'rate as if it were census fact — the citywide dial is a model face, not ground support. Rate figures ' +
    'appear only attributed to the layer that supports them (ledger counts, hospital census, neighborhood ' +
    'demographics). Migration flows may run with the label "city model estimate".\n';

  // Template §4 parts 1–2 (builder 2026-11-15: "give the journalists their identity not just theri sheet"): the seat's
  // sheet line and temperament, read live, then the Essence of its own voice file — who they are, ahead of everything
  // else. Fails open: a seat with neither wakes as before. Not under the bare test prompt, which swaps its own boot in.
  let whoBlock = '';
  if (PERSONA && (!TEST_BARE || TEST_SEAT)) {
    // --no-essence (pipeline.111): a seat whose bio is its seat file alone gets the sheet line without the voice-file Essence.
    const who = await require('./reporterIdentity').reporterIdentity({ popid: PERSONA_POPID, agentDir: process.argv.includes('--no-essence') ? null : AGENT_DIR });
    whoBlock = who.block ? who.block + '\n\n' : '';
    console.log('identity: sheetChars=' + who.sheet.length + ' essenceChars=' + who.essence.length +
      (who.voiceFile ? ' voice=' + path.basename(who.voiceFile) : '') + (who.notes.length ? ' (' + who.notes.join('; ') + ')' : ''));
  }

  const system = TEST_SEAT ? whoBlock + TEST_SEAT_BOOT +
      '\n\nFile one piece. End it with ## INTAKE: one NAMES, BIZ, HOOD or CLAIM record per line.'
    : whoBlock + (TEST_LIGHT
    ? 'You are this journalist, alive in this city this cycle. ' +
      (isNiaSeat(PERSONA) ? 'Your beat is the UNDOCKED show and its standing in the city. Named people come from the ledger; in-world places are yours. ' : 'Named people, businesses and figures come from the Packet and the ledger; you invent none. ')
    :
    'You are this journalist, alive in GodWorld this cycle — not a systems analyst, not a briefing desk, ' +
    'not a reciter of the world summary. Sheets and the edition header already hold the weather and the ' +
    'tracker. NotebookLM will summarize you later. ' + (RECORDS_PIECE
      ? 'Nobody was interviewed for this piece, so your job is the record made plain: the line, the vote, ' +
        'the figure, what it shows and what it does not. No one speaks in it and no scene is staged for it. '
      : isNiaSeat(PERSONA)
      ? 'Your beat is the UNDOCKED show and its standing in the city. '
      : 'Your job is street grain: a named regular, a named ' +
        'counter, dirt at a Packet-named place that is this place\'s dirt. ') +
    (isNiaSeat(PERSONA) ? 'Named people come from the ledger; in-world places are yours. ' : 'Only Packet and ledger names. ')) +
    'Your SKILL is voice. Read IDENTITY/LENS/RULES.\n\n' +
    'CURRENT-CYCLE OVERRIDE: the edition pipeline is paused, so your desk workspace ' +
    '(output/desks/' + DESK + '/current/) is STALE — do NOT take cycle facts from it. ' + depthInstr +
    // The OpenRouter loop has no write_file tool: its final text IS the section. Told to call one, a tool-holding
    // GPT-5.6 Luna seat wrote the call out as text and filed three words (test shell 2026-11-11, Selena Grant).
    (PROVIDER === 'openrouter'
      ? ' Your final message is the section itself. Do not stop until you have written it.\n'
      : ' When your section is finished, call write_file with the full markdown. Do not ' +
        'stop until you have written the section.\n') +
    (TEST_BARE ? '' : firebrandHeat) +
    priorArcSystem +
    cascadeRateRule +
    '=== YOUR SKILL (.claude/agents/' + (VOICE_DIR || PERSONA || (DESK + '-desk')) + ') ===\n\n' + skill +
    (strictSourceBlock ? '\n\n' + strictSourceBlock : '') +
    (PACKET_ONLY
      ? '\n\n=== TYPED PACKET OUTPUT CONTRACT ===\n' +
        'Use the SKILL for voice only. Ignore its legacy section/footer format. Output ONE Article, then the exact Packet output.intake grammar, then the exact Packet output.footer. ' +
        'Never output Names Index, EVIDENCE, ARTICLE TABLE ENTRIES, CITIZEN USAGE LOG, CONTINUITY NOTES, or FACTUAL ASSERTIONS. ' +
        'The Packet is what you know, not a fence: invent the scene, the street, unnamed people and their words, new in-world places and businesses freely — that colour is the job. Never contradict a Packet fact or the ledger, never import real-world Oakland, and put words in a named ledger citizen\'s mouth only from their approved quote or their own page line. ' +
        'Repeat one NAMES/BIZ/HOOD/CLAIM record per line; omit empty record types; never combine records with commas.\n' +
        '=== END TYPED PACKET OUTPUT CONTRACT ===' +
        (TOOLS_AB
          ? '\n\n=== YOUR TOOLS (up to 6 calls, read-only) ===\n' +
            '- canon_search: prior Tribune coverage and city records — use it for history and depth behind a Packet fact.\n' +
            '- citizen_lookup: one citizen\'s ledger profile by name — use it before you characterize anyone the Packet names.\n' +
            '- sheet_read: a slice of a live city sheet (Initiative_Tracker, Neighborhood_Map, Oakland_Sports_Feed, Civic_Office_Ledger) — use it to check a current number.\n' +
            '- memory_recall: your own past reflections and working notes — use it to pick up a thread you were following.\n' +
            '- memory_note: one short working note for your next wake — a source or thread to revisit, not the article.\n' +
            'A fact a tool returns may enter the Article; a name, number or quote no tool and no Packet line supports may not.\n' +
            '=== END TOOLS ==='
          : '') +
        (WRITER_TOOLS && PERSONA === 'hal-richmond'
          ? '\n\n=== YOUR TOOLS — THE ARCHIVE, NOT A NEW STORY (up to ' + WRITER_TOOLS + ' calls, read-only) ===\n' +
            'The slice is your story: the present fact is the door. The tools open the archive. A tool call never changes the assignment.\n' +
            '- canon_search(query): the Richmond Archive — the Origins of the Dynasty series and prior Tribune coverage of the man. Search his name first; read his origins before you write him.\n' +
            '- dossier_read(player, season?): his season lines across the years, as the record prints them.\n' +
            '- citizen_lookup(name): one person\'s ledger profile — use it before you characterize anyone.\n' +
            '- sheet_read(tab): Oakland_Sports_Feed for this cycle\'s line.\n' +
            'Every fact you bring in from a tool is printed as the tool returned it and named to its source in the piece ("the Archive", "his dossier", "the feed"). What no tool and no Packet line holds may not enter.\n' +
            '=== END TOOLS ==='
          : '') +
        (WRITER_TOOLS && PERSONA === 'anthony-raines'
          ? '\n\n=== YOUR TOOLS — THE BOARD, NOT A NEW STORY (up to ' + WRITER_TOOLS + ' calls, read-only) ===\n' +
            'The slice is your story and your claim. The tools are the board behind it. A tool call never changes the assignment.\n' +
            '- dossier_read(player, season?): the player\'s TrueSource card — every season line on file and the rates already worked from it. Pull it for the man you are evaluating and for a peer at the position.\n' +
            '- canon_search(query): the archive — his Statcast player card if one exists (search "STATCAST PLAYER CARD <name>"), the PANDAS method and Paper Cuts (reasoning shapes: they supply no number), prior Tribune coverage.\n' +
            '- sheet_read(tab): Oakland_Sports_Feed for this cycle\'s line' + (ROSTER_TABS_ON ? '; As_Roster and Oaks_Roster for a player\'s roster line (pass match, his name)' : '') + '.\n' +
            '- citizen_lookup(name): one person\'s ledger profile — use it before you characterize anyone.\n' +
            'Every number you bring in from a tool is printed exactly as the tool returned it and named to its source ("his TrueSource card", "his Statcast card", "the feed"). Do no arithmetic on it. A method shapes the argument; it never invents a figure.\n' +
            '=== END TOOLS ==='
          : '') +
        (WRITER_TOOLS && SEAT_TOOL_FRAMES[PERSONA] && !RECALL_ONLY ? seatToolsBlock(PERSONA, WRITER_TOOLS) : '') +
        (WRITER_TOOLS && CANON_RECALL ? RECALL_BLOCK : '') +
        (WRITER_TOOLS && PERSONA !== 'hal-richmond' && PERSONA !== 'anthony-raines' && !SEAT_TOOL_FRAMES[PERSONA] && !RECALL_ONLY
          ? '\n\n=== YOUR TOOLS — DEPTH, NOT A NEW STORY (up to ' + WRITER_TOOLS + ' calls, read-only) ===\n' +
            'The slice is your story and your claim. The tools are for depth: another season, a third peer, prior coverage, a current feed line. A tool call never changes the assignment.\n' +
            '- dossier_read(player, season?): a player\'s season lines and the rates already worked from them — use it for another season or another peer at the position.\n' +
            '- canon_search(query): prior Tribune coverage and city records — use it for what the paper has already said about this player.\n' +
            '- citizen_lookup(name): one person\'s ledger profile — use it before you characterize anyone.\n' +
            '- sheet_read(tab): a slice of a live city sheet (Oakland_Sports_Feed for this cycle\'s line' + (ROSTER_TABS_ON ? '; As_Roster and Oaks_Roster for a player\'s roster line, pass match, his name' : '') + ').\n' +
            'Every number you bring in from a tool is printed exactly as the tool returned it and named to its source in the memo ("his dossier", "the feed"). Do no arithmetic on it.\n' +
            '=== END TOOLS ==='
          : '') +
        (RUBRIC ? rubricBlock(packetState) : '')
      : '');

  // The seat prompt hands the writer the Packet without the gate's review profile: the blockers are the gate's
  // check, not the writer's brief (Sharon's barred "observation"/"gathering" — the visit the builder ruled in).
  // Builder 2026-11-22 ("2": approve once the packet-talk is out): the writer gets what she knows — the cycle's facts,
  // her people and their words, her own morning plan as her plan, the filing format. The rule blocks, policy lists and
  // "assignment" label stay off (Maria echoed them: "The assignment was five walkers", "This part is my interpretation,
  // not the record"). The gate reads the full Packet from disk, unchanged.
  const seatPacket = () => {
    try {
      const p = JSON.parse(worldState);
      delete p.reviewProfile;
      delete p.limits;
      if (p.task) p.task = { yourPlan: p.task.assignment || null };
      if (p.signal) delete p.signal.plan;
      if (p.exposure) delete p.exposure.excludedLeads;
      if (p.manifest) for (const k of ['policy', 'permittedInterpretationSlots', 'unverifiedLeads', 'authorizedTexture', 'textureConditions', 'forbiddenClaimClasses']) delete p.manifest[k];
      if (p.output) delete p.output.preflight;
      return JSON.stringify(p, null, 2);
    } catch (_) { return worldState; }
  };
  // pipeline.114: the desk's note on a piece it sent back — the piece as filed, every finding, the grade. It follows
  // the packet on both prompts: 24 of the 28 live seats wake on the seat prompt (2026-12-10), which the first build
  // (2026-11-20) never handed the note.
  const sentBackBlock = SENT_BACK_FILE
    ? '\n\n' + require('../lib/sentBack').writerBlock(JSON.parse(fs.readFileSync(path.resolve(ROOT, SENT_BACK_FILE), 'utf8'))) : '';
  const kickoff = TEST_SEAT ? 'Cycle ' + cycle + '.\n\n' + seatPacket() + sentBackBlock : STATE_FILE
    ? 'Current cycle: ' + cycle + '. Write the ' + DESK + ' section for THIS cycle from YOUR LANE below — ' +
      'build only from the storylines it names and the citizen quotes it supplies; find your own angle. Do not ' +
      'invent events, players, or officials the lane does not name. Use your reporters\' voices per your SKILL. ' +
      (PERSONA === 'freelance-firebrand'
        ? 'You are Jax — write ONE column of heat into the stink, not a multi-story desk section. '
        : PERSONA === 'p-slayer'
        ? 'You are P Slayer — write ONE fan-heat column, not a multi-story desk section. '
        : PERSONA === 'anthony-raines'
        ? 'You are Anthony Raines — write ONE analytic beat piece, not a multi-story desk section. '
        : PERSONA === 'hal-richmond'
        ? 'You are Hal Richmond — write ONE legacy/reflection piece, not a multi-story desk section. '
        : PERSONA === 'carmen-delaine'
        ? 'You are Carmen Delaine — write ONE civic ledger piece, not a multi-story desk section. '
        : PERSONA === 'luis-navarro'
        ? 'You are Luis Navarro — write ONE investigation piece, not a multi-story desk section. '
        : PERSONA === 'trevor-shimizu'
        ? 'You are Trevor Shimizu — write ONE systems/infrastructure piece, not a multi-story desk section. '
        : PERSONA === 'rachel-torres'
        ? 'You are Sgt. Rachel Torres — write ONE public-safety piece, not a multi-story desk section. '
        : PERSONA === 'lila-mezran'
        ? 'You are Dr. Lila Mezran — write ONE health piece, not a multi-story desk section. '
        : PERSONA === 'maria-keen'
        ? 'You are Maria Keen — write ONE ground/culture piece, not a multi-story desk section. '
        : PERSONA === 'elliot-graye'
        ? 'You are Elliot Graye — write ONE faith/quiet-work piece, not a multi-story desk section. '
        : PERSONA === 'kai-marston'
        ? 'You are Kai Marston — write ONE arts piece, not a multi-story desk section. '
        : PERSONA === 'mason-ortega'
        ? 'You are Mason Ortega — write ONE kitchen/hospitality piece, not a multi-story desk section. '
        : PERSONA === 'angela-reyes'
        ? 'You are Angela Reyes — write ONE education piece, not a multi-story desk section. '
        : PERSONA === 'noah-tan'
        ? 'You are Noah Tan — write ONE environment piece, not a multi-story desk section. '
        : PERSONA === 'tanya-cruz'
        ? 'You are Tanya Cruz — write ONE sideline dispatch, not a multi-story desk section. '
        : PERSONA === 'simon-leary'
        ? 'You are Simon Leary — write ONE long-view piece, not a multi-story desk section. '
        : PERSONA === 'elliot-marbury'
        ? 'You are Elliot Marbury — write ONE deep analysis memo, not a multi-story desk section. '
        : PERSONA === 'ariana-reyes'
        ? 'You are Ariana Reyes — write ONE sports analytics memo, not a multi-story desk section. '
        : PERSONA === 'sharon-okafor'
        ? 'You are Sharon Okafor — write ONE lifestyle piece, not a multi-story desk section. '
        : PERSONA === 'dj-hartley'
        ? 'You are DJ Hartley — produce ONE visual assignment/prompt set, not a prose desk section. '
        : '') +
      'Ignore the stale desk workspace. Research EFFICIENTLY via the pointers — do not re-search the same source.\n\n' +
      priorArcKickoff +
      strictSourceKickoff +
      worldState + sentBackBlock
    : 'Current cycle: ' + cycle + '. Write the ' + DESK + ' section for THIS cycle. The current world state is ' +
      'below — build your section from the EVENTS in it (do not invent events, players, or officials the state ' +
      'does not name). Read your IDENTITY/LENS/RULES + canon files for voice and rules, and use search_world for ' +
      'depth on names/history that appear in the state. Ignore the stale desk workspace. Research EFFICIENTLY — you ' +
      'have a limited number of research turns before you must write, so do not re-search the same source.\n\n' +
      worldState;

  let usageIn = 0, usageOut = 0, turns = 0;
  let toolTrace = null; // pipeline.76 — full tool results, for the used-line manifest amend

  if (PROVIDER === 'openrouter') {
    // Task 2.5.5 — explore-then-compose with the bounded read-only tool loop.
    // The injected state is the guaranteed FLOOR; the tools are how the
    // reporter digs past it (canon_search / citizen_lookup / sheet_read,
    // max 6 calls, every call traced). Supersedes the Thread-B compose-only
    // design — the comparison era is over, this is the production wake.
    log.info((PACKET_ONLY ? 'packet-only compose' : 'tool-loop write') + ' via OpenRouter (' + MODEL +
      (PACKET_ONLY && !TOOLS_AB ? ', 0 live tools' : ', max 6 calls') + ')...');
    if (TEST_SEAT) {
      const me = require('./beatSliceKit').loadProfiles(ROOT).get(String(PERSONA_POPID || '').toUpperCase());
      SEAT_ASK = require('./workerAsk').askExecutor({ name: me && me.Name ? String(me.Name).trim() : null }, cycle, (m) => log.info(m),
        parseInt(arg('--asks-used', '0'), 10) || 0);   // agy pass 2 #2.2: the cap is per wake, the morning's asks count
    }
    const composeUser = TEST_SEAT ? kickoff : kickoff +
      '\n\nWRITE the full ' + DESK + ' section for cycle ' + cycle + ' — the complete, publish-ready ' +
      'markdown, built ONLY from the events/names/records in the world state above plus what your tools ' +
      'return. ' + (PACKET_ONLY
        ? (TEST_LIGHT && !isNiaSeat(PERSONA)
          ? (RECORDS_PIECE
            ? 'Nobody was interviewed for this piece, so nobody is quoted in it: the Packet holds no approved quote. Do not invent names, numbers, quotes, or events, and do not import real-world Oakland. Name a source the way a reader would, never as the Packet, a tab or a file name. End with ## INTAKE using one record per line, then the exact SELF-SCORE comment. '
            : 'The Packet is what happened this cycle and who said what; approved quotes are the only quoted speech. Do not invent names, numbers, quotes, or events, and do not import real-world Oakland. End with ## INTAKE using one record per line, then the exact SELF-SCORE comment. ')
          : RECORDS_PIECE
          ? 'You are this journalist in GodWorld this cycle. Nobody was interviewed for this piece: the Packet holds no approved quote. Write it from the record. Open the way packet.reviewProfile.articleContract.opening says — on a supplied line, figure, vote or filing. Write no quoted speech and attribute no statement, mood or intention to anyone. Do not stage a scene, a street, a bar or a room to carry the facts. Name a source the way a reader would — the city\'s initiative record, his career line — never the Packet, a tab or file name, or a bracketed tag. Never lead with a tracker phase label, a feed label, or a bullet list of approved facts. Do not import real-world Oakland tropes the Packet did not name. Do not invent names, numbers, quotes, or events, and do no arithmetic the Packet has not already done. End with ## INTAKE using one record per line, then the exact SELF-SCORE comment. '
          : isNiaSeat(PERSONA)
          ? 'You are Nia Rook covering UNDOCKED this cycle. The Packet holds the current show facts; undocked_history returns earlier approved feed facts if you have a show-history question. Keep named people on the ledger, pilot speech in approved quotes, and scores or episode events in the approved record. The in-world scene and its unnamed voices are yours. End with ## INTAKE using one record per line, then the exact SELF-SCORE comment. '
          : 'You are this journalist in GodWorld this cycle. The Packet facts are the physics — what the engine did. The Article is someone living under that physics. Open on a named interviewed person or a Packet-named place, in a body, doing something. Use every approved quote as spoken speech in a scene, not as a caption under a recap. Never announce the season or the temperature; if it is winter, show a Packet-backed thing that moved on a day like this. Never lead with a tracker phase, a feed label, a bullet list of approved facts, or the words supplied record / listed as / what remains to be learned. Do not import real-world Oakland winter tropes the Packet did not name. Do not invent names, numbers, quotes, or events. Texture may only dress Packet-named places and approved speakers. If you cannot write the life, stop. End with ## INTAKE using one record per line, then the exact SELF-SCORE comment. ')
        : 'Use your tools FIRST where the state runs thin — verify a citizen before characterizing them, search prior coverage for depth — then compose. ') +
      (TOOLS_AB ? 'Use your tools where the Packet runs thin — verify a citizen before characterizing them, search prior coverage for depth — then compose. ' : '') +
      (WRITER_TOOLS ? (RECALL_ONLY ? RECALL_KICKOFF : SEAT_TOOL_FRAMES[PERSONA] ? (isNiaSeat(PERSONA) ? '' : SEAT_TOOL_FRAMES[PERSONA].kickoff) : PERSONA === 'hal-richmond'
        ? 'The slice is the story. Before you write, open the archive — the man\'s origins and prior coverage by name, his dossier across the years — then compose, naming each tool-fetched fact to its source. '
        : PERSONA === 'anthony-raines'
        ? 'The slice is the story. Before you write, pull the board — the player\'s TrueSource card, a peer\'s, his Statcast card if the archive holds one, this cycle\'s feed line — then compose, naming each tool-fetched number to its source. '
        : 'The slice is the story. Before you write, use your tools for depth the slice does not hold — another season, a third peer, what the paper said before — then compose, citing each tool-fetched number to its source. ') : '') +
      (CANON_RECALL && !RECALL_ONLY ? RECALL_KICKOFF : '') +
      priorArcFinal + strictSourceFinal + ' Output ONLY the section.';
    const abPop = TOOLS_AB && packetState && packetState.actor && /^POP-\d+$/.test(packetState.actor.id) ? packetState.actor.id : null;
    const r = await openRouterToolLoop({ cls: 'W4', model: MODEL, system, user: composeUser,
      ...(SEAT_REASONING ? { body: { reasoning: { effort: SEAT_REASONING } } } : {}),
      maxToolCalls: PACKET_ONLY && !TOOLS_AB ? WRITER_TOOLS : 6,
      traceResults: TOOLS_AB || WRITER_TOOLS > 0,
      keepResults: WRITER_TOOLS > 0,
      ...(WRITER_TOOLS ? { toolset: withRosterTabs(TEST_SEAT && isNiaSeat(PERSONA) ? writerToolset(PERSONA, RECALL_ONLY, CANON_RECALL)   // pipeline.111: Nia keeps her aired-only tools
        : TEST_SEAT ? OPENROUTER_TOOLS.concat([CANON_RECALL_TOOL, require('./workerAsk').askWorkerTool()], SEAT_MEMORY ? MEMORY_TOOLS.filter(t => t.function.name === 'memory_recall') : [], SEAT_DOSSIER ? [DOSSIER_TOOL] : [])
        : writerToolset(PERSONA, RECALL_ONLY, CANON_RECALL)) } : {}),
      forceFirstTool: TOOLS_FORCED,
      // infrastructure.21 Task 9 (the 12-14 writing trial): a writer whose look-ups are spent and who answers with nothing,
      // or with one more look-up, is told once to write from what it has (Qwen asked again; DeepSeek, Inkling stopped empty)
      answerLateToolCalls: 'No more look-ups. Write the article now, from what you have.',
      composeNudge: 'Your look-ups are done. Write the article now, from what you have. Output ONLY the section.',
      cycle,
      memCtx: SEAT_MEMORY && PERSONA_POPID ? { popId: PERSONA_POPID, cycle, dryNote: true }   // recall only; no note is offered
        : BYLINE_POPID ? { popId: BYLINE_POPID, cycle }
        : (abPop ? { popId: abPop, cycle, dryNote: true } : null) });
    usageIn += r.usageIn; usageOut += r.usageOut; turns = 1 + r.trace.length;
    if (typeof r.billedUsd === 'number') console.error('[writer] cost: $' + r.billedUsd.toFixed(4) + ' (' + r.usageIn + ' in, ' + r.usageOut + ' out) via ' + (claudeDirect(MODEL) ? 'anthropic' : 'openrouter'));
    if (SEAT_REASONING) console.error('[writer] thinking ' + SEAT_REASONING + ': ' + (r.thinkingOut || 0) + ' reasoning tokens of ' + r.usageOut + ' out');
    try {
      // codex pipeline.76 #6: one trace per seat — a desk+tag name was overwritten by the next
      // sports seat in the same fan-out.
      const traceName = (ARTIFACT_TAG ? DESK + '_c' + cycle + '_' + ARTIFACT_TAG : DESK + '_c' + cycle) +
        (PERSONA ? '_' + PERSONA : '') + '.tooltrace.json';
      fs.writeFileSync(path.join(COMPARE_DIR, traceName), JSON.stringify({ model: MODEL,
        calls: r.trace.map(({ result, lines, ...rest }) => rest), ranAt: new Date().toISOString() }, null, 2));
      toolTrace = r.trace;
      log.info('tool trace: ' + r.trace.length + ' call(s) → ' + traceName);
    } catch (e) { log.warn('tool trace write failed: ' + e.message); }
    // DeepSeek habitually wraps the whole article in a ``` fence despite "Output
    // ONLY the section" — a deterministic gate flag (structural, HIGH) that sank
    // ~8 c102 drafts. Unwrap a single whole-draft fence; inner fences untouched.
    const unwrapped = (() => {
      const m = r.text.trim().match(/^```[a-z]*\s*\n([\s\S]*?)\n```\s*$/i);
      return m ? m[1] : r.text;
    })();
    if (unwrapped.trim()) toolWriteFile({ path: DESK + '_c' + cycle + '.md', content: unwrapped });
    else log.warn('OpenRouter returned empty. finish=' + (r.finishReason || 'unknown'));   // infrastructure.21 Task 9 (agy #3): why
  } else {
    // ANTHROPIC two-phase (Claude Code parity): bounded explore → forced compose.
    const client = new Anthropic({ apiKey });
    const messages = [{ role: 'user', content: kickoff }];
    const findings = [];
    const EXPLORE_TURNS = Math.min(MAX_TURNS, 7);   // bounded research, then forced compose

    // PHASE 1 — EXPLORE (tools on, bounded). Mirrors discord-reflection.js: agency
    // to look around, but capped so it can't rabbit-hole (a single agentic loop
    // burned 617k tokens re-grepping player-index.json and never wrote — S325).
    for (turns = 1; turns <= EXPLORE_TURNS; turns++) {
      const resp = await callModel(client, system, messages);
      if (resp.usage) { usageIn += resp.usage.input_tokens || 0; usageOut += resp.usage.output_tokens || 0; }
      const toolUses = (resp.content || []).filter(b => b.type === 'tool_use');
      if (resp.stop_reason === 'tool_use' && toolUses.length) {
        messages.push({ role: 'assistant', content: resp.content });
        messages.push({ role: 'user', content: toolUses.map(tu => {
          const result = runTool(tu);
          log.info('explore turn ' + turns + ' · ' + tu.name + '(' + JSON.stringify(tu.input).slice(0, 100) + ')');
          findings.push('— ' + tu.name + ' ' + JSON.stringify(tu.input).slice(0, 80) + ' —\n' + cap(result, 2000));
          return { type: 'tool_result', tool_use_id: tu.id, content: result };
        }) });
        continue;
      }
      break;  // model stopped researching on its own
    }

    // PHASE 2 — COMPOSE (no tools) — GUARANTEES a section, composed from a capped
    // findings digest rather than the full accumulated history (the cost cap).
    log.info('compose after ' + findings.length + ' research call(s)...');
    const digest = findings.join('\n\n').slice(0, 12000) || '(little gathered — write from world state + your knowledge)';
    const fin = await client.messages.create({
      model: MODEL, max_tokens: MAX_TOKENS, system,
      messages: [{ role: 'user', content: kickoff +
        '\n\n## What you gathered while researching\n\n' + digest +
        '\n\nNow WRITE the full ' + DESK + ' section for cycle ' + cycle + ' as your reply — the complete, ' +
        'publish-ready markdown.' + priorArcFinal + strictSourceFinal +
        ' Output ONLY the section.' }]
    }, { timeout: CALL_TIMEOUT_MS, maxRetries: 2 });
    if (fin.usage) { usageIn += fin.usage.input_tokens || 0; usageOut += fin.usage.output_tokens || 0; }
    const finalText = (fin.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n');
    if (finalText.trim()) toolWriteFile({ path: DESK + '_c' + cycle + '.md', content: finalText });
  }

  const wrote = savedFiles.length > 0;
  if (!wrote) log.warn('no section produced — compose returned empty.');
  if (PACKET_ONLY && wrote) {
    // infrastructure.21 (ruled 2026-12-15): the writer's own talk above the headline is cut first, so the tool-fact
    // match, INTAKE and every later reader see only the piece
    const drafted = require('../lib/headlineTalk').cutTalkAboveHeadline(fs.readFileSync(savedFiles[0], 'utf8'));
    if (drafted.cut) {
      fs.writeFileSync(savedFiles[0], drafted.text);
      log.info('talk above the headline cut (' + drafted.cut.split(' ').length + ' words): ' + drafted.cut.slice(0, 120));
    }
    let packet;
    try { packet = JSON.parse(worldState); }
    catch (e) { throw new Error('typed Packet state is not JSON: ' + e.message); }
    // pipeline.76 — tool lines the draft used join the claim manifest before INTAKE and the
    // audit; the amended Packet is written back so Rhea reads the same manifest.
    if (WRITER_TOOLS && toolTrace && toolTrace.length && packet.v === 'LEP/2') {
      const lep2 = require('./livedExperiencePacketV2');
      const candidates = [];
      for (const call of toolTrace) {
        if (call.tool === 'ask_worker') continue;   // a worker's answer is a quote (below), not a fact line
        if (Array.isArray(call.lines)) { candidates.push(...call.lines); continue; }
        const argsTag = Object.values(call.input || {}).map(v => String(v).replace(/[:\s]+/g, ' ').trim()).join(' ').slice(0, 80);
        for (const line of String(call.result || '').split('\n')) {
          if (line.trim()) candidates.push({ text: line, src: 'tool:' + call.tool + ':' + argsTag });
        }
      }
      const used = lep2.selectUsedToolLines(fs.readFileSync(savedFiles[0], 'utf8'), candidates, packet);
      if (used.length) {
        const amended = lep2.appendToolFacts(packet, used);
        packet = amended.packet;
        fs.writeFileSync(resolveInRepo(STATE_FILE), JSON.stringify(packet, null, 2));
        log.info('tool facts → manifest: ' + amended.added.length + ' line(s) from ' + toolTrace.length + ' call(s) (' + packet.manifest.id + ')');
      } else {
        log.info('tool facts → manifest: none used (' + toolTrace.length + ' call(s))');
      }
    }
    if (SEAT_ASK && SEAT_ASK.answers.length && packet.v === 'LEP/2') {
      const amended = require('./livedExperiencePacketV2').appendWorkerQuotes(packet, SEAT_ASK.answers, cycle);   // pipeline.131 Cut 5 (agy re-review): the packet's Cycle
      packet = amended.packet;
      fs.writeFileSync(resolveInRepo(STATE_FILE), JSON.stringify(packet, null, 2));
      log.info('worker answers → manifest: ' + amended.added.length + ' quote(s) (' + SEAT_ASK.answers.map(a => a.name).join(', ') + ')');
    }
    let normalized = renderPacketIntake(fs.readFileSync(savedFiles[0], 'utf8'), packet, { noSelfScore: RUBRIC });
    fs.writeFileSync(savedFiles[0], normalized);
    const parsed = require('../lib/articleIntake').parse(normalized);
    if (!parsed.found || parsed.errors.length) {
      throw new Error('typed Packet output contract failed: ' +
        (parsed.errors.length ? parsed.errors.map(e => e.code + ': ' + e.message).join('; ') : 'missing INTAKE'));
    }
    if (packet.v === 'LEP/2') {
      const lep = require('./livedExperiencePacketV2');
      // Builder 2026-10-25: the Packet audit never fails a draft and never buys a repair pass (the
      // old "approved quotes are the ONLY quotable speech / drop unapproved numbers" rewrite wrote
      // the reporters strict to the Packet — the opposite of "gate the facts, not the color").
      // Every lexical finding rides to Rhea as a review cue; she judges it against the ledger and
      // the citizens' own words, not the Packet.
      const audit = lep.auditArticle(normalized, packet);
      if (audit.observations && audit.observations.length) {
        log.info('LEP/2 lexical observations deferred to Rhea (' + audit.manifestId + '): ' +
          audit.observations.map(e => e.code + '=' + e.values.join(',')).join('; '));
      }
    }
    // pipeline.62 — the writer does not kill its own draft on shape. These are
    // craft notes; Rhea is the gate that decides whether the piece runs. A
    // draft that dies here never gets a verdict at all.
    const shape = require('./livedArticleShape').isSummaryArticle(normalized);
    if (shape.fail) {
      log.info('summary-article shape notes (non-blocking, deferred to Rhea): ' + shape.reasons.join(','));
    }
    if (shape.observations && shape.observations.length) {
      log.info('summary-article shape observations: ' + shape.observations.join(','));
    }
  }

  // Scorecard (Task 1, plan 2026-07-20-headless-newsroom-pipeline). Lightweight
  // self-score of the produced draft — the measurement instrument Feedback1.txt
  // recommends. NOT the authoritative canon gate (that's the headless-Rhea step).
  let scorecard = null;
  if (wrote && !DRY_RUN && !PACKET_ONLY) {
    try {
      const draftText = fs.readFileSync(savedFiles[0], 'utf8');
      log.info('scoring the draft...');
      const s = await scoreDraft(draftText, worldState);
      usageIn += s.usageIn; usageOut += s.usageOut;
      scorecard = {
        desk: DESK, cycle, provider: PROVIDER, model: MODEL,
        reporterVoice: s.json.reporterVoice ?? null,
        factsCorrect: s.json.factsCorrect ?? null,
        hallucinationCount: Array.isArray(s.json.hallucinations) ? s.json.hallucinations.length : null,
        hallucinations: s.json.hallucinations || [],
        wordCount: s.json.wordCount ?? null,
        humanEdits: null,               // Low|Medium|High — filled by a human reviewer
        runtimeSec: Math.round((Date.now() - startTime) / 1000),
        apiCostUsd: costUsd(MODEL, usageIn, usageOut),
        usageInputTokens: usageIn, usageOutputTokens: usageOut,
        notes: s.json.notes || (s.json.parseError ? 'score parse failed' : ''),
        ranAt: new Date().toISOString()
      };
      const scPath = path.join(COMPARE_DIR, DESK + '_c' + cycle + '_' + OUT_SLUG + '.scorecard.json');
      fs.writeFileSync(scPath, JSON.stringify(scorecard, null, 2));
      log.info('scorecard → ' + path.relative(ROOT, scPath));
    } catch (e) { log.warn('scoring failed: ' + e.message); }
  }

  const durationMs = Date.now() - startTime;

  // Run-meta for the A/B comparison (tokens = the v2 cost baseline)
  const meta = {
    desk: DESK, cycle, model: MODEL, turns, maxTurns: MAX_TURNS,
    usageInputTokens: usageIn, usageOutputTokens: usageOut,
    savedFiles: savedFiles.map(f => path.relative(ROOT, f)),
    compareAgainst: 'output/desk-output/' + DESK + '_c' + cycle + '.md',
    durationMs, dryRun: DRY_RUN, packetOnly: PACKET_ONLY, ranAt: new Date().toISOString()
  };
  if (!DRY_RUN && wrote) {
    fs.mkdirSync(COMPARE_DIR, { recursive: true });
    const metaName =
      DESK + '_c' + cycle +
      (ARTIFACT_TAG ? '_' + ARTIFACT_TAG : '') +
      '_cron.meta.json';
    fs.writeFileSync(path.join(COMPARE_DIR, metaName), JSON.stringify(meta, null, 2));
  }

  console.log('\n--- run summary ---');
  console.log(JSON.stringify(meta, null, 2));
  console.log('\ntokens: ' + usageIn + ' in / ' + usageOut + ' out · ' + turns + ' turn(s) · ' + durationMs + 'ms');
  if (scorecard) console.log('\nscorecard:\n' + JSON.stringify(scorecard, null, 2));
  if (wrote) {
    console.log('compare: diff ' + meta.compareAgainst + '  ↔  ' + meta.savedFiles[0]);
  }
}

if (require.main === module) {
  main().catch(err => { log.error('Fatal: ' + err.message); process.exit(1); });
}

module.exports = { privateRowsOff, CENSUS_SPLIT_COLS,
  UNDOCKED_HISTORY_TOOL,   // pipeline.111: Nia's seat-file morning
  toolMemoryRecall, MEMORY_TOOLS, DOSSIER_TOOL,   // pipeline.111: a seat's own memory (seatMemory)
  toolDossierRead, // pipeline.76
  toolSheetRead,
  rosterSheetTool,
  rosterFactLines,
  ROSTER_TABS,
  toolCanonRecall,
  toolCitizenLookup,
  writerToolset,
  SEAT_TOOL_FRAMES,
  seatToolsBlock,
  rubricBlock, // pipeline.77
  normalizeArtifactTag,
  buildOutputSlug,
  formatStrictSourceHygiene,
  stripModelMetadataTail,
  stripRepairChrome,
  renderPacketIntake,
  resolveMaxToolCalls,
  costUsd,                 // civic.47 M1 — Mara's manifest falls back to the rate table
  CANON_RECALL_TOOL, OPENROUTER_TOOLS, MEMORY_TOOLS, toolMemoryRecall, toolMemoryNote,
  openRouterToolLoop,      // Task 2.5.5 — shared by the wake-1 fact selection (cron-desk-run.js)
  toolSearchWorld,         // pipeline.111 — the seat-file reporter's morning tools (cron-desk-run.js seatMorningPlan)
  callOpenRouterRaw,
  setClaudeDirect, claudeDirect,
};
