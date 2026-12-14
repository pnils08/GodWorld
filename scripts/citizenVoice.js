#!/usr/bin/env node
/* citizenVoice — voice one citizen through the wake mechanism, on demand (Mike-direct S300).
 *
 * The first edition-run offload agent: when an edition needs a citizen's voice (a letter to
 * the editor, a street quote, a reaction), the desk calls THIS per citizen instead of one
 * premium LLM ventriloquizing them all. The citizen speaks from the same perception the wake
 * crons assemble — dials → disposition, real LifeHistory tail, co-residents, bonds, sports,
 * neighborhood texture, fenced own-page memory — via lib/wakePerception (Task 5 extraction),
 * spoken on the citizen's own model through the wake's own call (lib/citizenVoiceCall, infrastructure.21 Task 2).
 * Same mechanism, many mouths; this is also the doorway to agent-to-agent conversation
 * (citizen-loop-deepening Task 6 reuses exactly this assembly).
 *
 * ── CANON GUARD (amended pipeline.43 T1, Mike-direct S312) ─────────────────────────────────
 * READ-ONLY by default — no page docs, no Reflection_Intake, no dials, no LifeHistory, no
 * local state, no markRecalled. `--record` is the sanctioned write mode: the same page +
 * gated-intake-only wall as the wake (classify → page doc daypart='PRESS' → tension register
 * → one Reflection_Intake row, applied='no'). Dials still move ONLY at the cycle drain.
 * A voiced line becomes canon only if the edition publishes it (subjective→canon wall).
 *
 * Usage:
 *   node scripts/citizenVoice.js --pop=POP-00123 --ask="The Tribune ran a story about rising
 *     rents on your block. Write a short letter to the editor reacting to it." [--cycle=N]
 *     [--dry-run] [--json] [--max-tokens=260] [--model=provider/model] [--stdin] [--record]
 *   node scripts/citizenVoice.js --batch=asks.json [--cycle=N] [--dry-run]
 *   --dry-run : print the assembled prompts (+ would-be writes under --record), no API call.
 *   --json    : emit {popId,name,nh,occ,disposition,text} instead of plain text.
 *   --stdin   : read the ask from stdin (long briefs).
 *   --record  : after generating, run the wake write block (page + gated intake, PRESS).
 *   --batch   : JSON array of {pop, ask, record, maxTokens?} — sequential; one citizen's
 *               failure never kills the batch (lands as a fallback entry). Emits a JSON
 *               array {pop,name,quote,disp,recorded,fallback} to stdout; token usage to
 *               stderr. Exit 0 even with fallbacks.
 *   Exit 2 when the citizen can't be voiced (no dials / not in ledger) — caller falls back.
 *
 * Plan: docs/plans/2026-07-11-citizen-voice-quote-supply.md (pipeline.43 T1–T2; supersedes
 * the read-only-only guard in docs/plans/2026-07-06-citizen-loop-deepening.md Task 9).
 */
require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const sheets = require('/root/GodWorld/lib/sheets');
// One read of a tab per run (2026-11-25: P Slayer's four interviews read Simulation_Ledger, LifeHistory_Log and
// Relationship_Bonds once per loader per citizen and hit the Sheets per-minute read quota at 13:16). A run's only sheet
// write is the Reflection_Intake append, which reads nothing back, so a tab read once holds for the whole run. A failed
// read is not kept: the next call reads again.
// pipeline.110 Task 11 cut 2 (2026-12-03): the memo patches the shared lib/sheets module, so it is installed by the CLI
// and, for a caller that imports this file (a council seat's door-knock inside the civic run), only around the doors
// (withReadMemo) — never for the importing process's whole run, whose own reads must see its own writes.
let memoOn = false;
function installReadMemo() {
  if (memoOn) return () => {};
  memoOn = true;
  const keepRaw = sheets.getRawSheetData, keepObj = sheets.getSheetAsObjects;
  const rawRead = sheets.getRawSheetData;
  const memo = new Map();
  // pipeline.121 task 5 (agy 2026-11-29 F8): a read the per-minute quota turns away is read again after the minute
  // turns (25 s, then 50 s). Only the read retries: nothing has been asked or written yet, so nothing doubles.
  const QUOTA_WAITS_MS = [25000, 50000];
  const isQuota = (e) => /quota exceeded|rate limit|\b429\b/i.test(String(e && e.message || '')) || (e && (e.code === 429 || e.status === 429));
  const readWithRetry = async (tab) => {
    for (let attempt = 0; ; attempt++) {
      try { return await rawRead.call(sheets, tab); } catch (e) {
        if (!isQuota(e) || attempt >= QUOTA_WAITS_MS.length) throw e;
        console.error('citizenVoice: Sheets read quota on ' + tab + ', retry in ' + QUOTA_WAITS_MS[attempt] / 1000 + ' s');
        await new Promise((r) => setTimeout(r, QUOTA_WAITS_MS[attempt]));
      }
    }
  };
  sheets.getRawSheetData = function (tab) {
    if (!memo.has(tab)) memo.set(tab, readWithRetry(tab).catch((e) => { memo.delete(tab); throw e; }));
    return memo.get(tab);
  };
  // coResidents reads Simulation_Ledger as objects, once per citizen asked — the same read-once and retry.
  const objRead = sheets.getSheetAsObjects, objMemo = new Map();
  sheets.getSheetAsObjects = function (tab) {
    if (!objMemo.has(tab)) objMemo.set(tab, (async () => {
      for (let attempt = 0; ; attempt++) {
        try { return await objRead.call(sheets, tab); } catch (e) {
          if (!isQuota(e) || attempt >= QUOTA_WAITS_MS.length) throw e;
          console.error('citizenVoice: Sheets read quota on ' + tab + ', retry in ' + QUOTA_WAITS_MS[attempt] / 1000 + ' s');
          await new Promise((r) => setTimeout(r, QUOTA_WAITS_MS[attempt]));
        }
      }
    })().catch((e) => { objMemo.delete(tab); throw e; }));
    return objMemo.get(tab);
  };
  // infrastructure.21 (agy 2026-12-04 B2): a run does write a tab it reads — ensurePagePointer_ (lib/citizenPage.js)
  // writes a citizen's page pointer to Simulation_Ledger and reads it back to verify. The memo answered that read with
  // the copy from before the write, so every citizen without a pointer failed "write verify" and the answer already
  // spoken was thrown away (29 in C117–C118). A write drops that tab from both memos; the next read is fresh.
  const tabOf = (range) => String(range || '').split('!')[0].replace(/^'|'$/g, '');
  const forget = (tab) => { if (tab) { memo.delete(tab); objMemo.delete(tab); } };
  const keepW = {};
  const wrap = (name, tabFrom) => {
    if (typeof sheets[name] !== 'function') return;
    keepW[name] = sheets[name];
    sheets[name] = async function (...a) {
      try { return await keepW[name].apply(sheets, a); } finally { for (const t of tabFrom(a)) forget(t); }
    };
  };
  wrap('updateRange', (a) => [tabOf(a[0])]);
  wrap('appendRows', (a) => [a[0]]);
  wrap('appendRowsDetailed', (a) => [a[0]]);
  wrap('updateRangeByPosition', (a) => [a[0]]);
  wrap('updateCell', (a) => [a[0]]);
  wrap('updateRowFields', (a) => [a[0]]);
  wrap('batchUpdate', (a) => (Array.isArray(a[0]) ? a[0] : []).map((u) => tabOf(u && u.range)));
  return () => {
    sheets.getRawSheetData = keepRaw; sheets.getSheetAsObjects = keepObj;
    for (const name of Object.keys(keepW)) sheets[name] = keepW[name];
    memoOn = false;
  };
}
async function withReadMemo(fn) {
  const restore = installReadMemo();
  try { return await fn(); } finally { restore(); }
}
const dials = require('/root/GodWorld/lib/citizenDials');
const page = require('/root/GodWorld/lib/citizenPage');
const memoryFence = require('/root/GodWorld/lib/memoryFence');
const classifier = require('/root/GodWorld/lib/reflectionClassifier');
const reporterDial = require('/root/GodWorld/lib/reporterDialEvents'); // engine.347 Task 3: where a reporter's filed / graded line lands
const getCurrentCycle = require('/root/GodWorld/lib/getCurrentCycle');
const interviewContract = require('./newsroomInterviewContract');
const { matchBondTargets_ } = require('./bondTargetMatch'); // engine.130 — PRESS rows carry BondTarget (col I) like the wake
const { buildPool, coResidents, loadLifeArc, loadSportsSlice, loadNeighborhoodTexture,
  loadBonds, loadFamily, loadHealthState, loadOwnPageReadback, dialTrajectory, renderStanding, loadOwnFeedLines, stationLine } = require('/root/GodWorld/lib/wakePerception'); // loadHealthState engine.101
const showRecord = require('./undockedShowRecord'); // pipeline.95 — an UNDOCKED pilot knows they flew health slice; renderStanding engine.147
const { speak } = require('../lib/citizenVoiceCall'); // infrastructure.21 Task 2 cut 1 — a citizen speaks on their own model

const ARGV = process.argv.slice(2);
const DRY = ARGV.includes('--dry-run');
// pipeline.111 (builder 2026-11-21: "She doesn't run as a citizen Cron at work … her 3 wakes are the media
// Cron, pull out around Oakland"): a reporter's morning plan wakes on her sheet line and her seat file (bio, job,
// tools), not her citizen life, the city sports line, her neighborhood or her page notes.
// The desk cron passes --seat-file on a seat-file reporter's morning call only; interviews never carry it.
const SEAT_FILE_ARG = (ARGV.find(a => a.startsWith('--seat-file=')) || '').slice('--seat-file='.length) || null;
const REPORTER_WAKE = !!SEAT_FILE_ARG;
const REPORTER_SEAT = REPORTER_WAKE ? require('fs').readFileSync(SEAT_FILE_ARG, 'utf8').trim() : '';
const JSON_OUT = ARGV.includes('--json');
const RECORD = ARGV.includes('--record');
// ADR-0017: typed Packet in, claim-class JSON out. This mode is deliberately
// read-only so a bounded interview cannot write PRESS state.
const EVIDENCE_BOUND = ARGV.includes('--evidence-bound');
const arg = (k, d) => { const m = ARGV.find((a) => a.startsWith(`--${k}=`)); return m ? m.split('=')[1] : d; };
const DEFAULT_MODEL = 'deepseek/deepseek-v4-flash-0731';   // the reporter's morning with no angle model (below), as before
// infrastructure.21 Task 2 cut 1 (D10): every citizen answer is spoken on the citizen's own model (lib/citizenModel through
// lib/citizenVoiceCall speak). --model is an explicit override only (a trial); a batch entry's `model` (the desk's
// `report` slot, cron-desk-run.js) is no longer read for a citizen's answer — cut 2 (D9) takes it out of the packages.
const MODEL = arg('model', null);
// The class billed: --cls from the caller, else W2 (a citizen answering). The class only bills; it steers nothing.
// --reporter-morning (fold 3): the desk's no-seat-file reporter morning (cron-desk-run.js, beside its --cls=W3) is the
// reporter planning, not a citizen speaking — it stays on the seat's angle model (--model) through generate() below, as
// before (D10). A --seat-file morning is the same. Without either flag every answer is a citizen's, through speak.
const CLS = arg('cls', null) || 'W2';
const REPORTER_MORNING = REPORTER_WAKE || ARGV.includes('--reporter-morning');

// Tension register — same file, cap, and expiry as citizen-wake.js (B2 index; the page is
// the durable surface). PRESS quotes participate in the same open-question lifecycle.
const TENSION_FILE = path.join(__dirname, '..', 'logs', 'citizen-tension-state.json');
const TENSION_CAP = 3;
// pipeline.96 — an interview's page doc is keyed by its weekday and the ask (citizenPage `day` + `ref`): a citizen is
// asked many times a Cycle, and the store appends a second write under a taken key into the first doc — one PRESS doc
// held up to five answers, and an answer appended after the scanner fetched the doc never reached the index.
// On 2026-10-30 after codex review.
const PAGE_EVENT_KEY = true;
const TENSION_EXPIRY_CYCLES = 12;
function loadTensionState() { try { return JSON.parse(fs.readFileSync(TENSION_FILE, 'utf8')); } catch (e) { return {}; } }
function saveTensionState(st) { try { fs.writeFileSync(TENSION_FILE, JSON.stringify(st, null, 2)); } catch (e) {} }
function openTensionsFor(state, popId, cycle) {
  const list = state[popId] || [];
  if (cycle != null) {
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].status === 'open' && (cycle - (Number(list[i].cy) || 0)) >= TENSION_EXPIRY_CYCLES) list.splice(i, 1);
    }
  }
  // builder 2026-12-14 (no one is broke; rents do not rise): a stored question carrying the real-world displacement frame
  // is not handed back to the citizen; it stays on their record (lib/displacementFrame.js)
  return list.filter((t) => t.status === 'open' && !require('../lib/displacementFrame').hardshipQuestion(t.q)).slice(-TENSION_CAP);
}

// Cross-call token accounting (acceptance 6) — per-call lines + batch total, stderr only.
const usageTotals = { calls: 0, prompt: 0, completion: 0 };
let lastCall = null; // pipeline.75 — the last generate()'s completion/maxTokens/finish, for the --json envelope

async function readStdin() {
  let buf = '';
  for await (const chunk of process.stdin) buf += chunk;
  return buf.trim();
}

// The reporter's morning only (REPORTER_MORNING, above): one model, no second, no memory search.
// timeoutMs: the caller's limit on the whole call, its busy retries and their waits included; none given = no limit.
async function generate(system, user, maxTokens, temperature, model, timeoutMs) {
  const selectedModel = model || DEFAULT_MODEL;
  // A provider that is busy (429) or down (5xx) refuses before anything is generated, so a retry can double nothing.
  // 2026-11-22: llama-4-maverick flapped 503/429 upstream and four of four interviews were lost in one wake.
  const BUSY_WAITS_MS = [5000, 15000];
  // one signal for every attempt (agy 2026-12-03 cut-2 #2: a fresh one per attempt let a door run three limits long)
  const signal = timeoutMs ? AbortSignal.timeout(timeoutMs) : null;
  const outOfTime = () => { const e = new Error('voice: no answer within ' + timeoutMs / 1000 + ' s'); e.name = 'TimeoutError'; return e; };
  let j;
  for (let attempt = 0; ; attempt++) {
    if (signal && signal.aborted) throw outOfTime();
    const r = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      ...(signal ? { signal } : {}),
      headers: { Authorization: 'Bearer ' + require('../lib/orKey').keyFor(arg('cls', null) || 'W2'),   // infrastructure.21 Task 3: --cls from the caller (the desk's morning: W3); a citizen answering: W2
        'Content-Type': 'application/json', 'HTTP-Referer': 'https://godworld.local' },
      body: JSON.stringify({ user: require('../lib/orKey').tagFor(arg('cls', null) || 'W2'), model: selectedModel, max_tokens: maxTokens,
        ...(/^deepseek\/deepseek-v4/.test(selectedModel) ? { reasoning: { enabled: false } } : {}), // builder 2026-10-12
        temperature: temperature == null ? 0.85 : temperature,
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    });
    // a body cut off by the caller's limit is the limit, never a busy provider to retry (agy 2026-12-03 cut-2 #2)
    j = await r.json().catch((e) => { if (signal && signal.aborted) throw outOfTime(); return { error: { code: r.status, message: 'unreadable reply (HTTP ' + r.status + ')' } }; });
    const code = Number(j && j.error && j.error.code);
    if (!(code === 429 || code >= 500) || attempt >= BUSY_WAITS_MS.length) break;
    console.error('[voice] provider busy (' + code + ') — retry ' + (attempt + 1) + ' in ' + BUSY_WAITS_MS[attempt] / 1000 + 's');
    await new Promise((res) => setTimeout(res, BUSY_WAITS_MS[attempt]));
  }
  if (j.error) throw new Error('voice: ' + (j.error.message || JSON.stringify(j.error)));
  const u = j.usage || {};
  usageTotals.calls += 1;
  usageTotals.prompt += Number(u.prompt_tokens) || 0;
  usageTotals.completion += Number(u.completion_tokens) || 0;
  console.error(`[tokens] call ${usageTotals.calls}: model=${selectedModel} prompt=${u.prompt_tokens || '?'} completion=${u.completion_tokens || '?'}`);
  lastCall = { completion: Number(u.completion_tokens) || 0, maxTokens, finish: j.choices?.[0]?.finish_reason || null }; // pipeline.75 cap-hit
  return String(j.choices?.[0]?.message?.content || '').trim();
}

// infrastructure.21 Task 2 cut 1 (D5, D6, D10): a citizen's answer on their own model, through the wake's call
// (lib/citizenVoiceCall speak): reasoning room for the families that must reason, the second model on a failure, one
// deadline for a door (D4/D7). Logs to stderr — stdout is the JSON the desk parses. Feeds usageTotals / lastCall and the
// [tokens] line, which names the model that answered (D11). o: { maxTokens, temperature, memory, timeoutMs, model }
async function speakAnswer(c, system, user, o) {
  const r = await speak({ popId: c.popId, system, user, maxTokens: o.maxTokens, temperature: o.temperature, memory: !!o.memory,
    ...(o.timeoutMs ? { deadlineMs: o.timeoutMs } : {}), ...(o.model ? { models: [o.model, o.model] } : {}),
    cls: CLS, log: (m) => console.error(m) });
  usageTotals.calls += 1;
  usageTotals.prompt += Number(r.usage.prompt) || 0;
  usageTotals.completion += Number(r.usage.completion) || 0;
  console.error(`[tokens] call ${usageTotals.calls}: model=${r.model} prompt=${r.usage.prompt || '?'} completion=${r.usage.completion || '?'}` +
    (r.searches.length ? ` searches=${r.searches.length}` : ''));
  lastCall = { completion: Number(r.usage.completion) || 0, maxTokens: o.maxTokens, finish: r.finish || null }; // a cap hit is read off finish (D3)
  return r;
}

// Which call answers (voiceOne's branch, fold 3): the reporter's morning (--reporter-morning / --seat-file) on generate()
// with the angle model (--model, else DEFAULT_MODEL), as before; every other answer is the citizen's, through speak —
// the woke branch D5 (memory on, 480, 0.85), evidence-bound D6 (0.25, memory off), a plain ask D10 (memory on, the
// caller's cap). o: { woke, evidenceBound, maxTokens, timeoutMs, model } -> { text, model }
async function answerFor(c, system, user, o) {
  if (REPORTER_MORNING) {
    const m = o.model || DEFAULT_MODEL;
    return { text: await generate(system, user, o.maxTokens, o.evidenceBound ? 0.25 : 0.85, m, o.timeoutMs), model: m };
  }
  const speakOpts = o.woke ? { maxTokens: WAKE_QUESTION_TOKENS, temperature: 0.85, memory: true }
    : o.evidenceBound ? { maxTokens: o.maxTokens, temperature: 0.25, memory: false }
    : { maxTokens: o.maxTokens, temperature: 0.85, memory: true };
  const r = await speakAnswer(c, system, user, Object.assign({ timeoutMs: o.timeoutMs, model: o.model }, speakOpts));
  return { text: r.text, model: r.model };
}

/* Voice one citizen. Returns {popId,name,nh,occ,disposition,text,recorded}.
 * Throws {code:2} when unvoiceable (no dials / not in ledger) so single-call
 * mode keeps its exit-2 contract and batch mode maps it to a fallback. */
// pipeline.95 — the show's nights, read once per process (a batch voices many citizens); unreadable = no block, said once.
let showNights = null;
function showFor(popId, cycle) {
  if (!showRecord.ON || !cycle) return '';
  try {
    if (!showNights) showNights = showRecord.loadNights();
    const t = showRecord.showBlockFor(showNights, popId, cycle, { log: (m) => console.error('[show] ' + m) });
    return t ? memoryFence.wrap(t, 'undocked-show:' + String(popId).toUpperCase()) : '';
  } catch (e) { showNights = []; console.error('[show] record unreadable, no show block this run: ' + e.message); return ''; }
}

// pipeline.111: the citizen cron's perception for one citizen, read-only (nothing is spent: no lived-event receipt, no
// ripple, no owed mark, no recall mark), and the reporter's question as the wake's question. → { system, user }
const WAKE_QUESTION_TOKENS = 480;   // citizen-wake's VOICE_TOKENS_QUESTION (pipeline.124 raised it 340 → 480; infrastructure.21 12-04: an interview wakes with the cron's room)
function partOfDay(d) {
  const h = Number(new Date(d || Date.now()).toLocaleString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', hour12: false })) % 24;
  return h < 11 ? 'morning' : h < 14 ? 'midday' : h < 17 ? 'afternoon' : h < 21 ? 'evening' : 'night';
}
// One read per batch run for what is the same for every citizen asked (the office sheet, this Cycle's lived events, the
// sports slice): four interviews made these reads four times and, with the old voice's reads ahead of them, hit the Sheets
// per-minute read quota (P Slayer's report stage, 2026-11-25 13:16 - "Quota exceeded ... Read requests per minute").
const RUN_CACHE = new Map();
function once(key, fn) { if (!RUN_CACHE.has(key)) RUN_CACHE.set(key, Promise.resolve().then(fn)); return RUN_CACHE.get(key); }
async function wakeForInterview(c, ownWake, cycle) {
  const W = require('/root/GodWorld/lib/wakePerception');
  const P = require('/root/GodWorld/lib/citizenWakePrompt');
  const resonance = require('/root/GodWorld/lib/resonanceRecall');
  const wake = partOfDay();
  const offices = await once('offices', () => W.loadOfficeHolders());
  if (offices && offices.byPop && offices.byPop[c.popId]) c.office = offices.byPop[c.popId];
  const livedEvents = cycle ? await once('lived:' + cycle, () => W.loadLivedEvents(cycle)) : [];
  const lived = Array.isArray(livedEvents) ? W.livedFor(c.popId, livedEvents, {}) : null;
  const livedLine = lived ? W.renderLivedLine(lived.event, cycle, lived.rel) : '';
  const showFenced = showFor(c.popId, cycle);   // already fenced by showFor (agy 2026-11-25 own-wake #2: wrapped twice)
  const [neighbors, sportsLine, lifeArc, bondsRes, familyLine, healthLine, cardRaw] = await Promise.all([
    W.coResidents(c.nh, c.popId), once('sports', () => W.loadSportsSlice()), W.loadLifeArc(c.popId), W.loadBonds(c.popId, { pairs: true }),
    W.loadFamily(c.popId), W.loadHealthState(c.popId), W.loadCardAnchor(c.popId)]);
  // pipeline.124 — the interview wakes the same person the cron wakes: the whole week in the life block
  if (cycle) { const week = await W.loadWeek(c.popId, cycle, c.lifeLines || []); c.life = W.shownLifeOf(c.life, c.lifeLines || [], week.lines); }
  const dayMoments = cycle ? await W.loadDayMoments(c.popId, cycle, wake, c.life) : { block: '' };
  c.dayMoments = (dayMoments && dayMoments.block) || '';
  const textureLine = W.loadNeighborhoodTexture(c.nh, cycle);
  const editionLine = P.loadEditionSlice(c.popId, c.name, c.nh, cycle);
  const cardBlock = cardRaw ? memoryFence.wrap(cardRaw, 'citizen-card:' + c.popId) : '';
  const voiceLine = W.loadVoiceTexture(c.popId);
  const tensionState = loadTensionState();
  const openTensions = openTensionsFor(tensionState, c.popId, cycle);
  const tensionBlock = openTensions.length ? memoryFence.wrap(openTensions.map((t) => t.q).join('\n'), 'citizen-tension:' + c.popId) : '';
  const question = String(ownWake.question || '').trim() || 'What is on your mind this week?';
  const reporter = String(ownWake.reporter || '').trim() || 'A reporter';
  const pageRead = await W.loadOwnPageReadback(c.popId, {
    cycle, wake, milestone: lifeArc,
    contextText: [question, textureLine, sportsLine, bondsRes.line, familyLine, healthLine, c.nh, c.occ, P.WAKE_FRAME[wake] || ''].filter(Boolean).join(' '),
    extraCandidates: resonance.tensionCandidates(tensionState[c.popId]).concat(resonance.unlivedCandidates(c.memReg)),
  });
  // pipeline.110 Task 11 cut 2 (agy 2026-12-01 canvass #5): a councilmember at the door is named as who she is, never as
  // the paper; ownWake.door is the caller's whole line ("Councilmember Janae Rivers, District 5"). The press keeps its line.
  const door = String(ownWake.door || '').trim();
  const asked = (door ? door + ' is at your door and asks you: "' : reporter + ' from the Bay Tribune asks you: "') +
    memoryFence.sanitize(question).replace(/"/g, "'") + '" Answer in your own words; if it has not happened to you, say so.';
  const p = P.buildVoicePrompts(c, neighbors, sportsLine, lifeArc, textureLine, bondsRes.line, familyLine, healthLine, pageRead.block,
    cycle, tensionBlock, editionLine, '', cardBlock, voiceLine, livedLine, showFenced, asked, wake);
  return { system: p.system, user: p.user, bondPairs: bondsRes.pairs || [] };
}

async function voiceOne(pool, popId, ask, { cycle, maxTokens, record, dry, preText, preKind, preScore, preMax, pageKey, evidenceBound,
  interviewMode, livedContextAllowed, ownLife, ownWake, model, daypart, timeoutMs, askClock }) {
  // daypart: the label the answer is recorded under (default PRESS; a council door-knock records CANVASS — agy canvass #1)
  const label = daypart || 'PRESS';
  const c = pool.find((p) => p.popId === popId);
  if (!c) { const e = new Error(`${popId} not voiceable (no DialState / not in ledger / no name+hood)`); e.code = 2; throw e; }
  // Recording an evidence-bound interview is the citizen cron hearing them.
  // A read-only interview never lands on the page and does not move the sim.

  const ownWakeRun = !!(ownWake && interviewMode && !REPORTER_WAKE);
  const woke = ownWakeRun ? await wakeForInterview(c, ownWake, cycle) : null;
  const [neighbors, sportsLine, lifeArc, bondsRes, familyLine, healthLine] = woke
    ? [[], '', '', { line: '', pairs: woke.bondPairs }, '', '']   // the wake read these; the old voice does not read them again
    : await Promise.all([
    coResidents(c.nh, c.popId), loadSportsSlice(), loadLifeArc(c.popId), loadBonds(c.popId, { pairs: true }), loadFamily(c.popId),
    loadHealthState(c.popId),
  ]);
  const bondsLine = bondsRes.line;   // prompt text, unchanged
  const bondPairs = bondsRes.pairs;  // engine.130 — {pop,name} for the intake BondTarget match
  const textureLine = woke ? '' : loadNeighborhoodTexture(c.nh, cycle);
  // agy 2026-11-25 own-wake #4: an own-wake interview reads its own page memory in wakeForInterview; no second fetch here
  const pageRead = ownWakeRun ? { block: '' } : await loadOwnPageReadback(c.popId, {
    cycle, wake: 'VOICE',
    contextText: [ask, textureLine, sportsLine, bondsLine, familyLine, healthLine, c.nh, c.occ].filter(Boolean).join(' '),
  });

  // Citizen-self system prompt — same block structure and immersion-ingredient order as the
  // wake's buildVoicePrompts (continuity -> people -> world -> surroundings -> memory).
  const disp = dials.disposition(c.cur);
  const traj = dialTrajectory(c.baseDials, c.cur);
  const who = neighbors.length ? `\n\nPeople around you in ${c.nh}: ${neighbors.map((n) => `${n.name}${n.occupation ? ' (' + n.occupation + ')' : ''}`).join(', ')}.` : '';
  const bonds = bondsLine ? `\n\nPeople you have history with: ${bondsLine}.` : '';
  const family = familyLine ? `\n\n${familyLine}` : ''; // loop doctrine — ledger family columns reach the voice
  const standingLine = renderStanding(c); // engine.147 seam — family line + posture (lived context: stays out of the no-exposure interview branch)
  const standing = standingLine ? `\n\n${standingLine}` : '';
  const health = healthLine ? `\n\n${healthLine}` : ''; // engine.101 health slice — current health state reaches the voice
  const arcLine = lifeArc ? `\n\nYour life so far: ${lifeArc}.` : '';
  const showBlock = woke ? '' : showFor(c.popId, cycle);
  const show = showBlock ? `\n\nYour time on UNDOCKED:\n${showBlock}` : ''; // lived context: out of the no-exposure branch, like the rest of their life
  const trajLine = traj ? ` Lately you've been ${traj}.` : '';
  const sports = sportsLine ? `\n\nAround Oakland: ${sportsLine}` : '';
  const texture = textureLine ? `\n\nAround your neighborhood: ${textureLine}` : '';
  const memory = pageRead.block ? `\n\n---\n\nWhat's been on your mind lately, from your own private reflections:\n${pageRead.block}` : '';
  // pipeline.110 (builder 2026-11-10: "A player can't give a proper interview without knowing what the game event
  // was") — what the record holds about the person being asked: his own feed rows of the Cycle, and, for an
  // officeholder, the last positions the office put on its page. Facts of his own public life: they ride in
  // BOTH branches below (the no-exposure branch keeps unrelated private history out, not his own record).
  let ownFeed = '';
  try { ownFeed = loadOwnFeedLines(c.name, cycle).block; } catch (e) { ownFeed = ''; }
  let ownOffice = '';
  try {
    const officeWall = require('./officeWall');
    const map = officeWall.loadOfficeMap();
    const held = (map.offices || []).concat(map.projects || []).find((of) => String(of.popid || '').toUpperCase() === c.popId);
    if (held && !ownWakeRun) {
      const wall = await officeWall.loadPositionWall(c.popId, 6);
      const posts = (wall && wall.posts) || [];
      if (posts.length) ownOffice = 'What your office (' + held.title + ') last put on the record, newest first:\n' + posts.map((p) => '- ' + String(p.content).slice(0, 320)).join('\n');
    }
  } catch (e) { ownOffice = ''; }
  const ownRecord = [ownFeed, ownOffice].filter(Boolean).map((b) => '\n\n' + b).join('');
  // A newsroom seat's morning wake runs through here (builder 2026-11-15: "all journalist crons should have one in its
  // media wake work"): a reporter is not told "you are not a writer", and reads the Essence of their own voice file,
  // the same lines the write wake opens on. '' for everyone who holds no seat; their opening is unchanged.
  let written = '';
  try { written = ARGV.includes('--no-essence') ? '' : require('./reporterIdentity').essenceForPop(c.popId); } catch (e) { written = ''; }   // --no-essence: pipeline.111, a seat whose bio is its seat file alone
  const station = (written || REPORTER_WAKE) ? '' : stationLine(c, !!ownFeed) + ' ';   // a reporter's morning is never told she is not a writer (agy 2026-11-23 #2)
  const identity = `You are ${c.name}, ${c.age ? c.age + ', ' : ''}a ${c.occ || 'resident'} living in ${c.nh}, Oakland. ${station}Your temperament: ${disp}.` + (written ? '\n\n' + written : '');
  // pipeline.111 (builder 2026-11-25: "Why wouldn't the citizens wake as the Cron ?"): a seat-file reporter's interview
  // wakes the citizen the way the citizen cron does — the same builder (lib/citizenWakePrompt), the same pieces, the
  // reporter's question as the wake's question, the citizen's own model; they answer in their own words.
  const system = woke ? woke.system : REPORTER_WAKE ? identity + '\n\n' + REPORTER_SEAT : interviewMode && !livedContextAllowed && !ownLife   // ownLife: pipeline.111, their own life (agy 2026-11-25 #1)
    ? identity + ownRecord + '\n\nThis interview has no story-linked personal exposure. Stay in your own voice, but do not project unrelated life history onto the story.'
    : identity + `${written && trajLine ? '\n\n' + trajLine.trim() : trajLine}${arcLine}${health}${show}${ownRecord}\n\nReal things from your life recently:\n${c.life}${family}${standing}${who}${bonds}${sports}${texture}${memory}`;

  // The ask arrives from the caller (letters desk, interview brief). Fence it — desk-authored
  // context is instructions TO the citizen, but anything quoted inside it must not be able to
  // rewrite who they are. The speech guard rides outside the fence.
  const evidenceGuard = evidenceBound
    ? (interviewMode ? interviewContract.citizenEvidenceGuard(livedContextAllowed, ownLife)
      : `\n\nEVIDENCE MODE: Return ONLY the JSON requested by packet.output. Treat only the Packet's FACT claims as the press-evidence floor. The "Real things from your life recently" above may shape private emotion, interpretation, or personal intention, but they do not become press evidence and do not prove a public event. Never create a named person, institution, public event, date, count, relationship, job, official action, illustrative object, street condition, meeting, grant, schedule, or promise. Follow packet.output exactly. When it supplies a lattice, select its IDs and do not write quote prose. Otherwise, INTERPRETATION stays abstract and any concrete unsupplied detail belongs in unverifiedLead. The backend assembles publishable text and rejects free factual expansion. If you lack grounded material, abstain.`)
    : '';
  const user = woke ? woke.user : REPORTER_WAKE ? memoryFence.sanitize(ask) + '\n\nReturn ONLY the JSON requested by packet.output.'
    : `${memoryFence.sanitize(ask)}\n\nSpeak as yourself, plainly, in first person — your temperament and your history shape what you say and what you leave out. Never mention data, records, or that you were asked by a system.${evidenceGuard}`;

  if (dry) {
    console.log('--- system ---\n' + system + '\n--- user ---\n' + user);
    if (record) console.log(`--- [dry-run --record] would write: page doc (daypart=${label}) + tension open/resolve + 1 Reflection_Intake row (applied=no) for ${c.popId} ---`);
    console.log('--- (dry-run: no API call, no writes) ---');
    return { popId: c.popId, name: c.name, nh: c.nh, occ: c.occ, disposition: disp, text: null, recorded: false };
  }

  // preText (Phase 2 layer 5, reporter self-record): record a SUPPLIED line
  // (e.g. "filed: <headline>") through the exact page+intake write-block, with
  // NO DeepSeek generation — the author-side mirror of the quote pre-pass.
  // infrastructure.21 Task 2 cut 1: D5 the woke branch wakes as the cron does (memory search on, 480, 0.85); D6 the
  // evidence-bound branch keeps 0.25 and the JSON envelope, memory search off (the packet bounds the answer); D10 a plain
  // ask (no packet) is the citizen speaking too, with their memory search, at the caller's cap. `model` overrides the
  // citizen's pair (a trial); timeoutMs is a door's limit on the whole call (D4/D7).
  let spokenModel = null;
  let text;
  if (preText != null) text = String(preText);
  else {
    // askClock (a --batch ask): the speak deadline is set now, after the reads — start() throws when the share is too small
    const limit = askClock ? askClock.start() : timeoutMs;
    try { ({ text, model: spokenModel } = await answerFor(c, system, user, { woke: !!woke, evidenceBound, maxTokens, timeoutMs: limit, model })); }
    finally { if (askClock) askClock.end(); }
  }
  if (!text) { const e = new Error('empty generation'); e.code = 3; throw e; }

  // S389 — unwrap the evidence-mode envelope BEFORE anything records it. `text` stays
  // the return value: parseBatchQuotes/the desk contract consume it and that seam is
  // unchanged. Only the citizen's own record uses `spoken`.
  const said = interviewContract.extractSpoken(text);

  let recorded = false;
  if (record && said.abstain) {
    console.error(`[record] abstain (${said.reason}) — no page doc, no classify, no intake row`);
  } else if (record) {
    recorded = await recordSaid(c, said, { ask, cycle, daypart: label, bondPairs, preText, preKind, preScore, preMax, pageKey, model: spokenModel });
  }

  return { popId: c.popId, name: c.name, nh: c.nh, occ: c.occ, disposition: disp, text, recorded, spoken: said.spoken, abstain: !!said.abstain, bondPairs, model: spokenModel };
}

// The wake write block (citizen-wake.js steps 1–4 pattern), under the caller's label (PRESS unless named). Page + gated
// intake ONLY — no dials, no LifeHistory, no markRecalled, no rotation state. Split out of voiceOne (pipeline.110 Task 11
// cut 2) so a council door-knock can record an answer it already heard, after the councilmember's wake lands
// (agy canvass #4); voiceOne's own record path runs exactly these lines. -> true
// o.model (D11): the model that spoke the answer rides the page doc (not Reflection_Intake: its 11 columns are positional).
async function recordSaid(c, said, o) {
  const { ask, cycle, bondPairs, preText, preKind, preScore, preMax, pageKey, model } = o || {};
  const label = (o && o.daypart) || 'PRESS';
  const tensionState = loadTensionState();
  const openTensions = openTensionsFor(tensionState, c.popId, cycle);

  // 1) classify first so affect rides the page doc metadata (guarded — a classifier
  //    failure must never block the page append).
  //    engine.347 Task 3 (builder 2026-11-17: "keep it on drive small"): a reporter's "filed: <headline>"
  //    line is work done, landed by its fixed tag — the classifier does not guess from a headline.
  //    pipeline.112: the caller names the kind (--record-kind); the line itself carries no label.
  const selfKind = reporterDial.recordKind(preText, preKind);   // 'filed' | 'graded' | null
  let cls = {};
  if (selfKind === 'filed') cls = { event: reporterDial.FILED_TAG, affect: reporterDial.NO_MOOD, raw: 'filed (fixed tag)' };
  else try { cls = await classifier.classifyTripleReflection_(said.spoken, openTensions.map((t) => t.q)); } catch (e) { cls = { raw: 'classify threw: ' + e.message }; }

  // 2) narrative store: page pointer + reflection doc.
  const ptr = await page.ensurePagePointer_(c.popId);
  if (ptr.error) throw new Error('ensurePagePointer_: ' + ptr.error);
  const graded = selfKind === 'graded';
  // pipeline.96: the same ask rerun the same day is that interview again (one doc); a grade keeps its own key below.
  const slot = PAGE_EVENT_KEY && !graded ? { day: page.pageDayOf(new Date()), ref: page.pageRefOf(ask) } : {};
  const appended = await page.appendReflection_(c.popId, said.spoken, {
    cycle, daypart: label, ...slot,
    // pipeline.77: a reporter's "graded:" line keeps its own doc — one PRESS id per Cycle let it
    // overwrite the same Cycle's "filed:" line (C111 reruns, 2026-10-15).
    // pipeline.79 (codex #4): keyed per package (graded-<persona>) so two seats on one POPID
    // (Nia daily + weekly) never share a grade doc.
    ...(graded ? { key: pageKey || 'graded' } : {}),
    // plan Task 2: a grade carries its score and its max in metadata
    extra: { affect: cls.affect || null, event: cls.event || null, ask: String(ask).slice(0, 120), kind: selfKind || null,
      score: graded && Number.isInteger(Number(preScore)) && preScore != null ? Number(preScore) : null,
      scoreMax: graded && Number.isInteger(Number(preMax)) && preMax != null ? Number(preMax) : null,
      ...(model ? { model } : {}) },
  });
  if (appended.error) throw new Error('appendReflection_: ' + appended.error);
  console.error(`[record] page ${ptr.tag} <- ${label} doc ${appended.id || '?'}`);

  // 3) tension register — resolution first, then new capture (wake semantics, shared file).
  const tlist = tensionState[c.popId] = tensionState[c.popId] || [];
  let resolvedText = ''; // engine.101 — rides intake col K when a resolution fired
  if (cls.resolves != null && openTensions[cls.resolves]) {
    const t = openTensions[cls.resolves];
    t.status = 'resolved'; t.resolvedCy = cycle;
    resolvedText = t.q;
    await page.appendReflection_(c.popId, t.q, { cycle, daypart: label, ...slot, key: 'tension-resolved', extra: { type: 'tension', kind: 'resolved' } });
    console.error(`[record] tension RESOLVED <- "${t.q.slice(0, 80)}"`);
  }
  if (cls.tension && !tlist.some((t) => t.status === 'open' && t.q.toLowerCase() === cls.tension.toLowerCase())) {
    // builder 2026-12-14: a rent / housing / displacement / hardship question is not carried to the next wake (the page keeps it)
    const framedQ = require('../lib/displacementFrame').hardshipQuestion(cls.tension);
    const openNow = framedQ ? [] : tlist.filter((t) => t.status === 'open');
    if (openNow.length >= TENSION_CAP) {
      const oldest = openNow.reduce((a, b) => ((Number(a.cy) || 0) <= (Number(b.cy) || 0) ? a : b));
      tlist.splice(tlist.indexOf(oldest), 1);
    }
    if (!framedQ) tlist.push({ q: cls.tension, cy: cycle, status: 'open' });
    await page.appendReflection_(c.popId, cls.tension, { cycle, daypart: label, ...slot, key: 'tension', extra: { type: 'tension', kind: 'open' } });
    console.error(`[record] tension OPENED <- "${cls.tension.slice(0, 80)}"`);
  }
  saveTensionState(tensionState);

  // 4) gated intake row — the cycle drain reads this; dials move there, not here.
  //    engine.130: A-K shape (was A-H — PRESS rows dropped BondTarget/Tension/Resolves,
  //    so the drain's bond-intensity nudge never saw a PRESS mention of a bonded citizen).
  const bondHits = matchBondTargets_(said.spoken, bondPairs);
  const bondTarget = bondHits.length ? bondHits[0].pop : '';
  if (selfKind === 'graded') {
    // engine.347 Task 3 (builder 2026-11-16: "all media is 3/3 so its not the best method to grade them on"):
    // the desk grade moves no dial. The page line above stays — the next wake reads it back.
    console.error('[record] grade line: page only, no Reflection_Intake row');
  } else if (cls.event || cls.affect) {
    await sheets.appendRows('Reflection_Intake', [[
      new Date().toISOString(), c.popId, cycle, label, cls.event || '', said.spoken.replace(/\n/g, ' '), 'no', cls.affect || '',
      bondTarget, cls.tension || '', resolvedText,
    ]]);
    console.error(`[record] Reflection_Intake <- event=[${cls.event || '-'}] affect=[${cls.affect || '-'}]${bondTarget ? ' bondTarget=' + bondTarget : ''} (applied=no, gated)`);
  } else {
    console.error(`[record] classifier off-vocab/err, intake skipped: ${cls.raw}`);
  }
  return true;
}

async function runBatch(batchPath, cycle) {
  let entries;
  try { entries = JSON.parse(fs.readFileSync(batchPath, 'utf8')); } catch (e) {
    console.error('citizenVoice: cannot read batch file: ' + e.message); process.exit(1);
  }
  if (!Array.isArray(entries)) { console.error('citizenVoice: batch file must be a JSON array'); process.exit(1); }

  const startedAt = Date.now() - Math.round(process.uptime() * 1000);   // the batch clock is the process's (agy 12-13 #1): the desk's limit counts from spawn
  const pool = await buildPool({ shapedMin: 0, lifeMinChars: 0 });
  const out = await voiceBatch(entries, { pool, cycle, startedAt });
  console.error(`[tokens] batch total: ${usageTotals.calls} calls, prompt=${usageTotals.prompt}, completion=${usageTotals.completion}`);
  console.log(JSON.stringify(out, null, 2));
}

// infrastructure.21 Task 2 cut 1 fold 2, re-cut on agy's diff review (2026-12-13 #1): the desk runs a whole --batch under a
// 600 s kill (cron-desk-run.js runCitizenQuotePass and the quote pre-pass, execFileSync timeout 600000), and a kill loses
// every answer (stdout is printed once, at the end). The batch has a 480 s wall counted from the process's start (pool
// build included). An ask's speak deadline is set when its voice is about to start — after its reads — as its share of
// what is left once the time outside speak is held back: min(120 s, (wall − now − R × (asks after it + 1)) ÷ (asks after
// it + 1)), where R, the reserve, is the most an ask spends outside speak (its reads before, its record after):
// max(30 s, the mean of the asks done so far). With every ask's reads + record inside R the batch ends by the wall; one
// ask over R overruns by its excess and the next asks' shares shrink. A share under 20 s is not spoken — its reads are
// done, nothing is recorded; a call-failed entry, said on stderr with its POPID.
const BATCH_WALL_MS = 480000, BATCH_ASK_MAX_MS = 120000, BATCH_ASK_MIN_MS = 20000, BATCH_RESERVE_MIN_MS = 30000;
// the reserve: max(30 s, the mean time outside speak of the asks done so far)
function batchReserve(outside) {
  const done = (outside || []).filter((x) => Number.isFinite(x));
  return Math.max(BATCH_RESERVE_MIN_MS, done.length ? done.reduce((a, b) => a + b, 0) / done.length : 0);
}
// the speak share at speak start: leftMs to the wall, reserveMs, asksAfter (asks after this one)
function batchSpeakShare(leftMs, reserveMs, asksAfter) {
  const n = Math.max(0, asksAfter) + 1;
  return Math.min(BATCH_ASK_MAX_MS, (leftMs - reserveMs * n) / n);
}
function notSpoken(shareMs) {
  const e = new Error('no time left in the batch (' + (Math.max(0, shareMs) / 1000).toFixed(1) + ' s for the voice)');
  e.notSpoken = true;
  return e;
}
// entries -> the batch's result lines. o: { pool, cycle, startedAt?, voiceOne?, now? } (the last two: tests)
async function voiceBatch(entries, o) {
  const voice = o.voiceOne || voiceOne;
  const now = o.now || Date.now;
  const wallEnd = (o.startedAt != null ? o.startedAt : now()) + BATCH_WALL_MS;
  const outside = [];   // each finished ask's time outside speak (reads + record)
  const out = [];
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    const pop = String(entry.pop || '').toUpperCase();
    const base = { pop, name: null, quote: null, disp: null, recorded: false, fallback: null };
    if (!pop || !entry.ask) { out.push({ ...base, fallback: 'call-failed: missing pop/ask' }); continue; }
    // before the reads: with R held back for each ask left (this one included), is there one minimum share for its voice?
    // If not the ask is not started — no reads, nothing recorded (a tail of asks past the wall would each read first).
    const asksLeft = entries.length - i;
    const ahead = (wallEnd - now() - batchReserve(outside) * asksLeft) / asksLeft;
    if (!(ahead >= BATCH_ASK_MIN_MS)) {
      out.push({ ...base, fallback: 'call-failed: ' + notSpoken(ahead).message });
      console.error(`[batch] ${pop} fallback: not started — ${notSpoken(ahead).message}`);
      continue;
    }
    const askStart = now();
    let speakStart = null, speakMs = 0;
    // voiceOne calls start() just before the voice (after the reads) and end() when it returns or throws
    const askClock = {
      start: () => {
        speakStart = now();
        const share = batchSpeakShare(wallEnd - speakStart, batchReserve(outside), entries.length - i - 1);
        if (!(share >= BATCH_ASK_MIN_MS)) throw notSpoken(share);
        return Math.floor(share);
      },
      end: () => { if (speakStart != null) speakMs = now() - speakStart; },
    };
    try {
      const r = await voice(o.pool, pop, entry.ask, {
        askClock,   // the ask's speak deadline (speak's deadlineMs; generate's limit on the reporter morning), set at speak start
        cycle: o.cycle,
        maxTokens: Number(entry.maxTokens) || 260,
        record: !!entry.record && !DRY,
        dry: DRY,
        evidenceBound: !!entry.evidenceBound,
        interviewMode: !!entry.interviewMode,
        livedContextAllowed: !!entry.livedContextAllowed,
        ownLife: !!entry.ownLife,
        ownWake: entry.ownWake || null,
        model: MODEL,   // D10: the --model override only; entry.model (the desk's report slot) is not read
      });
      out.push({ ...base, name: r.name, quote: r.text, disp: r.disposition, recorded: r.recorded });
      // D11: the model that answered rides the batch's result line — on stderr; stdout stays the JSON the desk parses
      console.error(`[batch] ${pop} answered on ${r.model || '-'}${r.recorded ? ' (recorded)' : ''}`);
    } catch (e) {
      out.push({ ...base, fallback: e.code === 2 ? 'no-dials' : 'call-failed: ' + e.message });
      console.error(`[batch] ${pop} fallback: ${e.code === 2 ? 'no-dials' : (e.notSpoken ? 'not spoken — ' : '') + e.message}`);
    } finally {
      outside.push(now() - askStart - speakMs);
    }
  }
  return out;
}

if (require.main === module) { installReadMemo(); (async () => {
  const cycle = Number(arg('cycle', null)) || (() => { try { return getCurrentCycle(); } catch (e) { return null; } })();

  const batchPath = arg('batch', null);
  if (batchPath) { await runBatch(batchPath, cycle); return; }

  // --record-text (Phase 2 layer 5): record a supplied line for a POPID (author-
  // side reporter acknowledgment) — same page+gated-intake wall, no generation.
  const recordText = arg('record-text', null);
  if (recordText != null) {
    const rtPop = String(arg('pop', '') || '').toUpperCase();
    if (!rtPop) { console.error('citizenVoice --record-text requires --pop=POP-XXXXX'); process.exit(1); }
    const pool = await buildPool({ shapedMin: 0, lifeMinChars: 0 });
    let r;
    try {
      r = await voiceOne(pool, rtPop, 'You filed a story for the Tribune: ' + recordText, {
        cycle, maxTokens: 60, record: !DRY, dry: DRY, preText: recordText, preKind: arg('record-kind', null), preScore: arg('record-score', null), preMax: arg('record-max', null), pageKey: arg('page-key', null),
        model: MODEL,
      });
    } catch (e) { console.error('citizenVoice record-text: ' + e.message); process.exit(e.code || 1); }
    console.log(JSON.stringify({ popId: r.popId, name: r.name, recorded: r.recorded, text: r.text }, null, 2));
    return;
  }

  const popId = String(arg('pop', '') || '').toUpperCase();
  let ask = arg('ask', null);
  if (!ask && ARGV.includes('--stdin')) ask = await readStdin();
  if (!popId || !ask) { console.error('usage: citizenVoice.js --pop=POP-XXXXX (--ask="..." | --stdin) [--cycle=N] [--dry-run] [--json] [--record] [--evidence-bound] [--model=provider/model] | --batch=asks.json'); process.exit(1); }
  const maxTokens = Number(arg('max-tokens', 260)) || 260;

  // No shaped floor for edition voicing — a citizen the Tribune touched deserves a voice even at
  // mild dial deviation. Dials + a name + a neighborhood are still required (no dials = no
  // temperament = confabulation risk; exit 2 so the caller falls back).
  const pool = await buildPool({ shapedMin: 0, lifeMinChars: 0 });

  let r;
  try {
    r = await voiceOne(pool, popId, ask, {
      cycle, maxTokens, record: RECORD, dry: DRY,
      evidenceBound: EVIDENCE_BOUND,
      model: MODEL,
    });
  } catch (e) {
    console.error('citizenVoice: ' + e.message);
    process.exit(e.code || 1);
  }
  if (DRY) process.exit(0);
  if (JSON_OUT) console.log(JSON.stringify({ popId: r.popId, name: r.name, nh: r.nh, occ: r.occ, disposition: r.disposition, text: r.text, usage: lastCall }, null, 2));
  else console.log(r.text);
})().catch((e) => { console.error('citizenVoice ERR: ' + e.message); process.exit(1); }); }

// pipeline.110 Task 11 cut 2: importable (agy canvass #7) — the CLI above runs only as the entry point.
function clearRunCache() { RUN_CACHE.clear(); showNights = null; require('/root/GodWorld/lib/wakePerception').clearLifeLogMemo(); }
module.exports = { voiceOne, wakeForInterview, recordSaid, withReadMemo, clearRunCache, generate, DEFAULT_MODEL, WAKE_QUESTION_TOKENS,
  speakAnswer, answerFor, usageTotals, lastCallOf: () => lastCall,
  voiceBatch, batchReserve, batchSpeakShare, BATCH_WALL_MS, BATCH_ASK_MAX_MS, BATCH_ASK_MIN_MS, BATCH_RESERVE_MIN_MS };   // infrastructure.21 Task 2 cut 1: the answer call, its accounting and the batch deadline (suites)
