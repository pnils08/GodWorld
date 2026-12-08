#!/usr/bin/env node
'use strict';

/**
 * Shared civic-domain heat slice for the solo civic journalists.
 *
 * This is disk-first by design: it reads the current cycle's desk signal and
 * any locally rendered civic decisions/datawakes. It never reads Sheets.
 */

const fs = require('fs');
const path = require('path');
const seasonFeel = require('./buildSeasonFeelSlice');
const { loadOutcomeFeed } = require('./civic47OutcomeFeed');

const ROOT = path.join(__dirname, '..');

const CIVIC_SEATS = Object.freeze({
  'carmen-delaine': {
    name: 'Carmen Delaine',
    popid: 'POP-00011',
    domain: 'civic-ledger',
    approach: 'Civic-ledger approach: follow the supplied initiative, vote, or decision through money, clocks, and responsible offices. One record-backed civic claim; not a press release or multi-voice roundup.',
    hook: 'The civic record identifies a decision, initiative, or clock that needs a clear accounting.'
  },
  'luis-navarro': {
    name: 'Luis Navarro',
    popid: 'POP-00636',
    domain: 'accountability-anomaly',
    approach: 'Investigation approach: distinguish what the supplied record establishes from what it does not. Follow the unresolved gap fairly; no invented response, silence, or accusation.',
    hook: 'The supplied civic record leaves an accountability question open.'
  },
  'trevor-shimizu': {
    name: 'Trevor Shimizu',
    popid: 'POP-00155',
    domain: 'infrastructure-transit',
    approach: 'Systems approach: trace the supplied infrastructure or transit fact through timeline, place, and implementation state. Dry, technical, and record-backed.',
    hook: 'The supplied systems record shows an infrastructure or transit question with a visible clock.'
  },
  'lila-mezran': {
    name: 'Dr. Lila Mezran',
    popid: 'POP-00154',
    domain: 'health',
    approach: 'Health approach: use only packet-backed health facts and name the human consequence without diagnosis. Clinical calm, one record-backed claim.',
    hook: 'The supplied civic record identifies a health-service question that needs careful accounting.'
  },
  'noah-tan': {
    name: 'Noah Tan',
    popid: 'POP-00157',
    domain: 'environment',
    approach: 'Do not announce the season. Show what this cold or holiday cycle moved in GodWorld — a named person or Packet-named place living it. Temperature is context, never the lede.',
    hook: 'A person or place in this city is living the season. The weather line is not the story.'
  },
  'angela-reyes': {
    name: 'Angela Reyes',
    popid: 'POP-00156',
    domain: 'education-youth',
    approach: 'Education approach: use only the supplied youth, school, education, or apprenticeship record. Warm, precise, and never invent scores, students, teachers, or outcomes.',
    hook: 'The supplied civic record identifies an education or youth question that needs a clear, humane account.'
  }
});

const MATCHERS = Object.freeze({
  'luis-navarro': /stuck|incoherence|coverage-gap|repeating-event|production-imbalance|audit|accountab|unresolved|missing|contradic|gap/i,
  'trevor-shimizu': /transit|infrastructure|construction|traffic|mobility|road|bridge|rail|station|hub/i,
  'lila-mezran': /health|clinic|medical|care\b|hospital|wellness/i,
  'noah-tan': /environment|weather|climate|air quality|water|heat|flood|park|ecolog/i,
  'angela-reyes': /education|school|student|youth|apprentice|teacher|learning/i
});

// civic.30 — Dr. Mezran's beat is the city's health record: the illness rate,
// the hoods carrying it, the hospital census, and the citizens living it.
// buildWorldSummary.js emits every one of those; the civic desk_signal lane
// emits none of them, which is why a construction tracker named "... Health
// Center" used to win her slot. Scores are tiered so a named citizen outranks
// a hood cluster, a hood cluster outranks the citywide rate, and the civic
// initiative fallback only wins when the Cycle produced no health record.
const HEALTH_KIND_SCORES = Object.freeze({
  'health-lived': 80,
  'health-hospitalization': 78,
  // A "seasonal health concern" is Noah Tan's season-feel row by design — it
  // is what seasonFeel.SEASON_RE was written to catch. Tiering it below every
  // other health record means the two seats cannot land on the same citizen
  // unless the Cycle produced nothing else, which is cheaper than a
  // cross-seat arbitration pass.
  'health-lived-seasonal': 65,
  'health-crisis': 60,
  'health-city': 40
});
const HEALTH_FALLBACK_SCORE = 12;
const CARMEN_LEDGER_KINDS = /^(?:initiative|vote|decision)$/i;
// Noah Tan's lane, exclusively — parseSeasonFeel reads the whole ## Who Lived
// It section, so any seat's generic keyword matcher can land on a season-feel
// row that happens to share vocabulary with a season trigger (civic.30: "a
// seasonal health concern" vs Dr. Mezran's `health`; SEASON_RE also carries
// "homework" against Angela's `school`/`student` and "restricted movement"
// against Trevor's `traffic`/`mobility`/`road` — same leak class, still open
// when civic.30 shipped). Every generic-matcher seat gates this to 0; Noah's
// own dedicated `season-feel`/`weather` branches above return their score
// before ever reaching this check, so his claim is untouched.
const SEASON_ONLY_KINDS = /^(?:season-feel|weather)$/i;

function summarySection(md, heading) {
  const lines = String(md || '').split(/\r?\n/);
  const start = lines.findIndex(line => new RegExp('^## ' + heading + '\\b', 'i').test(line));
  if (start < 0) return '';
  const out = [];
  for (let i = start + 1; i < lines.length; i++) {
    if (/^## /.test(lines[i])) break;
    out.push(lines[i]);
  }
  return out.join('\n');
}

// A pro athlete's hospitalization is a sports story, not a health-beat one —
// the same exclusion luisCandidateScope applies. NEVER_WOKEN is deliberately
// NOT reused here: Luis interviews his subjects and needs a page, Dr. Mezran
// only names the human consequence, so an unwoken citizen still counts.
function healthSubjectIneligible(row) {
  if (!row) return true;
  return String(row['EconomicProfileKey'] || '') === 'SPORTS_OVERRIDE' ||
    /\b(?:athlete|player|pitcher|catcher|fielder|shortstop|baseman|designated hitter|coach)\b/i
      .test(String(row.RoleType || ''));
}

function loadHealthEntries(cycle, root = ROOT, profiles = null) {
  const rows = profiles || loadCitizenProfiles(root);
  const ref = 'output/world_summary_c' + cycle + '.md';
  let md = '';
  try { md = fs.readFileSync(path.join(root, 'output', 'world_summary_c' + cycle + '.md'), 'utf8'); }
  catch (_) { return []; }
  const out = [];

  // Citywide record — emitCityState writes this line every Cycle, so the
  // health beat is never left with nothing to stand on.
  const cityLine = (md.match(/^- \*\*Population:\*\*.*$/m) || [])[0] || '';
  const illness = (cityLine.match(/Illness rate\s+([\d.]+)%/) || [])[1];
  // engine.298 — the summary's hospital segment is the city census in the care
  // trail's words ("37 admissions, 75 in care at the close (0 tracked), 75 beds
  // occupied"); no load %, the census is not on the tracked capacity's scale.
  const hospital = cityLine.match(/Hospital:\s*(\d+)\s+admissions?,\s*(\d+)\s+in care at the close/i);
  if (illness) {
    const census = hospital
      ? ', with ' + hospital[1] + ' hospital admission' + (hospital[1] === '1' ? '' : 's') +
        ' this cycle and ' + hospital[2] + ' in care at the close'
      : '';
    out.push({
      kind: 'health-city',
      ref: ref + ' "## City State"',
      label: 'City illness rate ' + illness + '%' +
        (hospital ? ' | Hospital ' + hospital[1] + ' admissions, ' + hospital[2] + ' in care' : ''),
      handle: {
        angle: 'The city illness rate stands at ' + illness + '%' + census + '.',
        hookLine: 'The city carries its illness rate unevenly; the record shows where.'
      }
    });
  }

  // Hood-level clusters — a HEALTH world event names the neighborhood.
  for (const line of summarySection(md, 'World Events').split('\n')) {
    const match = line.match(/^- \*\*HEALTH(?:\s+\u2014\s+([^\u2014]+?))?\s+\u2014\s+([^:]+):\*\*\s*(.+)$/);
    if (!match) continue;
    const hood = match[2].trim();
    if (/^\(no neighborhood\)$/i.test(hood)) continue;
    const detail = match[3].trim();
    out.push({
      kind: 'health-crisis',
      ref: ref + ' "## World Events"',
      label: hood + ' health cluster' + (match[1] ? ' (' + match[1].trim() + ')' : '') + ' | ' + detail,
      hood,
      handle: {
        angle: hood + ' is carrying a recorded health cluster this Cycle: ' + detail + '.',
        hookLine: 'One neighborhood is carrying more of the illness rate than the rest.'
      }
    });
  }

  // The citizens living it — Who Lived It, Health and Recovering tags.
  let tag = null;
  for (const line of summarySection(md, 'Who Lived It').split('\n')) {
    const heading = line.match(/^###\s+(Health|Recovering)\b/i);
    if (heading) { tag = heading[1]; continue; }
    if (/^###\s/.test(line)) { tag = null; continue; }
    if (!tag) continue;
    const m = line.match(/^[-*]\s+(POP-\d+)\s*(.*?)\s+\u2014\s+(.+?)(?:\s+\(([^)]+)\))?\s*$/i);
    if (!m) continue;
    const popid = m[1].toUpperCase();
    const row = rows.get(popid);
    if (healthSubjectIneligible(row)) continue;
    const name = String(m[2] || '').trim() || String(row.Name || '').trim();
    if (!name) continue;
    const hood = String(m[4] || row.Neighborhood || '').trim() || null;
    const lived = m[3].trim();
    out.push({
      kind: seasonFeel.SEASON_RE.test(lived) ? 'health-lived-seasonal' : 'health-lived',
      ref: ref + ' "## Who Lived It ### ' + tag + '"',
      label: name + ' \u2014 ' + lived,
      hood,
      popids: [popid],
      handle: {
        angle: name + ' ' + lived + (hood ? ' (' + hood + ')' : '') + '.',
        hookLine: 'A named resident is living the Cycle\u2019s health record.',
        citizens: [name + ' (' + popid + ')']
      }
    });
  }

  // Hospitalizations — the chaos table's metric column names them outright.
  for (const line of summarySection(md, 'Chaos Events').split('\n')) {
    const cells = line.split('|').map(cell => cell.trim());
    if (cells.length < 7 || !/^Hospitalized$/i.test(cells[4] || '')) continue;
    const popid = ((cells[3] || '').match(/POP-\d+/i) || [])[0];
    if (!popid) continue;
    const row = rows.get(popid.toUpperCase());
    if (healthSubjectIneligible(row)) continue;
    const name = String(row.Name || '').trim();
    if (!name) continue;
    const cause = String(cells[2] || 'recorded incident').replace(/_/g, ' ');
    const label = name + ' was hospitalized after a ' + cause + '.';
    out.push({
      kind: 'health-hospitalization',
      ref: ref + ' "## Chaos Events"',
      label,
      hood: String(row.Neighborhood || '').trim() || null,
      popids: [popid.toUpperCase()],
      handle: {
        angle: label,
        hookLine: 'The hospital census has a name behind it this Cycle.',
        citizens: [name + ' (' + popid.toUpperCase() + ')']
      }
    });
  }
  return out;
}

function arg(flag, def) {
  const i = process.argv.indexOf(flag);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  const eq = process.argv.find(a => a.startsWith(flag + '='));
  return eq ? eq.slice(flag.length + 1) : def;
}

function loadJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (_) { return null; }
}

// --- beat-dump readers (media-lane civic tabs) --------------------------------
// SOFT by contract: a missing/stale dump or a missing tab file yields empty
// structures, never a throw — the desk_signal spine must behave exactly as
// before when the dump is absent. Rows are sheet-header-keyed objects, one
// JSON row per line (scripts/dumpBeatTabs.js).
function readJsonl(file) {
  try {
    return fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)
      .map(line => { try { return JSON.parse(line); } catch (_) { return null; } })
      .filter(Boolean);
  } catch (_) { return []; }
}

// null when the file is missing or unreadable. [] only when the file is there
// and empty. A missing household dump must not be read as "nobody was paid."
function readJsonlPresent(file) {
  let text;
  try {
    if (!fs.existsSync(file)) return null;
    text = fs.readFileSync(file, 'utf8');
  } catch (_) { return null; }
  const lines = String(text).split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return [];
  const rows = [];
  for (const line of lines) {
    try { rows.push(JSON.parse(line)); }
    catch (_) { return null; }
  }
  return rows;
}

// engine.254 Task 10: City_Treasury (the city's money) and Judicial_Ledger (the
// court) ride Carmen's packet — cumulative tabs, empty until their first fire.
const CIVIC_DUMP_TABS = ['Initiative_Tracker', 'Civic_Office_Ledger', 'Election_Log', 'Civic_Ledger', 'Story_Hook_Deck', 'City_Treasury', 'Judicial_Ledger'];

function loadBeatDump(cycle, root = ROOT) {
  const dir = path.join(root, 'output', 'beats');
  const meta = loadJson(path.join(dir, 'meta.json'));
  if (!meta || Number(meta.cycle) !== Number(cycle)) {
    return { ok: false, cycle: Number(cycle), tabs: {}, prevTabs: {}, prevCycle: null };
  }
  const tabs = {};
  for (const tab of CIVIC_DUMP_TABS) tabs[tab] = readJsonl(path.join(dir, tab + '.jsonl'));
  const households = readJsonlPresent(path.join(dir, 'Household_Ledger.jsonl'));
  // prev/ holds exactly one prior dump (rotatePrev), staged with its own
  // meta.json. Any strictly-earlier stamp is a usable baseline for diffs.
  const prevMeta = loadJson(path.join(dir, 'prev', 'meta.json'));
  const prevCycle = prevMeta && Number(prevMeta.cycle) < Number(cycle) ? Number(prevMeta.cycle) : null;
  const prevTabs = {};
  if (prevCycle != null) {
    for (const tab of ['Initiative_Tracker', 'Civic_Office_Ledger', 'Civic_Ledger']) {
      prevTabs[tab] = readJsonl(path.join(dir, 'prev', tab + '.jsonl'));
    }
  }
  return { ok: true, cycle: Number(cycle), tabs, prevTabs, prevCycle, households };
}

// This cycle's CIVIC-domain Story_Hook_Deck rows naming a journalist —
// colour/pointers only, NEVER anchorFacts.
function civicHooksFor(deck, journalistName) {
  if (!deck || !deck.ok) return [];
  const seen = new Set();
  const out = [];
  for (const r of deck.tabs.Story_Hook_Deck || []) {
    if (Number(r.Cycle) !== Number(deck.cycle)) continue;
    if (String(r.Domain || '').toUpperCase() !== 'CIVIC') continue;
    const text = String(r.HookText || '').trim();
    if (!text || seen.has(text)) continue;
    const who = String(r.SuggestedJournalist || '').trim();
    if (who.toLowerCase() !== String(journalistName).toLowerCase()) continue;
    seen.add(text);
    out.push({ text, angle: String(r.SuggestedAngle || '').trim() || null, hood: r.Neighborhood || null });
  }
  return out;
}

// The columns a per-cycle diff cares about, per civicInitiativeEngine.js:
// Status, ImplementationPhase (v1.9), VoteCycle, and Outcome.
function initiativeMotionKey(row) {
  return ['Status', 'ImplementationPhase', 'VoteCycle', 'Outcome']
    .map(col => String(row[col] == null ? '' : row[col]).trim().toLowerCase())
    .join('|');
}

function initiativeFact(row) {
  const name = String(row.Name || row.InitiativeID || 'initiative').trim();
  const bits = [];
  if (String(row.Status || '').trim()) bits.push('status ' + String(row.Status).trim());
  if (String(row.ImplementationPhase || '').trim()) bits.push('phase ' + String(row.ImplementationPhase).trim());
  if (String(row.VoteCycle || '').trim()) bits.push('VoteCycle ' + String(row.VoteCycle).trim());
  if (String(row.Outcome || '').trim()) bits.push('outcome ' + String(row.Outcome).trim());
  if (String(row.Budget || '').trim()) bits.push('budget ' + String(row.Budget).trim());
  return name + ' — ' + (bits.join(', ') || 'listed') + ' [Initiative_Tracker]';
}

// Carmen is a records seat (builder ruling 2026-09-30): her story's own
// initiative arrives as its tracker row, one plain fact per line — the vote,
// the signature, the money, the next clock. Handed only the status label she
// wrote from one line; handed loose office-approval lines with no vote record
// she printed a unanimous vote on a 6-3 bill (C109 bench).
function initiativeRecordFacts(row) {
  if (!row) return [];
  const v = key => String(row[key] == null ? '' : row[key]).trim();
  const money = key => { const n = Number(v(key)); return v(key) && Number.isFinite(n) ? '$' + n.toLocaleString('en-US') : ''; };
  const name = v('Name') || v('InitiativeID');
  const facts = [];
  const vote = [v('Budget') && 'budget ' + v('Budget'), v('VoteRequirement') && 'vote requirement ' + v('VoteRequirement'),
    v('VoteCycle') && 'voted Cycle ' + v('VoteCycle'), v('Outcome') && 'outcome ' + v('Outcome')].filter(Boolean);
  if (vote.length) facts.push(name + ' — ' + vote.join('; '));
  if (v('Notes')) facts.push(name + ' vote record — ' + v('Notes'));
  if (v('Proposer')) facts.push(name + ' — proposed by ' + v('Proposer') + (v('ProposedCycle') ? ', Cycle ' + v('ProposedCycle') : ''));
  if (v('MayoralAction')) facts.push(name + ' — mayoral action: ' + v('MayoralAction') + (v('MayoralActionCycle') ? ', Cycle ' + v('MayoralActionCycle') : ''));
  const phase = [v('ImplementationPhase') && 'implementation phase ' + v('ImplementationPhase'),
    v('AffectedNeighborhoods') && 'neighborhoods ' + v('AffectedNeighborhoods'),
    v('PolicyDomain') && 'policy domain ' + v('PolicyDomain')].filter(Boolean);
  if (phase.length) facts.push(name + ' — ' + phase.join('; '));
  const funds = [money('BudgetTotal') && 'budget total ' + money('BudgetTotal'),
    money('BudgetRemaining') && 'remaining ' + money('BudgetRemaining'),
    v('LastDisburseCycle') && 'last disbursement Cycle ' + v('LastDisburseCycle')].filter(Boolean);
  if (funds.length) facts.push(name + ' — ' + funds.join('; '));
  if (v('NextScheduledAction')) facts.push(name + ' — next scheduled action: ' + v('NextScheduledAction') + (v('NextActionCycle') ? ', Cycle ' + v('NextActionCycle') : ''));
  // Milestone lines dated to a Cycle only, first sentence only. The tab also
  // keeps its own upkeep notes there (conversions, retags, real dates, other
  // rows' ids) — those are not city record.
  const milestones = v('MilestoneNotes').split(/\n+/).map(line => line.trim())
    .filter(line => /^C\d+:/.test(line))
    .map(line => line.split(/(?<=[.)])\s+(?=[A-Z])/)[0].slice(0, 240))
    .filter(line => !/\b(?:retag\w*|engine|sheet|conversion|INIT-\d+|20\d{2}-\d{2}-\d{2}|tracker|rows?|columns?|tabs?|backfill\w*|manual\w*|migrat\w*|scripts?|schema|bugs?|patch\w*|fix(?:ed|es)?|errors?)\b/i.test(line))
    .slice(-2);
  for (const line of milestones) facts.push(name + ' milestone — ' + line);
  return facts.map(text => text + ' [Initiative_Tracker]');
}

// Carmen: initiatives whose record moved this cycle vs prev/ (new rows count
// as moved). Without prev/, fall back to rows carrying a vote/outcome this
// cycle — the columns civicInitiativeEngine writes per cycle.
function movedInitiativeRows(deck) {
  const cur = deck.tabs.Initiative_Tracker || [];
  const prev = deck.prevTabs.Initiative_Tracker || [];
  if (!prev.length) {
    return cur.filter(row => Number(row.VoteCycle) === Number(deck.cycle) ||
      String(row.Outcome || '').trim());
  }
  const prevById = new Map(prev.map(row => [String(row.InitiativeID || ''), row]));
  return cur.filter(row => {
    const prevRow = prevById.get(String(row.InitiativeID || ''));
    if (!prevRow) return true;
    return initiativeMotionKey(row) !== initiativeMotionKey(prevRow);
  });
}

// Luis: initiatives whose status/phase is UNCHANGED vs prev/ — the stuck
// record. Without prev/ there is no stall to claim.
function stallingInitiativeRows(deck) {
  const cur = deck.tabs.Initiative_Tracker || [];
  const prev = deck.prevTabs.Initiative_Tracker || [];
  if (!prev.length) return [];
  const prevById = new Map(prev.map(row => [String(row.InitiativeID || ''), row]));
  return cur.filter(row => {
    const prevRow = prevById.get(String(row.InitiativeID || ''));
    if (!prevRow) return false;
    return String(row.Status || '').trim().toLowerCase() === String(prevRow.Status || '').trim().toLowerCase() &&
      String(row.ImplementationPhase || '').trim().toLowerCase() ===
        String(prevRow.ImplementationPhase || '').trim().toLowerCase();
  });
}

function officeFact(row) {
  const office = String(row.Title || row.OfficeId || 'office').trim();
  const holder = String(row.Holder || row.Name || '').trim();
  const bits = [office + (holder ? ' — ' + holder : '')];
  if (String(row.Approval != null ? row.Approval : '').trim() !== '') {
    bits.push('approval ' + String(row.Approval).trim());
  }
  if (String(row.Status || '').trim()) bits.push(String(row.Status).trim());
  return bits.join(' — ') + ' [Civic_Office_Ledger]';
}

// Luis: current faction standings from Civic_Ledger (the Faction/VotingPower
// columns updateCivicLedgerFactions maintains). Colour/pointers only.
function factionStandings(rows, sourceTag) {
  const groups = new Map();
  for (const row of rows || []) {
    const faction = String(row.Faction || '').trim().toUpperCase();
    if (!faction) continue;
    if (!groups.has(faction)) groups.set(faction, { offices: 0, voting: 0, holders: [] });
    const g = groups.get(faction);
    g.offices += 1;
    if (/^yes$/i.test(String(row.VotingPower || '').trim())) g.voting += 1;
    const holder = String(row.Holder || row.Name || '').trim();
    if (holder && g.holders.length < 3 && !g.holders.includes(holder)) g.holders.push(holder);
  }
  return [...groups.entries()].map(([faction, g]) =>
    faction + ': ' + g.offices + ' office' + (g.offices === 1 ? '' : 's') +
    (g.voting ? ' (' + g.voting + ' voting)' : '') +
    (g.holders.length ? ' — ' + g.holders.join(', ') : '') + ' [' + sourceTag + ']');
}

// The Faction/VotingPower columns are written onto Civic_Office_Ledger by
// updateCivicLedgerFactions.js — no writer maintains a tab literally named
// Civic_Ledger. Read the office ledger first; fall back to Civic_Ledger.jsonl
// rows only when no office row carries a Faction value.
function loadFactionStandings(deck) {
  if (!deck || !deck.ok) return [];
  const officeRows = deck.tabs.Civic_Office_Ledger || [];
  if (officeRows.some(row => String(row.Faction || '').trim())) {
    return factionStandings(officeRows, 'Civic_Office_Ledger');
  }
  return factionStandings(deck.tabs.Civic_Ledger || [], 'Civic_Ledger');
}

function loadCitizenProfiles(root = ROOT) {
  const file = path.join(root, 'output', 'simulation_ledger_snapshot.jsonl');
  const out = new Map();
  try {
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/).filter(Boolean)) {
      const row = JSON.parse(line);
      const popid = String(row.POPID || '').trim().toUpperCase();
      if (popid) out.set(popid, row);
    }
  } catch (_) { /* absence means no civic interview candidate is verified */ }
  return out;
}

function luisCandidateScope(entry, profiles) {
  const allowed = [];
  const excluded = [];
  for (const popid of entry.popids || []) {
    const row = profiles.get(popid);
    const sportsRole = row && (String(row['EconomicProfileKey'] || '') === 'SPORTS_OVERRIDE' ||
      /\b(?:athlete|player|pitcher|catcher|fielder|shortstop|baseman|designated hitter|coach)\b/i
        .test(String(row.RoleType || '')));
    if (!row) excluded.push({ popid, reason: 'NO_LEDGER_PROFILE' });
    else if (sportsRole) excluded.push({ popid, reason: 'PRO_ATHLETE_CIVIC_INELIGIBLE' });
    else if (!String(row.SMPageId || '').trim()) excluded.push({ popid, reason: 'NEVER_WOKEN' });
    else {
      const name = String(row.Name || '').trim();
      const role = String(row.RoleType || '').trim() || null;
      const neighborhood = String(row.Neighborhood || '').trim() || null;
      allowed.push({
        popid,
        name,
        role,
        neighborhood,
        profile: [name, role, neighborhood ? neighborhood + ' resident' : null]
          .filter(Boolean).join(' — ')
      });
    }
  }
  return { allowed, excluded };
}

function unique(values) {
  const list = Array.isArray(values) ? values : (values == null ? [] : [values]);
  return [...new Set(list.filter(Boolean))];
}

function entryText(entry) {
  return [
    entry.kind,
    entry.label,
    entry.ref,
    entry.hood,
    entry.handle && entry.handle.angle,
    entry.handle && entry.handle.hookLine
  ].filter(Boolean).join(' ');
}

function normalizeEntry(row, source, index) {
  if (!row || typeof row !== 'object') return null;
  const handle = row.handle && typeof row.handle === 'object' ? row.handle : {};
  const label = String(row.label || handle.angle || '').trim();
  // pipeline.115: the tip cites the city record, not the engine's review file.
  const ref = require('./beatSliceKit').recordRef(String(row.ref || '').trim());
  if (!label || !ref) return null;
  return {
    kind: String(row.kind || source || 'civic-signal'),
    label,
    ref,
    hood: row.hood ? String(row.hood) : null,
    popids: unique(row.popids),
    handle: {
      angle: handle.angle ? String(handle.angle) : null,
      hookLine: handle.hookLine ? String(handle.hookLine) : null,
      citizens: Array.isArray(handle.citizens) ? handle.citizens.map(String) : []
    },
    source,
    sourceIndex: index
  };
}

function loadCycleCivicEntries(cycle, root = ROOT, profiles = null) {
  const entries = [];
  const signalPath = path.join(root, 'output', 'desk_signal_c' + cycle + '.json');
  const signal = loadJson(signalPath);
  const civicLane = signal && signal.lanes && Array.isArray(signal.lanes.civic)
    ? signal.lanes.civic
    : [];
  civicLane.forEach((row, index) => {
    const entry = normalizeEntry(row, 'desk-signal', index);
    if (entry) entries.push(entry);
  });

  // civic.52: the hall this week's fire ran (hall C-1 from the cutover)
  const decisionsPath = path.join(root, 'output', 'cron-civic', 'decisions_lane_c' + require('./civicHallCycle').hallFedInto(cycle) + '.json');
  const decisions = loadJson(decisionsPath);
  for (const [index, row] of ((decisions && decisions.entries) || []).entries()) {
    const entry = normalizeEntry(row, 'civic-decision', civicLane.length + index);
    if (entry) entries.push(entry);
  }

  const datawakeDir = path.join(root, 'output', 'cron-civic', 'datawake');
  try {
    for (const file of fs.readdirSync(datawakeDir).filter(f => f.endsWith('.json')).sort()) {
      const wake = loadJson(path.join(datawakeDir, file));
      if (!wake || Number(wake.cycle) !== Number(cycle) || !wake.statement) continue;
      const entry = normalizeEntry({
        kind: 'civic-datawake',
        ref: 'output/cron-civic/datawake/' + file,
        label: (wake.holder || 'Civic office') + ': ' + (wake.numberMoved || String(wake.statement).slice(0, 180)),
        popids: wake.popid ? [wake.popid] : [],
        handle: { angle: String(wake.statement).slice(0, 240) }
      }, 'civic-datawake', entries.length);
      if (entry) entries.push(entry);
    }
  } catch (_) { /* datawakes are optional local input */ }

  // civic.47: committed action results are source records, not office speech.
  // Failed and cancelled actions are also eligible accountability leads.
  const outcomes = loadOutcomeFeed(root, cycle);
  if (outcomes.available) {
    for (const source of outcomes.mediaSources || []) {
      const label = source.actionId + ' ' + source.status +
        (source.result ? ' — ' + source.result : source.reason ? ' — ' + source.reason : '');
      const entry = normalizeEntry({ kind: 'civic-outcome',
        ref: source.sourceRef, label, hood: null,
        handle: { angle: label, hookLine: 'A recorded civic action has a result to verify.' },
      }, 'civic-action-journal', entries.length);
      if (entry) {
        entry.actionId = source.actionId;
        entry.effectReceiptIds = source.effectReceiptIds;
        entries.push(entry);
      }
    }
  }

  const summaryPath = path.join(root, 'output', 'world_summary_c' + cycle + '.md');
  try {
    const line = fs.readFileSync(summaryPath, 'utf8').split(/\r?\n/)
      .find(row => /^\*\*Season:\*\*.+\|\s*\*\*Weather:\*\*/.test(row));
    const match = line && line.match(/^\*\*Season:\*\*\s*([^|]+?)\s*\|\s*\*\*Weather:\*\*\s*(.+)$/);
    if (match) {
      const entry = normalizeEntry({
        kind: 'weather',
        ref: 'output/world_summary_c' + cycle + '.md:3',
        label: 'Cycle ' + cycle + ' weather | Season ' + match[1].trim() + ' | ' + match[2].trim()
      }, 'world-summary', entries.length);
      if (entry) entries.push(entry);
      const feel = seasonFeel.parseSeasonFeel(fs.readFileSync(summaryPath, 'utf8'), cycle, { root });
      for (const row of feel.moved) {
        const lived = normalizeEntry({
          kind: 'season-feel',
          ref: row.src,
          label: row.text,
          hood: row.hood,
          popids: row.popids,
          handle: { angle: row.text, hookLine: row.text, citizens: row.citizens }
        }, 'season-feel', entries.length);
        if (lived) entries.push(lived);
      }
    }
  } catch (_) { /* missing summary leaves Noah empty and fail-closed */ }

  // civic.30 — the health record lives in the world summary, not the civic
  // desk_signal lane. Parsed last so its sourceIndex never displaces an
  // existing tiebreak.
  for (const row of loadHealthEntries(cycle, root, profiles)) {
    const entry = normalizeEntry(row, 'world-summary-health', entries.length);
    if (entry) entries.push(entry);
  }

  const seen = new Set();
  return entries.filter(entry => {
    const key = entry.ref + '\u0000' + entry.label;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function scoreEntryForSeat(entry, slug) {
  const text = entryText(entry);
  if (slug === 'carmen-delaine') {
    let score = 10;
    if (entry.kind === 'civic-outcome') score += 50;
    if (/initiative|vote|decision|civic-datawake/i.test(entry.kind)) score += 30;
    if (/initiative|vote|decision|council|approval|disbursement|review|phase/i.test(text)) score += 15;
    return score;
  }
  if (slug === 'luis-navarro') {
    let score = 0;
    if (/anomaly/i.test(entry.kind)) score += 45;
    if (MATCHERS[slug].test(text)) score += 35;
    return score;
  }
  if (slug === 'lila-mezran') {
    if (HEALTH_KIND_SCORES[entry.kind]) return HEALTH_KIND_SCORES[entry.kind];
    // civic.30 — initiative, vote and decision rows are Carmen's civic-ledger
    // lane by design. "Temescal Community Health Center | Status passed |
    // phase construction-active" is a construction tracker, not a health
    // fact; it may only stand in when no health record was produced.
    if (CARMEN_LEDGER_KINDS.test(entry.kind)) {
      return MATCHERS[slug].test(text) ? HEALTH_FALLBACK_SCORE : 0;
    }
    if (SEASON_ONLY_KINDS.test(entry.kind)) return 0;
    return MATCHERS[slug].test(text) ? 45 : 0;
  }
  if (slug === 'noah-tan' && entry.kind === 'season-feel') return 80;
  if (slug === 'noah-tan' && entry.kind === 'weather') return 5;
  // civic.30 follow-up: the same season-feel leak flagged for Lila reaches
  // whichever seat falls through to here too (currently trevor-shimizu and
  // angela-reyes) — gate it the same way, before the generic keyword test.
  if (SEASON_ONLY_KINDS.test(entry.kind)) return 0;
  const matcher = MATCHERS[slug];
  return matcher && matcher.test(text) ? 45 : 0;
}

function candidateFor(entry, score) {
  return {
    actionId: entry.actionId || null,
    effectReceiptIds: entry.effectReceiptIds || [],
    score,
    kind: entry.kind,
    label: entry.label,
    ref: entry.ref,
    hood: entry.hood,
    popids: entry.popids,
    angle: entry.handle.angle,
    hookLine: entry.handle.hookLine,
    citizens: entry.handle.citizens,
    source: entry.source,
    sourceIndex: entry.sourceIndex
  };
}

function publicInfrastructureFact(top) {
  const hook = String(top && top.hookLine || '').trim();
  if (hook && !/\b(?:stuck-initiative|construction-planning|severity)\b/i.test(hook)) return hook;
  const label = String(top && top.label || '').trim();
  const tracker = label.match(/^(.+?)\s*\|\s*Status\s+([^|]+?)(?:\s*\|\s*phase\s+(.+))?$/i);
  if (tracker) {
    return tracker[1] + ' is listed as ' + tracker[2].trim().replace(/-/g, ' ') +
      (tracker[3] ? ', with the next phase still unestablished in public terms.' : '.');
  }
  const stalled = label.match(/(?:\|\s*)?(.+?)\s+stalled\s+for\s+(\d+)\s+cycles?/i);
  if (stalled) return stalled[1].replace(/^stuck-initiative\s*/i, '').trim() +
    ' has not advanced in ' + stalled[2] + ' cycles.';
  return label.replace(/^stuck-initiative(?:\s*\([^)]*\))?\s*\|\s*/i, '')
    .replace(/construction-planning/gi, 'its supplied planning phase');
}

function publicHealthFact(top) {
  const label = String(top && top.label || '').trim();
  // civic.30 — a health-record entry already carries its public sentence.
  if (top && HEALTH_KIND_SCORES[top.kind]) {
    const fact = String(top.angle || top.handle && top.handle.angle || label).trim();
    return /[.!?]$/.test(fact) ? fact : fact + '.';
  }
  const tracker = label.match(/^(.+?)\s*\|\s*Status\s+([^|]+?)(?:\s*\|\s*phase\s+(.+))?$/i);
  if (tracker) {
    const name = tracker[1].trim();
    const status = tracker[2].trim().toLowerCase() === 'passed'
      ? 'approved'
      : 'listed as ' + tracker[2].trim().replace(/-/g, ' ');
    const phase = tracker[3] && tracker[3].trim().toLowerCase() === 'construction-active'
      ? 'construction is active'
      : tracker[3] && 'the supplied implementation state is ' + tracker[3].trim().replace(/-/g, ' ');
    return name + ' is ' + status + (phase ? ', and ' + phase : '') + '.';
  }
  const construction = label.match(/^(.+?)\s*\|\s*construction-active$/i);
  if (construction) return 'Construction is active for ' + construction[1].trim() + '.';
  return label.replace(/\bconstruction-active\b/gi, 'construction is active');
}

function publicEducationFact(top) {
  const label = String(top && top.label || '').trim();
  const tracker = label.match(/^(.+?)\s*\|\s*Status\s+([^|]+?)(?:\s*\|\s*phase\s+(.+))?$/i);
  if (tracker) {
    const name = tracker[1].trim();
    const status = tracker[2].trim().toLowerCase() === 'announced'
      ? 'has been announced'
      : 'is listed as ' + tracker[2].trim().replace(/-/g, ' ');
    const phase = tracker[3] && tracker[3].trim().toLowerCase() === 'pilot-active'
      ? 'its pilot is active'
      : tracker[3] && 'the supplied implementation state is ' + tracker[3].trim().replace(/-/g, ' ');
    return name + ' ' + status + (phase ? ', and ' + phase : '') + '.';
  }
  const pilot = label.match(/^(.+?)\s*\|\s*pilot-active$/i);
  if (pilot) return pilot[1].trim() + ' has an active pilot.';
  return label.replace(/\bpilot-active\b/gi, 'pilot is active');
}

function publicWeatherFact(top) {
  const label = String(top && top.label || '').trim();
  const match = label.match(/^Cycle\s+(\d+)\s+weather\s*\|\s*Season\s+([^|]+)\s*\|\s*(.+)$/i);
  if (!match) return label.replace(/,?\s*[^,]*\(frontState\s+[^)]+\)/gi, '');
  const weather = match[3].replace(/,?\s*[^,]*\(frontState\s+[^)]+\)/gi, '')
    .replace(/\s*,\s*,/g, ',').trim();
  return 'Cycle ' + match[1] + ' opened in ' + match[2].trim().toLowerCase() +
    ' conditions: ' + weather + '.';
}

function prewriteForSeat(slug, top, candidateScope, cityHealth) {
  if (slug === 'trevor-shimizu') {
    return {
      anchorFacts: [publicInfrastructureFact(top)],
      forbidden: ['Do not add outages, closures, delays, routes, timestamps, load scores, causes, repairs, agencies, or outcomes absent from the supplied entries.'],
      schema: 'SYSTEMS-BRIEF-1',
      method: 'INCIDENT_LINK_WARNING',
      missing: [
        'timestamp and duration unless supplied by the source',
        'second system fact and evidence linking it to the assigned condition',
        'responsible agency, maintenance action, capacity, load, or service effect unless named by the source'
      ],
      cascade: { state: 'UNESTABLISHED', facts: [], link: null, src: null }
    };
  }
  if (slug === 'lila-mezran') {
    // civic.30 — what is missing depends on what the record supplied. A
    // health-record entry hands her the rate, the hood or the named citizen
    // outright; listing those as withheld would tell her to drop the story.
    const record = !!HEALTH_KIND_SCORES[top.kind];
    // The citywide rate and hospital census are standing context for every
    // health story, not a competitor for the lede — carried outside the
    // six candidate slots so a busy Cycle can never squeeze them out.
    const city = (cityHealth && cityHealth.ref !== top.ref)
      ? { fact: cityHealth.angle, src: cityHealth.ref }
      : null;
    const named = (top.popids || []).filter(Boolean);
    const fact = publicHealthFact(top);
    const missing = [];
    if (!named.length) missing.push('a named affected resident, patient, clinician, or service user');
    if (!record) missing.push('an opening date, access change, service capacity, staffing level, or implementation timeline beyond the supplied construction state');
    missing.push('a diagnosis, symptom pattern, treatment result, or causal health outcome beyond the supplied record');
    if (record && !named.length) missing.push('any second illness, hospital, or neighborhood figure the supplied record does not carry');
    return {
      // cron-desk-run.js renders anchorFacts into the writer's brief, so the
      // standing citywide figure travels there as well as in cityHealth.
      anchorFacts: city ? [fact, city.fact] : [fact],
      forbidden: [
        'Do not add diagnoses, symptoms, treatment outcomes, patients, residents, clinicians, staffing, capacity, budgets, measurements, quotes, or access effects absent from the supplied entries.',
        'Do not restate the supplied illness rate, hospital census, or impact score more than once — the figure is the anchor, not the story.'
      ],
      schema: 'HEALTH-SERVICE-BRIEF-1',
      method: record ? 'ILLNESS_RECORD_HUMAN_COST' : 'ACCESS_TIMELINE_HUMAN_COST',
      missing,
      humanConsequence: {
        state: named.length ? 'SUPPLIED' : (record && top.hood ? 'PLACE_ONLY' : 'UNESTABLISHED'),
        subjects: named,
        facts: (named.length || (record && top.hood)) ? [fact] : [],
        src: (named.length || (record && top.hood)) ? top.ref : null
      },
      cityHealth: city
    };
  }
  if (slug === 'angela-reyes') {
    return {
      anchorFacts: [publicEducationFact(top)],
      forbidden: [
        'Do not add students, teachers, families, schools, employers, partners, program sites, quotes, eligibility rules, enrollment, placements, schedules, staffing, budgets, measurements, or outcomes absent from the supplied entries.'
      ],
      schema: 'EDUCATION-STABILITY-BRIEF-1',
      method: 'PROGRAM_CONTINUITY_ACCESS',
      missing: [
        'a named student, teacher, family member, participant, or program staff member',
        'eligibility, application, enrollment, participation, placement, schedule, school, employer, partner, or program-site details',
        'staffing, funding, support-service, retention, completion, learning, credential, or employment outcomes'
      ],
      stabilityEvidence: { state: 'UNESTABLISHED', participants: [], facts: [], src: null }
    };
  }
  if (slug === 'noah-tan') {
    const lived = top.kind === 'season-feel' ? top.label : publicWeatherFact(top);
    return {
      anchorFacts: [lived],
      forbidden: [
        'Do not announce the season or temperature as the story.',
        'Do not import real-world Oakland winter tropes absent from the Packet.',
        'Do not add forecasts, agencies, or unsupplied measurements.'
      ],
      schema: 'SEASON-FEEL-1',
      method: 'WHAT_MOVED_ON_DAYS_LIKE_THIS',
      missing: [
        'do not invent a feeling the Who Lived It / Evening Texture lines do not support'
      ],
      impactEvidence: {
        state: (top.popids && top.popids.length) ? 'SUPPLIED' : 'PLACE_ONLY',
        subjects: top.popids || [],
        facts: [lived],
        src: top.ref
      }
    };
  }
  if (slug !== 'luis-navarro') {
    return {
      anchorFacts: [top.label, top.ref],
      forbidden: ['Do not add officials, votes, budgets, outcomes, measurements, quotes, or affected people absent from the supplied entries.']
    };
  }
  return {
    anchorFacts: [top.label],
    forbidden: ['Do not add officials, votes, budgets, outcomes, measurements, quotes, responses, or affected people absent from the supplied entries.'],
    schema: 'INVESTIGATION-BRIEF-1',
    method: 'KNOWN_UNKNOWN',
    missing: [
      'documented response or documented non-response',
      'request timestamp and elapsed silence duration',
      'responsible person, office, or duty unless named by the source'
    ],
    reportingEvidence: {
      recordChecks: { state: 'NOT_SUPPLIED', events: [] },
      requestEvents: { state: 'NOT_SUPPLIED', events: [] },
      responseEvents: { state: 'NOT_SUPPLIED', events: [] },
      responsibleEntities: { state: 'NOT_SUPPLIED', entities: [] }
    },
    silenceClock: { state: 'UNESTABLISHED', value: null, src: null },
    excludedCandidates: (candidateScope && candidateScope.excluded) || []
  };
}

function packetForEntries(entries, slug, profiles, deck) {
  const seat = CIVIC_SEATS[slug];
  if (!seat) return null;
  const candidates = entries
    .map(entry => ({ entry, score: scoreEntryForSeat(entry, slug) }))
    .filter(row => row.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.sourceIndex - b.entry.sourceIndex)
    .slice(0, 6)
    .map(row => candidateFor(row.entry, row.score));
  const top = candidates[0];
  if (!top) {
    return {
      seat: { slug, name: seat.name, popid: seat.popid, domain: seat.domain },
      empty: true,
      approach: seat.approach,
      candidates: [],
      pointers: []
    };
  }
  const candidateScope = slug === 'luis-navarro'
    ? luisCandidateScope(top, profiles || new Map())
    : null;
  const cityHealth = slug === 'lila-mezran'
    ? entries.find(entry => entry.kind === 'health-city')
    : null;
  const storyPopids = candidateScope ? candidateScope.allowed.map(row => row.popid) : top.popids;
  const storyCitizens = candidateScope
    ? candidateScope.allowed.map(row => row.name + ' (' + row.popid + ')')
    : top.citizens;
  const publicTopLabel = slug === 'trevor-shimizu'
    ? publicInfrastructureFact(top)
    : slug === 'lila-mezran'
      ? publicHealthFact(top)
      : slug === 'angela-reyes'
        ? publicEducationFact(top)
        : slug === 'noah-tan'
          ? (top.kind === 'season-feel' ? top.label : publicWeatherFact(top))
          : top.label;
  const packet = {
    seat: { slug, name: seat.name, popid: seat.popid, domain: seat.domain },
    empty: false,
    approach: seat.approach,
    story: {
      ref: top.ref,
      label: publicTopLabel,
      kind: top.kind,
      angle: ['trevor-shimizu', 'lila-mezran', 'angela-reyes', 'noah-tan'].includes(slug)
        ? publicTopLabel
        : (top.angle || top.label),
      hookLine: ['trevor-shimizu', 'noah-tan'].includes(slug)
        ? publicTopLabel
        : (top.hookLine || seat.hook),
      hood: top.hood,
      popids: storyPopids,
      citizens: storyCitizens
    },
    pulse: {
      className: seat.domain,
      score: top.score,
      label: publicTopLabel,
      hood: top.hood,
      source: top.ref
    },
    prewrite: prewriteForSeat(slug, top, candidateScope,
      cityHealth && { angle: cityHealth.handle.angle, ref: cityHealth.ref }),
    citizens: candidateScope ? candidateScope.allowed : [],
    candidates,
    pointers: unique(candidates.map(candidate => candidate.ref))
  };
  attachCivicDump(packet, slug, deck, profiles);
  return packet;
}

// engine.254 Task 10 — the city's money and the court, for Carmen. The treasury
// week (what came in, from where; what went out, to which initiative by name; the
// balance), the tax-day / allocation-ended receipts off the hook deck, and the
// court's money side: cases resolved this cycle with the fine the court took.
// Record facts, appended to anchorFacts like trackerFacts. Internal IDs stay in src.
function cityMoneyFacts(deck, profiles) {
  if (!deck || !deck.ok) return [];
  const K = require('./beatSliceKit');
  const cycle = deck.cycle;
  const names = new Map((deck.tabs.Initiative_Tracker || []).map(row => [String(row.InitiativeID || '').trim(), String(row.Name || '').trim()]).filter(([id, name]) => id && name));
  const treasurySrc = 'output/beats/City_Treasury.jsonl @C' + cycle;
  const facts = K.treasuryWeek(deck.tabs.City_Treasury, cycle, treasurySrc, id => names.get(id)).facts.map(f => f.text + ' [City_Treasury]');
  for (const f of K.receiptHookFacts(deck.tabs.Story_Hook_Deck, cycle, /^(TAX_DAY|ALLOCATION_ENDED)$/, 'output/beats/Story_Hook_Deck.jsonl', '')) facts.push(f.text + ' [Story_Hook_Deck]');
  const court = K.courtCases(deck.tabs.Judicial_Ledger, deck.tabs.City_Treasury, cycle, profiles || new Map(), 'output/beats/Judicial_Ledger.jsonl @C' + cycle);
  for (const c of court.cases.filter(c => c.resolvedThisCycle && c.fine != null).slice(0, 3)) facts.push('Court: ' + c.text + ' [Judicial_Ledger + City_Treasury]');
  // The off-ledger line is the trace of money that left a fund. It is appended
  // after the six-fact cap so a full treasury week cannot drop it.
  const capped = facts.slice(0, 6);
  for (const line of offLedgerFundFacts(deck)) capped.push(line);
  return capped;
}

function finiteMoney(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const n = Number(String(v).replace(/[$,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
}

// How much of this cycle's disbursement reached a tracked household, and how
// much left the fund without one. Only a disbursement-active row whose
// LastDisburseCycle is this cycle, with last cycle's remaining on disk and
// the household dump actually loaded. Operational upkeep is not this figure.
// A missing household file prints nothing. Named grants above the drop print nothing.
function offLedgerFundFacts(deck) {
  if (!deck || !deck.ok || deck.households == null) return [];
  const rows = (deck.tabs && deck.tabs.Initiative_Tracker) || [];
  const prevRows = (deck.prevTabs && deck.prevTabs.Initiative_Tracker) || [];
  if (!prevRows.length) return [];
  const prevById = new Map(prevRows.map(row => [String(row.InitiativeID || '').trim(), row]));
  const cycle = Number(deck.cycle);
  const out = [];
  for (const row of rows) {
    if (String(row.ImplementationPhase || '').trim() !== 'disbursement-active') continue;
    if (Number(row.LastDisburseCycle) !== cycle) continue;
    const id = String(row.InitiativeID || '').trim();
    const prev = id && prevById.get(id);
    if (!prev) continue;
    const curRem = finiteMoney(row.BudgetRemaining);
    const prevRem = finiteMoney(prev.BudgetRemaining);
    if (curRem == null || prevRem == null) continue;
    const left = Math.round(prevRem - curRem);
    if (!(left > 0)) continue;
    let named = 0;
    let homes = 0;
    for (const h of deck.households) {
      if (String(h.LastGrantInitiativeID || '').trim() !== id) continue;
      if (Number(h.LastGrantCycle) !== cycle) continue;
      const amt = finiteMoney(h.LastGrantAmount);
      if (amt == null || !(amt > 0)) continue;
      named += Math.round(amt);
      homes += 1;
    }
    if (named > left) continue;
    const off = left - named;
    const name = String(row.Name || id || 'fund').trim();
    const usd = (n) => '$' + n.toLocaleString('en-US');
    const reached = homes === 1 ? '1 tracked household' : homes + ' tracked households';
    out.push(name + ' — Cycle ' + cycle + ': ' + usd(left) + ' left the fund; ' +
      usd(named) + ' reached ' + reached + '; ' + usd(off) +
      ' moved off the tracked ledger [Initiative_Tracker + Household_Ledger]');
  }
  return out;
}

// Beat-dump attachments for the two live civic seats. Carmen gets record
// facts (trackerFacts, also appended to her anchorFacts) plus CIVIC hooks and,
// since engine.254 Task 10, the city's money (cityMoneyFacts, record facts);
// Luis gets CIVIC hooks, stalling-initiative colour, and faction standings.
// Hooks/stalling/factions are colour/pointers — never anchorFacts. Every read
// is soft: a missing/stale dump leaves all the fields empty.
function attachCivicDump(packet, slug, deck, profiles) {
  if (!packet || packet.empty) return packet;
  if (slug === 'carmen-delaine') {
    const moved = deck && deck.ok ? movedInitiativeRows(deck) : [];
    const offices = deck && deck.ok ? (deck.tabs.Civic_Office_Ledger || []) : [];
    // The tab is pre-sized with fully blank rows (no OfficeId/Title/Holder) —
    // keep them out so they cannot eat the fact cap with placeholder facts.
    const realOffices = offices.filter(row =>
      String(row.OfficeId || '').trim() ||
      String(row.Title || '').trim() ||
      String(row.Holder || row.Name || '').trim());
    // pipeline.121 (builder 2026-11-29: "give her them all"): every office, not the five a shared 8-fact cap left after
    // the moved initiatives (C117: Mayor through District 2; she spent a tool call on Districts 3-9)
    const trackerFacts = moved.map(initiativeFact).slice(0, 8)
      .concat(realOffices.map(officeFact));
    packet.trackerFacts = trackerFacts;
    const storyId = (String(packet.story && packet.story.ref || '').match(/INIT-\d+/) || [])[0];
    const storyRow = storyId && deck && deck.ok
      ? (deck.tabs.Initiative_Tracker || []).find(row => String(row.InitiativeID || '').trim() === storyId)
      : null;
    const recordFacts = initiativeRecordFacts(storyRow);
    packet.recordFacts = recordFacts;
    const moneyFacts = cityMoneyFacts(deck, profiles);
    packet.cityMoneyFacts = moneyFacts;
    if (recordFacts.length || trackerFacts.length || moneyFacts.length) {
      packet.prewrite.anchorFacts = (packet.prewrite.anchorFacts || []).concat(recordFacts, trackerFacts, moneyFacts);
    }
    packet.hooks = civicHooksFor(deck, 'Carmen Delaine');
    return packet;
  }
  if (slug === 'luis-navarro') {
    const stalled = deck && deck.ok ? stallingInitiativeRows(deck) : [];
    packet.hooks = civicHooksFor(deck, 'Luis Navarro');
    packet.stalling = stalled.map(row =>
      String(row.Name || row.InitiativeID || 'initiative').trim() +
      ' — still ' + (String(row.Status || '').trim() || 'listed') +
      (String(row.ImplementationPhase || '').trim()
        ? ' / ' + String(row.ImplementationPhase).trim() : '') +
      (deck.prevCycle != null ? ' (unchanged since C' + deck.prevCycle + ')' : '') +
      ' [Initiative_Tracker]');
    packet.factions = loadFactionStandings(deck);
    return packet;
  }
  return packet;
}

function buildCivicDomainSlice(cycle, { root = ROOT } = {}) {
  const profiles = loadCitizenProfiles(root);
  const entries = loadCycleCivicEntries(cycle, root, profiles);
  const deck = loadBeatDump(cycle, root);
  const packets = Object.fromEntries(Object.keys(CIVIC_SEATS).map(slug =>
    [slug, packetForEntries(entries, slug, profiles, deck)]));
  const nonempty = Object.values(packets).filter(packet => packet && !packet.empty);
  return {
    version: 'CIVIC-DOMAIN-SLICE-8',
    cycle: Number(cycle),
    outcomeGenerationHash: loadOutcomeFeed(root, cycle).generationHash || null,
    kind: 'civic-domain',
    empty: nonempty.length === 0,
    source: {
      deskSignal: 'output/desk_signal_c' + cycle + '.json',
      decisions: 'output/cron-civic/decisions_lane_c' + require('./civicHallCycle').hallFedInto(cycle) + '.json',
      datawakes: 'output/cron-civic/datawake/* (cycle-matched only)',
      actionOutcomes: 'output/cron-civic/outcome_feed_c' + cycle + '.json (committed receipts only)'
    },
    entries,
    packets
  };
}

function formatCivicDomainSliceMarkdown(slice) {
  const lines = [
    '# Civic Domain Slice — C' + slice.cycle,
    '',
    '- Shared source entries: ' + slice.entries.length,
    '- Empty: ' + (slice.empty ? 'yes' : 'no'),
    ''
  ];
  for (const [slug, packet] of Object.entries(slice.packets || {})) {
    lines.push('## ' + packet.seat.name + ' (`' + slug + '`)');
    if (packet.empty) {
      lines.push('No matching civic candidate this Cycle.', '');
      continue;
    }
    lines.push('- Domain: ' + packet.seat.domain);
    lines.push('- Pulse: ' + packet.pulse.label);
    lines.push('- Ref: ' + packet.pulse.source);
    lines.push('- Candidates:');
    for (const candidate of packet.candidates) {
      lines.push('  - [' + candidate.score + '] ' + candidate.label + ' — ' + candidate.ref);
    }
    if (packet.trackerFacts && packet.trackerFacts.length) {
      lines.push('- TrackerFacts (beat dump, record facts):');
      for (const fact of packet.trackerFacts) lines.push('  - ' + fact);
    }
    if (packet.cityMoneyFacts && packet.cityMoneyFacts.length) {
      lines.push('- The city\'s money (beat dump, record facts):');
      for (const fact of packet.cityMoneyFacts) lines.push('  - ' + fact);
    }
    if (packet.stalling && packet.stalling.length) {
      lines.push('- Stalling initiatives (unchanged vs prev cycle, colour):');
      for (const row of packet.stalling) lines.push('  - ' + row);
    }
    if (packet.factions && packet.factions.length) {
      lines.push('- Faction standings (colour):');
      for (const row of packet.factions) lines.push('  - ' + row);
    }
    if (packet.hooks && packet.hooks.length) {
      lines.push('- City hooks (colour, not fact):');
      for (const hook of packet.hooks) {
        lines.push('  - ' + hook.text + (hook.angle ? ' — angle: ' + hook.angle : '') +
          (hook.hood ? ' [' + hook.hood + ']' : ''));
      }
    }
    lines.push('');
  }
  return lines.join('\n');
}

function slicePaths(cycle, root = ROOT) {
  return {
    json: path.join(root, 'output', 'cron-compare', 'civic_domain_slice_c' + cycle + '.json'),
    md: path.join(root, 'output', 'slices', 'c' + cycle, 'civic-domain.md')
  };
}

function writeCivicDomainSlice(cycle, slice, root = ROOT) {
  const paths = slicePaths(cycle, root);
  fs.mkdirSync(path.dirname(paths.json), { recursive: true });
  fs.mkdirSync(path.dirname(paths.md), { recursive: true });
  fs.writeFileSync(paths.json, JSON.stringify(slice, null, 2));
  fs.writeFileSync(paths.md, formatCivicDomainSliceMarkdown(slice));
  return paths;
}

function loadCivicDomainSlice(cycle, root = ROOT) {
  const existing = loadJson(slicePaths(cycle, root).json);
  if (existing && existing.version === 'CIVIC-DOMAIN-SLICE-8' &&
      existing.outcomeGenerationHash === (loadOutcomeFeed(root, cycle).generationHash || null)) return existing;
  const slice = buildCivicDomainSlice(cycle, { root });
  if (!slice.empty) writeCivicDomainSlice(cycle, slice, root);
  return slice.empty ? null : slice;
}

function packetForPersona(slice, slug) {
  const packet = slice && slice.packets && slice.packets[slug];
  return packet && !packet.empty ? packet : null;
}

function isCivicDomainPersona(assignOrSlug) {
  const slug = typeof assignOrSlug === 'string'
    ? assignOrSlug
    : assignOrSlug && assignOrSlug.persona;
  return Boolean(slug && CIVIC_SEATS[slug]);
}

function assignmentFromPacket(packet, assign) {
  if (!packet || packet.empty) return null;
  return Object.assign({}, assign || {}, {
    desk: 'civic',
    name: (assign && assign.name) || packet.seat.name,
    popid: (assign && assign.popid) || packet.seat.popid,
    beatDomain: (assign && assign.beatDomain) || 'CIVIC',
    persona: (assign && assign.persona) || packet.seat.slug,
    approach: packet.approach,
    story: packet.story,
    civicDomainSlice: true,
    civicDomainSeat: packet.seat.slug,
    pulse: packet.pulse,
    prewrite: packet.prewrite
  });
}

function enrichAssignment(assign, cycle, root = ROOT) {
  if (!isCivicDomainPersona(assign)) return assign;
  try {
    const packet = packetForPersona(loadCivicDomainSlice(cycle, root), assign.persona);
    return packet ? assignmentFromPacket(packet, assign) : assign;
  } catch (_) {
    return assign;
  }
}

if (require.main === module) {
  const cycle = arg('--cycle', null);
  if (cycle == null) {
    console.error('buildCivicDomainSlice: pass --cycle N');
    process.exit(1);
  }
  const slice = buildCivicDomainSlice(cycle);
  const paths = writeCivicDomainSlice(cycle, slice);
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(slice, null, 2));
  } else {
    const seats = Object.values(slice.packets).filter(packet => !packet.empty).map(packet => packet.seat.slug);
    console.log('civic domain slice c' + cycle + (slice.empty ? ' EMPTY' : ' seats=' + seats.join(',')));
    console.log('→ ' + path.relative(ROOT, paths.md));
    console.log('→ ' + path.relative(ROOT, paths.json));
  }
}

module.exports = {
  CIVIC_SEATS,
  loadCycleCivicEntries,
  scoreEntryForSeat,
  packetForEntries,
  publicInfrastructureFact,
  publicHealthFact,
  publicEducationFact,
  loadHealthEntries,
  publicWeatherFact,
  initiativeRecordFacts,
  initiativeFact,      // pipeline.111: Carmen's own record (buildCivicSlice) reads these four
  officeFact,
  loadFactionStandings,
  cityMoneyFacts,
  offLedgerFundFacts,
  buildCivicDomainSlice,
  formatCivicDomainSliceMarkdown,
  slicePaths,
  writeCivicDomainSlice,
  loadCivicDomainSlice,
  packetForPersona,
  isCivicDomainPersona,
  assignmentFromPacket,
  enrichAssignment
};
