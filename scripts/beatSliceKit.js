'use strict';
/**
 * beatSliceKit.js — the shared mechanics behind every per-journalist beat slice
 * (pipeline.68 Task 4). One builder file per journalist; this is the part they
 * would otherwise each copy: dump loading (fail loud), roster/profile joins,
 * hook-deck lookup, artifact paths, cache-by-version, markdown, assignment
 * enrichment and the CLI main.
 *
 * Ruling (docs/SIM_DOCTRINE.md §13): the facts are the names, places, roles and
 * numbers on the slice — every fact line carries its dump source. Everything
 * else about the beat is the reporter's to paint.
 */

const fs = require('fs');
const path = require('path');
const { loadBeatTabs } = require('./buildEconomicSlice');
const SEEDS = require('./seedRecord');
const { SIM_HOLIDAYS } = require('../phase02-world-state/getSimHoliday');

const ROOT = path.join(__dirname, '..');
const SCHEMA = 'BEAT-SLICE-1';

const FACTS_TAIL =
  'Facts on this slice: the names, places, roles and numbers listed. Those are real; do not invent ' +
  'people or places. Everything else about this beat — what it looks like, who is there, what they ' +
  'want and hate — is yours to paint.';

const FORBIDDEN = [
  'Do not invent a named person, place, station, school, clinic, congregation or number that is not on this slice',
  'Do not contradict a role, employer or neighborhood listed here',
  'Do not print internal IDs (POP-/BIZ-) or raw ledger decimals in prose'
];

function num(v) {
  if (v == null || v === '') return null;
  const n = Number(String(v).replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}
// engine.399 (builder 2026-12-12, "A," then "B"): a crime reader is shown the incidents called in and arrests ÷ those
// incidents (Crime_Metrics ReportedIncidents / ReportedClearance), never the engine's IncidentCount, ClearanceRate or
// ReportingRate (reported ÷ rate gives the full count back). utilities/ensureCrimeMetrics.js holds the engine's copy of
// the list; engine399ReportedCrime.test.js pins them equal.
// The switch is the column, never the cell: a row whose tab has ReportedIncidents (a header, even with a blank cell — a
// failed write shows blank) gives the reported pair and loses the engine's three; a row from before the engine wrote the
// columns gives what readers had before (`reported: false`). Two rows compare only on the same basis.
const CRIME_ENGINE_COLS = ['IncidentCount', 'ClearanceRate', 'ReportingRate',
  'PropertyIncidents', 'ViolentIncidents', 'DisorderIncidents', 'KindCarry', 'ReportedKindCarry']; // engine.400: the full-count kinds and the carries
function hasReportedCrime(row) {
  return !!row && Object.prototype.hasOwnProperty.call(row, 'ReportedIncidents');
}
function reportedCrime(row) {
  if (hasReportedCrime(row)) return { incidents: num(row.ReportedIncidents), clearance: num(row.ReportedClearance), reported: true };
  return { incidents: num(row && row.IncidentCount), clearance: num(row && row.ClearanceRate), reported: false };
}
function withoutCrimeEngineCols(row) {
  if (!hasReportedCrime(row)) return row;
  const out = {};
  for (const k of Object.keys(row || {})) if (CRIME_ENGINE_COLS.indexOf(k) < 0) out[k] = row[k];
  return out;
}
function hoodKey(h) {
  return String(h || '').toLowerCase().replace(/\s+/g, ' ').trim();
}
function fmtInt(n) {
  return n == null ? '—' : Number(n).toLocaleString('en-US');
}
function loadJson(p) {
  try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch (_) { return null; }
}
function loadText(p) {
  try { return fs.readFileSync(p, 'utf8'); } catch (_) { return null; }
}
/**
 * A `## Heading` section of a world_summary (or any markdown): the body up to the
 * next `## `. The heading matches as a prefix — the summary writes
 * `## Chaos Events (Chaos_Cars, cycle 111 — 9 total)` and `## Who Lived It (cycle 111)`,
 * so an exact-line match (the old Jax copy) found nothing on a real summary.
 */
function extractSection(md, heading) {
  if (!md || !heading) return null;
  const re = new RegExp('^##\\s+' + heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=\\s|\\(|$).*$', 'mi');
  const m = md.match(re);
  if (!m) return null;
  const start = m.index + m[0].length;
  const rest = md.slice(start);
  const next = rest.search(/^##\s+/m);
  return (next < 0 ? rest : rest.slice(0, next)).trim();
}
/**
 * pipeline.131 Cut 3 (S9): the world summary's `## Chaos Events` section read once, for every seat — the table rows
 * (Vehicle | Outcome | Target | Metric | Magnitude | Floor fired) and the `- vehicle → target: seed` lines under it, in
 * document order (`entries`), so a reader can attach a seed to its row the way transit always did. Moved here from
 * buildTransitSlice.js's inline reader; no section → no entries.
 */
function chaosTable(md) {
  const sec = extractSection(md, 'Chaos Events');
  const entries = [];
  if (!sec) return { found: false, entries, rows: [], seeds: [] };
  for (const line of sec.split('\n')) {
    const t = line.trim();
    if (t.startsWith('|')) {
      const cells = t.split('|').slice(1, -1).map(c => c.trim());
      if (cells.length < 5 || /^Vehicle$/i.test(cells[0]) || /^-+$/.test(cells[0])) continue;
      entries.push({ kind: 'row', vehicle: cells[0], outcome: cells[1], target: cells[2], metric: cells[3], magnitude: cells[4], floor: cells[5] || null });
    } else if (t.startsWith('- ')) {
      const m = t.match(/^- (\S+) → (.+?): (.+)$/);
      if (m) entries.push({ kind: 'seed', vehicle: m[1], target: m[2], text: m[3] });
    }
  }
  return { found: true, entries, rows: entries.filter(e => e.kind === 'row'), seeds: entries.filter(e => e.kind === 'seed') };
}
/** Which chaos rows a beat reads: safety takes police, OARI, fire and any ticket or theft; health takes the ambulance only —
 *  its outcomes are the ones whose citizen is the victim (utilities/chaosCarsConfig.js role 'victim'); bart_train's
 *  medical_hold_on_board names a delayed rider (role 'subject', Friction), never the patient, so it stays transit's.
 *  A row whose Metric already reads Hospitalized rides health's named-patient line instead. */
const CHAOS_SAFETY = r => /^(cop_car|oari_van|fire_engine)$/i.test(r.vehicle) || /ticket|theft|arrest|break_?in/i.test(String(r.outcome || ''));
const CHAOS_HEALTH = r => !/^hospitalized$/i.test(String(r.metric || '')) && /^ambulance$/i.test(r.vehicle);
const CHAOS_METRIC_WORDS = { Sentiment: 'sentiment', Growth_Rate: 'yearly growth rate, in points', Setback: 'setback' };
/** A chaos Target in words: the citizen or business by name off the ledger (the ID rides in `src`), never a tier tag. */
function chaosTargetWords(target, { profiles, businesses } = {}) {
  const t = String(target || '').trim();
  let m = t.match(/^citizen\s+(POP-\d+)/i);
  if (m) {
    const p = profiles && profiles.get && profiles.get(m[1].toUpperCase());
    return { words: p && p.Name ? String(p.Name).trim() + (p.Neighborhood ? ' (' + String(p.Neighborhood).trim() + ')' : '') : 'a citizen on the ledger', kind: 'citizen', id: m[1].toUpperCase() };
  }
  m = t.match(/^business\s+(BIZ-\d+)/i);
  if (m) {
    const b = (businesses || []).find(x => String(x.BIZ_ID).toUpperCase() === m[1].toUpperCase());
    return { words: b && b.Name ? String(b.Name).trim() + (b.Neighborhood ? ' (' + String(b.Neighborhood).trim() + ')' : '') : 'a business on the ledger', kind: 'business', id: m[1].toUpperCase() };
  }
  m = t.match(/^(neighborhood|port|district|corridor|station)\s+(.+)$/i);
  if (m) return { words: m[2].trim(), kind: m[1].toLowerCase(), id: null };
  return { words: t.replace(/\b(?:POP|BIZ)-\d+\b\s*/g, '').replace(/\(T\d\)/g, '').trim() || 'unnamed', kind: 'target', id: null };
}
/** Facts off a chaosTable for one beat's selector: the car, what happened, to whom or where, the dial it moved
 *  (labelled; a zero move prints nothing), and the narrative seed when the summary wrote one for that row. */
function chaosFacts(table, select, { profiles, businesses, src } = {}) {
  // A seed attaches over EVERY row first (its own target, else the first same-vehicle row still without one — transit's
  // rule), then the beat's rows are picked: a seed never lands on a picked row because its own row was not picked.
  const all = [];
  for (const e of (table && table.entries) || []) {
    if (e.kind === 'row') { all.push(Object.assign({ seed: null }, e)); continue; }
    const row = all.find(r => r.vehicle === e.vehicle && !r.seed && String(r.target || '').indexOf(e.target) >= 0) || all.find(r => r.vehicle === e.vehicle && !r.seed);
    if (row) row.seed = e.text;
  }
  const rows = all.filter(r => select(r));
  return rows.map(r => {
    const tw = chaosTargetWords(r.target, { profiles, businesses });
    const mag = num(r.magnitude);
    const metric = CHAOS_METRIC_WORDS[r.metric] || String(r.metric || '').replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
    return {
      text: 'Chaos car this cycle: ' + String(r.vehicle).replace(/_/g, ' ') + (r.outcome ? ' — ' + String(r.outcome).replace(/_/g, ' ') : '') + ' → ' + tw.words +
        (mag ? ' (moved the ' + tw.kind + '\'s ' + metric + ' by ' + (mag > 0 ? '+' : '') + mag + ')' : '') + (r.seed ? ' — ' + r.seed : ''),
      src: (src || 'world_summary') + ' ## Chaos Events (Chaos_Cars ' + r.vehicle + (tw.id ? ' ' + tw.id : '') + ')'
    };
  });
}

/**
 * pipeline.131 Cut 3 (S10): an Initiative_Tracker row's record lines through Carmen's own reader
 * (buildCivicDomainSlice.initiativeRecordFacts, required lazily — that file requires this kit), sorted by kind so a
 * seat keeps only what its own line does not already say. The Notes cell prints as a "vote record" only when it holds
 * a roll call (who voted yes/no, Passed/Failed N-M); the engine's clock stamp ([ENGINE-CLOCK …]) never prints.
 * kinds: vote, roll, proposer, mayoral, phase, funds, next, milestone. `dropBudget` takes the budget off the vote line.
 */
const ROLL_CALL = /\bvoted (?:yes|no)\b|\b(?:passed|failed)\s+\d+\s*-\s*\d+/i;
function initiativeRecordLines(row, { kinds, dropBudget } = {}) {
  const C = require('./buildCivicDomainSlice');
  const name = String((row && (row.Name || row.InitiativeID)) || '').trim();
  const out = [];
  for (const raw of C.initiativeRecordFacts(row)) {
    let t = raw.replace(/ \[Initiative_Tracker\]$/, '');
    const rest = t.slice(name.length);
    let kind;
    if (/^ vote record — /.test(rest)) kind = 'roll';
    else if (/^ milestone — /.test(rest)) kind = 'milestone';
    else if (/^ — proposed by /.test(rest)) kind = 'proposer';
    else if (/^ — mayoral action: /.test(rest)) kind = 'mayoral';
    else if (/^ — implementation phase |^ — neighborhoods |^ — policy domain /.test(rest)) kind = 'phase';
    else if (/^ — budget total |^ — remaining |^ — last disbursement /.test(rest)) kind = 'funds';
    else if (/^ — next scheduled action: /.test(rest)) kind = 'next';
    else kind = 'vote';
    if (kinds && kinds.indexOf(kind) < 0) continue;
    if (kind === 'roll') {
      t = t.replace(/\[ENGINE-CLOCK[^\]]*\]\s*/g, '').replace(/\s*\n\s*/g, ' ').trim();
      if (!ROLL_CALL.test(t)) continue;
    }
    if (kind === 'mayoral' && /mayoral action: none\b/i.test(t)) continue;
    // dropBudget: true — the seat's own line already prints the budget; 'if-funds' — drop it only when the row's
    // 'budget total; remaining' line (BudgetTotal) will print the money
    if (kind === 'vote' && (dropBudget === true || (dropBudget === 'if-funds' && Number.isFinite(Number(row.BudgetTotal)) && String(row.BudgetTotal).trim() !== ''))) {
      t = t.replace(/ — budget [^;]+(?:; |$)/, ' — ');
      if (!/vote requirement|voted Cycle|outcome/.test(t)) continue;
    }
    out.push(t);
  }
  return out;
}

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));
  return eq ? eq.slice(flag.length + 1) : def;
}

/** Simulation_Ledger snapshot rows keyed by POPID (absence = no profile, never a throw). */
function loadProfiles(root = ROOT) {
  const out = new Map();
  try {
    for (const line of fs.readFileSync(path.join(root, 'output', 'simulation_ledger_snapshot.jsonl'), 'utf8').split(/\r?\n/)) {
      if (!line.trim()) continue;
      const row = JSON.parse(line);
      const popid = String(row.POPID || '').trim().toUpperCase();
      if (popid) out.set(popid, row);
    }
  } catch (_) { /* no snapshot on disk */ }
  return out;
}

/** pipeline.111 (builder 2026-11-22: "1 and 2 yes"): Tribune staff — the ledger's MED flag — stay off a reporter's
 *  source list. Mags, the reporters, photographers, the podcast host: they are the paper, not its sources. */
function isMediaStaff(profiles, popid) {
  const r = profiles && profiles.get && profiles.get(String(popid || '').toUpperCase());
  return !!(r && /^y/i.test(String(r['MED (y/n)'] || '').trim()));
}

/** engine.387 Task 10: the engine's evening snapshot saved at the end of Cycle `cycle` (finalizeCycleState.js
 *  snapshotEveningForCarryForward_, PREV_EVENING_JSON in output/carry_forward_c{cycle}.json) — the night that this
 *  Cycle + 1's source:prevEvening lines describe. { ev, src }, or null when the file is missing, unreadable or holds
 *  another Cycle's snapshot. */
function carriedEvening(root, cycle) {
  const rel = 'output/carry_forward_c' + cycle + '.json';
  let ev;
  try { ev = JSON.parse(JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8')).PREV_EVENING_JSON.json); } catch (_) { return null; }
  if (!ev || Number(ev.cycle) !== Number(cycle)) return null;
  return { ev, src: rel + ' PREV_EVENING_JSON (the engine\'s evening snapshot, C' + cycle + ')' };
}

/** Prior-cycle rows for a snapshot tab from output/beats/prev/ — a typed first-cycle state, never a throw.
 *  pipeline.133: across a census method change (cj-2 → cj-3, the hood table restated to every resident) last week's
 *  Neighborhood_Demographics head-counts are another basis, so the five count columns are left off the prior rows —
 *  no week-over-week count; every other column (the school table) is still last week's (lib/censusBasis.js). */
const HOOD_COUNT_COLUMNS = ['Students', 'Adults', 'Seniors', 'Unemployed', 'Sick'];
function prevTabRows(root, tab) {
  const dir = path.join(root, 'output', 'beats', 'prev');
  const meta = loadJson(path.join(dir, 'meta.json'));
  if (!meta) return { state: 'NO_PRIOR_CYCLE', vs: null, rows: [] };
  try {
    const rows = fs.readFileSync(path.join(dir, tab + '.jsonl'), 'utf8').split('\n')
      .filter(Boolean).map(line => JSON.parse(line));
    if (tab === 'Neighborhood_Demographics' && require('../lib/censusBasis').demographicsBasisChange(path.join(root, 'output', 'beats')).changed) {
      for (const r of rows) for (const c of HOOD_COUNT_COLUMNS) delete r[c];
    }
    return { state: 'PRIOR_CYCLE_ON_DISK', vs: Number(meta.cycle), rows };
  } catch (_) {
    return { state: 'NO_PRIOR_CYCLE', vs: null, rows: [] };
  }
}

/** Active roster rows at businesses whose ledger Sector matches — a BIZ_ID join, never a RoleType regex.
 *  pipeline.131 Cut 3: each row carries its Business_Ledger row as `biz` (additive; `business` stays the name). */
function rosterAtSectors(beats, sectorRe) {
  const ids = new Set((beats.Business_Ledger || []).filter(b => sectorRe.test(String(b.Sector || ''))).map(b => b.BIZ_ID));
  const rowOf = new Map((beats.Business_Ledger || []).map(b => [b.BIZ_ID, b]));
  return (beats.Employment_Roster || [])
    .filter(r => ids.has(r.BIZ_ID) && String(r.Status || '').toUpperCase() === 'ACTIVE' && r.POP_ID && r.CitizenName)
    .map(r => ({
      popid: r.POP_ID, name: String(r.CitizenName).trim(), role: String(r.RoleType || '').trim() || null,
      business: (rowOf.get(r.BIZ_ID) || {}).Name || r.BIZ_ID, biz: rowOf.get(r.BIZ_ID) || null
    }));
}

/** pipeline.131 Cut 3 (S5): the employer's pay in one wording on every seat — Business_Ledger Avg_Salary is the
 *  business's yearly average (generationalWealthEngine floors Income on it), never the person's own pay. */
function avgPayText(b) {
  const n = num(b && b.Avg_Salary);
  return n != null && n > 0 ? 'the employer\'s average pay $' + fmtInt(Math.round(n)) + ' a year' : null;
}

/** One fact line per employer: name, sector, hood, headcount, average pay, yearly growth — the ledger row as stored. */
function employerLine(b) {
  const bits = [];
  const emp = num(b.Employee_Count), grow = num(b.Growth_Rate);
  if (emp != null) bits.push(fmtInt(emp) + ' employees');
  const pay = avgPayText(b);
  if (pay) bits.push(pay);
  if (grow != null) bits.push('growing ' + (Math.abs(grow) < 0.05 ? 0 : grow).toFixed(1) + '% a year');
  return String(b.Name).trim() + ' (' + String(b.Sector || '').trim() + (b.Neighborhood ? ', ' + String(b.Neighborhood).trim() : '') + ')' +
    (bits.length ? ' — ' + bits.join(', ') : '') + ' (Business_Ledger)';
}

/** pipeline.131 Cut 2 (S1): where a person works, from their own ledger row. The employer is Simulation_Ledger.EmployerBizId
 *  (ADR-0007; builder 2026-12-06: the Employment_Roster tab is a stale copy no code reads); the card exists only for an
 *  Active row whose id resolves on Business_Ledger — SELF_EMPLOYED / UNTRACKED / blank / unresolved / Retired get nothing
 *  (design, not a gap). The pay is always the employer's average (avgPayText), never the person's. Bumping KIT_VERSION
 *  rebuilds every cached slice. */
const KIT_VERSION = 'KIT-3';   // KIT-1 Cut 2 work cards; KIT-2 Cut 5 the week; KIT-3 p133 the census lines carry the city's numbers and names only
function bizIndex(rows) {
  return new Map((rows || []).filter(b => b && b.BIZ_ID).map(b => [String(b.BIZ_ID).trim(), b]));
}
const _bizIndexByRoot = new Map();
/** Business_Ledger from the beat dump, keyed by BIZ_ID — fail-soft: no file, an empty index (no card, never a throw). */
function loadBizIndex(root = ROOT) {
  if (_bizIndexByRoot.has(root)) return _bizIndexByRoot.get(root);
  let rows = [];
  try {
    rows = fs.readFileSync(path.join(root, 'output', 'beats', 'Business_Ledger.jsonl'), 'utf8')
      .split(/\r?\n/).filter(Boolean)
      .map(line => { try { return JSON.parse(line); } catch (_) { return null; } }).filter(Boolean);   // agy Cut 8 §5: a bad line is skipped, not the whole ledger
  } catch (_) { rows = []; }
  const idx = bizIndex(rows);
  if (idx.size) _bizIndexByRoot.set(root, idx);   // a failed or empty read is never cached: the next call reads again
  return idx;
}
function workOf(profileRow, idx) {
  if (!profileRow || !idx || String(profileRow.Status || '').trim().toUpperCase() !== 'ACTIVE') return null;
  const b = idx.get(String(profileRow.EmployerBizId || '').trim());
  if (!b || !String(b.Name || '').trim()) return null;
  return { bizId: String(b.BIZ_ID).trim(), name: String(b.Name).trim(), sector: String(b.Sector || '').trim() || null,
    hood: String(b.Neighborhood || '').trim() || null, staff: num(b.Employee_Count), avgPay: num(b.Avg_Salary), row: b };
}
function workLine(w) {
  if (!w) return null;
  const where = [w.sector, w.hood].filter(Boolean).join(', ');
  const bits = [];
  if (w.staff != null && w.staff > 0) bits.push(fmtInt(w.staff) + ' on staff');
  const pay = avgPayText(w.row);
  if (pay) bits.push(pay);
  return 'works at ' + w.name + (where ? ' (' + where + ')' : '') + (bits.length ? ' — ' + bits.join('; ') : '');
}
/** The slice post-pass: `work` on the first prewrite.peopleCap (else 12) people — the people W1 shows (livedExperiencePacket
 *  caps its candidates the same way). Never touches `profile` (the 300-char clip, G6) or `facts`. A seat with
 *  `workCard: false` (Voices, 500+ page-owners) is stamped so the sourcing pool adds none either. */
function withWorkCards(slice, seat, profiles, idx) {
  if (!slice || slice.empty) return slice;
  slice.kitVersion = KIT_VERSION;
  if (seat && seat.writerSubjects) slice.writerSubjects = seat.writerSubjects;   // pipeline.131 Cut 2b: a roster seat's writer list stays narrow
  if (seat && seat.workCard === false) { slice.workCard = false; return slice; }
  const cap = (slice.prewrite && Number(slice.prewrite.peopleCap)) || 12;
  for (const c of (slice.citizens || []).slice(0, cap)) {
    if (!c || c.work) continue;
    const line = workFor(profiles, c.popid || c.pop, idx);
    if (line) c.work = line;
  }
  return slice;
}
/** pipeline.131 Cut 5 (S3 + S2): a person's whole week off LifeHistory_Log — every line of theirs this Cycle, morning to
 *  night (lines with no `when:` keep their record order, last), each with its room (PlaceId, else the first `place:` tag:
 *  a business by name; a program by name only where the seat may name programs — off on faith and liaison, builder
 *  2026-11-23; a household is no room to name), its company (WithPopId by name) and, when two or more citizens drew the
 *  same sentence, how many — counted by DISTINCT citizen (G12), worded so it never reads as attendance or admissions. */
const PART_ORDER = { morning: 0, afternoon: 1, evening: 2, night: 3 };
// The record's own bookkeeping (tier moves, intake, ledger adds, career-state key=value rows) is not a life line — the
// Lives page has always left it out; the week does the same (agy 2026-12-08 Cut 5 F2: 77 such rows at C119).
const BOOKKEEPING = /Emerged into Tier|Added to Simulation_Ledger|Updated to Tier|Promoted to Tier|Intake at Tier|Media usage C\d|^[a-z]+=[^|]*\|[a-z]+=/i;
// The week also leaves out the media desk's own ledger lines (agy Cut 5 re-review: 7 at C119) — the usage count, the fame
// floor, a tier fading. Lives keeps its own rule (BOOKKEEPING) unchanged; whether Tamsin's page drops these is its own call.
const WEEK_BOOKKEEPING = /UsageCount now|media usage — permanent|Tier \d+ -> \d+/i;
const IDS_IN_TEXT = /\s*\((?:POP|BIZ|PRG|HH)-\d+\)/gi;   // a bare id in parentheses, as V2 strips them from profiles
function tagValue(tag, key) {
  const m = String(tag || '').match(new RegExp('(?:^|\\|)' + key + ':([^|]+)'));
  return m ? m[1].trim() : null;
}
function lifeLineKey(text) { return String(text || '').replace(/\s+near\s+.*$/i, '').trim(); }
/** Distinct citizens and neighborhoods per sentence (the ` near …` tail stripped). */
function sharedCounts(rows) {
  const out = new Map();
  for (const r of rows || []) {
    const k = lifeLineKey(r.EventText);
    if (!k) continue;
    if (!out.has(k)) out.set(k, { pops: new Set(), hoods: new Set() });
    const e = out.get(k);
    if (r.POPID) e.pops.add(String(r.POPID).trim().toUpperCase());
    if (r.Neighborhood) e.hoods.add(String(r.Neighborhood).trim());
  }
  return new Map([...out].map(([k, e]) => [k, { citizens: e.pops.size, hoods: e.hoods.size }]));
}
function sharedText(c) {
  return 'one of ' + fmtInt(c.citizens) + ' citizens on the record who drew this line this cycle, in ' + fmtInt(c.hoods) +
    ' neighborhood' + (c.hoods === 1 ? '' : 's');
}
/** One Cycle's life lines indexed for the week: by POPID in record order, the shared counts, program names. */
function lifeIndex(rows, cycle, programs) {
  const life = (rows || []).filter(r => r && String(r.Cycle) === String(cycle) && String(r.EventText || '').trim() && r.POPID &&
    !BOOKKEEPING.test(String(r.EventText)) && !WEEK_BOOKKEEPING.test(String(r.EventText)));
  const byPop = new Map();
  for (const r of life) {
    const p = String(r.POPID).trim().toUpperCase();
    if (!byPop.has(p)) byPop.set(p, []);
    byPop.get(p).push(r);
  }
  return { cycle: Number(cycle), byPop, shared: sharedCounts(life),
    programs: new Map((programs || []).filter(x => x && x.Program_ID).map(x => [String(x.Program_ID).trim(), String(x.Name || '').trim()])) };
}
function lifeLines(lx, popid, opts = {}) {
  const rows = (lx && lx.byPop.get(String(popid || '').trim().toUpperCase())) || [];
  const { idx, profiles, allowPrograms } = opts;
  const lines = rows.map((r, i) => {
    const tag = String(r.EventTag || '');
    const placeId = String(r.PlaceId || '').trim() || tagValue(tag, 'place');
    let place = null;
    if (placeId && /^BIZ-/.test(placeId)) place = (idx && idx.get(placeId) && String(idx.get(placeId).Name || '').trim()) || null;
    else if (placeId && /^PRG-/.test(placeId) && allowPrograms) place = lx.programs.get(placeId) || null;
    const withPop = String(r.WithPopId || '').trim() || tagValue(tag, 'contactPopId');
    const withRow = withPop && profiles && profiles.get(withPop.toUpperCase());
    const part = tagValue(tag, 'when');
    const sh = lx.shared.get(lifeLineKey(r.EventText));
    const field = tagValue(tag, 'grain') === 'city' ? 'the city' : tagValue(tag, 'spot') ? 'the spot' : null;
    return { i, line: {
      text: String(r.EventText).replace(IDS_IN_TEXT, '').trim(),
      ...(part ? { part } : {}),
      ...(place ? { place } : {}),
      ...(withRow && String(withRow.Name || '').trim() ? { with: String(withRow.Name).trim() } : {}),
      ...(sh && sh.citizens >= 2 ? { sharedBy: sharedText(sh) } : {}),
      // a field sentence (the engine wrote it about the city or the spot, and gave it to this citizen) says so
      ...(field ? { lineAbout: field } : {}),
    } };
  });
  const rank = l => (l.line.part in PART_ORDER ? PART_ORDER[l.line.part] : 9);
  return lines.sort((a, b) => rank(a) - rank(b) || a.i - b.i).map(l => l.line);
}
function loadBeatTabsSoft(root, cycle, tab) {
  try { return fs.readFileSync(path.join(root, 'output', 'beats', tab + '.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l)); }
  catch (_) { return []; }
}
const _lifeByRoot = new Map();
/** LifeHistory_Log + Community_Programs from the beat dump for one Cycle — fail-soft: no file, an empty index. */
function loadLifeIndex(root = ROOT, cycle) {
  const key = root + '|' + cycle;
  if (_lifeByRoot.has(key)) return _lifeByRoot.get(key);
  const read = tab => {
    try {
      return fs.readFileSync(path.join(root, 'output', 'beats', tab + '.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean).map(l => JSON.parse(l));
    } catch (_) { return []; }
  };
  const lx = lifeIndex(read('LifeHistory_Log'), cycle, read('Community_Programs'));
  if (lx.byPop.size) _lifeByRoot.set(key, lx);   // a failed or empty read is never cached
  return lx;
}
/** The slice post-pass for the week: `week` on the same first-peopleCap people as the work card. A seat with
 *  `weekCard: false` (Voices — "never a count, never a statistic", media-extension.md:166) is stamped and gets none. */
function withWeekCards(slice, seat, profiles, idx, lx) {
  if (!slice || slice.empty) return slice;
  if (seat && seat.weekCard === false) { slice.weekCard = false; return slice; }
  const cap = (slice.prewrite && Number(slice.prewrite.peopleCap)) || 12;
  const allowPrograms = !!(seat && seat.allowPrograms);
  for (const c of (slice.citizens || []).slice(0, cap)) {
    if (!c || (Array.isArray(c.week) && c.week.length)) continue;
    const week = lifeLines(lx, c.popid || c.pop, { idx, profiles, allowPrograms });
    if (week.length) c.week = week;
  }
  return slice;
}
/** The work line for one POPID off a snapshot map (loadProfiles) and a Business_Ledger index, or null. */
function workFor(profiles, popid, idx) {
  const row = profiles && profiles.get && profiles.get(String(popid || '').trim().toUpperCase());
  return workLine(workOf(row, idx));
}

/** Distinct employers off rosterAtSectors rows, as facts, in ledger-ID order. */
function employerFacts(rosterRows, cycle) {
  const seen = new Map();
  for (const r of rosterRows || []) if (r && r.biz && r.biz.BIZ_ID && !seen.has(r.biz.BIZ_ID)) seen.set(r.biz.BIZ_ID, r.biz);
  return [...seen.values()].sort((a, b) => String(a.BIZ_ID).localeCompare(String(b.BIZ_ID), 'en', { numeric: true }))
    .map(b => ({ text: employerLine(b), src: 'output/beats/Business_Ledger.jsonl ' + b.BIZ_ID + ' @C' + cycle }));
}

/** Story_Hook_Deck rows for this cycle addressed to a journalist — colour and pointers, never facts. */
function hooksFor(beats, cycle, journalistName) {
  return (beats.Story_Hook_Deck || [])
    .filter(r => Number(r.Cycle) === Number(cycle) &&
      String(r.SuggestedJournalist || '').trim().toLowerCase() === String(journalistName).toLowerCase())
    .map(r => ({
      text: String(r.HookText || '').trim(), angle: String(r.SuggestedAngle || '').trim() || null,
      domain: r.Domain || null, hood: r.Neighborhood || null, priority: num(r.Priority)
    }))
    .filter(h => h.text);
}

/**
 * hooksFor plus a domain fallback: the engine misroutes or bare-carries several
 * hook classes (FAITH → City Desk, EDUCATION → a desk no roster carries,
 * FAME_WATCH / NEIGHBORHOOD_* / DROPOUT_WAVE raw-carried with no desk at all —
 * engine cuts filed 2026-09-10/14). domainRe matches Domain or HookType;
 * name-matched rows win, domain rows dedupe by text.
 */
function domainHooks(beats, cycle, journalistName, domainRe) {
  const named = hooksFor(beats, cycle, journalistName);
  const seen = new Set(named.map(h => h.text));
  const domain = (beats.Story_Hook_Deck || [])
    .filter(r => Number(r.Cycle) === Number(cycle) &&
      (domainRe.test(String(r.Domain || '').toUpperCase()) || domainRe.test(String(r.HookType || '').toUpperCase())))
    .map(r => ({
      text: String(r.HookText || r.Description || '').trim(), angle: String(r.SuggestedAngle || '').trim() || null,
      domain: r.Domain || r.HookType || null, hood: r.Neighborhood || null, priority: num(r.Priority)
    }))
    .filter(h => h.text && !seen.has(h.text));
  return named.concat(domain);
}

/** Story_Seed_Deck rows for this cycle on a desk — citizens/businesses/colour lines, never the What/Why metric strings. */
function seedsFor(beats, cycle, deskRe) {
  return (beats.Story_Seed_Deck || [])
    .filter(r => Number(r.Cycle) === Number(cycle) && deskRe.test(String(r.Desk || '')))
    .map(r => ({
      seedId: r.SeedID || null, hood: r.Neighborhood || null, domain: r.Domain || null,
      cls: String(r.Class || '').trim() || null, desk: String(r.Desk || '').trim() || null, what: String(r.What || '').trim() || null, why: String(r.Why || '').trim() || null,
      citizens: String(r.Citizens || '').split(';').map(t => t.trim()).filter(Boolean).map(t => {
        const m = t.match(/^(POP-\d+)\s+(.+)$/i);
        return m ? { popid: m[1].toUpperCase(), name: m[2].trim() } : { popid: null, name: t };
      }),
      citizenEvents: String(r.CitizenEvents || '').split('|').map(t => t.trim()).filter(Boolean),
      businesses: String(r.Businesses || '').split(';').map(t => t.trim()).filter(Boolean)
        .map(t => t.replace(/^BIZ-\d+\s+/i, ''))
    }));
}

/** A citizen row in the shape livedExperiencePacket.candidateRows reads (slice.citizens first). */
function person(popid, name, role, hood, why, business) {
  return {
    popid, name, role: role || null, neighborhood: hood || null, business: business || null,
    profile: [name, role, business ? business + (hood ? ', ' + hood : '') : hood].filter(Boolean).join(' — '),
    why: why || 'on the beat record this cycle'
  };
}
/**
 * pipeline.131 Cut 6: the one "add a citizen to this seat's list" rule the arts, lifestyle and trends builders each
 * copied — a ledger POPID only, never the seat's own reporter, never Tribune staff, once each, to the cap; the reason
 * rides on the profile line every packet prints. Returns true when the citizen was taken, so a caller can try the next.
 */
/**
 * pipeline.131 Cut 6 (builder 2026-12-08, grok's housing-pressure review, fold #2): HousingPressure is the prosperity
 * strain growth raises (neighborhoodTrajectoryEngine.js:29 "sustained growth raises it"). On a growing block the line
 * says so — as what growth does, not what the number did this week (it can fall in a growth week). Never on decay/steady.
 */
function pressureText(pressure, trajectory) {
  return 'housing demand ' + pressure + (String(trajectory || '').trim().toLowerCase() === 'growth' ? ' (a growing block — growth raises this number)' : '');
}
function personAdder(seat, profiles, people, cap) {
  return (popid, why) => {
    const id = String(popid || '').toUpperCase();
    if (!/^POP-\d+$/.test(id) || id === seat.popid || isMediaStaff(profiles, id) || people.some(p => p.popid === id) || people.length >= cap) return false;
    const p = personFromProfile(profiles, id, why);
    if (!p) return false;
    p.profile = p.profile + ' — ' + why;
    people.push(p);
    return true;
  };
}
function personFromProfile(profiles, popid, why, hoodFallback) {
  const p = profiles.get(String(popid).toUpperCase());
  if (!p) return null;
  return person(String(popid).toUpperCase(), String(p.Name || '').trim(), String(p.RoleType || '').trim() || null,
    String(p.Neighborhood || '').trim() || hoodFallback || null, why);
}
/**
 * A cultural figure's neighborhood for the packet. Cultural_Ledger.Neighborhood is the
 * hood of the sighting the engine staged the cycle the entity was registered
 * (buildEveningFamous.js picks it at random) — never where the person lives. When the
 * figure links to a ledger citizen, the citizen row's Neighborhood is the one Rhea checks
 * against, so that wins; the sighting hood is only kept for figures with no citizen row.
 * Returns { hood, hoodSource } — hoodSource is 'ledger' | 'sighting' | null.
 */
function figureHood(profiles, popids, sightingHood) {
  for (const popid of popids || []) {
    const p = profiles && profiles.get ? profiles.get(String(popid).toUpperCase()) : null;
    const hood = p ? String(p.Neighborhood || '').trim() : '';
    if (hood) return { hood, hoodSource: 'ledger' };
  }
  const s = String(sightingHood || '').trim();
  return { hood: s || null, hoodSource: s ? 'sighting' : null };
}
function citizenTags(people) {
  return people.map(p => p.name + ' (' + p.popid + ')');
}

/**
 * Assemble the common slice shape. `seat` = { slug, name, popid, desk, kind, domain, approach, roomIsYours }.
 * `body` = { hood, label, angle, hookLine, facts:[{text,src}], people:[person], deltas, hooks, note, extra }.
 */
function makeSlice(seat, cycle, beats, body) {
  const people = body.people || [];
  const facts = body.facts || [];
  return {
    version: seat.version, empty: false, cycle: Number(cycle), kind: seat.kind, seat: {
      slug: seat.slug, name: seat.name, popid: seat.popid, desk: seat.desk, domain: seat.domain
    },
    hood: body.hood || null,
    pulse: { className: seat.kind, score: 100, label: body.label, hood: body.hood || null, source: body.ref },
    story: {
      kind: seat.kind, angle: body.angle, label: body.label, hookLine: body.hookLine, hood: body.hood || null,
      citizens: citizenTags(people), popids: people.map(p => p.popid), ref: body.ref, cycle: Number(cycle)
    },
    approach: seat.approach + ' ' + FACTS_TAIL,
    citizens: people,
    facts,
    prewrite: {
      schema: SCHEMA, method: 'BEAT_TAB_FACTS', missing: [],
      angle: body.angle, hookLine: body.hookLine,
      anchorFacts: facts.map(f => f.text), evidence: facts,
      forbidden: FORBIDDEN,
      deltas: body.deltas || null, hooks: body.hooks || [], note: body.note || null,
      // pipeline.70: what the citizens' own pages say — colour and sourcing, never a number in print.
      pageVoices: body.pageVoices || [],
      // a seat whose slice is threads (Lives) asks the prompt for more than the default 12 fact lines
      ...(body.factCap ? { factCap: Number(body.factCap) } : {}),
      ...(body.peopleCap ? { peopleCap: Number(body.peopleCap) } : {}),
      ...(body.factChars ? { factChars: Number(body.factChars) } : {}),
      roomIsYours: seat.roomIsYours
    },
    ...(body.extra || {}),
    pointers: [body.ref].concat((body.hooks || []).length ? ['output/beats/Story_Hook_Deck.jsonl (hooks for ' + seat.name + ' this cycle)'] : [])
  };
}

function emptySlice(seat, cycle, reason) {
  return { version: seat.version, empty: true, cycle: Number(cycle), kind: seat.kind,
    seat: { slug: seat.slug, name: seat.name, popid: seat.popid, desk: seat.desk, domain: seat.domain },
    reason, approach: seat.approach + ' ' + FACTS_TAIL };
}

function formatMarkdown(slice) {
  if (!slice || slice.empty) {
    return '# ' + ((slice && slice.seat && slice.seat.name) || 'beat') + ' slice (EMPTY)\n\n_' + ((slice && slice.reason) || 'no slice') + '_\n';
  }
  const L = [];
  L.push('# ' + slice.seat.name + ' — ' + slice.seat.domain + ' slice');
  L.push('');
  L.push('Cycle **C' + slice.cycle + '** · kind `' + slice.kind + '`' + (slice.hood ? ' · hood **' + slice.hood + '**' : ''));
  L.push('');
  L.push('## THE SLICE');
  L.push('- Angle: ' + slice.story.angle);
  L.push('- Hook: ' + slice.story.hookLine);
  if (slice.prewrite.note) L.push('- Note: ' + slice.prewrite.note);
  if (slice.prewrite.deltas) L.push('- Prior cycle: ' + slice.prewrite.deltas.state + (slice.prewrite.deltas.vs != null ? ' (C' + slice.prewrite.deltas.vs + ')' : ''));
  L.push('');
  L.push('## FACTS (each line is a row on the record)');
  for (const f of slice.facts) L.push('- ' + f.text + '  _[' + f.src + ']_');
  L.push('');
  L.push('## PEOPLE ON THE RECORD (your sources — real; never invent another)');
  if (!slice.citizens.length) L.push('_none named on this beat this cycle — the people in the room are yours to paint, unnamed_');
  for (const c of slice.citizens) {
    L.push('- ' + c.profile + ' — ' + c.why);
    if (c.work) L.push('  - ' + c.work);   // pipeline.131 Cut 2
    for (const w of c.week || []) L.push('  - ' + [w.part, w.text, w.place && 'at ' + w.place, w.with && 'with ' + w.with, w.sharedBy, w.lineAbout && '(a line about ' + w.lineAbout + ')'].filter(Boolean).join(' · '));   // Cut 5
  }
  L.push('');
  if ((slice.prewrite.hooks || []).length) {
    L.push('## CITY HOOKS FOR YOU (colour, not fact)');
    for (const h of slice.prewrite.hooks) L.push('- ' + h.text + (h.angle ? ' (' + h.angle + ')' : ''));
    L.push('');
  }
  if ((slice.prewrite.pageVoices || []).length) {
    L.push('## THE PAGES SAY (the citizens\' own words — colour and sourcing, never a number in print)');
    for (const v of slice.prewrite.pageVoices) L.push('- ' + v);
    L.push('');
  }
  L.push('## THE ROOM IS YOURS');
  L.push(slice.prewrite.roomIsYours || '');
  L.push('');
  L.push('## APPROACH');
  L.push(slice.approach);
  L.push('');
  L.push('## FORBIDDEN');
  for (const f of slice.prewrite.forbidden) L.push('- ' + f);
  L.push('');
  L.push('## POINTERS');
  for (const p of slice.pointers) L.push('- ' + p);
  L.push('');
  L.push('_Facts are the rows; the room is the reporter\'s._');
  return L.join('\n') + '\n';
}

// engine.270 (builder 2026-12-05/06): an open engine storyline no article has covered goes in its beat's slice —
// "Say it; any article counts", seats "Carmen + Maria Keen". Covered = any article on Storyline_Ledger (Articles > 0);
// shown once at least one Saturday close has passed with it on the record. Reporters still pick.
const STORYLINE_BEAT_SEATS = { civic: ['carmen-delaine', 'maria-keen'] };
const STORYLINES_VERSION = 'UNCOVERED/1';
function storylineRouted(slug) { return Object.values(STORYLINE_BEAT_SEATS).some((s) => s.includes(slug)); }

// Pure: registry entries (desk_signal storylineRegistry, carrying `coverage`) -> the seat's uncovered lines.
function uncoveredStorylineFacts(registry, cycle, slug, signalRef) {
  const c = Number(cycle);
  return (Array.isArray(registry) ? registry : []).filter((e) => e && e.status === 'open' && e.coverage &&
      Number(e.coverage.articles) === 0 && Number(e.coverage.onRecordSince) > 0 && Number(e.coverage.onRecordSince) < c &&
      (e.desks || []).some((d) => (STORYLINE_BEAT_SEATS[d] || []).includes(slug)))
    .map((e) => {
      const name = String(e.name || e.id);
      const head = e.stage && name.endsWith(' \u2014 ' + e.stage) ? name.slice(0, -(' \u2014 ' + e.stage).length) : name;
      const hoods = (e.hoods || []).length ? ' (' + e.hoods.join(', ') + ')' : '';
      return {
        text: head + hoods + (e.stage ? ' \u2014 ' + e.stage : '') + '. The paper has filed no article on it since it came onto the storyline record at C' +
          e.coverage.onRecordSince + ' (as of the C' + (c - 1) + ' Saturday close).',
        src: (signalRef || 'desk_signal storylineRegistry') + ' ' + e.id + ' \u00b7 Storyline_Ledger',
        id: e.id,
      };
    });
}

// The seat's uncovered lines after its seeds, before the record; factCap rises by the count (as seeds do). Pure on the slice.
function withUncoveredStorylines(slice, seat, signal, signalRef) {
  if (!slice || slice.empty || !storylineRouted(seat.slug)) return slice;
  slice.storylinesVersion = STORYLINES_VERSION;
  // agy 12-06 A1: a signal from another Cycle is not this week's coverage
  if (!signal || !signal.meta || Number(signal.meta.cycle) !== Number(slice.cycle)) throw new Error('desk signal is C' + (signal && signal.meta && signal.meta.cycle) + ', not C' + slice.cycle);
  const lines = uncoveredStorylineFacts(signal.storylineRegistry, slice.cycle, seat.slug, signalRef);
  slice.uncoveredStorylines = lines.map((l) => l.id); // agy A2: the id itself, never parsed back out of src
  if (!lines.length) return slice;
  if (!slice.prewrite) slice.prewrite = {}; // agy A4
  const at = Array.isArray(slice.seeds) ? slice.seeds.length : 0;
  const facts = (slice.facts || []).slice();
  facts.splice(at, 0, ...lines.map(({ text, src }) => ({ text, src })));
  slice.facts = facts;
  slice.prewrite.anchorFacts = facts.map((f) => f.text);
  slice.prewrite.evidence = facts;
  if (slice.prewrite.factCap) slice.prewrite.factCap = Number(slice.prewrite.factCap) + lines.length;
  return slice;
}

/**
 * Wire a builder: returns { paths, write, load, assignmentFromSlice, enrichAssignment, isSeat, main }.
 * `seat.build(cycle, { root, beats, profiles })` is the per-beat function.
 */
function wire(seat) {
  function paths(cycle, root = ROOT) {
    return {
      json: path.join(root, 'output', 'cron-compare', seat.artifact + '_slice_c' + cycle + '.json'),
      md: path.join(root, 'output', 'slices', 'c' + cycle, seat.slug + '.md')
    };
  }
  function build(cycle, opts = {}) {
    const root = opts.root || ROOT;
    // a record that reads no beat tab (the live sports seats: tabs []) does not wait on the beat dump's Cycle
    const beats = opts.beats || ((seat.tabs || []).length ? loadBeatTabs(root, cycle, seat.tabs) : {});
    const profiles = opts.profiles || loadProfiles(root);
    let slice = seat.build(Number(cycle), { root, beats, profiles });
    if (slice && !slice.empty) slice.seat.builder = seat.builder;
    // pipeline.118 (builder 2026-11-27: "They go to their slice"): the engine's story seeds for the seat lead its record.
    // A failure here never costs the seat its record.
    if (slice && !slice.empty && SEEDS.ROUTES[seat.slug]) {
      // pipeline.131 Cut 1: Business_Ledger names a sighting's place for the routes that read it; read on its own so a
      // missing tab costs only that (the place's own name then decides), never the seeds.
      let businesses = null;
      try { businesses = (beats && beats.Business_Ledger) || loadBeatTabs(root, cycle, ['Business_Ledger']).Business_Ledger; }
      catch (e) { businesses = null; }
      try { slice = SEEDS.leadWithSeeds(slice, seat, loadBeatTabs(root, cycle, ['Story_Seed_Deck']).Story_Seed_Deck, profiles, module.exports, { businesses }); }
      catch (e) { console.error('[seeds] ' + seat.slug + ': ' + e.message + ' — record left as built'); }
    }
    // engine.270: an uncovered storyline on the seat's beat follows its seeds. A missing or bad signal never costs the record.
    if (slice && !slice.empty && storylineRouted(seat.slug)) {
      const sig = path.join(root, 'output', 'desk_signal_c' + cycle + '.json');
      try { slice = withUncoveredStorylines(slice, seat, JSON.parse(fs.readFileSync(sig, 'utf8')), 'output/desk_signal_c' + cycle + '.json storylineRegistry'); }
      catch (e) { console.error('[storylines] ' + seat.slug + ': ' + e.message + ' — record left as built'); }
    }
    // pipeline.131 Cut 2: where each shown person works. A missing Business_Ledger costs only the cards.
    if (slice && !slice.empty) {
      try {
        const idx = (beats && Array.isArray(beats.Business_Ledger)) ? bizIndex(beats.Business_Ledger) : loadBizIndex(root);
        slice = withWorkCards(slice, seat, profiles, idx);
        // pipeline.131 Cut 5: their whole week beside it. A missing LifeHistory_Log costs only the week.
        const lx = (beats && Array.isArray(beats.LifeHistory_Log))
          ? lifeIndex(beats.LifeHistory_Log, cycle, beats.Community_Programs || loadBeatTabsSoft(root, cycle, 'Community_Programs'))
          : loadLifeIndex(root, cycle);
        slice = withWeekCards(slice, seat, profiles, idx, lx);
      } catch (e) { console.error('[work] ' + seat.slug + ': ' + e.message + ' — record left as built'); }
    }
    return slice;
  }
  function write(cycle, slice, root = ROOT) {
    const p = paths(cycle, root);
    fs.mkdirSync(path.dirname(p.json), { recursive: true });
    fs.mkdirSync(path.dirname(p.md), { recursive: true });
    fs.writeFileSync(p.json, JSON.stringify(slice, null, 2));
    fs.writeFileSync(p.md, formatMarkdown(slice));
    return p;
  }
  function load(cycle, root = ROOT) {
    const cached = loadJson(paths(cycle, root).json);
    // pipeline.111: a seat read live (seat.live — the sports feed's morning copy) is rebuilt on every load; its source moves mid-Cycle
    // a copy saved before the seeds led the record is rebuilt (pipeline.118)
    if (!seat.live && cached && cached.version === seat.version && !cached.empty && (!SEEDS.ROUTES[seat.slug] || cached.seedsVersion === SEEDS.VERSION) &&
      (!storylineRouted(seat.slug) || cached.storylinesVersion === STORYLINES_VERSION) &&
      cached.kitVersion === KIT_VERSION) return cached;   // pipeline.131 Cut 2: a copy saved before the work cards is rebuilt
    const slice = build(cycle, { root });
    // a live seat's saved copy is only a copy (it is rebuilt on every load): a refused save (a test day's no-write guard) never stops the day
    if (seat.live) { try { write(cycle, slice, root); } catch (e) { /* the copy is not the record */ } } else write(cycle, slice, root);
    return slice.empty ? null : slice;
  }
  function isSeat(assign) {
    if (!assign) return false;
    if (String(assign.persona || '') === seat.slug) return true;
    return seat.nameRe.test(String(assign.name || ''));
  }
  function assignmentFromSlice(slice, assign) {
    if (!slice || slice.empty) return null;
    return Object.assign({}, assign || {}, {
      desk: (assign && assign.desk) || seat.desk,
      name: (assign && assign.name) || seat.name,
      popid: (assign && assign.popid) || seat.popid,
      beatDomain: (assign && assign.beatDomain) || seat.domain.toUpperCase(),
      persona: (assign && assign.persona) || seat.slug,
      approach: slice.approach,
      story: slice.story,
      beatSlice: true,
      beatSeat: seat.slug,
      pulse: slice.pulse,
      prewrite: slice.prewrite
    });
  }
  // A missing or stale dump throws through here on purpose — no seat is staged on nothing.
  function enrichAssignment(assign, cycle, root = ROOT) {
    if (!isSeat(assign)) return assign;
    const slice = load(cycle, root);
    return slice ? assignmentFromSlice(slice, assign) : assign;
  }
  function main() {
    const cycle = arg('--cycle', null) || (() => {
      try { return require(path.join(ROOT, 'lib', 'getCurrentCycle'))({ soft: true, noArgv: true }); } catch (_) { return null; }
    })();
    if (cycle == null) { console.error(seat.builder + ': pass --cycle N'); process.exit(1); }
    let slice;
    try { slice = build(cycle); } catch (e) { console.error(seat.builder + ': ' + e.message); process.exit(2); }
    const p = write(cycle, slice);
    if (process.argv.includes('--json')) console.log(JSON.stringify(slice, null, 2));
    else {
      console.log(seat.slug + ' slice c' + cycle + (slice.empty ? ' EMPTY — ' + slice.reason
        : ' hood=' + (slice.hood || '—') + ' facts=' + slice.facts.length + ' people=' + slice.citizens.length + ' hooks=' + slice.prewrite.hooks.length));
      if (!slice.empty) console.log('  ' + slice.story.hookLine);
      console.log('→ ' + path.relative(ROOT, p.md));
      console.log('→ ' + path.relative(ROOT, p.json));
    }
  }
  return { paths, build, write, load, isSeat, assignmentFromSlice, enrichAssignment, main, formatMarkdown };
}

// ── engine.254 Task 10: the city's money, the court, the care/custody trail ──
// Three cumulative, Cycle-stamped tabs (City_Treasury, Judicial_Ledger,
// Care_Justice_Census) plus the receipt hooks the engine writes for them. Every
// helper reads one cycle's rows and returns typed facts; an empty tab (nothing
// has fired yet) returns no facts — never a throw, never a fact about silence.
// Internal IDs (case IDs embed the POPID) ride in `src`, never in `text`.

const ATHLETE_RE = /\b(?:athlete|player|pitcher|catcher|fielder|shortstop|baseman|designated hitter|coach|manager, oakland)\b/i;
/** A GAME-clock citizen is the sports desks' — never named as a patient or a defendant on a civic beat. */
function sportsSubject(profiles, popid) {
  const p = profiles && profiles.get(String(popid || '').toUpperCase());
  if (!p) return false;
  return String(p.EconomicProfileKey || '') === 'SPORTS_OVERRIDE' || String(p.ClockMode || '').toUpperCase() === 'GAME' ||
    ATHLETE_RE.test(String(p.RoleType || ''));
}

function money(n) {
  if (n == null || !Number.isFinite(Number(n))) return '—';
  const v = Number(n), abs = Math.abs(v);
  const body = abs >= 1e6 ? (Math.round(abs / 1e5) / 10) + 'M' : Math.round(abs).toLocaleString('en-US');
  return (v < 0 ? '-$' : '$') + body;
}

// What each treasury counterparty means, in the words a reporter prints.
const TREASURY_SOURCES = {
  'WEEKLY-ALLOCATION': 'the weekly budget allocation',
  'COURT': 'court money on cleared charges',
  'COURT-NAMED': 'fines paid by named defendants',
  'TICKETS': 'tickets',
  'PROPERTY-TAX': 'property tax',
  'BUSINESS-TAX': 'business tax',
  'GENERAL-FUND': 'the general fund'
};

/**
 * engine.386 — did the firms pay business tax this Cycle? On tax day the engine takes each firm's levy out of its
 * Annual_Revenue and posts the sum as one BUSINESS-TAX revenue row, so every firm's revenue move against the prior dump
 * carries the tax. The row is the fact (written by the step that debited the firms); the TAX_DAY hook is not — it is
 * absent when the property side of tax day fails. Returns the words to set beside a firm's revenue move, or ''.
 */
/** A dump tab a seat can do without: its rows, or [] when the file is missing or unreadable (a bad line is skipped). */
function optionalTabRows(root, tab) {
  try {
    return fs.readFileSync(path.join(root || ROOT, 'output', 'beats', tab + '.jsonl'), 'utf8').split(/\r?\n/).filter(Boolean)
      .map(l => { try { return JSON.parse(l); } catch (_) { return null; } }).filter(Boolean);
  } catch (_) { return []; }
}

function businessTaxNote(treasuryRows, cycle) {
  // the amount is read through any currency dress ("$95,987,296") and the entry through stray spaces
  const paid = (treasuryRows || []).some(r => Number(r.Cycle) === Number(cycle) && String(r.Entry || '').trim().toUpperCase() === 'REVENUE' &&
    String(r.Counterparty || '').trim().toUpperCase() === 'BUSINESS-TAX' && Number(String(r.Amount == null ? '' : r.Amount).replace(/[^0-9.-]/g, '')) > 0);
  return paid ? 'after the business tax the city took out of revenue on tax day this cycle' : '';
}

/**
 * This cycle on City_Treasury: what came in and from where, what went out and to
 * whom, and the balance. `nameOf(counterparty)` turns an initiative ID into its
 * name for the outflow line. Returns { state, facts, income, outflows, opening, closing }.
 */
function treasuryWeek(rows, cycle, src, nameOf) {
  const all = rows || [];
  const week = all.filter(r => Number(r.Cycle) === Number(cycle));
  const out = { state: all.length ? (week.length ? 'ON_RECORD' : 'NO_ROWS_THIS_CYCLE') : 'NO_ROWS', facts: [], income: {}, outflows: [], opening: null, closing: null };
  if (!week.length) return out;
  const first = all.indexOf(week[0]);
  const before = first > 0 ? all[first - 1] : null;
  out.opening = before ? num(before.BalanceAfter) : (num(week[0].BalanceAfter) != null ? num(week[0].BalanceAfter) - (num(week[0].Amount) || 0) : null);
  out.closing = num(week[week.length - 1].BalanceAfter);
  let totalIn = 0, totalOut = 0;
  for (const r of week) {
    const entry = String(r.Entry || '').toUpperCase(), cp = String(r.Counterparty || '').trim(), amt = num(r.Amount) || 0;
    if (entry === 'OPENING') { out.facts.push({ text: 'The city treasury opened this cycle at ' + money(amt), src }); continue; }
    if (entry === 'PREFUNDED') continue;
    if (entry === 'REVENUE') {
      const slot = out.income[cp] || (out.income[cp] = { amount: 0, count: 0, charges: null });
      slot.amount += amt; slot.count += 1; totalIn += amt;
      if (cp === 'COURT') { const m = String(r.Note || '').match(/^(\d+)\s+cleared/); if (m) slot.charges = Number(m[1]); }
      continue;
    }
    if (amt < 0 || entry === 'APPROPRIATION' || entry === 'RENEWAL') {
      out.outflows.push({ entry, counterparty: cp, name: (nameOf && nameOf(cp)) || cp, amount: Math.abs(amt), note: String(r.Note || '').trim() });
      totalOut += Math.abs(amt);
    }
  }
  const parts = Object.keys(out.income).map(cp => {
    const s = out.income[cp];
    let what = TREASURY_SOURCES[cp] || cp.toLowerCase();
    if (cp === 'COURT' && s.charges != null) what = 'court money on ' + s.charges + ' cleared charge' + (s.charges === 1 ? '' : 's');
    if (cp === 'COURT-NAMED') what = 'fines paid by ' + s.count + ' named defendant' + (s.count === 1 ? '' : 's');
    if (cp === 'TICKETS') what = s.count + ' ticket' + (s.count === 1 ? '' : 's');
    return money(s.amount) + ' ' + what;
  });
  if (parts.length) out.facts.push({ text: 'City treasury this cycle took in ' + money(totalIn) + ': ' + parts.join(', '), src });
  if (out.outflows.length) {
    out.facts.push({ text: 'City treasury paid out ' + money(totalOut) + ': ' + out.outflows.map(o => money(o.amount) + ' to ' + o.name + (o.entry === 'RENEWAL' ? ' (renewal)' : '') + (o.entry === 'EXPENSE' ? ' (upkeep' + ((/^(D\d+|CITY)\b/.exec(o.note) || [])[1] ? ', ' + /^(D\d+|CITY)\b/.exec(o.note)[1] : '') + ')' : '') + (/underfunded/i.test(o.note) ? ' — opened underfunded' : '')).join('; '), src });
  }
  if (out.closing != null) {
    out.facts.push({ text: 'City treasury balance at the close: ' + money(out.closing) + (out.opening != null && out.opening !== out.closing ? ' (from ' + money(out.opening) + ')' : ''), src });
  }
  return out;
}

const CUSTODY_STATES = /^(pending|held)$/i;
const HOSPITAL_OPEN_STATES = /^(hospitalized|critical|serious-condition|injured|recovering)$/i;

/**
 * Judicial_Ledger cases that moved this cycle or still hold someone, joined to the
 * fine the court took (City_Treasury COURT-NAMED, by case ID). A GAME-clock
 * citizen's case is named like anyone's (pipeline.73 (builder 2026-10-13): "Citizens are citizens" — an athlete on the record is on every beat; sports keeps the availability/team-effect angle.). Returns { cases }.
 */
function courtCases(judicialRows, treasuryRows, cycle, profiles, src) {
  const fines = new Map();
  for (const r of treasuryRows || []) {
    if (Number(r.Cycle) !== Number(cycle) || String(r.Counterparty || '') !== 'COURT-NAMED') continue;
    const m = String(r.Note || '').match(/case\s+(\S+)/i);
    if (m) fines.set(m[1].replace(/,$/, ''), num(r.Amount));
  }
  const cases = [];
  for (const c of judicialRows || []) {
    const caseId = String(c.CaseId || '').trim();
    if (!caseId) continue;
    const touched = ['OpenCycle', 'ArrestCycle', 'DecisionCycle', 'ResolveCycle', 'LastTransitionCycle'].some(k => Number(c[k]) === Number(cycle));
    const inCustody = CUSTODY_STATES.test(String(c.StatusNow || '').trim());
    if (!touched && !inCustody) continue;
    const popid = String(c.POPID || '').toUpperCase();
    const name = String(c.Name || '').trim();
    if (!name) continue;
    const hood = String(c.Neighborhood || '').trim() || null;
    const gravity = String(c.ChargeGravity || '').trim();
    const status = String(c.StatusNow || '').trim();
    const outcome = String(c.Outcome || '').trim();
    const held = num(c.CyclesHeld);
    const fine = fines.get(caseId);
    const bits = [name + (hood ? ' (' + hood + ')' : '') + ' — ' + (gravity ? gravity + ' charge' : 'a charge') + (c.ChargeCause ? ' after ' + String(c.ChargeCause).trim() : '')];
    if (Number(c.ArrestCycle) === Number(cycle)) bits.push('arrested this cycle');
    bits.push(inCustody ? 'in custody (' + status + ')' + (held ? ', held ' + held + ' cycle' + (held === 1 ? '' : 's') : '') : status || 'status unrecorded');
    if (outcome) bits.push('outcome ' + outcome + (Number(c.ResolveCycle) === Number(cycle) ? ' this cycle' : ''));
    if (fine != null) bits.push('fined ' + money(fine) + ' by the court');
    cases.push({ caseId, popid, name, hood, gravity, status, outcome, inCustody, cyclesHeld: held, fine: fine != null ? fine : null,
      arrestedThisCycle: Number(c.ArrestCycle) === Number(cycle), resolvedThisCycle: Number(c.ResolveCycle) === Number(cycle),
      text: bits.join(', '), src: src + ' ' + caseId });
  }
  cases.sort((a, b) => (b.arrestedThisCycle - a.arrestedThisCycle) || (b.resolvedThisCycle - a.resolvedThisCycle) || (b.inCustody - a.inCustody) || a.name.localeCompare(b.name));
  return { cases };
}

/**
 * Care_Justice_Census for one system ('judicial' | 'hospital') this cycle, read
 * one scope at a time off the IntakeType `all` rows — the typed rows are never
 * summed on top of them, and `city` is never added to the hoods. A row whose
 * Completeness is not `complete` keeps its numbers off the facts and says so.
 * `demandByHood` (hoodKey → number) is the demand side (incidents — Crime_Metrics
 * IncidentCount — or sick residents); `namesByHood` (hoodKey → [names]) is the people the ledger holds in
 * that system at the close (custody: StatusNow pending/held; care: admitted by and not discharged at the Cycle).
 * p133 (2026-12-11): the reader is handed the city's numbers and these people by name — never the census's
 * tracked / other-resident split (TrackedIntakes, TrackedOccupancy, OtherResident*), which stays on the read
 * object for the code and never reaches a line.
 */
function censusTrail(censusRows, cycle, system, { demandByHood, namesByHood } = {}) {
  const mine = (censusRows || []).filter(r => Number(r.Cycle) === Number(cycle) && String(r.System || '') === system);
  const rows = mine.filter(r => String(r.IntakeType || '') === 'all');
  const out = { state: rows.length ? 'ON_RECORD' : ((censusRows || []).length ? 'NO_ROWS_THIS_CYCLE' : 'NO_ROWS'), city: null, unallocated: null, hoods: [] };
  // pipeline.131 Cut 3 (S6): the typed rows (IntakeType ≠ 'all') give the intake kind per scope; read, never summed onto 'all'.
  const kindsOf = new Map();
  for (const r of mine) {
    const kind = String(r.IntakeType || '').trim();
    if (!kind || kind === 'all' || String(r.Completeness || '') !== 'complete') continue;
    const k = String(r.GeographicScope || '') + '|' + hoodKey(r.Neighborhood);
    if (!kindsOf.has(k)) kindsOf.set(k, []);
    kindsOf.get(k).push({ kind, intakes: num(r.TotalIntakes) });
  }
  // pipeline.133: the first Cycle on a new census method (cj-2 → cj-3) restates the hospital's stock — its opening is
  // last Cycle's on the old method and its exits are not people leaving, so neither is handed on; the line reads
  // admissions and the close. One Cycle; the judicial counts do not come off the hood table and are not touched.
  const methodOf = (c) => {
    const row = (censusRows || []).find(r => Number(r.Cycle) === Number(c) && String(r.System || '') === system &&
      String(r.GeographicScope || '') === 'city' && String(r.IntakeType || '') === 'all');
    return row && String(row.MethodVersion || '').trim() ? String(row.MethodVersion).trim() : null;
  };
  const restated = system === 'hospital' && methodOf(cycle) != null && methodOf(Number(cycle) - 1) != null && methodOf(cycle) !== methodOf(Number(cycle) - 1);
  const read = r => {
    const complete = String(r.Completeness || '') === 'complete';
    const key = hoodKey(r.Neighborhood);
    return {
      scope: r.GeographicScope, hood: String(r.Neighborhood || '').trim() || null, complete, completeness: String(r.Completeness || '') || 'unrecorded',
      demand: demandByHood && demandByHood.has(key) ? demandByHood.get(key) : null,
      intakes: complete ? num(r.TotalIntakes) : null, tracked: complete ? num(r.TrackedIntakes) : null, other: complete ? num(r.OtherResidentIntakes) : null,
      opening: complete && !restated ? num(r.OpeningOccupancy) : null,
      closing: complete ? num(r.ClosingOccupancy) : null, trackedOcc: complete ? num(r.TrackedOccupancy) : null, otherOcc: complete ? num(r.OtherResidentOccupancy) : null,
      beds: complete && system === 'hospital' ? num(r.BedsOccupied) : null, exits: complete && !restated ? num(r.Exits) : null,
      kinds: complete ? (kindsOf.get(String(r.GeographicScope || '') + '|' + key) || []) : [],
      names: (namesByHood && namesByHood.get(key)) || []
    };
  };
  for (const r of rows) {
    const t = read(r);
    if (t.scope === 'city') out.city = t;
    else if (t.scope === 'unallocated') out.unallocated = t;
    else if (t.scope === 'neighborhood' && t.hood) out.hoods.push(t);
  }
  out.hoods.sort((a, b) => ((b.closing || 0) - (a.closing || 0)) || ((b.intakes || 0) - (a.intakes || 0)) || a.hood.localeCompare(b.hood));
  return out;
}

// pipeline.131 Cut 1: the judicial demand number is the hood's Crime_Metrics IncidentCount (buildSafetySlice.js
// demandByHood), so it reads "incidents", not "charges"; one of either reads singular.
const TRAIL_WORDS = {
  judicial: { demand: 'incidents', demandOne: 'incident', intake: 'arrest', occ: 'in custody', exit: 'left custody', beds: null },
  hospital: { demand: 'sick residents', demandOne: 'sick resident', intake: 'admission', occ: 'in care', exit: 'left care', beds: 'beds' }
};
// pipeline.131 Cut 3 (S6): the hood line opens with who was already there (OpeningOccupancy) and carries the hood's
// exits (Exits), each labelled; the citywide line the same, plus one line of intakes by kind off the typed rows.
function trailLine(t, system) {
  const w = TRAIL_WORDS[system];
  if (!t.complete) return t.hood + ': census ' + t.completeness + ' this cycle — numbers withheld' + (t.names.length ? '; ' + w.occ + ': ' + t.names.join(', ') : '');
  const bits = [];
  if (t.demand != null) bits.push(fmtInt(t.demand) + ' ' + (Number(t.demand) === 1 ? w.demandOne : w.demand));
  bits.push(fmtInt(t.intakes) + ' ' + w.intake + ((t.intakes || 0) === 1 ? '' : 's'));
  if (t.exits != null) bits.push(fmtInt(t.exits) + ' ' + w.exit);
  bits.push(fmtInt(t.closing) + ' ' + w.occ + ' at the close');
  if (w.beds && t.beds != null) bits.push(t.beds + ' ' + w.beds + ' occupied');
  // p133: the people the ledger holds there at the close, by name, under the line's own occupancy word. No name, nothing
  // more: a census count of ledger people with no name here (a sports-clock citizen, or a lost write) is not the reader's.
  return t.hood + ': ' + (t.opening != null ? fmtInt(t.opening) + ' ' + w.occ + ' at the open; ' : '') + bits.join(' → ') +
    (t.names.length ? '; ' + w.occ + ': ' + t.names.join(', ') : '');
}
/** The intakes by kind at one scope, from the typed rows — only when the system records more than one kind. */
function kindLine(t, system) {
  const w = TRAIL_WORDS[system];
  if (!t || !t.complete || !t.kinds || t.kinds.length < 2) return null;
  const sum = t.kinds.reduce((a, k) => a + (k.intakes || 0), 0);
  return w.intake.charAt(0).toUpperCase() + w.intake.slice(1) + 's by kind this cycle' + (t.scope === 'city' ? ', citywide' : ' in ' + t.hood) + ': ' +
    t.kinds.map(k => fmtInt(k.intakes) + ' ' + String(k.kind).replace(/-/g, ' ')).join(', ') +
    (t.intakes != null && sum === t.intakes ? ' — together the ' + fmtInt(t.intakes) + ' ' + w.intake + (t.intakes === 1 ? '' : 's') + ' above' : '');
}
/** Facts off a censusTrail: one city line, the city's intakes by kind, then up to `maxHoods` hood lines (one scope each). */
function censusFacts(trail, system, src, maxHoods = 4) {
  const facts = [];
  if (trail.state !== 'ON_RECORD') return facts;
  const w = TRAIL_WORDS[system];
  const c = trail.city;
  if (c) {
    facts.push({
      text: c.complete
        ? 'Citywide ' + (system === 'judicial' ? 'custody' : 'hospital') + ' this cycle: ' + fmtInt(c.intakes) + ' ' + w.intake + ((c.intakes || 0) === 1 ? '' : 's') +
          '; ' +
          (c.opening != null ? fmtInt(c.opening) + ' ' + w.occ + ' at the open, ' + fmtInt(c.closing) + ' at the close' : fmtInt(c.closing) + ' ' + w.occ + ' at the close') +
          (w.beds && c.beds != null ? ', ' + c.beds + ' ' + w.beds + ' occupied' : '') + (c.exits ? '; ' + c.exits + ' ' + w.exit : '')
        : 'Citywide ' + (system === 'judicial' ? 'custody' : 'hospital') + ' census is ' + c.completeness + ' this cycle — the city number is withheld',
      src: src + ' city'
    });
    const kl = kindLine(c, system);
    if (kl) facts.push({ text: kl, src: src + ' city (typed IntakeType rows)' });
  }
  for (const t of trail.hoods.slice(0, maxHoods)) facts.push({ text: trailLine(t, system), src: src + ' ' + t.hood });
  return facts;
}

/**
 * engine.404 — small visits to care, in a desk's words. A visit is treated and sent home the same week: never
 * "admitted", never a "stay", and never the census's tracked / other-resident split.
 * careVisitParts: a LifeHistory_Log EventTag `Care-Visit|care_visit|kind:<key>|place:<BIZ>` → its kind and place, else null
 * (the ambulance's small call carries Care-Visit|chaos_cars|… and is the chaos table's line, not this one).
 */
const CARE_VISIT_CONFIG = require('../utilities/careVisitConfig.js');
function careVisitParts(eventTag) {
  const parts = String(eventTag || '').split('|').map(x => x.trim());
  if (parts[0] !== 'Care-Visit' || parts[1] !== 'care_visit') return null;
  const of = pre => { const hit = parts.find(x => x.indexOf(pre) === 0); return hit ? hit.slice(pre.length) : ''; };
  const kind = CARE_VISIT_CONFIG.careVisitKindByKey_(of('kind:'));
  return { kindKey: of('kind:'), kindLabel: kind ? kind.label : null, bizId: of('place:') || null };
}
/** The place a visit was seen at, by name off Business_Ledger rows; null when the row is not there. */
function careVisitPlaceName(businesses, bizId) {
  const b = (businesses || []).find(x => String(x.BIZ_ID || '').trim() === String(bizId || '').trim());
  return b && String(b.Name || '').trim() ? String(b.Name).trim() : null;
}
/**
 * The health desk's visit lines for one Cycle: the city's count with each hood's (the census `visit` rows — written
 * only when the city row is complete), then one line per followed resident seen (the log's walk-in rows).
 * Returns { facts, seen: [{ popid, name, hood }] }.
 */
function careVisitFacts(censusRows, logRows, cycle, { businesses } = {}) {
  const facts = [], seen = [];
  const mine = (censusRows || []).filter(r => Number(r.Cycle) === Number(cycle) && String(r.System || '') === 'visit' &&
    String(r.IntakeType || '') === 'all' && String(r.Completeness || '') === 'complete');
  const city = mine.find(r => String(r.GeographicScope || '') === 'city');
  if (city && num(city.TotalIntakes) != null) {
    const hoods = mine.filter(r => String(r.GeographicScope || '') === 'neighborhood' && (num(r.TotalIntakes) || 0) > 0)
      .sort((a, b) => num(b.TotalIntakes) - num(a.TotalIntakes) || String(a.Neighborhood).localeCompare(String(b.Neighborhood)));
    facts.push({
      text: 'Treated and sent home the same week, citywide this cycle: ' + fmtInt(num(city.TotalIntakes)) +
        (hoods.length ? ' — ' + hoods.map(h => String(h.Neighborhood).trim() + ' ' + fmtInt(num(h.TotalIntakes))).join(', ') : ''),
      src: 'output/beats/Care_Justice_Census.jsonl visit @C' + cycle
    });
  }
  for (const r of logRows || []) {
    if (Number(r.Cycle) !== Number(cycle) || !r.POPID) continue;
    const v = careVisitParts(r.EventTag);
    if (!v) continue;
    const name = String(r.Name || '').trim() || 'a resident';   // agy diff F2: never a POPID on the page
    const hood = String(r.Neighborhood || '').trim();
    const place = careVisitPlaceName(businesses, v.bizId);
    facts.push({
      text: name + (hood ? ' (' + hood + ')' : '') + ' — treated and sent home' + (v.kindLabel ? ': ' + v.kindLabel : '') + (place ? ', seen at ' + place : ''),
      src: 'output/beats/LifeHistory_Log.jsonl ' + String(r.POPID).trim() + ' @C' + cycle
    });
    seen.push({ popid: String(r.POPID).trim(), name, hood: hood || null });
  }
  return { facts, seen };
}

/** The names per hood off the two ledgers, for the census trail (custody: StatusNow pending/held; care: in care at the Cycle). */
function custodyNamesByHood(judicialRows, profiles) {
  const m = new Map();
  for (const c of judicialRows || []) {
    if (!CUSTODY_STATES.test(String(c.StatusNow || '').trim()) || !c.Name) continue;
    const k = hoodKey(c.Neighborhood);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(String(c.Name).trim());
  }
  return m;
}
function careNamesByHood(hospitalRows, profiles, cycle) {
  const m = new Map();
  for (const r of hospitalRows || []) {
    if (!r.Name) continue;
    // engine.364: a stay is in care by its Cycles (admitted by, not yet discharged at, the Cycle), the
    // same rule the health slice's patient lines use; with no Cycle given, by the open states as before.
    if (cycle != null) {
      const adm = num(r.AdmitCycle), dis = num(r.DischargeCycle);
      if (!((adm == null || adm <= cycle) && (dis == null || dis > cycle))) continue;
    } else if (!HOSPITAL_OPEN_STATES.test(String(r.StatusNow || '').trim())) continue;
    const k = hoodKey(r.Neighborhood);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(String(r.Name).trim());
  }
  return m;
}

/** The engine's receipt hooks (numbers in the text are the engine's own) as facts, by HookType; a hood filter when the beat is one block. */
function receiptHookFacts(hookRows, cycle, typeRe, src, hood) {
  const seen = new Set();
  return (hookRows || [])
    .filter(r => Number(r.Cycle) === Number(cycle) && typeRe.test(String(r.HookType || '').toUpperCase()) &&
      (hood === undefined || hoodKey(r.Neighborhood) === hoodKey(hood)))
    // The engine's own fine line names the case ID (it embeds the POPID): the ID stays in src, the prose loses it.
    .map(r => ({ text: String(r.HookText || '').trim().replace(/,?\s*case J-C\d+-POP-\d+/gi, ''), src: src + ' ' + String(r.HookType || '').toUpperCase() + (r.Neighborhood ? ' ' + r.Neighborhood : '') }))
    .filter(f => f.text && !seen.has(f.text) && seen.add(f.text));
}

const DEBT_CRISIS_LINE = 5; // the engine's own line (generationalWealthEngine: debt >= 5 raises DEBT_CRISIS)
function parseDialState(raw) {
  if (!raw) return null;
  if (typeof raw === 'object') return raw;
  try { return JSON.parse(String(raw)); } catch (_) { return null; }
}
/**
 * Debt as a pattern this cycle: who defaulted (the ledger's own mark,
 * DialState.debtDefault.l === cycle), where the DEBT_CRISIS / DEBT_DEFAULT hooks
 * landed, and how many on the ledger sit at or over the engine's crisis line.
 * `hood` narrows every count to one block. Returns { defaults, crisisByHood, overLine, overLineByHood, facts }.
 */
function debtPattern(profiles, hookRows, cycle, src, hood) {
  const want = hood === undefined ? null : hoodKey(hood);
  const defaults = [];
  let overLine = 0;
  const overLineByHood = new Map();
  for (const p of (profiles || new Map()).values()) {
    const h = String(p.Neighborhood || '').trim();
    if (want != null && hoodKey(h) !== want) continue;
    const lvl = num(p.DebtLevel);
    if (lvl != null && lvl >= DEBT_CRISIS_LINE) {
      overLine += 1;
      overLineByHood.set(h, (overLineByHood.get(h) || 0) + 1);
    }
    const ds = parseDialState(p.DialState);
    if (ds && ds.debtDefault && Number(ds.debtDefault.l) === Number(cycle)) {
      defaults.push(person(String(p.POPID).toUpperCase(), String(p.Name || '').trim(), String(p.RoleType || '').trim() || null, h || null,
        'defaulted on the debts this cycle (Simulation_Ledger)'));
    }
  }
  const crisisByHood = new Map();
  for (const r of hookRows || []) {
    if (Number(r.Cycle) !== Number(cycle)) continue;
    const t = String(r.HookType || '').toUpperCase();
    if (t !== 'DEBT_CRISIS' && t !== 'DEBT_DEFAULT') continue;
    const h = String(r.Neighborhood || '').trim() || 'unplaced';
    if (want != null && hoodKey(h) !== want) continue;
    if (!crisisByHood.has(h)) crisisByHood.set(h, { crisis: 0, defaults: 0 });
    crisisByHood.get(h)[t === 'DEBT_CRISIS' ? 'crisis' : 'defaults'] += 1;
  }
  const facts = [];
  const crisisTotal = [...crisisByHood.values()].reduce((a, v) => a + v.crisis, 0);
  const defaultHooks = [...crisisByHood.values()].reduce((a, v) => a + v.defaults, 0);
  if (crisisTotal || defaultHooks || defaults.length) {
    const bits = [];
    if (crisisTotal) bits.push(crisisTotal + ' household' + (crisisTotal === 1 ? "'s" : "s'") + ' debts crossed the line this cycle' +
      (want == null ? ' (' + [...crisisByHood].filter(([, v]) => v.crisis).map(([h, v]) => h + ' ' + v.crisis).join(', ') + ')' : ''));
    const d = Math.max(defaultHooks, defaults.length);
    if (d) bits.push(d + ' defaulted' + (defaults.length ? ': ' + defaults.map(p => p.name + (want == null && p.neighborhood ? ' (' + p.neighborhood + ')' : '')).join(', ') : ''));
    facts.push({ text: (want == null ? 'Debt this cycle: ' : hood + ' debt this cycle: ') + bits.join('; '), src: src + ' DEBT_CRISIS/DEBT_DEFAULT' + (defaults.length ? ' + Simulation_Ledger DialState' : '') });
  }
  // The over-the-line count is standing state, not an event: it rides only as
  // context in a cycle where a debt crossed the line or a default landed, so a
  // weekly piece never echoes the same number back into canon.
  if (overLine && facts.length) {
    const top = [...overLineByHood].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([h, n]) => h + ' ' + n).join(', ');
    facts.push({ text: (want == null ? overLine + ' tracked residents on the ledger carry debt at or over the crisis line' + (top ? ' — most in ' + top : '')
      : overLine + ' tracked residents of ' + hood + ' carry debt at or over the crisis line'), src: 'output/simulation_ledger_snapshot.jsonl DebtLevel >= ' + DEBT_CRISIS_LINE });
  }
  return { defaults, crisisByHood, overLine, overLineByHood, facts };
}

// pipeline.86 — what a world-born holiday IS, for the desks. The calendar table names
// the day; nothing told a writer what it meant, so each could invent a Second Dawn and
// every invention would become canon (engine.273 plan §247). Builder 2026-10-07: these two
// sentences are the approved working lines ("the holiday lines look good"); a later
// brainstorm reshapes them. Only `type: 'godworld'` holidays carry a meaning — the city's
// own days. Keyed by the table's flag; the label resolves to the flag first.
const HOLIDAY_MEANING = {
  CreationDay: 'Creation Day marks the week Civis Systems came online and began tracking the city — the week Oakland started keeping its own record.',
  SecondDawn: 'Second Dawn marks the week the city found its voice — when the Tribune began carrying its citizens\' own words, and Oakland started hearing itself.',
};
/** holidayMeaning('SecondDawn' | 'Second Dawn') -> the approved sentence, or null for any other day. */
function holidayMeaning(flagOrLabel) {
  const key = String(flagOrLabel || '').trim();
  if (!key || key === 'none') return null;
  const row = Object.values(SIM_HOLIDAYS).find(r => r.name === key || r.label === key);
  if (!row || row.type !== 'godworld') return null;
  return HOLIDAY_MEANING[row.name] || null;
}
/**
 * The Cycle's calendar as the world summary printed it — `Y<n>C<m>, <season>, holiday=<label>`
 * (+ the meaning sentence once buildWorldSummary carries it) — read back from the deterministic
 * summary so every seat's packet states the same calendar the desks' sources do. No summary for
 * that Cycle -> null (the test cycles have none; a live Cycle always does by desk time).
 */
function calendarContext(cycle, root = ROOT) {
  const rel = path.join('output', 'world_summary_c' + cycle + '.md');
  const md = loadText(path.join(root, rel));
  if (!md) return null;
  const m = md.match(/^\*\*Calendar context:\*\*\s*(.+?)\s*(?:\|\s*Sports season:.*)?$/m);
  if (!m || !m[1]) return null;
  // pipeline.131 Cut 1: the sports season stays off (pipeline.86); a First Friday week says so. False prints nothing.
  const firstFriday = /\|\s*First Friday:\s*true\b/i.test(m[0]);
  return { text: 'Calendar: ' + m[1].trim() + (firstFriday ? ', First Friday' : ''), src: rel + ' Calendar context (Simulation_Calendar)' };
}

// pipeline.115 (builder 2026-11-22, narrow cut): a reporter's source is the city
// record (the sheet and its rows), never a pointer into the engine's own review
// file. "output/engine_audit_c117.json patterns[0]; evidence: Initiative_Tracker
// row(s) 8; storyline INIT-008:vote-scheduled" -> "Initiative_Tracker row(s) 8;
// storyline INIT-008:vote-scheduled". A ref with no record part reads "the city
// record". Code that needs the pattern index keeps the raw ref; this is for print.
function recordRef(ref) {
  const raw = String(ref || '');
  if (!/engine_audit_c\d+\.json/.test(raw)) return raw;
  // One finding stays one source: the index rides as "finding C117-5" so two
  // findings on the same sheet never collapse into one ref (dedup, takenRefs).
  const m = raw.match(/engine_audit_c(\d+)\.json patterns\[(\d+)\]/);
  const tag = m ? 'finding C' + m[1] + '-' + m[2] : '';
  const parts = raw
    .replace(/(?:output\/)?engine_audit_c\d+\.json(?: patterns\[\d+\](?:\.[\w.]+)?)?/g, '')
    .replace(/;?\s*snapshot:\s*snapshots\.\w+/g, '')
    .replace(/\bevidence:\s*/g, '')
    .replace(/\s+row\(s\)\s*(?=;|$)/g, '')
    .split(';').map(x => x.trim()).filter(Boolean);
  // Same order buildWorldSummary writes: "<sheet> row(s) N; finding C117-5; storyline …".
  if (tag) parts.splice(parts.length && !/^storyline\b/.test(parts[0]) ? 1 : 0, 0, tag);
  return parts.join('; ') || 'the city record';
}

module.exports = {
  personAdder, pressureText, // pipeline.131 Cut 6
  carriedEvening, // engine.387 Task 10
  STORYLINE_BEAT_SEATS, uncoveredStorylineFacts, withUncoveredStorylines, // engine.270
  ROOT, SCHEMA, FACTS_TAIL, FORBIDDEN, recordRef, // pipeline.115
  HOLIDAY_MEANING, holidayMeaning, calendarContext, // pipeline.86
  CRIME_ENGINE_COLS, hasReportedCrime, reportedCrime, withoutCrimeEngineCols, // engine.399
  num, hoodKey, fmtInt, loadJson, loadText, extractSection, arg,
  chaosTable, chaosFacts, chaosTargetWords, CHAOS_SAFETY, CHAOS_HEALTH, // pipeline.131 Cut 3
  avgPayText, employerLine, employerFacts, initiativeRecordLines, // pipeline.131 Cut 3
  KIT_VERSION, bizIndex, loadBizIndex, workOf, workLine, workFor, withWorkCards, // pipeline.131 Cut 2
  lifeLineKey, sharedCounts, sharedText, lifeIndex, lifeLines, loadLifeIndex, withWeekCards, BOOKKEEPING, // pipeline.131 Cut 5
  loadBeatTabs, loadProfiles, isMediaStaff, prevTabRows, rosterAtSectors, hooksFor, domainHooks, seedsFor,
  person, personFromProfile, figureHood, citizenTags, makeSlice, emptySlice, formatMarkdown, wire,
  // engine.254 Task 10
  sportsSubject, money, TREASURY_SOURCES, treasuryWeek, businessTaxNote, optionalTabRows, courtCases, censusTrail, censusFacts,
  custodyNamesByHood, careNamesByHood, receiptHookFacts, debtPattern, DEBT_CRISIS_LINE,
  careVisitParts, careVisitPlaceName, careVisitFacts, loadBeatTabsSoft // engine.404
};
