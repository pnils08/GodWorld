#!/usr/bin/env node
'use strict';

/**
 * cron-undocked-run.js — UNDOCKED daily flight orchestrator (plan §2.5,
 * docs/plans/2026-08-07-spacemolt-game-show.md; Mike sign-off 2026-08-18).
 *
 * One-shot, crontab-scheduled (plan principle 5 — never pm2 cron_restart).
 * Chains the whole nightly show pipeline, fail-loud at every stage:
 *
 *   1. cycle     — World_Config.cycleCount (flown cycle); airs at cycle+1
 *   2. pilot     — Undocked_Draw tab rows at TargetCycle = cycle+1 (contract
 *                  (a′); cast-* in Slot order, alt-* bench), rotation =
 *                  fewest flights this cycle, Slot order breaks ties; missing
 *                  tab/rows or an unreadable tab -> no flight (pipeline.129). Preflight per
 *                  candidate: credentials (minted on demand via
 *                  scripts/undockedMintAccount.js — the runner never
 *                  self-registers), mission brief (generated on demand via
 *                  scripts/undockedMissionBrief.js); failure falls to alt-1…
 *   3. flight    — scripts/undockedEpisode.js (bounded runner, WINDOW_MINUTES cap — 20)
 *   4. adapter   — scripts/undockedEpisodeAdapter.js (deterministic facts)
 *   5. gate      — enqueue -> autoDecide (auto-approve on contract validation;
 *                  invalid parks Applied=no for human review, §2.5 decision 2)
 *   6. push      — approved events -> Undocked_Feed tab, TargetCycle = cycleCount
 *                  re-read after the flight + 1 (pipeline.129 Task 5: a fire that
 *                  landed mid-run moves the night to the next unread Cycle)
 *   7. standings — scripts/undockedStandings.js recompute (if present)
 *   8. pages     — pipeline.95: every applied night with no receipt goes to its
 *                  pilot's citizen page as a show record (undockedShowRecord);
 *                  a failed write logs loudly and retries the next night
 *   9. sign-up   — pipeline.129: the next night's first pick is signed up an
 *                  hour past the last sign-up (the game allows one an hour);
 *                  --sign-up-next does only this, for the afternoon cron
 *
 * A parked (invalid) episode is the gate WORKING, not a failure: the run still
 * exits 0 and says PARKED loudly. Missing creds/mission for a drawn pilot is a
 * real failure (succession wiring not done) and exits non-zero.
 *
 * pipeline.125 C4: steps 2–6 run once per pilot tonight — min(undockedPilotsPerNight,
 * floor(cast/3)), at least 1 (scripts/undockedDials.js). The settle and the game
 * guide run once before the first pilot; standings and pages once after the
 * last. A pilot whose stage fails is logged and the next one flies; the run
 * exits 1 at the end. The window is undockedWindowMinutes unless --minutes.
 *
 * Usage: node scripts/cron-undocked-run.js [--minutes 20] [--dry-run] | --sign-up-next
 *   --dry-run: resolve cycle + pilots, print the plan, run nothing.
 */

require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SHOW = path.join(ROOT, 'output', 'spacemolt-show');
const LOCK = path.join(SHOW, '.orchestrator.lock');
const PAGED = path.join(SHOW, 'paged.json'); // pipeline.95 — episode -> page customId, one receipt per night written
const NIGHT_RECEIPT = require('./undockedHealthcheck').NIGHT_RECEIPT; // pipeline.125 — tonight's flights, for the canary

function log(msg) {
  console.log('[undocked-run ' + new Date().toISOString() + '] ' + msg);
}

function sessionName(popid) {
  return 'undocked-' + String(popid).toLowerCase().replace(/-/g, '');
}

// ---- Cast loading (contract a′, S438): Undocked_Draw tab first --------------
// Rows where TargetCycle === cycleCount+1; cast-* slots in Slot order, alt-*
// as the succession bench. Missing tab / no rows for the target / unreadable
// => no flight tonight (pipeline.129 Task 1; the August manifest fallback is gone).

function bySlot(a, b) {
  const n = s => Number(String(s.Slot || s.slot || '').replace(/\D/g, '')) || 0;
  return n(a) - n(b);
}

function tabPilot(r) {
  return {
    popid: String(r.POPID || '').trim(),
    name: String(r.Name || '').trim(),
    slot: String(r.Slot || '').trim(),
    birthYear: String(r.BirthYear || '').trim(),
    neighborhood: String(r.Neighborhood || '').trim(),
    role: String(r.Role || '').trim(),
    employerBizId: String(r.Employer || '').trim(),
  };
}

// Pure row filter, exported for tests: Undocked_Draw rows at TargetCycle ->
// {cast, alternates} in Slot order. Empty cast = loadCast throws (no flight).
function drawRowsToRoster(rows, targetCycle) {
  const mine = (rows || []).filter(r => Number(r.TargetCycle) === Number(targetCycle));
  return {
    cast: mine.filter(r => String(r.Slot || '').startsWith('cast-')).sort(bySlot).map(tabPilot),
    alternates: mine.filter(r => String(r.Slot || '').startsWith('alt-')).sort(bySlot).map(tabPilot),
  };
}

// pipeline.129 Task 1 (G-EC-p125d; builder 2026-12-05: "No flight, flagged"): the cast comes from the tab or
// nobody flies. The August manifest fallback is gone from both doors: a read that fails after CAST_READ_TRIES
// attempts throws, and a read with no cast rows for the target throws by name (the fire draws every Cycle,
// undockedDrawCast_, so an empty target is a failed draw). Either throw lands before the lock and the night
// receipt; no sidecar is written, so the 21:47 canary reads the night as stale and says so.
const CAST_READ_TRIES = 3;
const CAST_READ_WAIT_S = [20, 40]; // between tries 1→2 and 2→3

async function loadCast(cycle, io) {
  const target = cycle + 1;
  const read = (io && io.read) || (() => require('../lib/sheets').getSheetAsObjects('Undocked_Draw'));
  const wait = (io && io.wait) || (s => execFileSync('sleep', [String(s)]));
  let rows, lastErr;
  for (let t = 1; t <= CAST_READ_TRIES; t++) {
    try { rows = await read(); lastErr = null; break; } catch (e) {
      lastErr = e;
      log('Undocked_Draw read ' + t + '/' + CAST_READ_TRIES + ' failed (' + (e && e.message || e) + ')' +
        (t < CAST_READ_TRIES ? ' — retrying in ' + CAST_READ_WAIT_S[t - 1] + ' s' : ''));
      if (t < CAST_READ_TRIES) wait(CAST_READ_WAIT_S[t - 1]);
    }
  }
  if (lastErr) throw new Error('Undocked_Draw unreadable after ' + CAST_READ_TRIES + ' tries (' +
    (lastErr && lastErr.message || lastErr) + ') — no flight tonight');
  const { cast, alternates } = drawRowsToRoster(rows, target);
  if (!cast.length) throw new Error('Undocked_Draw has no cast rows for TargetCycle=' + target +
    ' — the fire drew no cast; no flight tonight');
  return {
    source: 'Undocked_Draw tab (TargetCycle=' + target + ', ' + cast.length + ' cast, ' + alternates.length + ' alt)',
    cast, alternates,
  };
}

// EmployerBizId -> speakable business name via the beats dump; omitted when
// the dump or the row is absent (a raw BIZ-ID never reaches a pilot brief).
let bizNames = null;
function employerNameFor(bizId) {
  if (!bizId) return null;
  if (!bizNames) {
    bizNames = {};
    try {
      const lines = fs.readFileSync(path.join(ROOT, 'output', 'beats', 'Business_Ledger.jsonl'), 'utf8').split('\n');
      for (const line of lines) {
        if (!line) continue;
        let r;
        try { r = JSON.parse(line); } catch (_) { continue; }
        if (r.BIZ_ID && r.Name) bizNames[r.BIZ_ID] = r.Name;
      }
    } catch (_) { /* beats dump absent — employer clause omitted */ }
  }
  return bizNames[bizId] || null;
}

// Rotation: fewest intake rows for this flown cycle wins; cast order breaks
// ties. Deterministic, and self-heals across missed days — whoever is behind
// flies next.
// exclude: POPIDs already tried this run (pipeline.125 C4) — a pilot whose
// flight failed leaves no intake row and would otherwise be picked again.
function pickPilot(cast, cycle, exclude) {
  const intakeDir = path.join(SHOW, 'intake');
  const counts = {};
  if (fs.existsSync(intakeDir)) {
    for (const f of fs.readdirSync(intakeDir)) {
      if (!f.endsWith('.json')) continue;
      let r;
      try { r = JSON.parse(fs.readFileSync(path.join(intakeDir, f), 'utf8')); } catch (_) { continue; }
      if (Number(r.Cycle) !== Number(cycle)) continue;
      const pop = String(r.POPID || '').toUpperCase();
      counts[pop] = (counts[pop] || 0) + 1;
    }
  }
  let best = null;
  for (const c of cast) {
    if (exclude && exclude.has(String(c.popid).toUpperCase())) continue;
    const n = counts[String(c.popid).toUpperCase()] || 0;
    if (!best || n < best.n) best = { pilot: c, n };
  }
  return best ? best.pilot : null;
}

// ---- Pilot resolution: rotation pick, then preflight with succession -------
// Contract (a′): the rotation pick comes from the cast; a candidate that fails
// preflight (credentials unmintable, brief ungeneratable) falls to alt-1… in
// order, and we say so in the log. Minting and brief generation are lazy —
// only the pilot about to fly gets either.

// Returns 'ok' (credentials exist, minted now or before), 'hour-limit' (the game refused the sign-up under its
// one-new-character-an-hour rule, pipeline.129 2026-12-16; the mint script exits EXIT_HOUR_LIMIT) or 'failed'.
function ensureCredentials(pilot) {
  const M = require('./undockedMintAccount');
  if (M.credentialsExist(pilot.popid)) return 'ok';
  log('preflight: no credentials for ' + pilot.name + ' (' + pilot.popid + ') — minting');
  try {
    execFileSync('node', [path.join(ROOT, 'scripts', 'undockedMintAccount.js'),
      '--popid', pilot.popid, '--name', pilot.name], { cwd: ROOT, stdio: 'inherit' });
  } catch (e) {
    if (e && e.status === M.EXIT_HOUR_LIMIT) {
      log('preflight: sign-up REFUSED for ' + pilot.popid + ' — the game allows one new character an hour');
      return 'hour-limit';
    }
    log('preflight: mint FAILED for ' + pilot.popid + ' — ' + (e && e.message || e));
    return 'failed';
  }
  return M.credentialsExist(pilot.popid) ? 'ok' : 'failed';
}

// briefOpts: {minutes, nights, board} — the dials the brief is written under.
// briefPath: optional override of where the brief lives (tests); default the missions dir.
function ensureBrief(pilot, briefOpts, briefPath) {
  const B = require('./undockedMissionBrief');
  const p = briefPath || B.briefPathFor(pilot.popid);
  // pipeline.129 Task 2 (G-EC-p125e): the brief is built from tonight's draw row every flight and the file is
  // rewritten only when the text differs — a template or dial change (the marker, pipeline.125 C4), and now a
  // returning pilot's new job, hood, employer name or age, all reach the next flight. Before, a brief whose first
  // line matched the marker was kept, so a re-drawn citizen flew under their first draw's facts. The brief's words
  // are the generator's own; nothing here adds to them (pilot briefs are hands-off, builder 2026-10-29).
  const brief = B.briefForPilot({
    popid: pilot.popid, name: pilot.name,
    birthYear: pilot.birthYear, age: pilot.age,
    neighborhood: pilot.neighborhood, role: pilot.role,
    employerName: employerNameFor(pilot.employerBizId),
  }, briefOpts);
  if (fs.existsSync(p)) {
    const onDisk = String(fs.readFileSync(p, 'utf8'));
    if (onDisk === brief) return p;
    const firstLine = onDisk.split('\n')[0].trim();
    log('preflight: brief ' + path.relative(ROOT, p) + ' (' + (firstLine || 'unversioned') + ') differs from tonight\'s ' +
      (firstLine === B.briefMarker(briefOpts) ? 'draw (the pilot\'s facts changed)' : 'marker ' + B.briefMarker(briefOpts)) + ' — regenerating');
  }
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, brief);
  log('preflight: generated mission brief ' + path.relative(ROOT, p));
  return p;
}

// infrastructure.21 Task 3's tag for the pilot's model requests: 'godworld-W9' (builders and feeds), from lib/orKey so a
// test shell's GODWORLD_OR_CLASS override reaches the flight too
const requestTag = () => require('../lib/orKey').tagFor('W9');
const ARRIVAL_WAIT_S = 300; // latest of 39 unlocks: 176 s after landing, and a progress night's after-read is final (codex progress review F5)

// tried: POPIDs already taken this run (flown, failed or fallen through
// preflight) — never offered again tonight, cast or alternate.
// pipeline.129 (2026-12-16): once the game refuses a sign-up under its one-an-hour rule, no candidate is minted for the
// rest of the walk — every further sign-up would be refused the same way (12-14 and 12-15 walked all four alternates
// into it). A candidate who already holds credentials needs no sign-up and can still fly.
// io (tests): { pick, hasCredentials, ensureCredentials, ensureBrief, log }.
function resolvePilot(roster, cycle, briefOpts, tried, io) {
  const say = (io && io.log) || log;
  const pick = (io && io.pick) || pickPilot;
  const hasCreds = (io && io.hasCredentials) || (c => require('./undockedMintAccount').credentialsExist(c.popid));
  const creds = (io && io.ensureCredentials) || ensureCredentials;
  const brief = (io && io.ensureBrief) || ensureBrief;
  const seen = tried || new Set();
  const first = pick(roster.cast, cycle, seen);
  const candidates = (first ? [first] : []).concat(roster.alternates || [])
    .filter(c => !seen.has(String(c.popid).toUpperCase()));
  let hourLimit = false;
  for (const c of candidates) {
    const session = sessionName(c.popid);
    seen.add(String(c.popid).toUpperCase());
    if (hourLimit && !hasCreds(c)) {
      say('preflight: ' + c.name + ' (' + session + ') not signed up — the game\'s one-an-hour refusal holds; next candidate');
      continue;
    }
    const got = creds(c);
    if (got !== 'ok') {
      if (got === 'hour-limit') hourLimit = true;
      say('preflight: ' + c.name + ' (' + session + ') cannot fly tonight — falling to next candidate');
      continue;
    }
    let missionFile;
    try {
      missionFile = brief(c, briefOpts);
    } catch (e) {
      say('preflight: brief generation failed for ' + session + ' — ' + (e && e.message || e) + ' — falling to next candidate');
      continue;
    }
    return { pilot: c, session, missionFile };
  }
  throw new Error(hourLimit
    ? 'no flyable pilot: the game refused a sign-up (one new character an hour) and no later candidate holds credentials'
    : 'no flyable pilot: every cast/alternate candidate failed preflight');
}

// ---- pipeline.129: sign up the next night's first pick ahead of the night ---
// Builder 2026-12-16 ("we will fix the sign up"): the game allows one new character an hour, and two new pilots on
// one night are signed up ~25 min apart, so the second was refused (12-14, 12-15). The next night's first pick
// (pickPilot with tonight's flights counted — the pick the next run makes) is signed up ahead, an hour past the last
// sign-up, so a night needs at most one sign-up of its own. Two callers: the nightly run after its flights (wait:
// true — it waits out the hour), and the --sign-up-next cron in the afternoon (wait: false — too soon = a later
// hour's run), which covers the first night after a fire: that cast is drawn by the fire, after Saturday's run.
// Only a cast pick is signed up ahead; an alternate is signed up only on the night it is needed.
// io (tests): { pick, hasCredentials, ensureCredentials, lastSignUpMs, now, sleep, log }.
const HOUR_MS = 60 * 60 * 1000;
const SIGN_UP_MARGIN_MS = 2 * 60 * 1000;

async function signUpNext(o, io) {
  const { roster, cycle, wait } = o;
  const say = (io && io.log) || log;
  const pick = (io && io.pick) || pickPilot;
  const M = require('./undockedMintAccount');
  const hasCreds = (io && io.hasCredentials) || (c => M.credentialsExist(c.popid));
  const creds = (io && io.ensureCredentials) || ensureCredentials;
  const lastMs = (io && io.lastSignUpMs) || M.lastSignUpMs;
  const now = (io && io.now) || Date.now;
  const sleep = (io && io.sleep) || (ms => execFileSync('sleep', [String(Math.ceil(ms / 1000))]));

  const c = pick(roster.cast, cycle, null);
  if (!c) { say('sign-up: no cast pick for the next night'); return { status: 'none' }; }
  const who = c.name + ' (' + c.popid + ')';
  if (hasCreds(c)) { say('sign-up: the next night\'s first pick, ' + who + ', is already signed up'); return { status: 'signed-up', pilot: c }; }
  const last = lastMs();
  const due = last + HOUR_MS + SIGN_UP_MARGIN_MS;
  const t = now();
  if (t < due) {
    const waitMs = Math.min(due - t, HOUR_MS + SIGN_UP_MARGIN_MS);
    if (!wait) {
      say('sign-up: ' + who + ' waits — the last sign-up was ' + Math.round((t - last) / 60000) + ' min ago; a later run signs up');
      return { status: 'too-soon', pilot: c };
    }
    say('sign-up: waiting ' + Math.ceil(waitMs / 60000) + ' min (an hour past the last sign-up) to sign up ' + who);
    sleep(waitMs);
  }
  const got = creds(c);
  say('sign-up: ' + who + ' — ' + (got === 'ok' ? 'signed up for the next night' : got === 'hour-limit'
    ? 'refused (one an hour); a later run tries again' : 'FAILED; the night\'s own preflight tries again'));
  return { status: got === 'ok' ? 'signed-up-now' : got, pilot: c };
}

async function currentCycle() {
  const sheets = require('../lib/sheets');
  const rows = await sheets.getSheetAsObjects('World_Config');
  const row = rows.find(r => String(r.Key) === 'cycleCount');
  const n = row && Number(row.Value);
  if (!Number.isFinite(n) || n < 1) throw new Error('World_Config.cycleCount unreadable');
  return n;
}

function newestEpisodeSidecar(session, sinceMs) {
  const dir = path.join(SHOW, 'episodes');
  const hits = fs.readdirSync(dir)
    .filter(f => f.startsWith(session + '-') && f.endsWith('.json'))
    .map(f => ({ f, m: fs.statSync(path.join(dir, f)).mtimeMs }))
    .filter(e => e.m >= sinceMs)
    .sort((a, b) => b.m - a.m);
  return hits.length ? path.join(dir, hits[0].f) : null;
}

// research.31: one night's window, in minutes — the brief tells the pilot the
// same number (builder approved 20, 2026-10-30). --minutes overrides.
// pipeline.121 (agy 2026-11-29 #12): "--minutes=10" was ignored (the night ran 20) and a bare "--minutes" sent undefined
// pipeline.125 C4: else the undockedWindowMinutes dial (dialMinutes), else the brief's constant.
function windowMinutes(argv, dialMinutes) {
  const eq = argv.find(a => /^--minutes=/.test(a));
  const raw = eq ? eq.split('=')[1] : argv.includes('--minutes') ? argv[argv.indexOf('--minutes') + 1] : null;
  const n = Number(raw);
  if (raw != null && Number.isFinite(n) && n > 0) return String(n);
  const d = Number(dialMinutes);
  return dialMinutes != null && Number.isFinite(d) && d > 0 ? String(d) : String(require('./undockedMissionBrief').WINDOW_MINUTES);
}

// ---- pipeline.95: the night onto the pilot's page ---------------------------
// Builder 2026-10-30: "the details of the flights should load to their supermemory containers"; the first run fills in
// every past night ("Fill them in"). One doc per night, keyed by its flown Cycle, weekday and episode, typed `show`: a
// record of the night, kept out of the own-words readers.
// Receipts are two-phase (codex F3 + re-review R1): `pending` (with the doc key) is saved before the send, `landed` after.
// The store appends a repeat under a taken key into the same doc, so a pending night is never simply resent: each run
// first asks the store whether its key is there — present = landed, absent = sent again, unreadable = left pending
// and said. A send that returns an error stays pending too (the POST may have landed before the response was lost).
// So a night is never doubled, and a lost send is found the next run. The file is replaced whole (temp + rename).

// Pure: applied nights with no receipt, in flight order.
function nightsToPage(nights, paged) {
  return (nights || []).filter(n => !(paged && paged[n.episodeId]));
}

function writeReceipts(file, paged) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(paged, null, 2) + '\n');
  fs.renameSync(tmp, file);
}

async function pageNights(io) {
  const R = io.record || require('./undockedShowRecord');
  const page = io.page || require('../lib/citizenPage');
  const file = io.file || PAGED;
  const save = io.save || writeReceipts;
  let paged = {};
  try { paged = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; } // unreadable: the stage stops loudly
  // 1. settle the pending nights against the store
  let held = 0;
  for (const ep of Object.keys(paged).filter(k => paged[k] && paged[k].status === 'pending')) {
    const p = paged[ep];
    const has = p.id && p.pop ? await page.pageHasDoc_(p.pop, p.id) : null;
    if (has === true) { paged[ep] = { status: 'landed', id: p.id }; log('pages: ' + ep + ' found on the page — landed'); }
    else if (has === false) { delete paged[ep]; log('pages: ' + ep + ' not on the page — sent again this run'); }
    else { held++; log('pages: ' + ep + ' pending, the page could not be read — not resent'); }
    save(file, paged);
  }
  // 2. send every night with no receipt
  const todo = nightsToPage(io.nights || R.loadNights(), paged);
  let wrote = 0, left = 0;
  for (const n of todo) {
    if (!n.day) { log('pages: ' + n.episodeId + ' has no weekday for its start — left for a look'); left++; continue; }
    const opts = { cycle: n.cycle, daypart: 'UNDOCKED', day: n.day, ref: page.pageRefOf(n.episodeId), extra: { type: 'show', episode: n.episodeId } };
    paged[n.episodeId] = { status: 'pending', pop: n.pop, id: page.pageCustomId_(page.pageTagFor(n.pop), opts) };
    save(file, paged); // throws: the stage stops before the send
    const r = await page.appendReflection_(n.pop, R.pageText(n), opts);
    if (r.error) { log('pages: ' + n.episodeId + ' (' + n.pop + ') — ' + r.error + '; pending, checked against the page next run'); left++; continue; }
    paged[n.episodeId] = { status: 'landed', id: r.customId };
    save(file, paged); // throws: the night stays pending and is checked next run
    wrote++;
  }
  log('pages: ' + wrote + ' night(s) written to pilots\' pages, ' + left + ' left for the next run, ' +
    Object.keys(paged).filter(k => paged[k].status === 'landed').length + ' on record');
  return { wrote, left, pending: held };
}

// The game's own guide for AI captains (https://spacemolt.com/skill.md, the page the
// game points every agent to) becomes the pilot's game guide — the client's prompt.md,
// which it loads as the system prompt. Refreshed before each flight so the pilot flies
// on the galaxy's current rules; a failed or odd fetch keeps the last good copy.
const GAME_GUIDE_URL = 'https://spacemolt.com/skill.md';
const GAME_GUIDE_PATH = path.join(ROOT, 'output', 'kimi', 'spacemolt-phase0', 'commander', 'prompt.md');
async function refreshGameGuide() {
  try {
    const res = await fetch(GAME_GUIDE_URL, { redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const text = res.ok ? await res.text() : '';
    if (!res.ok || text.length < 50000 || !/^# SpaceMolt/.test(text)) {
      log('game guide: fetch gave http ' + res.status + ', ' + text.length + ' chars — keeping the last copy');
      return false;
    }
    fs.writeFileSync(GAME_GUIDE_PATH, text);
    log('game guide: ' + text.length + ' chars from ' + GAME_GUIDE_URL);
    return true;
  } catch (e) {
    log('game guide: fetch failed (' + (e && e.message || e) + ') — keeping the last copy');
    return false;
  }
}

async function main() {
  const argv = process.argv.slice(2);
  const dryRun = argv.includes('--dry-run');

  const cycle = await currentCycle();
  const target = cycle + 1;
  // pipeline.125 C1/C4: the show's dials. Absent = today's value (logged); a
  // malformed cell throws here, before anything flies.
  const dials = require('./undockedDials');
  const D = await dials.read({ log: m => log('dials: ' + m) });
  const minutes = windowMinutes(argv, D.undockedWindowMinutes);
  const roster = await loadCast(cycle);
  log('cycle ' + cycle + ' (airs c' + target + '), cast: ' + roster.source);

  // The cast guard (build plan §agy B5): at most one pilot a night per three
  // drawn for this TargetCycle, never more than the dial, never fewer than one.
  const pilotsN = dials.pilotsTonight(D.undockedPilotsPerNight, roster.cast.length);
  log('pilots tonight: ' + pilotsN + ' (undockedPilotsPerNight ' + D.undockedPilotsPerNight + ', cast ' +
    roster.cast.length + ' allows ' + Math.max(1, Math.floor(roster.cast.length / 3)) + ')');
  // pipeline.125 C5: tonight's nights air at `target`; from K on they score in
  // game points (the adapter's --game-points) and the brief says so (b=game).
  const K = D.undockedGamePointsFrom;
  const gameNight = K > 0 && target >= K;
  const B = require('./undockedMissionBrief');
  const briefOpts = { minutes: Number(minutes), nights: B.nightsFor(pilotsN, roster.cast.length), board: gameNight ? 'game' : 'share' };
  log('brief: ' + B.briefMarker(briefOpts));

  if (dryRun) {
    const M = require('./undockedMintAccount');
    const seen = new Set();
    const say = (label, c) => log('dry-run: ' + label + ' — ' + c.name + ' (' + c.popid + ')' +
      ' creds=' + (M.credentialsExist(c.popid) ? 'yes' : 'MINT') +
      ' brief=' + (fs.existsSync(B.briefPathFor(c.popid)) ? 'yes' : 'GENERATE'));
    // Each pick assumes the one before it flew (rotation skips it).
    for (let k = 0; k < pilotsN; k++) {
      const c = pickPilot(roster.cast, cycle, seen);
      if (!c) break;
      seen.add(String(c.popid).toUpperCase());
      say('pilot ' + (k + 1) + '/' + pilotsN, c);
    }
    (roster.alternates || []).forEach((c, i) => say('alternate ' + (i + 1), c));
    log('dry-run — stopping before flight');
    return;
  }

  if (require('./undockedEpisode').lockHeld(LOCK, '[undocked-run]')) {
    throw new Error('orchestrator lock held (' + LOCK + ') — refusing to overlap');
  }
  fs.writeFileSync(LOCK, String(process.pid));
  process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (_) {} });

  // pipeline.125 (agy built-diff F3): tonight's receipt for the 21:47 canary — when this run started and how many
  // flights it means to land, so a night that lands 1 of 2 reads unhealthy. A failed write never stops the flight;
  // the canary then checks recency only, as before.
  try {
    writeReceipts(NIGHT_RECEIPT, { startedAt: new Date().toISOString(), expected: pilotsN, cycle, target });
  } catch (e) { log('night receipt not written (the canary checks recency only): ' + (e && e.message || e)); }

  // 2b. points settle (research.31) — an arrival unlock lands ~2 min after the
  // jump that earned it, often after last night's adapter ran. Re-read the
  // accounts of the past week's pilots and write any changed night's
  // PointsDelta (tab + disk); step 7 recomputes the board. Never blocks tonight.
  try {
    execFileSync('node', [path.join(ROOT, 'scripts', 'undockedEpisodeAdapter.js'),
      '--rescore-points', '--recent', '7', '--game-from', String(K), '--apply'], { cwd: ROOT, stdio: 'inherit', timeout: 300000 });
  } catch (e) {
    log('points settle failed (tonight flies anyway): ' + (e && e.message || e));
  }

  await refreshGameGuide();

  // Steps 2–6 once per pilot (pipeline.125 C4). A failure is logged and the
  // next pilot flies.
  const tried = new Set();
  const failures = [];
  let flown = 0;
  for (let k = 0; k < pilotsN; k++) {
    try {
      await flyOne({ roster, cycle, target, minutes, briefOpts, tried, k, pilotsN, gameNight });
      flown++;
    } catch (e) {
      failures.push(e);
      if (pilotsN > 1) log('pilot ' + (k + 1) + '/' + pilotsN + ' FAILED (' + (e && e.message || e) + ')' +
        (k + 1 < pilotsN ? ' — the next pilot flies' : ''));
    }
  }
  // No pilot flew: stop as a one-pilot night always has (no standings, no pages) — after the next night's sign-up.
  if (!flown) { await signUpAfterNight({ roster, cycle }); throw failures[0]; }

  // 7. standings — recompute if the standings script has landed.
  const standings = path.join(ROOT, 'scripts', 'undockedStandings.js');
  if (fs.existsSync(standings)) {
    execFileSync('node', [standings], { cwd: ROOT, stdio: 'inherit', timeout: 300000 });
  }

  // 8. pages (pipeline.95) — after the show is out; a failure here never unwinds it.
  if (require('./undockedShowRecord').ON) {
    try { await pageNights({}); } catch (e) { log('pages: STAGE FAILED (the show is out; the next run retries): ' + (e && e.message || e)); }
  }

  await signUpAfterNight({ roster, cycle });

  if (failures.length) {
    throw new Error(failures.length + ' of ' + pilotsN + ' pilot(s) failed tonight: ' +
      failures.map(e => (e && e.message) || String(e)).join(' | '));
  }
  log('done');
}

// 9. sign-up (pipeline.129) — the next night's first pick, an hour past the last sign-up. Never fails the night.
async function signUpAfterNight(o) {
  try { await signUpNext({ roster: o.roster, cycle: o.cycle, wait: true }); }
  catch (e) { log('sign-up: STAGE FAILED (the night\'s own preflight signs up): ' + (e && e.message || e)); }
}

// --sign-up-next (the afternoon cron): sign up tonight's first pick if the hour allows; nothing else. Stands down
// while the nightly run holds its lock.
async function signUpCli() {
  const E = require('./undockedEpisode');
  if (E.lockHeld(LOCK, '[undocked-run]')) { log('sign-up: the nightly run holds its lock — standing down'); return; }
  const cycle = await currentCycle();
  const roster = await loadCast(cycle);
  fs.writeFileSync(LOCK, String(process.pid));
  process.on('exit', () => { try { fs.unlinkSync(LOCK); } catch (_) {} });
  await signUpNext({ roster, cycle, wait: false });
}

// Steps 2–6 for one pilot: resolve (rotation + preflight), before-read, flight,
// wait, adapter, gate, push. Throws on the first stage that fails.
async function flyOne(o) {
  const { roster, cycle, target, minutes, briefOpts, tried } = o;
  const { pilot, session, missionFile } = resolvePilot(roster, cycle, briefOpts, tried);
  log('pilot ' + pilot.name + ' (' + pilot.popid + ')' +
    (pilot.slot ? ', slot ' + pilot.slot : '') +
    (o.pilotsN > 1 ? ' — ' + (o.k + 1) + ' of ' + o.pilotsN + ' tonight' : ''));

  // 2c. the pilot's progress meters, read just before launch (builder 2026-10-30:
  // what a pilot does should score). The adapter reads them again after the
  // flight; the night scores what it moved. A failed read never blocks the
  // flight — the night then scores on unlocks only.
  try {
    execFileSync('node', [path.join(ROOT, 'scripts', 'undockedEpisodeAdapter.js'),
      '--snapshot-progress', session], { cwd: ROOT, stdio: 'inherit', timeout: 120000 });
  } catch (e) { log('progress read before the flight failed (scores on unlocks tonight): ' + (e && e.message || e)); }

  // 3. flight — the runner does its own preflight (creds, mission, key) and
  // exits non-zero on any miss; that propagates as this pilot's failure.
  // UNDOCKED_REQUEST_TAG (pipeline.125 C3/C4, infrastructure.21 Task 3): the
  // client puts it on every model request's `user` field so spend splits by
  // wake class. An already-set value in the environment wins.
  const flightStart = Date.now();
  log('flight: launching ' + session);
  // pipeline.129 Task 4: the runner's handoff grace (SIGINT -> SIGKILL) rides on top
  // of the window, so a shutdown that uses all of it is never cut here (a runner
  // killed by this timeout writes no sidecar and the pilot fails).
  execFileSync('node', [path.join(ROOT, 'scripts', 'undockedEpisode.js'),
    '--session', session, '--mission-file', missionFile, '--minutes', String(minutes)],
    { cwd: ROOT, stdio: 'inherit', timeout: (Number(minutes) * 60 + 120) * 1000 + require('./undockedStop').GRACE_MS,
      env: { ...process.env, UNDOCKED_REQUEST_TAG: process.env.UNDOCKED_REQUEST_TAG || requestTag() } });

  const sidecar = newestEpisodeSidecar(session, flightStart);
  if (!sidecar) throw new Error('flight produced no episode sidecar for ' + session);
  log('flight done: ' + path.relative(ROOT, sidecar));

  // 4. adapter — deterministic fact extraction, writes staged/. A jump lands ~2-3
  // min after it is logged (latest arrival unlock seen: 2.9 min after the window),
  // so the after-read waits ARRIVAL_WAIT_S first.
  log('waiting ' + ARRIVAL_WAIT_S + ' s for arrival unlocks before reading the meters');
  execFileSync('sleep', [String(ARRIVAL_WAIT_S)]);
  execFileSync('node', [path.join(ROOT, 'scripts', 'undockedEpisodeAdapter.js'),
    '--episode', sidecar].concat(pilot.name ? ['--holder', pilot.name] : [], o.gameNight ? ['--game-points'] : []),
    { cwd: ROOT, stdio: 'inherit', timeout: 300000 });

  // 5–6. gate + push, airing at the next unread Cycle (pipeline.129 Task 5).
  await gateAndPush({ cycle, target });
}

// pipeline.129 Task 5 (G-EC-p125f, review F23): the cycle read at the run's start can go stale — a fire that lands
// during a ~25 min flight has already read Undocked_Feed for `target`, so a night pushed there never airs (on the
// board, never in S.undockedFeedEntries). World_Config.cycleCount is read once more per pilot, here, after the flight
// and before the gate, and the night's TargetCycle becomes that read + 1 — the gate's own doctrine: a night that
// missed its airing airs at the next unfired Cycle. Only the airing moves: `cycle` stays the run's flown Cycle
// everywhere else (intake Cycle, Seq and EpisodeId, the feed pack c{cycle}, autoDecide's filter, pickPilot's rotation,
// the page's "Cycle N"), so tonight's rotation and records stay one week's. A counter behind the run's start (a sheet
// rolled back) keeps the start target. A failed read throws before the gate: the night stays in staged/ and the next
// run sweeps it at its own cycle and target.
// Residual, not closed here: the engine reads the tab in Phase 2 and writes cycleCount in Phase 10 — ~2–4 min later in
// one execution; a checkpointed fire (engine.95) lands the counter in its resume (trigger +60 s, no re-read of the tab),
// and a failed resume leaves it unwritten until a human reconciles. A read inside that span still returns the old
// Cycle, and that night still misses its airing.
// io (tests/repro): { readCycle, gate, root, log } — defaults are the live sheet read, the gate, the repo root.
async function gateAndPush(o, io) {
  const { cycle, target } = o;
  const say = (io && io.log) || log;
  const readCycle = (io && io.readCycle) || currentCycle;
  const G = (io && io.gate) || require('./undockedShowGate');
  const root = io && io.root;

  const now = await readCycle();
  const airTarget = Math.max(Number(target), Number(now) + 1);
  if (Number(now) !== Number(cycle)) {
    say('cycle: World_Config.cycleCount reads ' + now + ' (the run started at ' + cycle + ')' +
      (airTarget !== Number(target) ? ' — a fire landed during the run; tonight\'s night airs at c' + airTarget +
        ' instead of c' + target + ' (flown Cycle stays ' + cycle + ')' : ' — behind the run\'s start; the night airs at c' + target));
  }

  // 5. gate — sweep staged/ into intake at the flown cycle, then auto-decide.
  const enq = G.enqueueStagedDir(cycle, root);
  enq.forEach(r => say(r.skipped
    ? 'gate: SKIP ' + r.row.EpisodeId + ' — ' + r.reason
    : 'gate: intake ' + r.row.EpisodeId + ' seq=' + r.row.Seq + ' mag=' + r.row.Magnitude));
  const auto = G.autoDecide(cycle, root);
  auto.approved.forEach(id => say('gate: AUTO-APPROVED ' + id));
  auto.parked.forEach(p => say('gate: PARKED ' + p.episodeId + ' — ' + p.reason + ' (needs human review)'));

  // 6. push — only decided-yes events leave disk; TargetCycle = the next unread fire.
  let res = null;
  if (auto.approved.length) {
    res = await G.pushFeed(cycle, airTarget, root);
    say('push: ' + res.pushed + ' row(s) -> Undocked_Feed TargetCycle=' + res.targetCycle +
      (res.skipped ? ' (' + res.skipped + ' already present)' : ''));
  } else {
    say('push: nothing approved this run');
  }
  return { now: Number(now), airTarget, enq, auto, res };
}

module.exports = { drawRowsToRoster, tabPilot, sessionName, employerNameFor, windowMinutes, nightsToPage, pageNights,
  loadCast, ensureBrief, CAST_READ_TRIES, gateAndPush, resolvePilot, signUpNext, HOUR_MS, SIGN_UP_MARGIN_MS };

if (require.main === module) {
  (process.argv.includes('--sign-up-next') ? signUpCli() : main()).catch(e => {
    console.error('[undocked-run] FATAL: ' + (e && e.message || e));
    process.exit(1);
  });
}
