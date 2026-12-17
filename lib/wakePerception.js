/* wakePerception — shared citizen perception assembly (citizen-loop-deepening Task 5, S300).
 *
 * EXTRACTION ONLY from scripts/citizen-wake.js — zero behavior change; the wake requires and
 * destructures. Every consumer that voices a citizen (the wake crons, scripts/citizenVoice.js
 * edition-run voicing, the Task-6 conversation engine) assembles the SAME perception from the
 * SAME canon sources: dials → disposition, LifeHistory tail, co-residents, bonds, sports slice,
 * neighborhood texture, fenced own-page read-back. One mechanism, many mouths.
 *
 * Read-only canon access + Supermemory page reads. NOTHING here writes — dials, LifeHistory,
 * ledger, page, and local state stay with the callers (and the wake's PHASE-1 GATE still binds
 * them). All functions fail open ('' / []) — a missing slice never blocks a voice.
 *
 * Comments on individual functions carry their original research.19/seams provenance.
 */
require('/root/GodWorld/lib/env');
const fs = require('fs');
const path = require('path');
const { CLUBS } = require('./nextChapter'); // pipeline.131 Cut 7: the franchise employers of record
const sheets = require('/root/GodWorld/lib/sheets');
const dials = require('/root/GodWorld/lib/citizenDials');
const dialMap = require('/root/GodWorld/utilities/citizenDialMap');
const page = require('/root/GodWorld/lib/citizenPage');
const memoryFence = require('/root/GodWorld/lib/memoryFence');
const pageLabels = require('/root/GodWorld/lib/pageLabels');
const resonance = require('/root/GodWorld/lib/resonanceRecall');
const { createSlicer } = require('/root/GodWorld/lib/neighborhoodSlice');
const { _hash53 } = require('/root/GodWorld/lib/provocationBank'); // engine.197 — the wake draw's seeded hash

const SHAPED_MIN = 60;          // deviation floor — only strongly-shaped citizens have a distinct voice
const LIFE_MIN_CHARS = 25;      // must have real lived events to ground on (anti-confabulation)
const RESIDENT_CAP = 3;         // real co-residents fed for grounding (names only, no metrics)

// LifeHistory tail -> magnitude of the biggest dial nudge = "how big a delta is this citizen living".
// Scores every tail line, age-damped (mag × 0.8^age, last line = age 0), takes the max — a real
// event 2-3 lines back must outrank the ambient filler that usually holds the last slot now that
// atmospheric depth raised filler volume (S281 seams plan, Findings #3 / Task 1).
function recentEventMagnitude(lifeTail) {
  const lines = String(lifeTail || '').split('\n').filter(Boolean);
  let best = 0;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/\[([^\]]+)\]/);
    if (!m) continue;
    const fx = dialMap.nudgesForEvent_(m[1].trim(), 1, lines[i]);
    const mag = Object.values(fx).reduce((s, v) => s + Math.abs(v), 0);
    const age = lines.length - 1 - i;
    best = Math.max(best, mag * Math.pow(0.8, age));
  }
  return best;
}

// T1a' (research.19, S273 production finding) — canon-anchored self-state read-back: the latest
// PERSON-READABLE life-event milestone's own description; if none, OMIT (no count fallback — the
// count IS the bug; full rationale in the original citizen-wake comment block, git history).
// engine.102 W3 (wake-perception health read, kimi amendment 2): Health joined the
// milestone set — a hospitalization IS the citizen's current life state, and excluding
// it meant a hospitalized citizen woke on their last wedding instead of their ward bed.
const MILESTONE_TAGS = /^(Wedding|Birth|Retirement|Graduation|Stabilized|Health)$/i; // Death omitted: incoherent for a living reflector
const BOOKKEEPING_PREFIX = /^(Updated to Tier|Added to Simulation_Ledger|Emerged into Tier|Neighborhood council|Local civic|Development civic)/i;
async function loadLifeArc(popId) {
  try {
    const rows = await lifeLogRows();   // pipeline.124: one LifeHistory_Log read a wake (agy 12-03 F2)
    if (!rows || rows.length < 2) return '';
    const h = rows[0];
    const iPop = h.findIndex((x) => String(x).toLowerCase() === 'popid');
    const iTag = h.findIndex((x) => String(x).toLowerCase() === 'eventtag');
    const iText = h.findIndex((x) => String(x).toLowerCase() === 'eventtext');
    const iCyc = h.findIndex((x) => String(x).toLowerCase() === 'cycle');
    if (iPop < 0 || iTag < 0 || iText < 0) return '';
    let best = null; // latest (highest cycle) clean milestone
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][iPop]).toUpperCase() !== popId) continue;
      if (!MILESTONE_TAGS.test(String(rows[i][iTag] || '').trim())) continue;
      const text = String(rows[i][iText] || '').trim();
      if (text.length < 8 || BOOKKEEPING_PREFIX.test(text)) continue; // sanitize: drop engine-bookkeeping text
      const cyc = iCyc >= 0 ? (Number(rows[i][iCyc]) || 0) : i;
      if (!best || cyc >= best.cyc) best = { text, cyc };
    }
    return best ? best.text : '';
  } catch (e) { return ''; }
}

// engine.356 cut C (builder 2026-11-25: "go on a and b"): the wake is told its part of the day. The engine
// writes a moment's part on its LifeHistory_Log row (EventTag when:morning|afternoon|evening, cut A4); a
// wake reads the citizen's moments of this Cycle for the part its cron fires in. The crons fire morning,
// midday and night; midday reads the afternoon's moments and night the evening's (the engine has three
// parts, the wake five names). The line is the engine's own EventText, whole — it already names the place
// and the person. A line the life block already shows is not said twice. No moments = no block.
const WAKE_DAY_PART = { morning: 'morning', midday: 'afternoon', afternoon: 'afternoon', evening: 'evening', night: 'evening' };
const DAY_PART_HEAD = { morning: 'Your mornings this week', afternoon: 'Your afternoons this week', evening: 'Your evenings this week' };
// Pure. rows = raw LifeHistory_Log (header first). Returns { part, lines, block }.
function dayMomentsFrom(rows, popId, cycle, wake, lifeBlock) {
  const part = WAKE_DAY_PART[String(wake || '').toLowerCase()] || '';
  const out = { part, lines: [], block: '' };
  if (!part || !rows || rows.length < 2 || !Number(cycle)) return out;
  const h = rows[0], col = (n) => h.findIndex((x) => String(x).toLowerCase() === n);
  const iPop = col('popid'), iTag = col('eventtag'), iText = col('eventtext'), iCyc = col('cycle');
  if (iPop < 0 || iTag < 0 || iText < 0 || iCyc < 0) return out;
  const pop = String(popId || '').trim().toUpperCase(), shownLines = String(lifeBlock || '').split('\n').map((l) => l.trim());
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (Number(r[iCyc]) !== Number(cycle) || String(r[iPop] || '').trim().toUpperCase() !== pop) continue;
    if (String(r[iTag] || '').split('|').indexOf('when:' + part) < 0) continue;
    // the engine's trailing marks (" [rivalry active]", " [<type> arc]") are its own bookkeeping, not the line
    const text = String(r[iText] || '').replace(/(\s*\[[^\]]*\])+\s*$/, '').trim();
    // already in the life block: that block's lines are "<stamp> — [Tag] <text>", so the text ends a line there
    if (!text || out.lines.indexOf(text) >= 0 || shownLines.some((l) => l === text || l.endsWith('] ' + text) || l.endsWith(' — ' + text) || l.indexOf('] ' + text + ' [') >= 0)) continue;
    out.lines.push(text);
  }
  if (out.lines.length) out.block = DAY_PART_HEAD[part] + ':\n' + out.lines.map((l) => '- ' + l).join('\n');
  return out;
}
// One LifeHistory_Log read a process: the week block and the day moments read the same tab (pipeline.124).
let lifeLogMemo = null;
function lifeLogRows() {
  if (!lifeLogMemo) lifeLogMemo = sheets.getRawSheetData('LifeHistory_Log').catch((e) => { lifeLogMemo = null; throw e; });
  return lifeLogMemo;
}
function clearLifeLogMemo() { lifeLogMemo = null; }   // a long-lived caller's run boundary (citizenVoice.clearRunCache; agy 12-03 F2)
// pipeline.124 (builder 2026-12-03: "lets give them their entire week/cycle") — every line of the citizen's own Cycle.
// The ledger cell carries the dial-tagged lines (money, home, casino); the log carries what the cell does not (a
// business that paid the line, becoming an owner, being named in the paper) — read 2026-12-03, C118: 126 of 1,084
// citizens differ between the two. Ledger lines first in their own order, then log lines the cell lacks, each stamped
// as the cell stamps. Every line rides as the record wrote it: there is no engine-words filter (builder 2026-10-18). Over
// the cap, the cell's lines are kept first, newest, and the log's fill what is left. Pure.
const WEEK_CAP = 30;
function weekLinesFrom(rows, popId, cycle, lifeLines) {
  const cyc = Number(cycle);
  if (!cyc) return [];
  const stamps = [simTag(cyc), 'C' + cyc];
  const own = (lifeLines || []).filter((l) => stamps.some((s) => l.startsWith(s + ' — ')));
  const out = own.slice(-WEEK_CAP);
  if (rows && rows.length > 1) {
    const h = rows[0], col = (n) => h.findIndex((x) => String(x).toLowerCase() === n);
    const iPop = col('popid'), iTag = col('eventtag'), iText = col('eventtext'), iCyc = col('cycle');
    if (iPop >= 0 && iTag >= 0 && iText >= 0 && iCyc >= 0) {
      const pop = String(popId || '').trim().toUpperCase();
      for (let i = 1; i < rows.length; i++) {
        const r = rows[i];
        if (Number(r[iCyc]) !== cyc || String(r[iPop] || '').trim().toUpperCase() !== pop) continue;
        const text = String(r[iText] || '').replace(/(\s*\[[^\]]*\])+\s*$/, '').trim();
        if (!text) continue;
        if (out.some((l) => l.endsWith('] ' + text) || l.indexOf('] ' + text + ' [') >= 0 || l.endsWith(' — ' + text))) continue;
        const tag = String(r[iTag] || '').split('|')[0].trim();
        if (out.length >= WEEK_CAP) break;
        out.push(stamps[0] + ' — ' + (tag ? '[' + tag + '] ' : '') + text);
      }
    }
  }
  return out;
}
async function loadWeek(popId, cycle, lifeLines) {
  try { return { lines: weekLinesFrom(await lifeLogRows(), popId, cycle, lifeLines) }; }
  catch (e) { return { lines: weekLinesFrom(null, popId, cycle, lifeLines), error: e.message }; }   // unreadable log: the cell's week still stands
}
// The life block a wake shows: the tail it showed before (older salient lines, owed pins) and the whole week, each line
// once, in the cell's order; log-only week lines after. No week = the tail, unchanged. Pure.
function shownLifeOf(tailBlock, lifeLines, weekLines) {
  const week = weekLines || [];
  if (!week.length) return tailBlock || '';
  const keep = new Set(String(tailBlock || '').split('\n').filter(Boolean).concat(week));
  const ordered = (lifeLines || []).filter((l) => keep.has(l));
  const seen = new Set(ordered);
  for (const l of week) if (!seen.has(l)) { ordered.push(l); seen.add(l); }
  return ordered.join('\n');   // two identical cell lines are two events (codex round 3 F1): both stay
}
async function loadDayMoments(popId, cycle, wake, lifeBlock) {
  try { return dayMomentsFrom(await lifeLogRows(), popId, cycle, wake, lifeBlock); }
  catch (e) { return { part: WAKE_DAY_PART[String(wake || '').toLowerCase()] || '', lines: [], block: '', error: e.message }; }
}

// T1a — dial TRAJECTORY: how their temperament has moved (current vs back-dated base). DORMANT today —
// surfaces a shift line ONLY when real movement exists; never fabricates one (canon-anchored).
function dialTrajectory(baseDials, cur) {
  if (!baseDials || !cur) return '';
  const shifts = [];
  for (const d of dials.DIALS) {
    const b = baseDials[d], c = cur[d];
    if (b == null || c == null || Math.abs(c - b) < 8) continue; // below noticeable
    const words = dials.phraseFor(d, c);   // engine.349 Task 14: a shift that lands in the middle reads by its lean
    if (words) shifts.push(words);
  }
  return shifts.slice(0, 2).join('; ');
}

// pipeline.110 (builder 2026-11-10: "A player can't give a proper interview without knowing what the game event
// was") — a citizen's OWN lines on the sports feed. The shared slice below is what any Oaklander knows about the
// A's; this is what the feed says about HIM: every public row of the Cycle that names him, its note whole, his
// own stat segment, the club's record. Local beats dump only (output/beats, no sheet read). A `question` row is
// the builder's private word to one citizen and never renders here (lib/feedPrivacy). Name match is exact after
// the position tag is dropped ("Vinnie Keane (DH)" -> "vinnie keane"); a name the feed abbreviates does not match
// and the citizen is simply not named. -> { cycle, rows: [...], block: text } ; block '' when he is not named.
function feedNameKey(n) { return String(n || '').replace(/\([^)]*\)/g, ' ').toLowerCase().replace(/[.’']/g, '').replace(/\s+/g, ' ').trim(); }
// Sports-feed names split only at a comma or semicolon outside brackets: "Elias Varek (Owner, Civis Systems)" is one name (C117 gap log G-EC43).
function feedRowNames(row) { return String((row && row.NamesUsed) || '').split(/[,;](?![^(]*\))/).map(feedNameKey).filter(Boolean); }
function readFeedBeats(beatsDir) {
  try {
    const p = path.join(beatsDir || path.join(__dirname, '..', 'output', 'beats'), 'Oakland_Sports_Feed.jsonl');
    return fs.readFileSync(p, 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
  } catch (e) { return null; }
}
function loadOwnFeedLines(name, cycle, opts) {
  const o = opts || {};
  const key = feedNameKey(name);
  const out = { cycle: cycle == null ? null : Number(cycle), rows: [], block: '' };
  if (!key) return out;
  const { isPrivateFeedRow } = require('./feedPrivacy');
  const all = (o.rows || readFeedBeats(o.beatsDir) || []).filter((r) => !isPrivateFeedRow(r) && feedRowNames(r).indexOf(key) !== -1);
  if (!all.length) return out;
  const c = Number(cycle);
  const mine = Number.isInteger(c) ? all.filter((r) => Number(r.Cycle) === c) : [];
  if (!mine.length) return out;
  const noteCap = o.noteCap || 900;
  const clip = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };
  const esc = String(name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lines = [];
  mine.forEach((r) => {
    const head = [r.EventType, r.TeamsUsed, r.SeasonType].map((x) => String(x || '').trim()).filter(Boolean).join(', ');
    lines.push('- ' + (head ? '[' + head + '] ' : '') + clip(r.Notes, noteCap));
    const seg = String(r.Stats || '').split(/,\s*(?=[A-Z])/).find((x) => new RegExp(esc, 'i').test(x));
    if (seg && seg.trim() !== '-') lines.push('  Your line: ' + clip(seg.replace('/', ' — '), 220) + '.');
    const others = feedRowNames(r).filter((n) => n !== key);
    if (others.length) lines.push('  Named with you: ' + String(r.NamesUsed).split(/[,;](?![^(]*\))/).map((x) => x.trim()).filter((x) => feedNameKey(x) !== key).join(', ') + '.');
  });
  const last = mine[mine.length - 1];
  const club = [];
  if (last['Team Record'] && String(last['Team Record']).trim() !== '-') club.push('the club is ' + last['Team Record'] + (last.Streak && String(last.Streak).trim() !== '-' ? ' (' + last.Streak + ')' : ''));
  if (last.PlayerMood && String(last.PlayerMood).trim() !== '-') club.push('the mood in the room: ' + clip(last.PlayerMood, 120));
  // the last time before this Cycle the feed named him: one line, so a quiet stretch reads as one
  const prior = all.filter((r) => Number(r.Cycle) < c).sort((a, b) => Number(b.Cycle) - Number(a.Cycle))[0];
  out.rows = mine;
  out.block = 'What the sports feed put on the record about you this cycle — these happened, and you were there:\n' + lines.join('\n') +
    (club.length ? '\n' + club.join('; ').replace(/^./, (ch) => ch.toUpperCase()) + '.' : '') +
    (prior ? '\nBefore this, the feed last named you ' + (c - Number(prior.Cycle)) + ' cycle(s) back: ' + clip(prior.Notes, 200) : '');
  return out;
}
// every ledger name the feed puts on the record in a Cycle (public rows) -> Set of name keys
function feedNamedKeys(cycle, opts) {
  const o = opts || {};
  const { isPrivateFeedRow } = require('./feedPrivacy');
  const set = new Set();
  (o.rows || readFeedBeats(o.beatsDir) || []).forEach((r) => {
    if (Number(r.Cycle) !== Number(cycle) || isPrivateFeedRow(r)) return;
    feedRowNames(r).forEach((n) => set.add(n));
  });
  return set;
}

// pipeline.110 — "You are an ordinary person" is true of most of the city and false of the people it turns on.
// A citizen of station — top of the ledger's tiers, an officeholder, a club's own — is told who he is to the
// city instead; everyone is still told he is not a writer. Reads the ledger row the pool already carries.
function stationLine(c, feedNamed) {
  const tier = Number(c && c.record && c.record.tier);
  const occ = String((c && c.occ) || '');
  // pipeline.110 (builder 2026-11-14: "Yes this approved"): an office holder (c.office, set by the daily wake only) is known
  const holdsOffice = !!(c && c.office && c.office.title);
  const known = holdsOffice || (tier >= 1 && tier <= 2) || feedNamed || /\b(Mayor|Council|Chief|Director|Deputy Mayor|District Attorney|Founder|Owner|General Manager|Manager|Coach|A's|Oaks)\b/i.test(occ);
  return known
    ? 'People in this city know your name and what you do; that is part of your day, not a thing you perform. You are not a writer.'
    : 'You are an ordinary person, not a writer.';
}

// pipeline.110 (builder 2026-11-14: "Yes this approved"): an office holder's title comes from the office sheet, not RoleType.
// A holder's RoleType is the bare office title ("City Council District 4"), which read "a City Council District 4 living
// in…"; a Tier 3–4 holder whose title has no keyword above was told he is ordinary. Civic_Office_Ledger rows with a PopId
// and Status active -> { 'POP-00042': { title, district } }; a row with no Title is skipped; a PopId's first row wins.
// Pure. The daily wake sets the entry on the citizen it woke (c.office); no other caller does, so their lines hold.
function officeHoldersFrom(rows) {
  const out = {};
  if (!Array.isArray(rows) || rows.length < 2) return out;
  const h = rows[0] || [];
  const col = (n) => h.findIndex((x) => String(x).trim().toLowerCase() === n.toLowerCase());
  const iPop = col('PopId'), iTitle = col('Title'), iDist = col('District'), iStat = col('Status');
  if (iPop < 0 || iTitle < 0 || iStat < 0) return out;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    const pop = String(r[iPop] || '').trim().toUpperCase();
    const title = String(r[iTitle] || '').trim();
    if (!pop || !title || out[pop] || String(r[iStat] || '').trim().toLowerCase() !== 'active') continue;
    out[pop] = { title, district: iDist >= 0 ? String(r[iDist] || '').trim().toUpperCase() : '' };
  }
  return out;
}
// One Civic_Office_Ledger read -> { byPop, error }. Fails open: an unreadable tab (or one missing a column) is
// { byPop: {}, error } so the caller can say so once; nobody gets an office. `read` is injectable for tests.
async function loadOfficeHolders(read) {
  const get = read || ((t) => sheets.getRawSheetData(t));
  try {
    const rows = await get('Civic_Office_Ledger');
    const h = (rows && rows[0]) || [];
    const missing = ['PopId', 'Title', 'Status'].filter((n) => !h.some((x) => String(x).trim().toLowerCase() === n.toLowerCase()));
    if (missing.length) return { byPop: {}, error: 'Civic_Office_Ledger has no ' + missing.join('/') + ' column' };
    return { byPop: officeHoldersFrom(rows), error: '' };
  } catch (e) { return { byPop: {}, error: (e && e.message) || String(e) }; }
}
// The daily wake's opening sentence. No office: the sentence as it was, byte for byte. An office holder: where he lives,
// then the office by its title; a council seat (District D1–D9) names its neighborhoods (lib/districtMap).
// "a" / "an" by how the job sounds (builder 2026-12-04: Mags woke as "a Editor-in-Chief"). Vowel letters take "an"
// except where they sound like "you" or "won" (University, Usher, European, One-); a silent h takes "an" (Hour, Honorary).
function articleFor(word) {
  const w = String(word || '').trim();
  if (/^(hour|honest|honor|honour|heir)/i.test(w)) return 'an';
  if (/^(uni|use|usu|uti|ure|uro|ubi|eu|ewe|one\b|once)/i.test(w)) return 'a';
  return /^[aeiou]/i.test(w) ? 'an' : 'a';
}
// engine.390: Status Unemployed, or in care / custody with the UnemployedSinceCycle marker (the engine's outOfWork_)
function outOfWorkOf390(status, since) {
  if (String(status == null ? '' : status).trim().toLowerCase() === 'unemployed') return true;
  const n = Number(String(since == null ? '' : since).trim());
  return n > 0 && Math.floor(n) === n;
}

// pipeline.131 Cut 7 (builder 2026-12-08: "Every owner hears what they own"): " You own A." / " You own A and B." /
// " You own A, B and C." — '' for a citizen who owns nothing, so their line is byte for byte as before
function ownsSentence(list, weeks) {
  const n = (Array.isArray(list) ? list : []).map((x) => String(x || '').trim()).filter(Boolean);
  if (!n.length) return '';
  // engine.375 Task 4b: each owned business's week as the engine kept it (Business_Ledger `Factors`, verbatim — the cell
  // names its own Cycle). One business: " Its week: …"; several: " <Name>'s week: …" each. No cell → the Cut 7 line, byte for byte
  const wk = n.map((b) => [b, String((weeks && weeks[b]) || '').trim()]).filter((x) => x[1])
    .map((x) => ` ${n.length === 1 ? 'Its' : x[0] + "'s"} week: ${x[1]}${/[.!?]$/.test(x[1]) ? '' : '.'}`).join('');
  return ` You own ${n.length === 1 ? n[0] : n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1]}.${wk}`;
}

function identityLine(c) {
  const age = c.age ? c.age + ', ' : '';
  const of = c.office;
  const occ = c.occ || 'resident';
  // pipeline.131 Cut 7 (builder 2026-12-05: the citizen's own wake names their workplace): only a job with an employer
  // on the books says where — no employer, no job title, an office holder: the line is the same as before, byte for byte
  // a title that already names the employer ("AC Transit Bus Driver") is not followed by it again (agy Cut 7 review);
  // a club's people carry the club in the title ("Starting Pitcher, Oakland A's", "Catcher, Las Vegas Aviators (AAA)" —
  // builder 2026-12-08: one shape, "Position, Team"), so a franchise employer is never added after it
  const clubTitle = !!CLUBS[String(c.employerBizId || '').trim()] && /,/.test(String(c.occ || ''));
  const at = c.occ && c.employerName && !clubTitle && !String(c.occ).toLowerCase().includes(String(c.employerName).toLowerCase())
    ? ` at ${c.employerName},` : (clubTitle && c.employerName ? ',' : ''); // "a Point Guard, Oakland Oaks, living in …"
  const owns = ownsSentence(c.owns, c.ownsWeek);
  if (c.outOfWork && (!of || !of.title)) return `You are ${c.name}, ${age}${articleFor(occ)} ${occ} out of work and looking, living in ${c.nh}, Oakland.${owns}`; // engine.390 (no workplace named: out of work)
  if (!of || !of.title) return `You are ${c.name}, ${age}${articleFor(occ)} ${occ}${at} living in ${c.nh}, Oakland.${owns}`;
  const { DISTRICT_NEIGHBORHOODS } = require('./districtMap');
  const d = String(of.district || '').trim().toUpperCase();
  const hoods = /^D[1-9]$/.test(d) && DISTRICT_NEIGHBORHOODS[d] ? ` (${DISTRICT_NEIGHBORHOODS[d].join(', ')})` : '';
  return `You are ${c.name}, ${age}living in ${c.nh}, Oakland. You hold the office of ${of.title}${hoods}.${owns}`;
}

// T1b (research.19) — world-larger-than-self: the A's as any Oaklander would know them. Canonical feed
// (Paulson's domain), narrative NOT metrics. Spot-checked canon-clean S270.
async function loadSportsSlice() {
  try {
    const rows = await sheets.getRawSheetData('Oakland_Sports_Feed');
    return sportsSliceFromRows(rows);
  } catch (e) { return ''; }
}

// engine.394 Task 2: what every Oaklander knows names both clubs. The newest Cycle on the feed; each club
// with a public row that Cycle gets its own sentence — its record (and streak) from its newest row that
// reads N-N, then its richest note; a club with no row that Cycle says nothing. A question row is one
// citizen's (engine.338) and never reaches the city line.
const SPORTS_CLUBS = [
  { name: "The A's", re: /a's/i },
  { name: 'The Oaks', re: /\boaks\b/i },
];
function sportsSliceFromRows(rows) {
  if (!rows || rows.length < 2) return '';
  const h = rows[0];
  const col = (n) => h.findIndex((x) => String(x).toLowerCase() === n.toLowerCase());
  const iCycle = col('Cycle'), iNotes = col('Notes'), iRec = col('Team Record'), iStreak = col('Streak'), iTeam = col('TeamsUsed');
  const iTrig = col('EventTrigger');
  const { isPrivateFeedRow } = require('./feedPrivacy');
  let maxC = -1; for (let i = 1; i < rows.length; i++) { const cN = Number(rows[i][iCycle]) || 0; if (cN > maxC) maxC = cN; }
  const week = rows.slice(1).filter((r) => Number(r[iCycle]) === maxC && String(r[iNotes] || '').trim() && !isPrivateFeedRow(r, iTrig));
  const out = [];
  for (const club of SPORTS_CLUBS) {
    const mine = week.filter((r) => club.re.test(String(r[iTeam] || '')));
    if (!mine.length) continue;
    const withRec = iRec >= 0 ? mine.filter((r) => /^\s*\d+-\d+\s*$/.test(String(r[iRec] || ''))) : [];
    const recRow = withRec.length ? withRec[withRec.length - 1] : null;   // sheet order: the last is the newest
    const rich = mine.slice().sort((a, b) => String(b[iNotes]).length - String(a[iNotes]).length)[0];
    const head = recRow ? `${club.name} are ${String(recRow[iRec]).trim()}` : club.name;
    const streak = recRow && iStreak >= 0 && String(recRow[iStreak] || '').trim() && String(recRow[iStreak]).trim() !== '-'
      ? ` (${String(recRow[iStreak]).trim()})` : '';
    out.push(`${head}${streak}. ${String(rich[iNotes]).trim()}`);
  }
  return out.join(' ');
}

// T2 (research.19) — immediate world: this hood's frozen lived-particulars block.
// engine.76 W3: world_state.json hoods section first (single cron artifact, cycle-matched);
// falls back to the per-cycle neighborhood_texture_c{XX}.md. Graceful '' if absent.
function loadNeighborhoodTexture(nh, cycle) {
  try {
    if (!nh || !cycle) return '';
    let body = '';
    try {
      const ws = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'output', 'world_state.json'), 'utf8'));
      if (ws.meta && String(ws.meta.cycle) === String(cycle) && ws.hoods) {
        const key = Object.keys(ws.hoods).find((k) => k.trim().toLowerCase() === String(nh).trim().toLowerCase());
        if (key) body = String(ws.hoods[key]).replace(/\s+/g, ' ').trim();
      }
    } catch (e) { /* fall through to texture md */ }
    if (!body) {
      const p = path.join(__dirname, '..', 'output', `neighborhood_texture_c${cycle}.md`);
      const md = fs.readFileSync(p, 'utf8');
      const parts = md.split(/^###\s+/m);
      for (const part of parts.slice(1)) {
        const nl = part.indexOf('\n');
        if (nl < 0) continue;
        if (part.slice(0, nl).trim().toLowerCase() !== String(nh).trim().toLowerCase()) continue;
        body = part.slice(nl + 1).split(/\n###\s/)[0].trim().replace(/\s+/g, ' ').trim();
        break;
      }
    }
    if (!body) return '';
    if (/^a quiet week/i.test(body)) return ''; // no engine signal -> nothing to perceive, omit the line
    return body;
  } catch (e) { return ''; }
}

// research.19 relationships-with-texture — the people a citizen has HISTORY with. Reads
// Relationship_Bonds + ledger names; renders bond-type + warmth as plain relationship texture.
// Canon-anchored; never invents a name.
const BOND_PHRASE = {
  family: (close) => (close ? 'close family' : 'family'),
  friendship: (close) => (close ? 'a close friend' : 'a friend'),
  professional: () => 'someone you know through work',
  alliance: (close) => (close ? 'someone you count on' : 'an ally'),
  rivalry: () => 'someone you butt heads with',
  // engine.397 (builder 2026-12-10, "Approve as written"): the wedding path emits 'romantic' for a couple
  // dating and a couple married alike — loadBonds passes whether this person is the reader's spouse on the
  // ledger. Before, any romance at 5+ read "your partner in life", a week into dating. 'marriage' kept as alias.
  romantic: (close, spouse) => (spouse ? 'your spouse' : "someone you're seeing"),
  marriage: () => 'your spouse',
  // engine.397: the five types that fell to "someone close to you" / "someone you know" — a sports rival at
  // 9 was handed to the citizen as someone close.
  sports_rival: () => 'a sports rival you trade barbs with',
  tension: () => 'someone things are tense with',
  neighbor: () => 'a neighbor you know',
  mentorship: () => 'a mentor or protégé',
  festival: () => 'someone you met at a festival',
};
async function loadBonds(popId, opts) {
  const withPairs = !!(opts && opts.pairs);
  const empty = withPairs ? { line: '', pairs: [] } : '';
  try {
    const [bonds, led] = await Promise.all([
      sheets.getRawSheetData('Relationship_Bonds'),
      sheets.getRawSheetData('Simulation_Ledger'),
    ]);
    if (!bonds || bonds.length < 2 || !led || led.length < 2) return empty;
    const bh = bonds[0];
    const iA = bh.indexOf('CitizenA'), iB = bh.indexOf('CitizenB'), iT = bh.indexOf('BondType'), iI = bh.indexOf('Intensity'), iS = bh.indexOf('Status');
    const iN = bh.indexOf('Notes');   // engine.397: the wedding stamps 'Married C<N>' on the bond — holds when SpouseId is blank
    if (iA < 0 || iB < 0) return empty;
    const lh = led[0];
    const lp = lh.findIndex((x) => String(x).toLowerCase() === 'popid');
    const ln = lh.findIndex((x) => String(x).toLowerCase() === 'name');
    const lf = lh.findIndex((x) => String(x).toLowerCase() === 'first');
    const ll = lh.findIndex((x) => String(x).toLowerCase() === 'last');
    const ls = lh.findIndex((x) => String(x).toLowerCase() === 'spouseid');
    const nameOf = {};
    let mySpouse = '';   // engine.397: SpouseId carries 'POP-NNNNN First Last'
    for (let i = 1; i < led.length; i++) {
      const k = String(led[i][lp]).toUpperCase();
      nameOf[k] = (ln >= 0 && led[i][ln]) ? led[i][ln] : [led[i][lf], led[i][ll]].filter(Boolean).join(' ');
      if (k === popId && ls >= 0) mySpouse = ((String(led[i][ls] || '').match(/POP-\d{5}/i) || [])[0] || '').toUpperCase();
    }
    const mine = [];
    for (let i = 1; i < bonds.length; i++) {
      const r = bonds[i];
      if (String(r[iS] || '').toLowerCase() !== 'active') continue;
      const a = String(r[iA]).toUpperCase(), b = String(r[iB]).toUpperCase();
      if (a !== popId && b !== popId) continue;
      const other = a === popId ? b : a;
      const name = nameOf[other];
      if (!name) continue; // unresolved POPID -> skip (anti-confabulation: never invent a name)
      const intensity = Number(r[iI]) || 0;
      const fn = BOND_PHRASE[String(r[iT] || '').toLowerCase()];
      const phrase = fn ? fn(intensity >= 5, (!!mySpouse && other === mySpouse) || (iN >= 0 && /\bMarried C\d+/.test(String(r[iN] || '')))) : (intensity >= 5 ? 'someone close to you' : 'someone you know');
      mine.push({ pop: other, name, phrase, intensity });
    }
    if (!mine.length) return empty;
    mine.sort((x, y) => y.intensity - x.intensity); // closest first
    const line = mine.slice(0, 3).map((m) => `${m.name}, ${m.phrase}`).join('; ');
    // engine.48 T4 — opt-in {pairs} keeps name+POPID for the ripple write side
    // (default return stays the plain string for every existing caller).
    if (withPairs) return { line, pairs: mine.slice(0, 3).map((m) => ({ pop: m.pop, name: m.name })) };
    return line;
  } catch (e) { return empty; }
}

// Loop doctrine (builder-direct 2026-08-04, kimi capture) — sheet→cron must be lossless: the
// ledger's STRUCTURAL family columns reach the wake (SpouseId, MaritalStatus, NumChildren,
// ChildrenIds, HouseholdId). loadBonds carries warmth for people with bond rows; before this,
// a citizen only "knew" they had family if a bond row happened to exist. Canon-anchored; never
// invents a name — an unresolved POPID renders status-only ("You're married.") or drops.
async function loadFamily(popId) {
  try {
    const led = await sheets.getRawSheetData('Simulation_Ledger');
    if (!led || led.length < 2) return '';
    const h = led[0];
    const col = (n) => h.findIndex((x) => String(x).toLowerCase() === n.toLowerCase());
    const iPop = col('POPID'), iName = col('Name'), iFirst = col('First'), iLast = col('Last');
    const iSpouse = col('SpouseId'), iMar = col('MaritalStatus'), iKids = col('ChildrenIds');
    const iNum = col('NumChildren'), iHh = col('HouseholdId'), iPar = col('ParentIds');
    if (iPop < 0) return '';
    const nameOf = {};
    let me = null;
    for (let i = 1; i < led.length; i++) {
      const r = led[i];
      const k = String(r[iPop]).toUpperCase();
      nameOf[k] = (iName >= 0 && r[iName]) ? r[iName]
        : [iFirst >= 0 ? r[iFirst] : '', iLast >= 0 ? r[iLast] : ''].filter(Boolean).join(' ');
      if (k === popId) me = r;
    }
    if (!me) return '';
    // engine.304 D11 (builder 2026-10-19, statement 13: "the parent should always be able to be found"): a spouse,
    // child or parent who died is named from Citizen_Archive — read only when a family POPID is not on the ledger
    const famIds = [iSpouse, iKids, iPar].filter((c) => c >= 0).map((c) => String(me[c] || '')).join(' ').match(/POP-\d{5}/g) || [];
    const lateOf = {};
    if (famIds.some((x) => !nameOf[x.toUpperCase()])) {
      try {
        const ar = await sheets.getRawSheetData('Citizen_Archive');
        const ah = (ar && ar[0]) || [];
        const aP = ah.indexOf('POPID'), aF = ah.indexOf('First'), aL = ah.indexOf('Last'), aR = ah.indexOf('ArchiveReason');
        for (let i = 1; ar && aP >= 0 && aR >= 0 && i < ar.length; i++) { // no reason column → nobody is called the late (codex cut-4 §4)
          if (String(ar[i][aR] || '') !== 'deceased') continue;
          const k = String(ar[i][aP] || '').toUpperCase();
          if (k && !nameOf[k]) lateOf[k] = [ar[i][aF], ar[i][aL]].map((x) => String(x || '').trim()).filter(Boolean).join(' ');
        }
      } catch (e) { /* the archive is unreadable — the living family still speaks */ }
    }
    const late = (id) => (lateOf[id] ? `the late ${lateOf[id]}` : '');
    // engine.304 (builder 2026-10-19, R18): family the lottery linked from the background pool — Generic_Citizens
    // Status Family, FamilyOf = this citizen. The wake tells them their names ("once a name goes into that data he
    // will know his wife and/or kids"); their own words naming them are what brings them to the ledger.
    const linked = { spouse: [], child: [], parent: [] };
    try {
      const gc = await sheets.getRawSheetData('Generic_Citizens');
      const gh = gc[0] || [];
      const gF = gh.indexOf('First'), gL = gh.indexOf('Last'), gS = gh.indexOf('Status'), gOf = gh.indexOf('FamilyOf'), gR = gh.indexOf('FamilyRole');
      if (gF >= 0 && gL >= 0 && gS >= 0 && gOf >= 0 && gR >= 0) {
        for (let i = 1; i < gc.length; i++) {
          const r = gc[i];
          if (String(r[gS] || '').trim().toLowerCase() !== 'family' || String(r[gOf] || '').trim().toUpperCase() !== popId) continue;
          const role = String(r[gR] || '').trim().toLowerCase(), nm = [r[gF], r[gL]].map((x) => String(x || '').trim()).filter(Boolean).join(' ');
          if (linked[role] && nm.indexOf(' ') > 0) linked[role].push(nm);
        }
      }
    } catch (e) { /* the pool is unreadable — the ledger family still speaks */ }
    const parts = [];
    const named = new Set([popId]);
    // spouse — SpouseId carries 'POP-NNNNN First Last'; resolve the ID against the live ledger
    // (the embedded name is write-time and can drift). Married-but-unresolved keeps the status.
    const mar = iMar >= 0 ? String(me[iMar] || '').trim().toLowerCase() : '';
    const spouseId = iSpouse >= 0 ? ((String(me[iSpouse] || '').match(/POP-\d{5}/) || [])[0] || '').toUpperCase() : '';
    const spouseName = spouseId ? nameOf[spouseId] : '';
    // engine.302: the status speaks first — a widow keeps the late spouse's SpouseId (heritage reads it), and
    // the deceased row stays on the live ledger until Phase 11 archives it
    if (mar === 'married' && spouseName) { parts.push(`You're married to ${spouseName}`); named.add(spouseId); }
    else if (mar === 'married' && linked.spouse.length) parts.push(`You're married to ${linked.spouse[0]}`);
    else if (mar === 'married') parts.push(`You're married`);
    else if (mar === 'widowed') parts.push(spouseId && (nameOf[spouseId] || lateOf[spouseId]) ? `You're widowed — your late spouse was ${nameOf[spouseId] || lateOf[spouseId]}` : `You're widowed`);
    else if (mar === 'divorced') parts.push(`You're divorced`);
    let kidNames = [];
    if (iKids >= 0 && me[iKids]) {
      try {
        kidNames = JSON.parse(me[iKids])
          .map((k) => { const id = String(k).toUpperCase(); if (nameOf[id]) named.add(id); return nameOf[id] || late(id); })
          .filter(Boolean);
      } catch (e) { /* malformed JSON -> count fallback */ }
    }
    const numKids = iNum >= 0 ? (Number(me[iNum]) || 0) : 0;
    kidNames = kidNames.concat(linked.child);
    if (kidNames.length) {
      parts.push(`your ${kidNames.length > 1 ? 'children are' : 'child is'} ${kidNames.join(' and ')}`);
      if (numKids > kidNames.length) parts.push(`you have ${numKids - kidNames.length} more`); // the rest are off-camera
    }
    else if (numKids > 0) parts.push(`you have ${numKids} ${numKids > 1 ? 'children' : 'child'}`);
    // agy review §6: parents on the ledger are named beside the linked ones, never left to read as housemates
    const ledgerParents = iPar >= 0 ? ((String(me[iPar] || '').match(/POP-\d{5}/g) || []).map((x) => x.toUpperCase()).filter((x) => nameOf[x] || lateOf[x])) : [];
    ledgerParents.forEach((x) => named.add(x));
    const parentNames = ledgerParents.map((x) => nameOf[x] || late(x)).concat(linked.parent);
    if (parentNames.length) parts.push(`your ${parentNames.length > 1 ? 'parents are' : 'parent is'} ${parentNames.join(' and ')}`);
    // who actually shares the roof — same HouseholdId, minus anyone already named above
    const hh = iHh >= 0 ? String(me[iHh] || '').trim() : '';
    if (hh) {
      const mates = [];
      for (let i = 1; i < led.length; i++) {
        const r = led[i];
        if (String(r[iHh] || '').trim() !== hh) continue;
        const k = String(r[iPop]).toUpperCase();
        if (named.has(k) || !nameOf[k]) continue;
        mates.push(nameOf[k]);
        if (mates.length >= 2) break;
      }
      if (mates.length) parts.push(`you share your home with ${mates.join(' and ')}`);
    }
    return parts.length ? parts.join('; ') + '.' : '';
  } catch (e) { return ''; }
}

// T1c (research.19) — bounded own-page prose READ-BACK, resonance-scored. MANDATORY fence
// (lib/memoryFence). Fails open (no page / API down -> { block: '', keys: [] }).
const PAGE_READBACK_N = 3;        // memories fed to the prompt (cap unchanged from blind-recency era)
const WEEK_PAGE_CAP = 8;          // pipeline.124 — this Cycle's own entries shown whole, up to this many
const PAGE_CANDIDATE_N = 15;      // reflections pulled as recall CANDIDATES (B4 v1 — scored, not blind)
const PAGE_REFLECTION_CAP = 320;  // per-reflection char cap (token bound)
async function loadOwnPageReadback(popId, recall) {
  try {
    // recentPage_ (recency via documents-list+get), NOT readPage_ (v4 search silently misses docs — S272).
    const res = await page.recentPage_(popId, PAGE_CANDIDATE_N, { skipTypes: ['show'] }); // pipeline.95 — show docs never use up the candidates
    const candidates = ((res && res.results) || [])
      // typed TENSION lines are not memories; a show record (pipeline.95) reaches the pilot as its own block, not a reflection
      // pipeline.110 — an office-position doc is a public statement of the office, not a private reflection: it
      // reaches the holder as their record (officeWall / the work wake's office-week block), never under this label
      .filter((r) => !['tension', 'show', 'office-position'].includes(String((r && r.metadata && r.metadata.type) || '')))
      // pipeline.112: a reporter's filing or grade is stored without its label; read back with its kind in front, as before
      .map((r) => {
        const raw = String((r && r.content) || ''), shown = String(pageLabels.recordLine(raw, r && r.metadata));
        return { text: shown.trim().slice(0, PAGE_REFLECTION_CAP), meta: (r && r.metadata) || null, kind: 'reflection', own: shown === raw };
      })
      .filter((c) => c.text);
    // latest milestone joins the candidate set (Design B4) — flat-mid affect, competes on context/staleness.
    if (recall && recall.milestone) candidates.push({ text: String(recall.milestone).trim().slice(0, PAGE_REFLECTION_CAP), meta: null, kind: 'milestone' });
    // Task 4 — resolved tensions + unlived entries (pre-composed upstream), same flat-mid footing.
    if (recall && recall.extraCandidates) candidates.push(...recall.extraCandidates);
    // pipeline.135 (2026-12-14): a citizen's own past words are read back whatever they are about
    if (!candidates.length) return { block: '', keys: [] };
    // B4 v1 (seams Task 2): score context-match + staleness + affect, seeded tiebreak — not blind most-recent-3.
    // pipeline.124 (builder 2026-12-03: "their entire week/cycle"): what they wrote this Cycle rides whole, oldest first;
    // the scored pick fills its usual three from what came before. The newest 15 hold this Cycle's entries (a citizen
    // wakes a few times a week at most); WEEK_PAGE_CAP bounds a week with more.
    const cyc = Number(recall && recall.cycle);
    const ofWeek = (c) => !!cyc && c.kind === 'reflection' && c.meta && Number(c.meta.cycle) === cyc;
    const week = candidates.filter(ofWeek).slice(0, WEEK_PAGE_CAP).reverse();
    const pick = resonance.selectMemories({
      popId, cycle: recall && recall.cycle, wake: recall && recall.wake,
      candidates: candidates.filter((c) => !ofWeek(c)), contextText: (recall && recall.contextText) || '', cap: PAGE_READBACK_N,
    });
    const prose = week.concat(pick.selected).map((c) => c.text).join('\n\n');
    if (!prose.trim()) return { block: '', keys: [] };
    // pipeline.135 — the citizen's own past reflections among the chosen (before this Cycle; not a filing or grade, which
    // carry a label; not a milestone, tension or unlived entry): raw, for the question bank's past_words
    const words = pick.selected.filter((c) => c.kind === 'reflection' && c.own).map((c) => c.text);
    return { block: memoryFence.wrap(prose, 'citizen-page:' + popId), keys: pick.keys, words }; // fenced — recalled prose never enters raw
  } catch (e) { return { block: '', keys: [] }; }
}

// The shaped-citizen pool from the ledger. opts (default = wake behavior, byte-identical):
//   shapedMin     deviation floor (0 lets any dialed citizen through — edition voicing)
//   lifeMinChars  lived-history floor
// engine.48 T10 — card-anchor slice: the wake reads the citizen's wd-citizen card (compiled by
// buildCitizenCards.js, derived-never-authored per ADR-0007) so reflections carry the FACTS of
// the life, not just temperament. Deterministic template-distill, NO LLM. list->GET route (v4
// search silently misses docs — citizenPage.recentPage_ S272 finding). Graceful '' always.
async function loadCardAnchor(popId) {
  try {
    const auth = { Authorization: 'Bearer ' + process.env.SUPERMEMORY_CC_API_KEY, 'Content-Type': 'application/json' };
    const API = 'https://api.supermemory.ai';
    // One 30s budget for the whole read (up to 8 list pages + the doc): the store hung 2026-11-11 06:30–08:15 and an
    // unbounded read held a wake until its 5-minute kill. Timed out, the catch below returns '' — no card this wake.
    const signal = AbortSignal.timeout(30000);
    let docId = null;
    for (let pageN = 1; pageN <= 8 && !docId; pageN++) {
      const lr = await fetch(API + '/v3/documents/list', {
        method: 'POST', headers: auth, signal,
        body: JSON.stringify({ containerTags: ['wd-citizens'], limit: 200, page: pageN }),
      });
      const lj = await lr.json();
      if (!lr.ok || lj.error) return '';
      const mems = lj.memories || lj.documents || [];
      for (const m of mems) {
        if (m && m.metadata && String(m.metadata.popid || '').toUpperCase() === popId) { docId = m.id; break; }
      }
      if (mems.length < 200) break;
    }
    if (!docId) return '';
    const gr = await fetch(API + '/v3/documents/' + docId, { method: 'GET', headers: auth, signal });
    const gj = await gr.json();
    const content = (gj && typeof gj.content === 'string') ? gj.content : '';
    if (!content.trim()) return '';
    // Distill: bio + life (carries marital) + fame + up to 3 newest appearance lines, cap ~600.
    const lines = content.split('\n');
    const grab = (prefix) => { const l = lines.find((x) => x.startsWith(prefix)); return l ? l.trim() : ''; };
    const out = [grab('Bio:'), grab('Life:'), grab('Fame:')].filter(Boolean);
    const ai = lines.findIndex((x) => x.trim() === 'APPEARANCES:');
    if (ai >= 0) {
      const apps = lines.slice(ai + 1).filter((x) => x.trim().startsWith('- ')).slice(0, 3).map((x) => x.trim());
      if (apps.length) out.push('Recently in the record: ' + apps.join(' '));
    }
    return out.join(' ').slice(0, 600);
  } catch (e) { return ''; }
}

// engine.48 T11 — voiced speech-texture: authored voice agents' "## Your Voice" section (cadence,
// verbal habits, motifs ONLY — biography and dial claims flow via card + dials so the authored
// file can't fight live drift, ADR-0014). Non-voiced citizens: ''.
function loadVoiceTexture(popId) {
  try {
    const dir = path.join(__dirname, '..', '.claude', 'agents');
    for (const d of fs.readdirSync(dir).filter((x) => x.startsWith('citizen-voice-'))) {
      let md;
      try { md = fs.readFileSync(path.join(dir, d, 'IDENTITY.md'), 'utf8'); } catch (e) { continue; }
      const m = md.match(/POP ID:\*{0,2}\s*(POP-\d{5})/);
      if (!m || m[1].toUpperCase() !== popId) continue;
      const sec = md.split(/^## Your Voice\s*$/m)[1];
      if (!sec) return '';
      const body = sec.split(/^## /m)[0];
      // headline phrases (the bolded leads) + the tone range line — habits, not biography
      const heads = [...body.matchAll(/\*\*([^*]+)\*\*/g)].map((x) => x[1].trim().replace(/\.$/, ''));
      const tone = heads.length ? heads.filter((h) => !/^Tone range$/i.test(h)) : [];
      const toneLine = (body.match(/\*\*Tone range:\*\*\s*([^\n]+)/) || [])[1] || '';
      const parts = tone.slice(0, 5).join('; ') + (toneLine ? '. Tone: ' + toneLine.trim() : '');
      return parts.slice(0, 300);
    }
    return '';
  } catch (e) { return ''; }
}

// engine.48 T12 — salience classes for the life tail (TAG_REGISTRY slot-eligible vs texture).
// Milestone/high-salience: life-stage + health lifecycle + conduct + advancement + edition
// citations. Everything else (Daily/PrevEvening/Weather/Holiday/Sports/Personal...) is texture.
// engine.338: `Question` — the builder's question to the citizen (applyGameNightMoments_) — is salient so the line stays in
// the life tail after the owed wake that carries it (agy F3).
// pipeline.110 (builder 2026-11-10: generic colour "start[s] to lose value if 'catered' events are wired" to a
// citizen's ledger line): the lines the engine writes on a citizen BECAUSE the sports feed named him (engine.208 —
// Sports-Played / -PlayedWin / -Injured / -Moved, Reputation) are his week, not texture, and hold a salient slot.
// Sports-Moved is NOT in the list: its pool is three lines about relocating and the engine draws it for any roster
// row (C115: Vinnie Keane's retirement). Holding it a slot would put that line in front of every wake. Builder's call.
// engine.381 (ruling 2026-12-08: the logged move line is the memory chain): the migration engine's own move line
// (Relocation-<Dial>-<Dir>-M, one writer) holds a salient slot; before, it was texture and left the wake a week later.
// engine.398: Crime-Hurt (hurt in one of the week's crimes) is the citizen's week, salient as a Setback is.
const SALIENT_TAG = /^(Sports-(Played|PlayedWin|Injured)|Reputation|Wedding|Birth|Death|Divorce|Retirement|Question|Graduation|Promotion|Health|Critical|Recovering|Hospitalized|Stabilized|Setback|Crime-Hurt|Recovery|Career-Transition|Career-Layoff|CivicRole-(Up|Down)-L|LifeEvent-(Promotion|Home)-(Up|Down)-(M|L)|Transgression-(Petty|Serious|Grave)|Resisted|Relocation-(Drive|Composure)-(Up|Down)-M|E\d+)$/i;

// The wake's five-line life block: up to 3 newest salient lines + newest texture, chronological.
// pipeline.93: a pinned line (an owed event's own line) always holds a slot. No pins = the old tail.
function pinMatches(pin, line) {
  // engine.333: a pin may carry several stamps — the engine's milestone writer stamps the ledger line `C<n>`
  // (generationalEventsEngine applyMilestone_, ES-1 S264) while every other writer stamps `Y<y>C<c>`; one event, two spellings.
  const stamps = Array.isArray(pin.stamps) && pin.stamps.length ? pin.stamps : [pin.stamp];
  const stamp = stamps.find((s) => line.startsWith(s + ' — '));
  if (stamp == null) return false;
  const body = line.slice(stamp.length + 3);
  return pin.body != null ? body === pin.body : pin.re.test(body);
}
const lineTag = (l) => ((l.match(/\[([^\]]+)\]/) || [])[1] || '').trim();
function lifeTailPlain(allLines) {
  const salient = allLines.filter((l) => SALIENT_TAG.test(lineTag(l))).slice(-3);
  const texture = allLines.filter((l) => !SALIENT_TAG.test(lineTag(l))).slice(-(5 - salient.length));
  const keep = new Set([...salient, ...texture]);
  return allLines.filter((l) => keep.has(l)).slice(-5).join('\n');
}
// Pins hold line occurrences (indices), so two identical lines are two events' evidence (codex round 3 F1).
function lifeTailOf(allLines, pins) {
  const pinned = new Set();
  for (const p of pins || []) {
    for (let i = allLines.length - 1; i >= 0; i--) if (!pinned.has(i) && pinMatches(p, allLines[i])) { pinned.add(i); break; }
  }
  if (!pinned.size) return lifeTailPlain(allLines);
  const free = allLines.map((l, i) => i).filter((i) => !pinned.has(i));
  const isSal = (i) => SALIENT_TAG.test(lineTag(allLines[i]));
  const nSal = Math.min(3, 5 - pinned.size);
  const salient = nSal > 0 ? free.filter(isSal).slice(-nSal) : [];
  const nTex = 5 - pinned.size - salient.length;
  const texture = nTex > 0 ? free.filter((i) => !isSal(i)).slice(-nTex) : [];
  const keep = new Set([...pinned, ...salient, ...texture]);
  return allLines.filter((l, i) => keep.has(i)).slice(-5).join('\n');
}

async function buildPool(opts) {
  const o = opts || {};
  const shapedMin = o.shapedMin != null ? o.shapedMin : SHAPED_MIN;
  const lifeMinChars = o.lifeMinChars != null ? o.lifeMinChars : LIFE_MIN_CHARS;
  // pipeline.73 step 1: a citizen with a lived event this Cycle joins under the shaped floor (builder
  // 2026-10-14: the floor lifts for news-grade events only) and is marked livedOnly, so no other slot
  // draws them. Absent option = today's pool, byte for byte.
  const include = o.include instanceof Set ? o.include : null;
  // engine.197 D1 — optional out-param: why rows did not reach the pool, so a skip is never silent.
  const stats = (o.stats && typeof o.stats === 'object') ? o.stats : null;
  const rows = await sheets.getRawSheetData('Simulation_Ledger');
  if (stats) Object.assign(stats, { rows: rows.length - 1, dial: 0, nameHood: 0, rule: 0 });
  const h = rows[0];
  const find = (n) => h.findIndex((x) => String(x).toLowerCase() === n.toLowerCase());
  const iPop = find('POPID'), iName = find('Name'), iFirst = find('First'), iLast = find('Last');
  const iNh = find('Neighborhood'), iDial = find('DialState'), iBirth = find('BirthYear'), iLife = find('LifeHistory');
  // The live ledger has NO Occupation column — the role lives in RoleType ("Center Fielder,
  // Oakland A's"). The Occupation lookup missed silently since S262 and every woken citizen
  // voiced as "a resident" (flattening caught by Mike on the Danny Horn Tier-1 test, S300).
  let iOcc = find('Occupation'); if (iOcc < 0) iOcc = find('RoleType');
  const iMem = find('MemoryRegisters'); // AX, S282 — B3 unlived register feeds recall candidates
  const iTrait = find('TraitProfile'); // engine.53 — archetype for journalist matching (additive)
  // engine.147 wake-pack seam — the family line + the posture reach the pool entry, so every
  // voice (wake / exchange / edition voice) renders them without a per-citizen sheet read.
  const iLin = find('LineageId'), iHh = find('HouseholdId');
  // engine.286 R2-6 (builder 2026-10-12): the citizen's own record reaches the voice.
  const iTier = find('Tier'), iInc = find('Income'), iNW = find('NetWorth'), iDebt = find('DebtLevel');
  const iFmr = find('FormerEmployerBizId');
  const iStat390 = find('Status'), iSince390 = find('UnemployedSinceCycle'), iLast390 = find('LastPay'); // engine.390
  const iEmp = find('EmployerBizId'); // engine.338: the next-chapter move routes "the club" off the employer of record
  const iStatus = find('Status');   // pipeline.131 Cut 7: the workplace is named only for an Active citizen
  const bizNames = loadBizNames();
  const bizOwners = loadBizOwners();
  const lines = await loadHeritageLines();
  const homes = await loadHouseholdHomes();
  const pool = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const dj = r[iDial];
    if (!dj || String(dj).trim().length < 5) { if (stats) stats.dial++; continue; }
    const cur = dials.currentDials(dj);
    if (!cur) { if (stats) stats.dial++; continue; }
    let livedOnly = false;
    if (dials.deviation(cur) < shapedMin) {
      if (!include || !include.has(String(r[iPop]).toUpperCase())) { if (stats) stats.rule++; continue; }
      livedOnly = true;
    }
    let baseDials = null, maneuver = null;
    try { const dp = JSON.parse(dj); baseDials = (dp && dp.base) || null; maneuver = (dp && dp.maneuver) || null; } catch (e) {} // T1a trajectory anchor; engine.157 posture memory
    const life = iLife >= 0 ? String(r[iLife] || '').trim() : '';
    if (life.length < lifeMinChars && !livedOnly && !(include && include.has(String(r[iPop]).toUpperCase()))) { if (stats) stats.rule++; continue; } // pipeline.73: the lived event itself grounds the wake
    const name = (iName >= 0 && r[iName]) ? r[iName] : [r[iFirst], r[iLast]].filter(Boolean).join(' ');
    const nh = iNh >= 0 ? r[iNh] : '';
    if (!name || !nh) { if (stats) stats.nameHood++; continue; }
    // engine.48 T12 — salience-weighted tail: up to 3 newest milestone-class lines (any age in
    // the raw window) + 2 newest texture lines, chronological order preserved. A wedding never
    // loses its slot to a mask-count (the flattening loop, S312 finding / S281 sibling).
    const allLines = life.split('\n').filter(Boolean);
    const lifeTail = lifeTailOf(allLines);
    pool.push({
      popId: String(r[iPop]).toUpperCase(), name, occ: iOcc >= 0 ? r[iOcc] : '', nh,
      // engine.338: the ledger's own First / Last and employer, so the wake can file an Advancement_Intake1 row by the
      // name the door matches (never a re-split of the display name)
      first: iFirst >= 0 ? String(r[iFirst] || '').trim() : '', last: iLast >= 0 ? String(r[iLast] || '').trim() : '',
      employerBizId: iEmp >= 0 ? String(r[iEmp] || '').trim() : '',
      formerEmployerBizId: iFmr >= 0 ? String(r[iFmr] || '').trim() : '', // engine.369: the job a retiree left
      outOfWork: outOfWorkOf390(iStat390 >= 0 ? r[iStat390] : '', iSince390 >= 0 ? r[iSince390] : ''), // engine.390: told they are out of work
      status: iStatus >= 0 ? String(r[iStatus] || '').trim() : '', // pipeline.135: Status Retired keeps its RoleType; the work question reads it
      // pipeline.131 Cut 7: the employer's name off the weekly Business_Ledger dump, Active rows only; an id minted since
      // the last dump resolves only after the next one and names nothing until then (agy F5 of the plan review)
      ...((() => {
        const n = employerNameFor(iStatus >= 0 ? r[iStatus] : '', iEmp >= 0 ? r[iEmp] : '', bizNames);
        return n ? { employerName: n } : {};
      })()),
      // pipeline.131 Cut 7: the businesses the Business_Ledger names them owner of, by the engine's own rule
      ...((() => {
        const o = ownedBy(String(r[iPop] || '').trim(), (iFirst >= 0 ? String(r[iFirst] || '').trim() : '') + ' ' + (iLast >= 0 ? String(r[iLast] || '').trim() : ''), bizOwners);
        if (!o.length) return {};
        const w = weeksFor(o, bizOwners); // engine.375 Task 4b: the week each owned business had, when the dump carries it
        return Object.keys(w).length ? { owns: o, ownsWeek: w } : { owns: o };
      })()),
      age: (iBirth >= 0 && r[iBirth]) ? (require('./citizenDerivation').currentSimYear() - Number(r[iBirth])) : '',
      cur, baseDials, life: lifeTail, lifeLines: allLines, eventMag: recentEventMagnitude(lifeTail),
      memReg: iMem >= 0 ? String(r[iMem] || '') : '',
      archetype: iTrait >= 0 ? ((String(r[iTrait] || '').match(/Archetype:(\w+)/) || [])[1] || '') : '',
      // engine.147 seam
      lineageId: iLin >= 0 ? String(r[iLin] || '').trim() : '',
      householdId: iHh >= 0 ? String(r[iHh] || '').trim() : '',
      line: (iLin >= 0 && r[iLin]) ? (lines[String(r[iLin]).trim()] || null) : null,
      maneuver,
      // engine.286 R2-6 — what the engine holds on this citizen (renderOwnRecord reads it)
      record: {
        tier: iTier >= 0 ? r[iTier] : '', income: iInc >= 0 ? r[iInc] : '',
        netWorth: iNW >= 0 ? r[iNW] : '', debtLevel: iDebt >= 0 ? r[iDebt] : '',
        outOfWork: outOfWorkOf390(iStat390 >= 0 ? r[iStat390] : '', iSince390 >= 0 ? r[iSince390] : ''),
        lastPay: iLast390 >= 0 ? r[iLast390] : '',
        home: (iHh >= 0 && r[iHh]) ? (homes[String(r[iHh]).trim()] || null) : null,
      },
      // engine.180: the cycle the posture last moved (a [Maneuver-*] line in the tail) — the wake slot reads it
      postureChangedCycle: dials.postureChangedCycle(lifeTail),
      ...(include ? { livedOnly, birthYear: iBirth >= 0 ? r[iBirth] : '', householdIdRaw: iHh >= 0 ? String(r[iHh] || '').trim() : '' } : {}),
    });
  }
  return pool;
}

// pipeline.131 Cut 7: the employer named on the wake — Active rows only, and only an id the dump resolves
function employerNameFor(status, bizId, bizNames) {
  if (String(status || '').trim().toUpperCase() !== 'ACTIVE') return null;
  const id = String(bizId || '').trim();
  return (id && bizNames.get(id)) || null;
}

// pipeline.131 Cut 7: BIZ_ID -> Name off output/beats/Business_Ledger.jsonl. Fail-soft — a missing or unreadable dump
// names no workplace and never throws (unlike spotPick's dumpRows); a bad line is skipped, not the rest of the file
// (agy Cut 7 review F1); the default dump is read once per process, never cached empty.
const BIZ_DUMP = path.join(__dirname, '..', 'output', 'beats', 'Business_Ledger.jsonl');
let _bizNames = null;
function loadBizNames(file) {
  const own = !file || file === BIZ_DUMP;
  if (own && _bizNames && _bizNames.size) return _bizNames;
  const out = new Map();
  let text = '';
  try { text = fs.readFileSync(file || BIZ_DUMP, 'utf8'); } catch (_) { /* no dump: no workplace named */ }
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let b;
    try { b = JSON.parse(line); } catch (_) { continue; }
    const id = String((b && b.BIZ_ID) || '').trim(), n = String((b && b.Name) || '').trim();
    if (id && n) out.set(id, n);
  }
  if (own && out.size) _bizNames = out;
  return out;
}

// pipeline.131 Cut 7 (builder 2026-12-08): who owns what, off the same dump, read by the engine's own Key_Personnel rule
// (parseKeyPersonnelOwners_, phase05-citizens/generationalWealthEngine.js — the owner-pay reader: a founder / owner /
// proprietor / principal tag, or a bare "POP-nnnnn Name"), loaded the way lib/spotPick.js loads engine rules. Fail-soft:
// no dump or no rule → nobody is told they own anything. → { byPop: Map pop → [{ name, biz }], byName: Map key → [biz] }
let _bizOwners = null;
function loadBizOwners(file) {
  const own = !file || file === BIZ_DUMP;
  if (own && _bizOwners) return _bizOwners;
  const out = { byPop: new Map(), byName: new Map(), week: new Map(), key: (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() };
  let parse = null;
  try {
    const vm = require('vm');
    const ctx = vm.createContext({ Logger: { log() {} } });
    const rel = 'phase05-citizens/generationalWealthEngine.js';
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', rel), 'utf8'), ctx, { filename: rel, timeout: 2000 });
    if (typeof ctx.parseKeyPersonnelOwners_ === 'function') { parse = ctx.parseKeyPersonnelOwners_; if (typeof ctx.ownerNameKey_ === 'function') out.key = ctx.ownerNameKey_; }
  } catch (_) { /* no rule: no owners */ }
  if (!parse) return out;
  let text = '';
  try { text = fs.readFileSync(file || BIZ_DUMP, 'utf8'); } catch (_) { return out; }
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    let b;
    try { b = JSON.parse(line); } catch (_) { continue; }
    const biz = String((b && b.Name) || '').trim();
    if (!biz) continue;
    const wk = String(b.Factors == null ? '' : b.Factors).trim(); // engine.375: the week cell; a dump from before it has none
    if (wk) out.week.set(biz, wk);
    let entries = [];
    try { entries = parse(b.Key_Personnel) || []; } catch (_) { continue; }
    for (const e of entries) {
      if (!e || !e.owner) continue;
      if (e.pop) { if (!out.byPop.has(e.pop)) out.byPop.set(e.pop, []); out.byPop.get(e.pop).push({ name: out.key(e.name), biz }); }
      else if (e.name) { const k = out.key(e.name); if (!out.byName.has(k)) out.byName.set(k, []); out.byName.get(k).push(biz); }
    }
  }
  if (own && (out.byPop.size || out.byName.size)) _bizOwners = out; // never cached empty (agy re-review §3.2)
  return out;
}

// The engine's resolveOwnerRow_ for one citizen: an id entry is theirs when the name beside it (if any) is theirs too;
// a name-only entry is theirs by exact name. Each business once, in dump order.
function ownedBy(pop, fullName, owners) {
  if (!owners || !owners.byPop) return [];
  const me = owners.key(fullName), seen = new Set(), out = [];
  for (const e of owners.byPop.get(pop) || []) if ((!e.name || e.name === me) && !seen.has(e.biz)) { seen.add(e.biz); out.push(e.biz); }
  for (const biz of (me && owners.byName.get(me)) || []) if (!seen.has(biz)) { seen.add(biz); out.push(biz); }
  return out;
}

// engine.375 Task 4b: { business name → its week cell } for the names a citizen owns; a business with no cell is left out
function weeksFor(names, owners) {
  const out = {};
  if (!owners || !owners.week) return out;
  for (const b of names || []) { const w = owners.week.get(b); if (w) out[b] = w; }
  return out;
}

// engine.147 wake-pack seam (bloodline-ascent plan §engine.156 "Pipeline seam") — the family
// line reaches the voice. One Heritage_Ledger read per pool build, header-resolved so the
// 16-column pre-engine.156 tab and the 23-column one both work (missing columns read as '').
// Fail-open {} — a missing tab never blocks a wake.
async function loadHeritageLines() {
  try {
    const rows = await sheets.getRawSheetData('Heritage_Ledger');
    if (!rows || rows.length < 2) return {};
    const h = rows[0].map((x) => String(x).trim());
    const out = {};
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const o = {};
      for (let k = 0; k < h.length; k++) if (h[k]) o[h[k]] = r[k] == null ? '' : r[k];
      const id = String(o.LineageId || '').trim();
      if (id) out[id] = o;
    }
    return out;
  } catch (e) { return {}; }
}

// engine.286 R2-6 — one Household_Ledger read per pool build: each active household's home.
// Fail-open {} — a missing tab never blocks a wake.
async function loadHouseholdHomes() {
  try {
    const rows = await sheets.getRawSheetData('Household_Ledger');
    if (!rows || rows.length < 2) return {};
    const h = rows[0].map((x) => String(x).trim());
    const at = (n) => h.indexOf(n);
    const iId = at('HouseholdId'), iType = at('HousingType'), iPay = at('MonthlyRent'), iInc = at('HouseholdIncome'),
      iHood = at('Neighborhood'), iStat = at('Status');
    const out = {};
    for (let i = 1; i < rows.length; i++) {
      const r = rows[i];
      const id = String(r[iId] || '').trim();
      if (!id || (iStat >= 0 && String(r[iStat] || '').toLowerCase() !== 'active')) continue;
      out[id] = { type: String(r[iType] || '').toLowerCase(), monthly: r[iPay], householdIncome: r[iInc], hood: r[iHood] };
    }
    return out;
  } catch (e) { return {}; }
}

// engine.286 R2-6 (builder 2026-10-12, verbatim: "The citizen can absolutely know their data
// the engine holds on them. LLMs only see things on your side as numbers so it's just telling
// them who they are."). The citizen's OWN record, with its numbers, as who they are. Only this
// citizen's own fields — never another citizen's numbers. Blank or non-numeric fields are left
// out, never guessed. Pure: a function of the pool entry.
const money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const num = (v) => (v === '' || v == null || !isFinite(Number(String(v).replace(/[$,\s]/g, '')))) ? null : Number(String(v).replace(/[$,\s]/g, ''));
function renderOwnRecord(entry) {
  const rec = entry && entry.record;
  if (!rec) return '';
  const parts = [];
  const tier = num(rec.tier);
  if (tier >= 1 && tier <= 4) parts.push(`Tier ${tier} of 4 (Tier 1 is the top).`);
  const inc = num(rec.income);
  // engine.390: out of work, the income is the unemployment benefit (U1), then nothing
  if (inc !== null && rec.outOfWork) parts.push(inc > 0 ? `Out of work; an unemployment benefit of ${money(inc)} a year.` : 'Out of work; the benefit has run out, no income right now.');
  else if (inc !== null) parts.push(inc > 0 ? `Income ${money(inc)} a year.` : 'No income right now.');
  const nw = num(rec.netWorth);
  if (nw !== null) parts.push(`Savings ${money(nw)}.`);
  const debt = num(rec.debtLevel);
  if (debt !== null) parts.push(debt > 0 ? `Debt level ${debt} of 6.` : 'No debt.');
  const h = rec.home;
  if (h && (h.type === 'owned' || h.type === 'rented')) {
    const pay = num(h.monthly), hhInc = num(h.householdIncome);
    const where = h.hood ? ` in ${h.hood}` : '';
    let line = h.type === 'owned' ? `You own your home${where}` : `You rent${where}`;
    if (pay !== null && pay > 0) {
      line += `: ${money(pay)} a month ${h.type === 'owned' ? 'on the mortgage' : 'in rent'}`;
      if (hhInc !== null && hhInc > 0) {
        const share = (pay * 12) / hhInc;
        line += `, ${Math.round(share * 100)}% of your household's ${money(hhInc)} a year${share > 0.5 ? ' — over half' : ''}`;
      }
    }
    parts.push(line + '.');
  }
  return parts.length ? 'Your record — what the city holds on you: ' + parts.join(' ') : '';
}

// Plain-language standing — what the family holds and how the citizen is playing, as a person
// would say it. No engine number HERE: no score, no LIN- id, no tier token — the family line
// stays words. (engine.286 R2-6: the citizen's own numbers now ride renderOwnRecord, above.)
// The engine is the cause; the voice gets the feeling (feedback_canon-is-color-not-data-echo).
// Hold renders nothing (engine.157 — hold is silence). Pure: a function of the pool entry.
const TIER_PHRASE = {
  founding: 'a founding name — on the books, not yet a standing',
  established: 'established — roots deep enough to notice',
  prominent: 'prominent — a name people in this city know',
  dynasty: 'a dynasty — one of the names this city is built around',
};
const GOAL_PHRASE = { // mirrors maneuverGoalPhrase_ (phase05-citizens/maneuverEngine.js), second person
  establish: 'a place of your own first',
  home: 'the house first',
  wealth: 'the money next',
  tenure: 'the name to keep',
  revive: 'the name to bring back',
};
function simTag(cycle) {
  const c = Number(cycle);
  if (!c || c < 1) return '';
  return 'Y' + (Math.floor((c - 1) / 52) + 1) + 'C' + (((c - 1) % 52) + 1);
}
function renderStanding(entry) {
  const parts = [];
  const line = entry && entry.line;
  if (line && String(line.FamilyName || '').trim()) {
    const fam = String(line.FamilyName).trim();
    const status = String(line.Status || '').trim().toLowerCase();
    const tier = String(line.HeritageTier || '').trim().toLowerCase();
    const founded = simTag(line.FoundedCycle);
    let s = `Your family, the ${fam} line, is on the city's ledger`;
    if (founded) s += ` (since ${founded})`;
    if (status === 'dormant') {
      s += ' — but the name has gone quiet; nobody is carrying it right now';
    } else if (TIER_PHRASE[tier]) {
      s += `: ${TIER_PHRASE[tier]}`;
      const tt = Number(line.TierTenure);
      if (tt >= 8) s += `, and it has held that ${tt >= 52 ? 'for years' : 'a good while'}`;
      const peak = String(line.PeakTier || '').trim().toLowerCase();
      if (peak && peak !== tier && TIER_PHRASE[peak]) s += `; it once stood ${peak}`;
    }
    const holds = [];
    const homes = Number(line.HomesOwned) || 0;
    let biz = 0; try { const b = JSON.parse(line.BusinessesOwned || '[]'); biz = Array.isArray(b) ? b.length : 0; } catch (e) {}
    if (homes) holds.push(homes > 1 ? `${homes} homes` : 'a home');
    if (biz) holds.push(biz > 1 ? `${biz} businesses` : 'a business');
    const gens = Number(line.Generations) || 0;
    if (gens >= 2) holds.push(`${gens} generations under one name`);
    if (holds.length) s += `. The family holds ${holds.join(', ')}`;
    parts.push(s + '.');
  }
  const m = entry && entry.maneuver;
  if (m && typeof m === 'object') {
    const p = String(m.p || '').toLowerCase();
    const g = GOAL_PHRASE[String(m.g || '').toLowerCase()] || '';
    if (p === 'climb') parts.push(`Lately you've been playing to climb${g ? ' — ' + g : ''}.`);
    else if (p === 'retreat') parts.push(`Lately you've been pulling in, protecting what you hold${g ? ' — ' + g + ' can wait' : ''}.`);
    else if (p === 'hold' && g) parts.push(`What you're playing for, when the moment comes: ${g}.`); // engine.180: the goal reaches a hold too
  }
  // engine.180 (S438): what the last stretch threw at you — pressure and the named
  // events as words (never a number); ambient tints stay out.
  const thrownWords = dials.thrown(entry && entry.life);
  if (thrownWords) parts.push(`What the last stretch threw at you: ${thrownWords}.`);
  return parts.join(' ');
}

// engine.102 W3 (wake-perception health read, kimi amendment 2) — the citizen's CURRENT
// health state straight from the ledger row: Status (only when it is a tracked health
// state), HealthCause, StatusStartCycle. The wake crons read bonds and LifeHistory
// milestones; this is the direct "you are in a hospital bed NOW" read the loop doctrine
// requires — a hospitalized citizen wakes changed, not just row-changed. Fail-open ''.
const HEALTH_STATES = /^(hospitalized|injured|serious-condition|recovering|critical)$/i;
async function loadHealthState(popId) {
  try {
    const rows = await sheets.getRawSheetData('Simulation_Ledger');
    if (!rows || rows.length < 2) return '';
    const h = rows[0];
    const col = (n) => h.findIndex((x) => String(x).toLowerCase() === n.toLowerCase());
    const iPop = col('POPID'), iStatus = col('Status'), iCause = col('HealthCause'), iStart = col('StatusStartCycle');
    if (iPop < 0 || iStatus < 0) return '';
    for (let i = 1; i < rows.length; i++) {
      if (String(rows[i][iPop]).toUpperCase() !== String(popId).toUpperCase()) continue;
      const status = String(rows[i][iStatus] || '').trim();
      if (!HEALTH_STATES.test(status)) return '';
      const cause = iCause >= 0 ? String(rows[i][iCause] || '').trim() : '';
      const since = iStart >= 0 ? String(rows[i][iStart] || '').trim() : '';
      const phrase = status.toLowerCase() === 'recovering' ? 'recovering' :
                     status.toLowerCase() === 'hospitalized' ? 'in the hospital' :
                     status.toLowerCase() === 'critical' ? 'in critical condition' :
                     status.toLowerCase() === 'injured' ? 'recovering from an injury' :
                     'living with a serious medical condition';
      return `You are currently ${phrase}${cause ? ` (${cause})` : ''}${since ? `, since cycle ${since}` : ''}.`;
    }
    return '';
  } catch (e) { return ''; }
}

async function coResidents(nh, selfPop) {
  const ledgerObjs = await sheets.getSheetAsObjects('Simulation_Ledger');
  const mapObjs = await sheets.getSheetAsObjects('Neighborhood_Map').catch(() => []);
  const slicer = createSlicer({ ledger: ledgerObjs, neighborhoodMap: mapObjs, residentCap: RESIDENT_CAP + 4 });
  const sl = slicer.slice(nh);
  if (!sl || !sl.residents) return [];
  // names ONLY (grounding / anti-confabulation) — NO metrics (no-engine-aggregates-in-voice rule)
  return sl.residents.filter((rr) => String(rr.popId).toUpperCase() !== selfPop).slice(0, RESIDENT_CAP);
}

// ---------------------------------------------------------------------------
// pipeline.73 step 1 — THE LIVED EVENTS (builder 2026-10-14: news-grade life events only — birth,
// death, retirement, hospital stay or recovery, promotion). Since engine.197 (builder 2026-10-17) they
// no longer buy a wake slot: the lottery draws, and livedFor hands the drawn citizen their own event.
// Each kind is read from the record that proves it, not from a tag alone (codex 2026-10-14):
//   birth       LifeHistory_Log [Birth] "welcomed a new child" — the parent; the newborn's "born to" line is not a wake
//   retirement  LifeHistory_Log [Retirement]
//   promotion   LifeHistory_Log [Promotion] — the career writer's completed raise (a held LifeEvent break is not one)
//   hospital    Hospital_Ledger AdmitCycle / DischargeCycle — the stay itself; Health / Recovering tags also carry colds
//   death       LifeHistory_Log [Death] → the survivor (builder: "the household (or bond) row that carries the loss"):
//               spouse, then household, then child, then parent, then the strongest active bond
// An event's id is kind:subject:cycle. Window = this Cycle and the one before, so an event pending at the
// Sunday rollover still wakes. A lived wake spends its event only after the page write lands.
// ---------------------------------------------------------------------------
const LIVED_WINDOW = 1;            // Cycles back from the current one an unspent event still waits

const hdr = (rows) => { const h = (rows && rows[0]) || []; return (n) => h.findIndex((x) => String(x).toLowerCase() === n.toLowerCase()); };
const ids = (v) => String(v || '').split(/[,;\s]+/).map((x) => x.trim().toUpperCase()).filter((x) => /^POP-\d{5}$/.test(x));

// Pure: the Cycle's lived events, one recipient each. Inputs are raw sheet arrays (header row first).
function livedEventsFrom(src, cycle) {
  const out = [];
  const cyc = Number(cycle);
  if (!cyc) return out;
  const seenId = {};
  const uid = (base) => { const n = seenId[base] = (seenId[base] || 0) + 1; return n === 1 ? base : base + '#' + n; }; // two same-kind events in one Cycle keep two receipts
  const inWindow = (c) => { const n = Number(c); return n >= cyc - LIVED_WINDOW && n <= cyc; };
  const log = src.log || [];
  const L = hdr(log), lPop = L('POPID'), lTag = L('EventTag'), lText = L('EventText'), lCyc = L('Cycle');
  const deaths = [];
  for (let i = 1; i < log.length; i++) {
    const r = log[i];
    if (!inWindow(r[lCyc])) continue;
    const tag = String(r[lTag] || '').trim(), text = String(r[lText] || '').trim(), pop = String(r[lPop] || '').toUpperCase(), c = Number(r[lCyc]);
    if (!/^POP-\d{5}$/.test(pop)) continue;
    if (BOOKKEEPING_PREFIX.test(text)) continue; // "Emerged into Tier-4 in …" rides the Promotion tag; it is the ledger's bookkeeping, not a raise
    let kind = null;
    if (/^Birth$/i.test(tag) && /welcomed a new child/i.test(text)) kind = 'birth';
    else if (/^Retirement$/i.test(tag)) kind = 'retirement';
    else if (/^Promotion$/i.test(tag)) kind = 'promotion';
    else if (/^Death$/i.test(tag)) { deaths.push({ pop, c }); continue; }
    if (kind) out.push({ id: uid(`${kind}:${pop}:${c}`), kind, cycle: c, subject: pop, recipients: [{ pop, rel: 'self' }], text });
  }
  const hosp = src.hospital || [];
  const H = hdr(hosp), hPop = H('POPID'), hAdm = H('AdmitCycle'), hDis = H('DischargeCycle'), hCause = H('Cause'), hId = H('AdmissionId');
  for (let i = 1; i < hosp.length; i++) {
    const r = hosp[i], pop = String(r[hPop] || '').toUpperCase();
    if (!/^POP-\d{5}$/.test(pop) || String(r[hId] || '') === 'AdmissionId') continue; // a repeated header row is not a stay
    const cause = String(r[hCause] || '').trim();
    const aid = String(r[hId] || '').trim() || pop;
    if (inWindow(r[hAdm])) out.push({ id: uid(`hospital:${aid}:${Number(r[hAdm])}:in`), kind: 'hospital', cycle: Number(r[hAdm]), subject: pop, recipients: [{ pop, rel: 'self' }], phase: 'admitted', cause });
    if (String(r[hDis] || '').trim() && inWindow(r[hDis])) out.push({ id: uid(`hospital:${aid}:${Number(r[hDis])}:out`), kind: 'hospital', cycle: Number(r[hDis]), subject: pop, recipients: [{ pop, rel: 'self' }], phase: 'discharged', cause });
  }
  if (deaths.length) {
    const ar = src.archive || [], A = hdr(ar);
    const aPop = A('POPID'), aFirst = A('First'), aLast = A('Last'), aHh = A('HouseholdId'), aSp = A('SpouseId'), aKids = A('ChildrenIds'), aPar = A('ParentIds');
    const led = src.ledger || [], G = hdr(led), gPop = G('POPID'), gHh = G('HouseholdId'), gSt = G('Status');
    const living = new Map();
    for (let i = 1; i < led.length; i++) {
      const st = String(led[i][gSt] || '').toLowerCase();
      if (st === 'deceased' || st === 'archived') continue;
      living.set(String(led[i][gPop] || '').toUpperCase(), led[i]);
    }
    const bonds = src.bonds || [], B = hdr(bonds), bA = B('CitizenA'), bB = B('CitizenB'), bI = B('Intensity'), bS = B('Status');
    for (const d of deaths) {
      const row = ar.slice(1).find((x) => String(x[aPop] || '').toUpperCase() === d.pop);
      const name = row ? [row[aFirst], row[aLast]].filter(Boolean).join(' ').trim() : '';
      const cand = [];
      const add = (p, rel) => { if (p && p !== d.pop && living.has(p) && !cand.some((c) => c.pop === p)) cand.push({ pop: p, rel }); };
      if (row) {
        ids(row[aSp]).forEach((x) => add(x, 'spouse'));
        const hh = String(row[aHh] || '').trim();
        if (hh) [...living.entries()].filter(([p, r]) => String(r[gHh] || '').trim() === hh).map(([p]) => p).sort().forEach((x) => add(x, 'household'));
        ids(row[aKids]).sort().forEach((x) => add(x, 'parent'));
        ids(row[aPar]).sort().forEach((x) => add(x, 'child'));
      }
      if (bA >= 0) {
        const bl = [];
        for (let i = 1; i < bonds.length; i++) {
          const b = bonds[i]; if (String(b[bS] || '').toLowerCase() !== 'active') continue;
          const a = String(b[bA] || '').toUpperCase(), z = String(b[bB] || '').toUpperCase();
          const other = a === d.pop ? z : z === d.pop ? a : null;
          if (other) bl.push({ p: other, n: Number(b[bI]) || 0 });
        }
        bl.sort((x, y) => (y.n - x.n) || (x.p < y.p ? -1 : 1)).forEach((x) => add(x.p, 'bond'));
      }
      if (cand.length && name) out.push({ id: uid(`death:${d.pop}:${d.c}`), kind: 'death', cycle: d.c, subject: d.pop, recipients: cand, deceasedName: name });
    }
  }
  return out;
}

// Pure: the line the lived wake hands the voice. Plain words, no ids, no numbers.
const SAFE_CAUSE = /^[a-z][a-z ,'-]{2,60}$/i; // Hospital_Ledger Cause also takes raw HealthCause from reconciliation — prose only reaches the voice
function renderLivedLine(ev, cycle, rel) {
  if (!ev) return '';
  const when = Number(ev.cycle) === Number(cycle) ? 'This week' : 'Last week';
  const cause = SAFE_CAUSE.test(String(ev.cause || '').trim()) ? String(ev.cause).trim() : '';
  const name = /^[A-Za-z][A-Za-z .'-]{1,60}$/.test(String(ev.deceasedName || '')) ? ev.deceasedName : '';
  switch (ev.kind) {
    case 'death': {
      const who = { spouse: 'your spouse', household: 'who shared your home', parent: 'your parent', child: 'your child', bond: 'someone close to you' }[rel || (ev.recipients && ev.recipients[0] && ev.recipients[0].rel)] || 'someone close to you';
      return name ? `${when}, ${name}, ${who}, died` : `${when}, someone close to you died`;
    }
    case 'hospital': return ev.phase === 'admitted'
      ? `${when} you were admitted to the hospital${cause ? ' after ' + cause : ''}`
      : `${when} you came home from the hospital${cause ? ' after ' + cause : ''}`;
    case 'birth': return `${when} you welcomed a new child into your family`;
    case 'retirement': return `${when} you retired`;
    case 'promotion': return `${when} you were promoted at work`;
    default: return '';
  }
}

// engine.197 (builder 2026-10-17: "we have enough purpose behind a cron wake to avoid giving
// preferential treatment") — a lived event is perception, not priority. Pure: the drawn citizen's
// own unspent event, or null. Spent per recipient ("eventId:POPID"), so each survivor of a death and
// each parent of a birth perceives it once; a bare "eventId" receipt left by the retired lived slot
// counts as spent for every recipient. Newest Cycle first, ties by id.
function livedSpentKey(eventId, popId) { return eventId + ':' + popId; }
function livedFor(popId, events, state, prefer) {
  const spent = (state && state.livedSpent) || {};
  const pop = String(popId || '').toUpperCase();
  const first = (ev) => (prefer && prefer(ev) ? 1 : 0); // pipeline.93: an owed admission outranks a newer lived event
  const mine = (events || [])
    .map((ev) => ({ ev, r: (ev.recipients || []).find((x) => x.pop === pop) }))
    .filter((m) => m.r && !spent[m.ev.id] && !spent[livedSpentKey(m.ev.id, pop)])
    .sort((a, b) => (first(b.ev) - first(a.ev)) || (b.ev.cycle - a.ev.cycle) || (a.ev.id < b.ev.id ? -1 : 1));
  return mine.length ? { event: mine[0].ev, rel: mine[0].r.rel } : null;
}

// engine.197 — the wake's state after a landed page write. Pure on the state object it is handed:
// spends the drawn citizen's event under eventId:POPID (value = Cycle, for the existing 3-Cycle expiry),
// ages old receipts out, and drops the retired rotation state (100-recent list, lived Cycle cap).
// Returns the key spent, or null.
function recordLivedSpend(state, lived, popId, cycle) {
  delete state.recent; delete state.livedCount;
  if (!lived || !lived.event) return null;
  const key = livedSpentKey(lived.event.id, String(popId).toUpperCase());
  state.livedSpent = state.livedSpent || {};
  state.livedSpent[key] = cycle;
  for (const k of Object.keys(state.livedSpent)) if (Number(state.livedSpent[k]) < cycle - 3) delete state.livedSpent[k];
  return key;
}

// engine.197 — the wake's whole selection. Pure. A forced POPID present in the pool wins; otherwise
// one seeded draw over the whole pool, weight 1 + 2·eventMag (builder 2026-10-17: the dial-distance
// weight, the 100-recent lockout and the voiced / lived / posture slots are gone). The seed carries
// the Central date: a Cycle spans ~7 days, and a cycle+wake seed alone drew one citizen all week.
function wakeSeedKey(cycle, wake, centralDate) { return 'select:' + cycle + ':' + wake + ':' + centralDate; }
function selectWakeCitizen(pool, opts) {
  const o = opts || {};
  if (!pool || !pool.length) return null;
  if (o.forcePop) {
    const forced = pool.find((p) => p.popId === String(o.forcePop).toUpperCase());
    if (forced) return { c: forced, slot: 'forced' };
  }
  // pipeline.95 — a pilot's reserved wake comes first: its own reserve, on top of the owed one (builder 2026-10-30).
  const showRes = Number(o.showReserve) || 0;
  if (showRes > 0 && (Number(o.showUsed) || 0) < showRes && o.showReady && o.showReady.length) {
    const top = pool.find((p) => p.popId === o.showReady[0].pop);
    if (top) return { c: top, slot: 'show' };
  }
  const reserve = Number(o.owedReserve) || 0;
  if (reserve > 0 && (Number(o.owedUsed) || 0) < reserve && o.owedReady && o.owedReady.length) {
    const top = pool.find((p) => p.popId === o.owedReady[0].pop);
    if (top) return { c: top, slot: 'owed' };
  }
  // engine.356 cut C (builder 2026-12-04: "A. A reserved turn") — an owed spot ask: its own reserve, after show and owed.
  const spotRes = Number(o.spotReserve) || 0;
  if (spotRes > 0 && (Number(o.spotUsed) || 0) < spotRes && o.spotReady && o.spotReady.length) {
    const top = pool.find((p) => p.popId === o.spotReady[0].pop);
    if (top) return { c: top, slot: 'spot' };
  }
  const weights = pool.map((p) => 1 + (Number(p.eventMag) || 0) * 2);
  const total = weights.reduce((sum, w) => sum + w, 0);
  let x = (_hash53(String(o.seedKey), 0x5eed) % Math.max(1, Math.floor(total * 1000))) / 1000;
  for (let i = 0; i < pool.length; i++) {
    if (x < weights[i]) return { c: pool[i], slot: 'rotation' };
    x -= weights[i];
  }
  return { c: pool[0], slot: 'rotation' };
}

// ---------------------------------------------------------------------------
// pipeline.93 — owed responses (builder 2026-10-29, plan docs/plans/2026-10-29-owed-responses.md).
// A listed event hitting a named citizen holds them one of R reserved wakes a Cycle. Owed picks
// WHO wakes, never what they are told: the event reaches the voice as their own life line (pinned
// in the life block), and nothing asks for a response. Derived each wake from the record that
// proves the event; the state file holds only receipts.
// ---------------------------------------------------------------------------
const OWED_RESERVE = 6;     // ruled 6 a Cycle (the crons run this tree)
const OWED_WINDOW = 2;      // the event's own Cycle and the next; then the mark lapses
const OWED_STAKE_BAR = 1000; // a wager over this owes, won or lost
const OWED_WIN_BAR = 500;    // net winnings over this owe

// Chaos severity is the config's own: vehicle|outcome → { severity, tag, display }.
function chaosOutcomeIndex(configs) {
  const idx = {};
  for (const v of configs || []) {
    for (const oc of v.textureOutcomes || []) {
      idx[v.name + '|' + oc.outcome] = { severity: oc.severity, tag: oc.lifeHistoryTag || '', display: v.displayName || v.name };
    }
  }
  return idx;
}

// Columns each record must carry; a missing one is a loud skip, never a quiet empty (codex F5).
// engine.333 (builder 2026-11-07: "retirement should join the reserve"): LifeHistory_Log is the fifth source — a
// bare `Retirement` EventTag (the milestone writers' tag; a piped sports tag is texture, not a milestone) in the
// window owes the citizen a wake, pinned on their own `[Retirement]` life line. The same read the wake's loadLifeArc
// already makes; as an owed tab, a failed read holds tier-2 absorption that wake like any other.
const OWED_TABS = { chaos: 'Chaos_Cars', casino: 'Casino_Ledger', hospital: 'Hospital_Ledger', judicial: 'Judicial_Ledger', milestone: 'LifeHistory_Log' };
const OWED_COLS = {
  chaos: ['CycleId', 'VehicleType', 'TargetScope', 'TargetId', 'DiceOutcome'],
  casino: ['WagerId', 'POPID', 'CycleSettled', 'Status', 'Stake', 'Payout'],
  hospital: ['POPID', 'AdmitCycle'],
  judicial: ['POPID', 'ArrestCycle', 'SourceSystem'],
  milestone: ['POPID', 'EventTag', 'Cycle'],
};
// Milestone tags that owe a wake, by exact bare tag → the life line they pin. One entry per citizen per tag per Cycle.
// engine.338: a bare `Question` tag (the feed's `question` trigger — the builder asks, the Notes cell verbatim) owes the wake
// that carries the question; the citizen's answer is the structured MOVE line lib/nextChapter.js reads. A citizen owed both
// a retirement and a question in one window gets ONE wake carrying both pins (the builder's own picture).
const OWED_MILESTONES = { retirement: { tag: /^Retirement$/i, pin: /^\[Retirement\]/ }, question: { tag: /^Question$/i, pin: /^\[Question\]/ } };
// The casino writer's lines by settled status (casinoLedgerEngine casinoLine_ + its two Setback variants), so a
// win never pins a loss's line or the reverse (codex F2). Two same-status slips in one Cycle write one identical line.
const CASINO_PIN = {
  // engine.350: the settled line carries its size ([Casino-Win-M], [Casino-Loss-L]); the bare form is the lines before it
  // engine.373: a sized line is matched by its tag (its sentence now names the bet and the money, drawn from the ECL);
  // the bare [Casino] and the [Setback] sentences keep their opening words.
  'settled-win': /^\[Casino-Win-[SML]\] |^\[Casino\] the window paid/,
  'settled-loss': /^\[Casino-Loss-[SML]\] |^\[(Casino|Setback)\] the (slip came back empty|window took the last of it)/,
};

// Pure. Records (raw sheet rows with headers) → { owed: [{ id, pop, kind, tier, cycle, pin }], skipped: [reason], unknownTabs }.
// tier 1 = the ruled classes; tier 2 = a low-severity chaos hit on a citizen (absorbs only when no tier 1 fired).
// unknownTabs = a tab not read, or read without its columns: what it holds is unknown, not empty (codex re-review F2).
function owedFrom(rec, cycle, chaosIdx) {
  const cyc = Number(cycle);
  const inWin = (c) => Number.isFinite(c) && c > 0 && c <= cyc && c > cyc - OWED_WINDOW;
  const owed = [], skipped = [], unknownTabs = [];
  const pop = (v) => String(v || '').trim().toUpperCase();
  const table = (k) => {
    const t = rec && rec[k];
    if (!Array.isArray(t) || !t.length) { unknownTabs.push(OWED_TABS[k]); return null; }
    const H = hdr(t);
    const missing = OWED_COLS[k].filter((c) => H(c) < 0);
    if (missing.length) { skipped.push(`${OWED_TABS[k]}: no ${missing.join(', ')} column — nothing read from it`); unknownTabs.push(OWED_TABS[k]); return null; }
    return t.length > 1 ? { rows: t.slice(1), H } : null;
  };

  const ch = table('chaos');
  if (ch) {
    const H = ch.H, iC = H('CycleId'), iE = H('EventId'), iV = H('VehicleType'), iS = H('TargetScope'), iT = H('TargetId'), iO = H('DiceOutcome');
    for (const r of ch.rows) {
      if (String(r[iS] || '').trim().toLowerCase() !== 'citizen') continue;
      const c = Number(r[iC]);
      if (!inWin(c)) continue;
      const info = chaosIdx[String(r[iV] || '').trim() + '|' + String(r[iO] || '').trim()];
      if (!info) { skipped.push(`chaos ${(iE >= 0 && r[iE]) || '?'}: ${r[iV]}|${r[iO]} not in the chaos config`); continue; }
      owed.push({ id: 'chaos:' + ((iE >= 0 && r[iE]) || c + ':' + pop(r[iT]) + ':' + r[iO]), pop: pop(r[iT]), kind: 'chaos', tier: info.severity === 'high' ? 1 : 2, cycle: c,
        // engine.395 (agy diff F1): the line's words come from the line library now (Task 6) — pin the old exact line
        // as the outcome's dial-tag line that week, whatever its words (the casino pin precedent, CASINO_PIN)
        pin: { stamp: simTag(c), re: new RegExp('^\\[' + String(info.tag).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\] ') } });
    }
  }

  const ca = table('casino');
  if (ca) {
    const H = ca.H, iW = H('WagerId'), iP = H('POPID'), iC = H('CycleSettled'), iSt = H('Status'), iK = H('Stake'), iY = H('Payout');
    for (const r of ca.rows) {
      const st = String(r[iSt] || '').trim().toLowerCase();
      if (!CASINO_PIN[st]) continue;
      const c = Number(r[iC]);
      if (!inWin(c) || !pop(r[iP])) continue;
      const stake = Number(r[iK]) || 0, net = (Number(r[iY]) || 0) - stake;
      if (!(stake > OWED_STAKE_BAR || (st === 'settled-win' && net > OWED_WIN_BAR))) continue;
      owed.push({ id: 'casino:' + r[iW], pop: pop(r[iP]), kind: 'casino', tier: 1, cycle: c, pin: { stamp: simTag(c), re: CASINO_PIN[st] } });
    }
  }

  const ho = table('hospital');
  if (ho) {
    const H = ho.H, iA = H('AdmissionId'), iP = H('POPID'), iC = H('AdmitCycle');
    for (const r of ho.rows) {
      const c = Number(r[iC]);
      if (!inWin(c) || !pop(r[iP])) continue;
      owed.push({ id: 'hospital:' + ((iA >= 0 && r[iA]) || c + ':' + pop(r[iP])), pop: pop(r[iP]), kind: 'hospital', tier: 1, cycle: c, pin: null }); // shown by the lived admission line
    }
  }

  const ju = table('judicial');
  if (ju) {
    const H = ju.H, iK = H('CaseId'), iP = H('POPID'), iC = H('ArrestCycle'), iSrc = H('SourceSystem');
    for (const r of ju.rows) {
      const c = Number(r[iC]);
      if (!inWin(c) || !pop(r[iP])) continue;
      const id = 'judicial:' + ((iK >= 0 && r[iK]) || c + ':' + pop(r[iP]));
      // judicialLifecycle's reconcile opens a case for a detention whose row was lost — bookkeeping, not a new arrest (codex F3)
      if (iSrc >= 0 && String(r[iSrc] || '').trim().toLowerCase() === 'reconcile') { skipped.push(`${id}: a reconcile row, not a new arrest`); continue; }
      owed.push({ id, pop: pop(r[iP]), kind: 'judicial', tier: 1, cycle: c, pin: { stamp: simTag(c), re: /^\[Transgression-/ } });
    }
  }

  const ms = table('milestone');
  if (ms) {
    const H = ms.H, iP = H('POPID'), iTag = H('EventTag'), iC = H('Cycle');
    const seen = new Set();
    for (const r of ms.rows) {
      const c = Number(r[iC]);
      if (!inWin(c) || !pop(r[iP])) continue;
      const tag = String(r[iTag] || '').trim();
      for (const key of Object.keys(OWED_MILESTONES)) {
        if (!OWED_MILESTONES[key].tag.test(tag)) continue;
        const id = 'milestone:' + key + ':' + pop(r[iP]) + ':c' + c; // the canonical key, so two writers' casings are one event
        if (seen.has(id)) continue; // two log rows for one milestone in one Cycle owe one wake
        seen.add(id);
        // two stamps: the feed milestone's `Y<y>C<c>` (inWorldStamp_) and applyMilestone_'s bare `C<n>`
        owed.push({ id, pop: pop(r[iP]), kind: 'milestone', milestone: key, tier: 1, cycle: c, pin: { stamp: simTag(c), stamps: [simTag(c), 'C' + c], re: OWED_MILESTONES[key].pin } });
      }
    }
  }
  return { owed, skipped, unknownTabs };
}

function isOwedSpent(state, id) { return !!((state && state.owedSpent) || {})[id]; }

// A hospital mark reaches the voice through the lived line, and only when the lived pick is that admission (codex F1).
function owedLivedPrefer(e) {
  return (ev) => !!ev && ev.kind === 'hospital' && ev.phase === 'admitted' && Number(ev.cycle) === e.cycle && String(ev.subject || '').toUpperCase() === e.pop;
}

// Pure. Which owed events are in front of the citizen. Each pinned event claims its own line occurrence in the
// block (exact chaos text first, then the casino / arrest patterns), so one line never stands for two events
// (codex re-review F1); a hospital event is shown only when the lived pick is its admission. Ceiling: the casino
// writer's line carries no WagerId, so two same-status slips in one Cycle are told apart by count, not identity.
function owedShownSet(events, lifeBlock, lived) {
  const shown = owedShownLines(events, lifeBlock, lived).map((x) => x.e);
  return (events || []).filter((e) => shown.includes(e));
}
// pipeline.135 — the same claim, with the line each shown event claimed ('' for a hospital stay, shown by the lived line).
// → [{ e, line }] in claim order. Pure.
function owedShownLines(events, lifeBlock, lived) {
  const lines = String(lifeBlock || '').split('\n');
  const used = new Set();
  const exactFirst = (e) => (e.pin && e.pin.body != null ? 0 : 1);
  const shown = [];
  for (const e of [...(events || [])].sort((a, b) => exactFirst(a) - exactFirst(b))) {
    if (e.kind === 'hospital') { if (lived && owedLivedPrefer(e)(lived.event)) shown.push({ e, line: '' }); continue; }
    if (!e.pin) continue;
    const i = lines.findIndex((l, k) => !used.has(k) && pinMatches(e.pin, l));
    if (i >= 0) { used.add(i); shown.push({ e, line: lines[i] }); }
  }
  return shown;
}
// A life line's own words: the stamp, the [Tag] and the engine's trailing marks (" [rivalry active]") off. Pure.
function lifeLineWords(line) {
  return String(line || '').trim().replace(/^\S+ — /, '').replace(/^\[[^\]]*\]\s*/, '').replace(/(\s*\[[^\]]*\])+\s*$/, '').trim();
}

// pipeline.135 Task 2 — why this citizen was woken, as the one reason their question leads with. Pure. Only a mark this wake
// actually puts in front of them counts (the owed events shown, the show mark spent, a spot ask in the prompt), whatever the
// slot. Order: the picked slot's own reason first; then owed (by the event's own tier — 1 the ruled classes before a tier-2
// low chaos hit — then chaos, casino, hospital, judicial, retirement), the UNDOCKED night, the spot ask. A pinned line rides
// whole (the bank decides whether it can be quoted). A [Question] milestone is the question itself (citizen-wake's question path) and is never a reason
// here. o = { slot, shownOwed, lifeBlock, lived, livedLine, shownShow, spot, cycle } → { kind, line, cycle, hood? } | null
const OWED_REASON_ORDER = ['chaos', 'casino', 'hospital', 'judicial', 'retirement'];
function wakeReasonOf(o) {
  const x = o || {};
  const owedR = [];
  for (const { e, line } of owedShownLines(x.shownOwed || [], x.lifeBlock, x.lived)) {
    const kind = e.kind === 'milestone' ? (e.milestone === 'retirement' ? 'retirement' : '') : e.kind;
    if (OWED_REASON_ORDER.indexOf(kind) < 0) continue;
    const words = kind === 'hospital' ? String(x.livedLine || '').trim() : lifeLineWords(line);
    if (kind === 'hospital' && !words) continue;   // a stay is in front of them only through the lived line
    owedR.push({ kind, line: words, cycle: e.cycle, tier: Number(e.tier) || 1 });
  }
  owedR.sort((a, b) => (a.tier - b.tier) || (OWED_REASON_ORDER.indexOf(a.kind) - OWED_REASON_ORDER.indexOf(b.kind)));
  const sh = (x.shownShow || [])[0];
  const showR = sh ? [{ kind: 'show', line: '', cycle: sh.cycle }] : [];
  const spotR = x.spot && x.spot.ask ? [{ kind: 'spot', line: '', cycle: Number(x.cycle) || null, hood: x.spot.hood || '' }] : [];
  const order = x.slot === 'show' ? [showR, owedR, spotR] : x.slot === 'spot' ? [spotR, owedR, showR] : [owedR, showR, spotR];
  for (const group of order) if (group.length) return group[0];
  return null;
}

// pipeline.135 — this Cycle's holiday, as the city knows it: world_state.json orientation.holiday (the engine's
// getSimHoliday name), read only when the file is this Cycle's (meta.cycle, as loadNeighborhoodTexture reads it), and
// named by its label in phase02-world-state/getSimHoliday.js SIM_HOLIDAYS. 'none', an unknown name or another Cycle's
// file -> ''. Pure: holidayFrom(ws, cycle) -> label. loadHoliday(cycle, file?) -> { label, error? } (unreadable -> error).
function holidayFrom(ws, cycle) {
  const o = (ws && ws.orientation) || {};
  const fileCycle = (ws && ws.meta && ws.meta.cycle) != null ? ws.meta.cycle : o.cycle;
  if (cycle == null || String(fileCycle) !== String(cycle)) return '';
  const name = String(o.holiday == null ? '' : o.holiday).trim();
  if (!name || name.toLowerCase() === 'none') return '';
  const { SIM_HOLIDAYS } = require('../phase02-world-state/getSimHoliday');
  const h = Object.keys(SIM_HOLIDAYS).map((k) => SIM_HOLIDAYS[k]).find((x) => x && x.name === name);
  return h && h.label ? String(h.label) : '';
}
// This Cycle's weather, raw: orientation.weather { type, temp } off the same file; the question bank names a type only from
// its own map (provocationBank WEATHER_WORDS) and never prints an unmapped one. Pure: weatherFrom(ws, cycle) -> { type, temp } | null.
function weatherFrom(ws, cycle) {
  const o = (ws && ws.orientation) || {};
  const fileCycle = (ws && ws.meta && ws.meta.cycle) != null ? ws.meta.cycle : o.cycle;
  if (cycle == null || String(fileCycle) !== String(cycle)) return null;
  const w = o.weather || {};
  const temp = w.temp != null ? w.temp : w.temperature;
  return { type: String(w.type == null ? '' : w.type).trim(), temp: temp === '' || temp == null ? null : Number(temp) };
}
// One read of world_state.json for the wake: -> { label, weather, error? } (another Cycle's file or unreadable -> error)
function loadHoliday(cycle, file) {
  try {
    const ws = JSON.parse(fs.readFileSync(file || path.join(__dirname, '..', 'output', 'world_state.json'), 'utf8'));
    const fileCycle = (ws && ws.meta && ws.meta.cycle) != null ? ws.meta.cycle : ws && ws.orientation && ws.orientation.cycle;
    if (String(fileCycle) !== String(cycle)) return { label: '', weather: null, error: 'world_state.json is Cycle ' + fileCycle + ', not ' + cycle };
    return { label: holidayFrom(ws, cycle), weather: weatherFrom(ws, cycle) };
  } catch (e) { return { label: '', weather: null, error: e.message }; }
}

// pipeline.135 Task 3 — the citizen's last pool pick (template + latch), so the next wake does not ask it again. Live wakes
// only, after the page landed (citizen-wake); a lived, reason or question wake leaves the last pool pick as it was. A pick
// older than 12 Cycles is let go. Mutates state; → true when recorded.
const LAST_PROV_KEEP = 12;
function recordLastProv(state, popId, prov, cycle, wake) {
  if (!state || !prov || (prov.tier !== 'life' && prov.tier !== 'floor')) return false;
  const cy = Number(cycle) || 0;
  state.lastProv = state.lastProv || {};
  state.lastProv[String(popId).toUpperCase()] = { id: prov.id, latch: prov.latch == null ? '' : String(prov.latch), cy, wake: wake || '' };
  for (const k of Object.keys(state.lastProv)) if (cy && (!state.lastProv[k] || Number(state.lastProv[k].cy) < cy - LAST_PROV_KEEP)) delete state.lastProv[k]; // agy diff #6
  return true;
}
function lastProvFor(state, popId) { return ((state && state.lastProv) || {})[String(popId).toUpperCase()] || null; }
function owedShown(e, lifeBlock, lived) { return owedShownSet([e], lifeBlock, lived).length === 1; }

// Pure. Which owed citizens can take a reserved wake: tier 1, then a tier-2 hit from a Cycle in
// which no tier 1 fired (absorption, builder 2026-10-29); within a tier most severe first (the
// citizen's own eventMag), then newest, then id. One entry per citizen. An event with nothing to
// show the citizen (no line in their history, no lived admission) is reported, never reserved.
function owedCandidates(pool, owed, state, lived, opts) {
  const list = owed || [];
  const absorb = !(opts && opts.absorb === false); // a listed tab unread → unknown severe → low hits wait
  const severeCycles = new Set(list.filter((e) => e.tier === 1).map((e) => e.cycle));
  const byPop = new Map((pool || []).map((p) => [p.popId, p]));
  const ready = [], notInPool = [], unshowable = [], seen = new Set();
  const open = list.filter((e) => (e.tier === 1 || (absorb && !severeCycles.has(e.cycle))) && !isOwedSpent(state, e.id));
  for (const e of open) {
    const p = byPop.get(e.pop);
    if (!p) { notInPool.push(e); continue; }
    const can = e.kind === 'hospital'
      ? owedShown(e, '', livedFor(e.pop, lived, state, owedLivedPrefer(e)))
      : !!e.pin && (p.lifeLines || []).some((l) => pinMatches(e.pin, l));
    if (!can) { unshowable.push(e); continue; }
    ready.push({ ...e, mag: Number(p.eventMag) || 0 });
  }
  ready.sort((a, b) => (a.tier - b.tier) || (b.mag - a.mag) || (b.cycle - a.cycle) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  const one = ready.filter((e) => (seen.has(e.pop) ? false : seen.add(e.pop)));
  return { severeCycles: [...severeCycles].sort(), absorb, ready: one, notInPool, unshowable };
}

// The woken citizen's unspent owed events (any tier): their lines are pinned; only the ones shown are spent.
function owedFor(popId, owed, state) {
  const p = String(popId || '').toUpperCase();
  return (owed || []).filter((e) => e.pop === p && !isOwedSpent(state, e.id));
}

function owedWakesUsed(state, cycle) { return Number(((state && state.owedWakes) || {})[cycle]) || 0; }

// pipeline.95 — UNDOCKED pilots (builder 2026-10-30: "Being on undocked should also guarantee a wake"; reserve on top of
// the 6). A pilot with an applied night in the window owes one wake per flown Cycle; the night itself reaches the voice as
// the show block (scripts/undockedShowRecord.js), so nothing is pinned. Same window, journal and spend as owed.
const SHOW_RESERVE = 3; // ruled 3 a Cycle — three pilots fly each Cycle
// Pure. nights = [{ pop, cycle }] (undockedShowRecord.loadNights) -> owed entries, one per pilot per Cycle.
function owedFromShow(nights, cycle) {
  const cyc = Number(cycle);
  const out = [], seen = new Set();
  for (const n of nights || []) {
    const c = Number(n && n.cycle), pop = String((n && n.pop) || '').trim().toUpperCase();
    if (!pop || !(Number.isFinite(c) && c > 0 && c <= cyc && c > cyc - OWED_WINDOW)) continue;
    const id = 'undocked:' + pop + ':c' + c;
    if (seen.has(id)) continue;
    seen.add(id);
    out.push({ id, pop, kind: 'undocked', tier: 1, cycle: c, pin: null });
  }
  return out;
}
// Pure. Which pilots can take a show wake: unspent, in the pool; the newest Cycle first, then id. One entry per pilot.
// Newest first: three pilots fly a Cycle against a reserve of three, so serving last week's leftovers first would push
// every later pilot a week late; a leftover takes a reserved wake only when this Cycle's pilots are served.
function showCandidates(pool, owed, state) {
  const inPool = new Set((pool || []).map((p) => p.popId));
  const open = (owed || []).filter((e) => !isOwedSpent(state, e.id));
  const notInPool = open.filter((e) => !inPool.has(e.pop));
  const seen = new Set();
  const ready = open.filter((e) => inPool.has(e.pop))
    .sort((a, b) => (b.cycle - a.cycle) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .filter((e) => (seen.has(e.pop) ? false : seen.add(e.pop)));
  return { ready, notInPool };
}
function showWakesUsed(state, cycle) { return Number(((state && state.showWakes) || {})[cycle]) || 0; }
// Pure. The one show mark a wake with the block in front of the pilot spends: their newest unspent flown Cycle. One wake
// is one flown Cycle's wake; an older open mark stays for its own (codex F1).
function showMarkSpent(popId, owed, state) {
  return owedFor(popId, owed, state).sort((a, b) => (b.cycle - a.cycle) || (a.id < b.id ? -1 : 1)).slice(0, 1);
}

// engine.356 cut C (builder 2026-12-04: "A. A reserved turn") — a citizen whose own words named a spot of their hood is
// owed the ask at their next wake (lib/spotPick.js); drawn at ~1 in 1,000 four times a day, that wake came round about
// once in 260 days. An owed ask now holds one of R reserved wakes a Cycle. Marks come from spotPick.loadOwedAsks
// ({ id: 'spot:<POP>:c<namingCycle>', pop, cycle }); the ask file's `asked` is the lasting spend (spotPick.settle), the
// journal's receipt holds the citizen out of the reserve for the window after a wake that showed the ask (a page that
// did not confirm included: pending stands, as for owed and show). No window on the ask itself: it is owed until asked.
const SPOT_RESERVE = 3; // ruled 3 a Cycle
// Pure. Which asks can take a spot wake: unspent, in the pool, and their hood has spots on the engine's list
// (hasSpots(nh) — spotPick.hoodHasSpots; no predicate = the list is unknown = nobody is ready). Oldest naming Cycle
// first, then id: an ask has no window, so the longest-waiting is served first. One entry per citizen.
function spotCandidates(pool, owed, state, hasSpots) {
  const byPop = new Map((pool || []).map((p) => [p.popId, p]));
  const open = (owed || []).filter((e) => !isOwedSpent(state, e.id));
  const notInPool = open.filter((e) => !byPop.has(e.pop));
  const inPool = open.filter((e) => byPop.has(e.pop));
  const known = typeof hasSpots === 'function';
  const noSpots = known ? inPool.filter((e) => !hasSpots(byPop.get(e.pop).nh)) : [];
  const seen = new Set();
  const ready = !known ? [] : inPool.filter((e) => noSpots.indexOf(e) < 0)
    .sort((a, b) => (a.cycle - b.cycle) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .filter((e) => (seen.has(e.pop) ? false : seen.add(e.pop)));
  return { ready, notInPool, noSpots };
}
function spotWakesUsed(state, cycle) { return Number(((state && state.spotWakes) || {})[cycle]) || 0; }

// Owed receipts live in their own append-only journal, never the shared wake state (codex re-review F4). Two phases
// per wake: `pending` before the page append (a failed pending write stops the wake: no page), then `shown` once it
// lands. A page error writes nothing more — the error may hide a page that landed, so pending stands and the event
// counts as reached (codex round 3 F2: a possible missed wake, never a doubled one). Only the window's Cycles are read,
// so nothing ages. Pure; an unreadable line throws (the wake holds owed, loudly).
function owedStateFrom(text, cycle) {
  const byKey = new Map();
  for (const raw of String(text || '').split('\n')) {
    if (!raw.trim()) continue;
    let j;
    try { j = JSON.parse(raw); } catch (e) { throw new Error('owed journal has an unreadable line: ' + raw.slice(0, 80)); }
    const c = Number(j.cycle);
    if (!(c > Number(cycle) - OWED_WINDOW && c <= Number(cycle))) continue;
    const k = byKey.get(j.key) || { cycle: c, slot: j.slot, ids: j.ids || [], page: j.page, status: new Set() };
    k.status.add(j.status);
    byKey.set(j.key, k);
  }
  const st = { owedSpent: {}, owedWakes: {}, showWakes: {}, spotWakes: {}, unconfirmed: [], pageKeys: new Set() };
  for (const [key, k] of byKey) {
    if (k.page) st.pageKeys.add(k.page);
    if (!k.status.has('shown')) st.unconfirmed.push(key);
    for (const id of k.ids) st.owedSpent[id] = k.cycle;
    if (k.slot === 'owed') st.owedWakes[k.cycle] = (st.owedWakes[k.cycle] || 0) + 1;
    if (k.slot === 'show') st.showWakes[k.cycle] = (st.showWakes[k.cycle] || 0) + 1; // pipeline.95 — its own reserve
    if (k.slot === 'spot') st.spotWakes[k.cycle] = (st.spotWakes[k.cycle] || 0) + 1; // engine.356 cut C — its own reserve
  }
  return st;
}
// The citizen's page key — the same parts citizenPage.appendReflection_ builds its customId from: Cycle, daypart and,
// once the wake keys by it, the weekday (pipeline.94). Two wakes on one key share one page doc (the store appends the
// second into the first), so a key already journaled receipts nothing (codex round 5).
function owedPageKey(popId, cycle, daypart, day) { return String(popId || '').toUpperCase() + '|c' + Number(cycle) + '|' + String(daypart || '') + (day ? '|' + day : ''); }
// Pure. Whether a live wake runs: owed off → plain; owed on and the lock taken → owed; owed on and another live wake
// holds the lock → skip — the loser could take the owed citizen's page key first (codex round 4).
function wakeAdmission(o) {
  if (!(o.owedRes > 0) || o.dry) return 'plain';
  return o.lockTaken ? 'owed' : 'skip';
}
function owedJournalLine(o) {
  return JSON.stringify({ key: o.key, page: o.page, cycle: o.cycle, pop: o.pop, slot: o.slot, ids: (o.ids || []).map((e) => (typeof e === 'string' ? e : e.id)), status: o.status }) + '\n';
}

// The page write under an owed receipt, over injected I/O: pending is durable before the page or no page is written;
// shown follows a landed page; a page error adds nothing (pending stands). Off = the plain page write.
async function owedPageStep(o) {
  if (o.on && !o.journal(o.line('pending'))) return { page: null, outcome: 'pending-not-saved' };
  const appended = await o.page();
  if (appended && appended.error) return { page: appended, outcome: o.on ? 'page-error-pending-stands' : 'page-error' };
  if (!o.on) return { page: appended, outcome: 'off' };
  return { page: appended, outcome: o.journal(o.line('shown')) ? 'shown' : 'shown-not-saved' };
}

// One read per tab; a failed tab is reported and the others still owe (codex F5). `read` is injectable for tests.
async function loadOwedRecords(read) {
  const get = read || ((t) => sheets.getRawSheetData(t));
  const keys = Object.keys(OWED_TABS);
  const res = await Promise.allSettled(keys.map((k) => get(OWED_TABS[k])));
  const out = { errors: [] };
  res.forEach((r, i) => {
    if (r.status === 'fulfilled') out[keys[i]] = r.value;
    else out.errors.push(`${OWED_TABS[keys[i]]}: ${(r.reason && r.reason.message) || r.reason}`);
  });
  return out;
}

// ---------------------------------------------------------------------------
// engine.197 M2 — Mags's journal (scripts/discord-reflection.js) reaches Reflection_Intake: one row
// a night, write-once (builder 2026-10-17: "1 a night"). Only the evening run composes a row; a row
// is never updated (an in-place update races the Cycle drain). Identity = the run's Central date,
// carried in column A as the run's own instant. A composed row is spooled to its own file
// (<spool>/<date>.json, atomic write) and leaves the spool only when a re-read of the sheet finds a
// valid row for that night; every run flushes the spool under one exclusive lock.
// ---------------------------------------------------------------------------
const NIGHTLY_INTAKE_HOUR = 18; // Central. Live crontab runs the journal 07:00 / 12:00 / 19:00
const NIGHTLY_DAYPART = 'nightly';
const INTAKE_HEADER = ['Timestamp', 'POPID', 'Cycle', 'Daypart', 'Tag', 'ReflectionExcerpt', 'Applied', 'Affect']; // live A–H; I–K unheaded

function centralClock(instant) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(instant);
  const g = (t) => (parts.find((x) => x.type === t) || {}).value;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, hour: Number(g('hour')) };
}

// Reflection_Intake rows → 'append' | 'present' | 'ambiguous'. Present only on exactly one VALID row
// for that night (Applied yes/no, an event or an affect — what the drain consumes). A wrong header,
// a matching row that is truncated or whose timestamp will not parse, or two matches → ambiguous:
// nothing appends and the spooled row stays.
function planNightlyIntake(rows, popId, sourceDate) {
  if (!Array.isArray(rows) || !rows.length || !Array.isArray(rows[0])) return 'ambiguous';
  if (INTAKE_HEADER.some((h, i) => String(rows[0][i] || '').trim() !== h)) return 'ambiguous';
  const pop = String(popId).toUpperCase();
  let hits = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i] || [];
    if (String(r[1] || '').toUpperCase() !== pop || String(r[3] || '').toLowerCase() !== NIGHTLY_DAYPART) continue;
    const t = new Date(r[0]);
    if (isNaN(t.getTime())) return 'ambiguous';
    if (centralClock(t).date !== sourceDate) continue;
    if (!/^(yes|no)$/i.test(String(r[6] || '').trim()) || !(String(r[4] || '').trim() || String(r[7] || '').trim())) return 'ambiguous';
    hits++;
  }
  return hits === 0 ? 'append' : hits === 1 ? 'present' : 'ambiguous';
}

// The row, A–K in the wake's shape (citizen-wake.js). Resolves (K) stays empty: the classifier's
// `resolves` indexes the wake's tension register, which the journal does not open.
function nightlyIntakeRow(o) {
  const cls = o.cls || {};
  return [o.instantIso, String(o.popId).toUpperCase(), o.cycle, NIGHTLY_DAYPART, cls.event || '',
    String(o.body || '').replace(/\n/g, ' '), 'no', cls.affect || '', o.bondTarget || '', cls.tension || '', ''];
}

// A spooled row is submitted only if it is the night its file names, for this citizen, in the shape.
function validNightlyRow(row, popId, sourceDate) {
  if (!Array.isArray(row) || row.length !== 11) return false;
  const t = new Date(row[0]);
  return !isNaN(t.getTime()) && centralClock(t).date === sourceDate && String(row[1]) === String(popId).toUpperCase()
    && row[3] === NIGHTLY_DAYPART && row[6] === 'no' && !!(row[4] || row[7]) && row[2] != null && row[2] !== '';
}

// Atomic: write a temp file beside it, then rename over. A crash leaves the old file or the new one, never half.
function spoolNightlyRow(dir, sourceDate, row) {
  fs.mkdirSync(dir, { recursive: true });
  const final = path.join(dir, sourceDate + '.json');
  const tmp = final + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(row));
  fs.renameSync(tmp, final);
  return final;
}

// Exclusive, non-blocking: runs fn only if this process owns the lock; otherwise resolves null.
// The lock file holds "pid token" and is published atomically (temp file + link: it appears whole or
// not at all — never empty). A held lock is broken only when its owner pid is provably dead, and only
// by the holder of a second, also-atomic "<lock>.break" mutex, which re-reads the lock and unlinks it
// only if it is still the same dead one. Nothing else ever removes the lock path, so a live owner's
// lock cannot be removed. Unknown or unparseable ownership, a live owner, or a held break mutex →
// fail closed (null). Release unlinks only a lock that still holds this run's token.
// The lock itself: a release function, or null when a live run holds it (a dead run's lock is broken).
function acquireFileLock(lockPath, onEvent) {
  const say = typeof onEvent === 'function' ? onEvent : () => {};
  const token = process.pid + ' ' + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  const publish = (target) => {
    const tmp = target + '.' + token.replace(/\s/g, '-') + '.tmp';
    try { fs.writeFileSync(tmp, token); fs.linkSync(tmp, target); return true; } catch (e) { return false; } finally { try { fs.unlinkSync(tmp); } catch (e) {} }
  };
  const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };
  const releaseIfMine = (f) => { if (read(f) === token) { try { fs.unlinkSync(f); } catch (e) {} } };
  if (!publish(lockPath)) {
    const seen = read(lockPath);
    const m = /^(\d+) \S+$/.exec(String(seen || ''));
    if (!m || alive(Number(m[1]))) return null;
    const brk = lockPath + '.break';
    if (!publish(brk)) return null;
    try {
      if (read(lockPath) === seen) { fs.unlinkSync(lockPath); say('broke a dead run\'s lock (' + seen + ')'); }
    } catch (e) { return null; } finally { releaseIfMine(brk); }
    if (!publish(lockPath)) return null;
  }
  return () => releaseIfMine(lockPath);
}
async function withFileLock(lockPath, fn, onEvent) {
  const release = acquireFileLock(lockPath, onEvent);
  if (!release) return null;
  try { return await fn(); } finally { release(); }
}

// Under the lock: every spooled night, oldest first. Unreadable / malformed / wrong-night files stay
// and are reported. A night appends only on a valid 'append' scan, and its file is removed only when
// a re-read finds it 'present'. I/O is injected: readRows() → the tab, appendRow(row).
async function flushNightlySpool(o) {
  const say = typeof o.log === 'function' ? o.log : () => {};
  let names = [];
  try { names = fs.readdirSync(o.dir).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n)).sort(); } catch (e) { return { ran: true, nights: 0 }; }
  if (!names.length) return { ran: true, nights: 0 };
  const done = [];
  const ran = await withFileLock(o.lockPath, async () => {
    for (const n of names) {
      const night = n.slice(0, 10), file = path.join(o.dir, n);
      let row;
      try { row = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { say(`spool ${n} unreadable — kept: ${e.message}`); continue; }
      if (!validNightlyRow(row, o.popId, night)) { say(`spool ${n} malformed — kept`); continue; }
      let plan = planNightlyIntake(await o.readRows(), o.popId, night);
      if (plan === 'append') {
        await o.appendRow(row);
        plan = planNightlyIntake(await o.readRows(), o.popId, night);
      }
      if (plan === 'present') { fs.unlinkSync(file); done.push(night); say(`${night} in, read back`); }
      else say(`${night} kept in the spool (${plan})`);
    }
    return true;
  }, (m) => say(m));
  if (ran === null) say('intake lock held by a live run — spool kept');
  return { ran: ran !== null, nights: names.length, done };
}

async function loadLivedEvents(cycle) {
  try {
    const [log, hospital, ledger] = await Promise.all(['LifeHistory_Log', 'Hospital_Ledger', 'Simulation_Ledger'].map((t) => sheets.getRawSheetData(t)));
    const cyc = Number(cycle);
    const L = hdr(log), lTag = L('EventTag'), lCyc = L('Cycle');
    const anyDeath = log.slice(1).some((r) => /^Death$/i.test(String(r[lTag] || '').trim()) && Number(r[lCyc]) >= cyc - LIVED_WINDOW && Number(r[lCyc]) <= cyc);
    const [archive, bonds] = anyDeath ? await Promise.all([sheets.getRawSheetData('Citizen_Archive'), sheets.getRawSheetData('Relationship_Bond_Ledger')]) : [[], []];
    return livedEventsFrom({ log, hospital, ledger, archive, bonds }, cycle);
  } catch (e) { return { error: e.message }; }
}

module.exports = {
  SHAPED_MIN, LIFE_MIN_CHARS, RESIDENT_CAP,
  PAGE_READBACK_N, PAGE_CANDIDATE_N, PAGE_REFLECTION_CAP,
  BOND_PHRASE, MILESTONE_TAGS, BOOKKEEPING_PREFIX,
  recentEventMagnitude, loadLifeArc, dialTrajectory, loadSportsSlice, sportsSliceFromRows,
  dayMomentsFrom, loadDayMoments, WAKE_DAY_PART, // engine.356 cut C — the wake's part of the day
  loadNeighborhoodTexture, loadBonds, loadFamily, loadOwnPageReadback, buildPool, coResidents,
  loadCardAnchor, loadVoiceTexture, // engine.48 T10 + T11
  loadOwnFeedLines, feedNamedKeys, feedNameKey, stationLine, // pipeline.110 — a citizen's own lines on the sports feed; who he is to the city
  officeHoldersFrom, loadOfficeHolders, identityLine, articleFor, loadBizNames, employerNameFor, loadBizOwners, ownedBy, ownsSentence, weeksFor, // pipeline.131 Cut 7; weeksFor engine.375 4b
  // pipeline.110 — an office holder's title from the office sheet
  loadHealthState, HEALTH_STATES, // engine.102 W3 — wake-perception health read
  loadHeritageLines, renderStanding, simTag, TIER_PHRASE, GOAL_PHRASE, // engine.147 wake-pack seam
  loadHouseholdHomes, renderOwnRecord, // engine.286 R2-6 — the citizen's own record
  livedEventsFrom, renderLivedLine, loadLivedEvents, LIVED_WINDOW, // pipeline.73 step 1
  centralClock, planNightlyIntake, nightlyIntakeRow, validNightlyRow, spoolNightlyRow, withFileLock, flushNightlySpool, NIGHTLY_INTAKE_HOUR, // engine.197 M2
  livedFor, livedSpentKey, recordLivedSpend, selectWakeCitizen, wakeSeedKey, // engine.197 — one lottery, lived as perception
  weekLinesFrom, loadWeek, shownLifeOf, clearLifeLogMemo, WEEK_CAP, // pipeline.124 — the whole week
  lifeTailOf, OWED_RESERVE, OWED_WINDOW, OWED_STAKE_BAR, OWED_WIN_BAR, chaosOutcomeIndex, owedFrom, owedCandidates, owedFor,
  owedLivedPrefer, owedShown, owedShownSet, owedShownLines, lifeLineWords, wakeReasonOf, recordLastProv, lastProvFor, holidayFrom, weatherFrom, loadHoliday, owedWakesUsed, owedStateFrom, owedJournalLine, owedPageKey, wakeAdmission, owedPageStep,
  loadOwedRecords, acquireFileLock, // pipeline.93 — owed responses
  SHOW_RESERVE, owedFromShow, showCandidates, showWakesUsed, showMarkSpent, // pipeline.95 — UNDOCKED pilots' sure wake
  SPOT_RESERVE, spotCandidates, spotWakesUsed, // engine.356 cut C — an owed spot ask's reserved turn
};
