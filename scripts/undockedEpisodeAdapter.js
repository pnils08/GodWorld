#!/usr/bin/env node
'use strict';

/**
 * UNDOCKED Phase 2.1 — deterministic episode adapter.
 * Plan: docs/plans/2026-08-07-spacemolt-game-show.md §0.4 + 2.1
 *
 * Local episode JSON is runner telemetry only. Facts come from
 * POST /api/v2/spacemolt_social/get_action_log (category-split).
 * captains_log_list is quoted subjective color — never merged into facts.
 *
 *   node scripts/undockedEpisodeAdapter.js --episode output/spacemolt-show/episodes/undocked-pop00962-2026-08-16T07-26-33.json
 *   node scripts/undockedEpisodeAdapter.js --all-three
 *
 * No LLM. Does not write the sim. Does not print credentials.
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const V = 'UNDOCKED-ADAPTER/1';
const BASE = process.env.SPACEMOLT_URL || 'https://game.spacemolt.com/api/v2';
const UA = 'GodWorld-UNDOCKED-adapter/1';
// 'mission' added 2026-10-11: the brief now sends pilots after station
// contracts (1,500–3,500 cr a close vs 5–10 cr/unit raw ore), and the game logs
// those under category 'mission', which this list had never fetched — a closed
// contract would have scored 0 on the board. Category list is the game's own
// (get_action_log: combat, trading, ship, crafting, faction, mission, skill,
// salvage, storage, achievement, mining, navigation, exploration, reputation,
// drone, session, other).
// 'achievement' added 2026-10-30 (research.31, builder ruling C): the board
// ranks the game's own achievement points first, credits alongside. The game
// logs each unlock as `achievement.unlocked` with data.points (verified live
// 2026-10-30 on POP-00816's First Steps, 5 pts).
const CATEGORIES = ['mining', 'trading', 'mission', 'combat', 'navigation', 'session', 'achievement'];
// Reward credit keys a mission-completion entry may carry. The game's typed
// MissionRewardsInfo names `credits`; the action-log data map is untyped, so
// the first key present wins. Only a completion entry counts — an accept entry
// may echo the posted reward without paying it.
const MISSION_CREDIT_KEYS = ['credits_delta', 'credits_earned', 'reward_credits', 'credits'];
const SESSIONS = path.join(ROOT, 'output', 'kimi', 'spacemolt-phase0', 'commander', 'sessions');
const STAGED = path.join(ROOT, 'output', 'spacemolt-show', 'staged');
const DRAW = path.join(ROOT, 'output', 'spacemolt-show', 'draws', 'draw-1.json');

const SYSTEM_KEYS = [
  'system_name', 'system', 'destination', 'to_system', 'from_system',
  'poi_name', 'poi', 'target_poi',
];
const MISHAP_RE = /fail|error|death|destroy|no_fuel|strand|hull|crash|denied|invalid|timeout|wreck/i;

function episodeIdFromPath(p) {
  return path.basename(p, '.json');
}

function popidFromSession(session) {
  const m = String(session || '').match(/^undocked-pop(\d+)$/i);
  if (!m) throw new Error('cannot parse POPID from session "' + session + '"');
  return 'POP-' + m[1].padStart(5, '0');
}

function loadEpisode(jsonPath) {
  const abs = path.isAbsolute(jsonPath) ? jsonPath : path.join(ROOT, jsonPath);
  const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
  if (!raw.session || !raw.startedAt || !raw.endedAt) {
    throw new Error('episode JSON missing session/startedAt/endedAt: ' + abs);
  }
  return {
    path: abs,
    episode_id: episodeIdFromPath(abs),
    show: raw.show || 'UNDOCKED',
    session: raw.session,
    popid: popidFromSession(raw.session),
    startedAt: raw.startedAt,
    endedAt: raw.endedAt,
    // research.29 Move 3: the runner's idle-stop verdict rides into the staged night.
    // research.31: runners since 10-30 write stopReason instead; a pilot-stopped
    // night is the same idle stop, so the credit annotation still fires.
    stall: raw.stall || (raw.stopReason === 'pilot-stopped'
      ? { stopReason: 'pilot-stopped', toolCalls: raw.toolCalls == null ? null : raw.toolCalls } : null),
    runner: {
      turns: raw.turns,
      exitCode: raw.exitCode,
      capped: raw.capped,
      toolErrors: raw.toolErrors,
      estCostUsd: raw.estCostUsd,
      tokensIn: raw.tokensIn,
      tokensOut: raw.tokensOut,
      log: raw.log || null,
      // research.31: how the night ended (pilot-stopped / window / exit)
      stopReason: raw.stopReason || null,
      toolCalls: raw.toolCalls == null ? null : raw.toolCalls,
    },
  };
}

function loadCredentials(session) {
  const p = path.join(SESSIONS, session, 'credentials.json');
  if (!fs.existsSync(p)) throw new Error('no credentials for ' + session);
  const j = JSON.parse(fs.readFileSync(p, 'utf8'));
  if (!j.username || !j.password) throw new Error('credentials missing username/password for ' + session);
  return { username: j.username, password: j.password, playerId: j.playerId || null };
}

function castName(popid) {
  try {
    const draw = JSON.parse(fs.readFileSync(DRAW, 'utf8'));
    const row = (draw.cast || []).find(function (c) { return c.popid === popid; });
    return row ? row.name : null;
  } catch (_) {
    return null;
  }
}

function parseTs(ts) {
  if (!ts) return NaN;
  let s = String(ts).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) {
    s = s.replace(' ', 'T') + 'Z';
  }
  return Date.parse(s);
}

function inWindow(ts, start, end) {
  const t = parseTs(ts);
  if (!Number.isFinite(t)) return false;
  return t >= parseTs(start) && t <= parseTs(end);
}

function entryTime(entry) {
  return entry.created_at || entry.timestamp || entry.ts || null;
}

function filterWindow(entries, start, end) {
  return (entries || []).filter(function (e) { return inWindow(entryTime(e), start, end); });
}

function num(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function pickFirst(obj, keys) {
  if (!obj || typeof obj !== 'object') return null;
  for (let i = 0; i < keys.length; i++) {
    if (obj[keys[i]] != null && obj[keys[i]] !== '') return obj[keys[i]];
  }
  return null;
}

function fact(value, extra) {
  return Object.assign({ type: 'FACT', source: 'get_action_log' }, extra || {}, { value: value });
}

function creditDeltaForEntry(e) {
  const d = e.data || {};
  const t = String(e.event_type || '');
  if (t === 'trading.exchange_fill') {
    const total = num(d.total);
    if (total == null) return null;
    if (d.role === 'buyer') return -total;
    return total;
  }
  if (t === 'trading.buy_order_created') {
    const escrow = num(d.escrow);
    return escrow == null ? null : -escrow;
  }
  if (t === 'trading.order_cancelled') {
    return num(d.refunded_credits);
  }
  // research.29 (builder 2026-10-16, "give the citizens their awarded points"):
  // station sales and buys log under their own event types with a plain
  // `credits` field, not `credits_delta` — trading.fuel_sold carried Clarissa
  // Dane's 14 cr on 2026-09-07 and scored nothing. The full sweep of all 55
  // archived nights found this the ONLY credit-bearing shape the adapter
  // skipped. Sold = earned, bought = spent; anything else stays unscored.
  if (e.category === 'trading' && d.credits_delta == null) {
    const c = num(d.credits);
    if (c != null) {
      if (/sold|sell|sale/i.test(t)) return Math.abs(c);
      if (/bought|buy|purchas/i.test(t)) return -Math.abs(c);
    }
  }
  if (e.category === 'mission' || /^mission\./.test(t)) {
    if (!/complet|claim|reward|paid/i.test(t)) return null;
    for (let i = 0; i < MISSION_CREDIT_KEYS.length; i++) {
      const n = num(d[MISSION_CREDIT_KEYS[i]]);
      if (n != null) return n;
    }
    return null;
  }
  const generic = num(d.credits_delta);
  if (generic != null) return generic;
  return null;
}

function deriveCredits(entries) {
  let sum = 0;
  let hits = 0;
  const basis = [];
  entries.forEach(function (e) {
    const n = creditDeltaForEntry(e);
    if (n == null) return;
    sum += n;
    hits++;
    basis.push({ id: e.id, event_type: e.event_type, n: n });
  });
  // research.29: a measured zero is a fact, a missing log is not. A night whose
  // action log has entries (mining, docking, navigation…) but no credit event
  // EARNED NOTHING — that is 0, and the board and the recap say so. Only a
  // window with no entries at all stays null (unknown). Before this, 34 of 55
  // nights read blank and nobody could tell a bad night from a broken fetch.
  // agy review 2026-10-16 hunt 2: the runner's own login writes a `session`
  // entry inside the window even when the pilot never flew (12 of the 33 blank
  // archived nights were session-only — runner crashes and stalls). A measured
  // zero needs gameplay evidence: at least one non-session entry. Session-only
  // or empty stays unknown, and a stalled night is named as such.
  if (!hits) {
    const gameplay = entries.some(function (e) { return e.category && e.category !== 'session'; });
    if (!gameplay) return fact(null, { note: entries.length ? 'no gameplay recorded in window (runner never flew or stalled) — unknown' : 'no action-log entries in window — unknown' });
    return fact(0, { hits: 0, note: 'gameplay in window carries no credit event — measured zero' });
  }
  return fact(sum, { hits: hits, basis: basis.slice(0, 40) });
}

// research.31: a jump names both ends. Before, the first SYSTEM_KEYS hit kept
// only `to_system`, so Eric Taveras's Sol sale + Sol-to-Sirius jump (10-16)
// read Systems ["sirius"] and the city was told he scored in Sirius.
// research.31 (2026-10-30): one system is one place. A mining.yield carries both
// system_id ('grumium') and system_name ('Grumium') while a jump carries ids, so the
// night listed one system twice (Father Miguel 10-30: 6 systems for 4). Every place
// is written as its id (a bare name folds to the id form: 'Lacaille 9352' ->
// 'lacaille_9352'), deduplicated. A jump records both ends, departure first.
function deriveSystems(entries) {
  const seen = [];
  const add = function (v) {
    if (v == null || v === '') return;
    const k = String(v).trim().toLowerCase().replace(/\s+/g, '_');
    if (k && seen.indexOf(k) < 0) seen.push(k);
  };
  entries.slice().sort(function (a, b) {
    return String(entryTime(a) || '').localeCompare(String(entryTime(b) || ''));
  }).forEach(function (e) {
    const d = e.data || {};
    if (d.from_system != null && d.to_system != null) {
      add(d.from_system);
      add(d.to_system);
      return;
    }
    add(d.system_id != null && d.system_id !== '' ? d.system_id : pickFirst(d, SYSTEM_KEYS));
  });
  return fact(seen);
}

// research.31 (builder ruling C, 2026-10-30): the night's achievement points —
// the game's own score, read from the pilot's account (get_achievements, each
// unlock carries earned_at). An unlock belongs to the night whose flight it
// falls in, plus ARRIVAL_GRACE_MS after the window closes: a jump logs at
// departure and lands ~2 min later, and the arrival unlock (Maiden Jump,
// Wanderer) falls after the window (Taveras 10-19: last jump 01:40:04, window
// end 01:40:14, Wanderer 01:43:10). `until` = nightUntil(): the earlier of that
// end + grace and the same pilot's next night's start. An unlock outside every
// night is reported, never placed (codex research.31 re-review F5: the account
// acting outside the show must not score the last show night).
const ARRIVAL_GRACE_MS = 15 * 60000; // 39 unlocks through 10-30: latest 2.9 min after window end (Wanderer)

function nightUntil(endedAt, nextStartedAt) {
  const end = Date.parse(endedAt);
  const cap = isNaN(end) ? NaN : end + ARRIVAL_GRACE_MS;
  const next = nextStartedAt ? Date.parse(nextStartedAt) : Infinity;
  return new Date(Math.min(cap, next)).toISOString();
}

function derivePoints(account, startedAt, until) {
  if (!account) return fact(null, { source: 'get_achievements', note: 'pilot account not read — unknown' });
  if (account.invalid) {
    return fact(null, { source: 'get_achievements', note: 'pilot account record unusable (' + account.invalid.join('; ') + ') — unknown' });
  }
  const t0 = Date.parse(startedAt);
  const t1 = until ? Date.parse(until) : Infinity;
  if (isNaN(t0) || isNaN(t1)) return fact(null, { source: 'get_achievements', note: 'night window unreadable — unknown' });
  const earned = (account.earned || []).filter(function (a) {
    const t = Date.parse(a.at);
    return t >= t0 && t < t1;
  });
  if (earned.length) {
    return fact(earned.reduce(function (s, a) { return s + a.points; }, 0),
      { source: 'get_achievements', earned: earned });
  }
  // The account is the game's own timestamped record, reconciled to its total
  // (accountFrom): no unlock inside the window is a measured zero whether or not
  // the pilot moved. Blank therefore means only "account not read", which the
  // next daily settle retries (codex research.31 F7).
  return fact(0, { source: 'get_achievements', earned: [], note: 'no achievement earned in window — measured zero' });
}

function deriveCombat(entries) {
  const combat = entries.filter(function (e) { return e.category === 'combat'; });
  const value = { events: combat.length, kills: 0, deaths: 0, other: 0 };
  combat.forEach(function (e) {
    const t = String(e.event_type || e.summary || '');
    if (/death|died|destroyed|wreck/i.test(t)) value.deaths++;
    else if (/kill|victory|win/i.test(t)) value.kills++;
    else value.other++;
  });
  return fact(value);
}

function deriveCargo(entries) {
  const mined = {};
  const sold = {};
  entries.forEach(function (e) {
    const d = e.data || {};
    const t = String(e.event_type || '');
    if (t === 'mining.yield') {
      const name = d.resource_id || d.resource_name;
      const q = num(d.quantity);
      if (name && q != null) mined[name] = (mined[name] || 0) + q;
      return;
    }
    if (t === 'trading.exchange_fill' && d.role === 'seller') {
      const name = d.item_id;
      const q = num(d.quantity);
      if (name && q != null) sold[name] = (sold[name] || 0) + q;
    }
  });
  return fact({ mined: mined, sold: sold });
}

function deriveMishaps(entries) {
  const mishaps = [];
  entries.forEach(function (e) {
    // An unlock is never a mishap, even when its name reads like one.
    if (e.category === 'achievement') return;
    const blob = [e.event_type, e.summary, e.category].join(' ');
    if (!MISHAP_RE.test(blob)) return;
    mishaps.push({
      id: e.id,
      at: entryTime(e),
      category: e.category,
      event_type: e.event_type,
      summary: e.summary || '',
    });
  });
  return fact(mishaps);
}

function slimEntry(e) {
  return {
    id: e.id,
    created_at: entryTime(e),
    category: e.category,
    event_type: e.event_type,
    summary: e.summary || '',
    data: e.data || {},
  };
}

// opts.gamePoints (pipeline.125 C5; the cron passes --game-points when the
// night airs at or after undockedGamePointsFrom): the night scores the game's
// unlocks (derivePoints) and the progress measure rides as points_share.
// Otherwise points_delta is as before and points_share carries the progress
// measure beside it. points_share is null when there is no before-flight read.
function assemble(episode, byCategory, captains, account, before, opts) {
  const gamePoints = !!(opts && opts.gamePoints);
  const pp = before ? progressPoints(before.account, account) : null;
  const shareFact = pp
    ? fact(pp.value, { source: 'get_achievements', basis: 'progress', items: pp.items, beforeTakenAt: before.takenAt })
    : fact(null, { source: 'get_achievements', basis: 'progress', note: 'no before-flight read — no share score' });
  const unlockFact = function () {
    let until = null;
    try { until = nightUntil(episode.endedAt, null); } catch (_) { /* unreadable end -> derivePoints says unknown */ }
    return derivePoints(account || null, episode.startedAt, until || 'invalid');
  };
  const all = [];
  CATEGORIES.forEach(function (c) {
    (byCategory[c] || []).forEach(function (e) { all.push(e); });
  });
  const counts = {};
  CATEGORIES.forEach(function (c) { counts[c] = (byCategory[c] || []).length; });

  const captainsInWindow = filterWindow(captains, episode.startedAt, episode.endedAt);
  const captainsOut = (captains || []).filter(function (e) {
    return !inWindow(entryTime(e), episode.startedAt, episode.endedAt);
  });
  // pipeline.129 Task 4 (builder 2026-12-05: "No, leave it out"): the client files its end-of-night plan note in the
  // captain's log as "[Session Handoff] …" (commander.ts). It is the runner's working note, not the pilot's words, so
  // it does not count as a captain's-log entry for the night's magnitude (undockedShowContract.js reads `windowed`);
  // the pages already leave it out (undockedShowRecord.js HANDOFF_RE). The entry itself stays listed.
  const isHandoff = function (e) { return /^\s*\[Session Handoff\]/.test(String(e.entry || e.text || e.content || '')); };
  const handoffsInWindow = captainsInWindow.filter(isHandoff).length;

  return {
    v: V,
    show: episode.show,
    episode_id: episode.episode_id,
    popid: episode.popid,
    holder: episode.holder || castName(episode.popid),
    session: episode.session,
    window: { startedAt: episode.startedAt, endedAt: episode.endedAt },
    runner: episode.runner,
    // research.29: the runner's own verdict on the flight (idle-turn stop), so a
    // measured zero on a stalled night reads "runner stall", not "flew badly".
    stall: episode.stall || null,
    source: {
      kind: 'get_action_log',
      categories: CATEGORIES.slice(),
      fetchedAt: new Date().toISOString(),
    },
    facts: {
      credits_delta: (function () {
        const c = deriveCredits(all);
        if (episode.stall && c.value === 0) c.note = 'runner stall — pilot stopped flying after real play; measured zero';
        if (episode.stall && c.value == null) c.note = 'runner stall — pilot never flew; unknown, not zero';
        return c;
      })(),
      // the night being adapted is the pilot's latest, so no `until`
      points_delta: (function () {
        if (gamePoints) return unlockFact();
        // The progress rule when tonight has a before-flight read of the meters.
        if (pp) return shareFact;
        return unlockFact();
      })(),
      points_share: shareFact,
      systems_visited: deriveSystems(all),
      combat_results: deriveCombat(all),
      cargo: deriveCargo(all),
      mishaps: deriveMishaps(all),
      event_counts: fact(counts),
      entries: fact((function () {
        const o = {};
        CATEGORIES.forEach(function (c) {
          o[c] = (byCategory[c] || []).map(slimEntry);
        });
        return o;
      })()),
    },
    captains_log: {
      kind: 'QUOTED_SUBJECTIVE_COLOR',
      type: 'INTERPRETATION',
      provenance: 'captains_log_list',
      windowed: captainsInWindow.length - handoffsInWindow,
      handoffs: handoffsInWindow,
      listed: (captains || []).length,
      note: captainsInWindow.length === 0 && (captains || []).length
        ? 'entries exist but created_at is outside startedAt/endedAt (often written at handoff)'
        : undefined,
      entries: captainsInWindow.map(quoteEntry),
      unwindowed: captainsOut.map(quoteEntry),
    },
  };
}

function quoteEntry(e) {
  return {
    index: e.index,
    created_at: entryTime(e),
    text: e.entry || e.text || e.content || '',
  };
}

function assertSplit(staged) {
  const blob = JSON.stringify(staged.facts);
  if (staged.captains_log && staged.captains_log.entries) {
    staged.captains_log.entries.forEach(function (e) {
      if (e.text && e.text.length > 20 && blob.indexOf(e.text) !== -1) {
        throw new Error('captains_log text leaked into facts');
      }
    });
  }
  if (staged.facts.credits_delta.type !== 'FACT') throw new Error('credits_delta must be FACT');
  if (staged.captains_log.kind !== 'QUOTED_SUBJECTIVE_COLOR') throw new Error('captains_log kind');
}

async function api(sessionId, command, payload) {
  const headers = { 'Content-Type': 'application/json', 'User-Agent': UA };
  if (sessionId) headers['X-Session-Id'] = sessionId;
  const resp = await fetch(BASE + '/' + command, {
    method: 'POST',
    headers: headers,
    body: payload ? JSON.stringify(payload) : undefined,
  });
  let body;
  try { body = await resp.json(); }
  catch (_) {
    throw new Error(command + ' HTTP ' + resp.status + ' non-JSON');
  }
  if (body && body.error) {
    const err = body.error;
    throw new Error(command + ' ' + (err.code || resp.status) + ': ' + (err.message || 'error'));
  }
  if (!resp.ok) throw new Error(command + ' HTTP ' + resp.status);
  return body;
}

async function createSession() {
  const resp = await fetch(BASE + '/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
  });
  const body = await resp.json();
  const id = body && body.session && body.session.id;
  if (!id) throw new Error('session create failed');
  return id;
}

async function login(sessionId, creds) {
  const body = await api(sessionId, 'spacemolt_auth/login', {
    username: creds.username,
    password: creds.password,
  });
  return (body.session && body.session.id) || sessionId;
}

async function fetchCategory(sessionId, category, start, end) {
  const kept = [];
  for (let page = 1; page <= 20; page++) {
    const body = await api(sessionId, 'spacemolt_social/get_action_log', {
      category: category,
      page: page,
      page_size: 100,
    });
    const sc = body.structuredContent || {};
    const entries = sc.entries || [];
    if (!entries.length) break;
    let olderThanWindow = false;
    entries.forEach(function (e) {
      e.category = e.category || category;
      const ts = entryTime(e);
      if (ts && Date.parse(ts) < Date.parse(start)) olderThanWindow = true;
      if (inWindow(ts, start, end)) kept.push(e);
    });
    if (!sc.has_more || olderThanWindow) break;
  }
  return kept;
}

async function fetchCaptains(sessionId) {
  const out = [];
  for (let index = 0; index < 20; index++) {
    const body = await api(sessionId, 'spacemolt_social/captains_log_list', { index: index });
    const sc = body.structuredContent || {};
    const entry = sc.entry || null;
    if (entry) out.push(entry);
    if (!sc.has_next) break;
  }
  return out;
}

async function adaptEpisode(jsonPath, holder, opts) {
  const episode = loadEpisode(jsonPath);
  if (holder) episode.holder = holder;
  const creds = loadCredentials(episode.session);
  let sid = await createSession();
  sid = await login(sid, creds);
  const byCategory = {};
  for (let i = 0; i < CATEGORIES.length; i++) {
    byCategory[CATEGORIES[i]] = await fetchCategory(
      sid, CATEGORIES[i], episode.startedAt, episode.endedAt
    );
  }
  const captains = await fetchCaptains(sid);
  let account = null;
  try { account = await readAccount(sid); }
  catch (e) { console.error('[adapter] get_achievements failed — points unknown tonight, the daily settle retries: ' + (e.message || e)); }
  const staged = assemble(episode, byCategory, captains, account, beforeSnapshot(episode), opts);
  assertSplit(staged);
  return staged;
}

// The before-flight read of the pilot's meters (cron-undocked-run takes it just
// before launch). Used only when it was taken before this flight started and no
// more than 30 min earlier — anything else is not this night's starting line.
const PROGRESS_DIR = path.join(ROOT, 'output', 'spacemolt-show', 'progress');
function beforeSnapshot(episode) {
  const p = path.join(PROGRESS_DIR, episode.session + '.json');
  if (!fs.existsSync(p)) return null;
  let snap = null;
  try { snap = JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; }
  const t = Date.parse(snap && snap.takenAt), s0 = Date.parse(episode.startedAt);
  if (!(t <= s0 && s0 - t <= 30 * 60000) || !snap.account) return null;
  return snap;
}

async function snapshotProgress(session) {
  const account = await fetchAchievements(session);
  if (account.invalid) throw new Error('account record unusable: ' + account.invalid.join('; '));
  fs.mkdirSync(PROGRESS_DIR, { recursive: true });
  const out = { session: session, takenAt: new Date().toISOString(), account: account };
  fs.writeFileSync(path.join(PROGRESS_DIR, session + '.json'), JSON.stringify(out, null, 2) + '\n');
  return out;
}

function writeStaged(staged) {
  fs.mkdirSync(STAGED, { recursive: true });
  const p = path.join(STAGED, staged.episode_id + '.json');
  fs.writeFileSync(p, JSON.stringify(staged, null, 2) + '\n');
  return p;
}

function threeEpisodePaths() {
  return [
    'output/spacemolt-show/episodes/undocked-pop00962-2026-08-16T07-26-33.json',
    'output/spacemolt-show/episodes/undocked-pop00143-2026-08-16T07-44-12.json',
    'output/spacemolt-show/episodes/undocked-pop00688-2026-08-16T07-54-19.json',
  ];
}

// ---------------------------------------------------------------------------
// research.29 Move 2 — BACKFILL (builder 2026-10-16: "yes lets back fill her
// missing points and the other missing data on that ledger, scores and names").
// The adapter learned mission rewards on 2026-10-11 and station sales today;
// the archived nights keep their full windowed action-log entries
// (facts.entries), so every past night is re-scored from the record it
// already holds — no API call. Blank holders resolve by POPID against the
// ledger snapshot (the world's record), never invented.
//
//   node scripts/undockedEpisodeAdapter.js --rescore-archive          # table only
//   node scripts/undockedEpisodeAdapter.js --rescore-archive --apply  # writes
//
// --apply writes four places, all keyed by the episode: the archive file
// (facts.credits_delta, holder), the intake row (CreditsDelta, Holder,
// FeedEvent.*), the feed pack event (feed/c<Cycle>.json), and the
// Undocked_Feed tab row by EpisodeId (CreditsDelta, Holder). The board is then
// `node scripts/undockedStandings.js` — a full recompute from the tab, so it
// converges on its own. Read the tab back after.
// ---------------------------------------------------------------------------
const ARCHIVE_DIR = path.join(STAGED, 'archive');
const INTAKE_DIR = path.join(ROOT, 'output', 'spacemolt-show', 'intake');
const FEED_DIR = path.join(ROOT, 'output', 'spacemolt-show', 'feed');
const SNAPSHOT = path.join(ROOT, 'output', 'simulation_ledger_snapshot.jsonl');
const FEED_TAB = 'Undocked_Feed';

function snapshotNames() {
  const out = {};
  if (!fs.existsSync(SNAPSHOT)) return out;
  fs.readFileSync(SNAPSHOT, 'utf8').split('\n').forEach(function (line) {
    if (!line) return;
    try {
      const r = JSON.parse(line);
      if (r.POPID && r.Name) out[String(r.POPID).toUpperCase()] = String(r.Name).trim();
    } catch (_) { /* skip */ }
  });
  return out;
}

// The staged file keeps every windowed entry by category — the same list
// assemble() scored from, so a re-derivation is the same computation.
function entriesOf(staged) {
  const byCat = (staged.facts && staged.facts.entries && staged.facts.entries.value) || {};
  const all = [];
  Object.keys(byCat).forEach(function (c) {
    (byCat[c] || []).forEach(function (e) { all.push(Object.assign({ category: c }, e)); });
  });
  return all;
}

function intakeByStagedName() {
  const out = {};
  if (!fs.existsSync(INTAKE_DIR)) return out;
  fs.readdirSync(INTAKE_DIR).filter(function (f) { return f.endsWith('.json'); }).forEach(function (f) {
    const p = path.join(INTAKE_DIR, f);
    try {
      const r = JSON.parse(fs.readFileSync(p, 'utf8'));
      out[path.basename(r.StagedPath || '')] = { row: r, path: p };
    } catch (_) { /* skip */ }
  });
  return out;
}

function planRescore() {
  const names = snapshotNames();
  const intake = intakeByStagedName();
  const changes = [];
  const files = fs.existsSync(ARCHIVE_DIR)
    ? fs.readdirSync(ARCHIVE_DIR).filter(function (f) { return f.endsWith('.json'); }).sort() : [];
  files.forEach(function (f) {
    const p = path.join(ARCHIVE_DIR, f);
    const staged = JSON.parse(fs.readFileSync(p, 'utf8'));
    const before = staged.facts && staged.facts.credits_delta ? staged.facts.credits_delta.value : undefined;
    const after = deriveCredits(entriesOf(staged));
    const holderBefore = staged.holder || '';
    const holderAfter = holderBefore || names[String(staged.popid || '').toUpperCase()] || '';
    const ik = intake[f] || null;
    const creditsChanged = (before == null ? null : Number(before)) !== after.value;
    const holderChanged = holderAfter !== holderBefore;
    if (!creditsChanged && !holderChanged) return;
    changes.push({
      file: f, stagedPath: p, popid: staged.popid,
      holderBefore: holderBefore, holderAfter: holderAfter,
      before: before === undefined ? null : before, after: after.value, note: after.note || '',
      fact: after,
      intakePath: ik ? ik.path : null,
      applied: ik ? ik.row.Applied : null,
      cycle: ik ? ik.row.Cycle : null,
      episodeId: ik && ik.row.FeedEvent ? ik.row.FeedEvent.EpisodeId : null,
    });
  });
  return { scanned: files.length, changes: changes };
}

function printRescore(plan) {
  console.log('[rescore] ' + plan.scanned + ' archived night(s), ' + plan.changes.length + ' change(s):');
  plan.changes.forEach(function (c) {
    console.log('  ' + (c.episodeId || '(no feed row)') + ' c' + (c.cycle == null ? '?' : c.cycle)
      + ' ' + c.popid + ' ' + (c.holderBefore || '(blank)') + (c.holderAfter !== c.holderBefore ? ' -> ' + c.holderAfter : '')
      + ' | credits ' + (c.before == null ? 'blank' : c.before) + ' -> ' + (c.after == null ? 'blank' : c.after)
      + (c.note ? ' (' + c.note + ')' : ''));
  });
}

async function applyRescore(plan) {
  require('../lib/env');
  const sheets = require('../lib/sheets');
  const tab = await sheets.getSheetData(FEED_TAB);
  if (!tab || !tab.length) throw new Error(FEED_TAB + ' unreadable — refusing to backfill');
  const hdr = tab[0];
  const iEp = hdr.indexOf('EpisodeId'), iCr = hdr.indexOf('CreditsDelta'), iHo = hdr.indexOf('Holder');
  if (iEp < 0 || iCr < 0 || iHo < 0) throw new Error(FEED_TAB + ' missing EpisodeId/CreditsDelta/Holder');
  const rowOf = {};
  for (let r = 1; r < tab.length; r++) {
    const v = String(tab[r][iEp] == null ? '' : tab[r][iEp]).trim();
    if (v) rowOf[v] = r + 1;   // 1-based sheet row
  }
  const updates = [];
  const report = { disk: 0, tab: 0, noFeedRow: [] };
  // The tab FIRST, then disk. planRescore diffs against the archive, so if the
  // disk were rewritten and the sheet call then failed, a re-run would find
  // nothing to do and the board would stay half-wired forever. Tab-then-disk
  // means a failure on either side is repaired by running --apply again.
  plan.changes.forEach(function (c) {
    // approved rows only — only decided-yes events ever left disk
    if (c.applied === 'yes' && c.episodeId && rowOf[c.episodeId]) {
      const r = rowOf[c.episodeId];
      updates.push({ range: FEED_TAB + '!' + sheets.columnIndexToLetter(iCr) + r, values: [[c.after == null ? '' : c.after]] });
      if (c.holderAfter) updates.push({ range: FEED_TAB + '!' + sheets.columnIndexToLetter(iHo) + r, values: [[c.holderAfter]] });
      report.tab++;
    } else if (c.applied === 'yes') {
      report.noFeedRow.push(c.episodeId || c.file);
    }
  });
  if (updates.length) await sheets.batchUpdate(updates);
  plan.changes.forEach(function (c) {
    // 1. archive file
    const staged = JSON.parse(fs.readFileSync(c.stagedPath, 'utf8'));
    staged.facts.credits_delta = Object.assign({}, c.fact, { rescoredAt: new Date().toISOString(), was: c.before });
    if (c.holderAfter && !staged.holder) staged.holder = c.holderAfter;
    fs.writeFileSync(c.stagedPath, JSON.stringify(staged, null, 2) + '\n');
    report.disk++;
    // 2. intake row + 3. feed pack event
    if (c.intakePath) {
      const row = JSON.parse(fs.readFileSync(c.intakePath, 'utf8'));
      row.CreditsDelta = c.after;
      if (c.holderAfter) row.Holder = c.holderAfter;
      if (row.FeedEvent) {
        row.FeedEvent.CreditsDelta = c.after;
        if (c.holderAfter) row.FeedEvent.Holder = c.holderAfter;
      }
      fs.writeFileSync(c.intakePath, JSON.stringify(row, null, 2) + '\n');
      if (c.episodeId && c.cycle != null) {
        const fp = path.join(FEED_DIR, 'c' + c.cycle + '.json');
        if (fs.existsSync(fp)) {
          const pack = JSON.parse(fs.readFileSync(fp, 'utf8'));
          (pack.events || []).forEach(function (e) {
            if (e.EpisodeId !== c.episodeId) return;
            e.CreditsDelta = c.after;
            if (c.holderAfter) e.Holder = c.holderAfter;
          });
          fs.writeFileSync(fp, JSON.stringify(pack, null, 2) + '\n');
        }
      }
    }
  });
  return report;
}

// ---------------------------------------------------------------------------
// research.31 — POINTS BACK-SCORE + DAILY SETTLE (builder ruling C,
// 2026-10-30). Archived nights before 10-30 never read points; and a live
// night's arrival unlocks can land after its adapter ran. Both are settled from
// the game's own record of the pilot's account (get_achievements, earned_at),
// attributed by derivePoints: the pilot's latest night that started at or
// before the unlock. An unlock older than every night is reported, never placed.
// Only nights whose value changes are written. One account read per pilot.
//
//   node scripts/undockedEpisodeAdapter.js --rescore-points                  # all pilots, table only
//   node scripts/undockedEpisodeAdapter.js --rescore-points --apply          # writes
//   node scripts/undockedEpisodeAdapter.js --rescore-points --recent 7 --apply   # daily settle (cron)
//
// --apply writes PointsDelta to the Undocked_Feed tab (approved rows, by
// EpisodeId), then facts.points_delta on the archive file, the intake row and
// the feed pack event. Then `node scripts/undockedStandings.js`.
// ---------------------------------------------------------------------------
async function readAccount(sid) {
  const body = await api(sid, 'spacemolt/get_achievements', {});
  const sc = body.structuredContent || body;
  if (!Array.isArray(sc.achievements)) throw new Error('get_achievements returned no achievements list');
  return accountFrom(sc);
}

// codex research.31 F2: an earned unlock without finite points or a parseable
// earned_at cannot be placed, and an account whose earned unlocks do not add up
// to the game's own summary total cannot be trusted with any night. Either marks
// the account invalid — its nights stay unknown (never zero) and the back-score
// leaves them as they are.
function accountFrom(sc) {
  const problems = [];
  const earned = (sc.achievements || []).filter(function (a) { return a.earned; }).map(function (a) {
    const pts = (a.points === '' || a.points == null) ? null : num(a.points);
    if (pts == null) problems.push((a.id || a.name) + ' points ' + JSON.stringify(a.points));
    if (isNaN(Date.parse(a.earned_at))) problems.push((a.id || a.name) + ' earned_at ' + JSON.stringify(a.earned_at));
    return { id: a.id, name: a.name, points: pts, at: a.earned_at || null };
  });
  const st = sc.summary ? sc.summary.points : null;
  const total = (st === '' || st == null) ? null : num(st); // a blank total is not 0 (re-review F2)
  if (total == null) problems.push('no summary points total');
  else if (!problems.length) {
    const sum = earned.reduce(function (s, a) { return s + a.points; }, 0);
    if (sum !== total) problems.push('earned unlocks add to ' + sum + ', summary says ' + total);
  }
  // Progress meters (builder 2026-10-30: what a pilot does should score). Every
  // shown achievement's share done, 0..1: earned = 1, else progress.current /
  // progress.target. A hidden unearned one shows no meter and counts only on unlock.
  const progress = {};
  (sc.achievements || []).forEach(function (a) {
    const pts = (a.points === '' || a.points == null) ? null : num(a.points);
    if (!a.id || pts == null) return;
    let frac = null;
    if (a.earned) frac = 1;
    else if (a.progress && num(a.progress.target) > 0 && num(a.progress.current) != null) {
      frac = Math.max(0, Math.min(1, num(a.progress.current) / num(a.progress.target)));
    } else if (!a.hidden) frac = 0;
    if (frac != null) progress[a.id] = { name: a.name, points: pts, frac: frac };
  });
  return { total: total, earned: earned, progress: progress, invalid: problems.length ? problems : null };
}

// The night's score from the progress meters (builder 2026-10-30): each
// achievement pays its own points times the share of it the night completed —
// Wanderer, 10 points for 10 systems, pays 1 per new system; finishing a mark
// from nothing pays its full points. Rates are the game's, nothing authored.
// null when either read is missing or unusable (then the unlock rule scores).
function progressPoints(before, after) {
  if (!before || !after || before.invalid || after.invalid || !before.progress || !after.progress) return null;
  let total = 0;
  const items = [];
  Object.keys(after.progress).forEach(function (id) {
    const a = after.progress[id];
    // Not on the before-read and earned now: earned tonight, pays in full (codex
    // progress review F1). Not earned, no baseline: nothing until it is earned.
    const b = before.progress[id] || (a.frac === 1 ? { frac: 0 } : null);
    if (!b) return;
    const gained = a.points * (a.frac - b.frac);
    if (gained > 0.0001) { total += gained; items.push({ id: id, name: a.name, gained: Math.round(gained * 100) / 100 }); }
  });
  items.sort(function (x, y) { return y.gained - x.gained; });
  return { value: Math.round(total * 100) / 100, items: items };
}

async function fetchAchievements(session) {
  const creds = loadCredentials(session);
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      let sid = await createSession();
      sid = await login(sid, creds);
      return await readAccount(sid);
    } catch (e) {
      lastErr = e;
      await new Promise(function (r) { setTimeout(r, 20000); });
    }
  }
  throw lastErr;
}

function archivedNights() {
  const files = fs.existsSync(ARCHIVE_DIR)
    ? fs.readdirSync(ARCHIVE_DIR).filter(function (f) { return f.endsWith('.json'); }).sort() : [];
  return files.map(function (f) {
    const p = path.join(ARCHIVE_DIR, f);
    return { file: f, stagedPath: p, staged: JSON.parse(fs.readFileSync(p, 'utf8')) };
  });
}

// One value, four copies: the tab cell, the archive fact, the intake row (+ its
// FeedEvent), the feed-pack event. `undefined` = the copy has no value yet.
function samePoints(have, want) {
  if (have === undefined) return false;
  const h = (have === '' || have == null) ? null : Number(have);
  return h === (want == null ? null : want);
}

// accounts: { session: {total, earned[], invalid} } — a session missing here,
// or whose record is invalid, is not re-scored (its nights keep what they have).
// codex research.31 F1: `stale` names every disk copy that disagrees with the
// derived value, so a run that died between copies is finished by the next run;
// the tab copy is compared in applyPointsRescore, where the tab is read.
//
// pipeline.125 C5 — opts {gameFrom, toGame, targetOf}. gameFrom = K, the first
// TargetCycle on game points (0/absent = off: the plan is exactly as before).
// targetOf(episodeId) = the night's TargetCycle read off the Undocked_Feed tab
// (undefined = not on the tab: the night is kept as it is). A progress-basis
// night converts to game points (derivePoints) when K > 0 and its TargetCycle
// >= K (the daily settle, F17) or, with toGame, at any TargetCycle (the
// back-score, F18). A converted night keeps its progress fact as points_share —
// set once, never overwritten — and with K > 0 every night that has a share
// carries it on the tab, intake and pack as PointsShare (stale-checked like
// PointsDelta, so a run that died between copies is finished by the next).
function planPointsRescore(accounts, nightsIn, opts) {
  const K = Number(opts && opts.gameFrom) || 0;
  const toGame = !!(opts && opts.toGame);
  const targetOf = (opts && opts.targetOf) || function () { return undefined; };
  const intake = intakeByStagedName();
  const all = nightsIn || archivedNights();
  const packs = {};
  const packEvent = function (cycle, episodeId) {
    if (!episodeId || cycle == null) return undefined;
    if (!(cycle in packs)) {
      const fp = path.join(FEED_DIR, 'c' + cycle + '.json');
      packs[cycle] = fs.existsSync(fp) ? JSON.parse(fs.readFileSync(fp, 'utf8')) : null;
    }
    return ((packs[cycle] && packs[cycle].events) || []).find(function (e) { return e.EpisodeId === episodeId; });
  };
  const skipped = [];
  const bySession = {};
  all.forEach(function (n) {
    const s = n.staged.session;
    (bySession[s] || (bySession[s] = [])).push(n);
  });
  const nights = [];
  const unplaced = [];
  Object.keys(bySession).forEach(function (session) {
    const acct = accounts[session];
    if (!acct) return;
    if (acct.invalid) { skipped.push({ session: session, problems: acct.invalid }); return; }
    const list = bySession[session].sort(function (a, b) {
      return String(a.staged.window.startedAt).localeCompare(String(b.staged.window.startedAt));
    });
    const spans = list.map(function (n, i) {
      let until = null;
      try { until = nightUntil(n.staged.window.endedAt, i + 1 < list.length ? list[i + 1].staged.window.startedAt : null); }
      catch (_) { /* an unreadable end leaves the night unknown */ }
      return { from: n.staged.window.startedAt, until: until };
    });
    acct.earned.forEach(function (a) {
      const t = Date.parse(a.at);
      const inside = spans.some(function (w) { return w.until && t >= Date.parse(w.from) && t < Date.parse(w.until); });
      if (!inside) unplaced.push({ session: session, name: a.name, points: a.points, at: a.at });
    });
    list.forEach(function (n, i) {
      const ik = intake[n.file] || null;
      const cycle = ik ? ik.row.Cycle : null;
      const episodeId = ik && ik.row.FeedEvent ? ik.row.FeedEvent.EpisodeId : null;
      const target = episodeId ? targetOf(episodeId) : undefined;
      // A night scored from its own before/after meter reads keeps that measure; the
      // unlock rule would re-score it differently (and its window still holds its unlocks).
      // pipeline.125 C5: unless the board has moved to game points for it (see above).
      const kept = n.staged.facts && n.staged.facts.points_delta;
      const progressKept = !!(kept && kept.basis === 'progress');
      const convert = progressKept && K > 0 && target != null && (toGame || target >= K);
      const f = (progressKept && !convert) ? kept : derivePoints(acct, n.staged.window.startedAt, spans[i].until || 'invalid');
      const before = n.staged.facts && n.staged.facts.points_delta ? n.staged.facts.points_delta.value : undefined;
      const haveShare = n.staged.facts && n.staged.facts.points_share;
      const share = haveShare || (convert ? kept : null);
      const checkShare = K > 0 && !!share;
      const shareValue = share ? (share.value == null ? null : share.value) : undefined;
      const stale = [];
      // A converting night always rewrites its archive points_delta, even when the game score equals the share
      // (agy built-diff F2): otherwise it keeps basis progress and converts again on every run.
      if (!samePoints(before, f.value) || convert) stale.push('archive');
      if (convert && !haveShare) stale.push('archive-share');
      if (ik && (!samePoints(ik.row.PointsDelta, f.value) ||
          (ik.row.FeedEvent && !samePoints(ik.row.FeedEvent.PointsDelta, f.value)) ||
          (checkShare && (!samePoints(ik.row.PointsShare, shareValue) ||
            (ik.row.FeedEvent && !samePoints(ik.row.FeedEvent.PointsShare, shareValue)))))) stale.push('intake');
      const ev = packEvent(cycle, episodeId);
      if (ev && (!samePoints(ev.PointsDelta, f.value) || (checkShare && !samePoints(ev.PointsShare, shareValue)))) stale.push('pack');
      nights.push({
        file: n.file, stagedPath: n.stagedPath, popid: n.staged.popid, holder: n.staged.holder || '',
        session: session, fact: f, before: before,
        stale: stale, changed: stale.length > 0, packEvent: ev !== undefined,
        intakePath: ik ? ik.path : null,
        applied: ik ? ik.row.Applied : null,
        cycle: cycle,
        episodeId: episodeId,
        target: target === undefined ? null : target,
        converted: convert,
        shareFact: convert && !haveShare ? kept : null,
        checkShare: checkShare,
        share: shareValue,
      });
    });
  });
  return { scanned: all.length, nights: nights, unplaced: unplaced, skipped: skipped, accounts: accounts,
    opts: { gameFrom: K, toGame: toGame, targetOf: targetOf } };
}

// pipeline.125 C5 — the Undocked_Feed tab read once: column positions and each
// approved night's PointsDelta / PointsShare / TargetCycle cell, by EpisodeId.
// iSh < 0 = the tab has no PointsShare column yet (ensureFeedHeader adds it).
function feedTabIndex(tab) {
  if (!tab || !tab.length) throw new Error(FEED_TAB + ' unreadable — refusing to backfill');
  const hdr = tab[0];
  const iEp = hdr.indexOf('EpisodeId'), iPt = hdr.indexOf('PointsDelta'), iSh = hdr.indexOf('PointsShare'), iT = hdr.indexOf('TargetCycle');
  if (iEp < 0 || iPt < 0) throw new Error(FEED_TAB + ' missing EpisodeId/PointsDelta — the header cell comes first (undockedShowGate ensureFeedHeader)');
  const cell = {}, share = {}, rowOf = {}, target = {};
  for (let r = 1; r < tab.length; r++) {
    const v = String(tab[r][iEp] == null ? '' : tab[r][iEp]).trim();
    if (!v) continue;
    rowOf[v] = r + 1;
    cell[v] = tab[r][iPt] === undefined ? '' : tab[r][iPt];
    share[v] = iSh < 0 || tab[r][iSh] === undefined ? '' : tab[r][iSh];
    const tv = iT >= 0 ? tab[r][iT] : '';
    if (tv !== '' && tv != null && Number.isFinite(Number(tv))) target[v] = Number(tv);
  }
  return { hdr: hdr, iPt: iPt, iSh: iSh, rowOf: rowOf, cell: cell, share: share, target: target };
}

// Pure: the tab cells a plan would write — PointsDelta where it differs, and
// PointsShare for nights that carry a share (K > 0). Only approved rows live on the tab.
function tabUpdatesFor(plan, t) {
  const out = [];
  plan.nights.forEach(function (n) {
    if (!(n.applied === 'yes' && n.episodeId && t.rowOf[n.episodeId])) return;
    if (!samePoints(t.cell[n.episodeId], n.fact.value)) {
      out.push({ episodeId: n.episodeId, col: 'PointsDelta', row: t.rowOf[n.episodeId], value: n.fact.value });
    }
    if (n.checkShare && !samePoints(t.share[n.episodeId], n.share)) {
      out.push({ episodeId: n.episodeId, col: 'PointsShare', row: t.rowOf[n.episodeId], value: n.share });
    }
  });
  return out;
}

function printPointsRescore(plan) {
  const byPop = {};
  plan.nights.forEach(function (n) {
    const b = byPop[n.popid] || (byPop[n.popid] = { holder: n.holder, nights: 0, points: 0, unknown: 0, changed: 0, names: [] });
    b.nights++;
    if (n.changed) b.changed++;
    if (n.fact.value == null) b.unknown++;
    else b.points += n.fact.value;
    (n.fact.earned || []).forEach(function (a) { b.names.push(a.name + ' ' + a.points); });
  });
  console.log('[rescore-points] ' + plan.scanned + ' archived night(s), ' + Object.keys(plan.accounts).length + ' account(s) read');
  Object.keys(byPop).sort(function (a, b) { return byPop[b].points - byPop[a].points; }).forEach(function (k) {
    const b = byPop[k];
    const total = (plan.accounts[plan.nights.find(function (n) { return n.popid === k; }).session] || {}).total;
    console.log('  ' + k + ' ' + (b.holder || '(blank)') + ' | ' + b.points + ' pts over ' + b.nights + ' night(s)'
      + ' (game total ' + total + ')' + (b.unknown ? ', ' + b.unknown + ' unknown' : '') + ', ' + b.changed + ' to write'
      + (b.names.length ? ' — ' + b.names.join(', ') : ''));
  });
  (plan.skipped || []).forEach(function (k) {
    console.log('  SKIPPED ' + k.session + ' — account record unusable, nights left as they are: ' + k.problems.join('; '));
  });
  if (plan.unplaced.length) {
    console.log('  NOT PLACED (earned outside every archived night of the pilot, grace included):');
    plan.unplaced.forEach(function (u) { console.log('    ' + u.session + ' ' + u.name + ' ' + u.points + ' @ ' + u.at); });
  }
  // pipeline.125 C5: with the game board on (K > 0), every night that changes,
  // one line each — the diff the back-score go is given on.
  const K = plan.opts && plan.opts.gameFrom;
  if (K > 0) {
    const rows = plan.nights.filter(function (n) { return n.changed || n.converted; })
      .sort(function (a, b) { return (a.target || 0) - (b.target || 0) || String(a.episodeId || a.file).localeCompare(String(b.episodeId || b.file)); });
    console.log('[rescore-points] game points from TargetCycle ' + K + (plan.opts.toGame ? ' (--to-game: every progress night converts)' : '') +
      ': ' + plan.nights.filter(function (n) { return n.converted; }).length + ' night(s) convert, ' + rows.length + ' night(s) change on disk');
    console.log('  EpisodeId | TargetCycle | pilot | PointsDelta old -> new | PointsShare | copies to write');
    rows.forEach(function (n) {
      const fmt = function (v) { return v === undefined ? '(none)' : v == null ? '(blank)' : String(v); };
      console.log('  ' + (n.episodeId || n.file) + ' | ' + (n.target == null ? '?' : n.target) + ' | ' + n.popid + ' ' + (n.holder || '(blank)') +
        ' | ' + fmt(n.before) + ' -> ' + fmt(n.fact.value) + ' | ' + (n.checkShare ? fmt(n.share) : '-') +
        ' | ' + (n.stale.join(',') || 'tab only'));
    });
  }
}

async function applyPointsRescore(plan) {
  require('../lib/env');
  const sheets = require('../lib/sheets');
  const report = { disk: 0, tab: 0, noFeedRow: [], mismatched: [] };
  const readTab = async function () { return feedTabIndex(await sheets.getSheetData(FEED_TAB)); };
  let t = await readTab();
  // pipeline.125 C5: a PointsShare write needs the column; the header cell comes
  // first (the gate's own widening path, read back), then the tab is read again.
  if (t.iSh < 0 && plan.nights.some(function (n) { return n.checkShare; })) {
    await require('./undockedShowGate').ensureFeedHeader(sheets, t.hdr); // lazy: the gate requires this file
    t = await readTab();
    if (t.iSh < 0) throw new Error(FEED_TAB + ' has no PointsShare column after the header write — refusing');
  }
  const ups = tabUpdatesFor(plan, t);
  const updates = ups.map(function (u) {
    const col = u.col === 'PointsShare' ? t.iSh : t.iPt;
    return { range: FEED_TAB + '!' + sheets.columnIndexToLetter(col) + u.row, values: [[u.value == null ? '' : u.value]] };
  });
  report.tab = ups.length;
  plan.nights.forEach(function (n) {
    if (n.applied === 'yes' && !(n.episodeId && t.rowOf[n.episodeId])) report.noFeedRow.push(n.episodeId || n.file);
  });
  if (updates.length) await sheets.batchUpdate(updates);
  plan.nights.filter(function (n) { return n.changed; }).forEach(function (n) {
    if (n.stale.indexOf('archive') >= 0 || n.stale.indexOf('archive-share') >= 0) {
      const staged = JSON.parse(fs.readFileSync(n.stagedPath, 'utf8'));
      // The share is set once, from the progress fact the night was scored on —
      // never overwritten, so a second run cannot copy game points into it.
      if (n.shareFact && !staged.facts.points_share) staged.facts.points_share = Object.assign({}, n.shareFact);
      if (n.stale.indexOf('archive') >= 0) staged.facts.points_delta = Object.assign({}, n.fact, { rescoredAt: new Date().toISOString() });
      fs.writeFileSync(n.stagedPath, JSON.stringify(staged, null, 2) + '\n');
    }
    if (n.stale.indexOf('intake') >= 0) {
      const row = JSON.parse(fs.readFileSync(n.intakePath, 'utf8'));
      row.PointsDelta = n.fact.value;
      if (row.FeedEvent) row.FeedEvent.PointsDelta = n.fact.value;
      if (n.checkShare) {
        row.PointsShare = n.share;
        if (row.FeedEvent) row.FeedEvent.PointsShare = n.share;
      }
      fs.writeFileSync(n.intakePath, JSON.stringify(row, null, 2) + '\n');
    }
    if (n.stale.indexOf('pack') >= 0) {
      const fp = path.join(FEED_DIR, 'c' + n.cycle + '.json');
      const pack = JSON.parse(fs.readFileSync(fp, 'utf8'));
      (pack.events || []).forEach(function (e) {
        if (e.EpisodeId !== n.episodeId) return;
        e.PointsDelta = n.fact.value;
        if (n.checkShare) e.PointsShare = n.share;
      });
      fs.writeFileSync(fp, JSON.stringify(pack, null, 2) + '\n');
    }
    report.disk++;
  });
  // Read every copy back: a fresh plan from disk must find nothing stale, and
  // the re-read tab must hold the derived value on every approved row.
  const again = planPointsRescore(plan.accounts, archivedNights(), plan.opts);
  const t2 = await readTab();
  const tabLeft = {};
  tabUpdatesFor(again, t2).forEach(function (u) { tabLeft[u.episodeId] = true; });
  // re-review F1: a copy that should exist and does not is a mismatch too — the
  // back-score cannot create it, so it must not report "every copy agrees".
  again.nights.forEach(function (n) {
    const where = n.stale.slice();
    if (n.episodeId && tabLeft[n.episodeId]) where.push('tab');
    if (!n.intakePath) where.push('no intake row');
    if (n.applied === 'yes' && !(n.episodeId && t2.rowOf[n.episodeId])) where.push('approved, no tab row');
    if (n.applied === 'yes' && !n.packEvent) where.push('approved, no feed-pack event');
    if (where.length) report.mismatched.push((n.episodeId || n.file) + ' [' + where.join(',') + ']');
  });
  return report;
}

// recentDays: only pilots with a night started within that many days (the
// daily settle) — then ALL archived nights of those pilots are checked, since a
// late unlock can belong to any of them; null = every pilot ever archived (the
// one-time back-score).
async function readAccounts(nights, recentDays) {
  const cutoff = recentDays ? Date.now() - recentDays * 86400000 : -Infinity;
  const sessions = [];
  nights.forEach(function (n) {
    const s = n.staged.session;
    if (s && sessions.indexOf(s) < 0 && Date.parse(n.staged.window.startedAt) >= cutoff) sessions.push(s);
  });
  const accounts = {};
  for (let i = 0; i < sessions.length; i++) {
    try { accounts[sessions[i]] = await fetchAchievements(sessions[i]); }
    catch (e) { console.error('[rescore-points] ' + sessions[i] + ': ' + (e.message || e) + ' — not re-scored'); }
    // 60 req/min per IP across the fleet; 3 calls per account
    await new Promise(function (r) { setTimeout(r, 4000); });
  }
  return accounts;
}

function summarize(staged) {
  const f = staged.facts;
  return staged.episode_id
    + ' ' + staged.popid
    + ' mining=' + f.event_counts.value.mining
    + ' trading=' + f.event_counts.value.trading
    + ' combat=' + f.event_counts.value.combat
    + ' nav=' + f.event_counts.value.navigation
    + ' session=' + f.event_counts.value.session
    + ' credits=' + f.credits_delta.value
    + ' captains=' + staged.captains_log.windowed;
}

module.exports = {
  V, CATEGORIES,
  loadEpisode, popidFromSession, inWindow, filterWindow,
  deriveCredits, deriveSystems, deriveCombat, deriveCargo, deriveMishaps, derivePoints,
  accountFrom, progressPoints, planPointsRescore, feedTabIndex, tabUpdatesFor,
  assemble, assertSplit, slimEntry,
  creditDeltaForEntry, entriesOf, planRescore, applyRescore,
};

if (require.main === module) {
  const argv = process.argv.slice(2);
  let paths = [];
  let holder = null;
  let rescore = false, rescorePoints = false, apply = false, recentDays = null;
  let gamePoints = false, toGame = false, gameFrom = null; // pipeline.125 C5
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--episode') paths.push(argv[++i]);
    else if (argv[i] === '--holder') holder = argv[++i];
    else if (argv[i] === '--all-three') paths = paths.concat(threeEpisodePaths());
    else if (argv[i] === '--rescore-archive') rescore = true;
    else if (argv[i] === '--rescore-points') rescorePoints = true;
    else if (argv[i] === '--snapshot-progress') {
      const session = argv[++i];
      snapshotProgress(session).then(function (o) {
        const shown = Object.keys(o.account.progress).length;
        console.log('[progress] ' + session + ' meters read before the flight (' + shown + ' achievements, ' + o.account.total + ' pts held) at ' + o.takenAt);
        process.exit(0);
      }).catch(function (e) { console.error('[progress] ' + session + ': ' + (e.message || e)); process.exit(1); });
      return;
    }
    else if (argv[i] === '--recent') {
      // codex research.31 F8: a bad bound must not silently widen to every pilot
      recentDays = Number(argv[++i]);
      if (!(Number.isFinite(recentDays) && recentDays > 0)) {
        console.error('--recent needs a positive number of days, got ' + JSON.stringify(argv[i]));
        process.exit(2);
      }
    }
    else if (argv[i] === '--apply') apply = true;
    // pipeline.125 C5: --game-points (with --episode) scores the night on game
    // points; --to-game (with --rescore-points) back-scores every progress night;
    // --game-from N sets K for this run (else World_Config undockedGamePointsFrom).
    else if (argv[i] === '--game-points') gamePoints = true;
    else if (argv[i] === '--to-game') toGame = true;
    else if (argv[i] === '--game-from') {
      gameFrom = Number(argv[++i]);
      if (!(Number.isInteger(gameFrom) && gameFrom >= 0)) {
        console.error('--game-from needs a whole TargetCycle (0 = off), got ' + JSON.stringify(argv[i]));
        process.exit(2);
      }
    }
    else {
      console.error('unknown arg ' + argv[i]);
      process.exit(2);
    }
  }
  if (rescorePoints) {
    const nights = archivedNights();
    console.log('[rescore-points] scope: ' + (recentDays
      ? 'pilots with a night in the last ' + recentDays + ' day(s), every archived night of each'
      : 'every archived pilot, every night'));
    // pipeline.125 C5: K from --game-from, else the dial. K > 0 needs each
    // night's TargetCycle, read off the tab here (a read; the dry run writes nothing).
    const opts = { gameFrom: 0, toGame: toGame };
    (async function () {
      if (gameFrom != null) opts.gameFrom = gameFrom;
      else opts.gameFrom = (await require('./undockedDials').read({ log: function (m) { console.log('[rescore-points] dials: ' + m); } })).undockedGamePointsFrom;
      if (toGame && !(opts.gameFrom > 0)) throw new Error('--to-game needs K > 0 (World_Config undockedGamePointsFrom or --game-from N)');
      let tabIdx = null;
      if (opts.gameFrom > 0) {
        require('../lib/env');
        tabIdx = feedTabIndex(await require('../lib/sheets').getSheetData(FEED_TAB));
        opts.targetOf = function (ep) { return tabIdx.target[ep]; };
      }
      return readAccounts(nights, recentDays).then(function (accounts) { return { accounts: accounts, tabIdx: tabIdx }; });
    })().then(function (r) {
      const accounts = r.accounts;
      const plan = planPointsRescore(accounts, nights, opts);
      printPointsRescore(plan);
      if (r.tabIdx) {
        const ups = tabUpdatesFor(plan, r.tabIdx);
        console.log('[rescore-points] tab cells to write: ' + ups.filter(function (u) { return u.col === 'PointsDelta'; }).length + ' PointsDelta + ' +
          ups.filter(function (u) { return u.col === 'PointsShare'; }).length + ' PointsShare' +
          (r.tabIdx.iSh < 0 && plan.nights.some(function (n) { return n.checkShare; }) ? ' + 1 header cell (PointsShare column)' : ''));
      }
      if (!apply) { console.log('[rescore-points] dry-run — no write (add --apply)'); return; }
      return applyPointsRescore(plan).then(function (rep) {
        console.log('[rescore-points] wrote ' + rep.disk + ' archive/intake/feed set(s), ' + rep.tab + ' tab cell(s)'
          + (rep.noFeedRow.length ? '; approved but not on the tab: ' + rep.noFeedRow.join(', ') : ''));
        if (rep.mismatched.length) {
          console.error('[rescore-points] READBACK MISMATCH (re-run --apply to finish): ' + rep.mismatched.join(', '));
          process.exit(1);
        }
        console.log('[rescore-points] read back: every copy agrees');
        console.log('[rescore-points] next: node scripts/undockedStandings.js');
      });
    }).catch(function (err) { console.error(err.message || err); process.exit(1); });
    return;
  }
  if (rescore) {
    const plan = planRescore();
    printRescore(plan);
    if (!apply) { console.log('[rescore] dry-run — no write (add --apply)'); process.exit(0); }
    applyRescore(plan).then(function (rep) {
      console.log('[rescore] wrote ' + rep.disk + ' archive/intake/feed set(s), ' + rep.tab + ' tab row(s)'
        + (rep.noFeedRow.length ? '; approved but not on the tab: ' + rep.noFeedRow.join(', ') : ''));
      console.log('[rescore] next: node scripts/undockedStandings.js  (full recompute from the tab)');
    }).catch(function (err) { console.error(err.message || err); process.exit(1); });
    return;
  }
  if (holder && paths.length !== 1) {
    console.error('--holder applies to exactly one --episode');
    process.exit(2);
  }
  if (!paths.length) {
    console.error('usage: --episode <json> | --all-three');
    process.exit(2);
  }
  (async function () {
    for (let i = 0; i < paths.length; i++) {
      const staged = await adaptEpisode(paths[i], holder, { gamePoints: gamePoints });
      const out = writeStaged(staged);
      console.log(summarize(staged));
      console.log('  wrote ' + path.relative(ROOT, out));
    }
  })().catch(function (err) {
    console.error(err.message || err);
    process.exit(1);
  });
}
