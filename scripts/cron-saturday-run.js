#!/usr/bin/env node
/**
 * cron-saturday-run.js — pipeline.45 Phase 3: the Saturday run.
 * Plan: docs/plans/2026-08-04-newsroom-canon-flow.md §Phase 3 (one cron, six
 * steps, in order). This script is the spine; each step is a discrete,
 * separately-runnable stage.
 *
 *   1 audit    — EIC accuracy audit → eic_scorecard_c{N}.{json,md} (the %-to-90
 *                answer; graduation window per plan §Phase 4). LLM: gemini-flash
 *                + deterministic INTAKE-name ledger re-check (hard fail class).
 *   2 curate   — pipeline.122: one world read per eligible piece (LLM: gemini-flash, cached by
 *                article hash → world_reads_c{N}.json), then the format: civic, sports, undocked,
 *                lives, culture + four open, one slot per reporter → edition_curation_c{N}.json.
 *                Canon-violations never publish.
 *   3 narrate  — Mags narrates the Pulse from the curated set (Sonnet, the one
 *                voice-critical call) → cycle_pulse_c{N}.md
 *   3b attach  — engine.270: an untagged staged article that prints a registry
 *                storyline's name in its hood joins it (`referenced`, sidecar
 *                intake only; --apply writes, curation never reads it)
 *   4 publish  — canon door: assemble editions/cycle_pulse_c{N}.txt; --apply
 *   4b coverage — rate the published edition into Edition_Coverage_Ratings
 *                (pipeline.62); non-fatal, pre-flight catches a miss next cycle
 *                runs ingestEdition + permanent-NotebookLM source add
 *   4c remember — the Pulse she narrated lands in her own memory store (`mags`), one
 *                document per Cycle, only after the canon door published it (pipeline.100)
 *   5 sweep    — per-article canon ingest (ALL staged, curated or not); then
 *                retracts canon-violations and any weekday-ingested id the
 *                canon set no longer holds
 *   5b index   — rebuild archive/ARTICLE_INDEX.jsonl (pipeline.84; --apply writes, non-blocking)
 *   6 sheets   — Citizen_Media_Usage rows from the INTAKE sidecar
 *
 *   daily      — not part of the Saturday chain: `--step daily --apply`, M–F
 *                18:50 after wake 3, upserts the gate-passed Articles not yet
 *                in the store (same customId as the sweep; builder 2026-10-20)
 *
 * Seats built 2026-08-05 (narrator design adopted — docs/research/
 * 2026-08-04-mags-as-narrator.md). Steps 1-3 write local artifacts only and
 * run without --apply; steps 4-6's external writes stay --apply-gated.
 *
 * Consumer contracts (plan §Phase 1 spec detail):
 * - Sweep: one Supermemory document per article. customId
 *   `article-c<cycle>-<stem>` (engine.91 T1 scheme — Supermemory upserts on
 *   customId, re-runs are idempotent; the sessionSummaryToSupermemory.js
 *   precedent). containerTags: bay-tribune + journalist-<bylinePopid> +
 *   cycle-<N> + <desk>. Metadata (flat strings): byline, bylinePopid, desk,
 *   cycle, popids, hoods, storylines, status.
 * - Sheets: INTAKE names → usage rows. Bind (2026-08-05, engine-sheet) against
 *   EMERGENCE_USAGE_TYPES (phase05-citizens/processAdvancementIntake.js):
 *   subject → 'featured', mentioned → 'mentioned'. quoted-source rows are
 *   NEVER written here — citizenVoice --record already wrote that class at
 *   wake 2 (double-count guard). Header-mapped + dup-checked like
 *   recordBylineUsage; Timestamp is sim clock ('C<n>'), never Gregorian.
 *
 * Usage:
 *   node scripts/cron-saturday-run.js [--cycle 102] [--apply]        # full run
 *   node scripts/cron-saturday-run.js --step audit [--cycle 102]     # one step
 *   (--cycle optional — defaults to lib/getCurrentCycle, the engine.81 truth
 *    source; the Saturday crontab entry passes no cycle and no step)
 *
 * DRY-RUN IS THE DEFAULT (engine.91 T2 convention): without --apply nothing
 * posts to Supermemory and nothing writes a sheet — the run prints what it
 * would do. Supermemory ingest + sheet writes are approval-gated operations;
 * the cron entry (not yet wired) will carry --apply once Mike greenlights.
 */

'use strict';

require('../lib/env');
const fs = require('fs');
const path = require('path');
const https = require('https');
const crypto = require('crypto');
const articleContamination = require('./articleContamination');
const { readerCopy } = require('../lib/articleIntake');   // canon content is article prose; the INTAKE register lives in the metadata

const ROOT = path.resolve(__dirname, '..');
const STAGED = path.join(ROOT, 'output', 'cron-compare', 'staged');
const CONTAINER_TAG = 'bay-tribune';
const API_HOST = 'api.supermemory.ai';
const API_KEY = process.env.SUPERMEMORY_CC_API_KEY;

// Accepts BOTH `--flag value` and `--flag=value`. It used to read only the
// spaced form, and an unrecognised `--step=publish` fell through to the default
// — which is "run the whole chain". Combined with --apply that silently ran
// every step, publish included, when one step was asked for (hit live
// 2026-08-31). A flag this script gets wrong writes canon, so it takes both.
function arg(flag, def) {
  const eq = process.argv.find(a => a.indexOf(flag + '=') === 0);
  if (eq) return eq.slice(flag.length + 1) || def;
  const i = process.argv.indexOf(flag);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const APPLY = process.argv.includes('--apply');
// --waive-style-gate "<reason>" — recovery-batch override (Mike-direct 2026-08-15,
// post-wipe heat-slice rebuild in progress). Skips ONLY isCodeRenderedBrief
// (prose-voice classifier). Rhea pass-hash + contamination scan stay hard gates,
// no waiver path exists for either — this flag cannot make an unverified or
// contaminated article publishable, only a factually-verified one that reads
// in "auditor voice" instead of narrative voice.
const WAIVE_STYLE_GATE_REASON = arg('--waive-style-gate', null);

// USAGE-TYPE BIND (see header): INTAKE role → Citizen_Media_Usage UsageType.
// engine.152/S412 (builder 2026-09-02): quoted citizens are credited HERE, at the canon door —
// the interview wake (citizenVoice --record) writes the page + a reflection row, never a usage
// row, so 'quoted-source' had fallen on the floor since the handoff (0 credits, C90→C105).
const ROLE_TO_USAGE = { subject: 'featured', mentioned: 'mentioned', 'quoted-source': 'quoted' };

// ---------------------------------------------------------------------------
// Staged-set reader — every .staged.json for the cycle, with its article text.
// ---------------------------------------------------------------------------
// pipeline.121 (builder 2026-11-29: "your rec, it reporting i paid for"): a list inside a reported piece — Carmen's
// nine-seat roll call, C117 — is reporting. The write stage has logged `fact-list` as a note since pipeline.62; the canon
// door now reads it the same way, so a staged piece is never dropped here for it. The voice tells still keep a brief out.
function isCodeRenderedBrief(articleText) {
  const shape = require('./livedArticleShape').isSummaryArticle(articleText);
  return shape.fail && shape.reasons.some(r => r !== 'fact-list');
}

// The write wake scans against its packet, so a phrase grounded by the story's
// own assignment (articleContamination `groundedBy`) stages clean; this door
// re-scanned with no packet and would turn the same Article away. Read the
// SAME packet the write wake scanned against. pipeline.78 (codex #3): the root
// `.state.json` is rewritten by every later write of the base, so a filing's
// own copy (staged-packets/, bound at stage time) comes first; the root state
// is used only when its manifest is the one Rhea proved. Otherwise no packet —
// the strict reading.
function stagedWritePacket(side) {
  const intake = require('../lib/articleIntake');
  const art = path.basename(String(side && side.article || ''));
  if (!/\.staged(?:-\d{3,4})?\.md$/.test(art)) return null;
  const want = side.rhea && side.rhea.manifestId || null;
  const idOf = st => st && st.manifest && st.manifest.id || null;
  const read = file => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; } };
  const bound = read(path.join(ROOT, 'output', 'cron-compare', 'staged-packets', intake.stagedPacketName(art)));
  if (bound && (!want || idOf(bound) === want)) return bound;
  const base = art.replace(/\.staged(?:-\d{3,4})?\.md$/, '');
  const root = read(path.join(ROOT, 'output', 'cron-compare', base + '.state.json'));
  return root && want && idOf(root) === want ? root : null;
}

// pipeline.79 (builder 2026-10-15: "highlight the best articles of the week on Saturday") —
// the seat-contract grade (0-4) of THESE bytes: the sidecar's own proof first, else the root
// verdict only when it proved the same hash. null = never graded (pre-loop filings, lore).
function stagedGrade(side, fallbackVerdict, articleSha256) {
  for (const proof of [side && side.rhea, fallbackVerdict]) {
    if (!proof || proof.pass !== true || proof.draftSha256 !== articleSha256) continue;
    const cs = proof.contractScore;
    // codex .79 #1: the score must be for these bytes (when it carries its own hash) and in range.
    if (cs && cs.draftSha256 && cs.draftSha256 !== articleSha256) continue;
    // From 2026-11-11 the close is not graded: a score carries max 3; older scores carry none and are out of 4.
    // Both rank on the 0-4 scale so a week that straddles the change compares like with like.
    const max = cs && cs.max === 3 ? 3 : 4;
    if (cs && Number.isInteger(cs.score) && cs.score >= 0 && cs.score <= max) return max === 4 ? cs.score : Math.round(cs.score * 400 / max) / 100;
  }
  return null;
}

function verifyStagedProof(side, articleText, fallbackVerdict) {
  if (!side || side.status !== 'staged') return { ok: false, reason: 'sidecar status is not staged' };
  const articleSha256 = crypto.createHash('sha256').update(articleText).digest('hex');
  const proofs = [side.rhea, fallbackVerdict].filter(Boolean);
  const matched = proofs.find(proof => proof.pass === true && proof.draftSha256 === articleSha256);
  if (!matched) {
    const passed = proofs.some(proof => proof.pass === true);
    return { ok: false, reason: passed ? 'Rhea pass hash does not match staged Article' : 'no exact Rhea pass proof' };
  }
  const contamination = articleContamination.scan(articleText, { desk: side.desk, packet: stagedWritePacket(side) });
  if (contamination.fail) {
    return { ok: false, articleSha256,
      reason: 'deterministic world-contamination blocker failed', contamination };
  }
  if (isCodeRenderedBrief(articleText)) {
    if (WAIVE_STYLE_GATE_REASON) {
      console.log('[waived] style gate bypassed for Rhea-verified, contamination-clean article — reason: ' + WAIVE_STYLE_GATE_REASON);
      return { ok: true, articleSha256, contamination, styleGateWaived: true };
    }
    return { ok: false, articleSha256,
      reason: 'code-rendered source/records brief is not an Article' };
  }
  return { ok: true, articleSha256, contamination };
}

function loadArcSeeds(cycle) {
  const COMPARE = path.join(ROOT, 'output', 'cron-compare');
  const out = [];
  if (!fs.existsSync(COMPARE)) return out;
  for (const f of fs.readdirSync(COMPARE).sort()) {
    if (!f.endsWith('_arc.json')) continue;
    let side;
    try { side = JSON.parse(fs.readFileSync(path.join(COMPARE, f), 'utf8')); } catch (_) { continue; }
    if (!side || side.status !== 'arc-seed') continue;
    if (String(side.cycle) !== String(cycle)) continue;
    if (!(side.quotes || []).length) continue;
    out.push({
      stem: f.replace(/\.json$/, ''),
      sidecar: {
        desk: side.desk,
        cycle: side.cycle,
        intake: {
          storylines: side.storyline ? [side.storyline] : [],
          hoods: side.hood ? [side.hood] : [],
          names: side.quotes.map(q => ({
            name: q.name, popid: q.pop, role: 'quoted-source'
          }))
        }
      },
      text: side.quotes.map(q => q.name + ': ' + q.quote).join('\n')
    });
  }
  return out;
}

const STAGED_SIDECAR_BY_STEM = new Map();   // stem -> the sidecar file loadStagedSet read it from

function loadStagedSet(cycle) {
  const out = [];
  const keptOut = [];   // pipeline.121: a staged piece kept out of canon is written down, so the feedback list shows it
  const seenSha = new Set(); // pipeline.78: one Article under two sidecar names lands once
  const seenStem = new Set();
  if (!fs.existsSync(STAGED)) return out;
  for (const f of fs.readdirSync(STAGED).sort()) {
    const named = require('../lib/articleIntake').parseStagedSidecar(f); // pipeline.78: plain or S492 suffix
    if (!named) continue;
    let side;
    try { side = JSON.parse(fs.readFileSync(path.join(STAGED, f), 'utf8')); } catch (_) { continue; }
    if (String(side.cycle) !== String(cycle)) continue;
    const artPath = path.resolve(ROOT, side.article || '');
    if (path.dirname(artPath) !== STAGED) {
      console.log('[skip] staged sidecar points outside staged/: ' + f);
      continue;
    }
    if (!fs.existsSync(artPath)) { console.log('[skip] sidecar without article: ' + f); continue; }
    const text = fs.readFileSync(artPath, 'utf8');
    let fallbackVerdict = null;
    try {
      fallbackVerdict = JSON.parse(fs.readFileSync(path.join(ROOT, 'output', 'cron-compare',
        named.base + '.rhea.json'), 'utf8'));   // the root verdict carries the base name
    } catch (_) { /* reconciled sidecars carry the proof inline */ }
    const proof = verifyStagedProof(side, text, fallbackVerdict);
    if (!proof.ok) {
      console.log('[skip] unproved staged Article ' + f + ': ' + proof.reason);
      keptOut.push({ sidecar: f, reason: proof.reason });
      continue;
    }
    if (seenSha.has(proof.articleSha256)) { console.log('[skip] duplicate Article bytes under a second sidecar: ' + f); continue; }
    seenSha.add(proof.articleSha256);
    // pipeline.78 (codex #2): X.staged-2316 and a plain X-2316.staged both read stem X-2316 —
    // a second filing on a taken stem gets its bytes' hash so two articles never share a customId.
    let stem = named.stem;   // X, or X-HHMM for a suffixed filing — distinct canon customIds
    if (seenStem.has(stem)) {
      stem += '-' + proof.articleSha256.slice(0, 8);
      console.log('[stem] ' + f + ' collides with an earlier filing — landing as ' + stem);
    }
    seenStem.add(stem);
    STAGED_SIDECAR_BY_STEM.set(stem, f);
    out.push({
      stem,
      sidecarFile: f,
      grade: stagedGrade(side, fallbackVerdict, proof.articleSha256),
      sidecar: side,
      text,
      articleSha256: proof.articleSha256
    });
  }
  // the record of what this read kept out (cronFeedback reads it); a later read with none clears it
  const keptPath = path.join(ROOT, 'output', 'cron-compare', 'kept-out-c' + cycle + '.json');
  // written only when it changed, so a daily re-read of last Cycle (lateFilings) does not keep an old record inside the
  // feedback list's 7-day window (agy tasks 7-15 #4)
  const keptText = JSON.stringify({ cycle: String(cycle), keptOut }, null, 2);
  if (keptOut.length || fs.existsSync(keptPath)) {
    try { if (!fs.existsSync(keptPath) || fs.readFileSync(keptPath, 'utf8') !== keptText) fs.writeFileSync(keptPath, keptText); } catch (_) { /* a record, never a blocker */ }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Step 5 — Supermemory sweep (per-article, idempotent via customId upsert).
// ---------------------------------------------------------------------------
function articleCustomId(cycle, stem) {
  const id = 'article-c' + cycle + '-' + stem;
  if (id.length <= 100) return id; // Supermemory customId hard cap
  // Found live 2026-08-15: a long stem (doubled "benchmark-benchmark" in the
  // source filename) produced a 102-char id and the API rejected it with a
  // plain 400, no upsert, no retry. Truncate + hash suffix so it always fits
  // and stays unique even if two long stems share a long common prefix.
  const prefix = 'article-c' + cycle + '-';
  const hash = crypto.createHash('sha256').update(stem).digest('hex').slice(0, 8);
  const budget = 100 - prefix.length - 1 - hash.length;
  return prefix + stem.slice(0, budget) + '-' + hash;
}

function articleDoc(cycle, entry) {
  const s = entry.sidecar;
  const intake = s.intake || null;
  const tags = [CONTAINER_TAG];
  if (s.bylinePopid) tags.push('journalist-' + s.bylinePopid);
  tags.push('cycle-' + cycle);
  if (s.desk) tags.push(s.desk);
  const meta = {
    title: entry.stem,
    source: 'saturday-sweep',
    status: 'canon',
    cycle: String(cycle)
  };
  if (s.byline) meta.byline = s.byline;
  if (s.bylinePopid) meta.bylinePopid = s.bylinePopid;
  if (s.desk) meta.desk = s.desk;
  if (intake) {
    const pops = (intake.names || []).map(n => n.popid).filter(Boolean);
    if (pops.length) meta.popids = pops.join(',');
    if ((intake.hoods || []).length) meta.hoods = intake.hoods.join(',');
    if ((intake.storylines || []).length) meta.storylines = intake.storylines.map(x => x.slug).join(',');
  }
  // Canon search reads prose. The INTAKE register (names, claims, source cites,
  // self-score) is already carried as filterable metadata above, and as its own
  // chunk it shows up beside the prose in name searches (builder 2026-10-08).
  return { customId: articleCustomId(cycle, entry.stem), containerTags: tags, metadata: meta, content: readerCopy(entry.text) };
}

function postDocument(doc) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify(doc);
    const req = https.request({
      hostname: API_HOST, path: '/v3/documents', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + API_KEY,
        'Content-Length': Buffer.byteLength(payload) }
    }, res => {
      let data = '';
      res.on('data', c => { data += c; });
      res.on('end', () => (res.statusCode >= 200 && res.statusCode < 300)
        ? resolve({ status: res.statusCode })
        : reject(new Error('HTTP ' + res.statusCode + ': ' + data.slice(0, 200))));
    });
    req.on('error', reject);
    req.write(payload); req.end();
  });
}

// Shared by sweep/sheets/signals — stepCurate already excludes canon-violation
// verdicts from the curated Edition, but these three steps called
// loadStagedSet(cycle) directly with no such filter, so a confirmed
// canon-violation article (Rhea-passed but factually wrong per the EIC audit)
// could still reach Supermemory canon, Citizen_Media_Usage, and storyline
// signals even after being correctly excluded from curation. Found live
// 2026-08-15: sweep upserted Elliot Graye's wrong-venue Claire Ashford piece
// to Supermemory before this fix landed; deleted by hand, see session record.
function loadStagedSetExcludingCanonViolations(cycle) {
  return excludeCanonViolations(loadStagedSet(cycle),
    readJsonSafe(path.join(ROOT, 'output', 'eic_scorecard_c' + cycle + '.json')));
}

// Pure: the staged set minus the EIC audit's canon-violation stems.
function excludeCanonViolations(set, scorecard) {
  if (!scorecard) return set; // no audit run yet — nothing to exclude by
  const violations = new Set(scorecard.articles.filter(a => a.verdict === 'canon-violation').map(a => a.stem));
  return set.filter(e => !violations.has(e.stem));
}

// Step 5b — the master article index (pipeline.84 Task 3, plan docs/plans/2026-10-19-bay-tribune-master-index.md):
// rebuilt from the repo's editions, archive and staged sidecars. A local artifact: --apply writes
// archive/ARTICLE_INDEX.jsonl, a dry run prints the counts only.
function stepIndex() {
  console.log('--- step 5b: master article index ---');
  const args = [path.join(ROOT, 'scripts', 'buildArticleIndex.js')].concat(APPLY ? ['--write'] : []);
  require('child_process').execFileSync(process.execPath, args, { cwd: ROOT, stdio: 'inherit' });
}

async function stepSweep(cycle) {
  console.log('--- step 5: Supermemory sweep (per-article, every gate-passed article) ---');
  // Canon is every article that passed the Rhea gate, minus the EIC audit's
  // canon-violations (builder correction 2026-10-20, verbatim in the 09-07 plan
  // Task 7c). The Saturday print pick is grades, the highlight and MEDIA usage —
  // never a canon gate. The S433 cut that scoped this to the curated stems was a
  // misread and is reverted; the sweep no longer reads edition_curation at all.
  const scorecard = readJsonSafe(path.join(ROOT, 'output', 'eic_scorecard_c' + cycle + '.json'));
  const set = excludeCanonViolations(loadStagedSet(cycle), scorecard);
  if (!API_KEY && APPLY) throw new Error('SUPERMEMORY_CC_API_KEY missing');
  let swept = 0;
  if (!set.length) console.log('no gate-passed articles for c' + cycle);
  for (const entry of set) {
    const doc = articleDoc(cycle, entry);
    if (!APPLY) {
      console.log('(dry-run) would upsert ' + doc.customId + ' tags=[' + doc.containerTags.join(', ') + ']' +
        ' meta.popids=' + (doc.metadata.popids || '-'));
      continue;
    }
    await postDocument(doc);
    console.log('upserted ' + doc.customId);
    swept++;
  }
  console.log((APPLY ? swept : set.length) + ' article(s) ' + (APPLY ? 'swept' : 'in dry-run scope'));
  const { retracted, retractFailed } = await retractFromStore(cycle, set, scorecard);
  return { swept, retracted, retractFailed };
}

// ---------------------------------------------------------------------------
// Daily canon ingest (builder 2026-10-20, relayed by research-build): M–F after
// wake 3, the gate-passed Articles go to the store the evening they stage, so
// the journalists' tools see earlier pieces before Saturday. Same doc and
// customId as the sweep — Saturday's upsert of the same bytes is a no-op.
// Staging and the Saturday selection are untouched. The state file (customId
// -> Article sha256) posts only what is new or rewritten since the last run,
// and tells the sweep what a weekday put in the store.
// ---------------------------------------------------------------------------
const DAILY_STATE = path.join(ROOT, 'output', 'canon-daily-ingest-state.json');

function loadDailyState() {
  const s = readJsonSafe(DAILY_STATE);
  return s && s.ingested ? s : { ingested: {} };
}

function saveDailyState(state) {
  fs.writeFileSync(DAILY_STATE, JSON.stringify(state, null, 2) + '\n');
}

// Pure: the entries whose bytes the store does not hold yet.
function dailyPending(cycle, set, state) {
  return set.filter(e => {
    const had = state.ingested[articleCustomId(cycle, e.stem)];
    return !had || had.sha256 !== e.articleSha256;
  });
}

async function stepDaily(cycle) {
  console.log('--- daily: canon ingest of the gate-passed Articles staged so far ---');
  // A late-fire week can already hold this Cycle's scorecard; its violations never post.
  const set = loadStagedSetExcludingCanonViolations(cycle);
  const state = loadDailyState();
  const pending = dailyPending(cycle, set, state);
  console.log(set.length + ' gate-passed for c' + cycle + ', ' + pending.length + ' not yet in the store');
  // pipeline.121 (agy 2026-11-29 #12): Ines's Sunday wakes file under the closing Cycle after its Saturday sweep, and this
  // step reads only the new Cycle — so every Sunday piece stayed out of canon. The last Cycle's filings staged after its
  // edition published ride with the first weekday run of the new one.
  const late = lateFilings(Number(cycle) - 1, state);
  if (late.length) console.log(late.length + ' late filing(s) of c' + (Number(cycle) - 1) + ' staged after its sweep, not yet in the store');
  if (late.length && !API_KEY && APPLY) throw new Error('SUPERMEMORY_CC_API_KEY missing');   // agy tasks 7-15 #4
  if (pending.length && !API_KEY && APPLY) throw new Error('SUPERMEMORY_CC_API_KEY missing');
  let ingested = 0;
  for (const [c, entry] of pending.map(e => [cycle, e]).concat(late.map(e => [Number(cycle) - 1, e]))) {
    const doc = articleDoc(c, entry);
    if (!APPLY) { console.log('(dry-run) would upsert ' + doc.customId); continue; }
    await postDocument(doc);
    state.ingested[doc.customId] = { cycle: String(c), sha256: entry.articleSha256 };
    saveDailyState(state);
    console.log('upserted ' + doc.customId);
    ingested++;
  }
  return { ingested };
}

// The closing Cycle's gate-passed filings staged after its edition published (its sweep ran then) and not yet posted.
function lateFilings(prev, state) {
  if (!(prev > 0)) return [];
  const marker = path.join(ROOT, 'output', 'edition_published_c' + prev + '.json');
  if (!fs.existsSync(marker)) return [];
  const sweptAt = fs.statSync(marker).mtimeMs;
  return dailyPending(prev, loadStagedSetExcludingCanonViolations(prev), state)
    .filter(e => { try { return fs.statSync(path.join(STAGED, e.sidecarFile)).mtimeMs > sweptAt; } catch (_) { return false; } });
}

// Pure: what Saturday takes back out of the store — every canon-violation stem
// (404 when no weekday posted it), and every id a weekday posted for this Cycle
// that the sweep's canon set no longer holds (a proof that stopped verifying, a
// collision suffix that moved to another filing). Never an id the sweep keeps.
function retractionIds(cycle, canonSet, scorecard, state) {
  const keep = new Set(canonSet.map(e => articleCustomId(cycle, e.stem)));
  const out = new Set();
  for (const a of (scorecard && scorecard.articles) || []) {
    if (a.verdict === 'canon-violation') out.add(articleCustomId(cycle, a.stem));
  }
  for (const [id, rec] of Object.entries(state.ingested)) {
    if (rec.cycle === String(cycle)) out.add(id);
  }
  return [...out].filter(id => !keep.has(id));
}

// The Aug 15 wrong-venue piece was removed by hand; with the daily ingest the
// EIC verdict lands after the article is already in the store, so the sweep
// removes it. A failed delete keeps its state entry for the --step sweep re-run.
async function retractFromStore(cycle, canonSet, scorecard) {
  const { deleteDocument } = require('./ingestEdition');
  const state = loadDailyState();
  const ids = retractionIds(cycle, canonSet, scorecard, state);
  const retractFailed = [];
  let retracted = 0;
  for (const id of ids) {
    if (!APPLY) { console.log('(dry-run) would retract ' + id); continue; }
    const r = await deleteDocument(id);
    if (r.status >= 200 && r.status < 300) { console.log('retracted ' + id); retracted++; }
    else if (r.status !== 404) {
      console.error('[RETRACT FAILED] ' + id + ' → HTTP ' + r.status + ': ' + String(r.body).slice(0, 200));
      retractFailed.push(id);
    }
  }
  if (APPLY) {
    // The Cycle is closed: every other daily entry for it was just re-upserted as canon.
    for (const [id, rec] of Object.entries(state.ingested)) {
      if (rec.cycle === String(cycle) && !retractFailed.includes(id)) delete state.ingested[id];
    }
    saveDailyState(state);
  }
  console.log(ids.length + ' retraction candidate(s), ' + (APPLY ? retracted + ' removed from the store' : 'dry run'));
  return { retracted, retractFailed };
}

// ---------------------------------------------------------------------------
// Step 6 — sheet ingest: usage rows from the sidecar intake.
// ---------------------------------------------------------------------------
function usageRowsFor(entry) {
  const intake = entry.sidecar.intake;
  if (!intake) return [];
  const rows = [];
  for (const n of (intake.names || [])) {
    const usageType = ROLE_TO_USAGE[n.role];
    if (!usageType) continue;
    if (!n.popid) continue;               // unresolved/ambiguous — no fame credit on a guess
    rows.push({ name: n.name, popid: n.popid, usageType, context: entry.stem, snippet: citationSnippet(entry.text, n.name) });
  }
  return rows;
}

// engine.152 (S412): the sentences of the article that name the citizen — what the
// light classifier reads. Pure. Empty when the name is not in the text.
function citationSnippet(text, name) {
  const body = String(text || '').replace(/\s+/g, ' ');
  const nm = String(name || '').trim();
  if (!nm || body.indexOf(nm) < 0) return '';
  const last = nm.split(' ').pop();
  const sentences = body.split(/(?<=[.!?])\s+/);
  const hits = sentences.filter(s => s.indexOf(nm) >= 0 || (last.length > 3 && s.indexOf(last) >= 0));
  return hits.slice(0, 4).join(' ').slice(0, 1200);
}

// pipeline.79 (builder 2026-10-15: print is "where journalist usage for tiers come from") —
// each printed filing earns its author 'byline-published' (processAdvancementIntake engine.88:
// MEDIA climbs on these alone). ingestPublishedEntities' ARTICLE TABLE path never matched this
// edition shape, so none were written after C102. Context = the stem, like byline-landed.
// Builder ruling 2026-10-16 ("the cycle pulse that mags runs accounts for the only
// usagecount recorded"): a citizen earns coverage credit only from the filings the Cycle
// Pulse printed — the canon door's own record (edition_published_c<N>.json, the same set
// byline-published reads). No record, no credit. Pure.
function printedStems(cycle) {
  const pub = readJsonSafe(path.join(ROOT, 'output', 'edition_published_c' + cycle + '.json'));
  if (!pub || !Array.isArray(pub.selected)) return null;
  return new Set(pub.selected);
}
function printedOnly(set, printed) {
  if (!printed) return [];
  return (set || []).filter(e => e && printed.has(e.stem));
}

function bylinePublishedRows(cycle, set) {
  // Credit only what the canon door published (stepPublish writes this after ingest + notebook).
  const pub = readJsonSafe(path.join(ROOT, 'output', 'edition_published_c' + cycle + '.json'));
  if (!pub || !Array.isArray(pub.selected)) {
    console.log('[byline-published] none: c' + cycle + ' edition not published (recover: --step publish --apply, then --step sheets --apply)');
    return [];
  }
  const printed = new Set(pub.selected);
  return set.filter(e => printed.has(e.stem) && e.sidecar.byline)
    .map(e => ({ name: e.sidecar.byline, popid: e.sidecar.bylinePopid || null,
      usageType: 'byline-published', context: e.stem, snippet: '', byline: true }));
}

// The engine credits by name (processAdvancementIntake splitUsageName_: one leading honorific off,
// then First Last). A byline row lands only when that name is the sidecar's own POPID on the
// ledger — a miss or a mismatch is loud and skipped, never a credit to the wrong citizen.
function bylineResolves(row, ledger) {
  const h = ledger[0] || [];
  const iP = h.indexOf('POPID'), iF = h.indexOf('First'), iL = h.indexOf('Last');
  const norm = x => String(x || '').toLowerCase().replace(/[^a-z\s'-]/g, '').replace(/\s+/g, ' ').trim();
  const name = norm(String(row.name).replace(/^\s*[A-Za-z]{1,5}\.\s+/, ''));
  const hits = ledger.slice(1).filter(r => norm(r[iF] + ' ' + r[iL]) === name);
  if (hits.length !== 1) return { ok: false, why: hits.length ? 'ambiguous name (' + hits.length + ' ledger rows)' : 'name not on the ledger' };
  if (row.popid && String(hits[0][iP]).trim() !== String(row.popid).trim()) {
    return { ok: false, why: 'name resolves to ' + hits[0][iP] + ', sidecar says ' + row.popid };
  }
  return { ok: true, popid: String(hits[0][iP]).trim() };
}

async function stepSheets(cycle) {
  console.log('--- step 6: Citizen_Media_Usage ingest from INTAKE ---');
  const set = loadStagedSetExcludingCanonViolations(cycle);
  const printed = printedStems(cycle);
  if (!printed) console.log('[coverage] none: c' + cycle + ' edition not published — the Pulse is the only usage door (recover: --step publish --apply, then --step sheets --apply)');
  else console.log('[coverage] crediting ' + printedOnly(set, printed).length + ' printed filing(s) of ' + set.length + ' staged');
  const wanted = printedOnly(set, printed).flatMap(e => usageRowsFor(e)).concat(bylinePublishedRows(cycle, set));
  if (!wanted.length) { console.log('no INTAKE usage rows for c' + cycle); return { written: 0 }; }
  if (!APPLY) {
    for (const w of wanted) console.log('(dry-run) would append: ' + w.name + ' | ' + w.usageType + ' | ' + w.context + (w.snippet ? ' | light: (classified on --apply)' : ' | light: no snippet'));
    const bylined = new Set(wanted.filter(w => w.byline).map(w => w.name));
    if (bylined.size) console.log('(dry-run) would append a printed-reporter row to Reflection_Intake for: ' + [...bylined].join(', ') + ' (one per reporter, POPID resolved on --apply)');
    console.log(wanted.length + ' row(s) in dry-run scope');
    return { written: 0 };
  }
  const sheets = require(path.join(ROOT, 'lib', 'sheets'));
  const data = await sheets.getRawSheetData('Citizen_Media_Usage');
  const h = data[0] || [];
  const iN = h.indexOf('CitizenName'), iT = h.indexOf('UsageType'), iC = h.indexOf('Context');
  if (wanted.some(w => w.byline)) {
    const ledger = await sheets.getRawSheetData('Simulation_Ledger');
    for (let i = wanted.length - 1; i >= 0; i--) {
      if (!wanted[i].byline) continue;
      const r = bylineResolves(wanted[i], ledger);
      if (!r.ok) { console.error('[byline-published] SKIPPED ' + wanted[i].name + ' (' + wanted[i].context + '): ' + r.why); wanted.splice(i, 1); }
      else wanted[i].ledgerPopid = r.popid;   // engine.347: the printed-reporter row lands on this POPID
    }
  }
  // engine.152: classify the light each citation casts (cheap model, one call per row).
  // A failed or absent judgment leaves the cell blank — the engine reads blank as neutral.
  const { classifyCitationLight } = require(path.join(ROOT, 'lib', 'reflectionClassifier'));
  for (const w of wanted) {
    if (w.byline) continue;   // the author's own work is never coverage of them (engine.152)
    const res = await classifyCitationLight(w.name, w.snippet);
    w.sentiment = res.light || '';
    console.log('light: ' + w.name + ' -> ' + (res.light || '(unclassified: ' + String(res.raw).slice(0, 60) + ')'));
  }
  if (iN < 0 || iT < 0) throw new Error('Citizen_Media_Usage headers missing CitizenName/UsageType');
  const { modelFreeStem } = require(path.join(ROOT, 'lib', 'mags'));   // pipeline.99: both forms match
  const existing = new Set(data.slice(1).map(r =>
    [String(r[iN] || '').trim(), String(r[iT] || '').trim(), iC < 0 ? '' : modelFreeStem(String(r[iC] || '').trim())].join('|')));
  const rows = [];
  for (const w of wanted) {
    if (existing.has([w.name, w.usageType, modelFreeStem(w.context)].join('|'))) { console.log('dup skip: ' + w.name + ' | ' + w.context); continue; }
    rows.push(h.map(col => {
      switch (String(col).trim()) {
        case 'Timestamp':   return 'C' + cycle;      // sim clock, never Gregorian
        case 'Cycle':       return String(cycle);
        case 'CitizenName': return w.name;
        case 'UsageType':   return w.usageType;
        case 'Context':     return modelFreeStem(w.context);
        case 'Reporter':    return w.byline ? w.name : entryByline(w.context);
        case 'Sentiment':   return w.sentiment || '';   // engine.152
        default:            return '';
      }
    }));
  }
  if (rows.length) await sheets.appendRows('Citizen_Media_Usage', rows);
  console.log(rows.length + ' row(s) appended (' + (wanted.length - rows.length) + ' dup-skipped)');
  const printedRows = await writePrintedReporterRows(cycle, set, wanted, sheets);
  return { written: rows.length, printedRows };
}

// engine.347 Task 3 (builder 2026-11-16: "the better event would be 'my article was selected to run in the
// cycle pulse'"): a reporter the Cycle Pulse printed gets one Reflection_Intake row for the Cycle — the same
// print set and the same resolved POPID as the byline-published credit above. The fold moves the dial at the
// next fire. A rerun finds the Cycle's PRINT row and writes nothing. A failure here is loud and does not
// undo the usage rows already appended.
async function writePrintedReporterRows(cycle, set, wanted, sheets) {
  const reporterDial = require(path.join(ROOT, 'lib', 'reporterDialEvents'));
  const textOf = new Map(set.map(e => [e.stem, e.text]));
  const printed = wanted.filter(w => w.byline && w.ledgerPopid)
    .map(w => ({ popid: w.ledgerPopid, headline: reporterDial.headlineOf(textOf.get(w.context)) }));
  if (!printed.length) { console.log('[printed-row] none: no printed byline resolved to a ledger POPID'); return 0; }
  try {
    const existing = await sheets.getRawSheetData('Reflection_Intake');
    const out = reporterDial.printedReporterRows(printed, cycle, existing, new Date().toISOString());
    if (out.rows.length) await sheets.appendRows('Reflection_Intake', out.rows);
    for (const r of out.rows) console.log('[printed-row] ' + r[1] + ' <- ' + r[5]);
    console.log('[printed-row] ' + out.rows.length + ' row(s) appended to Reflection_Intake (' + out.skipped.length + ' reporter(s) already have c' + cycle + "'s row)");
    return out.rows.length;
  } catch (e) {
    console.error('[printed-row] FAILED — no printed-reporter row written for c' + cycle + ': ' + e.message + ' (recover: --step sheets --apply)');
    return 0;
  }
}
function entryByline(stem) {
  try {
    // pipeline.78 (codex #2): the exact sidecar loadStagedSet read, never a reverse map of the stem.
    const name = STAGED_SIDECAR_BY_STEM.get(stem) ||
      require('../lib/articleIntake').stagedSidecarNames(stem).find(n => fs.existsSync(path.join(STAGED, n)));
    const side = JSON.parse(fs.readFileSync(path.join(STAGED, name || stem + '.staged.json'), 'utf8'));
    return side.byline || '';
  } catch (_) { return ''; }
}

// ---------------------------------------------------------------------------
// Step 6b — storyline signal aggregation + Storyline_Ledger upsert
// (Mike-direct 2026-08-05: "open the door to ingest storylines to ledgers to
// keep high-signal storylines open, but avoid pigeonholing"; the OLD
// Storyline_Tracker is DISCONTINUED — this replaces it, slim by design).
//
// Anti-pigeonhole contract: slugs are REPORTER-AUTHORED free-form kebab —
// never validated against a pre-approved list. The ledger follows the
// reporting: any advanced/opened signal (re)opens a thread, a closed verb
// with no same-week advance closes it, a bare reference never flips status.
// Dormancy is DERIVED by readers from LastCycle age — deliberately not a
// stored column, so the tab cannot rot the way the old tracker did
// (IsStale/CoverageGap et al. were stored-derived and drifted).
// ---------------------------------------------------------------------------
const STORYLINE_LEDGER_TAB = 'Storyline_Ledger';
const STORYLINE_LEDGER_HEADERS = ['StorylineId', 'FirstCycle', 'LastCycle', 'Status',
  'Advanced', 'Opened', 'Closed', 'Referenced', 'Articles', 'Citizens', 'Hoods', 'Desks'];
const LEDGER_LIST_CAP = 15;

function aggregateStorylineSignals(set) {
  const bySlug = {};
  for (const entry of set) {
    const intake = entry.sidecar.intake;
    if (!intake) continue;
    for (const s of (intake.storylines || [])) {
      const agg = bySlug[s.slug] || (bySlug[s.slug] = {
        slug: s.slug, advanced: 0, opened: 0, closed: 0, referenced: 0,
        articles: [], hoods: [], citizens: [], desks: []
      });
      if (agg[s.verb] !== undefined) agg[s.verb]++;
      agg.articles.push(entry.stem);
      // A sidecar hood entry can itself be a comma list ("West Oakland, Fruitvale").
      // Stored whole, the next merge re-split it and the row carried each hood twice.
      for (const raw of (intake.hoods || [])) {
        for (const h of String(raw).split(',').map(x => x.trim()).filter(Boolean)) {
          if (!agg.hoods.includes(h)) agg.hoods.push(h);
        }
      }
      // The people the piece is ABOUT or QUOTES. `mentioned` names used to ride
      // along too, which put four much-quoted citizens on 11-24 threads each.
      for (const n of (intake.names || [])) {
        if (!n.popid || n.role === 'mentioned') continue;
        if (!agg.citizens.includes(n.popid)) agg.citizens.push(n.popid);
      }
      const desk = entry.sidecar.desk;
      if (desk && !agg.desks.includes(desk)) agg.desks.push(desk);
    }
  }
  // High-signal first: moves (advanced+opened+closed) beat passive references.
  return Object.values(bySlug).sort((a, b) =>
    (b.advanced + b.opened + b.closed) - (a.advanced + a.opened + a.closed) ||
    b.articles.length - a.articles.length);
}

// engine.270 — a storyline ID is an ENGINE ID: a crisis arc or an initiative
// stage. Anything else is the retired `hood-citizen-kind` slug.
const ENGINE_STORYLINE_ID = /^(CRISIS-\d+-[A-Z0-9]+|[A-Z]+-\d+:.+)$/;
function isEngineStorylineId(id) { return ENGINE_STORYLINE_ID.test(String(id || '')); }

// Pure merge: existing sheet data (headers + rows) × week's coverage signals ×
// the engine's storyline registry → row ops. Update rows keep their sheet
// position; new IDs append. Counts accumulate; list columns dedupe under
// LEDGER_LIST_CAP.
//
// Status belongs to the ENGINE. For a registry entry it is the registry's
// status, covered or not. LastCycle means last COVERAGE cycle: a registry
// upsert with no article leaves it alone, and a storyline nobody has covered
// yet carries it blank with Articles 0 — the "did we miss it" reading.
function mergeStorylineLedger(existing, signals, cycle, registry) {
  const reg = new Map((Array.isArray(registry) ? registry : []).filter(e => e && e.id).map(e => [e.id, e]));
  const h = (existing[0] && existing[0].length ? existing[0] : STORYLINE_LEDGER_HEADERS).map(c => String(c).trim());
  const idx = {}; h.forEach((c, i) => { idx[c] = i; });
  const byId = new Map();
  existing.slice(1).forEach((r, i) => {
    const id = String(r[idx.StorylineId] || '').trim();
    if (id) byId.set(id, { r, sheetRow: i + 2 });
  });
  const num = v => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : 0; };
  const mergeList = (curStr, add) => {
    const list = Array.from(new Set(String(curStr || '').split(',').map(x => x.trim()).filter(Boolean)));
    for (const a of (add || [])) if (!list.includes(a) && list.length < LEDGER_LIST_CAP) list.push(a);
    return list.join(',');
  };
  const statusFor = (s, prev) => {
    const e = reg.get(s.slug);
    if (e) return e.status === 'closed' ? 'closed' : 'open';
    if (s.advanced + s.opened > 0) return 'open';
    if (s.closed > 0) return 'closed';
    return prev || 'open';   // reference-only weeks never flip status
  };
  const updates = [], appends = [];
  const covered = new Set();
  for (const s of signals) {
    covered.add(s.slug);
    const cur = byId.get(s.slug);
    if (cur) {
      const row = cur.r.slice();
      while (row.length < h.length) row.push('');
      row[idx.LastCycle] = String(cycle);
      row[idx.Status] = statusFor(s, String(cur.r[idx.Status] || '').trim());
      row[idx.Advanced] = num(row[idx.Advanced]) + s.advanced;
      row[idx.Opened] = num(row[idx.Opened]) + s.opened;
      row[idx.Closed] = num(row[idx.Closed]) + s.closed;
      row[idx.Referenced] = num(row[idx.Referenced]) + s.referenced;
      row[idx.Articles] = num(row[idx.Articles]) + s.articles.length;
      row[idx.Citizens] = mergeList(row[idx.Citizens], s.citizens);
      row[idx.Hoods] = mergeList(row[idx.Hoods], s.hoods);
      row[idx.Desks] = mergeList(row[idx.Desks], s.desks);
      updates.push({ sheetRow: cur.sheetRow, row });
    } else {
      appends.push(h.map(col => {
        switch (col) {
          case 'StorylineId': return s.slug;
          case 'FirstCycle':  return String((reg.get(s.slug) && reg.get(s.slug).startCycle) || cycle);
          case 'LastCycle':   return String(cycle);
          case 'Status':      return statusFor(s, null);
          case 'Advanced':    return s.advanced;
          case 'Opened':      return s.opened;
          case 'Closed':      return s.closed;
          case 'Referenced':  return s.referenced;
          case 'Articles':    return s.articles.length;
          case 'Citizens':    return s.citizens.slice(0, LEDGER_LIST_CAP).join(',');
          case 'Hoods':       return s.hoods.slice(0, LEDGER_LIST_CAP).join(',');
          case 'Desks':       return s.desks.slice(0, LEDGER_LIST_CAP).join(',');
          default:            return '';
        }
      }));
    }
  }
  // Registry entries nobody covered this week: the row still exists and its
  // status still follows the engine.
  for (const e of reg.values()) {
    if (covered.has(e.id)) continue;
    const status = e.status === 'closed' ? 'closed' : 'open';
    const cur = byId.get(e.id);
    if (cur) {
      if (String(cur.r[idx.Status] || '').trim() === status) continue;
      const row = cur.r.slice();
      while (row.length < h.length) row.push('');
      row[idx.Status] = status;
      updates.push({ sheetRow: cur.sheetRow, row });
    } else {
      appends.push(h.map(col => {
        switch (col) {
          case 'StorylineId': return e.id;
          case 'FirstCycle':  return String(e.startCycle || cycle);
          case 'LastCycle':   return '';
          case 'Status':      return status;
          case 'Advanced': case 'Opened': case 'Closed': case 'Referenced': case 'Articles': return 0;
          case 'Hoods':       return (e.hoods || []).slice(0, LEDGER_LIST_CAP).join(',');
          case 'Desks':       return (e.desks || []).slice(0, LEDGER_LIST_CAP).join(',');
          default:            return '';
        }
      }));
    }
  }
  return { updates, appends };
}

function loadStorylineRegistry(cycle) {
  try {
    const signal = JSON.parse(fs.readFileSync(path.join(ROOT, 'output', 'desk_signal_c' + cycle + '.json'), 'utf8'));
    return Array.isArray(signal.storylineRegistry) ? signal.storylineRegistry : [];
  } catch (_) { return []; }
}

// engine.270 Task 7 step 1 — the names an article prints when it covers a
// registry entry. A stage entry's name ends in " — <stage>", which no article
// prints: match the initiative's Name, and its head before a subtitle
// ("Fruitvale Transit Hub Phase II — Visioning"). One-word names never match.
function storylineAttachNames(e) {
  let name = String((e && e.name) || '').trim();
  const suffix = ' — ' + ((e && e.stage) || '');
  if (e && e.type === 'initiative-stage' && e.stage && name.endsWith(suffix)) name = name.slice(0, -suffix.length).trim();
  const out = new Set();
  const add = n => {
    const clean = n.replace(/^the\s+/i, '').replace(/\s+/g, ' ').trim();
    if (clean.split(' ').length >= 2) out.add(clean);
  };
  add(name);
  if (name.indexOf(' — ') > 0) add(name.slice(0, name.indexOf(' — ')));
  return [...out];
}

// The attach pass's registry: unavailable or malformed is an error, never "no
// storylines" (codex 2026-10-28 #4, round 2 #2) — every signal since C109
// carries the array. Refused: a signal for another Cycle, an entry the matcher
// cannot use, and an empty registry the build left empty because its
// Initiative_Tracker snapshot was missing. An empty registry with its source
// present is a valid empty world: zero attaches.
function loadStorylineRegistryStrict(cycle) {
  const p = path.join(ROOT, 'output', 'desk_signal_c' + cycle + '.json');
  const where = path.relative(ROOT, p);
  let signal;
  try { signal = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (e) {
    throw new Error('storyline registry unavailable: ' + where + ' (' + e.message + ')');
  }
  return checkStorylineRegistry(signal, cycle, where);
}
function checkStorylineRegistry(signal, cycle, where) {
  if (!signal || !Array.isArray(signal.storylineRegistry)) throw new Error('no storylineRegistry array in ' + where);
  const meta = signal.meta || {};
  if (String(meta.cycle) !== String(cycle)) throw new Error(where + ' is the C' + meta.cycle + ' signal, not C' + cycle);
  const reg = signal.storylineRegistry;
  const bad = reg.filter(e => !e || !isEngineStorylineId(e.id) || !e.name || !e.status || !Array.isArray(e.hoods));
  if (bad.length) throw new Error(bad.length + ' unusable storyline registry entr(ies) in ' + where);
  if (!reg.length && (meta.notes || []).some(n => /no Initiative_Tracker snapshot/.test(String(n)))) {
    throw new Error('storyline registry in ' + where + ' is empty because its Initiative_Tracker snapshot was missing at the build');
  }
  return reg;
}

// Pure: staged set × the cycle's registry → attaches. Deterministic, no model.
// An article not already on an engine storyline attaches to a registry entry
// (open, or closed this week — its ending is a story) when its hood is one of
// the entry's hoods AND its reader copy prints the entry's name (the INTAKE
// register is not the article, codex #5). The hood is the INTAKE hood; an
// article that declared none uses the entry hoods it prints. Two stages of one
// initiative share a name (C113: INIT-010 operational, vote-scheduled closed):
// the name alone points at the stage that is running, so a collision goes to
// the open stage only (codex #1). Attaches only to an existing ID; never
// creates one, never edits an article.
function attachStorylines(set, registry) {
  const entries = (Array.isArray(registry) ? registry : [])
    .filter(e => e && isEngineStorylineId(e.id) && (e.hoods || []).length);
  const norm = s => String(s || '').toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ');
  const prints = (text, phrase) => new RegExp('(^|[^a-z0-9])' +
    norm(phrase).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^a-z0-9])').test(text);
  const out = [];
  for (const entry of (Array.isArray(set) ? set : [])) {
    const intake = entry && entry.sidecar && entry.sidecar.intake;
    if (!intake || !entry.sidecarFile) continue;
    if ((intake.storylines || []).some(s => s && isEngineStorylineId(s.slug))) continue;
    const text = norm(readerCopy(entry.text));
    const declared = (intake.hoods || []).flatMap(h => String(h).split(','))
      .map(h => norm(h).trim()).filter(Boolean);
    const matched = entries.filter(e => {
      const hoods = e.hoods.map(h => norm(h).trim());
      const inHood = declared.length ? declared.some(h => hoods.includes(h)) : hoods.some(h => prints(text, h));
      return inHood && storylineAttachNames(e).some(n => prints(text, n));
    });
    const stagesOf = id => matched.filter(m => m.type === 'initiative-stage' && m.initiativeId === id);
    for (const e of matched) {
      const same = e.type === 'initiative-stage' ? stagesOf(e.initiativeId) : [e];
      if (same.length > 1 && (e.status !== 'open' || same.filter(m => m.status === 'open').length !== 1)) continue;
      out.push({ stem: entry.stem, sidecarFile: entry.sidecarFile, articleSha256: entry.articleSha256, id: e.id, status: e.status });
    }
  }
  return out;
}

// Writes attaches into the staged sidecars in `dir` (codex #3). Each sidecar is
// re-read and re-checked against the Article the match was made on — status,
// cycle, Article in `dir`, the same Article bytes, no assigned storyline since —
// and the match is made again on the sidecar as it is now (its hoods may have
// changed — codex round 2 #1): only a hit that still matches is written. Then a
// temp file, renamed over the original (a crash leaves the old sidecar whole),
// read back. Whatever is not written is skipped by name. A slug already present
// is not added twice, so a retry after a partial run writes only what is missing.
function commitAttaches(dir, hits, cycle, registry) {
  const byFile = new Map();
  for (const h of hits) {
    if (!byFile.has(h.sidecarFile)) byFile.set(h.sidecarFile, []);
    byFile.get(h.sidecarFile).push(h);
  }
  let written = 0;
  const skipped = [];
  for (const [f, list] of byFile) {
    const p = path.join(dir, f);
    const side = JSON.parse(fs.readFileSync(p, 'utf8'));   // a malformed sidecar throws here, loud
    const artPath = path.resolve(ROOT, side.article || '');
    const bytes = fs.existsSync(artPath) ? fs.readFileSync(artPath, 'utf8') : null;
    const sha = bytes === null ? null : crypto.createHash('sha256').update(bytes).digest('hex');
    const st = side.intake && Array.isArray(side.intake.storylines) ? side.intake.storylines
      : (side.intake ? (side.intake.storylines = []) : null);
    const why = side.status !== 'staged' ? 'status is ' + side.status
      : String(side.cycle) !== String(cycle) ? 'cycle is ' + side.cycle
      : path.dirname(artPath) !== path.resolve(dir) ? 'Article is outside the staged folder'
      : sha !== list[0].articleSha256 ? 'Article bytes changed since the match'
      : !st ? 'no INTAKE'
      : st.some(s => s && isEngineStorylineId(s.slug) && !s.attachedBy) ? 'now on an assigned storyline' : null;
    if (why) { skipped.push(f + ': ' + why); continue; }
    // The match again, on the sidecar as it is now (this pass's own earlier
    // attaches set aside, so a retry still sees the article as untagged).
    const now = { stem: list[0].stem, sidecarFile: f, articleSha256: sha, text: bytes,
      sidecar: Object.assign({}, side, { intake: Object.assign({}, side.intake, { storylines: st.filter(s => !(s && s.attachedBy)) }) }) };
    const still = new Set(attachStorylines([now], registry).map(h => h.id));
    for (const h of list) if (!still.has(h.id)) skipped.push(f + ': ' + h.id + ' no longer matches the sidecar');
    const add = list.filter(h => still.has(h.id) && !st.some(s => s && s.slug === h.id));
    if (!add.length) continue;
    for (const h of add) st.push({ slug: h.id, verb: 'referenced', attachedBy: 'stepAttach' });
    const tmp = path.join(dir, '.' + f + '.attach-tmp');
    fs.writeFileSync(tmp, JSON.stringify(side, null, 2));
    fs.renameSync(tmp, p);
    const back = JSON.parse(fs.readFileSync(p, 'utf8'));
    const got = ((back.intake || {}).storylines || []).map(s => s && s.slug);
    if (!add.every(h => got.includes(h.id))) throw new Error('attach readback failed: ' + f);
    written += add.length;
  }
  return { written, files: byFile.size, skipped };
}

// Step 3b — the attach pass writes each attach into the staged sidecar's
// intake.storylines as `referenced` (a printed name proves a mention, not
// depth), stamped attachedBy. The proof hashes cover the Article bytes only,
// so the sidecar write leaves every proof valid.
async function stepAttach(cycle) {
  console.log('--- step 3b: storyline attach (engine.270 Task 7 step 1) ---');
  const registry = loadStorylineRegistryStrict(cycle);
  const hits = attachStorylines(loadStagedSetExcludingCanonViolations(cycle), registry);
  for (const h of hits) console.log('  ' + h.stem + ' → ' + h.id + (h.status === 'closed' ? ' (closed this week)' : ''));
  console.log(hits.length + ' attach(es) across ' + new Set(hits.map(h => h.stem)).size + ' article(s)');
  if (!APPLY) {
    if (hits.length) console.log('(dry-run) sidecars unchanged');
    return { attached: hits.length, written: 0 };
  }
  const res = commitAttaches(STAGED, hits, cycle, registry);
  for (const s of res.skipped) console.log('  [attach-skip] ' + s);
  console.log(res.written + ' storyline(s) written into ' + res.files + ' staged sidecar(s)' +
    (res.skipped.length ? ', ' + res.skipped.length + ' sidecar(s) changed since the match and left alone' : ''));
  return { attached: hits.length, written: res.written };
}

async function stepSignals(cycle) {
  console.log('--- step 6b: storyline signals → Storyline_Ledger ---');
  const registry = loadStorylineRegistry(cycle);
  const all = aggregateStorylineSignals(loadStagedSetExcludingCanonViolations(cycle).concat(loadArcSeeds(cycle)));
  // Sidecars staged before engine.270 still carry `hood-citizen-kind` slugs.
  // They are not storylines; they stay in the signal file as a count only.
  const signals = all.filter(s => isEngineStorylineId(s.slug));
  const retired = all.length - signals.length;
  if (retired) console.log(retired + ' retired-format slug(s) ignored (not engine storylines)');
  if (!registry.length) console.log('WARNING: no storyline registry in desk_signal_c' + cycle + '.json — status cannot follow the engine this run');
  const outPath = path.join(ROOT, 'output', 'storyline_signal_c' + cycle + '.json');
  fs.writeFileSync(outPath, JSON.stringify({ cycle: String(cycle), signals, registry: registry.map(e => ({ id: e.id, status: e.status, stage: e.stage })), retiredSlugsIgnored: retired }, null, 2));
  console.log(signals.length + ' storyline(s) → ' + path.relative(ROOT, outPath));
  for (const s of signals.slice(0, 8)) {
    console.log('  ' + s.slug + ': ' + s.advanced + ' advanced / ' + s.opened + ' opened / ' +
      s.closed + ' closed / ' + s.referenced + ' referenced (' + s.articles.length + ' article(s))');
  }
  if (!signals.length && !registry.length) return { signals: 0, written: 0 };
  if (!APPLY) {
    console.log('(dry-run) would merge ' + signals.length + ' coverage signal(s) and ' + registry.length +
      ' registry entr(ies) into ' + STORYLINE_LEDGER_TAB);
    return { signals: signals.length, written: 0 };
  }
  const sheets = require(path.join(ROOT, 'lib', 'sheets'));
  const data = await sheets.getRawSheetData(STORYLINE_LEDGER_TAB);
  const { updates, appends } = mergeStorylineLedger(data, signals, cycle, registry);
  // startCol is 0-INDEXED (lib/sheets.columnIndexToLetter): 0 = col A. Passing 1
  // here wrote the 12-value row at B..M and left the stale slug in A, so every
  // cross-week update shifted the row one column right (5 rows corrupted on the
  // 2026-08-29 run; same class as the S366 engine82 incident).
  for (const u of updates) await sheets.updateRangeByPosition(STORYLINE_LEDGER_TAB, u.sheetRow, 0, [u.row]);
  if (appends.length) await sheets.appendRows(STORYLINE_LEDGER_TAB, appends);
  console.log(updates.length + ' row(s) updated, ' + appends.length + ' appended to ' + STORYLINE_LEDGER_TAB);
  return { signals: signals.length, written: updates.length + appends.length };
}

// ---------------------------------------------------------------------------
// Steps 1–4 — the editorial seats (built 2026-08-05, narrator design adopted;
// docs/research/2026-08-04-mags-as-narrator.md verdict `adopt`).
//
// Model routing: audit rides google/gemini-3.7-flash (the gate's proven
// independent-family reviewer, ~$0.06); narration is the ONE voice-critical
// surface → Anthropic claude-sonnet-4-6 (the desk-map "Sonnet bought no
// quality" finding was about desk articles behind an agent stance; the Pulse
// IS the voice product). Audit + narrate write local artifacts only, so they
// run without --apply; publish is the canon door and is --apply-gated.
// ---------------------------------------------------------------------------
const AUDIT_MODEL = arg('--audit-model', 'google/gemini-3.7-flash');
// Sonnet 5.5 since 2026-10-01 (research.28: +1.5/+1.0 blind over 4.6, clean on facts and length,
// per-token cheaper; docs/research/2026-10-01-model-fit-open-character-results.md).
const NARRATOR_MODEL = arg('--narrator-model', 'anthropic/claude-sonnet-5.5');

function readJsonSafe(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; }
}
// LLM replies wander (fences, prose) — take the first balanced {...}.
function extractJson(text) {
  const s = String(text || '').replace(/```(?:json)?/g, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) throw new Error('no JSON object in LLM reply: ' + s.slice(0, 120));
  return JSON.parse(s.slice(a, b + 1));
}

async function orChat(model, system, user, maxTokens) {
  if (!process.env.OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY missing');
  const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    signal: AbortSignal.timeout(180000),   // a stalled socket fails the call; it never hangs the Saturday run (agy p122 F5)
    headers: { Authorization: 'Bearer ' + require('../lib/orKey').keyFor('W7'), 'Content-Type': 'application/json', 'HTTP-Referer': 'https://godworld.local' },
    body: JSON.stringify({ user: require('../lib/orKey').tagFor('W7'), model, max_tokens: maxTokens, temperature: 0.2,
      response_format: { type: 'json_object' },   // flash drifts into prose without this (c102 seat proof)
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }] })
  });
  const j = await r.json();
  if (j.error) throw new Error('openrouter: ' + (j.error.message || JSON.stringify(j.error)));
  return String((j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '').trim();
}

// infrastructure.7 (2026-08-20): the narrator keeps the SAME model — the routing
// note above is a deliberate voice decision, not a cost one — and only changes
// rail, onto OpenRouter's Anthropic-compatible /v1/messages endpoint. Rates are
// exact pass-through. NARRATOR_PROVIDER=anthropic reverts to the direct key.
// A bare slug passed via --narrator-model is normalised to the OpenRouter form
// so the old flag value keeps working.
// infrastructure.21 credit move (builder 2026-12-05: "Move both, after this Sat"): the Pulse — look-ups and the
// write — bills the builder's Anthropic credit directly. Her own key (MAGS_ANTHROPIC_API_KEY, the builder's to
// make) keeps her usage apart in the Console; until it exists the shared ANTHROPIC_API_KEY carries it.
// NARRATOR_PROVIDER=openrouter reverts.
const NARRATOR_PROVIDER = process.env.NARRATOR_PROVIDER || 'anthropic';
const magsAnthropicKey = () => process.env.MAGS_ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY || '';
function anthropicSlug(model) {
  if (NARRATOR_PROVIDER === 'anthropic') return String(model).replace(/^anthropic\//, '').replace(/(\d)\.(\d)/, '$1-$2');
  return String(model).includes('/') ? model : 'anthropic/' + String(model).replace(/-(\d)-(\d)$/, '-$1.$2');
}
const NOT_A_PULSE = new Set(['refusal', 'pause_turn', 'tool_use']);
function narratorClient() {
  const Anthropic = require('@anthropic-ai/sdk');
  if (NARRATOR_PROVIDER === 'anthropic') {
    if (!magsAnthropicKey()) throw new Error('MAGS_ANTHROPIC_API_KEY / ANTHROPIC_API_KEY missing');
    return new Anthropic({ apiKey: magsAnthropicKey() });
  }
  if (!process.env.OPENROUTER_API_KEY) throw new Error('OPENROUTER_API_KEY missing');
  return require('../lib/orKey').tagClient(new Anthropic({ apiKey: require('../lib/orKey').keyFor('W8'), baseURL: 'https://openrouter.ai/api' }), 'W8');
}
async function anthropicChat(model, system, user, maxTokens, deps) {
  const client = (deps && deps.client) || narratorClient();
  // infrastructure.21 (2026-12-04): a reply cut at the cap published silently (only a word count was logged).
  // Log why it stopped and the tokens; a cut reply is asked once more with twice the room, then throws by name.
  for (let cap = maxTokens, tries = 0; ; cap *= 2, tries++) {
    const msg = await client.messages.create({ model: anthropicSlug(model), max_tokens: cap, system,
      messages: [{ role: 'user', content: user }] }, { timeout: 5 * 60 * 1000 });   // agy 12-05 F2: bounded, inside the half hour before delivery
    const u = msg.usage || {};
    console.log('  [narrator] ' + anthropicSlug(model) + ' via ' + NARRATOR_PROVIDER + ': stop ' + msg.stop_reason +
      ', ' + (u.input_tokens || '?') + ' in / ' + (u.output_tokens || '?') + ' out (cap ' + cap + ')');
    // agy 12-04 F1: a refusal, a pause or a tool call can carry text that is not a Pulse. Named stops are refused
    // (a deny list, not end_turn only: OpenRouter's /v1/messages mapping of a clean stop is not on record here).
    if (NOT_A_PULSE.has(msg.stop_reason)) throw new Error('narrator stopped on ' + msg.stop_reason + ' — not publishing it as a Pulse');
    if (msg.stop_reason !== 'max_tokens') {
      const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
      if (!text) throw new Error('narrator reply has no text (stop ' + msg.stop_reason + ') — not publishing an empty Pulse');
      return text;
    }
    if (tries >= 1) throw new Error('narrator reply cut at max_tokens twice (cap ' + cap + ') — not publishing a clipped Pulse');
  }
}

async function loadLedgerProfiles() {
  const sheets = require(path.join(ROOT, 'lib', 'sheets'));
  const led = await sheets.getRawSheetData('Simulation_Ledger');
  const h = led[0];
  const col = n => h.findIndex(x => String(x).toLowerCase() === n.toLowerCase());
  const iPop = col('POPID'), iName = col('Name'), iFirst = col('First'), iLast = col('Last');
  let iOcc = col('Occupation'); if (iOcc < 0) iOcc = col('RoleType');
  const iNh = col('Neighborhood'), iBirth = col('BirthYear'), iMar = col('MaritalStatus');
  const out = {};
  for (let i = 1; i < led.length; i++) {
    const r = led[i];
    const k = String(r[iPop] || '').toUpperCase();
    if (!k) continue;
    out[k] = {
      name: (iName >= 0 && r[iName]) ? String(r[iName]) : [r[iFirst], r[iLast]].filter(Boolean).join(' '),
      role: iOcc >= 0 ? String(r[iOcc] || '') : '', hood: iNh >= 0 ? String(r[iNh] || '') : '',
      birthYear: iBirth >= 0 ? String(r[iBirth] || '') : '', marital: iMar >= 0 ? String(r[iMar] || '') : ''
    };
  }
  return out;
}

function worldSummaryText(cycle) {
  const p = path.join(ROOT, 'output', 'world_summary_c' + cycle + '.md');
  if (!fs.existsSync(p)) return '';
  return fs.readFileSync(p, 'utf8').slice(0, 30000);
}

// The Lives desk (pipeline.73) reports a life event through the week after the Sunday fire, so a
// Monday piece's births, deaths, stays, retirements and promotions are last Cycle's. The world
// summary is one Cycle; this is the person-event record for this Cycle and the one before — the
// same dump rows Tamsin's slice reads — so the audit judges "Maren Johns retired" against C111,
// not against the C112 summary's one retirement (C112 scorecard, 2026-10-25: three real C111
// events called citizen-bending and the piece retracted from the store).
const LIVED_TAG = /^(Birth|Retirement|Promotion|Hospitalized|Critical|Recovery|Recovering|Death|Wedding|Marriage|Graduation|Relationship|Household|Stabilized)$/i;
// the ledger's own bookkeeping rides the Promotion / Birth tags (lib/wakePerception.js BOOKKEEPING_PREFIX) — not a life event
const LIVED_BOOKKEEPING = /^(Updated to Tier|Added to Simulation_Ledger|Emerged into Tier|Intake at Tier|Promoted to Tier|Neighborhood council|Local civic|Development civic)/i;
const LIVED_KIND_TAG = { birth: 'Birth', retirement: 'Retirement', promotion: 'Promotion', death: 'Death' };
const LIVED_KIND_WORD = { birth: 'welcomed a new child', retirement: 'retired', promotion: 'promoted' };
const LIVED_MAX = 160;
// The dump that holds Cycle N's window: output/beats when its meta says N, output/beats/prev when the
// next fire has already moved the dump on (a Saturday audit re-run on Sunday). Neither → no record.
function livedDumpDir(cycle, root) {
  for (const dir of [path.join(root, 'output', 'beats'), path.join(root, 'output', 'beats', 'prev')]) {
    const meta = readJsonSafe(path.join(dir, 'meta.json'));
    if (meta && Number(meta.cycle) === Number(cycle)) return dir;
  }
  return null;
}
function livedEventsGroundTruth(cycle, profiles, root = ROOT) {
  const dir = livedDumpDir(cycle, root);
  if (!dir) return '';
  const lo = Number(cycle) - 1, hi = Number(cycle);
  const inWindow = c => Number(c) >= lo && Number(c) <= hi;
  const read = f => {
    try {
      return fs.readFileSync(path.join(dir, f), 'utf8').split(/\r?\n/).filter(Boolean)
        .map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);
    } catch (_) { return []; }
  };
  const nameOf = pop => ((profiles || {})[String(pop || '').toUpperCase()] || {}).name || '';
  const seen = new Set();
  const rows = [];   // { cycle, text }
  for (const e of read('Lived_Events.jsonl')) {
    if (!e || !e.kind || !inWindow(e.cycle)) continue;
    if (e.kind === 'death') {
      const who = (e.recipients || [])[0] || {};
      seen.add(e.subject + '|' + e.cycle + '|Death');
      rows.push({ cycle: Number(e.cycle), text: (e.deceasedName || nameOf(e.subject) || 'a citizen') + ' (' + e.subject + ') died; ' +
        (who.name || nameOf(who.pop) || 'the household') + (who.pop ? ' (' + who.pop + ')' : '') + (who.rel && who.rel !== 'self' ? ', their ' + who.rel + ',' : '') + ' survives them' });
      continue;
    }
    if (LIVED_KIND_TAG[e.kind]) seen.add(e.subject + '|' + e.cycle + '|' + LIVED_KIND_TAG[e.kind]);
    if (e.kind === 'hospital') seen.add(e.subject + '|' + e.cycle + '|' + (e.phase === 'discharged' ? 'Recovery' : 'Hospitalized'));
    rows.push({ cycle: Number(e.cycle), text: (e.subjectName || nameOf(e.subject) || 'a citizen') + ' (' + e.subject + ') — ' + (e.kind === 'hospital' ? (e.phase === 'discharged' ? 'came home from the hospital' : 'admitted to the hospital') : (LIVED_KIND_WORD[e.kind] || e.kind)) + (e.cause ? ', ' + e.cause : '') + (e.roleType ? ', ' + e.roleType : '') + (e.neighborhood ? ', ' + e.neighborhood : '') });
  }
  // every stay the window touches, with its admission — the Lives slice prints "admitted C106 … 5 cycles in care"
  for (const h of read('Hospital_Ledger.jsonl')) {
    const adm = Number(h.AdmitCycle), dis = String(h.DischargeCycle || '').trim();
    const open = !dis; // engine.364: open = no discharge Cycle (an open stay reads hospitalized/critical/…, never 'active')
    if (!h.POPID || !Number.isFinite(adm) || !(inWindow(adm) || (dis && inWindow(dis)) || (open && adm <= hi))) continue;
    rows.push({ cycle: dis ? Number(dis) : hi, text: (h.Name || nameOf(h.POPID) || 'a citizen') + ' (' + h.POPID + ') — hospital stay: admitted C' + adm +
      (h.Cause ? ' for ' + String(h.Cause).trim() : '') + (dis ? ', discharged C' + dis + (h.CyclesInCare ? ' after ' + h.CyclesInCare + ' cycles in care' : '') + (h.Outcome ? ', ' + String(h.Outcome).trim() : '') : ', still in care at C' + hi) });
  }
  // the log's own life rows, newest first so a heavy window never loses Cycle N to the cap
  const log = read('LifeHistory_Log.jsonl').filter(r => r && r.POPID && inWindow(r.Cycle))
    .sort((a, b) => Number(b.Cycle) - Number(a.Cycle));
  for (const r of log) {
    const tag = String(r.EventTag || '').split('|')[0].trim();
    const text = String(r.EventText || '').trim();
    if (!LIVED_TAG.test(tag) || !text || LIVED_BOOKKEEPING.test(text)) continue;
    if (/^Birth$/i.test(tag) && !/welcomed a new child/i.test(text)) continue;   // the newborn's "born to" row is the parent's event
    const k = String(r.POPID).toUpperCase() + '|' + r.Cycle + '|' + tag;
    if (seen.has(k)) continue;
    seen.add(k);
    rows.push({ cycle: Number(r.Cycle), text: (r.Name || nameOf(r.POPID) || 'a citizen') + ' (' + r.POPID + ') — ' + tag + ': ' + text });
    if (rows.length >= LIVED_MAX) break;
  }
  if (!rows.length) return '';
  rows.sort((a, b) => a.cycle - b.cycle);
  return 'Person events on the record for C' + lo + ' and C' + hi + '. The paper reports last Cycle\'s life events through the ' +
    'following week, so a birth, death, hospital stay or discharge, retirement or promotion listed here is real whichever Cycle ' +
    'the article is filed under; a person event the article states that is NOT here and NOT in the world summary is unsupported:\n' +
    rows.map(r => 'C' + r.cycle + ' — ' + r.text).join('\n');
}

// ---------------------------------------------------------------------------
// Step 1 — EIC accuracy audit. The test Saturday exists for: per-article
// verdict + the weekly %-to-90 answer (plan §Phase 3.1, graduation §Phase 4).
// Deterministic first (INTAKE names re-resolved against the live ledger —
// citizen-bending is a HARD fail per S344), then the LLM verdict on claims.
// ---------------------------------------------------------------------------
const AUDIT_CHARGE = [
  'You are the accuracy desk of an Oakland newsroom, auditing one article against the ground truth supplied.',
  'Verdict enum: "accurate" (every load-bearing claim grounded), "corrections-needed" (a claim stated',
  'imprecisely but not bent), "canon-violation" (a person, role, age, neighborhood, or ledger fact',
  'contradicted or invented, or a data value misrepresented).',
  'Severity doctrine: bending a PERSON is the worst class.',
  'VOCABULARY IS NEVER A FAILURE (standing newsroom rule): ledger terms, table and field names,',
  'IDs, metric names, tiers and tables, "cycle", a show\'s scoring words, raw identifiers — the city\'s own record',
  'is public language in this city. Judge whether a claim is TRUE to the record, never which words carry it.',
  'A QUOTED CITIZEN speaks for themselves: a claim inside a citizen\'s quoted words (an event they name, a',
  'thing they believe) is the citizen\'s own, never the paper\'s — it is not a failure.',
  'A person may only be called invented if the LEDGER PROFILES section is non-empty and they are absent',
  'from it AND from the world summary — you cannot see the full ledger, so absence of evidence about a',
  'named person is NOT evidence of invention. A supplied ledger profile IS proof the person is real.',
  'The word "cycle" is the city\'s canonical time unit and engine NUMBERS are ordinary journalism (newsroom rule) — neither is engine-verbiage.',
  'A council member\'s district is the SEAT they hold, not the neighborhood they live in: never judge a district claim from the ledger home neighborhood.',
  'Scene texture (weather, unnamed street life, color) is NEVER a failure — only contradiction is.',
  'A LIFE EVENT (a birth, a death, a hospital stay or discharge, a retirement, a promotion) is judged against the LIVED EVENTS',
  'record when one is supplied: it spans this Cycle and the one before, because the paper reports last Cycle\'s events through',
  'the week. An event found there is grounded even when the world summary does not carry it. The reporter named in',
  'LEDGER PROFILES as THE REPORTER is the byline: their own first name in the prose is themselves, never an invented person.',
  'Reply STRICT JSON only: {"verdict":"...","failures":[{"what":"...","class":"citizen-bending|data-misrepresentation|unsupported-claim","why":"..."}]}'
].join('\n');

// UNDOCKED is the city's serialized reality show (plan 2026-08-07-spacemolt-game-show). The audit's
// ground truth is the world summary, which carries no show record: C109/C110 failed the digest as
// invented (the pilots "were" a principal and a nurse) and C111 flagged the show's own scoring words
// as engine leakage. The board is the show's authoritative record, so an UNDOCKED piece is audited
// against it. The show's words, raw identifiers and field names in prose are never a failure
// (builder 2026-10-18: there is no engine-words gate).
// pipeline.129 (builder 2026-12-05: "Aired + week so far"): standings.json's board counts aired weeks only; the week's
// nights since the last fire ride beside it (`week`). Both reach the auditor, so a digest that counts this week's nights
// is held to the week's own numbers, not to the aired board alone. sidecar = the whole standings.json (rows + week).
function undockedGroundTruth(rows, sidecar) {
  const board = (rows || []).filter(r => r && r.Holder);
  if (!board.length) return '';
  const wk = (sidecar && sidecar.week) || {};
  const weekLines = Object.keys(wk).filter(p => wk[p] && wk[p].Holder).map(p => '- ' + wk[p].Holder + ' (' + p + ') — ' +
    wk[p].Nights + ' night(s) this week, ' + wk[p].Points + ' achievement points' +
    (wk[p].PointsPending ? ' (' + wk[p].PointsPending + ' night(s) not yet counted)' : '') + ', ' + wk[p].Credits + ' credits');
  const weekBlock = weekLines.length ? '\nTHIS WEEK SO FAR (flown since the last fire; not on the board until C' +
    Math.max(...Object.values(wk).map(w => Number(w.TargetCycle) || 0)) + ' airs — a digest may state these as the week\'s nights):\n' +
    weekLines.join('\n') : '';
  return 'UNDOCKED is a serialized in-world reality program the city watches: real citizens fly a ship each episode and are scored. ' +
    'The board ranks achievement points first (the galaxy\'s own record of what a captain has done), credits beside them and breaking ties. ' +
    'Its own scoring words (flights, episodes, standings, achievements, points, credits, combat, mishaps, magnitude, cycles led, streak) are in-world, not engine vocabulary, ' +
    'and a citizen who flies is still the citizen the ledger says — flying is not bending them. ' +
    'The board counts aired weeks' + (sidecar && sidecar.airedThrough ? ' (through C' + sidecar.airedThrough + ')' : '') + ' and moves when a week airs; a daily written earlier may state an earlier standing, which is not a violation — only the weekly digest is held to these totals and to the week so far below.\nBOARD (authoritative for who flew and their totals):\n' +
    board.map(r => r.Rank + '. ' + r.Holder + (r.POPID ? ' (' + r.POPID + ')' : '') + ' — ' + r.Episodes + ' episodes, ' +
      (r.PointsTotal == null ? '' : r.PointsTotal + ' achievement points, ') + r.CreditsTotal +
      ' credits, combat ' + r.CombatTotal + ', mishaps ' + r.MishapTotal + ', best magnitude ' + r.BestMagnitude + ', cycles led ' + r.CyclesLed +
      ', streak ' + r.CurrentStreak + ', last aired C' + r.LastAiredCycle).join('\n') + weekBlock;
}

// The ground truth the auditor reads for one Article, in order: ledger rows for the INTAKE names (or a text scan for a
// legacy piece) plus the byline's own row, the Cycle's world summary, the two-Cycle person-event record, the show board
// for UNDOCKED, then the Article and its INTAKE. Pure: tests read it where auditOne spends a model call.
function auditPrompt(entry, profiles, worldText, livedText) {
  const s = entry.sidecar;
  const intake = s.intake || null;
  // Ground truth for the model: INTAKE names when present; for legacy no-INTAKE
  // articles, text-scan the ledger so quoted REAL citizens are visible as real
  // (c102 seat proof: without this, the audit called Lucia Polito et al.
  // "invented" — they are ledger rows the wake-2 quote pass interviewed).
  const profileLine = (id, p) => id + ': ' + p.name + ' — ' + [p.role, p.hood, p.birthYear && ('b.' + p.birthYear), p.marital].filter(Boolean).join(', ');
  let groundProfiles = '';
  if (intake) {
    groundProfiles = (intake.names || []).map(n => {
      const p = profiles[String(n.popid || '').toUpperCase()];
      return p ? profileLine(n.popid, p) : null;
    }).filter(Boolean).join('\n');
  } else {
    const hits = [];
    const textLower = entry.text.toLowerCase();
    for (const [id, p] of Object.entries(profiles)) {
      if (p.name && p.name.length > 5 && textLower.includes(p.name.toLowerCase())) hits.push(profileLine(id, p));
      if (hits.length >= 20) break;
    }
    groundProfiles = hits.join('\n');
  }
  // The byline's own row: Angela Reyes C112 was failed for naming "Angela" — herself.
  const ownPop = String(s.bylinePopid || '').toUpperCase();
  if (profiles[ownPop]) groundProfiles = [groundProfiles, profileLine(ownPop, profiles[ownPop]) + ' — THE REPORTER (byline)'].filter(Boolean).join('\n');
  return [
    '=== LEDGER PROFILES (authoritative for every named citizen) ===', groundProfiles || '(none supplied)',
    '', '=== WORLD SUMMARY (authoritative cycle record) ===', worldText || '(missing)',
    ...(livedText ? ['', '=== LIVED EVENTS (authoritative for person events, this Cycle and the one before) ===', livedText] : []),
    ...(deskSystem(s.desk) === 'undocked' ? ['', '=== UNDOCKED SHOW RECORD (authoritative for the show) ===', (sc => undockedGroundTruth(sc.rows, sc))(readJsonSafe(path.join(ROOT, 'output', 'spacemolt-show', 'standings.json')) || {}) || '(board missing)'] : []),
    '', '=== ARTICLE ===', entry.text.slice(0, 12000),
    '', intake ? '=== INTAKE (the article\'s own claim register) ===\n' + JSON.stringify(intake) : '=== NOTE: legacy article, no INTAKE block — judge the prose directly ===',
    '', 'Reply with the verdict JSON object ONLY. The first character of your reply must be {.'
  ].join('\n');
}

async function auditOne(entry, profiles, worldText, livedText) {
  const s = entry.sidecar;
  const intake = s.intake || null;
  // Deterministic: every INTAKE name must resolve to the live ledger row it claims.
  const nameFails = [];
  if (intake) {
    for (const n of (intake.names || [])) {
      if (!n.popid) { nameFails.push(n.name + ' (no POPID resolved)'); continue; }
      const prof = profiles[String(n.popid).toUpperCase()];
      if (!prof) { nameFails.push(n.name + ' (' + n.popid + ' not in ledger)'); continue; }
      const a = String(n.name || '').toLowerCase(), b = String(prof.name || '').toLowerCase();
      if (a && b && !a.includes(b) && !b.includes(a)) nameFails.push(n.name + ' ≠ ledger ' + prof.name + ' (' + n.popid + ')');
    }
  }
  const user = auditPrompt(entry, profiles, worldText, livedText);
  let verdict = 'corrections-needed', failures = [];
  for (let attempt = 1; attempt <= 2; attempt++) {   // flash intermittently drifts from JSON — one retry
    try {
      const out = extractJson(await orChat(AUDIT_MODEL, AUDIT_CHARGE, user, 1200));
      verdict = ['accurate', 'corrections-needed', 'canon-violation'].includes(out.verdict) ? out.verdict : 'corrections-needed';
      failures = Array.isArray(out.failures) ? out.failures.slice(0, 10) : [];
      break;
    } catch (e) {
      failures = [{ what: 'audit call failed (attempt ' + attempt + ')', class: 'unsupported-claim', why: String(e.message).slice(0, 160) }];
    }
  }
  // Hard override: a name that fails the ledger check IS citizen-bending, whatever the model said.
  if (nameFails.length) {
    verdict = 'canon-violation';
    for (const nf of nameFails) failures.unshift({ what: nf, class: 'citizen-bending', why: 'INTAKE name failed live-ledger resolution' });
  }
  return { stem: entry.stem, byline: s.byline || '', desk: s.desk || '', intakePresent: !!intake, verdict, failures };
}

async function stepAudit(cycle) {
  console.log('--- step 1: EIC accuracy audit ---');
  const set = loadStagedSet(cycle);
  if (!set.length) { console.log('no staged articles for c' + cycle); return { audited: 0 }; }
  const profiles = await loadLedgerProfiles();
  const worldText = worldSummaryText(cycle);
  if (!worldText) console.log('[warn] no world_summary_c' + cycle + '.md — claims audit runs on ledger + article only');
  const livedText = livedEventsGroundTruth(cycle, profiles);
  if (!livedText) console.log('[warn] no output/beats Lived_Events / LifeHistory_Log — life events audited against the summary only');
  const articles = [];
  for (const entry of set) {
    const a = await auditOne(entry, profiles, worldText, livedText);
    console.log('  ' + a.verdict.padEnd(18) + ' ' + a.stem + (a.failures.length ? ' (' + a.failures.length + ' finding(s))' : ''));
    articles.push(a);
  }
  const counts = { accurate: 0, 'corrections-needed': 0, 'canon-violation': 0 };
  for (const a of articles) counts[a.verdict]++;
  const accuracyPct = Math.round((counts.accurate / articles.length) * 1000) / 10;
  // Trend: every prior scorecard on disk (the graduation window reads 3 consecutive ≥90 — plan §Phase 4).
  const trend = fs.readdirSync(path.join(ROOT, 'output'))
    .map(f => f.match(/^eic_scorecard_c(\d+)\.json$/)).filter(Boolean)
    .map(m => ({ cycle: Number(m[1]), pct: (readJsonSafe(path.join(ROOT, 'output', 'eic_scorecard_c' + m[1] + '.json')) || {}).accuracyPct }))
    .filter(t => t.cycle !== Number(cycle) && t.pct != null)
    .sort((a, b) => a.cycle - b.cycle);
  const scorecard = { cycle: String(cycle), total: articles.length, counts, accuracyPct, auditModel: AUDIT_MODEL, trend, articles };
  const jsonPath = path.join(ROOT, 'output', 'eic_scorecard_c' + cycle + '.json');
  fs.writeFileSync(jsonPath, JSON.stringify(scorecard, null, 2));
  const gap = 90 - accuracyPct;
  const md = [
    '# EIC Accuracy Scorecard — C' + cycle,
    '',
    '**' + accuracyPct + '% accurate** (' + counts.accurate + '/' + articles.length + ' clean; ' +
      counts['corrections-needed'] + ' corrections-needed; ' + counts['canon-violation'] + ' canon-violation)',
    '',
    gap <= 0
      ? '**AT THE 90% BAR.** ' + ([...trend.slice(-2).map(t => t.pct), accuracyPct].filter(p => p >= 90).length >= 3
          ? 'Third consecutive week at/above 90 — graduation window is OPEN (Mike\'s flip, plan §Phase 4).'
          : 'Graduation needs 3 consecutive weeks at/above 90.')
      : '**' + gap.toFixed(1) + ' points from the 90% autonomy bar.**',
    '',
    trend.length ? 'Trend: ' + trend.map(t => 'C' + t.cycle + ' ' + t.pct + '%').join(' → ') + ' → C' + cycle + ' ' + accuracyPct + '%' : 'Trend: first scored week.',
    '',
    '## Per-article',
    ...articles.map(a => '- **' + a.stem + '** (' + (a.byline || '—') + '): ' + a.verdict +
      (a.failures.length ? '\n' + a.failures.map(f => '  - [' + f.class + '] ' + f.what + ' — ' + f.why).join('\n') : ''))
  ].join('\n');
  const mdPath = path.join(ROOT, 'output', 'eic_scorecard_c' + cycle + '.md');
  fs.writeFileSync(mdPath, md);
  console.log('accuracy ' + accuracyPct + '% → ' + path.relative(ROOT, mdPath) + (gap > 0 ? ' (' + gap.toFixed(1) + ' pts to 90)' : ' (AT BAR)'));
  return scorecard;
}

// ---------------------------------------------------------------------------
// Step 2 — curation. Canon-violations never publish. Since pipeline.122 the order is the world read and the
// pick is the format (below, above stepCurate); curationScore, crossoverBonus and reserveDigestSeat are kept
// for the record of how C102–C117 were picked and order nothing.
// ---------------------------------------------------------------------------
// A storyline the attach pass added (engine.270 Task 7) counts coverage on the
// ledger and never moves the print pick: curation reads assigned storylines only.
const assignedStorylines = intake => (intake.storylines || []).filter(s => s && !s.attachedBy);
function curationScore(entry, auditRow) {
  const intake = entry.sidecar.intake || {};
  let moves = 0, refs = 0;
  for (const s of assignedStorylines(intake)) {
    if (s.verb === 'referenced') refs++; else moves++;
  }
  // pipeline.80 (codex Saturday-readers review hunt 4): the floor's automatic mention-only
  // entries are indexing, not reporting — they never move the rank. A floor entry the weekly
  // pilot credit promoted to `subject` still counts (it keeps floor:true).
  const counted = (intake.names || []).filter(n => !(n && n.floor === true && n.role === 'mentioned'));
  return 3 * moves + refs
    + 0.5 * counted.length
    + (auditRow && auditRow.verdict === 'accurate' ? 2 : 0);
}
function primarySlug(entry) {
  const st = assignedStorylines(entry.sidecar.intake || {});
  const mover = st.find(s => s.verb !== 'referenced');
  return (mover || st[0] || {}).slug || null;
}

// research.29 Move 5 (builder 2026-10-16, ruling 2: "whoever is the trending
// journalist … and likely what Mags would pick up on Saturday to combine all
// the angles to give citizens that are correctly crossing over their
// attention"). Detection is code; the framing stays in the narrator's charge
// (detector-framer split). A crossover = one citizen present in pieces from
// two or more of the paper's systems in the same cycle — Eric Taveras in Nia's
// UNDOCKED recap and in the sports desk's week; Clarissa Dane the DA on the
// board. Present = named in the piece's INTAKE, or the full name in the
// article body (INTAKE is often empty on the daily solos; the body is what
// printed). Candidates are bounded: every INTAKE name across the set plus the
// UNDOCKED board's holders. In curation a crossing citizen is worth a storyline
// move on the tie-break INSIDE a grade — the grade still leads (pipeline.79).
const SYSTEM_OF_DESK = { 'undocked-digest': 'undocked' };
function deskSystem(desk) {
  const d = String(desk || '').toLowerCase().trim();
  return SYSTEM_OF_DESK[d] || d || 'unknown';
}
function undockedBoardCandidates() {
  const s = readJsonSafe(path.join(ROOT, 'output', 'spacemolt-show', 'standings.json'));
  // pipeline.129 (agy F1): the board counts aired weeks only; a pilot whose every night is this week's is in `week`.
  const week = Object.entries((s && s.week) || {}).filter(([p, w]) => w && w.Holder && p)
    .map(([p, w]) => ({ name: String(w.Holder).trim(), popid: String(p).trim() }));
  return ((s && s.rows) || []).filter(r => r.Holder && r.POPID)
    .map(r => ({ name: String(r.Holder).trim(), popid: String(r.POPID).trim() })).concat(week);
}
function crossoverCitizens(set, extraCandidates) {
  const keyOf = c => (c.popid ? String(c.popid).toUpperCase() : 'name:' + String(c.name).toLowerCase());
  const cands = new Map();
  const add = c => { if (c && c.name) { const k = keyOf(c); if (!cands.has(k)) cands.set(k, { name: String(c.name).trim(), popid: c.popid || null }); } };
  for (const e of set) for (const n of ((e.sidecar.intake && e.sidecar.intake.names) || [])) add(n);
  for (const c of (extraCandidates || [])) add(c);
  const out = [];
  for (const [k, c] of cands) {
    const pieces = [];
    for (const e of set) {
      const names = (e.sidecar.intake && e.sidecar.intake.names) || [];
      const inIntake = names.find(n => n && n.name && keyOf(n) === k);
      const body = String(e.text || '').replace(/## INTAKE[\s\S]*$/, '');
      if (!inIntake && !body.includes(c.name)) continue;
      pieces.push({ stem: e.stem, desk: e.sidecar.desk || '', system: deskSystem(e.sidecar.desk),
        byline: e.sidecar.byline || '', role: inIntake ? (inIntake.role || 'named') : 'named-in-body' });
    }
    const systems = [...new Set(pieces.map(p => p.system))];
    if (systems.length >= 2) out.push({ name: c.name, popid: c.popid, systems, pieces });
  }
  return out.sort((a, b) => b.systems.length - a.systems.length || b.pieces.length - a.pieces.length || a.name.localeCompare(b.name));
}
// Move 5 read (Sat 10-17): every crossing had one printed side, so the narration sent readers to
// Mason Ortega's pages and Nia's reporting, neither of which printed. The narrator names a crossing
// only where two systems both printed it; the whole-set list still drives the curation tie-break.
// UNDOCKED's weekly digest holds a standing Saturday seat (builder 2026-10-18: "make sure undocked gets
// coverage that gets citizens potential usage" — C111's playoff MVP and board leader earned 0 because
// the digest, where the weekly pilot credit tags every pilot a subject, lost the cut on grade 3/4
// against ten 4/4 filings). Print is still the only door to usage: the seat gets the digest PRINTED,
// it earns nothing by being exempt. Canon-violations and unaudited filings never reach `ranked`, so a
// failed digest still sits out. The paper stays at `top`: a full list gives up its last pick.
function reserveDigestSeat(selected, ranked, top) {
  const digest = (ranked || []).find(r => r.desk === 'undocked-digest');
  if (!digest || selected.includes(digest.stem)) return { selected, stem: null };
  const next = selected.length >= top ? selected.slice(0, top - 1) : selected.slice();
  next.push(digest.stem);
  return { selected: next, stem: digest.stem };
}
function printedCrossovers(crossovers, selected) {
  const printed = new Set(selected || []);
  return (crossovers || []).map(x => {
    const pieces = x.pieces.filter(p => printed.has(p.stem));
    return Object.assign({}, x, { pieces, systems: [...new Set(pieces.map(p => p.system))] });
  }).filter(x => x.systems.length >= 2);
}
function crossoverBonus(entry, crossovers) {
  let n = 0;
  for (const x of (crossovers || [])) if (x.pieces.some(p => p.stem === entry.stem)) n++;
  return 2 * n;
}
function crossoverBlock(crossovers) {
  if (!crossovers || !crossovers.length) return '';
  return 'CITIZENS CROSSING THE CITY\'S SYSTEMS THIS WEEK (one person in more than one desk\'s reporting — ' +
    'thread those angles into one life; the crossing is where the city becomes one city):\n' +
    crossovers.map(x => '- ' + x.name + ' — ' + x.systems.map(sys =>
      sys + ' (' + x.pieces.filter(p => p.system === sys).map(p => p.byline || 'staff').filter((v, i, a) => a.indexOf(v) === i).join(', ') + ')'
    ).join('; ')).join('\n') + '\n\n';
}

// ---------------------------------------------------------------------------
// pipeline.122 (builder 2026-11-30) — the world read and the Pulse format.
// "Sports is submerged in the godworld, the others submerge in the cycle" · "did this move a citizen and can you
// point the data that did … The point is to tell me about the world not that data." One read of every eligible
// piece, the same question for every desk; the score orders pieces inside a slot and fills the open four.
// The seat-contract grade, the name count and the crossover bonus no longer order anything.
// The charge is the one read over C116–C117 on 2026-11-30 (output/research-build/2026-11-30-p122): two passes
// agreed on 52 of 59 scores and on 17 of 18 printed slots.
// ---------------------------------------------------------------------------
const WORLD_READ_MODEL = arg('--read-model', AUDIT_MODEL);
const WORLD_READ_CHARGE = 'You read one piece from a city newspaper. The city keeps a record (stats, ledgers, events, the paper\'s own earlier coverage); the record is always true and is not the story. ' +
  'The story is what the record means to a person and to the city. A life is a person\'s whole course: a career, a season, a contract, a trade, a marriage, a job, a decision, a loss. ' +
  'A piece that reads one named person\'s record across time and says what it means for them is that person\'s life, whether or not they are quoted. Answer four things: ' +
  '(1) whose life is this piece about — at most five names; (2) what on the record the piece points at; ' +
  '(3) how far it reaches into the city\'s past — earlier seasons, earlier cycles, earlier coverage it connects to this moment; ' +
  '(4) does it say what the record means (a claim, a stake, a consequence for the person or the city), or does it only list the record. ' +
  'Return ONLY JSON, short strings: {"who": ["<name>"], "record": "<what it points at>", "reach": 0|1|2|3, "tells": "world"|"data", "how": "<one sentence>", "strength": 0|1|2|3} ' +
  '— reach: 0 this moment only, 1 one earlier point, 2 several, 3 a long arc tied to now. ' +
  'strength: 0 no person at the centre, the record listed; 1 a person touched in passing; 2 a person\'s course clearly read or moved; 3 the piece is that life and what it means.';
// A read is usable only with a whole strength 0-3; anything else is no read (never a guessed score).
function parseWorldRead(text) {
  let j;
  try { j = extractJson(text); } catch (_) { return null; }
  if (!j || !Number.isInteger(j.strength) || j.strength < 0 || j.strength > 3) return null;
  const reach = Number.isInteger(j.reach) && j.reach >= 0 && j.reach <= 3 ? j.reach : 0;
  return { strength: j.strength, reach,
    who: (Array.isArray(j.who) ? j.who : []).map(n => String(n).trim()).filter(Boolean).slice(0, 5),
    record: String(j.record || '').replace(/\s+/g, ' ').trim().slice(0, 240),
    tells: j.tells === 'data' ? 'data' : 'world',
    how: String(j.how || '').replace(/\s+/g, ' ').trim().slice(0, 300) };
}
// Strength leads; reach breaks it. null = the piece was not read.
function worldReadScore(read) { return read ? read.strength * 10 + read.reach : null; }
// A saved read is reused only for the same charge and the same model, and only when it is a whole read (agy p122 F1):
// a second model's run never wears the first model's answers, and a hand-edited entry never scores.
const WORLD_READ_VERSION = 1;   // bump when WORLD_READ_CHARGE changes
function usableSavedRead(hit, model) {
  return !!hit && hit.v === WORLD_READ_VERSION && hit.model === model &&
    Number.isInteger(hit.strength) && hit.strength >= 0 && hit.strength <= 3 &&
    Number.isInteger(hit.reach) && hit.reach >= 0 && hit.reach <= 3;
}
// the reader's copy: INTAKE and the self-score comment off, one definition with the edition body (agy p122 F5)
const proseOf = text => readerCopy(text);
// One read per Article's bytes, kept on disk: a re-run reads the same answers back and pays for nothing twice. A piece
// whose read FAILED is not saved, so a later re-run can read it and move the nine — after the column is written the
// step is re-run only together with narrate (agy p122 F2).
// The voice read (builder 2026-11-30: "Yes add if it sounds like them since it an element of their build"; 12-01:
// "Let's give the other voice test a run"). Blind: the byline and the reporter's name come off the piece, four
// reporters' characters are laid beside it with names and job titles off — the writer and three others, same desk
// first — and the judge says which one wrote it, by manner and not by subject. Recognised or taken for someone else.
// The first form (the judge shown the writer and asked 0-3) gave 15 of 18 a 3; this one named the writer on 24 of 29
// C117 pieces and missed where the eye would (output/research-build/2026-11-30-p122/voiceblind-result.json).
// It is its own call, so the life and reach read never sees a reporter's character. It orders nothing: it is told to
// the reporter and kept on the seat board. Fewer than four characters on file, or a failed call: no result, no guess.
const VOICE_READ_CHARGE = 'You are given one newspaper piece with its byline removed, and four reporters described by temperament and background, labelled A to D. ' +
  'Exactly one of them wrote the piece. Decide by HOW it is written: cadence, sentence shape, word choice, what the writer notices, how close they stand to people. ' +
  'The subject of the piece is not evidence: several of these reporters cover the same ground. ' +
  'Return ONLY JSON: {"pick": "A"|"B"|"C"|"D", "why": "<one sentence on the manner of writing>"}.';
function parseVoiceRead(text) {
  let j; try { j = JSON.parse(String(text || '').replace(/^```(?:json)?\s*|\s*```$/g, '').trim()); } catch (_) { return null; }
  const k = j ? 'ABCD'.indexOf(String(j.pick || '').trim().toUpperCase()) : -1;
  if (k < 0 || String(j.pick).trim().length !== 1) return null;
  return { pick: k, why: String(j.why || '').trim().slice(0, 300) };
}
function voiceHash(text) { let h = 2166136261; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
// Pure: the four characters for one piece, in a fixed order for that piece. cast = { persona: { desk, byline, block } }.
// The writer plus three others, same-desk reporters first. null when the cast cannot seat four.
function voiceLineup(stem, persona, cast) {
  const have = Object.keys(cast || {}).filter(q => cast[q] && cast[q].block);
  if (!have.includes(persona)) return null;
  const by = (list) => list.slice().sort((x, y) => voiceHash(x + stem) - voiceHash(y + stem) || x.localeCompare(y));
  const others = by(have.filter(q => q !== persona && cast[q].desk === cast[persona].desk)).concat(by(have.filter(q => q !== persona && cast[q].desk !== cast[persona].desk))).slice(0, 3);
  if (others.length < 3) return null;
  return [persona].concat(others).sort((x, y) => voiceHash(stem + x) - voiceHash(stem + y) || x.localeCompare(y));
}
const namesOf = byline => { const b = String(byline || '').trim(); return b ? [b].concat(b.replace(/^(Dr\.|Sgt\.)\s+/, '').split(/\s+/).filter(x => x.length > 2)) : []; };
// whole words only (agy second read F2: 'Del' off Farrah Del Rio's byline turned "Delaine" into "the reporteraine")
const scrubNames = (text, names, word) => (names || []).reduce((x, n) => x.replace(new RegExp('(^|[^A-Za-z0-9])' + String(n).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?![A-Za-z0-9])', 'g'), '$1' + (word || 'the reporter')), String(text || ''));
// one person, one place in the cast: Nia's daily and weekly seats are the same writer (agy second read F1.3, F4.2)
const seatKey = persona => String(persona || '').replace(/-weekly$/, '');
const VOICE_BUDGET_MS = 10 * 60 * 1000;   // the voice pass orders nothing; it never holds the paper longer than this (agy F3.2)
async function voiceReads(entries, reads) {
  const started = Date.now();
  const cast = {};
  // one read of a tab for the whole pass (agy second read F3.1: each reporter's sheet line read the ledger tabs again,
  // 80-odd reads in a row against the per-minute quota). Restored when the pass ends.
  const sheets = require(path.join(ROOT, 'lib', 'sheets')); const rawRead = sheets.getRawSheetData; const memo = new Map();
  sheets.getRawSheetData = function (tab) { if (!memo.has(tab)) { const pr = rawRead.apply(sheets, arguments); pr.catch(() => memo.delete(tab)); memo.set(tab, pr); } return memo.get(tab); };
  try {
    for (const e of entries) {
      const persona = seatKey(e.sidecar.persona); const popid = e.sidecar.bylinePopid;
      if (!persona || !popid || persona in cast) continue;
      let block = '';
      try {
        const who = await require('./reporterIdentity').reporterIdentity({ popid, agentDir: path.join(ROOT, '.claude', 'agents', persona) });
        // the name, age, job title and neighbourhood come off: the sheet line is kept from the temperament on, and
        // dropped whole when it has no temperament (agy F1.1); the written background follows either way
        const sheet = String(who && who.sheet || ''); const i = sheet.indexOf('Your temperament:');
        block = [i >= 0 ? sheet.slice(i) : '', String(who && who.essence || '')].filter(Boolean).join('\n\n');
      } catch (_) { block = ''; }
      cast[persona] = { desk: e.sidecar.desk || '', byline: e.sidecar.byline || '', block: block.trim() };
    }
  } finally { sheets.getRawSheetData = rawRead; }
  // a block names its own reporter as "the reporter" and any other reporter in the cast as "a colleague" (agy F1.2:
  // Talia's background names Maria Keen, Marbury's and Selena's name Anthony). A background still says what a
  // reporter covers; the judge is told the subject is not evidence, and that limit stands.
  const bylines = Object.keys(cast).map(q => cast[q].byline).filter(Boolean);
  for (const q of Object.keys(cast)) {
    const own = namesOf(cast[q].byline);
    cast[q].block = scrubNames(scrubNames(cast[q].block, own), bylines.filter(b => b !== cast[q].byline), 'a colleague');
  }
  for (const e of entries) {
    if (Date.now() - started > VOICE_BUDGET_MS) { console.log('  [voice] time budget spent; the rest are left untested'); break; }
    const read = reads[e.stem]; const persona = seatKey(e.sidecar.persona);
    if (!read || typeof read.voiceRight === 'boolean') continue;
    const lineup = voiceLineup(e.stem, persona, cast);
    if (!lineup) continue;
    try {
      const user = lineup.map((q, k) => 'REPORTER ' + 'ABCD'[k] + ':\n' + cast[q].block).join('\n\n') +
        '\n\nTHE PIECE:\n' + scrubNames(proseOf(e.text).replace(/^\s*By .*$/im, ''), namesOf(e.sidecar.byline));
      const v = parseVoiceRead(await orChat(WORLD_READ_MODEL, VOICE_READ_CHARGE, user, 600));
      if (!v) { console.log('  [voice unread] ' + e.stem); continue; }
      const picked = lineup[v.pick];
      Object.assign(read, { voiceRight: picked === persona, voiceAs: picked === persona ? '' : (cast[picked].byline || picked), voiceWhy: v.why });
    } catch (x) { console.log('  [voice read failed] ' + e.stem + ' — ' + String(x.message).slice(0, 160)); }
  }
}

async function worldReads(cycle, entries) {
  const p = path.join(ROOT, 'output', 'world_reads_c' + cycle + '.json');
  const cache = readJsonSafe(p) || {};
  const out = {}; const failed = [];
  // no key: one loud failure, not two refused calls per piece (agy p122 F5)
  if (!process.env.OPENROUTER_API_KEY && entries.some(e => !usableSavedRead(cache[e.articleSha256], WORLD_READ_MODEL))) throw new Error('OPENROUTER_API_KEY missing');
  let deadRun = 0;   // pieces in a row the judge could not be reached for
  for (const e of entries) {
    const hit = cache[e.articleSha256];
    if (usableSavedRead(hit, WORLD_READ_MODEL)) { out[e.stem] = hit; continue; }
    // three pieces in a row unreachable: the judge is down. The rest are not waited on (agy second read F3.2: 58
    // calls at 180 s each is four hours inside the curate step); they are marked unread and the paper prints.
    if (deadRun >= 3) { failed.push(e.stem); continue; }
    let read = null, err = '';
    for (let attempt = 1; attempt <= 2 && !read; attempt++) {
      try { read = parseWorldRead(await orChat(WORLD_READ_MODEL, WORLD_READ_CHARGE, proseOf(e.text), 1200)); if (!read) err = 'unreadable answer'; }
      catch (x) { err = String(x.message).slice(0, 160); }
    }
    if (!read) { failed.push(e.stem); if (err !== 'unreadable answer') deadRun++; console.log('  [read failed] ' + e.stem + ' — ' + err); continue; }
    deadRun = 0;
    cache[e.articleSha256] = Object.assign({ stem: e.stem, model: WORLD_READ_MODEL, v: WORLD_READ_VERSION }, read);
    out[e.stem] = cache[e.articleSha256];
  }
  // out's rows are the cache's rows: a voice score is saved with its read. Never allowed to stop the step.
  try { if (process.env.OPENROUTER_API_KEY) await voiceReads(entries, out); } catch (x) { console.log('  [warn] voice reads skipped: ' + x.message); }
  try { fs.writeFileSync(p, JSON.stringify(cache, null, 2)); } catch (x) { console.log('  [warn] world reads not saved: ' + x.message); }
  return { reads: out, failed };
}
// The Pulse format. Builder 2026-11-30: "The Cycle Pulse is essesntially the cycles news paper … Mags writes her piece
// which is essentially the \"front page\", then a civic piece that scores highest quality/relevance, culture, sports(2),
// Undocked, Life Journal … that leaves 2-3 to make when the others are filled as highest scoring". Her column is the
// front page and is not one of the nine; six named slots in his order, three open. The paper prints in this order.
// The Life Journal is the Lives page (his word, same night: "if the journal is Tasmin than thats correct"). Business
// stands for the civic slot and the wire desk (Celeste Tran) for the culture slot (same night: "yes fold them in");
// both can also take an open one. UNDOCKED's slot is the weekly digest whenever it is
// eligible (builder 2026-10-18: the digest is where every pilot is a subject, and print is their only door to usage),
// else the best daily.
// The seat board (builder 2026-11-30: "the reporter line and the board , that way both sides bare fruits"). One line
// per seat per Cycle from records that already exist: how its pieces read as lives, how far they reach into the
// city's past, how many tool calls went into writing them, how many printed. A seat built right reads steady; a seat
// flat at "this moment only" or swinging week to week is a seat whose wake instructions get looked at. Pure.
function seatBoard(weeks) {
  const seats = {}; const cycles = [];
  for (const w of (weeks || [])) {
    const rows = (w.ranked || []).filter(r => r && r.read && Number.isInteger(r.read.strength));
    if (!rows.length) continue;
    cycles.push(w.cycle);
    const printed = new Set(w.selected || []);
    for (const r of rows) {
      const key = seatKey(r.persona) || r.byline || r.stem;   // Nia's daily and weekly are one row (agy second read F4.2)
      const c = (seats[key] || (seats[key] = { name: r.byline || key, by: {} })).by[w.cycle] || (seats[key].by[w.cycle] = { n: 0, life: 0, reach: 0, calls: 0, callsN: 0, printed: 0, voice: 0, voiceN: 0 });
      c.n++; c.life += r.read.strength; c.reach += r.read.reach || 0; if (printed.has(r.stem)) c.printed++;
      if (typeof r.read.voiceRight === 'boolean') { c.voiceN++; if (r.read.voiceRight) c.voice++; }
      const t = (w.tools || {})[r.stem]; if (Number.isInteger(t)) { c.calls += t; c.callsN++; }
    }
  }
  const one = x => (Math.round(x * 10) / 10).toFixed(1);
  const cell = c => !c ? '—' : 'reach ' + one(c.reach / c.n) + ' · life ' + one(c.life / c.n) + ' · voice ' + (c.voiceN ? c.voice + '/' + c.voiceN : '?') + ' · calls ' + (c.callsN ? one(c.calls / c.callsN) : '?') + ' · ' + c.printed + '/' + c.n + ' ran';
  const last = cycles[cycles.length - 1];
  const reachOf = s => { const c = s.by[last]; return c ? c.reach / c.n : -1; };
  const names = Object.keys(seats).sort((x, y) => reachOf(seats[y]) - reachOf(seats[x]) || seats[x].name.localeCompare(seats[y].name));
  const lines = ['# Seat board', '', 'Each cell: average reach into the city\'s past (0 this moment only, 3 a long arc tied to now), average read as a life (0-3), voice (pieces the judge gave back to their writer with the byline off, among four reporters), average tool calls while writing, pieces that ran in the Pulse. Sorted by the newest Cycle\'s reach.', '',
    '| Seat | ' + cycles.map(c => 'C' + c).join(' | ') + ' |', '|---|' + cycles.map(() => '---|').join('')];
  for (const k of names) lines.push('| ' + seats[k].name + ' | ' + cycles.map(c => cell(seats[k].by[c])).join(' | ') + ' |');
  return { cycles, seats: names.length, text: lines.join('\n') + '\n' };
}
// Who the nine covered (builder 2026-12-01: no bonus for a repeat or a fresh name — "watching the behavior Would
// suggest the need"). Pure: each person once, by POPID, at the strongest way the nine used them.
const USAGE_RANK = { featured: 3, quoted: 2, mentioned: 1 };
function printedCitizensOf(selected, byStemEntry) {
  const best = {};
  for (const stem of (selected || [])) {
    const e = (byStemEntry || {})[stem]; if (!e) continue;
    for (const u of usageRowsFor(e)) {
      const had = best[u.popid];
      if (!had || (USAGE_RANK[u.usageType] || 0) > (USAGE_RANK[had.usageType] || 0)) best[u.popid] = { popid: u.popid, name: u.name, usageType: u.usageType, stem, pieces: (had ? had.pieces : 0) + 1 };
      else had.pieces++;
    }
  }
  return Object.values(best).sort((x, y) => x.name.localeCompare(y.name));
}
// The names the usage sheet has never carried as featured, quoted or mentioned. Read before this Cycle's rows land.
async function firstPrintNames(people) {
  const data = await require(path.join(ROOT, 'lib', 'sheets')).getRawSheetData('Citizen_Media_Usage');
  const h = data[0] || []; const iN = h.indexOf('CitizenName'), iT = h.indexOf('UsageType');
  if (iN < 0 || iT < 0) throw new Error('Citizen_Media_Usage headers missing CitizenName/UsageType');
  const seen = new Set(data.slice(1).filter(r => USAGE_RANK[String(r[iT] || '').trim()]).map(r => String(r[iN] || '').trim()));
  return (people || []).filter(c => !seen.has(String(c.name).trim())).map(c => c.name);
}
// Pure: one line per Cycle under the seat table. A repeat is a person the Cycle before also printed.
function coverageWatch(weeks) {
  const lines = []; let prev = null;
  for (const w of (weeks || [])) {
    if (!Array.isArray(w.printedCitizens)) { prev = null; continue; }
    const repeats = prev ? w.printedCitizens.filter(c => prev.has(c.popid)).map(c => c.name) : null;
    lines.push('- C' + w.cycle + ': ' + w.printedCitizens.length + ' people in the nine (' + w.printedCitizens.filter(c => c.usageType === 'featured').length + ' as the subject). ' +
      (repeats ? repeats.length + ' also printed the Cycle before' + (repeats.length ? ' (' + repeats.join(', ') + ')' : '') : 'No record of the Cycle before to compare') + '. ' +
      (Array.isArray(w.firstPrints) ? w.firstPrints.length + ' never printed before' + (w.firstPrints.length ? ' (' + w.firstPrints.join(', ') + ')' : '') : 'First prints not read') + '.');
    prev = new Set(w.printedCitizens.map(c => c.popid));
  }
  return lines.length ? '\n## Who the nine covered\n\nNothing here scores or picks. It is watched for the same few people coming back.\n\n' + lines.join('\n') + '\n' : '';
}
// The newest Cycle's board as Discord posts (builder 2026-12-01: "Discord"). Pure. One line per seat in a code block,
// then who the nine covered; cut into posts under the webhook's 2,000-character limit. [] when no Cycle was read.
function boardPosts(weeks) {
  const read = (weeks || []).filter(w => (w.ranked || []).some(r => r && r.read && Number.isInteger(r.read.strength)));
  if (!read.length) return [];
  const w = read[read.length - 1];
  const rows = seatBoard([w]).text.split('\n').filter(l => /^\| /.test(l) && !/^\| Seat /.test(l))
    .map(l => { const c = l.split('|').map(x => x.trim()); return c[1].padEnd(19).slice(0, 19) + ' ' + c[2].replace(/reach/, 'depth').replace(/life/, 'person').replace(/ · /g, '  '); });
  const watch = coverageWatch(weeks).split('\n').filter(l => l.startsWith('- C' + w.cycle + ':')).map(l => l.slice(2));
  const posts = []; let cur = [];
  const flush = () => { if (cur.length) posts.push((posts.length ? '' : '**Seat board, C' + w.cycle + '** — depth and person are 0-3; voice is pieces given back to their writer with the byline off; calls are tool calls while writing.\n') + '```\n' + cur.join('\n') + '\n```'); cur = []; };
  for (const line of rows) { if (cur.join('\n').length + line.length > 1500) flush(); cur.push(line); }
  flush();
  if (watch.length) posts.push(('**Who the nine covered** — ' + watch[0]).slice(0, 1900));
  return posts;
}
// Every Cycle whose curation record carries the world read, oldest first, with each piece's tool-call count.
function writeSeatBoard() {
  const out = path.join(ROOT, 'output');
  const weeks = fs.readdirSync(out).map(f => (f.match(/^edition_curation_c(\d+)\.json$/) || [])[1]).filter(Boolean).map(Number).sort((x, y) => x - y)
    .map(c => { const j = readJsonSafe(path.join(out, 'edition_curation_c' + c + '.json')) || {}; const tools = {};
      for (const r of (j.ranked || [])) { const w = readJsonSafe(path.join(out, 'cron-compare', r.stem + '.wake.json')); if (w && Number.isInteger(w.toolCalls)) tools[r.stem] = w.toolCalls; }
      return { cycle: c, ranked: j.ranked, selected: j.selected, tools, printedCitizens: j.printedCitizens, firstPrints: j.firstPrints }; });
  const b = seatBoard(weeks);
  if (b.cycles.length) fs.writeFileSync(path.join(out, 'seat_board.md'), b.text + coverageWatch(weeks));
  b.posts = boardPosts(weeks);
  return b;
}

const LIVES_PERSONA = 'tamsin-pruitt';
const PULSE_FORMAT = [
  { slot: 'civic', match: r => r.desk === 'civic' || r.desk === 'business' },
  { slot: 'culture', match: r => (r.desk === 'culture' || r.desk === 'wire') && r.persona !== LIVES_PERSONA },
  { slot: 'sports', match: r => r.desk === 'sports' },
  { slot: 'sports', match: r => r.desk === 'sports' },
  { slot: 'undocked', match: r => r.desk === 'undocked-digest', orElse: r => r.desk === 'undocked' },
  { slot: 'lives', match: r => r.persona === LIVES_PERSONA }
];
// Pure. `ranked` is already in order (best first). One slot per reporter while anyone unseated is left; a named slot
// with no eligible piece becomes an open one; a short week prints what it has.
function fillFormat(ranked, top) {
  const picks = []; const taken = new Set(); const reporters = new Set();
  // a filing with no byline is still one reporter: the seat's persona stands in before the stem does (agy p122 F3)
  const who = r => r.byline || r.persona || r.stem;
  const seat = (slot, order, r) => { picks.push({ slot, order, stem: r.stem }); taken.add(r.stem); reporters.add(who(r)); };
  const free = f => (ranked || []).find(r => !taken.has(r.stem) && !reporters.has(who(r)) && f(r));
  const named = PULSE_FORMAT.map((f, i) => ({ f, i }));
  // The digest's seat is standing (builder 2026-10-18): it is seated first, so a paper cut below the six named slots
  // (--top by hand) still carries it. It prints in its own place all the same.
  for (const { f, i } of named.filter(x => x.f.orElse)) {
    if (picks.length >= top) break;
    const r = free(f.match);
    if (r) seat(f.slot, i, r);
  }
  for (const { f, i } of named) {
    if (picks.length >= top) break;
    if (picks.some(p => p.order === i)) continue;
    const r = f.orElse ? free(f.orElse) : free(f.match);   // no digest this week: the best daily, in its turn
    if (r) seat(f.slot, i, r);
  }
  let n = PULSE_FORMAT.length;
  while (picks.length < top) { const r = free(() => true); if (!r) break; seat('open', n++, r); }
  // every reporter seated and room left: a second piece from one of them fills the page
  for (const r of (ranked || [])) { if (picks.length >= top) break; if (!taken.has(r.stem)) { picks.push({ slot: 'open', order: n++, stem: r.stem }); taken.add(r.stem); } }
  const slots = picks.sort((a, b) => a.order - b.order).map(p => ({ slot: p.slot, stem: p.stem }));
  return { selected: slots.map(x => x.stem), slots };
}

async function stepCurate(cycle) {
  console.log('--- step 2: curation ---');
  const scorecard = readJsonSafe(path.join(ROOT, 'output', 'eic_scorecard_c' + cycle + '.json'));
  if (!scorecard) throw new Error('no eic_scorecard_c' + cycle + '.json — run --step audit first');
  const byStem = {}; for (const a of (Array.isArray(scorecard.articles) ? scorecard.articles : [])) byStem[a.stem] = a;
  const set = loadStagedSet(cycle);
  let top = Number(arg('--top', 9));
  if (!Number.isInteger(top) || top < 1) { console.log('  [warn] --top is not a whole number of pieces; the paper prints 9'); top = 9; }
  // codex .79 #2: only filings the EIC audit actually read are eligible — a stem staged or renamed
  // after the audit has no verdict and waits for next week's.
  const unaudited = set.filter(e => !byStem[e.stem]).map(e => e.stem);
  for (const st of unaudited) console.log('  [skip] not in the EIC scorecard: ' + st);
  // research.29 Move 5: citizens crossing systems this week, from the whole staged set
  const crossovers = crossoverCitizens(set, undockedBoardCandidates());
  for (const x of crossovers) console.log('  [crossover] ' + x.name + ' — ' + x.systems.join(' + ') + ' (' + x.pieces.length + ' piece(s))');
  const eligible = set.filter(e => byStem[e.stem] && byStem[e.stem].verdict !== 'canon-violation');
  // pipeline.122: the world read orders the paper. A failed read never stops the run: that piece ranks last; with no
  // read at all the order falls back to grade then length, said out loud here and on Discord.
  let reads = {}, readFailed = eligible.map(e => e.stem), readError = null;
  try { const w = await worldReads(cycle, eligible); reads = w.reads; readFailed = w.failed; }
  catch (e) { readError = e.message; console.error('[WORLD READ FAILED] ' + e.message); }
  const noReads = eligible.length > 0 && !Object.keys(reads).length;
  if (noReads || readFailed.length) {
    const msg = noReads ? 'no piece was read — the nine are ordered by grade then length' : readFailed.length + ' of ' + eligible.length + ' pieces were not read and rank last';
    console.error('[WORLD READ] c' + cycle + ': ' + msg + (readError ? ' (' + readError + ')' : ''));
    try {
      const { sendDiscordText } = require(path.join(ROOT, 'scripts', 'notebooklmPush'));
      await sendDiscordText('⚠️ **Saturday world read (c' + cycle + ')**: ' + msg + '. The paper prints from this order.');
    } catch (e2) { console.error('[DISCORD PING FAILED] (non-blocking): ' + e2.message); }
  }
  const wordsOf = e => (proseOf(e.text).match(/\S+/g) || []).length;
  const ranked = eligible
    .map(e => { const read = reads[e.stem] || null; return { stem: e.stem, byline: e.sidecar.byline || '', desk: e.sidecar.desk || '', persona: e.sidecar.persona || '',
      grade: e.grade == null ? null : e.grade, score: worldReadScore(read), words: wordsOf(e),
      read: read ? { strength: read.strength, reach: read.reach, tells: read.tells, who: read.who, record: read.record, how: read.how,
        voiceRight: typeof read.voiceRight === 'boolean' ? read.voiceRight : null, voiceAs: read.voiceAs || '', voiceWhy: read.voiceWhy || '' } : null,
      slug: primarySlug(e), verdict: byStem[e.stem].verdict }; })
    // an unread piece ranks below every read one; with no reads the grade leads; length, then the stem, settle the rest —
    // nothing is left to the order the files were listed in
    .sort((a, b) => ((b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score)) ||
      (noReads ? ((b.grade == null ? -1 : b.grade) - (a.grade == null ? -1 : a.grade)) : 0) ||
      (b.words - a.words) || a.stem.localeCompare(b.stem));
  const filled = fillFormat(ranked, top);
  const selected = filled.selected;
  const slotOf = {}; for (const x of filled.slots) slotOf[x.stem] = x.slot;
  const excluded = set.length - ranked.length - unaudited.length;
  const digest = filled.slots.find(x => x.slot === 'undocked' && (ranked.find(r => r.stem === x.stem) || {}).desk === 'undocked-digest');
  const out = { cycle: String(cycle), top, selected, slots: filled.slots, ranked, excludedCanonViolations: excluded, unaudited, crossovers,
    digestSeat: digest ? digest.stem : null, worldRead: { model: WORLD_READ_MODEL, read: Object.keys(reads).length, failed: readFailed, fallback: noReads } };
  // who the nine cover, and which of them the paper has never printed — watched on the seat board, never scored
  try {
    const entryOf = {}; for (const e of set) entryOf[e.stem] = e;
    out.printedCitizens = printedCitizensOf(selected, entryOf);
    out.firstPrints = await firstPrintNames(out.printedCitizens);
  } catch (e) { console.log('  [warn] coverage watch incomplete (non-fatal): ' + e.message); }
  const p = path.join(ROOT, 'output', 'edition_curation_c' + cycle + '.json');
  fs.writeFileSync(p, JSON.stringify(out, null, 2));
  for (const r of ranked) console.log((slotOf[r.stem] ? '  PRINT ' + slotOf[r.stem].padEnd(9) : '        ' + ' '.repeat(9)) + (r.read ? r.read.strength + '/3 reach ' + r.read.reach : 'unread     ') + '  ' + r.stem);
  console.log(selected.length + ' selected of ' + set.length + ' staged (' + excluded + ' canon-violation excluded) → ' + path.relative(ROOT, p));
  try {
    const b = writeSeatBoard(); console.log('seat board: ' + b.seats + ' seats over ' + b.cycles.length + ' Cycle(s) → output/seat_board.md');
    // the builder reads it on Discord; only the real Saturday run posts (--apply), never a hand or practice run
    if (APPLY) { const { sendDiscordText } = require('./notebooklmPush'); for (const post of b.posts) await sendDiscordText(post); }
  }
  catch (e) { console.log('  [warn] seat board not written (non-fatal): ' + e.message); }
  return out;
}

// ---------------------------------------------------------------------------
// Step 3 — narration. Mags narrates the cycle from the curated set — one voice
// on the Pulse, seventeen in canon; she quotes her own staff's reporting.
// ---------------------------------------------------------------------------
// In-world clock for a cycle number: year = ceil(cycle/52), cycle-of-year = ((cycle-1)%52)+1 —
// the same formula as buildDeskPackets deriveDeskCalendar_ (C110 = Y3C6, C111 = Y3C7). The
// The hard-coded Y2C prefix this replaced titled every Pulse from C103 on with the wrong year.
function simClock(cycle) { const c = Number(cycle); return 'Y' + Math.ceil(c / 52) + 'C' + (((c - 1) % 52) + 1); }

const NARRATOR_CHARGE = (cycle, crossoverCount) => [
  'You are Mags Corliss, 56, Editor-in-Chief of the Bay Tribune and the narrator of Oakland\'s week.',
  'You are writing THE CYCLE PULSE for cycle ' + simClock(cycle) + ' — not assembling an edition, narrating a city.',
  'You have your staff\'s published reporting below. Draw on it the way an editor\'s column draws on the',
  'paper: quote your reporters BY NAME when their reporting carries a moment ("as Dana Reeve reported...").',
  'Never restate a number as the story — the number is the cause; the people living it are the content.',
  'The clock is ' + simClock(cycle) + '.',
  'Thread the week: what moved, what contradicts, what nobody has answered yet. End on what you\'re',
  'watching next week. 900-1200 words, plain prose, no headers, no bullet lists.'
].concat(crossoverCount ? [
  // research.29 Move 5 (builder ruling 2): the editor combines the angles for a citizen crossing systems
  'When one citizen appears in more than one desk\'s reporting this week, draw those angles together into',
  'one life — a ballplayer in a cockpit is still the ballplayer, the district attorney on a game show is',
  'still the DA. Name what the crossing means for them and for the city. The crossing is yours to name.'
] : []).join('\n');

// What the narrator reads: each of the nine in full (pipeline.122 — the 2,400-character cut showed her the first third
// of a piece and none of where its reporting landed). 20,000 characters is a guard against a runaway file, far above
// any filing so far. freezeModelFitInputs reads this same function, so its record is what she saw.
const NARRATION_PIECE_CAP = 20000;
function narrationMaterial(selected, byStem) {
  return (selected || []).map(stem => {
    const e = byStem[stem];
    if (!e) return null;
    return '--- ' + (e.sidecar.byline || 'staff') + ' (' + (e.sidecar.desk || '') + ') — ' + stem + ' ---\n' +
      proseOf(e.text).slice(0, NARRATION_PIECE_CAP);
  }).filter(Boolean).join('\n\n');
}

// ---------------------------------------------------------------------------
// pipeline.128 (builder 2026-12-05: "Yes, give her look-ups" · "They are her reflections and who she is" · 6): before
// she writes, Mags may search her own memory and the paper's past coverage. Plan: docs/plans/2026-12-05-mags-pulse-lookups.md.
// Two phases as the nightly reflection (S252): LOOK (tools on, bounded by searches, rounds and a wall clock), then the
// guarded WRITE (anthropicChat) with what she found appended to today's user turn. The look never throws: any failure
// leaves the write exactly as before. The Pulse is published canon, so her memory is Rule 3 fenced, fail closed.
// ---------------------------------------------------------------------------
const PULSE_OUT = arg('--pulse-out', null);
const PULSE_LOOKUP_KEY = 'pulseLookupSearches';
const PULSE_LOOKUP_MAX = 12;
const LOOK_BUDGET_MS = 4 * 60 * 1000;
const LOOK_CALL_MS = 90 * 1000;
// 4000: the C117 proof's second round spent the whole 2,000 thinking over the nine and her first three finds (12-05)
const LOOK_ROUND_TOKENS = 4000;
// the write's first cap: 3600 held her one-pass Pulse; with findings the C117 proof used 3,444 of it (12-05)
const PULSE_WRITE_TOKENS = 5000;
const LOOKUP_FINDINGS_CAP = 9000;
const LOOKUP_ASK = '\n\nBefore you write, you may look things up: your own memory (your past Pulses and your reflections) ' +
  'and the paper\'s past coverage. Look for whatever you want to know. When you have what you need, stop; you will write next.';
const LOOKUP_FINDINGS_HEAD = '\n\nWHAT YOU LOOKED UP BEFORE WRITING (your own memory and the paper\'s past coverage):\n\n';
const PULSE_LOOKUP_TOOLS = [
  { name: 'search_my_memory', description: 'Search your own memory: the Pulses you wrote and your reflections. A few words on a person, a place or a thread.',
    input_schema: { type: 'object', properties: { query: { type: 'string', description: 'a person, place or thread' } }, required: ['query'] } },
  { name: 'search_past_coverage', description: 'What the Tribune published before this week on a person, place or topic, each piece labeled with its cycle.',
    input_schema: { type: 'object', properties: { query: { type: 'string', description: 'a person, place or topic' } }, required: ['query'] } },
];

// The dial, World_Config pulseLookupSearches. Absent or unreadable = 0 (off), logged; never throws (agy 12-05 F3:
// a look is never worth holding the Pulse — unlike the engine's dials, which stop the fire by name).
async function pulseLookupDial(deps) {
  try {
    const rows = deps && deps.rows ? deps.rows : await require(path.join(ROOT, 'lib', 'sheets')).getSheetAsObjects('World_Config');
    const row = (rows || []).find(r => String(r && r.Key != null ? r.Key : '').trim() === PULSE_LOOKUP_KEY);
    if (!row) { console.log('  [lookups] World_Config ' + PULSE_LOOKUP_KEY + ' absent — look-ups off'); return 0; }
    const s = String(row.Value == null ? '' : row.Value).trim();
    const n = /^\d+$/.test(s) ? Number(s) : NaN;
    if (!(n >= 0 && n <= PULSE_LOOKUP_MAX)) { console.error('[LOOKUPS] World_Config ' + PULSE_LOOKUP_KEY + ' is ' + JSON.stringify(row.Value) + ' — expected 0..' + PULSE_LOOKUP_MAX + '; look-ups off'); return 0; }
    return n;
  } catch (e) { console.error('[LOOKUPS] World_Config unreadable (' + e.message + ') — look-ups off'); return 0; }
}

// Her memory: the `mags` store, her Pulses and reflections only. Conversations are excluded by metadata and title
// before anything is counted (agy 12-05 B1); each chunk loses Paulson sentences and every sentence with an
// out-of-world marker (scrubNightly: builder name, models, real dates, Discord, Moltbook, AI, agent), then a hit that
// still carries a Rule 3 term is dropped whole. Titles never reach her (they carry "Discord").
function memoryHitText(r) {
  const mi = require(path.join(ROOT, 'lib', 'magsIdentity'));
  const mf = require(path.join(ROOT, 'lib', 'memoryFence'));
  const chunks = (r.chunks || []).filter(c => c && c.isRelevant && typeof c.content === 'string');
  const text = chunks.map(c => mf.scrubNightly(mi.dropPaulson(c.content))).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  if (!text || mi.rule3Re().test(text)) return '';
  return text.length > 900 ? text.slice(0, 900).replace(/\s+\S*$/, '') + ' …' : text;
}
function isConversationDoc(r) {
  const m = r.metadata || {};
  return m.type === 'conversation' || m.source === 'discord-talk' || /^\s*talk with\b/i.test(String(m.title || ''));
}
async function searchMyMemoryForPulse(query, deps) {
  const search = (deps && deps.search) || ((q, o) => require(path.join(ROOT, 'lib', 'supermemory')).search(q, o));
  const raw = await search(String(query || '').slice(0, 400), { containerTags: ['mags'], limit: 10, timeoutMs: 10000, apiVersion: 'v3' });
  const out = []; let dropped = 0;
  for (const r of raw || []) {
    if (isConversationDoc(r)) { dropped++; continue; }
    const t = memoryHitText(r);
    if (!t) { dropped++; continue; }
    const title = String((r.metadata && r.metadata.title) || '');
    out.push('[' + (/pulse/i.test(title) ? 'your Pulse' : 'your reflection') + '] ' + t);
    if (out.length >= 4) break;
  }
  return { text: out.length ? out.join('\n\n') : 'Nothing in your memory came back for "' + query + '".', dropped };
}
// Past coverage: the reporters' canon_recall (cron-desk-writer.js, live since pipeline.89): bay-tribune before the fired
// Cycle (cycle metadata, else the title), lore and filing footers out, a hit must carry the query's own terms (agy 12-05 F1).
async function searchPastCoverageForPulse(query, cycle, deps) {
  const recall = (deps && deps.recall) || require(path.join(ROOT, 'scripts', 'cron-desk-writer')).toolCanonRecall;
  const mi = require(path.join(ROOT, 'lib', 'magsIdentity'));
  const text = String(await recall({ query }, Number(cycle)) || '');
  const re = mi.rule3Re();
  const kept = text.split('\n').filter(l => !re.test(l));
  return { text: kept.join('\n') || 'No published piece came back for "' + query + '".', dropped: text.split('\n').length - kept.length };
}

async function pulseLookups(cycle, system, user, searches, deps) {
  const started = Date.now();
  const rec = { searches: [], rounds: 0, capHit: false, findings: '', note: '' };
  const found = [];   // kept through a failure: what she found before a later round failed still reaches the write
  try {
    const client = (deps && deps.client) || narratorClient();
    const messages = [{ role: 'user', content: user + LOOKUP_ASK }];
    while (rec.searches.length < searches && rec.rounds < searches) {
      const left = LOOK_BUDGET_MS - (Date.now() - started);
      if (left < 5000) { rec.note = 'time budget spent'; break; }
      rec.rounds++;
      const resp = await client.messages.create({ model: anthropicSlug(NARRATOR_MODEL), max_tokens: LOOK_ROUND_TOKENS, system, messages, tools: PULSE_LOOKUP_TOOLS },
        { timeout: Math.min(LOOK_CALL_MS, left), maxRetries: 0 });
      const uses = (resp.content || []).filter(b => b.type === 'tool_use');
      if (resp.stop_reason !== 'tool_use' || !uses.length) { rec.note = resp.stop_reason === 'max_tokens' ? 'round ' + rec.rounds + ' cut at ' + LOOK_ROUND_TOKENS + ' tokens' : 'stopped on her own (' + resp.stop_reason + ')'; break; }
      messages.push({ role: 'assistant', content: resp.content });   // thinking blocks ride back unchanged
      const results = [];
      for (const tu of uses) {
        const q = String(tu.input && tu.input.query || '').trim();
        if (rec.searches.length >= searches) { results.push({ type: 'tool_result', tool_use_id: tu.id, content: 'No more looking this time.' }); continue; }
        let r;
        try {
          r = tu.name === 'search_my_memory' ? await searchMyMemoryForPulse(q, deps)
            : tu.name === 'search_past_coverage' ? await searchPastCoverageForPulse(q, cycle, deps)
            : { text: '(no such tool)', dropped: 0 };
        } catch (e) { r = { text: '(' + tu.name + ' failed: ' + e.message + ')', dropped: 0 }; }
        rec.searches.push({ tool: tu.name, query: q, chars: r.text.length, dropped: r.dropped });
        found.push('— ' + q + ' (' + (tu.name === 'search_my_memory' ? 'your memory' : 'past coverage') + ') —\n' + r.text);
        results.push({ type: 'tool_result', tool_use_id: tu.id, content: r.text });
      }
      messages.push({ role: 'user', content: results });
    }
    if (rec.searches.length >= searches) rec.capHit = true;
    if (!rec.note) rec.note = rec.capHit ? 'the dial ended the look' : 'round cap';
  } catch (e) {
    rec.note = 'look failed: ' + e.message;
  }
  rec.findings = found.join('\n\n').slice(0, LOOKUP_FINDINGS_CAP);
  console.log('  [lookups] ' + rec.searches.length + ' search(es), ' + rec.rounds + ' round(s), ' + rec.note +
    (rec.searches.length ? ': ' + rec.searches.map(s => (s.tool === 'search_my_memory' ? 'memory' : 'coverage') + ' "' + s.query + '"').join(' | ') : '') +
    ' (' + Math.round((Date.now() - started) / 1000) + ' s)');
  return rec;
}

async function stepNarrate(cycle) {
  console.log('--- step 3: narration (Mags) ---');
  const curation = readJsonSafe(path.join(ROOT, 'output', 'edition_curation_c' + cycle + '.json'));
  if (!curation) throw new Error('no edition_curation_c' + cycle + '.json — run --step curate first');
  const set = loadStagedSet(cycle);
  const byStem = {}; for (const e of set) byStem[e.stem] = e;
  const material = narrationMaterial(curation.selected, byStem);
  if (!material) throw new Error('curated set resolved to zero articles');
  // research.29 Move 5: the crossing citizens the curation step found, ahead of the reporting
  const crossovers = printedCrossovers(curation.crossovers, curation.selected);
  const system = NARRATOR_CHARGE(cycle, crossovers.length);
  const user = crossoverBlock(crossovers) + 'THE WEEK\'S REPORTING (your staff, already cleared and published):\n\n' + material;
  // pipeline.128: she looks things up first (her memory, past coverage); a look that fails or finds nothing leaves
  // the write exactly as before. The look never throws.
  // --lookups N overrides the dial for one hand run (a proof's control arm); the cron passes none
  const searches = arg('--lookups', null) != null ? Number(arg('--lookups', null)) : await pulseLookupDial();
  const look = searches > 0 ? await pulseLookups(cycle, system, user, searches) : { findings: '', note: 'off (pulseLookupSearches 0)' };
  const lookPath = path.join(ROOT, 'output', 'pulse_lookups_c' + cycle + '.json');
  try { fs.writeFileSync(PULSE_OUT ? PULSE_OUT.replace(/\.md$/, '') + '.lookups.json' : lookPath, JSON.stringify(Object.assign({ cycle: Number(cycle), dial: searches }, look), null, 2) + '\n'); }
  catch (e) { console.log('  [lookups] record not written: ' + e.message); }
  const pulse = await anthropicChat(NARRATOR_MODEL, system,
    // 3600, not 2200: Sonnet 5.5 reasons before it writes and OpenRouter cannot turn that off,
    // so ~800 thinking tokens share this cap with the ~1500-token narration (research.28 run).
    look.findings ? user + LOOKUP_FINDINGS_HEAD + look.findings : user, look.findings ? PULSE_WRITE_TOKENS : 3600);
  // --pulse-out writes the Pulse elsewhere (a proof run must not overwrite the published Pulse's source)
  const p = PULSE_OUT || path.join(ROOT, 'output', 'cycle_pulse_c' + cycle + '.md');
  fs.writeFileSync(p, pulse + '\n');
  console.log(pulse.split(/\s+/).length + ' words → ' + path.relative(ROOT, p));
  return { words: pulse.split(/\s+/).length, path: p };
}

// ---------------------------------------------------------------------------
// Step 4 — publish: the canon door. Assemble narration + curated articles into
// the edition artifact; --apply runs canon ingest + the permanent-notebook add.
// Byline lines are emitted in the published form ingestEdition regexes
// (`By <Name> | Bay Tribune <Desk>`) — the extractBylineMeta seam, plan §Phase 1.
// ---------------------------------------------------------------------------
// The compiled edition's article bodies. pipeline.121 task 1 (agy 2026-11-29 F8): the edition file is a
// reader surface (NotebookLM source, Drive, the civic run's read) — prose only, as the swept canon docs are;
// each article's INTAKE register stays in its staged file and canon metadata.
function editionBody(selected, set) {
  const byStem = {}; for (const e of set) byStem[e.stem] = e;
  const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  return selected.map(stem => {
    const e = byStem[stem];
    if (!e) return null;
    return 'By ' + (e.sidecar.byline || 'Bay Tribune Staff') + (e.sidecar.desk ? ' | Bay Tribune ' + cap(e.sidecar.desk) : '') +
      '\n\n' + readerCopy(e.text);
  }).filter(Boolean).join('\n\n============================================================\n\n');
}

async function stepPublish(cycle) {
  console.log('--- step 4: publish (canon door) ---');
  const curation = readJsonSafe(path.join(ROOT, 'output', 'edition_curation_c' + cycle + '.json'));
  const pulsePath = path.join(ROOT, 'output', 'cycle_pulse_c' + cycle + '.md');
  if (!curation) throw new Error('run --step curate first');
  if (!fs.existsSync(pulsePath)) throw new Error('run --step narrate first');
  const set = loadStagedSet(cycle);
  const body = editionBody(curation.selected, set);
  const edition = [
    'THE CYCLE PULSE — ' + simClock(cycle),
    'The Bay Tribune — Oakland',
    'Narrated by Mags Corliss, Editor-in-Chief',
    '',
    '============================================================',
    '',
    fs.readFileSync(pulsePath, 'utf8').trim(),
    '',
    '============================================================',
    '',
    'THE WEEK\'S REPORTING',
    '',
    body,
    '',
    '— The Bay Tribune, ' + simClock(cycle)
  ].join('\n');
  const outPath = path.join(ROOT, 'editions', 'cycle_pulse_c' + cycle + '.txt');
  fs.writeFileSync(outPath, edition + '\n');
  console.log('edition assembled → ' + path.relative(ROOT, outPath) + ' (' + curation.selected.length + ' article(s) + narration)');
  if (!APPLY) {
    console.log('(dry-run) would run:');
    console.log('  node scripts/ingestEdition.js ' + path.relative(ROOT, outPath) + ' --cycle ' + cycle);
    console.log('  nlm source add <permanent notebookId> --file ' + path.relative(ROOT, outPath));
    console.log('  node scripts/saveToDrive.js ' + path.relative(ROOT, outPath) + ' edition');
    return { published: false };
  }
  const { spawnSync } = require('child_process');
  const ing = spawnSync('node', [path.join(ROOT, 'scripts', 'ingestEdition.js'), outPath, '--cycle', String(cycle)], { stdio: 'inherit' });
  if (ing.status !== 0) throw new Error('ingestEdition failed (exit ' + ing.status + ')');
  const config = readJsonSafe(path.join(ROOT, 'config', 'notebooklm.json')) || {};
  if (!config.notebookId) throw new Error('config/notebooklm.json missing notebookId (permanent notebook)');
  const { nlm } = require(path.join(ROOT, 'scripts', 'notebooklmPush'));
  const add = nlm(['source', 'add', config.notebookId, '--file', outPath, '--title', 'The Cycle Pulse — ' + simClock(cycle), '--wait']);
  // nlm() returns {ok, out} (see notebooklmPush.js) — this checked {status,
  // stdout, stderr}, which don't exist on that shape, so a successful push
  // reported "Fatal: ... undefined" every time. Found live 2026-08-15 when a
  // real publish threw despite the source landing in the notebook correctly.
  if (!add.ok) throw new Error('NotebookLM source add failed: ' + String(add.out || '').slice(0, 200));
  console.log('published: canon ingest + permanent notebook (' + config.notebookName + ')');
  // pipeline.79 (codex .79 #3): the canon door completed for exactly these stems — the only thing
  // that lets stepSheets write byline-published (MEDIA tier credit).
  fs.writeFileSync(path.join(ROOT, 'output', 'edition_published_c' + cycle + '.json'), JSON.stringify({
    cycle: String(cycle), selected: curation.selected, edition: path.relative(ROOT, outPath),
    editionSha256: crypto.createHash('sha256').update(fs.readFileSync(outPath)).digest('hex'),
    publishedAt: new Date().toISOString() }, null, 2));
  const sourceIdMatch = String(add.out || '').match(/Source ID:\s*(\S+)/);
  const sourceId = sourceIdMatch ? sourceIdMatch[1] : null;
  // S429 — the edition is canon the moment it lands; record it in the fail-closed source
  // policy or notebooklmCanonSourcesValidate.js reports it unclassified (C104 + C105 were).
  const { recordCanonSource } = require(path.join(ROOT, 'scripts', 'notebooklmPush'));
  recordCanonSource(sourceId, 'allowedPublishedSourceIds', {
    title: 'The Cycle Pulse — ' + simClock(cycle),
    classification: 'published',
    reason: 'Published Cycle Pulse edition, added to the permanent notebook by the Saturday run (cron-saturday-run.js stepPublish).',
    evidence: [path.relative(ROOT, outPath)],
  });
  // pipeline.104 (builder 2026-11-08): the edition itself goes to the Cycle Pulse Drive folder
  // (Y-003); the audio goes to Weekly_News below. Non-blocking: a Drive failure never un-publishes.
  const drop = spawnSync('node', [path.join(ROOT, 'scripts', 'saveToDrive.js'), outPath, 'edition'],
    { encoding: 'utf-8', timeout: 300 * 1000 });
  const dropOut = ((drop.stdout || '') + (drop.stderr || '')).trim();
  if (drop.status !== 0) console.log('EDITION DRIVE DROP SKIPPED (non-blocking): ' + dropOut.slice(0, 300));
  else console.log('edition Drive drop: ' + ((dropOut.match(/Link: (\S+)/) || [])[1] || 'done'));
  if (config.saturdayAudio !== false) {
    try {
      const { generateAndDeliverEditionAudio } = require(path.join(ROOT, 'scripts', 'notebooklmPush'));
      const audio = await generateAndDeliverEditionAudio({
        notebookId: config.notebookId,
        sourceId: sourceId,
        cycle: cycle,
        config: config,
        format: config.audioFormat || 'deep_dive',
        length: 'long',
        label: 'The Cycle Pulse — ' + simClock(cycle),
        content: '🎧 **The Cycle Pulse — ' + simClock(cycle) + '**\nSaturday edition audio · deep_dive/long',
        driveDest: config.driveDest || 'audio',
      });
      if (audio && audio.audioPath) {
        console.log('saturday audio → ' + path.relative(ROOT, audio.audioPath));
      }
    } catch (e) {
      console.log('SATURDAY AUDIO SKIPPED (non-blocking): ' + e.message);
    }
  }
  // pipeline.79: byline-published rows are written by stepSheets from the curated set.
  return { published: true, path: outPath };
}

// ---------------------------------------------------------------------------
// pipeline.62 — rate the edition that was just published.
//
// This ran as a manual step and so ran never: Edition_Coverage_Ratings stopped
// at C102 and C103/C104 published with no media-feedback signal at all, which
// nothing noticed until pre-flight was chased by hand. Hanging it off the
// edition artifact rather than a second cron line means it cannot fire before
// the file exists or drift onto a different cycle's edition.
//
// Deliberately NON-FATAL to the chain. Publish has already succeeded by this
// point — canon is ingested and the notebook is pushed — so throwing here would
// strand sweep/sheets/signals over a ratings row. The failure is instead made
// loud in the log AND independently caught next cycle: preflightInputCheck.js
// reports missing coverage for the previous cycle, so a silent miss is not
// possible the way it was for C103/C104.
async function stepCoverage(cycle) {
  console.log('--- step 4b: edition coverage ratings ---');
  const editionPath = path.join(ROOT, 'editions', 'cycle_pulse_c' + cycle + '.txt');
  if (!fs.existsSync(editionPath)) {
    console.error('[COVERAGE SKIPPED] no edition at ' + path.relative(ROOT, editionPath) + ' — publish must run first.');
    return { rated: false, reason: 'no-edition' };
  }
  const { spawnSync } = require('child_process');
  const r = spawnSync('node',
    [path.join(ROOT, 'scripts', 'rateEditionCoverage.js'), editionPath, APPLY ? '--apply' : '--dry-run'],
    { stdio: 'inherit' });
  if (r.status !== 0) {
    // exit 2 = the rater's own gates: no articles, or nothing resolved to a
    // domain. Both mean the edition format moved and the rater needs a look.
    console.error('[COVERAGE FAIL] rateEditionCoverage exited ' + r.status + ' for c' + cycle + '.');
    console.error('  The edition published fine; its media-feedback signal did NOT land.');
    console.error('  Next pre-flight will report coverage missing for c' + cycle + '.');
    return { rated: false, reason: 'rater-exit-' + r.status };
  }
  console.log('coverage ratings ' + (APPLY ? 'written' : 'dry-run only') + ' for c' + cycle);
  return { rated: true };
}

// ---------------------------------------------------------------------------
// ---------------------------------------------------------------------------
// Step 4c — remember (pipeline.100, builder 2026-11-09: "add the saturday run to her brain").
// The Pulse is Mags' own writing; her store is where her Discord talks and reflections already
// live and what her bot and reflection read back. One document per Cycle, upserted on customId,
// sim-clock labelled (the store reaches her prompts: no calendar date), written once (the store appends on a
// repeated customId, so the step reads before it writes). Only a Pulse the canon
// door published is hers to remember — the published record names the exact edition.
// ---------------------------------------------------------------------------
const MAGS_STORE_TAG = 'mags';

function magsPulseMemoryDoc(cycle, pulseText, pieceCount) {
  const when = simClock(cycle);
  return {
    customId: 'mags-pulse-c' + cycle,
    containerTags: [MAGS_STORE_TAG],
    metadata: { title: 'Cycle Pulse — ' + when, source: 'saturday-run', cycle: String(cycle) },
    content: 'Mags Corliss — the Cycle Pulse I wrote and published for ' + when +
      (pieceCount ? ' (' + pieceCount + ' pieces from my staff ran under it)' : '') + ':\n\n' + String(pulseText).trim()
  };
}

async function stepRemember(cycle) {
  console.log('--- step 4c: remember (the Pulse → her own memory) ---');
  const published = readJsonSafe(path.join(ROOT, 'output', 'edition_published_c' + cycle + '.json'));
  if (!published) throw new Error('no edition_published_c' + cycle + '.json — the canon door has not published this Pulse');
  const pulsePath = path.join(ROOT, 'output', 'cycle_pulse_c' + cycle + '.md');
  const editionPath = path.join(ROOT, published.edition || '');
  if (!fs.existsSync(pulsePath)) throw new Error('no cycle_pulse_c' + cycle + '.md');
  const pulse = fs.readFileSync(pulsePath, 'utf8').trim();
  if (!pulse) throw new Error('cycle_pulse_c' + cycle + '.md is empty');
  // The narration on disk must be the one that printed: a re-narrated file after publish is not her published Pulse.
  if (!fs.existsSync(editionPath) || fs.readFileSync(editionPath, 'utf8').indexOf(pulse) === -1) {
    throw new Error('cycle_pulse_c' + cycle + '.md is not the narration inside ' + (published.edition || 'the published edition'));
  }
  const doc = magsPulseMemoryDoc(cycle, pulse, (published.selected || []).length);
  if (!APPLY) {
    console.log('(dry-run) would upsert ' + doc.customId + ' → ' + MAGS_STORE_TAG + ' (' + doc.content.split(/\s+/).length + ' words): ' + doc.content.slice(0, 160).replace(/\n+/g, ' ') + '…');
    return { remembered: false, customId: doc.customId };
  }
  if (!API_KEY) throw new Error('SUPERMEMORY_CC_API_KEY missing');
  // The store APPENDS on a repeated customId (citizenPage.js pipeline.94: "old --- new" in one doc), so a
  // recovery re-run would double the Pulse inside her memory. Read first; write only when it is not there.
  const has = await require(path.join(ROOT, 'lib', 'personaProvider')).storeHasDoc_(doc.customId);
  if (has === true) { console.log('already remembered: ' + doc.customId); return { remembered: true, customId: doc.customId, already: true }; }
  if (has === null) throw new Error('could not read the store for ' + doc.customId + ' — not writing blind');
  await postDocument(doc);
  console.log('remembered: ' + doc.customId + ' → ' + MAGS_STORE_TAG);
  return { remembered: true, customId: doc.customId };
}

async function main() {
  // --cycle overrides; otherwise the single source of truth (engine.81 —
  // freshest world_summary; noArgv because this script parses its own flags
  // and getCurrentCycle's argv scan would eat e.g. `--top 9`). Exits loudly
  // on failure — a cron must never run against a guessed cycle.
  const cycle = arg('--cycle', null) || require(path.join(ROOT, 'lib', 'getCurrentCycle'))({ noArgv: true });
  const step = arg('--step', null);
  console.log('Saturday run — c' + cycle + (APPLY ? ' [APPLY]' : ' [dry-run]'));
  const dispatch = {
    index: () => stepIndex(),
    audit: () => stepAudit(cycle), curate: () => stepCurate(cycle),
    narrate: () => stepNarrate(cycle), publish: () => stepPublish(cycle),
    coverage: () => stepCoverage(cycle), remember: () => stepRemember(cycle),
    sweep: () => stepSweep(cycle), sheets: () => stepSheets(cycle),
    signals: () => stepSignals(cycle), daily: () => stepDaily(cycle),
    attach: () => stepAttach(cycle)
  };
  if (step) {
    if (!dispatch[step]) throw new Error('unknown --step "' + step + '" (want audit|curate|narrate|attach|publish|remember|coverage|sweep|index|sheets|signals|daily)');
    const res = await dispatch[step]();
    if (res && res.retractFailed && res.retractFailed.length) throw new Error(res.retractFailed.length + ' retraction(s) failed — re-run --step sweep --apply');
  } else {
    // Plan §Phase 3 order: audit → curate → narrate → publish → sweep → sheets → signals.
    // pipeline.62 inserts coverage straight after publish — it reads the file
    // publish just wrote, and it must not gate the steps behind it.
    await stepAudit(cycle);
    await stepCurate(cycle);
    // infrastructure.21 (agy 12-04 F4): a failed narration holds the canon door (no Pulse, and never a stale
    // Pulse file left from an earlier run), loud; the steps that read the staged set still run; the run fails at the end.
    let narrateErr = null;
    try {
      await stepNarrate(cycle);
    } catch (e) {
      narrateErr = e;
      const recover = 'node scripts/cron-saturday-run.js --cycle ' + cycle + ' --step narrate, then --step publish --apply, then --step remember --apply';
      console.error('[NARRATE FAILED] ' + e.message);
      console.error('  Canon door held this run (no Pulse). Recover: ' + recover);
      try {
        const { sendDiscordText } = require(path.join(ROOT, 'scripts', 'notebooklmPush'));
        await sendDiscordText('🚨 **Saturday Pulse failed (c' + cycle + ')**: ' + e.message + '\nCanon door held. Recover: `' + recover + '`');
      } catch (e2) {
        console.error('[DISCORD PING FAILED] (non-blocking): ' + e2.message);
      }
    }
    // engine.270 Task 7: the attach pass runs before the canon door so the sweep
    // metadata and the Storyline_Ledger see the same storylines. A local sidecar
    // write: a failure never blocks the door, and it HOLDS step 6b — the ledger
    // merge adds counts, so a run that merged and then re-ran after recovery
    // would count the week twice (codex 2026-10-28 #2). Recovery runs the merge once.
    let attachErr = null;
    try {
      await stepAttach(cycle);
    } catch (e) {
      attachErr = e;
      const recover = 'node scripts/cron-saturday-run.js --cycle ' + cycle + ' --step attach --apply, then --step signals --apply';
      console.error('[ATTACH FAILED] ' + e.message);
      console.error('  Storyline_Ledger is held this run. Recover: ' + recover);
      try {
        const { sendDiscordText } = require(path.join(ROOT, 'scripts', 'notebooklmPush'));
        await sendDiscordText('🚨 **Saturday storyline attach failed (c' + cycle + ')**: ' + e.message +
          '\nStoryline_Ledger held. Recover: `' + recover + '`');
      } catch (e2) {
        console.error('[DISCORD PING FAILED] (non-blocking): ' + e2.message);
      }
    }
    // engine.114 (S427): stepPublish can throw on either armed gate — the
    // ingestEdition exit-code check or the NotebookLM `source add` check —
    // and until now an uncaught throw here aborted every step below it.
    // coverage/sweep/signals read the staged set and the scorecard, never the
    // edition file. stepSheets reads the publish receipt (edition_published_c<N>.json)
    // since 2026-10-16: with no receipt it writes no coverage or byline-published
    // credit and logs the recover line, so a canon-door failure still has no reason
    // to take Storyline_Ledger down with it. Surface it loud, keep going, still
    // fail the run at the end so this doesn't become a new silent false-clear.
    let publishErr = null;
    try {
      if (narrateErr) throw new Error('held: the Pulse did not narrate (' + narrateErr.message + ')');
      await stepPublish(cycle);
    } catch (e) {
      publishErr = e;
      const recover = 'node scripts/cron-saturday-run.js --cycle ' + cycle + ' --step publish --apply';
      console.error('[PUBLISH FAILED] ' + e.message);
      console.error('  Canon door did not complete; coverage/sweep/sheets/signals will still run.');
      console.error('  Recover: ' + recover);
      try {
        const { sendDiscordText } = require(path.join(ROOT, 'scripts', 'notebooklmPush'));
        await sendDiscordText('🚨 **Saturday canon door failed (c' + cycle + ')**: ' + e.message +
          '\nRecover: `' + recover + '`');
      } catch (e2) {
        console.error('[DISCORD PING FAILED] (non-blocking): ' + e2.message);
      }
    }
    // pipeline.100: her own memory of the Pulse, only when the canon door completed. Loud, never
    // blocks the steps below, still fails the run at the end.
    let rememberErr = null;
    if (!publishErr) {
      try {
        await stepRemember(cycle);
      } catch (e) {
        rememberErr = e;
        console.error('[REMEMBER FAILED] ' + e.message);
        console.error('  Recover: node scripts/cron-saturday-run.js --cycle ' + cycle + ' --step remember --apply');
      }
    }
    await stepCoverage(cycle);
    const sweep = await stepSweep(cycle);
    // pipeline.84 Task 3: the master article index rebuilds after the sweep. Context only (the dashboard
    // search, Jax's prior coverage): a failure is loud and fails the run at the end, never the steps below.
    let indexErr = null;
    try {
      stepIndex();
    } catch (e) {
      indexErr = e;
      console.error('[INDEX FAILED] ' + e.message);
      console.error('  Recover: node scripts/cron-saturday-run.js --cycle ' + cycle + ' --step index --apply');
    }
    await stepSheets(cycle);
    if (!attachErr) await stepSignals(cycle);
    else console.error('--- step 6b: storyline signals HELD (attach failed; see the recover line above) ---');
    if (narrateErr) throw narrateErr;
    if (publishErr) throw publishErr;
    if (attachErr) throw attachErr;
    if (indexErr) throw indexErr;
    if (rememberErr) throw rememberErr;
    // A canon-violation still in the store fails the run loud, after the steps below it ran.
    if (sweep.retractFailed.length) {
      throw new Error(sweep.retractFailed.length + ' retraction(s) failed — recover: node scripts/cron-saturday-run.js --cycle ' +
        cycle + ' --step sweep --apply');
    }
  }
}

if (require.main === module) {
  main().catch(err => { console.error('[saturday] Fatal: ' + err.message); process.exit(1); });
}

module.exports = { editionBody, writePrintedReporterRows, bylinePublishedRows, bylineResolves, magsPulseMemoryDoc, stepRemember, loadStagedSet, loadArcSeeds, excludeCanonViolations, stepSweep, stepDaily, dailyPending, retractionIds, articleCustomId, articleDoc, usageRowsFor, printedStems, printedOnly, citationSnippet, ROLE_TO_USAGE,
  aggregateStorylineSignals, mergeStorylineLedger, STORYLINE_LEDGER_HEADERS, verifyStagedProof,
  attachStorylines, storylineAttachNames, stepAttach, commitAttaches, loadStorylineRegistryStrict, checkStorylineRegistry, primarySlug,
  isCodeRenderedBrief, stagedGrade, bylinePublishedRows, bylineResolves,
  auditOne, auditPrompt, loadLedgerProfiles, worldSummaryText, livedEventsGroundTruth, livedDumpDir, deskSystem, crossoverCitizens, printedCrossovers, reserveDigestSeat, undockedGroundTruth, crossoverBonus, crossoverBlock, undockedBoardCandidates, NARRATOR_CHARGE, curationScore,
  pulseLookups, pulseLookupDial, searchMyMemoryForPulse, searchPastCoverageForPulse, isConversationDoc, memoryHitText, anthropicChat, PULSE_LOOKUP_TOOLS, LOOKUP_FINDINGS_HEAD,
  parseWorldRead, parseVoiceRead, voiceLineup, scrubNames, namesOf, VOICE_READ_CHARGE, worldReadScore, usableSavedRead, fillFormat, seatBoard, boardPosts, printedCitizensOf, coverageWatch, narrationMaterial, PULSE_FORMAT, WORLD_READ_CHARGE, stepCurate };
