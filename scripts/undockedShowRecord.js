'use strict';

// pipeline.95 (builder 2026-10-30) — a pilot's UNDOCKED nights in plain words, from the show's own files.
// Two readers: cron-undocked-run writes each applied night to the pilot's page (the container holds it), and
// the wake and the interview read showBlock straight from disk, because page recall picks 3 of 15 recent docs
// and a flight there would usually lose. Plan: docs/plans/2026-10-16-undocked-crossover-the-city-knows-its-pilots.md §6.
// In-world time only: a weekday and a Cycle, never a date. Night = intake row (Applied=yes) joined to its archive.
const fs = require('fs');
const path = require('path');

// One switch for the three readers — the page stage, the wake (block + reserve) and the interview block. On 2026-10-30
// 18:41 CDT after codex review (HOLD folded) + re-review (R1, R2 folded; R3 decided), flipped with no flight, wake or
// newsroom stage running. The first page run (20:30 flight) fills in every past night.
const ON = true;
const SHOW = path.join(path.resolve(__dirname, '..'), 'output', 'spacemolt-show');
const DAY_NAMES = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };
// A captain's log entry shaped as a working note (54 of 104 on 2026-10-30) is the runner's handoff, not the pilot talking;
// one that carries an id, a date or a model name is not quoted either (codex F6). Whole entries drop — nothing is scrubbed.
const { LEAK_DATE_PAT, LEAK_MODEL_PAT, sanitize } = require('../lib/memoryFence');
const HANDOFF_RE = /session handoff|\bhandoff\b|next step|active goal/i;
const NOT_QUOTED = [HANDOFF_RE, /POP-\d|undocked-pop|\bepisode\b/i, new RegExp(LEAK_DATE_PAT), new RegExp(LEAK_MODEL_PAT, 'i'), /\b20\d\d-\d\d-\d\d/];
const DETAIL_NIGHTS = 3; // the latest nights told one by one, whatever their Cycle; the rest as one line

function readJson(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }

// The flight's weekday in Central, the same reading citizenPage.pageDayOf makes — the page key's day.
function nightDay(startedAt) {
  const d = new Date(startedAt);
  if (isNaN(d.getTime())) return null;
  const s = d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'America/Chicago' }).toLowerCase();
  return DAY_NAMES[s] ? s : null;
}

// Every applied night on disk, oldest first. A missing archive keeps the intake's own fields; an unreadable file
// throws — the caller decides (the wake logs it and shows nothing; the page stage stops loudly).
function loadNights(opts) {
  const root = (opts && opts.root) || SHOW;
  const dir = path.join(root, 'intake');
  let files;
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort(); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  const out = [];
  for (const f of files) {
    const r = readJson(path.join(dir, f));
    if (String(r.Applied || '').trim().toLowerCase() !== 'yes') continue;
    const pop = String(r.POPID || '').trim().toUpperCase();
    const cycle = Number(r.Cycle);
    if (!/^POP-\d{5}$/.test(pop) || !Number.isFinite(cycle) || !r.EpisodeId) continue;
    let archive = null;
    try { archive = readJson(path.join(root, 'staged', 'archive', r.EpisodeId + '.json')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    const startedAt = (archive && archive.window && archive.window.startedAt) || r.Timestamp;
    out.push({ episodeId: String(r.EpisodeId), pop, cycle, holder: String(r.Holder || ''), startedAt, day: nightDay(startedAt), intake: r, archive });
  }
  return out.sort((a, b) => String(a.startedAt).localeCompare(String(b.startedAt)));
}

function nightsFor(nights, popId) {
  const p = String(popId || '').toUpperCase();
  return (nights || []).filter((n) => n.pop === p);
}

// The board row for a pilot, or null. standings.json is UNDOCKED-STANDINGS/3 (rows = the aired board, ranked points ->
// credits -> first to reach -> POPID; pipeline.129). `week` = the pilot's nights since the last fire, not on the board
// yet — carried on the row, or alone (Rank 0) for a pilot whose every night is this week's.
function loadStanding(popId, opts) {
  const root = (opts && opts.root) || SHOW;
  let s;
  try { s = readJson(path.join(root, 'standings.json')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  const rows = Array.isArray(s && s.rows) ? s.rows : [];
  const pop = String(popId || '').toUpperCase();
  const row = rows.find((r) => String(r.POPID || '').toUpperCase() === pop);
  const week = (s && s.week && s.week[pop]) || null;
  if (row) return { ...row, of: rows.length, week };
  return week ? { Rank: 0, of: rows.length, week } : null;
}

// "lacaille_9352" -> "Lacaille 9352"; a name already cased stays as written.
function placeName(id) {
  const s = String(id || '').trim().replace(/_/g, ' ').replace(/\s+/g, ' ');
  return s === s.toLowerCase() ? s.replace(/\b[a-z]/g, (ch) => ch.toUpperCase()) : s;
}
function itemName(id) { return String(id || '').trim().replace(/_/g, ' ').toLowerCase(); }
function listOf(xs) {
  const a = xs.filter(Boolean);
  return a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
}
function num(n) { return Number(n).toLocaleString('en-US'); }
function qty(obj) { return listOf(Object.entries(obj || {}).filter(([, n]) => Number(n) > 0).map(([k, n]) => num(n) + ' ' + itemName(k))); }

// pipeline.132: battles and customs stops from the night's combat entries, as subjectless clauses. Pure.
function combatClauses(list) {
  const out = [];
  const battles = list.filter((e) => e && e.event_type === 'combat.battle_ended').map((e) => e.data || {});
  if (battles.length) {
    const n = battles.length;
    const where = listOf([...new Set(battles.map((b) => placeName(b.system_id)).filter(Boolean))]);
    // agy 12-06 F3: kills stay with the battles that made them; an outcome the game names otherwise is said as named
    const by = new Map();
    for (const b of battles) {
      const o = ['won', 'lost', 'draw'].includes(b.outcome) ? b.outcome : String(b.outcome || 'unsettled').replace(/_/g, ' ');
      const g = by.get(o) || { n: 0, kills: 0 }; g.n++; g.kills += Number(b.kills) || 0; by.set(o, g);
    }
    const kn = (k) => (k ? ' (' + num(k) + (k === 1 ? ' kill' : ' kills') + ')' : '');
    let said = 'fought ' + (n === 1 ? 'a battle' : num(n) + ' battles') + (where ? ' at ' + where : '');
    const only = by.size === 1 ? [...by.entries()][0] : null;
    if (only && only[0] === 'won') said += (n === 1 ? ' and won it' : n === 2 ? ' and won both' : ' and won all ' + num(n)) + (only[1].kills ? kn(only[1].kills) : ', with no kills');
    else if (only && only[0] === 'lost') said += (n === 1 ? ' and lost it' : n === 2 ? ' and lost both' : ' and lost all ' + num(n)) + kn(only[1].kills);
    else if (only && only[0] === 'draw') said += (n === 1 ? ', a standoff' : ', all standoffs') + kn(only[1].kills);
    else {
      const parts = [];
      for (const [o, g] of by) {
        if (o === 'won') parts.push('won ' + num(g.n) + kn(g.kills));
        else if (o === 'lost') parts.push('lost ' + num(g.n) + kn(g.kills));
        else if (o === 'draw') parts.push((g.n === 1 ? 'one a standoff' : num(g.n) + ' standoffs') + kn(g.kills));
        else parts.push(num(g.n) + ' ended ' + o + kn(g.kills));
      }
      said += ': ' + parts.join(', ');
    }
    out.push(said);
  }
  for (const c of list.filter((e) => e && e.event_type === 'combat.customs_inspection').map((e) => e.data || {})) {
    const at = placeName(c.system_id);
    out.push('got stopped for a customs inspection' + (at ? ' at ' + at : '') + (c.outcome === 'clear' ? ' and cleared' : c.outcome ? ' (' + String(c.outcome).replace(/_/g, ' ') + ')' : ''));
  }
  return out;
}

// The night's facts as subjectless clauses ("went through Sirius and Sol", "earned Maiden Jump (5 points)") plus how
// it ended. Pure. The archive's own FACT values only; an unknown is said as unknown, never as zero.
function nightClauses(night) {
  const a = night.archive || {};
  const F = a.facts || {};
  const fe = (night.intake && night.intake.FeedEvent) || {};
  const val = (k) => (F[k] && F[k].value !== undefined ? F[k].value : undefined);
  const out = [];
  // No archive and no feed systems: nothing says what the night held, so nothing is claimed about it. An empty feed list
  // is no evidence either way (a night can mine without a jump), so it is unknown too (codex F5).
  if (!night.archive && !(Array.isArray(fe.Systems) && fe.Systems.length)) return { clauses: ['flew a night whose details never came back'], ended: '', moved: null };

  const seen = new Set();
  const systems = (Array.isArray(val('systems_visited')) ? val('systems_visited') : (Array.isArray(fe.Systems) ? fe.Systems : []))
    .map(placeName).filter((s) => { const k = s.toLowerCase().replace(/\s+/g, ' '); return s && !seen.has(k) && seen.add(k); });
  if (systems.length) out.push('went through ' + listOf(systems));

  const entries = val('entries') || {};
  const missions = Array.isArray(entries.mission) ? entries.mission : [];
  const titleOf = (e) => String((e.data && e.data.title) || '').trim();
  const took = [...new Set(missions.filter((e) => e.event_type === 'mission.accepted').map(titleOf).filter(Boolean))];
  const done = missions.filter((e) => e.event_type === 'mission.completed' && titleOf(e));
  if (took.length) out.push('took the ' + listOf(took) + (took.length > 1 ? ' contracts' : ' contract'));
  for (const e of done) out.push('finished ' + titleOf(e) + (Number(e.data.credits) > 0 ? ' for ' + num(e.data.credits) + ' credits' : ''));

  const cargo = val('cargo') || {};
  const mined = qty(cargo.mined), sold = qty(cargo.sold);
  if (mined) out.push('mined ' + mined);
  if (sold) out.push('sold ' + sold);

  // pipeline.132 (builder 2026-12-06, "Battles only, with outcome"): fights as the game recorded them — each
  // combat.battle_ended with its outcome and kills, a customs stop as one; a sensor sweep is a scan, not a fight.
  // combat_results (the adapter's count, which reads sweeps as fights and never a battle's kills) only when a night
  // carries no combat entries list.
  if (Array.isArray(entries.combat)) out.push(...combatClauses(entries.combat));
  else {
    const combat = val('combat_results') || {};
    if (Number(combat.events) > 0) out.push('got into ' + num(combat.events) + (Number(combat.events) === 1 ? ' fight' : ' fights') +
      (Number(combat.kills) || Number(combat.deaths) ? ' (' + num(combat.kills || 0) + ' won, ' + num(combat.deaths || 0) + ' lost)' : ''));
  }
  const mishaps = Array.isArray(val('mishaps')) ? val('mishaps') : [];
  if (mishaps.length) out.push('had ' + (mishaps.length === 1 ? 'a mishap' : num(mishaps.length) + ' mishaps'));

  const pd = F.points_delta;
  // Two scoring rules write the night's points: unlocks inside the window (`earned`, { name, points }) and the progress
  // rule's per-achievement gains (`items`, { name, gained }). Read both; a progress night was told with no points at all.
  const earned = pd && Array.isArray(pd.earned) && pd.earned.some((e) => e && e.name)
    ? pd.earned.filter((e) => e && e.name)
    : (pd && Array.isArray(pd.items) ? pd.items.filter((e) => e && e.name && Number(e.gained) > 0).map((e) => ({ name: e.name, points: e.gained })) : []);
  if (earned.length) out.push('earned ' + listOf(earned.map((e) => e.name + ' (' + num(e.points) + (Number(e.points) === 1 ? ' point' : ' points') + ')')));
  else if (pd && pd.value === 0) out.push('earned no new points');

  const cd = val('credits_delta') !== undefined ? val('credits_delta') : night.intake && night.intake.CreditsDelta;
  if (cd == null) out.push("the night's credits never settled");
  else if (Number(cd) > 0) out.push('came out ' + num(cd) + ' credits up');
  else if (Number(cd) < 0) out.push('came out ' + num(-cd) + ' credits down');
  else out.push('came out even on credits');

  const counts = val('event_counts') || {};
  const moved = systems.length > 0 || Object.entries(counts).some(([k, n]) => k !== 'session' && Number(n) > 0);
  // A night the ship never moved is said as that; only points the game still awarded ride with it.
  if (!moved) return { clauses: earned.length ? [out.find((c) => c.startsWith('earned '))] : [], ended: 'never got the ship moving', moved };
  const r = a.runner || {};
  const stop = String(r.stopReason || '');
  const ended = (stop === 'pilot-stopped' || a.stall) ? 'stopped flying before the time ran out'
    : (stop === 'window' || r.capped === true || r.capped === 'true') ? "flew until the show's time ran out" : '';
  return { clauses: out, ended, moved };
}

// pipeline.132: the night's own log — every windowed entry the NOT_QUOTED filter keeps, in the order written (the
// archive lists newest first), an exact repeat said once, each through one cleaner. Model-written text. Pure.
function cleanLog(t) {
  // a log written with escaped line breaks (backslash-n) reads as one; markdown marks, line-start quote marks and list
  // dashes drop; a '>' mid-line is the pilot's route arrow (Sol > Alpha Centauri), kept (agy F6); fence tags and the
  // packet's own frame words never ride along
  return sanitize(String(t).replace(/\\n/g, '\n')).replace(/END_PACKET|PACKET_JSON/g, '').replace(/[*`#]/g, '')
    .replace(/^\s*>+\s*/gm, '').replace(/^\s*[-•]\s+/gm, '').replace(/\s+/g, ' ').trim(); // agy F4: '-50 credits' keeps its sign
}
function nightOwnLog(night) {
  const L = (night && night.archive && night.archive.captains_log) || {};
  const rows = (Array.isArray(L.entries) ? L.entries : []).filter((e) => e && String(e.text || '').trim())
    .map((e, i) => ({ at: String(e.created_at || ''), i, text: String(e.text) }));
  // agy F1 (12-05): one rule for the whole list — every entry dated -> by time (index breaks a tie), else by index alone
  const ms = (r) => Date.parse(r.at.replace(' ', 'T'));
  const dated = rows.length && rows.every((r) => Number.isFinite(ms(r)));
  rows.sort((a, b) => (dated && ms(a) !== ms(b)) ? ms(a) - ms(b) : b.i - a.i);
  const seen = new Set();
  // agy F4: the filter reads the raw entry and the cleaned one (an escaped line break can hide "next step")
  return rows.map((r) => r.text).filter((t) => !NOT_QUOTED.some((re) => re.test(t)))
    .map(cleanLog).filter((t) => t && !NOT_QUOTED.some((re) => re.test(t)) && !seen.has(t) && seen.add(t));
}

// The night as the pilot logged it (pipeline.132, builder 2026-12-06 "Whole log, long ones trimmed"): the whole log in
// written order. opts.whole (the page — the record) never trims; otherwise (a wake, an interview) a log over LOG_KEEP
// keeps its first and last entries whole with '…' between, and one entry longer than that is cut on a word.
const LOG_KEEP = 1500;
function captainsLog(night, opts) {
  const own = nightOwnLog(night);
  if (!own.length) return '';
  const all = own.join(' ');
  if ((opts && opts.whole) || all.length <= LOG_KEEP) return all;
  // agy F2: past the bound the night keeps its first and its last entry; when the two alone run long, each is cut on a
  // word to its share (the last keeps up to half), so the sign-off is never the part that goes. A run with no space cuts hard.
  const cut = (t, room) => {
    if (t.length <= room) return t;
    const w = t.slice(0, room - 1).replace(/\s+\S*$/, '');
    return (w.length ? w : t.slice(0, room - 1)) + '…';
  };
  if (own.length === 1) return cut(all, LOG_KEEP);
  const sep = ' … ';
  const last = cut(own[own.length - 1], Math.floor(LOG_KEEP / 2));
  const first = cut(own[0], LOG_KEEP - sep.length - last.length);
  return first.endsWith('…') ? first + ' ' + last : first + sep + last;
}

// pipeline.127 (builder 2026-12-04, "Give her the log as record"): the night's whole log for a reporter — every
// windowed entry the NOT_QUOTED filter keeps, in the order written (by created_at), in typed facts of at most FACT_CAP chars each (the packet
// cuts a fact at 500, livedExperiencePacket.js:449), cut on sentence bounds. The lead-in says what it is: the record
// of the night, never a quote (her quotes come from the interview; the gate holds a quote to that record). Model-
// written text: fence tags stripped. [] when the night has no log of its own. Pure.
const FACT_CAP = 500;
function nightLogRecord(night, name) {
  const own = nightOwnLog(night); // pipeline.132: the one reader of a night's own log
  if (!own.length) return [];
  const who = name || night.holder || 'The pilot';
  const lead = (more) => `${who}'s own log, ${dayName(night)} night${more ? ', continued' : ''} (the record of the night as they logged it; ` +
    `paint the scene from it, quote ${who} only from the interview): `;
  const text = own.join(' ');
  const sentences = text.split(/(?<=[.!?…])\s+/).filter(Boolean);
  const out = [];
  let cur = '';
  const room = () => FACT_CAP - lead(out.length > 0).length;
  for (let s of sentences) {
    if (cur && (cur + ' ' + s).length > room()) { out.push(lead(out.length > 0) + cur); cur = ''; }
    while (s.length > room()) { // one sentence longer than a fact: cut on a word bound
      const cut = s.slice(0, room() - 1).replace(/\s+\S*$/, '');
      out.push(lead(out.length > 0) + cut + '…');
      s = s.slice(cut.length).trim();
    }
    cur = cur ? cur + ' ' + s : s;
  }
  if (cur) out.push(lead(out.length > 0) + cur);
  return out;
}

function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }
function dayName(night) { return DAY_NAMES[night.day] || 'One'; }

// The page doc for one night. A record of the night (type show), not the citizen's words. Pure.
function pageText(night) {
  const { clauses, ended } = nightClauses(night);
  const body = [clauses.length ? cap(clauses.join('; ')) + '.' : '', ended ? cap(ended) + '.' : ''].filter(Boolean).join(' ');
  const log = captainsLog(night, { whole: true }); // the page is the record: the whole night
  return `UNDOCKED, ${dayName(night)} night, Cycle ${night.cycle}. ${body}${log ? ` Captain's log: "${log}"` : ''}`.trim();
}

// One night for a reporter (pipeline.95, Nia's lane, builder 2026-10-30 "go on nia"): the night as flown, third person,
// the archive's FACT values only. No captain's log — the pilot's words reach a reporter through the interview (her bag).
function nightFact(night, name) {
  const { clauses, ended } = nightClauses(night);
  const all = clauses.concat(ended ? [ended] : []);
  return `${name || night.holder || 'The pilot'}'s ${dayName(night)} night on UNDOCKED: ${all.join('; ')}.`;
}
// The night behind a feed event: the intake row carries the feed's world id (FeedEvent.EpisodeId).
function nightForFeedEvent(nights, feedEpisodeId) {
  const id = String(feedEpisodeId || '');
  return (nights || []).find((n) => n.intake && n.intake.FeedEvent && String(n.intake.FeedEvent.EpisodeId) === id) || null;
}

// One night as the pilot would remember it. Pure.
function nightLine(night) {
  const { clauses, ended } = nightClauses(night);
  const all = clauses.concat(ended ? [ended] : []);
  const log = captainsLog(night);
  return `${dayName(night)} night, you ${all.join('; ')}.${log ? ` Your captain's log that night: "${log}"` : ''}`;
}

function weeksAgo(n) { return n === 0 ? 'This week' : n === 1 ? 'Last week' : n + ' weeks ago'; }
function ordinal(n) { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }

// The pilot's show record for a wake or an interview: the latest nights one by one, grouped by week, the rest as one
// line, then the board. '' when they never flew. Pure; the caller fences it (a captain's log is model-written text).
function showBlock(nights, standing, cycle) {
  const mine = (nights || []).filter((n) => Number(n.cycle) <= Number(cycle));
  if (!mine.length) return '';
  const lines = ['You have flown on UNDOCKED, the show the city watches.'];
  const recent = mine.slice(-DETAIL_NIGHTS);
  const older = mine.slice(0, -DETAIL_NIGHTS);
  for (const ago of [...new Set(recent.map((n) => Number(cycle) - n.cycle))].sort((x, y) => x - y)) {
    lines.push(weeksAgo(ago) + ':');
    for (const n of recent.filter((m) => Number(cycle) - m.cycle === ago)) lines.push('- ' + nightLine(n));
  }
  if (older.length) {
    const first = Math.max(...older.map((n) => Number(cycle) - n.cycle));
    lines.push(`Before that you flew ${older.length === 1 ? 'one more night' : num(older.length) + ' more nights'}, the first ` +
      (first === 0 ? 'this week.' : first === 1 ? 'last week.' : first + ' weeks ago.'));
  }
  if (standing && Number(standing.Rank) > 0) {
    const bits = [num(standing.PointsTotal || 0) + (Number(standing.PointsTotal) === 1 ? ' point' : ' points')];
    if (standing.CreditsTotal != null) bits.push(num(standing.CreditsTotal) + ' credits');
    let b = `On the show's board you stand ${ordinal(Number(standing.Rank))} of ${num(standing.of)}, with ${listOf(bits)}`;
    if (Number(standing.CyclesLed) > 0) b += `; you have led the board ${standing.CyclesLed === 1 ? 'one week' : num(standing.CyclesLed) + ' weeks'}` +
      (Number(standing.CurrentStreak) > 1 ? `, ${num(standing.CurrentStreak)} in a row now` : '');
    lines.push(b + '.');
  }
  // pipeline.129: this week's nights are not on the board until the week airs; say what they hold so the board line
  // and the nights above do not disagree.
  const w = standing && standing.week;
  if (w && Number(w.Nights) > 0) {
    lines.push(`This week's ${Number(w.Nights) === 1 ? 'night goes' : 'nights go'} on the board when the week airs` +
      (Number(w.Points) > 0 ? `: ${num(w.Points)} ${Number(standing.Rank) > 0 ? 'more ' : ''}${Number(w.Points) === 1 ? 'point' : 'points'} so far` : '') +
      (Number(w.PointsPending) > 0 ? (Number(w.Points) > 0 ? ', ' : ': ') + 'the count is not in for ' +
        (Number(w.PointsPending) === 1 ? 'one night' : num(w.PointsPending) + ' nights') : '') + '.');
  }
  return lines.join('\n');
}

// The block for one citizen, '' when they never flew. A board that cannot be read leaves the board line out, never the
// nights: the record still reaches them.
function showBlockFor(nights, popId, cycle, opts) {
  const mine = nightsFor(nights, popId);
  if (!mine.length) return '';
  let standing = null;
  try { standing = loadStanding(popId, opts); } catch (e) { if (opts && opts.log) opts.log('show board unreadable, board line left out: ' + e.message); }
  return showBlock(mine, standing, cycle);
}

module.exports = { ON, showBlockFor, nightFact, nightLogRecord, nightOwnLog, combatClauses, LOG_KEEP, nightForFeedEvent, dayName, loadNights, nightsFor, loadStanding, nightDay, placeName, nightClauses, captainsLog, pageText, nightLine, showBlock, DETAIL_NIGHTS };
