#!/usr/bin/env node
/**
 * sportsSubstrate.js — shared sports feed parse + name resolution (pipeline.52 Task 3)
 *
 * Consumed by:
 *   buildPSlayerSlice  (fan heat scoring — private)
 *   buildAnthonySlice  (analytic board scoring)
 *   buildHalSlice      (historian overlay — future)
 *
 * Disk-first. No Sheets. Never invents roster moves or x-stats.
 *
 *   const sports = require('./sportsSubstrate');
 *   const rows = sports.loadSportsRows(102);
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');

function loadJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; }
}
function loadText(p) {
  try { return fs.readFileSync(p, 'utf8'); } catch (_) { return null; }
}

function extractSection(md, heading) {
  if (!md) return null;
  const re = new RegExp('^##\\s+' + heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*$', 'mi');
  const m = md.match(re);
  if (!m) return null;
  const start = m.index + m[0].length;
  const rest = md.slice(start);
  const next = rest.search(/^##\s+/m);
  return (next < 0 ? rest : rest.slice(0, next)).trim();
}

/**
 * Parse world_summary ## Sports into structured feed rows.
 * Shape from buildWorldSummary emitSports.
 */
function parseSportsSection(md, focusCycle) {
  const sec = extractSection(md, 'Sports') ||
    extractSection(md, 'Sports (literal `Oakland_Sports_Feed.StoryAngle` column per row — current cycle + 2 prior)');
  let body = sec;
  if (!body && md) {
    const m = md.match(/^##\s+Sports[^\n]*$/mi);
    if (m) {
      const start = m.index + m[0].length;
      const rest = md.slice(start);
      const next = rest.search(/^##\s+/m);
      body = (next < 0 ? rest : rest.slice(0, next)).trim();
    }
  }
  if (!body) return [];

  const rows = [];
  let curCycle = null;
  const cycleHead = /^###\s+C(\d+)\b/i;
  // world_summary emitSports: `**header:**` (colon inside bold marks)
  const entryHead = /^-\s+\*\*(.+?)\*\*\s*(.*)$/;

  const lines = body.split('\n');
  let cur = null;

  function flush() {
    if (cur) {
      rows.push(cur);
      cur = null;
    }
  }

  for (const raw of lines) {
    const line = raw.trimEnd();
    const ch = line.match(cycleHead);
    if (ch) {
      flush();
      curCycle = Number(ch[1]);
      continue;
    }
    const eh = line.match(entryHead);
    if (eh) {
      flush();
      const header = eh[1].trim().replace(/:\s*$/, '');
      const names = (eh[2] || '').trim();
      const hm = header.match(/^(.+?)\s*[—–-]\s*(.+?)(?:\s*\(([^)]+)\))?$/);
      const team = hm ? hm[1].trim() : header;
      const eventKind = hm ? hm[2].trim() : '';
      const seasonType = hm && hm[3] ? hm[3].trim() : '';
      cur = {
        cycle: curCycle,
        team,
        eventKind,
        seasonType,
        namesUsed: names,
        storyAngle: '',
        notes: '',
        stats: '',
        record: '',
        streak: '',
        mood: '',
        fanSentiment: '',
        neighborhood: '',
        rawHeader: header
      };
      continue;
    }
    if (!cur) continue;
    const sa = line.match(/^\s*-\s*StoryAngle:\s*(.*)$/i);
    if (sa) { cur.storyAngle = sa[1].trim(); continue; }
    const no = line.match(/^\s*-\s*Notes:\s*(.*)$/i);
    if (no) { cur.notes = no[1].trim(); continue; }
    const st = line.match(/^\s*-\s*Stats:\s*(.*)$/i);
    if (st) { cur.stats = st[1].trim(); continue; }
    const meta = line.match(
      /^\s*-\s*Record\s+([^,]*),\s*Streak\s+([^,]*),\s*Mood\s+([^,]*),\s*FanSentiment\s+([^,]*),\s*Neighborhood\s+(.*)$/i
    );
    if (meta) {
      cur.record = meta[1].trim();
      cur.streak = meta[2].trim();
      cur.mood = meta[3].trim();
      cur.fanSentiment = meta[4].trim();
      cur.neighborhood = meta[5].trim();
      continue;
    }
    if (line.startsWith('  ') && cur.notes && !line.trim().startsWith('-')) {
      cur.notes += ' ' + line.trim();
    }
  }
  flush();

  if (focusCycle != null) {
    return rows.filter(r => r.cycle != null);
  }
  return rows;
}

function loadLedgerNameIndex(root) {
  const byName = new Map();
  const byPop = new Map();
  const p = path.join(root || ROOT, 'output', 'simulation_ledger_snapshot.jsonl');
  try {
    for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
      if (!line) continue;
      let r;
      try { r = JSON.parse(line); } catch (_) { continue; }
      if (r.POPID) byPop.set(r.POPID, r);
      const name = String(r.Name || '').replace(/\s+/g, ' ').trim();
      if (name) byName.set(name.toLowerCase(), r);
    }
  } catch (_) { /* optional */ }
  return { byName, byPop };
}

/** Common sports name aliases that appear misspelled on the feed */
const NAME_ALIASES = {
  'isely kelley': 'Isley Kelley',
  'isely kelly': 'Isley Kelley',
  'isley kelly': 'Isley Kelley',
  'ernesto quitero': 'Ernesto Quintero',
  'eric tavares': 'Eric Taveras',
  'pabla almanzar': 'Pablo Almanzar',
  'pablos almanzar': 'Pablo Almanzar',
  'vinne keane': 'Vinnie Keane',
  'draymond greed': 'Draymond Green'
};

const NON_NAME_FIRST = new Set([
  'the', 'this', 'that', 'with', 'word', 'granted', 'trading', 'having', 'after',
  'before', 'when', 'while', 'from', 'into', 'over', 'under', 'about', 'since',
  'storyangle', 'notes', 'stats', 'record', 'oakland', 'athletics', 'bay',
  'veteran', 'late', 'early', 'some', 'many', 'most', 'and', 'but', 'for'
]);

const NON_PLAYER_PHRASES = new Set([
  'no no'
]);

function extractPlayerNames(text) {
  if (!text) return [];
  const out = [];
  const re = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+){1,2})\b/g;
  let m;
  while ((m = re.exec(text))) {
    let n = m[1].replace(/\s+/g, ' ').trim();
    n = n.replace(/[.,;:]+$/, '');
    if (n.length < 5 || n.length > 36) continue;
    const parts = n.split(/\s+/);
    if (parts.some(p => p.length < 2)) continue;
    const first = parts[0].toLowerCase();
    if (NON_NAME_FIRST.has(first)) continue;
    if (NON_PLAYER_PHRASES.has(n.toLowerCase())) continue;
    const last = parts[parts.length - 1].toLowerCase();
    if (['the', 'a', 'an', 'and', 'of', 'for', 'to', 'in', 'on', 'as', 'at', 'by', 'or'].includes(last)) continue;
    if (/^(Oakland|Bay Tribune|World Series|All Star|Summer League)/i.test(n)) continue;
    out.push(n);
  }
  return [...new Set(out)];
}

const SPORTS_ROLE = /A's|Athletics|Pitcher|Baseman|Fielder|Catcher|Shortstop|Basketball|Oaks|Manager|General Manager/i;
function resolveProseName(name, ledger) {
  const raw = String(name || '').replace(/\s+/g, ' ').trim();
  const canon = NAME_ALIASES[raw.toLowerCase()] || raw;
  let row = ledger.byName.get(canon.toLowerCase());
  // A title the extractor swept in ("Manager Deacon Seymour"): the last two words, exact.
  if (!row && canon.split(' ').length === 3) row = ledger.byName.get(canon.toLowerCase().split(' ').slice(1).join(' '));
  if (!row) {
    const parts = canon.toLowerCase().split(' ');
    const first = parts[0], last = parts[parts.length - 1];
    const same = [...ledger.byName.entries()].filter(([n, r]) => {
      const np = n.split(' ');
      return np.length >= 2 && np[np.length - 1] === last && SPORTS_ROLE.test(String(r.RoleType || ''));
    });
    if (same.length === 1 && first.length >= 3 && same[0][0].slice(0, 3) === first.slice(0, 3)) row = same[0][1];
  }
  return {
    name: row ? String(row.Name).replace(/\s+/g, ' ').trim() : canon,
    popid: row ? row.POPID : null,
    role: row ? (row.RoleType || null) : null,
    neighborhood: row ? (row.Neighborhood || null) : null
  };
}

function resolvePlayer(name, ledger) {
  const raw = String(name || '').replace(/\s+/g, ' ').trim();
  const key = raw.toLowerCase();
  const canon = NAME_ALIASES[key] || raw;
  let row = ledger.byName.get(canon.toLowerCase());
  if (!row) {
    const last = canon.split(/\s+/).pop().toLowerCase();
    for (const [n, r] of ledger.byName) {
      if (n.endsWith(' ' + last) || n === last) {
        const role = String(r.RoleType || '');
        if (/A's|Athletics|Pitcher|Baseman|Fielder|Catcher|Shortstop|Journalist|Fan Columnist|Basketball|Oaks/i.test(
          role + ' ' + String(r.Name || '')
        )) {
          row = r;
          break;
        }
      }
    }
  }
  return {
    name: row ? String(row.Name).replace(/\s+/g, ' ').trim() : canon,
    popid: row ? row.POPID : null,
    role: row ? (row.RoleType || null) : null,
    neighborhood: row ? (row.Neighborhood || null) : null
  };
}

/**
 * Pull real number tokens from feed Stats/Notes only — never invent.
 */
function extractFoilNumber(stats, notes) {
  const blob = [stats, notes].filter(Boolean).join(' | ');
  if (!blob || blob === '-') return null;
  const patterns = [
    /(\d+\.\d+\s*war)/i,
    /(\.\d{3}\s*avg)/i,
    /(\d+\.\d{2}\s*era)/i,
    /(\d+\s*ip)/i,
    /(\d+-\d+\s*(?:w-l|record)?)/i,
    /(\d+\s*hr)/i,
    /(\d+\s*rbi)/i,
    /(\d+\s*sb)/i,
    /(\d+\s*stl)/i,
    /(\$\d+M)/i,
    /(\d+-year\s*\$?\d*M?)/i
  ];
  for (const re of patterns) {
    const m = blob.match(re);
    if (m) return m[1].replace(/\s+/g, ' ').trim();
  }
  const loose = blob.match(/[A-Za-z][^,]{0,40}?\d[\d./-]*/);
  return loose ? loose[0].slice(0, 60).trim() : null;
}

/** Split feed Stats field into discrete line tokens (feed only). */
function parseStatsLine(stats) {
  if (!stats || stats === '-' || stats === '—') return [];
  const raw = String(stats).trim();
  // Feed rows do not consistently place a comma before the next player. Find
  // each capitalized name that is immediately followed by a numeric stat line
  // so "...10Ks Vinnie Keane 2-3" remains two attributed lines.
  const nameRe = /\b([A-Z][A-Za-z'-]+(?:\s+[A-Z][A-Za-z'-]+){1,2})\s*,?\s*(?=[.$\d])/g;
  const starts = [];
  let match;
  while ((match = nameRe.exec(raw))) {
    starts.push({ index: match.index, end: nameRe.lastIndex, name: match[1].trim() });
  }

  if (starts.length) {
    const out = [];
    const prefix = raw.slice(0, starts[0].index).replace(/[\s,]+$/, '').trim();
    if (prefix) out.push({ name: null, line: prefix, raw: prefix });
    for (let i = 0; i < starts.length; i++) {
      const start = starts[i];
      const end = i + 1 < starts.length ? starts[i + 1].index : raw.length;
      const line = raw.slice(start.end, end)
        .replace(/^[\s,]+|[\s,]+$/g, '')
        .replace(/\s+,/g, ',')
        .trim();
      if (!line) continue;
      out.push({
        name: start.name,
        line,
        raw: raw.slice(start.index, end).replace(/[\s,]+$/g, '').trim()
      });
    }
    return out;
  }

  const chunks = raw.split(/,\s*(?=[A-Z])/);
  const out = [];
  for (const chunk of chunks) {
    const c = chunk.trim();
    if (!c) continue;
    const nameM = c.match(/^([A-Z][a-z]+(?:\s+[A-Z][a-z'-]+)+)\s+(.+)$/);
    if (nameM) {
      out.push({ name: nameM[1].trim(), line: nameM[2].trim(), raw: c });
    } else {
      out.push({ name: null, line: c, raw: c });
    }
  }
  return out;
}

function hasUsableStats(row) {
  const s = String(row.stats || '').trim();
  return !!(s && s !== '-' && s !== '—' && /\d/.test(s));
}

/**
 * Soft beat-deck read for the sports seats. The substrate's spine stays the
 * world summary; the dump is OPTIONAL here — an absent or stale dump yields
 * empty decks, never a throw (the five sports builders predate the beat-dump
 * fail-loud pattern).
 */
function loadBeatDecks(root, cycle) {
  const dir = path.join(root || ROOT, 'output', 'beats');
  const meta = loadJson(path.join(dir, 'meta.json'));
  if (!meta || Number(meta.cycle) !== Number(cycle)) return { ok: false, hooks: [], seeds: [] };
  const readTab = t => {
    try {
      return fs.readFileSync(path.join(dir, t + '.jsonl'), 'utf8').split('\n').filter(Boolean).map(JSON.parse);
    } catch (_) { return []; }
  };
  return { ok: true, hooks: readTab('Story_Hook_Deck'), seeds: readTab('Story_Seed_Deck') };
}

/**
 * This cycle's SPORTS hooks for a journalist. Name match first; with
 * `unnamed: true`, also SPORTS-domain rows carrying no journalist (the signal
 * map's sports seat is the catch-all — the theme scorer otherwise gives every
 * sports hook to the same name).
 */
function sportsHooks(decks, cycle, journalistName, opts) {
  if (!decks || !decks.ok) return [];
  const seen = new Set();
  const named = [];
  const unnamed = [];
  for (const r of decks.hooks) {
    if (Number(r.Cycle) !== Number(cycle)) continue;
    if (String(r.Domain || '').toUpperCase() !== 'SPORTS') continue;
    const text = String(r.HookText || '').trim();
    if (!text || seen.has(text)) continue;
    const who = String(r.SuggestedJournalist || '').trim();
    const h = { text, angle: String(r.SuggestedAngle || '').trim() || null, hood: r.Neighborhood || null };
    if (who && who.toLowerCase() === String(journalistName).toLowerCase()) { seen.add(text); named.push(h); }
    else if (!who) { seen.add(text); unnamed.push(h); }
  }
  return named.concat(opts && opts.unnamed ? unnamed : []);
}

/** This cycle's sports-desk seeds addressed to a journalist (the engine's usage rotation spreads names). */
function sportsSeeds(decks, cycle, journalistName) {
  if (!decks || !decks.ok) return [];
  return decks.seeds
    .filter(r => Number(r.Cycle) === Number(cycle) && /^sports$/i.test(String(r.Desk || '')) &&
      String(r.SuggestedJournalist || '').trim().toLowerCase() === String(journalistName).toLowerCase())
    .map(r => ({
      seedId: r.SeedID || null, hood: r.Neighborhood || null,
      citizens: String(r.Citizens || '').split(';').map(t => t.trim()).filter(Boolean),
      businesses: String(r.Businesses || '').split(';').map(t => t.trim()).filter(Boolean),
      angle: String(r.SuggestedAngle || '').trim() || null
    }));
}

/** Raw feed rows from a dumped sports feed tab (Oakland_Sports_Feed / Chicago_Sports_Feed), current cycle + 2 prior. Soft — empty array on any absence. */
function loadRawFeedRows(root, tab, cycle) {
  const p = path.join(root || ROOT, 'output', 'beats', tab + '.jsonl');
  let rows;
  try {
    rows = fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
  } catch (_) { return []; }
  const cyc = Number(cycle);
  return rows.filter(r => {
    const c = Number(r.Cycle);
    return Number.isFinite(c) && c <= cyc && c >= cyc - 2;
  });
}

// Which sports writers received each feed row (Mike-asked 2026-09-19: "I don't
// spend an hour entering those rows for them to be window dressing"). Matches
// each current-Cycle row's StoryAngle / Notes opening against every file a
// writer is handed — their slice and their packet — plus the shared world
// summary and sports desk packet. A row no writer received is STRANDED.
// Substring evidence only; no LLM. Written by the angle wake, cumulative
// through the week (each writer's files appear on their grid day).
// pipeline.111 (agy 2026-11-25 Talia #3): the seat-file records (*_record_slice) beside the old slices
const DELIVERY_WRITERS = Object.freeze({
  'Anthony Raines': ['slices/c{N}/anthony.md', 'cron-compare/anthony_slice_c{N}.json', 'cron-compare/anthony_record_slice_c{N}.json', 'cron-compare/sports_c{N}_anthony-raines_packet-v2_packet.json'],
  'Hal Richmond': ['slices/c{N}/hal.md', 'cron-compare/hal_slice_c{N}.json', 'cron-compare/sports_c{N}_hal-richmond_packet-v2_packet.json'],
  'P Slayer': ['slices/c{N}/p-slayer.md', 'cron-compare/pslayer_slice_c{N}.json', 'cron-compare/pslayer_record_slice_c{N}.json', 'cron-compare/sports_c{N}_p-slayer_packet-v2_packet.json'],
  'Simon Leary': ['slices/c{N}/simon-leary.md', 'cron-compare/simon_slice_c{N}.json', 'cron-compare/simon_record_slice_c{N}.json', 'cron-compare/sports_c{N}_simon-leary_packet-v2_packet.json'],
  'Tanya Cruz': ['cron-compare/tanya_slice_c{N}.json', 'cron-compare/sports_c{N}_tanya-cruz_packet-v2_packet.json'],
  'Selena Grant': ['slices/c{N}/selena-grant.md', 'cron-compare/oaks_beat_slice_c{N}.json', 'cron-compare/selena_record_slice_c{N}.json', 'cron-compare/sports_c{N}_selena-grant_packet-v2_packet.json'],
  'Talia Finch': ['slices/c{N}/talia-finch.md', 'cron-compare/oaks_ground_slice_c{N}.json', 'cron-compare/talia_record_slice_c{N}.json', 'cron-compare/sports_c{N}_talia-finch_packet-v2_packet.json'],
});
const DELIVERY_SHARED = Object.freeze({
  'world summary': ['world_summary_c{N}.md'],
  'sports desk packet': ['desk-packets/sports_c{N}.json', 'desk-packets/sports_summary_c{N}.json'],
});

function deliveryText_(file) {
  const raw = loadText(file);
  if (!raw) return '';
  let text = raw;
  if (/\.json$/.test(file)) {
    // JSON escapes quotes and newlines — match against the decoded strings.
    try {
      const parts = [];
      (function walk(v) {
        if (typeof v === 'string') parts.push(v);
        else if (v && typeof v === 'object') Object.keys(v).forEach(k => walk(v[k]));
      })(JSON.parse(raw));
      text = parts.join('\n');
    } catch (_) { /* keep raw */ }
  }
  return text.replace(/\s+/g, ' ');
}

function feedRowDelivery(cycle, opts) {
  const o = opts || {};
  const root = o.root || ROOT;
  const cyc = Number(cycle);
  const out = path.join(root, 'output');
  const read = (list) => list.map(t => deliveryText_(path.join(out, t.replace(/\{N\}/g, String(cyc))))).join(' ');
  const writers = {};
  Object.keys(DELIVERY_WRITERS).forEach(name => { writers[name] = read(DELIVERY_WRITERS[name]); });
  const shared = {};
  Object.keys(DELIVERY_SHARED).forEach(name => { shared[name] = read(DELIVERY_SHARED[name]); });
  const probe = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 38);
  const rows = loadRawFeedRows(root, 'Oakland_Sports_Feed', cyc).filter(r => Number(r.Cycle) === cyc);
  const report = rows.map((r, i) => {
    const probes = [probe(r.StoryAngle), probe(r.Notes)].filter(p => p.length > 12);
    const hit = (text) => probes.some(p => text.indexOf(p) >= 0);
    const reached = Object.keys(writers).filter(n => writers[n] && hit(writers[n]));
    return {
      n: i + 1,
      team: String(r.TeamsUsed || ''),
      eventType: String(r.EventType || ''),
      eventTrigger: String(r.EventTrigger || ''),
      snippet: probe(r.StoryAngle || r.Notes),
      writers: reached,
      shared: Object.keys(shared).filter(n => shared[n] && hit(shared[n])),
      stranded: probes.length > 0 && reached.length === 0,
      unprobeable: probes.length === 0,
    };
  });
  return {
    cycle: cyc,
    writersWithFiles: Object.keys(writers).filter(n => writers[n]),
    rows: report,
    stranded: report.filter(r => r.stranded).length,
  };
}

/**
 * Load sports feed rows for a cycle: world_summary first, desk_signal sports fallback.
 */
function loadSportsRows(cycle, opts) {
  const o = opts || {};
  const root = o.root || ROOT;
  const cyc = Number(cycle);
  const summary = o.summaryMd != null
    ? o.summaryMd
    : loadText(path.join(root, 'output', 'world_summary_c' + cyc + '.md'));
  const signal = o.signal != null
    ? o.signal
    : loadJson(path.join(root, 'output', 'desk_signal_c' + cyc + '.json'));

  let rows = parseSportsSection(summary, cyc);
  if (!rows.length && signal && signal.lanes && signal.lanes.sports) {
    rows = (signal.lanes.sports || []).filter(e => e.kind === 'feed' || !e.kind).map((e, i) => ({
      cycle: cyc,
      team: /oaks/i.test(e.label || '') ? 'Oaks' : "A's",
      eventKind: (e.label || '').split('|')[1] || 'feed',
      seasonType: '',
      namesUsed: e.label || '',
      storyAngle: e.label || '',
      notes: '',
      stats: '',
      record: '',
      streak: '',
      mood: '',
      fanSentiment: '',
      neighborhood: e.hood || '',
      rawHeader: e.label || ('signal-' + i),
      ref: e.ref || null
    }));
  }
  return rows;
}

/**
 * Resolve feed name pool → player objects with optional ledger POPID/RoleType.
 */
function resolveFeedPlayers(row, ledger, limit, opts) {
  const o = opts || {};
  const explicitNames = extractPlayerNames(row.namesUsed);
  const fallbackNames = [
    ...extractPlayerNames(row.storyAngle),
    ...extractPlayerNames(row.notes || '')
  ];
  // NamesUsed is the feed's explicit subject field. When present, do not let
  // prose fragments or alternate spellings become additional people.
  // pipeline.75 (builder 2026-10-14, "give Tanya names used") — opts.proseUnion takes
  // NamesUsed ∪ StoryAngle ∪ the full Notes; a prose-only name joins ONLY when it
  // resolves on the ledger, so a fragment ("Jake London Square") never becomes a person.
  const explicitSet = new Set(explicitNames.map(n => n.toLowerCase()));
  const namePool = (o.proseUnion ? explicitNames.concat(fallbackNames)
    : (explicitNames.length ? explicitNames : fallbackNames))
    .filter((n, i, a) => a.findIndex(x => x.toLowerCase() === n.toLowerCase()) === i);

  const players = [];
  const seenPop = new Set();
  const led = ledger || { byName: new Map(), byPop: new Map() };
  for (const n of namePool) {
    const proseOnly = o.proseUnion && !explicitSet.has(n.toLowerCase());
    // codex pipeline.75 #1: a prose-only name never takes resolvePlayer's first-surname
    // fallback (it put "Jake London Square" on a pitcher named Square). Exact or alias, or one
    // unambiguous sports-role surname whose first name shares its first three letters
    // ("Ernestor Quintero" → Ernesto Quintero). Otherwise it stays out, NamesUsed or not.
    const p = proseOnly ? resolveProseName(n, led) : resolvePlayer(n, led);
    if (proseOnly && !p.popid) continue;
    if (p.popid && seenPop.has(p.popid)) continue;
    if (p.popid) seenPop.add(p.popid);
    players.push({
      name: p.name,
      popid: p.popid,
      role: p.role,
      neighborhood: p.neighborhood,
      why: 'feed-names'
    });
    if (players.length >= (limit || 10)) break;
  }
  return players;
}

// engine.298 — a feed row's Record means what its SeasonType says it means, as of
// its own cycle: a playoffs row's record is the series, a championship row's is
// the postseason, a preseason row's is the preseason, and a row from an earlier
// cycle is past, not this week's. C111: the World Series row (C110, 4-1, W3)
// reached Simon Leary as "The A's record is 4-1." and printed as a "4-1 start"
// in the off-season. The world summary's line was literal and stays as it is.
function feedWhen(row, cycle) {
  const ago = Number(cycle) - Number(row && row.cycle);
  if (row == null || row.cycle == null || !Number.isFinite(ago) || ago <= 0) return '';
  return ago === 1 ? 'Last week' : ago === 2 ? 'Two weeks ago' : ago + ' weeks ago';
}

function recordSentence(row, cycle) {
  if (!row || !/\d/.test(String(row.record || ''))) return null;
  const season = String(row.seasonType || '').toLowerCase();
  const scope = /playoff|post-?season/.test(season) ? 'playoff series'
    : /championship/.test(season) ? 'postseason record'
      : /pre-?season|spring/.test(season) ? 'preseason record' : 'record';
  const when = feedWhen(row, cycle);
  if (when) return when + ' the ' + row.team + ' ' + scope + ' stood at ' + row.record + '.';
  return 'The ' + row.team + ' ' + scope + (scope === 'playoff series' ? ' stands at ' : ' is ') + row.record + '.';
}

function streakSentence(row, cycle) {
  const m = String((row && row.streak) || '').match(/^W(\d+)$/i);
  if (!m) return null;
  const when = feedWhen(row, cycle);
  return when ? when + ' the ' + row.team + ' had won ' + m[1] + ' straight.'
    : 'The ' + row.team + ' have won ' + m[1] + ' straight.';
}

function buildFeedAnchorFacts(row, cycle) {
  const facts = [];
  if (row.storyAngle) facts.push('StoryAngle (feed): ' + row.storyAngle);
  if (row.record && /\d/.test(row.record)) {
    facts.push('Team record (feed): ' + row.record + (row.streak ? ' · streak ' + row.streak : ''));
  }
  if (hasUsableStats(row)) facts.push('Stats (feed): ' + String(row.stats));
  if (row.eventKind) {
    facts.push('Event: ' + row.team + ' — ' + row.eventKind +
      (row.seasonType ? ' (' + row.seasonType + ')' : ''));
  }
  if (row.namesUsed) facts.push('NamesUsed: ' + row.namesUsed);
  if (row.fanSentiment) {
    facts.push('FanSentiment: ' + row.fanSentiment + (row.mood ? ' · Mood: ' + row.mood : ''));
  }
  if (row.neighborhood) facts.push('HomeNeighborhood (feed): ' + row.neighborhood);
  facts.push('Cycle: C' + (row.cycle != null ? row.cycle : cycle));
  return facts.slice(0, 8);
}

// ---------------------------------------------------------------------------
// TrueSource dossier — disk mirror written by ingestPlayerTrueSource.js
// ---------------------------------------------------------------------------

/** POPID-keyed map, or {} if the mirror hasn't been generated yet. */
function loadTrueSourceMirror(root) {
  return loadJson(path.join(root || ROOT, 'output', 'player_truesource_mirror.json')) || {};
}

/**
 * Pull one compact dossier line per player from their mirrored TrueSource
 * card: the season block (any year — never hardcode one), WAR, and awards.
 * Falls back to a plain truncated snippet if the card doesn't match the
 * known template shape (older-vintage cards). Returns [] when a player has
 * no card — callers should treat that as "NONE", not an error.
 */
// Mirror content concatenates every file the player has (Tier 1 season card
// + Tier 2 cumulative card, in whatever order Drive listed them). Season
// stats, WAR, and awards all appear in BOTH files at different scopes (this
// season vs. career-to-date) — extracting from the whole blob risks pairing
// a 2041 season line with a career WAR. Split into per-file segments first
// and scope every field to the single-season (Tier 1, "<Name>_YYYY.txt")
// segment specifically, so a season line is never paired with a career number.
function splitFileSegments(content) {
  const parts = content.split(/\n-{10,}\nFILE: /).slice(1);
  return parts.map(part => {
    const nameEnd = part.indexOf('\n');
    return { name: part.slice(0, nameEnd), body: part.slice(nameEnd) };
  });
}

function dossierFactsFor(players, mirror) {
  const facts = [];
  const seen = new Set();
  for (const player of players || []) {
    if (!player.popid || seen.has(player.popid)) continue;
    const card = mirror && mirror[player.popid];
    if (!card || !card.content) continue;
    seen.add(player.popid);

    const segments = splitFileSegments(card.content);
    // Tier 1 single-season file: "<Name>_YYYY.txt", never the Tier 2
    // "FULL STAT TRUE SOURCE" cumulative card — that one holds career totals.
    const seasonSegment = segments.find(s => /_\d{4}\.txt$/.test(s.name.trim()));
    const text = seasonSegment ? seasonSegment.body : card.content;

    // Fixed-length slices from the match index, not a bounded lookahead —
    // pitcher cards separate subsections with single em-dashes ("— RATE
    // METRICS —"), not the 5+-hyphen divider batter cards use, so a
    // lookahead requiring that divider within N chars can fail to anchor
    // and silently drop the whole match.
    const seasonIdx = text.search(/\d{4} REGULAR SEASON/);
    const seasonMatch = seasonIdx >= 0 ? text.slice(seasonIdx, seasonIdx + 400) : null;
    const warMatch = seasonMatch ? seasonMatch.match(/WAR:\s*[\d.]+/) : text.match(/WAR:\s*[\d.]+/);
    const awardsIdx = text.search(/AWARDS/i);
    const awardsMatch = awardsIdx >= 0 ? text.slice(awardsIdx, awardsIdx + 200) : null;

    let snippet;
    if (seasonMatch) {
      // Cap the counting-stat line hardest — WAR and awards are the facts
      // an analytic arc piece actually needs, and a full stat dump would
      // otherwise crowd them out of the tail of a length-capped fact.
      const seasonLine = seasonMatch.replace(/\s+/g, ' ').trim().slice(0, 150);
      const war = warMatch ? warMatch[0] : '';
      const awards = awardsMatch ? awardsMatch.replace(/\s+/g, ' ').trim().slice(0, 90) : '';
      snippet = [seasonLine, war, awards].filter(Boolean).join(' | ');
    } else {
      // No season block (e.g. a zero-stat/lightweight card) — strip the
      // file-header boilerplate this segment starts with and use the rest.
      snippet = text.replace(/^\s*Modified:[^\n]*\n-{5,}\n*/, '').replace(/\s+/g, ' ').trim().slice(0, 280);
    }
    facts.push((player.name + ' TrueSource: ' + snippet).slice(0, 340));
  }
  return facts.slice(0, 4);
}

module.exports = {
  ROOT,
  feedRowDelivery,
  loadJson,
  loadText,
  extractSection,
  parseSportsSection,
  loadLedgerNameIndex,
  extractPlayerNames,
  resolvePlayer,
  extractFoilNumber,
  parseStatsLine,
  hasUsableStats,
  loadSportsRows,
  resolveFeedPlayers,
  buildFeedAnchorFacts,
  recordSentence,
  streakSentence,
  loadBeatDecks,
  sportsHooks,
  sportsSeeds,
  loadRawFeedRows,
  loadTrueSourceMirror,
  dossierFactsFor,
  NAME_ALIASES,
  NON_NAME_FIRST
};
