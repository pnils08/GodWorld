#!/usr/bin/env node
/**
 * Headless Rhea Canon/Fact Gate — scripts/cron-rhea-gate.js
 *
 * Task 2 of docs/plans/2026-07-20-headless-newsroom-pipeline.md. The independent
 * canon gate for the headless newsroom: it verifies a writer-worker draft against
 * the current world state + canon and returns a pass/flags verdict.
 *
 * SURFACE (S325 decision): this runs at the CLAUDE CODE HEADLESS level (`claude -p`),
 * NOT as a raw-API loop like cron-desk-writer.js. Canon verification is tool-heavy
 * (Read/Grep + GodWorld MCP + dashboard) and Claude Code's harness does tools
 * reliably; raw-API loops rabbit-hole. The wrapper invokes the EXISTING
 * `.claude/agents/rhea-morgan` reviewer (she reads her own RULES at runtime), so
 * this file is glue, not a re-implementation of Rhea.
 *
 * WHY an independent gate: the writer's own scorecard self-score is lenient
 * (DeepSeek graded itself "0 hallucinations" despite a "78 OVR" leak — S325). The
 * fact/canon check must be a model that did NOT write the draft.
 *
 * Usage:
 *   node scripts/cron-rhea-gate.js --draft output/cron-compare/sports_c101_deepseek-deepseek-chat.md
 *   node scripts/cron-rhea-gate.js --draft <path> --cycle 101 --model sonnet
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const {
  normalizePriorArcRequirement,
  formatReviewerEvidence,
} = require('./priorArcRequirement');
const { relevantFaithCanonCorrections } = require('./faithCanonForward');

const ROOT = path.join(__dirname, '..');
const COMPARE_DIR = process.env.GODWORLD_TEST_COMPARE_DIR || path.join(ROOT, 'output', 'cron-compare'); // test shell: scripts/testReporterWrite.sh
const CLAUDE_BIN = process.env.CLAUDE_BIN || 'claude';

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const DRAFT = arg('--draft', null);
const MODEL = arg('--model', 'sonnet');          // authoritative gate → Sonnet (Haiku tunable later, per source-search precedent)
const CYCLE_ARG = arg('--cycle', null);
const TIMEOUT_MS = parseInt(arg('--timeout', '420000'), 10);
// --backend=api (2026-07-25, Mike): run the gate as ONE raw OpenRouter call with
// all context injected, instead of the claude -p tool harness. Viable because
// the two heavy checks are now deterministic pre-checks (canon-name-check +
// engine-verbiage scan below); the model only judges over injected ground
// truth. S325 INDEPENDENCE RULE still applies: the gate model's family must
// differ from the WRITER's (DeepSeek) — default gemini, NEVER deepseek.
const BACKEND = arg('--backend', 'claude');      // 'claude' | 'api'
const API_MODEL = arg('--api-model', 'google/gemini-3.7-flash');
// Evaluation-only verified historical evidence. Default gate behavior is
// unchanged when absent.
const EVIDENCE_FILE = arg('--evidence-file', null);
// Task 2.5.3 (S347): wake-1 validated canon research — facts whose refs were
// deterministically resolved into published editions/current summary. Passed
// by cron-desk-run as the angle artifact path; injected as verified PRIOR
// coverage so the gate stops flagging cited history as a current-cycle
// contradiction (first live run: both flags on a tool-loop draft were
// prior-edition facts the draft correctly cited as history).
const CANON_FACTS_FILE = arg('--canon-facts', null);
// pipeline.45 Phase 1 Task 3: wake-2 packet artifact (real citizenVoice quotes).
// When present, every INTAKE quoted-source must name someone in packet.quotes —
// a quoted-source with no packet backing is the invented-source class. Passed
// by cron-desk-run; absent on manual gate runs → backing check is skipped.
const PACKET_FILE = arg('--packet', null);
// ADR-0017: the writer's package profile and exact Wake-3 Packet let Rhea
// distinguish persona-authorized street texture from load-bearing canon claims.
const PERSONA = arg('--persona', null);
const ARTICLE_PACKET_FILE = arg('--article-packet', null);
// pipeline.77 — the reward-loop group: score the draft's SHAPE against its seat's contract in a
// separate call. Rhea's sourcing verdict is untouched (truth stays on the deterministic checks and
// her canon review); this scores only opening, closing, purpose and length.
const CONTRACT_SCORE = process.argv.includes('--contract-score');
// pipeline.77: a draft the runner blocked before Rhea (contamination, assignment swap) is still
// graded for shape — score only, to <base>.contract.json; no verdict is written or changed.
const CONTRACT_ONLY = process.argv.includes('--contract-only');
const CONTRACT_TIMEOUT_MS = 120000;

const log = {
  info: (...a) => console.log('[INFO]', new Date().toISOString(), ...a),
  warn: (...a) => console.warn('[WARN]', new Date().toISOString(), ...a),
  error: (...a) => console.error('[ERROR]', new Date().toISOString(), ...a)
};

// engine.81 (S336): delegates to lib/getCurrentCycle — ONE cycle source with
// the base_context divergence guard. noArgv: this cron parses its own flags.
const getCurrentCycle = require('../lib/getCurrentCycle');
function detectCycle() {
  const c = getCurrentCycle({ soft: true, noArgv: true });
  return c === null ? 'current' : String(c);
}

function buildPrompt(cycle, draftRel, worldRel, nameCheck, evidenceRel, reviewContext) {
  const pre = nameCheck ? [
    'DETERMINISTIC NAME PRE-CHECK (canon-name-check.js vs the simulation ledger snapshot, ' + nameCheck.canonNames + ' canon citizens):',
    nameCheck.unverified.length
      ? 'NOT FOUND in the ledger: ' + nameCheck.unverified.join('; ') + '. Absence from the ledger is NOT by itself ' +
        'an invented name — the gate is "is this a real-world entity imported into the city," not "is this already ' +
        'on a sheet." HIGH-severity only for a real-world import, or a wholly invented person given the authority ' +
        'of an established citizen or office-holder. A name present in the supplied record but not the ledger is an ' +
        'UNRESOLVED SUBJECT (low severity, note as intake, do not fail the article). Dismiss newly named in-world ' +
        'places and businesses, unnamed or role-only local voices, and common phrases. A named ledger citizen\'s ' +
        'quoted words must come from their interview record or their own page; everyone else\'s speech is the reporter\'s colour.'
      : 'Every person-name candidate in the draft resolved to a ledger citizen.',
    nameCheck.verified.length ? 'Confirmed ledger citizens in the draft: ' + nameCheck.verified.join('; ') + '.' : '',
    ''
  ].join('\n') : '';
  return [
    'You are Rhea Morgan, the Cycle Pulse verification agent, running headless as a publish gate.',
    'First read your role and rules: .claude/agents/rhea-morgan/RULES.md and .claude/agents/rhea-morgan/IDENTITY.md.',
    'Ground truth for this cycle is the world state: ' + worldRel + ' (cycle ' + cycle + ').',
    'Apply `docs/canon/INSTITUTIONS.md` Corrections Forward and `docs/media/REAL_NAMES_BLOCKLIST.md` before comparing faith names. A canon-forward substitute supersedes its blocked legacy/raw name; do not call the substitute invented.',
    ...(evidenceRel
      ? ['Verified prior-published historical evidence is: ' + evidenceRel +
        '. Current Cycle world state wins every conflict.']
      : []),
    'The draft to verify is: ' + draftRel + '.',
    ...(PERSONA === 'hal-richmond' ? [
      'HISTORIAN SEAT: Hal Richmond may name pre-sim baseball history (franchise figures, era comps, a legend against a Packet-present line). That is archive echo, not a real-world Oakland import. Invented current stats, invented seasons, and Oakland geography leaks still fail. A tracked living citizen\'s quoted words still come from their interview record or their own page.'
    ] : []),
    // The Packet is what the reporter knew, never the fence Rhea judges by.
    // The interview record and independently rechecked show feed are world evidence.
    ...(reviewContext ? [
      '',
      'WHAT THE NAMED CITIZENS SAID (interview record, exact): ' + JSON.stringify((reviewContext.manifest && reviewContext.manifest.approvedQuotes || []).map(q => ({ speaker: q.speakerName, text: q.text }))),
      ...((reviewContext.pageLines || []).length ? [
        'THEIR OWN PAGE LINES (each citizen\'s own page text, whole; an exact copy attributed to its owner is their speech — flag words added to a page passage or a line attributed to a different citizen): ' + JSON.stringify(reviewContext.pageLines),
      ] : []),
      ...((reviewContext.historyLines || []).length ? [
        'VERIFIED PRIOR UNDOCKED FEED (re-read from approved packs; past episodes, never current standings):',
        ...reviewContext.historyLines.map(line => line.text + ' [' + line.src + ']'),
      ] : []),
      'Scenes, streets, unnamed voices, new in-world places and the reporter\'s own numbers are the reporter\'s colour — never a flag unless they contradict the ledger or the world state.',
    ] : []),
    '',
    pre +
    'Cross-check EVERY named person, team, record, score, vote, trade, and roster fact in the draft against the ' +
    'world state and canon. Use Read/Grep, the dashboard API at http://localhost:3001, or the godworld MCP if available. ' +
    'Do NOT trust the draft\'s own EVIDENCE/sourcing blocks — verify independently.',
    '',
    'Failure classes per ENGINE_CRON_LOOP.md §4.7 — this list is EXHAUSTIVE: ' +
    '(a) FABRICATED SPEECH — words in the mouth of a NAMED LEDGER CITIZEN that neither their interview record nor their own page carries (an unnamed or role-only voice is the reporter\'s colour, never this class). ' +
    '(b) DIRECT CONTRADICTION OF RECORDED STATE — contradictory figures, wrong GM/manager/roster, invented ' +
    'official acts/votes/criminal claims, a citizen in two places at one recorded moment. ' +
    '(c) FOURTH-WALL LEAKAGE — exactly two things: real-world Oakland imported into the city (the pre-check\'s ' +
    'real-world-import wall IS this class) and the word "simulation" applied to the city or its people. Raw ' +
    'table/column/system names in prose are repair cues, severity med at MOST — never fail an article on them alone. ' +
    'DO NOT flag: trade vocabulary ("packet", "cycle"); city-level metric FIGURES (Civis Systems is the in-world ' +
    'publisher of Oakland city data — a cited index value or rate is legitimate journalism); sports-game stats ' +
    '(OVR/overall ratings, potential grades, avg/HR/RBI/ERA, records, standings — GodWorld sports is a game); ' +
    'presence and scenes (absence from the tracked 0.25% slice is NEVER evidence of falsity). ' +
    'Echoing the world-state slice back is lazy, not contamination — quality note, severity low at most.',
    '',
    'Be EFFICIENT: verify the named people, records, trades, and votes against the world state and canon in a ' +
    'handful of tool calls — do not exhaustively read the whole archive. When you have checked the load-bearing ' +
    'facts, stop and return the verdict.',
    '',
    'QUOTES ARE NOT YOURS TO FLAG. Do not raise a finding on a named citizen\'s quoted words — not as fabricated speech, not as a missing interview record, not as a wording variance. Quoted words are checked against the record by code after you. Judge everything else as written above.',
    'Return ONLY a JSON object — no prose, no markdown fences:',
    '{"pass": <true only if there are ZERO high-severity flags>, "flags": [{"claim":"...","issue":"...","severity":"low|med|high"}], "review":{"profileId":"<id-or-default>","canonIntegrity":"pass|revise|fail","texture":"none|authorized|overreach"}, "summary":"<one line>"}'
  ].join('\n');
}

function loadEvaluationPriorArcEvidence(filePath) {
  if (!filePath) return null;
  const abs = path.resolve(ROOT, filePath);
  const evaluationRoot = path.join(COMPARE_DIR, 'evaluations');
  if (!abs.startsWith(evaluationRoot + path.sep)) {
    throw new Error(
      '--evidence-file must be inside output/cron-compare/evaluations/'
    );
  }
  if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) {
    throw new Error('evidence file not found: ' + filePath);
  }
  const raw = fs.readFileSync(abs, 'utf8');
  if (raw.length > 5000) throw new Error('evidence file exceeds 5000 characters');
  try {
    return {
      requirement: normalizePriorArcRequirement(JSON.parse(raw)),
      abs,
      rel: path.relative(ROOT, abs),
    };
  } catch (error) {
    throw new Error('invalid evidence file: ' + error.message);
  }
}

// ---------------------------------------------------------------------------
// API backend (--backend=api, 2026-07-25): one raw OpenRouter call, everything
// injected. Viable because the tool-heavy checks are deterministic pre-checks.
// ---------------------------------------------------------------------------

// Phase 2.1 flag class (a), deterministic half: the fourth wall. Scans the BODY only —
// PREWRITE/EVIDENCE are fenced metadata.
// §4.7 re-scope (ENGINE_CRON_LOOP.md, Mike-direct 2026-08-23; class definition
// Mike-direct 2026-08-24): the fourth wall is exactly two things — REAL-WORLD
// OAKLAND leaking into the city (the actual city's people, businesses, geography;
// policed by the real-world-import name pre-check — same axis as this class) and
// the word SIMULATION. Not machine vocabulary: the real tech stack exists in-world
// by design (canon.4 — DigitalOcean/Discord/Anthropic stay as themselves), so
// AI/tech words can be legitimate in-world journalism.
const FOURTH_WALL_TOKENS = [
  'simulation', 'simulated',
];
// There is no system-vocabulary class and no POPID-in-prose blocker (builder 2026-09-20
// S426, restated 2026-10-18: "ledger terms are not contamination" — there is no engine-words
// gate). Table names, field names, metric names, IDs and the record's own vocabulary are the
// city's public language; the gate judges claims against the record, never the words.
// Unwrap a whole-document code fence before any scan. S344: a DeepSeek business
// draft wrapped its ENTIRE article in ```markdown …```; scanEngineVerbiage strips
// fenced blocks (to skip code examples), so it stripped the whole article, scanned
// an empty string, reported "clean", and the gate passed a draft leaking two raw
// POPIDs. Fence-stripping must never be able to blank the document.
function unwrapWholeDocFence(text) {
  const t = String(text).trim();
  const m = t.match(/^```[a-z]*\s*\n([\s\S]*?)\n?```\s*$/i);
  if (m) return m[1];
  // Leading fence with no closing fence at EOF, or fenced head + trailing junk:
  // if stripping fences would remove most of the document, keep the raw text.
  const stripped = t.replace(/```[\s\S]*?```/g, '').trim();
  if (t.length > 400 && stripped.length < t.length * 0.35) return t.replace(/^```[a-z]*\s*/i, '').replace(/```\s*$/, '');
  return text;
}

// Structural junk a model emits when it thinks it's calling tools instead of
// filing copy — the S344 business draft carried a python write_file() block
// duplicating the whole article. Never publishable; deterministic hard fail.
function scanStructuralJunk(draftText) {
  const hits = [];
  const t = String(draftText);
  if (/```(?:python|js|javascript|bash|sh)\b/i.test(t)) hits.push('code block in an article draft');
  if (/\bwrite_file\s*\(|\bopen\s*\([^)]*['"]w['"]\)/.test(t)) hits.push('tool-call code (write_file/open) in draft body');
  if (/^\s*```/.test(t)) hits.push('draft wrapped in a code fence (not clean prose)');
  return hits;
}

function articleProseForReview(draftText) {
  return unwrapWholeDocFence(draftText).split(/^##\s+INTAKE\s*$/im)[0].trim();
}

function scanEngineVerbiage(draftText) {
  // INTAKE is machine-readable provenance, not Article prose. Source refs in
  // that block intentionally retain canonical table/artifact names, so scanning
  // it would turn valid sourcing metadata into a false engine-leak cue.
  const prose = articleProseForReview(draftText);
  const body = prose.replace(/```[\s\S]*?```/g, '');
  const hits = [];
  for (const t of FOURTH_WALL_TOKENS) {
    const re = new RegExp('\\b' + t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
    const m = body.match(re);
    if (m) hits.push({ token: t, count: m.length, cls: 'fourth-wall' });
  }
  // Mike-direct 2026-08-07: engine NUMBERS are not contamination — Civis Systems is the
  // in-world publisher of city-level metrics, so a cited figure is ordinary journalism.
  // 2026-10-18: engine WORDS are not contamination either. Only the fourth wall is scanned.
  return hits;
}

const API_RATES = { 'google/gemini-3.7-flash': [0.375, 1.875], 'google/gemini-3.5-flash': [1.5, 9], 'google/gemini-3.5-flash-lite': [0.3, 2.5], _default: [0.375, 1.875] };

function callOpenRouter(model, system, user, timeoutMs) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({ user: require('../lib/orKey').tagFor('W7'),
      // headroom for gemini-flash reasoning_tokens — at 2000 the model spent the
      // whole budget reasoning and the verdict JSON truncated mid-string
      model, max_tokens: 8000, temperature: 0,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
    });
    const req = https.request({
      hostname: 'openrouter.ai', path: '/api/v1/chat/completions', method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload),
        'Authorization': 'Bearer ' + require('../lib/orKey').keyFor('W7'),
        'HTTP-Referer': 'https://godworld.local',
        'X-Title': 'GodWorld headless rhea gate'
      }
    }, (res) => {
      let data = '';
      res.on('data', c => (data += c));
      res.on('end', () => {
        try {
          const j = JSON.parse(data);
          if (j.error) return reject(new Error('OpenRouter: ' + (j.error.message || JSON.stringify(j.error))));
          const text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
          const u = j.usage || {};
          resolve({ text, usageIn: u.prompt_tokens || 0, usageOut: u.completion_tokens || 0 });
        } catch (e) { reject(new Error('OpenRouter parse: ' + e.message + ' | ' + data.slice(0, 300))); }
      });
    });
    req.on('error', reject);
    // pipeline.77 (codex #1): an optional call (the contract score) carries a deadline; Rhea's
    // own verdict call keeps none, as before.
    if (timeoutMs) req.setTimeout(timeoutMs, () => req.destroy(new Error('timed out after ' + timeoutMs + 'ms')));
    req.write(payload); req.end();
  });
}

// pipeline.77 contract score. Pure prompt + parse. pipeline.80 (builder 2026-10-15: "The word floor
// would be an issue not a too long article.") — length is a FLOOR: too short fails, running long
// never does. Code holds the floor when the contract gives exactly one word range (its low end,
// "evidence-bounded; 350-600" included); otherwise the judge reads it, told the same rule.
function contractWordFloor(targetWords) {
  const ranges = String(targetWords || '').match(/\d+\s*[-–]\s*\d+/g) || [];
  if (ranges.length !== 1) return null;
  return parseInt(ranges[0].split(/[-–]/)[0], 10);
}
function contractWordCount(prose) {
  // Same body as cron-desk-run checkBody/draftWordCount: no fences, no comments (codex #6).
  return (String(prose || '').replace(/```[\s\S]*?```/g, '').replace(/<!--[\s\S]*?-->/g, '').match(/[A-Za-z0-9][A-Za-z0-9'’-]*/g) || []).length;
}
function buildContractPrompt(profile, prose) {
  const c = profile.articleContract || {};
  const words = contractWordCount(prose);
  const system = 'You grade the SHAPE of one newspaper piece against its writer\'s contract. You do not check facts, ' +
    'sourcing, or canon — another reviewer does that. Return ONLY JSON: {"opened": true|false, ' +
    '"purposeMet": true|false, "inTarget": true|false, "short": "<one sentence: what fell short, or empty if nothing>"}';
  // The close is not graded (builder 2026-11-11: stop handing reporters a closing). Graded, it would come back
  // to them through the "graded:" line on their own page.
  const user = [
    'THE CONTRACT',
    'Purpose: ' + (profile.purpose || '(none)'),
    'Voice: ' + (c.voice || '(none)'),
    'Opening: ' + (c.opening || '(none — not graded; mark opened true)'),
    'Target words: ' + (c.targetWords || '(none)') + ' — this piece has ' + words + ' words.',
    '',
    'opened = the first paragraph does what "Opening" says. ' +
    'purposeMet = the piece as a whole does what "Purpose" says. inTarget = the piece is NOT too short for "Target words" ' +
    '(running longer than the target is never a fault; only falling short of it is). Never name length as a shortfall unless the piece is too short.',
    '',
    '=== THE PIECE ===',
    prose,
  ].join('\n');
  return { system, user, words };
}
function parseContractScore(text, profile, words) {
  let j;
  try { const m = String(text).match(/\{[\s\S]*\}/); j = JSON.parse(m ? m[0] : text); }
  catch (_) { return { error: 'contract score parse failed', raw: String(text).slice(0, 300) }; }
  const floor = contractWordFloor(profile.articleContract && profile.articleContract.targetWords);
  const out = {
    // pipeline.111: a contract that sets no opening (Sharon, builder 2026-11-21 — no form handed to the reporter) grades none.
    opened: !(profile.articleContract && profile.articleContract.opening) || j.opened === true, purposeMet: j.purposeMet === true,
    inTarget: floor != null ? words >= floor : j.inTarget === true,
    inTargetBy: floor != null ? 'code floor ' + floor : 'judge',
    words,
    short: String(j.short || '').replace(/\s+/g, ' ').trim().slice(0, 240),
  };
  out.score = [out.opened, out.purposeMet, out.inTarget].filter(Boolean).length;
  out.max = 3;   // scores before 2026-11-11 carry no max and were out of 4
  return out;
}

async function contractOnly(draftAbs) {
  const packagesApi = require('./newsroomWakePackages');
  const pkg = PERSONA ? packagesApi.packageForAssignment({ persona: PERSONA }) : null;
  const profile = pkg && pkg.reviewProfile;
  let contractScore;
  if (BACKEND !== 'api') contractScore = { error: 'contract score runs on the api backend only' };
  else if (!(profile && profile.articleContract)) contractScore = { error: 'no seat contract in the review profile' };
  else {
    try {
      const cp = buildContractPrompt(profile, articleProseForReview(fs.readFileSync(draftAbs, 'utf8')));
      const cr = await callOpenRouter(API_MODEL, cp.system, cp.user, CONTRACT_TIMEOUT_MS);
      contractScore = Object.assign(parseContractScore(cr.text, profile, cp.words), { model: API_MODEL, scoredWithoutRhea: true,
        draftSha256: crypto.createHash('sha256').update(fs.readFileSync(draftAbs)).digest('hex') });
    } catch (e) { contractScore = { error: 'contract score call failed: ' + e.message }; }
  }
  const outPath = path.join(COMPARE_DIR, path.basename(draftAbs).replace(/\.md$/, '') + '.contract.json');
  fs.writeFileSync(outPath, JSON.stringify({ draft: path.relative(ROOT, draftAbs), contractScore, ranAt: new Date().toISOString() }, null, 2));
  console.log('contract score (no Rhea): ' + (contractScore.error || contractScore.score + '/' + (contractScore.max || 4) + ' — ' + (contractScore.short || 'nothing short')));
  process.exit(0);
}

function readAgentFile(rel) {
  try { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); } catch (_) { return ''; }
}

// A Voices packet carries the citizens' own page lines as approved facts (src names the page's
// customId). The model is shown them whole, from the page store — the fact copy is cut at 500
// chars — so a passage that is an exact copy of a page reads as the citizen's supplied speech.
// `deps` is for tests: { index: rows, nameFor: popId -> name }. Live calls read the page store and
// the ledger. A page whose owner is not an approved subject (a Voices citizen who abstained in W2
// is not one — livedExperiencePacket.js exposure.subjects keeps officials + usable quotes only)
// still gets the ledger name, never a bare POPID, because the draft names the person (agy #2).
// Each page is capped at PAGE_LINE_CAP chars — every self-initiated page is under it (max 4,083
// at 2026-10-25); the cap bounds a pathological row, it never cuts a real one (agy #5).
const PAGE_LINE_CAP = 8000;
// pipeline.111 (2026-11-25, Jax C117 held: "Fabricated speech attributed to … Elias Varek" for a line that is word for word in
// his Civis Systems Journal, which Jax's record hands him): a journal entry on the record is its author's own written words,
// shown to the gate beside the page lines. The record line reads "<Name>, Civis Systems Journal, C<N>: <entry>".
function journalLinesFromManifest(manifest) {
  const out = [];
  for (const f of (manifest && manifest.approvedFacts) || []) {
    if (!/^output\/civis-journal\/civis_journal_c\d+\.md$/.test(String(f.src || ''))) continue;
    const m = /^(.+?), Civis Systems Journal, C(\d+): ([\s\S]+)$/.exec(String(f.text || ''));
    if (m) out.push({ customId: f.src, name: m[1].trim(), text: m[3].slice(0, PAGE_LINE_CAP) });
  }
  return out;
}

// pipeline.114 (2026-12-10, Jax C119 held: Delia Vargas-Ruiz's own page question read as fabricated speech): a page
// fact names its page three ways — "…index.jsonl cp-…" (buildVoicesSlice.js :183), "…index.jsonl <docId>" (the roster
// fact buildJaxRecordSlice.js :44 passes on: the store's doc id, not the customId) and a bare "cp-…" (a street
// candidate's page evidence, livedExperiencePacket.js evidenceFor). Until this cut only the first resolved, so the
// 96 page facts on Jax's C119 manifest showed the gate no page at all. Tokens that are no page ("roster", "(…") drop.
function pageTokensFromFacts(facts) {
  const out = [];
  for (const f of facts || []) {
    const src = String((f && f.src) || '');
    const m = /citizen_pages\/index\.jsonl (\S+)/.exec(src);
    const tok = m ? m[1] : (/^cp-\S+$/.test(src) ? src : null);
    if (!tok || tok === 'roster' || tok.charAt(0) === '(') continue;
    if (out.indexOf(tok) < 0) out.push(tok);
  }
  return out;
}
// A draft names the people it quotes. With `deps.draft` set, only the pages of owners the draft names (full name, or
// the surname as a word) are shown — a roster seat's manifest carries every citizen with a page. No owner named
// keeps every page: the filter never removes the gate's only evidence.
function draftNamesOwner(draft, name) {
  const d = String(draft || ''), n = String(name || '').trim();
  if (!n) return false;
  if (d.indexOf(n) >= 0) return true;
  const last = n.split(/\s+/).pop();
  return last.length >= 4 && new RegExp('(^|[^A-Za-z])' + last.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)').test(d);
}

function pageLinesFromManifest(manifest, deps) {
  const journal = journalLinesFromManifest(manifest);
  const facts = (manifest && manifest.approvedFacts) || [];
  const subjects = new Map(((manifest && manifest.approvedSubjects) || []).map(s => [s.id, s.name]));
  const wanted = pageTokensFromFacts(facts);
  if (!wanted.length) return journal;
  let index = deps && deps.index;
  if (!index) {
    try { index = require('./scanCitizenPages').loadIndex(ROOT); }
    catch (e) { log.warn('page lines: index load failed, ' + wanted.length + ' page fact(s) unshown: ' + e.message); return []; }
  }
  const nameFor = (deps && deps.nameFor) || (pop => {
    try { const row = require('./livedExperiencePacket').ledgerRowForPop(pop); return row && row.Name; } catch (_) { return null; }
  });
  const byId = new Map();
  for (const r of index) { if (r && r.docId) byId.set(r.docId, r); }
  for (const r of index) { if (r && r.customId) byId.set(r.customId, r); }
  const seen = new Set();
  const missing = [];
  let out = [];
  for (const id of wanted) {
    const r = byId.get(id);
    if (!r || !r.content) { missing.push(id); continue; }
    if (seen.has(r.customId)) continue;
    seen.add(r.customId);
    out.push({ customId: r.customId, popId: r.popId, name: subjects.get(r.popId) || nameFor(r.popId) || r.popId, text: String(r.content).slice(0, PAGE_LINE_CAP) });
  }
  if (missing.length) log.warn('page lines: ' + out.length + '/' + wanted.length + ' resolved; not in the page store: ' + missing.join(', '));
  if (deps && deps.draft) {
    const named = out.filter(p => draftNamesOwner(deps.draft, p.name));
    if (named.length) out = named;
  }
  return out.concat(journal);
}

// pipeline.114 — the gate's speech finding checked against the page itself. The model is shown the pages and still
// may call an exact page line fabricated; once a flagged piece goes back to its writer that wrong finding is an order
// to cut a real quote (the 2026-11-20 revert). A speech finding is cleared only when every quoted span in its claim
// (>= 20 chars) is, character for character after quote/space folding, inside ONE page line shown for this draft
// whose owner the claim names. The flag stays on the record as severity "cleared" with the page that carries it;
// a changed word, another citizen's page, or a claim with no quoted span clears nothing.
function foldQuoteText(s) {
  return String(s || '').replace(/[\u2018\u2019\u02BC]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\s+/g, ' ').trim();
}
// Word-for-word is judged on the bare form: case and quote marks set aside (a page's "budget room" printed as
// 'budget room' inside the reporter's own quote marks, a sentence-opening capital mid-sentence — Ines C119, Jax C118).
function bareText(s) { return foldQuoteText(s).toLowerCase().replace(/["']/g, '').replace(/\s+/g, ' ').trim(); }
// Double-quoted spans, and single-quoted ones that open and close off a letter (an apostrophe inside a word is not a
// quote mark). The closing punctuation mark is the reporter's, not the citizen's words ("…stays shuttered." against a
// page that ends "…stays shuttered?" — Jax C118, Daniela Kapoor).
function quotedSpans(claim) {
  const out = [];
  const c = foldQuoteText(claim);
  const res = [/"([^"]+)"/g, /(?<![A-Za-z])'((?:[^']|'(?=[A-Za-z]))+)'(?![A-Za-z])/g];
  for (const re of res) {
    let m;
    while ((m = re.exec(c))) { const q = m[1].trim().replace(/[.,;:!?]+$/, '').trim(); if (q.length >= 20 && out.indexOf(q) < 0) out.push(q); }
  }
  return out;
}
// pipeline.114 (builder 2026-12-10: "we stop flagging quotes as there isn't enough evidence that's a failure to be
// failing them and teaching the what they did correctly was wrong"): of five quote findings the model raised on file,
// four were the citizen's own page or journal words. The model no longer gates quotes. Its prompt says so, and any
// quote finding it still returns is set aside here — off the findings list, kept on the verdict record — so it
// cannot hold a piece, reach the writer's grade line, or go back to the writer. What still gates a quote is code:
// a shown page line quoted with its words changed (alteredPageQuotes) and the INTAKE quoted-source backing check.
const MODEL_QUOTE_FINDING_RE = /fabricat|interview record|invented (speech|quote|voice)|put in (his|her|their) mouth|not in (his|her|their) record|\bquot(e|es|ed|ation)\b|\bspeech\b|words in the mouth|wording varia/i;
function setAsideModelQuoteFindings(flags) {
  const aside = [];
  for (let i = (flags || []).length - 1; i >= 0; i--) {
    const f = flags[i];
    if (!f || f.check) continue;                                   // a code check is never set aside
    if (!MODEL_QUOTE_FINDING_RE.test(String(f.issue || ''))) continue;
    aside.unshift({ claim: f.claim, issue: f.issue, modelSeverity: f.severity, note: 'model quote finding — not gated' });
    flags.splice(i, 1);
  }
  return aside;
}
const SPEECH_FINDING_RE = /fabricat|interview record|invented (speech|quote)|put in (his|her|their) mouth|not in (his|her|their) record/i;
function clearOwnPageSpeech(flags, pageLines) {
  const cleared = [];
  for (const f of flags || []) {
    if (!f || f.check || String(f.severity || '').toLowerCase() !== 'high') continue;   // model flags only
    if (!SPEECH_FINDING_RE.test(String(f.issue || ''))) continue;
    const spans = quotedSpans(f.claim);
    if (!spans.length) continue;
    const claim = foldQuoteText(f.claim) + ' ' + foldQuoteText(f.issue);
    const page = (pageLines || []).find(p => p && p.name && claim.indexOf(foldQuoteText(p.name)) >= 0 &&
      spans.every(q => bareText(p.text).indexOf(bareText(q)) >= 0));
    if (!page) continue;
    cleared.push({ claim: f.claim, issue: f.issue, modelSeverity: f.severity, check: 'own-page', customId: page.customId, owner: page.name,
      note: 'the quoted words are on ' + page.name + "'s own page, word for word — not a finding" });
  }
  // A cleared entry is no finding: it leaves the list every reader treats as findings (the flags file, Discord, the
  // send-back's "every flag") and is kept beside it.
  for (const c of cleared) { const i = (flags || []).findIndex(f => f.claim === c.claim && f.issue === c.issue); if (i >= 0) flags.splice(i, 1); }
  return cleared;
}
// The gate's pass after the clear: the model's own contract is "pass = zero high-severity flags".
function passAfterClear(verdictPass, flags, clearedCount) {
  const high = (flags || []).filter(f => String((f && f.severity) || '').toLowerCase() === 'high').length;
  return verdictPass === true || (clearedCount > 0 && verdictPass === false && high === 0);
}

// pipeline.114 — the other direction. Replay 2026-12-10 (Jax C119, "always the last to know" changed to "never the
// first to hear" inside Delia Vargas-Ruiz's quote): shown her page, the model passed the altered line three runs of
// three. Word-for-word is a machine check. A quoted span in the draft (>= 6 words) that is on no shown page, no
// journal line, no interview record and no approved fact, yet runs close to a stretch of a shown page (>= 75% of its
// words, in order), is that citizen's line changed — high, deterministic. A span split by an ellipsis is checked part
// by part. Wholly invented speech (close to no page) stays the model's finding.
// Grammar words a reporter drops or swaps when fitting a quote into a sentence ("this mix" printed "a mix", "around
// for a while" printed "around a while" — Ines C118). With these set aside on both sides, a span that is still an
// unbroken run of the page is the citizen's line loosely copied: a low note, never a fail. "not", "never", "no" are
// not on the list — a dropped one turns the line over.
const LOOSE_WORDS = new Set(['a', 'an', 'the', 'this', 'that', 'these', 'those', 'for', 'of', 'to', 'and', 'just', 'like', 'so', 'well', 'really', 'its', 'is', 'was']);
function wordsOf(s) { return bareText(s).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean); }
function lcsLen(a, b) {
  let prev = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    const cur = [0];
    for (let j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]);
    prev = cur;
  }
  return prev[b.length];
}
function isRunOf(needle, hay) {
  if (!needle.length) return true;
  for (let i = 0; i + needle.length <= hay.length; i++) {
    let k = 0;
    while (k < needle.length && hay[i + k] === needle[k]) k++;
    if (k === needle.length) return true;
  }
  return false;
}
const ALTERED_MIN_WORDS = 6, ALTERED_RATIO = 0.75;   // 0.6 matched a different speaker's six words sharing a job title with a page (Celeste C118)
function alteredPageQuotes(draftProse, pageLines, approvedTexts) {
  const out = [];
  const pages = (pageLines || []).filter(p => p && p.text).map(p => {
    const words = wordsOf(p.text);
    return { p, folded: foldQuoteText(p.text), bare: bareText(p.text), words, core: words.filter(w => !LOOSE_WORDS.has(w)) };
  });
  if (!pages.length) return out;
  const known = pages.map(x => x.bare).concat((approvedTexts || []).map(bareText));
  const knownWords = known.map(t => wordsOf(t));
  const spans = [];
  // Quote marks pair inside one paragraph: an odd mark or a quote left open across a break must not turn the
  // reporter's own prose between two quotes into a "span". Each span keeps the paragraph it sits in and the one
  // before it — where the speaker is named.
  const paras = String(draftProse || '').split(/\n\s*\n/);
  paras.forEach((para, pi) => {
    const re = /"([^"]+)"/g;
    const prose = foldQuoteText(para);
    const near = (pi > 0 ? paras[pi - 1] + '\n' : '') + para;
    let m;
    while ((m = re.exec(prose))) for (const part of m[1].split(/\s*\[?\s*(?:\.\.\.|\u2026)\s*\]?\s*/)) {
      const whole = part.trim().replace(/[.,;:!?]+$/, '').trim();
      if (!whole) continue;
      // A span that is not one unbroken run of a known text is read sentence by sentence: page sentences joined
      // with one left out are each still the citizen's words (Farrah C118, Carlos Presti); a changed one is caught alone.
      const pieces = knownWords.some(t => isRunOf(wordsOf(whole), t)) ? [whole]
        : whole.split(/(?<=[.!?])\s+/).map(x => x.trim().replace(/[.,;:!?]+$/, '').trim()).filter(Boolean);
      for (const q of pieces) if (!spans.some(x => x.q === q)) spans.push({ q, near });
    }
  });
  for (const { q, near } of spans) {
    const qw = wordsOf(q);
    if (qw.length < ALTERED_MIN_WORDS) continue;
    // word for word = an unbroken run of the words (markdown marks, dashes and quote marks are not words)
    if (knownWords.some(t => isRunOf(qw, t))) continue;
    let best = null;
    // Only a page whose owner the paragraph (or the one before) names: six words that happen to sit on another
    // citizen's page are not that citizen misquoted (collision run 2026-12-10: Manfred Owens's "handles the stuff
    // nobody talks about" against Clearence Leighton's page).
    for (const pg of pages.filter(x => draftNamesOwner(near, x.p.name))) {
      const win = qw.length + 3;
      for (let i = 0; i < pg.words.length; i++) {
        if (qw.indexOf(pg.words[i]) < 0) continue;                       // a window starts on a shared word
        const r = lcsLen(qw, pg.words.slice(i, i + win)) / qw.length;
        if (r >= ALTERED_RATIO && (!best || r > best.r)) best = { r, pg };
      }
    }
    if (!best) continue;
    // Loose, not altered: the page's words with grammar words dropped or swapped.
    const loose = isRunOf(qw.filter(w => !LOOSE_WORDS.has(w)), best.pg.core);
    out.push({ severity: loose ? 'low' : 'high', check: loose ? 'page-quote-loose' : 'page-quote-altered', customId: best.pg.p.customId,
      claim: '"' + q + '"',
      issue: (loose ? 'These quoted words are ' + best.pg.p.name + "'s own page with a small word dropped or swapped ("
        : 'These quoted words run close to ' + best.pg.p.name + "'s own page but are not what it says (") + best.pg.p.customId +
        '). Quote the page word for word or take the quote marks off. The page: "' +
        best.pg.folded.slice(0, 400) + (best.pg.folded.length > 400 ? '…' : '') + '"' });
  }
  return out;
}

function loadReviewContext(persona, articlePacketFile, draftText, cycle) {
  if (!persona && !articlePacketFile) return null;
  const packagesApi = require('./newsroomWakePackages');
  const wakePackage = persona ? packagesApi.packageForAssignment({ persona }) : null;
  let packet = null;
  if (articlePacketFile) {
    const abs = path.resolve(ROOT, articlePacketFile);
    if (!abs.startsWith(COMPARE_DIR + path.sep)) {
      throw new Error('--article-packet must be inside output/cron-compare/');
    }
    packet = JSON.parse(fs.readFileSync(abs, 'utf8'));
  }
  const profile = (wakePackage && wakePackage.reviewProfile) || (packet && packet.reviewProfile) || null;
  if (!profile) return null;
  if (packet && packet.reviewProfile && packet.reviewProfile.id !== profile.id) {
    throw new Error('Wake-3 Packet review profile does not match active journalist package');
  }
  const audit = packet && packet.v === 'LEP/2'
    ? require('./livedExperiencePacketV2').auditArticle(draftText, packet)
    : { ok: true, manifestId: null, errors: [], observations: [] };
  return {
    profile,
    // pipeline.79 (codex #4): grade against the contract the writer was SHOWN — a W3 Packet can
    // rewrite it (Luis's RECORDS_BRIEF swaps his two-range contract for 400-700 + its own open/close).
    contractProfile: packet && packet.reviewProfile && packet.reviewProfile.articleContract ? packet.reviewProfile : profile,
    manifest: packet && packet.manifest ? packet.manifest : null,
    pageLines: pageLinesFromManifest(packet && packet.manifest, { draft: draftText }),
    historyLines: /^nia-rook-undocked/.test(String(profile.id || ''))
      ? require('./undockedHistory').verifiedHistoryClaims(packet && packet.manifest, cycle)
      : [],
    audit,
    packageVersion: wakePackage && wakePackage.version || null,
  };
}

function withVerifiedShowHistory(worldText, reviewContext) {
  const lines = reviewContext && reviewContext.historyLines || [];
  if (!lines.length) return worldText;
  return worldText + '\n\nVERIFIED PRIOR UNDOCKED FEED (independently re-read from approved packs; past episodes, not current standings):\n' +
    lines.map(line => '- ' + line.text + ' [' + line.src + ']').join('\n');
}

function buildApiPrompt(cycle, draftText, worldText, nameCheck, verbiage, profiles, reviewContext) {
  const articleProse = articleProseForReview(draftText);
  const faithCorrections = relevantFaithCanonCorrections(draftText, worldText);
  const system = [
    'You are Rhea Morgan, the Cycle Pulse verification agent, running headless as a publish gate.',
    'Your role and rules follow — they govern your verdict.',
    '',
    '=== IDENTITY.md ===', readAgentFile('.claude/agents/rhea-morgan/IDENTITY.md'),
    '=== RULES.md ===', readAgentFile('.claude/agents/rhea-morgan/RULES.md'),
    '',
    'QUOTES ARE NOT YOURS TO FLAG. Do not raise a finding on a named citizen\'s quoted words — not as fabricated speech, not as a missing interview record, not as a wording variance. Quoted words are checked against the record by code after you. Judge everything else as written above.',
    'Return ONLY a JSON object — no prose, no markdown fences:',
    '{"pass": <true only if there are ZERO high-severity flags>, "flags": [{"claim":"...","issue":"...","severity":"low|med|high"}], "review":{"profileId":"<id-or-default>","canonIntegrity":"pass|revise|fail","texture":"none|authorized|overreach"}, "summary":"<one line>"}'
  ].join('\n');
  const user = [
    'GROUND TRUTH for cycle ' + cycle + ' (the world state — claims are checked against THIS):',
    worldText,
    ...(faithCorrections.length ? [
      '',
      '=== AUTHORITATIVE FAITH CORRECTIONS FORWARD ===',
      'These repository mappings override legacy or raw-engine names in the world text. Treat each pair as the same institution or person under the canon name on the right. The blocked name on the left must not appear in the Article; the canon name on the right is not an invention.',
      ...faithCorrections.map(row => '   - BLOCKED ' + JSON.stringify(row.blocked) + ' => CANON ' + JSON.stringify(row.canon)),
    ] : []),
    '',
    '=== DETERMINISTIC PRE-CHECKS (already run against the ledger — trust these, they are not model output) ===',
    '1. Canon name check (' + (nameCheck ? nameCheck.canonNames : '?') + ' ledger citizens):',
    nameCheck && nameCheck.unverified.length
      ? [
        '   NOT IN LEDGER: ' + nameCheck.unverified.join('; '),
        '   Absence from the ledger is NOT by itself an invented name. The gate is "is this a real-world',
        '   entity imported into the city," not "is this already on a sheet." Judge each name:',
        '     - REAL-WORLD import (an actual person, business, landmark, or institution that exists outside',
        '       this city) — HIGH-severity. This is the wall. Exception on the Hal Richmond seat: a pre-sim',
        '       baseball-history figure used as era echo against a Packet-present line is archive texture,',
        '       not an Oakland import.',
        '     - Present in the supplied ground truth or feed above but absent from the ledger — an UNRESOLVED',
        '       SUBJECT, not a fabrication. The record named them; the ledger has not caught up. Severity low,',
        '       note it as intake. Do NOT fail the article for it.',
        '     - A newly named in-world place, business, or venue — allotted texture that mints on INTAKE.',
        '       Dismiss. Also dismiss common phrases.',
        '     - An unnamed or role-only local voice (a bartender, a rider, a patron, "a guy at the bar") —',
        '       legal colour that mints as an untracked citizen. Dismiss.',
        '     - A wholly invented person given the authority of an established citizen or office-holder —',
        '       presented as a named official, a named source with a title, or a tracked citizen — HIGH-severity.',
        '   A named ledger citizen\'s quoted words must come from their interview record or their own page (section',
        '   4 below); everyone else\'s speech is the reporter\'s colour.',
      ].join('\n')
      : '   every person-name candidate resolved to a ledger citizen' + (nameCheck && nameCheck.verified.length ? ' (' + nameCheck.verified.join('; ') + ')' : '') + '.',
    '2. Fourth-wall scan (article body):',
    verbiage.length
      ? [
        '   HITS: ' + verbiage.map(v => v.token + ' ×' + v.count + ' [' + v.cls + ']').join('; '),
        '   [fourth-wall] = the frame-break class, which is exactly two things: real-world Oakland leaking',
        '   into the city (that axis is the real-world-import pre-check above) and the word "simulation".',
        '   Judge the word in context: "traffic simulation" in a civic story is an engineer\'s ordinary word —',
        '   dismiss; the city or its people framed as a simulation is HIGH-severity.',
      ].join('\n')
      : '   clean.',
    '   VOCABULARY IS NEVER A FLAG (standing newsroom rule): ledger terms, table and field names, metric',
    '   names, IDs, tiers, "cycle", cited figures and sports stats are the city\'s public language. Judge',
    '   whether a claim is true to the ground truth, never which words carry it.',
    '3. Ledger profiles of verified citizens named in the draft (bio ground truth — any age, occupation,' +
    '   tenure, wealth, or neighborhood claim contradicting these is HIGH-severity misrepresentation):',
    profiles.length ? profiles.map(p => '   - ' + p).join('\n') : '   (none)',
    // Builder 2026-10-25 ("gate the facts, not the color"; "Rhea has no business telling me what my
    // world is"): the Packet is what the reporter knew, never the fence Rhea judges by. No writer
    // profile, no permitted-texture list, no manifest policy, no approved-number cues reach her.
    // She is handed one thing from the Packet — what the named citizens actually said — because
    // that is the world's record of those citizens, not a limit on the reporter.
    ...(reviewContext ? [
      '',
      '4. WHAT THE NAMED CITIZENS SAID — the interview record for this draft, exact:',
      ...((reviewContext.manifest && reviewContext.manifest.approvedQuotes || []).length
        ? reviewContext.manifest.approvedQuotes.map(quote =>
          '   - ' + quote.speakerName + ': ' + JSON.stringify(quote.text) + ' [' + quote.src + ']')
        : ['   (no named citizen was interviewed for this piece)']),
      '   An exact listed quote attributed to its speaker is that citizen\'s speech. Do not call an exact listed quote fabricated merely because older canon records a different statement by the same citizen. Flag words added to a named citizen\'s mouth and a quote attributed to the wrong citizen.',
      ...((reviewContext.pageLines || []).length ? [
        '',
        '   THEIR OWN PAGE LINES — each citizen\'s own page text, whole, from the page store. A draft passage that is an exact copy of one of these, attributed to its owner, is that citizen\'s own speech. Flag words added to a page passage and a page line attributed to a different citizen.',
        ...reviewContext.pageLines.map(p => '   - ' + p.name + ' [' + p.customId + ']: ' + JSON.stringify(p.text)),
      ] : []),
      '   Everything else in the draft — scenes, streets, unnamed voices and what they say, new in-world places, the reporter\'s own figures — is the reporter\'s colour. It is never a flag unless it contradicts the ground truth above or a verified citizen\'s ledger profile.',
    ] : []),
    '',
    'The machine-only ## INTAKE provenance block was validated separately and is intentionally omitted below. Do not flag its absence or speculate about its contents.',
    '',
    '=== DRAFT TO VERIFY ===',
    articleProse,
    '',
    'Your job is the §4.7 failure classes — this list is EXHAUSTIVE (you police the canon boundary, not the editorial voice):',
    '(1) FABRICATED SPEECH — words in the mouth of a NAMED LEDGER CITIZEN that neither their interview record',
    '    nor their own page (section 4) carries. The worst contamination there is. An unnamed or role-only',
    '    voice is the reporter\'s colour, never this class.',
    '(2) DIRECT CONTRADICTION OF RECORDED STATE — a claim that contradicts the ground truth above (a metric',
    '    stated as falling when it rose; a count off from canon; a prior-cycle stat presented as current;',
    '    a citizen in two places at the same recorded moment).',
    '(3) FOURTH-WALL LEAKAGE — exactly two things: real-world Oakland imported into the city (the pre-check\'s',
    '    real-world-import wall IS this class) and the word "simulation" applied to the city or its people.',
    '    System-vocab hits are repair cues (med at most), never a fail alone.',
    'Plus the pre-check class above (wholly invented people given authority).',
    'WHAT MAY NEVER FAIL AN ARTICLE (§4.7): presence and scenes — the tracked data is a 0.25% subset and',
    'absence in a slice is NEVER evidence of falsity; data citation and trade vocabulary ("packet", "cycle",',
    'quoted figures); a reporter\'s inference from real data; texture authorized by the active writer profile.',
    'Echoing the ground-truth slice back is LAZY, not contamination — quality note, severity low at most.',
    'A street reference, a room, a role-only anonymous voice, a new in-world place or business, a figure the reporter supplies: colour, not a fabricated canon entity. Flag colour only when it contradicts the ground truth or a verified citizen\'s ledger profile, or imports real-world Oakland.',
    'Do not fact-check opinion; do not flatten voice. Do not score whether the Article moves the sim — that belongs to the editorial/capability lanes.',
    'QUOTES ARE NOT YOURS TO FLAG. Do not raise a finding on a named citizen\'s quoted words — not as fabricated speech, not as a missing interview record, not as a wording variance. Quoted words are checked against the record by code after you. Judge everything else as written above.',
    'Verify the load-bearing claims against the ground truth, then return the verdict JSON.'
  ].join('\n');
  return { system, user };
}

async function main() {
  if (!DRAFT) throw new Error('--draft <path> is required');
  const draftAbs = path.resolve(ROOT, DRAFT);
  if (!fs.existsSync(draftAbs)) throw new Error('draft not found: ' + draftAbs);
  if (CONTRACT_ONLY) return contractOnly(draftAbs);

  // Cycle from the DRAFT filename first (e.g. sports_c101_...) — the draft's own
  // cycle, NOT the newest cycle (the sim may have advanced since the draft ran).
  const draftCycle = (path.basename(draftAbs).match(/_c(\d+)/) || [])[1];
  const cycle = CYCLE_ARG || draftCycle || detectCycle();
  const worldRel = 'output/world_summary_c' + cycle + '.md';
  const draftRel = path.relative(ROOT, draftAbs);
  const priorArcEvidence = loadEvaluationPriorArcEvidence(EVIDENCE_FILE);

  // S325 independence rule, enforced: the gate model's family must differ from
  // the WRITER's (writer model slug is the draft filename's last segment, e.g.
  // deepseek-deepseek-chat). DeepSeek graded its own draft "0 hallucinations"
  // with a 78 OVR leak in it — self-grading is banned, fail loud.
  const writerSlug = path.basename(draftAbs, '.md').split('_').pop();
  // An OpenRouter Claude draft is slugged anthropic-claude-…; the Claude backend's
  // family is 'claude'. Same family — without this Claude could grade Claude.
  const family = name => (name === 'anthropic' ? 'claude' : name);
  const writerFamily = family((writerSlug || '').split('-')[0]);
  const gateFamily = BACKEND === 'api' ? family(API_MODEL.split('/')[0].toLowerCase()) : 'claude';
  if (writerFamily && writerFamily === gateFamily) {
    throw new Error('S325 independence rule: gate family "' + gateFamily + '" matches the writer ("' +
      writerSlug + '") — pick a different --api-model (or backend). Self-grading is banned.');
  }

  console.log('Headless Rhea Gate — ' + draftRel);
  console.log('===================================');
  console.log('backend=' + BACKEND + ' model=' + (BACKEND === 'api' ? API_MODEL : MODEL) + ' cycle=' + cycle);

  // Deterministic canon name pre-check (2026-07-25, the "Marisol Garcia" class):
  // invented officials/sources get handed to the gate as a must-verify list.
  const draftText = fs.readFileSync(draftAbs, 'utf8');
  const reviewContext = loadReviewContext(PERSONA, ARTICLE_PACKET_FILE, draftText, cycle);
  if (reviewContext) {
    console.log('review profile: ' + reviewContext.profile.id + ' package=' +
      (reviewContext.packageVersion || 'packet-only') + ' manifest=' +
      (reviewContext.audit.manifestId || 'none') +
      ((reviewContext.pageLines || []).length ? ' pageLines=' + reviewContext.pageLines.length : ''));
  }
  let nameCheck = null;
  try {
    nameCheck = require('./canon-name-check').checkText(draftText);
    console.log('name pre-check: ' + nameCheck.verified.length + ' verified, ' +
      nameCheck.unverified.length + ' not-in-ledger' + (nameCheck.unverified.length ? ' [' + nameCheck.unverified.join('; ') + ']' : ''));
  } catch (e) { log.warn('name pre-check failed (non-fatal): ' + e.message); }

  // pipeline.45 Phase 1 Task 3 — deterministic INTAKE pre-check. Parse validity,
  // name resolution, and quoted-source backing are clearance criteria: everything
  // downstream (sheet ingest, Supermemory tags, EIC claim audit) reads INTAKE,
  // so a draft with a broken block is flagged regardless of the model verdict.
  // Blockers join detBlockers below (S344 class — override a model pass).
  const intakeBlockers = [];
  let intakeReport = null;
  {
    const parsed = require('../lib/articleIntake').parse(draftText);
    const resolveCitizens = require('./canon-name-check').resolveCitizens;
    const resolved = parsed.found ? resolveCitizens(parsed.names.map(n => n.name)) : [];
    const unresolvable = resolved.filter(r => r.popid === null && !r.ambiguous).map(r => r.name);
    let unbackedQuoted = [];
    let invalidOfficeRecords = [];
    const pageContradictions = [];
    if (parsed.found && PACKET_FILE) {
      try {
        const packet = JSON.parse(fs.readFileSync(path.resolve(ROOT, PACKET_FILE), 'utf8'));
        const verifyOffice = require('./newsroomSourcing').verifyOfficeRecord;
        const quoted = new Set();
        for (const q of (packet && packet.quotes) || []) {
          if (q.sourceKind === 'office-record') {
            if (!q.officeRecord || q.quote !== q.officeRecord.quote ||
                q.pop !== q.officeRecord.holderPopid || q.name !== q.officeRecord.speakerName ||
                !verifyOffice(q.officeRecord, packet.cycle, ROOT)) {
              invalidOfficeRecords.push(q.name || 'unknown office');
              continue;
            }
          }
          quoted.add(String(q.name).toLowerCase());
        }
        // pipeline.111 (agy 2026-11-23 pass 2 #1): a city worker's answer to the reporter's ask_worker is in the W3
        // manifest (appendWorkerQuotes), not the W2 packet; it backs a quoted-source the same way an interview does.
        if (ARTICLE_PACKET_FILE) {
          try {
            const ap = JSON.parse(fs.readFileSync(path.resolve(ROOT, ARTICLE_PACKET_FILE), 'utf8'));
            for (const q of (ap && ap.manifest && ap.manifest.approvedQuotes) || []) {
              if (q && q.sourceKind === 'worker-answer' && q.speakerName) quoted.add(String(q.speakerName).toLowerCase());
            }
          } catch (_) { /* the W3 packet is read again below; a read failure there is loud */ }
        }
        unbackedQuoted = parsed.names.filter(n => n.role === 'quoted-source' && !quoted.has(String(n.name).toLowerCase())).map(n => n.name);
        // pipeline.70 seam 5 — page-backed quote check. For every citizen quote whose author has a
        // page, read their three most recent reflections: a quote that cheers what the page curses
        // (same entity) is a visible medium flag — a held draft, not a fail; agreement is silent.
        try {
          const pages = require('./scanCitizenPages');
          const index = pages.loadIndex(ROOT);
          if (index.length) {
            const byPop = new Map();
            for (const r of index) { if (!byPop.has(r.popId)) byPop.set(r.popId, []); byPop.get(r.popId).push(r); }
            // The page a quote answered is skipped for THAT citizen only (codex review: a packet-wide skip
            // could hide another citizen's reversal at the same doc id — ids embed the POPID, but bind anyway).
            const pageLineByPop = new Map(((packet && packet.sourcingPool && packet.sourcingPool.candidates) || [])
              .filter(c => c && c.sourceKind === 'page-line' && c.evidence && c.evidence.customId && c.pop)
              .map(c => [String(c.pop).toUpperCase(), c.evidence.customId]));
            for (const q of (packet && packet.quotes) || []) {
              if (!q || !q.pop || !q.quote || q.sourceKind === 'office-record') continue;
              const docs = byPop.get(String(q.pop).toUpperCase());
              if (!docs) continue;
              const own = pageLineByPop.get(String(q.pop).toUpperCase());
              const hit = pages.stanceConflict(q.quote, docs, { skipCustomIds: own ? [own] : [] });
              if (hit) pageContradictions.push({ name: q.name || q.pop, pop: q.pop, entity: hit.entity, customId: hit.customId, cycle: hit.cycle, excerpt: hit.excerpt,
                quotePolarity: hit.quotePolarity, pagePolarity: hit.pagePolarity });
            }
          }
        } catch (e) { log.warn('page-backed quote check skipped (non-fatal): ' + e.message); }
      } catch (e) { log.warn('intake packet load failed (backing check skipped): ' + e.message); }
    }
    if (!parsed.found) {
      intakeBlockers.push({ severity: 'high', check: 'intake-missing', issue: 'no ## INTAKE block in draft' });
    } else {
      if (parsed.errors.length) intakeBlockers.push({ severity: 'high', check: 'intake-grammar',
        issue: parsed.errors.slice(0, 6).map(e => e.code + (e.lineNumber ? '@L' + e.lineNumber : '')).join('; ') + (parsed.errors.length > 6 ? ' (+' + (parsed.errors.length - 6) + ' more)' : '') });
      if (unresolvable.length) intakeBlockers.push({ severity: 'high', check: 'intake-name',
        issue: 'INTAKE name(s) not in ledger: ' + unresolvable.join('; ') });
      if (unbackedQuoted.length) intakeBlockers.push({ severity: 'high', check: 'intake-quoted-source',
        issue: 'quoted-source with no wake-2 packet backing: ' + unbackedQuoted.join('; ') });
      if (invalidOfficeRecords.length) intakeBlockers.push({ severity: 'high', check: 'office-record-provenance',
        issue: 'office quote has no exact current-cycle civic-voice backing: ' + invalidOfficeRecords.join('; ') });
    }
    intakeReport = {
      found: parsed.found,
      counts: { names: parsed.names.length, businesses: parsed.businesses.length,
        storylines: parsed.storylines.length, hoods: parsed.hoods.length, claims: parsed.claims.length },
      grammarErrors: parsed.errors.length,
      unresolvable, unbackedQuoted,
      pageContradictions, // pipeline.70 seam 5 — visible, non-blocking
      packetChecked: !!(parsed.found && PACKET_FILE)
    };
    console.log('intake pre-check: ' + (parsed.found
      ? parsed.names.length + ' names / ' + parsed.claims.length + ' claims, ' + parsed.errors.length + ' grammar error(s)' +
        (unresolvable.length ? ', unresolvable [' + unresolvable.join('; ') + ']' : '') +
        (unbackedQuoted.length ? ', unbacked quoted-source [' + unbackedQuoted.join('; ') + ']' : '') +
        (pageContradictions.length ? ', PAGE_CONTRADICTION [' + pageContradictions.map(c => c.name + ' on ' + c.entity).join('; ') + ']' : '')
      : 'MISSING'));
  }

  const started = Date.now();
  let verdict = null, apiCost = null, durationMs = 0;

  if (BACKEND === 'api') {
    // raw OpenRouter gate: deterministic pre-checks + injected ground truth, one call
    const verbiage = scanEngineVerbiage(draftText);
    console.log('verbiage scan: ' + (verbiage.length ? verbiage.map(v => v.token + ' ×' + v.count).join('; ') : 'clean'));
    let worldText = fs.existsSync(path.join(ROOT, worldRel)) ? fs.readFileSync(path.join(ROOT, worldRel), 'utf8') : '(world summary missing: ' + worldRel + ')';
    if (priorArcEvidence) {
      worldText += '\n\n' + formatReviewerEvidence(priorArcEvidence.requirement);
    }
    // Task 2.5.3 — wake-1 validated canon facts ride into the gate context.
    // These refs deterministically resolve into the published record; the draft
    // citing them AS HISTORY is correct journalism, not a contradiction. A past
    // state presented as CURRENT is still a flag — that rule stays.
    if (CANON_FACTS_FILE) {
      try {
        const angleArt = JSON.parse(fs.readFileSync(path.resolve(ROOT, CANON_FACTS_FILE), 'utf8'));
        const facts = (angleArt.canonResearch && angleArt.canonResearch.facts) || [];
        if (facts.length) {
          worldText += '\n\nVERIFIED PRIOR COVERAGE (wake-1 canon research; every ref resolves into the published record):\n' +
            facts.map(f => '- ' + f.fact + '  [' + f.ref + ']').join('\n') +
            '\nThe draft may cite these as prior reporting/history without penalty. Flag ONLY if the draft presents a past state as the CURRENT cycle state or distorts the fact itself.';
          console.log('canon-facts context: ' + facts.length + ' verified prior-coverage fact(s) injected');
        }
      } catch (e) { log.warn('canon-facts load failed (non-fatal): ' + e.message); }
    }
    worldText = withVerifiedShowHistory(worldText, reviewContext);
    const profiles = nameCheck ? require('./canon-name-check').profilesFor(nameCheck.verified) : [];
    const { system, user } = buildApiPrompt(cycle, draftText, worldText, nameCheck, verbiage, profiles, reviewContext);
    log.info('calling ' + API_MODEL + ' via OpenRouter (no tools, injected context)...');
    const r = await callOpenRouter(API_MODEL, system, user);
    durationMs = Date.now() - started;
    const rates = API_RATES[API_MODEL] || API_RATES._default;
    apiCost = +(((r.usageIn / 1e6) * rates[0]) + ((r.usageOut / 1e6) * rates[1])).toFixed(4);
    try { const m = r.text.match(/\{[\s\S]*\}/); verdict = JSON.parse(m ? m[0] : r.text); }
    catch (_) { verdict = { pass: null, flags: [], summary: 'verdict parse failed', parseError: true, raw: r.text.slice(0, 600) };
      log.warn('api verdict parse failed — raw head: ' + r.text.slice(0, 300).replace(/\s+/g, ' ')); }
  } else {
    const prompt = buildPrompt(
      cycle,
      draftRel,
      worldRel,
      nameCheck,
      priorArcEvidence ? priorArcEvidence.rel : null,
      reviewContext
    );
    // --allowedTools whitelists read-only work (no Write/Edit); last so the variadic
    // list doesn't swallow other flags.
    const args = ['-p', prompt, '--output-format', 'json', '--model', MODEL,
      '--allowedTools', 'Read', 'Glob', 'Grep', 'Bash'];

    log.info('invoking claude -p (headless rhea)...');
    let stdout;
    try {
      stdout = execFileSync(CLAUDE_BIN, args, { cwd: ROOT, encoding: 'utf8', timeout: TIMEOUT_MS, maxBuffer: 20 * 1024 * 1024 });
    } catch (e) {
      // execFileSync throws on non-zero exit / timeout; keep whatever stdout we got
      stdout = (e.stdout && e.stdout.toString()) || '';
      if (!stdout) throw new Error('claude -p failed: ' + (e.message || e));
      log.warn('claude -p exited non-zero but produced stdout — parsing anyway.');
    }
    durationMs = Date.now() - started;

    // Envelope from --output-format json: { result, is_error, total_cost_usd, usage, ... }
    let envelope;
    try { envelope = JSON.parse(stdout); }
    catch (e) { throw new Error('could not parse claude envelope JSON: ' + e.message + ' | ' + stdout.slice(0, 400)); }

    const resultText = typeof envelope.result === 'string' ? envelope.result : JSON.stringify(envelope.result || '');
    try { const m = resultText.match(/\{[\s\S]*\}/); verdict = JSON.parse(m ? m[0] : resultText); }
    catch (_) { verdict = { pass: null, flags: [], summary: 'verdict parse failed', parseError: true, raw: resultText.slice(0, 600) }; }
    apiCost = envelope.total_cost_usd ?? null;
  }

  // Fail-closed gate (S333 harden): never trust verdict.pass alone. An internally
  // inconsistent verdict (pass:true alongside a high-severity flag) must BLOCK, and
  // flags that didn't parse as an array count as unverified → block.
  const flagsArr = Array.isArray(verdict.flags) ? verdict.flags : [];
  // pipeline.114: a speech finding on words that are the named citizen's own page line is cleared, on the record.
  const ownPageCleared = clearOwnPageSpeech(flagsArr, reviewContext && reviewContext.pageLines);
  if (ownPageCleared.length) console.log('own-page speech cleared: ' + ownPageCleared.map(f => f.customId).join(', '));
  const highSevCount = flagsArr.filter(f => (f.severity || '').toLowerCase() === 'high').length;
  // The model's pass is "zero high-severity flags" (its own contract): with its only high findings cleared, it passes.
  const quoteFindingsAside = setAsideModelQuoteFindings(flagsArr);
  if (quoteFindingsAside.length) console.log('model quote findings set aside (not gated): ' + quoteFindingsAside.length);
  const modelPass = passAfterClear(verdict.pass, flagsArr, ownPageCleared.length + quoteFindingsAside.length);
  if ((ownPageCleared.length || quoteFindingsAside.length) && modelPass && verdict.pass !== true) {
    verdict.summary = 'Passed: the only failing finding(s) the model raised were on quoted words, which the model does not gate (' +
      ownPageCleared.length + ' on the citizen\'s own page, ' + quoteFindingsAside.length + ' set aside).';
  }

  // Deterministic blockers (S344) — these OVERRIDE a model pass. The judge model
  // approved a draft that leaked two POPIDs inside a whole-doc fence and carried a
  // python write_file() duplicate of itself; no model verdict should be able to
  // clear machine-detectable contamination.
  const detBlockers = [];
  detBlockers.push(...intakeBlockers);   // pipeline.45: INTAKE validity is part of clearance
  for (const j of scanStructuralJunk(draftText)) detBlockers.push({ severity: 'high', check: 'structural', issue: j });
  // pipeline.114: a shown page line quoted with its words changed.
  if (reviewContext && (reviewContext.pageLines || []).length) {
    const approvedTexts = ((reviewContext.manifest && reviewContext.manifest.approvedQuotes) || []).map(q => q.text)
      .concat(((reviewContext.manifest && reviewContext.manifest.approvedFacts) || []).map(f => f.text));
    const pageQuoteFindings = alteredPageQuotes(articleProseForReview(draftText), reviewContext.pageLines, approvedTexts);
    detBlockers.push(...pageQuoteFindings.filter(f => f.severity === 'high'));
    flagsArr.push(...pageQuoteFindings.filter(f => f.severity !== 'high'));   // a loose copy is a note on the record, not a fail
  }
  // groundedBy support (articleContamination.js, 2026-09-17 Chinatown/Caldera
  // false-positive fix): a blunt decay/safety phrase only blocks when the
  // packet carries no matching engine-anomaly signal, so this call needs the
  // same packet the writer saw, not just the desk hint.
  let worldLeakPacket;
  // pipeline.121 (agy 2026-11-29 #7): the writer's scan (cron-desk-run) reads the W3 state — the facts, the worker answers
  // and the page citations the writer was given — so this one does too; the W2 packet only when no state was passed.
  const leakPacketFile = ARTICLE_PACKET_FILE || PACKET_FILE;
  if (leakPacketFile) {
    try { worldLeakPacket = JSON.parse(fs.readFileSync(path.resolve(ROOT, leakPacketFile), 'utf8')); }
    catch (e) { log.warn('contamination-gate packet load failed (grounding check skipped): ' + e.message); }
  }
  const worldLeak = require('./articleContamination').scan(articleProseForReview(draftText), { desk: (DRAFT && path.basename(DRAFT).split('_')[0] === 'civic') || (PERSONA && /civic|firebrand|delaine|navarro|reyes|torres|mezran|noah-tan|shimizu|del-rio/i.test(PERSONA)) ? 'civic' : undefined, packet: worldLeakPacket });   // the draft's own desk, as the writer's scan has it
  for (const f of worldLeak.findings) {
    detBlockers.push({ severity: 'high', check: f.check, issue: f.issue });
  }
  if (detBlockers.length) {
    console.log('deterministic blockers: ' + detBlockers.map(d => d.check).join(', '));
    flagsArr.push(...detBlockers);
  }
  // pipeline.70 seam 5 — PAGE_CONTRADICTION rides as a MEDIUM flag: visible in the verdict and the
  // staged sidecar's rhea proof, never a fail ("held" = seen, not blocked; the gate has no third tier).
  for (const c of (intakeReport && intakeReport.pageContradictions) || []) {
    flagsArr.push({ severity: 'medium', check: 'page-contradiction',
      issue: c.name + ' is quoted ' + (c.quotePolarity > 0 ? 'for' : 'against') + ' ' + c.entity + ', but their own page at C' + c.cycle +
        ' (' + c.customId + ') runs the other way: “' + c.excerpt + '”' });
  }

  const gatePass = modelPass && Array.isArray(verdict.flags) && highSevCount === 0 && detBlockers.length === 0;

  const out = {
    draft: draftRel, cycle, backend: BACKEND, model: BACKEND === 'api' ? API_MODEL : MODEL,
    draftSha256: crypto.createHash('sha256').update(draftText).digest('hex'),
    pass: gatePass,
    flags: flagsArr,
    flagCount: Array.isArray(verdict.flags) ? verdict.flags.length : null,
    highSeverityCount: Array.isArray(verdict.flags) ? highSevCount : null,
    ownPageCleared: ownPageCleared.length,
    clearedFlags: ownPageCleared,
    quoteFindingsNotGated: quoteFindingsAside,
    summary: verdict.summary || '',
    review: verdict.review || (reviewContext ? {
      profileId: reviewContext.profile.id,
      canonIntegrity: gatePass ? 'pass' : 'revise',
      texture: 'not-returned',
    } : null),
    reviewProfile: reviewContext ? {
      id: reviewContext.profile.id,
      packageVersion: reviewContext.packageVersion,
      manifestId: reviewContext.audit.manifestId,
      lexicalObservations: reviewContext.audit.observations || [],
      pageLines: (reviewContext.pageLines || []).map(p => p.customId),
    } : null,
    nameCheck: nameCheck ? { verified: nameCheck.verified, unverified: nameCheck.unverified } : null,
    intake: intakeReport,
    apiCostUsd: apiCost,
    durationMs,
    parseError: verdict.parseError || false,
    ranAt: new Date().toISOString()
  };
  if (priorArcEvidence) {
    out.priorArcEvidence = {
      artifactClass: priorArcEvidence.requirement.artifactClass,
      sourceId: priorArcEvidence.requirement.sourceId,
      citationNumber: priorArcEvidence.requirement.citationNumber,
      currentAuthorityWins: true,
    };
  }

  fs.mkdirSync(COMPARE_DIR, { recursive: true });
  const base = path.basename(draftAbs).replace(/\.md$/, '');
  const outPath = path.join(COMPARE_DIR, base + '.rhea.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  // pipeline.77 (codex #1): the verdict is on disk BEFORE the optional shape score, which has a
  // deadline — a slow or failed score can neither hold Rhea's verdict back nor leave a stale one read.
  if (CONTRACT_SCORE) {
    if (BACKEND !== 'api') {
      out.contractScore = { error: 'contract score runs on the api backend only' };
    } else if (!(reviewContext && (reviewContext.contractProfile || reviewContext.profile || {}).articleContract)) {
      out.contractScore = { error: 'no seat contract in the review profile' };
    } else {
      try {
        const cprof = reviewContext.contractProfile || reviewContext.profile;
        const cp = buildContractPrompt(cprof, articleProseForReview(draftText));
        const cr = await callOpenRouter(API_MODEL, cp.system, cp.user, CONTRACT_TIMEOUT_MS);
        // draftSha256: the grade is bound to the bytes it judged (codex .79 #1).
        out.contractScore = Object.assign(parseContractScore(cr.text, cprof, cp.words), { model: API_MODEL, draftSha256: out.draftSha256 });
        const rates = API_RATES[API_MODEL] || API_RATES._default;
        out.contractScore.costUsd = +(((cr.usageIn / 1e6) * rates[0]) + ((cr.usageOut / 1e6) * rates[1])).toFixed(4);
        console.log('contract score: ' + (out.contractScore.error || out.contractScore.score + '/' + (out.contractScore.max || 4) + ' — ' + (out.contractScore.short || 'nothing short')));
      } catch (e) { out.contractScore = { error: 'contract score call failed: ' + e.message }; }
    }
  }

  if (out.contractScore) fs.writeFileSync(outPath, JSON.stringify(out, null, 2));

  console.log('\n--- rhea verdict ---');
  console.log(JSON.stringify(out, null, 2));
  console.log('\nverdict → ' + path.relative(ROOT, outPath) + '  (' + durationMs + 'ms)');

  // Exit code: 0 = pass, 2 = flagged/fail, 3 = parse error (so an orchestrator can branch)
  process.exit(out.parseError ? 3 : (out.pass === true ? 0 : 2));
}

if (require.main === module) {
  Promise.resolve().then(() => main())
    .catch(err => { log.error('Fatal: ' + err.message); process.exit(1); });
}

module.exports = {
  buildPrompt,
  buildApiPrompt,
  withVerifiedShowHistory,
  loadReviewContext,
  articleProseForReview,
  scanEngineVerbiage,
  scanStructuralJunk,
  contractWordFloor, contractWordCount, buildContractPrompt, parseContractScore, // pipeline.77
  pageLinesFromManifest, journalLinesFromManifest, PAGE_LINE_CAP, pageTokensFromFacts, draftNamesOwner, clearOwnPageSpeech, setAsideModelQuoteFindings, passAfterClear, alteredPageQuotes, // pipeline.85; journal lines pipeline.111
};
