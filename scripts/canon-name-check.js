#!/usr/bin/env node
/**
 * Deterministic canon name pre-check — scripts/canon-name-check.js
 *
 * Backstop for the Rhea gate (the "Marisol Garcia" class, 2026-07-25): a persona
 * or writer can invent a plausible official/source who exists nowhere in the
 * sim. The LLM gate is *instructed* to verify named people, but instructions
 * drift — this script extracts person-name candidates from a draft and checks
 * them against the simulation ledger snapshot, deterministically, before the
 * gate spends a single token.
 *
 * It does NOT decide. It hands the gate two lists: candidates confirmed as
 * ledger citizens, and candidates NOT found (which the gate must verify via
 * tools or flag high-severity if they are used as people). False positives
 * (businesses, places, headline phrases) land in the unverified list and cost
 * the gate one dismiss — acceptable.
 *
 * Usage:
 *   node scripts/canon-name-check.js --draft output/cron-compare/samples/<file>.md
 *   const { checkText } = require('./canon-name-check');  // library use (gate)
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const LEDGER_SNAPSHOT = path.join(ROOT, 'output', 'simulation_ledger_snapshot.jsonl');
const LEDGER_SNAPSHOT_META = path.join(ROOT, 'output', 'simulation_ledger_snapshot.meta.json');
const ARCHIVE_SNAPSHOT = path.join(ROOT, 'output', 'citizen_archive_snapshot.jsonl'); // engine.90: archived citizens are still canon names

// Places/orgs/phrases that look like person names to the extractor. Neighborhoods
// come from lib/canonNeighborhoods (canon source); the rest are recurring
// non-person capitalized phrases in Tribune copy.
function buildStoplist() {
  const stop = new Set([
    'Oakland', 'Bay Tribune', 'The Tribune', 'Tribune', 'Cycle Pulse', 'City Hall',
    'Bay Area', 'East Bay', 'San Francisco', 'Silicon Valley', 'Golden State',
    'Names Index', 'Central Question', 'Missing Data', 'Stink Signal', 'Anchor Facts',
    'Allowed Names', 'Story Type'
  ]);
  const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];
  for (const d of days.concat(months)) stop.add(d);
  try {
    const hoods = require(path.join(ROOT, 'lib', 'canonNeighborhoods'));
    for (const key of ['CANON_12', 'MAP_NEIGHBORHOODS', 'CHILDREN']) {
      for (const h of (hoods[key] || [])) stop.add(h);
    }
  } catch (_) { /* stoplist degrades to the static set — still useful */ }
  return stop;
}

// Canon person names from the ledger snapshot: full "Name" + "First Last".
function loadRows() {
  if (loadRows._cache) return loadRows._cache;
  const rows = [];
  try {
    const lines = fs.readFileSync(LEDGER_SNAPSHOT, 'utf8').split('\n').filter(Boolean);
    for (const line of lines) {
      try { rows.push(JSON.parse(line)); } catch (_) { /* skip bad line */ }
    }
    // engine.90: a citizen who left Simulation_Ledger for Citizen_Archive is
    // still a canon name (an edition may cite the late or the traded). Union
    // when the archive snapshot exists; absent file = no archive yet.
    try {
      for (const line of fs.readFileSync(ARCHIVE_SNAPSHOT, 'utf8').split('\n').filter(Boolean)) {
        try { const r = JSON.parse(line); r._archived = true; rows.push(r); } catch (_) { /* skip bad line */ }
      }
    } catch (_) { /* no archive snapshot yet */ }
  } catch (e) {
    // missing snapshot -> empty (fail-loud to the gate). R3: say so once per
    // process — a silent empty row set reads as "0 canon citizens" downstream.
    if (!loadRows._warned) {
      loadRows._warned = true;
      process.stderr.write('[profiles] ledger snapshot unreadable (' + (e && e.code || e && e.message || 'unknown') + ') at '
        + path.relative(ROOT, LEDGER_SNAPSHOT) + ' — canon checks degrade to empty rows\n');
    }
  }
  loadRows._cache = rows;
  return rows;
}

// R2 — desk-run snapshot freshness, same S252/S329 pattern as cron-civic-run
// Step 1.5: quote the meta, refresh via dumpLedger.js when it does not match
// the cycle being worked. Doctrine differs at the failure tail: civic HALTS
// (a stale roster poisons a public document); the desk DEGRADES — a stale
// snapshot still resolves most citizens, and dropping the run is worse than
// logging the staleness. Returns { fresh, meta, refreshed } for callers that
// want to stamp provenance; never throws.
function ensureLedgerSnapshot(cycle) {
  const readMeta = () => {
    try { return JSON.parse(fs.readFileSync(LEDGER_SNAPSHOT_META, 'utf8')); } catch (_) { return null; }
  };
  let meta = readMeta();
  let refreshed = false;
  // G-PF35 (S407): NOT-OLDER, not equal. An equality test made a desk run at an
  // older cycle refresh on every call and never match, burning a full
  // Simulation_Ledger read each time for a snapshot that was already newer than
  // it needed. dumpLedger now refuses to stamp backward, so the mismatch would
  // have been permanent.
  const stale = !meta || !Number.isFinite(Number(meta.cycle)) || Number(meta.cycle) < Number(cycle);
  if (stale) {
    process.stderr.write('[profiles] ledger snapshot stale (' + (meta ? 'cycle ' + meta.cycle : 'missing')
      + ' vs working cycle ' + cycle + ') — refreshing via dumpLedger.js\n');
    try {
      require('child_process').execFileSync('node',
        [path.join(ROOT, 'scripts', 'dumpLedger.js'), String(cycle), '--quiet'],
        { cwd: ROOT, stdio: 'inherit', timeout: 300000 });
      refreshed = true;
      loadRows._cache = null;   // bust — re-read the refreshed snapshot
    } catch (e) {
      process.stderr.write('[profiles] dumpLedger refresh FAILED: ' + (e && e.message || e)
        + ' — continuing on the stale snapshot (desk doctrine: degrade, do not drop)\n');
    }
    meta = readMeta();
    if (refreshed && (!meta || !Number.isFinite(Number(meta.cycle)) || Number(meta.cycle) < Number(cycle))) {
      process.stderr.write('[profiles] snapshot STILL stale after refresh ('
        + (meta ? 'cycle ' + meta.cycle : 'missing') + ' vs ' + cycle + ') — profiles may lag the engine by a cycle\n');
    }
  }
  // `fresh` means NOT-OLDER — a snapshot ahead of the cycle being worked is the
  // same live sheet, and callers stamping provenance off this must not record a
  // fresher-than-asked snapshot as a lag.
  return {
    fresh: !!(meta && Number.isFinite(Number(meta.cycle)) && Number(meta.cycle) >= Number(cycle)),
    meta, refreshed
  };
}

function loadCanonNames() {
  const names = new Set();
  const add = n => {
    if (!n) return;
    names.add(n);
    // "Wendell Carter Jr." — the \b extractor can't capture a trailing period,
    // so index the period-free form too
    if (/\.$/.test(n)) names.add(n.replace(/\.+$/, ''));
  };
  for (const row of loadRows()) {
    // ledger has stray double-spaces ("Jax  Caldera") — normalize or exact match misses
    if (row.Name) add(String(row.Name).replace(/\s+/g, ' ').trim());
    const fl = [row.First, row.Last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    add(fl);
  }
  return names;
}

// One-line ledger profiles for verified citizens (the "Calvin Turner, mechanic
// for thirty years" class): bio claims contradicting these are misrepresentation.
// S361 — same profile line, keyed by POPID instead of name. Lane entries carry
// ids, not names, and a name round-trip is exactly where a typo'd feed row loses
// the person. Shares loadRows() and the format with profilesFor.
// An archived citizen's profile says so, last on the line (after popid: the callers key on `popid: POP-…` and the
// name head). 2026-11-16: the medical examiner read the nine archived dead as live off a profile that never said they left.
function leftLedger(row) {
  if (!row._archived) return '';
  return 'status: ' + (String(row.Status || '').trim() || 'archived') + (row.ExitCycle ? ', left the ledger Cycle ' + row.ExitCycle : '');
}

function profilesForPopids(popids) {
  const want = new Set((popids || []).map(p => String(p).trim().toUpperCase()).filter(Boolean));
  if (!want.size) return [];
  const out = [];
  for (const row of loadRows()) {
    const pop = String(row.POPID || '').trim().toUpperCase();
    if (!want.has(pop)) continue;
    const full = String(row.Name || '').replace(/\s+/g, ' ').trim()
      || [row.First, row.Last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    out.push(full + ' — ' + [
      row.RoleType && 'role: ' + row.RoleType,
      row.Neighborhood && 'neighborhood: ' + row.Neighborhood,
      row.BirthYear && 'age: ' + (require('../lib/citizenDerivation').currentSimYear() - Number(row.BirthYear)),
      row.WealthLevel && 'wealth: ' + row.WealthLevel,
      row.CareerStage && 'careerStage: ' + row.CareerStage,
      row.EmployerBizId && 'employerBiz: ' + row.EmployerBizId,
      row.FormerEmployerBizId && 'formerEmployerBiz: ' + row.FormerEmployerBizId,
      row.SkillTags && ('skills: ' + String(row.SkillTags).slice(0, 80)),
      'popid: ' + pop,
      leftLedger(row)
    ].filter(Boolean).join('; '));
  }
  return out;
}

function profilesFor(names) {
  const want = new Set((names || []).map(n => String(n).toLowerCase()));
  const out = [];
  for (const row of loadRows()) {
    const full = String(row.Name || '').replace(/\s+/g, ' ').trim();
    const fl = [row.First, row.Last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    if (!want.has(full.toLowerCase()) && !want.has(fl.toLowerCase())) continue;
    out.push(full + ' — ' + [
      row.RoleType && 'role: ' + row.RoleType,
      row.Neighborhood && 'neighborhood: ' + row.Neighborhood,
      row.BirthYear && 'born: ' + row.BirthYear,
      row.WealthLevel && 'wealth: ' + row.WealthLevel,
      row.CareerStage && 'careerStage: ' + row.CareerStage,
      row.EmployerBizId && 'employerBiz: ' + row.EmployerBizId,
      row.FormerEmployerBizId && 'formerEmployerBiz: ' + row.FormerEmployerBizId,
      row.SkillTags && ('skills: ' + String(row.SkillTags).slice(0, 80)),
      row.POPID && ('popid: ' + row.POPID),
      leftLedger(row)
    ].filter(Boolean).join('; '));
  }
  return out;
}

// A citizen's thread (pipeline.89, Tamsin): the ledger's LifeHistory entries oldest -> newest, then any
// rows this cycle's beat dump holds for the POPID that the ledger column does not yet show. Sim-clock
// stamps (Y3C9), never a real date — the compressed header line is dropped. Exact-name match only.
function threadFor(name, limit) {
  const lim = limit || 15;
  const want = String(name || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!want) return [];
  for (const row of loadRows()) {
    const full = String(row.Name || '').replace(/\s+/g, ' ').trim();
    const fl = [row.First, row.Last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    if (full.toLowerCase() !== want && fl.toLowerCase() !== want) continue;
    // both stamps the engine writes: Y3C9 and the bare C107 its birth, death, health, retirement and graduation lines carry
    // (2026-11-16: 40 such lines across the two snapshots, every one dropped before — the dead read without their death)
    const lines = String(row.LifeHistory || '').split('\n').map(l => l.trim()).filter(l => /^(?:Y\d+)?C\d+ — /.test(l));
    const pop = String(row.POPID || '').trim();
    const seen = new Set(lines.map(l => l.replace(/^(?:Y\d+)?C\d+ — \[[^\]]*\]\s*/, '')));
    const recent = [];
    try {
      const f = path.join(ROOT, 'output', 'beats', 'LifeHistory_Log.jsonl');
      for (const l of fs.readFileSync(f, 'utf8').split('\n')) {
        if (!l || l.indexOf(pop) < 0) continue;
        let j; try { j = JSON.parse(l); } catch (_) { continue; }
        if (String(j.POPID).trim() !== pop || seen.has(String(j.EventText || '').trim())) continue;
        recent.push(j.Timestamp + ' — [' + String(j.EventTag || '').split('|')[0] + '] ' + String(j.EventText || '').trim());
      }
    } catch (_) { /* no beat dump on disk = the ledger column alone */ }
    const all = lines.concat(recent);
    return [full + ' (' + pop + ') — ' + all.length + ' life-history entries on the record; last ' + Math.min(lim, all.length) + ', oldest first:']
      .concat(all.slice(-lim));
  }
  return [];
}

// Title words stripped iteratively from the front of a candidate ("Deputy Mayor
// Brenda Okoro" -> "Brenda Okoro"; "Police Chief Montez" -> "Montez" -> skipped
// as single-word rather than false-flagged invented). Compound titles were the
// S347 false-positive class: real officials reported NOT-IN-LEDGER to the gate.
const TITLE_WORDS = new Set(['Dr', 'Sgt', 'Det', 'Officer', 'Mayor', 'Chief', 'Councilmember',
  'Councilwoman', 'Councilman', 'Ms', 'Mr', 'Mrs', 'Rev', 'Pastor', 'Coach', 'Sen', 'Rep',
  'President', 'Deputy', 'Vice', 'Interim', 'Acting', 'Police', 'Fire', 'Council', 'District',
  'Attorney', 'Director', 'Superintendent', 'Commissioner', 'Judge', 'Professor', 'Principal',
  'Project', 'Program']);
function stripTitles(c) {
  let words = c.split(/\s+/);
  while (words.length && TITLE_WORDS.has(words[0].replace(/\.$/, ''))) words = words.slice(1);
  return words.join(' ');
}
// 2-4 capitalized words ("Marisol Garcia", "Dr. Lila Mezran", "A's" excluded — apostrophe words
// excluded deliberately). Word shape allows hyphenated capitalized parts ("Chen-Ramirez") and
// Latin-extended lowercase ("Muñoz") — the S347 truncation bug fed "Bobby Chen-" to the gate
// as an invented name when the real citizen is Bobby Chen-Ramirez.
const NAME_WORD = "[A-Z][a-z'\\u00C0-\\u024F]+(?:-[A-Z][a-z'\\u00C0-\\u024F]+)*";
const CANDIDATE = new RegExp('\\b(' + NAME_WORD + '(?:\\s+' + NAME_WORD + '){1,3})\\b', 'g');
// words that signal the phrase is prose, not a name
const PROSE_WORDS = new Set(['The', 'This', 'That', 'These', 'Those', 'When', 'What', 'Why', 'How', 'Who',
  'But', 'So', 'And', 'Or', 'If', 'In', 'On', 'At', 'It', 'He', 'She', 'They', 'We', 'You', 'His', 'Her',
  'Their', 'Our', 'Your', 'My', 'No', 'Yes', 'Not', 'All', 'One', 'Two', 'Three', 'Five', 'Ten', 'Last',
  'Next', 'New', 'Old', 'Big', 'Small', 'Long', 'Short', 'Good', 'Bad', 'First', 'Here', 'There', 'Then',
  'Now', 'Just', 'Like', 'Over', 'Under', 'After', 'Before', 'While', 'Phase', 'Cycle', 'Edition',
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday',
  'Seen', 'Funny', 'Bright', 'Meanwhile', 'Bet', 'Sure', 'Again', 'Across', 'Half', 'Whole']);

function extractCandidates(text) {
  const found = new Map();   // normalized -> surface form
  for (const line of String(text).split('\n')) {
    if (/^\s*#/.test(line)) continue;   // headlines are wordplay, not names ("Who's Sitting…", "Plods Along")
    for (const m of line.matchAll(CANDIDATE)) {
      let c = m[1].trim().replace(/'s$/, '');   // possessive: "Jack London's" -> "Jack London"
      c = stripTitles(c);
      if (c.split(/\s+/).length < 2) continue;
      if (c.split(/\s+/).some(w => PROSE_WORDS.has(w))) continue;
      if (!found.has(c.toLowerCase())) found.set(c.toLowerCase(), c);
    }
  }
  return [...found.values()];
}

function checkText(text) {
  const canon = loadCanonNames();
  const canonLower = new Map([...canon].map(n => [n.toLowerCase(), n]));
  const stop = buildStoplist();
  const stopLower = new Set([...stop].map(s => s.toLowerCase()));

  const verified = [], unverified = [];
  for (const c of extractCandidates(text)) {
    const key = c.toLowerCase();
    if (stopLower.has(key)) continue;
    // exact or any 2-word window (handles "X Y Z" where "Y Z" or "X Y" is the citizen)
    const words = c.split(/\s+/);
    let hit = canonLower.get(key) || null;
    if (!hit) {
      for (let i = 0; i + 1 < words.length && !hit; i++) {
        hit = canonLower.get((words[i] + ' ' + words[i + 1]).toLowerCase()) || null;
      }
    }
    if (hit) { if (!verified.includes(hit)) verified.push(hit); continue; }
    // place-phrase rule: "Fruitvale Hub", "Temescal Rising" — a leading canon
    // neighborhood marks a place phrase, not a person (checked AFTER canon, so a
    // citizen who happens to share a hood's name still verifies)
    if (stopLower.has(words[0].toLowerCase())) continue;
    unverified.push(c);
  }
  verified.sort(); unverified.sort();
  return {
    canonNames: canon.size,
    snapshot: path.relative(ROOT, LEDGER_SNAPSHOT),
    candidates: verified.length + unverified.length,
    verified, unverified
  };
}

// pipeline.45 Phase 1 — INTAKE name→POPID resolution. The wake-3 model emits
// INTAKE NAMES lines WITHOUT ids (prose-leak class keeps POPIDs out of the
// writer state); the gate blocks unresolvable names and the orchestrator
// enriches the .staged.json sidecar with the ids this returns. Same snapshot,
// same normalization conventions as checkText (title-strip, whitespace,
// trailing-period). A name shared by 2+ citizens returns popid:null with
// ambiguous:true — canon name, indeterminate id; not a fabrication flag.
function resolveCitizens(names) {
  if (!resolveCitizens._index) {
    const index = new Map();   // lowercase name -> { popid, distinct: Set }
    for (const row of loadRows()) {
      const popid = String(row.POPID || '').trim();
      if (!popid) continue;
      const full = String(row.Name || '').replace(/\s+/g, ' ').trim();
      const fl = [row.First, row.Last].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
      for (const n of new Set([full, fl].filter(Boolean))) {
        for (const key of new Set([n.toLowerCase(), n.toLowerCase().replace(/\.+$/, '')])) {
          const cur = index.get(key);
          if (!cur) index.set(key, { popid, distinct: new Set([popid]) });
          else cur.distinct.add(popid);
        }
      }
    }
    resolveCitizens._index = index;
  }
  const index = resolveCitizens._index;
  return (names || []).map(raw => {
    const n = String(raw || '').replace(/\s+/g, ' ').trim();
    const hit = index.get(n.toLowerCase())
      || index.get(stripTitles(n).toLowerCase())
      || index.get(n.toLowerCase().replace(/\.+$/, ''));
    if (!hit) return { name: raw, popid: null, ambiguous: false };
    if (hit.distinct.size > 1) return { name: raw, popid: null, ambiguous: true };
    return { name: raw, popid: hit.popid, ambiguous: false };
  });
}

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));
  return eq ? eq.slice(flag.length + 1) : def;
}

if (require.main === module) {
  const draft = arg('--draft', null);
  if (!draft) { console.error('usage: node scripts/canon-name-check.js --draft <path>'); process.exit(1); }
  const abs = path.resolve(ROOT, draft);
  if (!fs.existsSync(abs)) { console.error('draft not found: ' + draft); process.exit(1); }
  const out = checkText(fs.readFileSync(abs, 'utf8'));
  out.draft = path.relative(ROOT, abs);
  console.log(JSON.stringify(out, null, 2));
  process.exit(out.unverified.length ? 2 : 0);
}

module.exports = { checkText, extractCandidates, loadCanonNames, buildStoplist, profilesFor, profilesForPopids, threadFor, resolveCitizens, ensureLedgerSnapshot };
