'use strict';
/**
 * scripts/workerWake.js — the worker template (pipeline.110 Task 10; docs/reference/AGENT_BOOT_TEMPLATES.md §3).
 *
 * One agent type for every city worker (builder 2026-11-14: "all workers are the same agent type but may have
 * different data and tools but how they operate should be built from a template"). The police chief is the spec.
 *
 * What a worker wakes with, the same for every worker:
 *   1 who they are        the sheet line off the ledger, the office sheet and the dials; no written persona file
 *   2 their data          the whole of the records of their trade — THE FILL, one entry per worker in FILLS
 *   3 their tools         a city sheet, a citizen, what the paper printed, their own memory (+ a fill's levers)
 *   4 their memory        gathered for them from their whole page by what is in front of them, plus their newest own words
 *   5 their decisions     their own moves by POPID, each answer with the question it answered
 * Puppeting is putting words in their mouth, not telling them what to do (builder 2026-11-16: "puppeting means putting
 * words in their mouth and telling them what to say, it doesnt mean telling them what to do, theyre AI agents, they by
 * definition need a task"; this replaces the 11-14 reading that the harness carries no task). A worker is a data agent in
 * a workflow that also wakes on a cron: called on by the Mayor, the council or the press, it answers on its records; on
 * its scheduled wake it reports on what it sees. A worker with a job in JOBS wakes lean — its job, this Cycle of each
 * record, each record whole and the neighborhood a read away, the task last. No line hands it words or a conclusion, and
 * a title names its data and nothing else. A question is placed last in the asker's own words, with who asks.
 * To build another worker out, add its FILLS entry; the other four parts are shared.
 *
 * Callers: cron-civic-run.js runDatawake (an office that has a fill). Every read is injected through `deps` for tests.
 */
const fs = require('fs');
const path = require('path');
const ROOT = path.resolve(__dirname, '..');
const pageLabels = require('../lib/pageLabels');   // pipeline.112: an office position as its holder is shown it
const { rosterGridFromLedger } = require('../lib/employmentRoster');
const { hasReportedCrime, reportedCrime, withoutCrimeEngineCols } = require('./beatSliceKit');   // engine.399: the reported pair once the tab has it   // Employment_Roster is built off the ledger, not read from its March tab

function defaults(deps) {
  const d = deps || {};
  return {
    root: d.root || ROOT,
    sheets: d.sheets || require('../lib/sheets'),
    page: d.page || require('../lib/citizenPage'),
    wp: d.wp || require('../lib/wakePerception'),
    dials: d.dials || require('../lib/citizenDials'),
    maraDirective: d.maraDirective || require('./maraDirective'),
    // missing is none yet: dumpBeatTabs.js publishGeneration leaves prev/ empty on its first publish and fills it from the
    // live generation on each advance, so no file there is no previous dump, not an unreadable one
    readPrev: d.readPrev || ((tab) => readJsonl(path.join(d.root || ROOT, 'output', 'beats', 'prev', tab + '.jsonl'), { missingIsNone: true })),
  };
}
// What failed on a read, in plain words and without the server's paths: what the worker is handed is saved word for word.
// A parse failure and an errno are said in words: a parser's position text or an errno name is not handed to a worker (agy 2026-12-01 #2).
const readFault = (e) => (e && e.code === 'ENOENT' ? 'the file is missing' : e && e.code === 'EACCES' ? 'the file is not readable' : e instanceof SyntaxError ? 'the file is damaged' : e && e.code ? 'the file could not be opened' : String((e && e.message) || e));
// A file that cannot be read throws: an unreadable record is said as unreadable, never as empty (builder 2026-11-24, RECORD_DUTY).
// opts.missingIsNone: the file not existing is a true "none yet" (its writer makes it on the first write); each caller says why.
function readJsonl(file, opts) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); }
  catch (e) { if (e.code === 'ENOENT' && opts && opts.missingIsNone) return []; throw new Error(readFault(e)); }
  const out = [];
  let torn = 0;
  for (const l of text.split('\n')) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch (e) { torn++; /* a torn line is skipped */ } }
  // every line torn is a damaged file, not an empty record (agy 2026-12-01 #1); one torn line beside good rows stays skipped
  if (torn && !out.length) throw new Error('the file is damaged');
  return out;
}
// a cell's own line breaks are folded, so one row is one line (agy 2026-11-17 re-review 2.1: a break split a row in record_read)
const cell = (v) => String(v == null ? '' : v).replace(/\s*\n\s*/g, ' / ');
const table = (rows, cols) => [cols.join(' | ')].concat(rows.map((r) => cols.map((c) => cell(r[c])).join(' | '))).join('\n');
const num = (v) => (String(v == null ? '' : v).trim() === '' ? NaN : Number(v));
const round = (x, p) => (isFinite(x) ? Number(x.toFixed(p)) : '');

// The high and low of each numeric column, with who holds them (builder 2026-11-14: "Agree on the idea for #1") —
// nobody ranks 22 rows by eye. Ties are all named.
// engine.399 (agy F6): a column named in `partial` (ReportedClearance — blank where nothing was reported) is read over the
// rows that hold a number, and says how many; every other column still needs a number on every row, as before.
function highLow(rows, cols, nameCol, partial) {
  const part = new Set(partial || []);
  return cols.filter((c) => rows.length && (part.has(c) ? rows.some((r) => isFinite(num(r[c]))) : rows.every((r) => isFinite(num(r[c]))))).map((c) => {
    const held = rows.filter((r) => isFinite(num(r[c])));
    const v = held.map((r) => num(r[c])), hi = Math.max(...v), lo = Math.min(...v);
    const at = (x) => held.filter((r) => num(r[c]) === x).map((r) => r[nameCol]).join(', ');
    const label = held.length < rows.length ? c + ' (' + held.length + ' of ' + rows.length + ' neighborhoods; blank where none were reported)' : c;
    return { Column: label, Highest: hi + ' — ' + at(hi), Lowest: lo + ' — ' + at(lo) };
  });
}

// ---- part 5: every move one person filed, whichever key the wake filed it under ----
// unread: an array that collects what could not be read (the rest is still read); without one, an unreadable record throws.
// No moves folder is none yet: every writer (cron-civic-run.js appendMoveLedger, civicActionSession.js appendSession) makes
// it on the first move. A file the folder lists that then cannot be read is unreadable, never skipped.
function loadMoves(root, unread) {
  const dir = path.join(root, 'output', 'cron-civic', 'moves');
  const fail = (what) => { if (!unread) throw new Error('the move record could not be read: ' + what); unread.push(what); };
  let files = [];
  try { files = fs.readdirSync(dir).filter((x) => /^moves_c\d+\.jsonl$/.test(x)); }
  catch (e) { if (e.code !== 'ENOENT') fail('the moves folder (' + readFault(e) + ')'); return []; }
  files.sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const rows = [];
  for (const f of files) {
    try { rows.push(...readJsonl(path.join(dir, f))); } catch (e) { fail('Cycle ' + f.match(/\d+/)[0] + ' (' + e.message + ')'); }
  }
  // status changes are new lines for the same moveId: the first line is the move as filed
  const seen = new Set();
  return rows.filter((m) => m && m.moveId && m.status !== 'rejected' && !seen.has(m.moveId) && seen.add(m.moveId));   // a rejected move is not a decision
}
// Her ask and her reason only: no folder path, no form fields.
function askAndWhy(blockText) {
  return String(blockText || '').split('\n').map((x) => (x.match(/^- \*\*(Address|Why):\*\*\s*(.+)$/) || [])[2]).filter(Boolean).join(' ');
}
// unread: as loadMoves — what of the move record could not be read is collected there; without one it throws.
function pastDecisions(popid, agentDir, deps, unread) {
  const { root, maraDirective } = defaults(deps);
  const out = [];
  for (const m of loadMoves(root, unread)) {
    if (String(m.popid || '').toUpperCase() !== String(popid).toUpperCase()) continue;
    const p = m.payload || {};
    const d = { cycle: Number(m.cycle), type: m.type };
    if (m.type === 'answer') {
      d.said = String(p.text || '');
      try {
        const text = fs.readFileSync(path.join(root, 'output', 'mara-directives', 'mara_directive_c' + p.directiveCycle + '_AUTO.txt'), 'utf8');
        d.question = askAndWhy(maraDirective.blocksFor(text, p.confrontationSeat || agentDir).join('\n'));
        if (d.question) d.askedBy = 'Mara Vance, City Planning Director (Cycle ' + p.directiveCycle + ')';
      } catch (e) { /* the question file is gone: the answer stands alone */ }
    } else {
      // `source` is which wake filed the move (cron-work-wake.js: "work-wake"), bookkeeping, not what they decided; one
      // field left is shown as its value (2026-11-16: "Cycle 112, work: initiativeId: INIT-001; source: work-wake")
      const f = Object.entries(p).filter(([k, v]) => k !== 'source' && v != null && String(v).trim() !== '');
      d.said = f.length === 1 ? String(f[0][1]) : f.map(([k, v]) => k + ': ' + v).join('; ');
    }
    out.push(d);
  }
  return out;
}
// The patrol strategy in force at a Cycle: the latest patrol move filed in a week before it (the week's close carries
// it to World_Config, the engine reads it at the next fire). None filed: the engine's default.
function patrolInForce(moves, cycle) {
  const filed = moves.filter((m) => m.type === 'patrol' && Number(m.cycle) < Number(cycle) && m.payload && m.payload.strategy)
    .sort((a, b) => Number(a.cycle) - Number(b.cycle) || String(a.at || '').localeCompare(String(b.at || '')));
  return filed.length ? String(filed[filed.length - 1].payload.strategy) : 'balanced (default)';
}

// ---- part 1: who they are — the live daily wake's own functions ----
async function whoTheyAre(popid, deps) {
  const { wp, dials } = defaults(deps);
  const pool = await wp.buildPool({ shapedMin: 0, lifeMinChars: 0 });
  const offices = await wp.loadOfficeHolders();
  const id = String(popid).toUpperCase();
  const c = pool.find((x) => x.popId === id);
  if (!c) throw new Error('worker ' + id + ' is not on the citizen ledger');
  let disp = ''; try { disp = dials.disposition(c.cur) || ''; } catch (e) { /* no dials: the line stands without temperament */ }
  const nameOf = (pid) => { const x = pool.find((y) => y.popId === String(pid).toUpperCase()); return x ? ([x.first, x.last].filter(Boolean).join(' ') || x.name || '') : ''; };
  return { line: wp.identityLine({ ...c, office: offices.byPop[c.popId] }) + (disp ? ' Your temperament: ' + disp + '.' : ''), nameOf };
}

// ---- part 4: memory, gathered — a search of the whole page on what is in front of them, plus their two newest own
// entries (the search lags fresh ones). Open-question lines are not memories; an office statement is labelled as one.
// Each line carries the Cycle it was said in, never a calendar date. A failed read is no memory this wake, not an error.
// opts.newest: how many of their own newest entries ride beside the search (default 2, the chief's; the council template hands none in).
async function gatherMemory(popid, key, deps, opts) {
  const newest = opts && opts.newest != null ? Number(opts.newest) : 2;
  const { page } = defaults(deps);
  const tidy = (s) => String(s || '').replace(/\s+/g, ' ').trim();
  const entry = (r) => ({ when: (r.metadata || {}).cycle != null ? 'Cycle ' + r.metadata.cycle : 'earlier', type: String((r.metadata || {}).type || ''),
    // pipeline.112: an office position is stored as the words alone; wallLine gives the line as it always read
    text: tidy(pageLabels.wallLine(r.content, r.metadata)).replace(/^(datawake|stated):\s*/i, 'Your public statement: ') });
  // a read that fails is named in `failed` (the weekday record carries it), so no memory this wake is never read as an empty page
  let hits = [], recent = [];
  const failed = [];
  const ok = (res, what) => { if (!res || res.error) { failed.push(what + (res && res.error ? ': ' + res.error : '')); return []; } return res.results || []; };
  try { hits = ok(await page.searchPage_(popid, key, 6), 'search').filter((r) => String((r.metadata || {}).type || '') !== 'tension').map(entry); } catch (e) { failed.push('search: ' + e.message); hits = []; }
  if (newest > 0) try {
    recent = ok(await page.recentPage_(popid, 12), 'newest').filter((r) => !['office-position', 'tension', 'show'].includes(String((r.metadata || {}).type || '')))
      .slice(0, newest).map(entry);
  } catch (e) { failed.push('newest: ' + e.message); recent = []; }
  const seen = new Set(), entries = [];
  for (const m of recent.concat(hits)) { const k = m.text.slice(0, 80); if (m.text && !seen.has(k)) { seen.add(k); entries.push(m); } }
  return { key, entries, fromSearch: hits.length, newest: recent.length, failed };
}

// ---- part 2, THE FILL: one entry per worker. build(cycle, ctx) -> { blocks: [{title, text}], key }.
//   key = the words the memory gatherer searches on when nobody has asked a question: the trade's own nouns. It
//         names nothing picked out of the data — which neighborhood or figure matters is not chosen here.
//   levers = what this worker alone can set (a tool is offered for each).
const FILLS = {};   // the police chief's, first, and the others below recordKit, which they are built on
// ---- the shared readers the other workers' fills are made of. Each returns blocks of the tab's own rows; a tab that
// cannot be read is a block that says so. Nothing is picked, ranked or worded: which row matters is the worker's.
// Source of which tab is whose: docs/research/2026-11-15-worker-records-all-tabs.md (all 85 tabs, read live).
// ctx.window: how many Cycles of a by-Cycle tab are handed (1 = this Cycle, 2 = this and the last); unset = every Cycle on
// the tab. Older Cycles are the worker's to read with sheet_read (builder 2026-11-16: "having a tool to search for history,
// AI wont read that much and will assume if the packet leaves room to assume"). A tab whose rows all carry one Cycle is the
// current state (the neighborhood map) and is never cut.
const CYCLE_COLS = ['Cycle', 'CycleId', 'CycleID', 'cycle'];
const cycleColOf = (cols) => CYCLE_COLS.find((c) => cols.includes(c));
function windowRows(rowsIn, cycle, window) {
  if (!window || !rowsIn.length) return { rows: rowsIn, cut: false };
  const col = cycleColOf(Object.keys(rowsIn[0]));
  if (!col) return { rows: rowsIn, cut: false };
  if (new Set(rowsIn.map((r) => String(r[col]).trim())).size <= 1) return { rows: rowsIn, cut: false };
  const lo = Number(cycle) - Number(window);
  return { rows: rowsIn.filter((r) => { const c = num(r[col]); return isFinite(c) && c <= Number(cycle) && c > lo; }), cut: true };
}
// The crisis arcs the engine is carrying now (generateCrisisBuckets_ -> previousCycleState.crisisArcs, the newest
// PREV_CYCLE_STATE_JSON row on Carry_Forward_Store at or before the Cycle; the same read as buildWorldSummary.liveCrisisArcs).
// Event_Arc_Ledger is an audit log written at onset, peak and resolve, with fossil rows from an older engine: it is not the
// arcs' state (2026-11-16: it held the Downtown Transit Snarl "early, tension 5" while the engine carried it in decline at 2.45).
async function liveArcsAt(sheets, cycle) {
  const hits = (await sheets.getSheetAsObjects('Carry_Forward_Store'))
    .filter((r) => r.Key === 'PREV_CYCLE_STATE_JSON' && Number(r.Cycle) <= Number(cycle)).sort((a, b) => Number(b.Cycle) - Number(a.Cycle));
  if (!hits.length) throw new Error('no carried city state at or before Cycle ' + cycle);
  let st; try { st = JSON.parse(hits[0].JSON); } catch (e) { throw new Error('the carried city state for Cycle ' + hits[0].Cycle + ' does not parse'); }
  return { asOf: Number(hits[0].Cycle), arcs: Array.isArray(st.crisisArcs) ? st.crisisArcs : [] };
}
function recordKit(cycle, ctx) {
  const { sheets } = defaults(ctx.deps);
  const cache = ctx.cache || {};   // shared when one wake builds its records twice (lean and in full): one read per tab
  const all = (tab) => (cache[tab] = cache[tab] || sheets.getSheetAsObjects(tab));
  let cutHere = false;   // set when the block being read was cut to the window; its title then says which Cycles it holds
  const rows = async (tab, opts) => {
    if (opts && opts.allCycles) return all(tab);
    const w = windowRows(await all(tab), cycle, ctx.window);
    if (w.cut) cutHere = true;
    return w.rows;
  };
  const fold = (v) => String(v || '').trim().toLowerCase();
  const inSet = (v, list) => list.map(fold).includes(fold(v));
  const out = [];
  const span = ctx.window ? (Number(ctx.window) === 1 ? 'Cycle ' + cycle : 'Cycles ' + (Number(cycle) - Number(ctx.window) + 1) + '–' + cycle) : '';
  const retitle = (t) => t.replace(/, every Cycle on (the sheet|it)$|, every entry$|, each Cycle$/, '').replace(/,? by Cycle$/, '') + ', ' + span;
  const add = async (title, read) => {
    cutHere = false;
    try { const t = await read(); if (t) out.push({ title: cutHere ? retitle(title) : title, text: t }); }
    catch (e) { out.push({ title, text: 'unavailable (' + ((e && e.message) || e) + ')' }); }
  };
  // The lean pack (a window is set) holds a tracker row without the Sunday chain's two prose columns — the old filing loop's
  // next step and its running notes (builder 2026-11-30: filed paperwork is old code; 2026-12-01: workers trimmed like the
  // seat). The whole record (no window — what record_read hands back) keeps every column as the sheet holds it.
  const chainProse = (col) => !!ctx.window && CHAIN_PROSE_COLS.includes(col);
  const kit = {
    blocks: out,
    // one initiative's row on the tracker, every column as the sheet holds it
    initiative: (id) => add('Your initiative on the city\'s tracker (' + id + ')', async () => {
      const r = (await rows('Initiative_Tracker')).find((x) => x.InitiativeID === id);
      return r ? Object.keys(r).filter((k) => k && !chainProse(k)).map((k) => k + ': ' + r[k]).join('\n') : 'no row for ' + id;
    }),
    tracker: () => add('Every initiative on the city\'s tracker', async () => {
      const t = await rows('Initiative_Tracker');
      const cols = ['InitiativeID', 'Name', 'Status', 'Stage', 'ImplementationPhase', 'Budget', 'BudgetRemaining', 'AffectedNeighborhoods', 'PolicyDomain', 'VoteCycle', 'NextScheduledAction', 'NextActionCycle', 'LastWorkCycle'];
      return t.length ? table(t, cols.filter((c) => c in t[0] && !chainProse(c))) : 'none';
    }),
    treasury: (title, pick) => add(title, async () => {
      const t = (await rows('City_Treasury')).filter((r) => !pick || pick(r));
      return t.length ? table(t, ['Cycle', 'Entry', 'Amount', 'Counterparty', 'BalanceAfter', 'Note']) : 'none';
    }),
    chaos: (title, vehicles) => add(title, async () => {
      const c = (await rows('Chaos_Cars')).filter((r) => inSet(r.VehicleType, vehicles))
        .map((r) => ({ Cycle: r.CycleId, Vehicle: r.VehicleType, Where: r.TargetScope === 'citizen' ? 'citizen ' + (ctx.nameOf(r.TargetId) || r.TargetId) : r.TargetScope + ' ' + r.TargetId, Outcome: r.DiceOutcome, Moved: r.PrimaryMetric + ' ' + r.MetricMagnitude, 'What the block saw': r.ChaosNarrativeSeed || '' }));
      return c.length ? table(c, ['Cycle', 'Vehicle', 'Where', 'Outcome', 'Moved', 'What the block saw']) : 'none';
    }),
    events: (title, domains) => add(title, async () => {
      const w = (await rows('WorldEvents_V3_Ledger')).filter((r) => inSet(r.Domain, domains))
        .map((r) => ({ Cycle: r.Cycle, Domain: String(r.Domain).toUpperCase(), Neighborhood: r.Neighborhood, Severity: r.Severity, Event: r.EventDescription }));
      return w.length ? table(w, ['Cycle', 'Domain', 'Neighborhood', 'Severity', 'Event']) : 'none';
    }),
    // the arcs the engine carries now, whatever the window: an open arc is current however long ago it began
    arcs: (title, pick) => add(title, async () => {
      const live = await liveArcsAt(sheets, cycle);
      const a = live.arcs.map((x) => ({ Arc: x.name || x.arcId, Neighborhood: x.neighborhood, Type: x.type, DomainTag: x.domainTag || x.domain || '', Phase: x.phase,
        Tension: x.tension, Began: x.cycleCreated, 'In this phase since': x.phaseStartCycle, Citizens: (x.citizens || []).length, Summary: x.summary })).filter(pick);
      return (a.length ? table(a, ['Arc', 'Neighborhood', 'Type', 'Phase', 'Tension', 'Began', 'In this phase since', 'Citizens', 'Summary']) : 'none') +
        (live.asOf !== Number(cycle) ? '\n(as the engine carried them after Cycle ' + live.asOf + ')' : '');
    }),
    texture: (title, domains) => add(title, async () => {
      const t = (await rows('Texture_Trigger_Log')).filter((r) => inSet(r.Domain, domains))
        .map((r) => ({ Cycle: r.Cycle, Domain: r.Domain, Neighborhood: r.Neighborhood, Note: r.Reason, Intensity: r.Intensity }));
      return t.length ? table(t, ['Cycle', 'Domain', 'Neighborhood', 'Note', 'Intensity']) : 'none';
    }),
    ripples: (title, causes) => add(title, async () => {
      const r = (await rows('Ripple_Ledger')).filter((x) => inSet(x.CauseType, causes))
        .map((x) => ({ Cycle: x.Cycle, Cause: x.CauseType, Detail: x.CauseDetail, Effect: x.EffectType, Neighborhood: x.Neighborhood, Size: x.Magnitude, Lasts: x.Duration, Left: x.RemainingStrength }));
      return r.length ? table(r, ['Cycle', 'Cause', 'Detail', 'Effect', 'Neighborhood', 'Size', 'Lasts', 'Left']) : 'none';
    }),
    domains: (title, cols) => add(title, async () => {
      const d = await rows('Domain_Tracker');
      return d.length ? table(d, ['Cycle'].concat(cols, ['TotalEvents'])) : '';
    }),
    hoodMap: (title, cols) => add(title + ', Cycle ' + cycle, async () => {
      const m = await rows('Neighborhood_Map');
      return m.length ? table(m, ['Neighborhood'].concat(cols)) : '';
    }),
    // the residents the archive holds as deceased: who they were, the archive's death fields, and the death line from their
    // own life history — the one place the sheet words how they died (HealthCause is blank on all nine C106–C114 deaths).
    // ArchiveNote is not handed: the engine's note on the row's bad data at exit, read as a fact about the person (2026-11-16:
    // the medical examiner refused all nine on "defects-at-exit: schoolQualityUnusable"; builder: "Leave it out").
    deaths: (title) => add(title, async () => {
      const line = (h) => { const m = String(h || '').match(/[^\n]*\[Death\][^\n]*/); return m ? m[0].replace(/\[Death\]\s*/, '').trim() : ''; };
      const d = (await rows('Citizen_Archive')).filter((r) => /deceased/i.test(String(r.Status) + ' ' + String(r.ArchiveReason)))
        .map((r) => ({ POPID: r.POPID, Name: [r.First, r.Last].filter(Boolean).join(' '), Born: r.BirthYear, Neighborhood: r.Neighborhood, Role: r.RoleType,
          Status: r.Status, Reason: r.ArchiveReason, 'Left the ledger': r.ExitCycle, 'Cause on file': r.HealthCause, 'Their record': line(r.LifeHistory) }));
      return d.length ? table(d, Object.keys(d[0])) : 'none';
    }),
    demographics: (title, cols) => add(title, async () => {
      const m = await rows('Neighborhood_Demographics');
      return m.length ? table(m, ['Neighborhood'].concat(cols)) : '';
    }),
    // opts.allCycles: the pick names its own Cycles (this one and the one before), so the window does not apply
    // the offices the city's office map wires that Civic_Office_Ledger does not carry (that tab feeds the engine and holds the
    // elected and ledger-tracked offices; appointed workers and program directors live only on the map). Without it the
    // Clerk, asked who the City Clerk is, read her office list and found no City Clerk (agy p111 review F1, 2026-12-07).
    appointed: (title) => add(title, async () => {
      const onLedger = new Set((await all('Civic_Office_Ledger')).map((r) => String(r.OfficeId || '').trim()));
      const m = JSON.parse(fs.readFileSync(path.join(defaults(ctx.deps).root, 'scripts', 'civic-office-map.json'), 'utf8'));
      const t = [].concat(
        (m.offices || []).map((o) => ({ Office: o.officeId, Title: o.title, Holder: o.holder, POPID: o.popid })),
        (m.projects || []).map((p) => ({ Office: p.projectId, Title: p.title + (p.initiative ? ' (' + p.initiative + ')' : ''), Holder: p.holder, POPID: p.popid })))
        .filter((r) => r.Office && !onLedger.has(String(r.Office).trim()));
      return t.length ? table(t, ['Office', 'Title', 'Holder', 'POPID']) : 'none';
    }),
    whole: (title, tab, cols, pick, opts) => add(title, async () => {
      const t = (await rows(tab, opts)).filter((r) => !pick || pick(r));
      return t.length ? table(t, (cols || Object.keys(t[0])).filter((c) => c in t[0])) : 'none';
    }),
    // each neighborhood's businesses, staff, and the median of its businesses' average pay: a staff-weighted mean let the two
    // ball clubs' payrolls stand for a neighborhood's pay (2026-11-16: Baylight "$2,106,982", the Oaks at $15.6M x 250)
    bizTotals: (title) => add(title, async () => {
      const by = {};
      for (const r of await rows('Business_Ledger')) {
        const h = String(r.Neighborhood || '').trim() || '(none)', n = num(r.Employee_Count), pay = num(r.Avg_Salary);
        const t = by[h] = by[h] || { Neighborhood: h, Businesses: 0, Staff: 0, pays: [] };
        t.Businesses++;
        if (isFinite(n)) t.Staff += n;
        if (isFinite(pay)) t.pays.push(pay);
      }
      const median = (a) => { if (!a.length) return ''; const x = a.slice().sort((p, q) => p - q), m = Math.floor(x.length / 2); return Math.round(x.length % 2 ? x[m] : (x[m - 1] + x[m]) / 2); };
      const all = Object.values(by);
      const out2 = all.sort((x, y) => y.Staff - x.Staff).map((t) => ({ Neighborhood: t.Neighborhood, Businesses: t.Businesses, Staff: t.Staff, 'Median business pay': median(t.pays) }));
      if (!out2.length) return 'none';
      // the whole city on its own row, and what the ledger's "City-wide" is: read without them, the City-wide row was taken
      // as the city (2026-11-16: "we have 10 businesses city-wide carrying 13,675 jobs. That's it. Ten.")
      out2.push({ Neighborhood: 'The whole city', Businesses: all.reduce((a, t) => a + t.Businesses, 0), Staff: all.reduce((a, t) => a + t.Staff, 0), 'Median business pay': median([].concat(...all.map((t) => t.pays))) });
      return table(out2, ['Neighborhood', 'Businesses', 'Staff', 'Median business pay']) +
        (by['City-wide'] ? '\n(City-wide: the businesses the ledger places in no one neighborhood.)' : '');
    }),
    // the care-and-justice census: the city's line for each intake type by Cycle, then each neighborhood's intakes by Cycle
    // opts.care: each neighborhood's in care and beds at the end of the Cycle beside its intakes (builder 2026-11-16, on
    // the EMS director: "Add both"); one Cycle is a table of the three, several a grid of "intakes / in care / beds"
    census: async (label, system, types, opts) => {
      cutHere = false;
      let c = []; try { c = (await rows('Care_Justice_Census')).filter((r) => r.System === system); } catch (e) { out.push({ title: label + ', by Cycle', text: 'unavailable (' + e.message + ')' }); return; }
      const t = (x) => (cutHere ? retitle(x) : x);
      const cyc = [...new Set(c.map((r) => Number(r.Cycle)))].filter(isFinite).sort((x, y) => x - y);
      const city = c.filter((r) => r.GeographicScope === 'city' && (!types || types.includes(r.IntakeType)))
        .map((r) => ({ Cycle: r.Cycle, Kind: r.IntakeType, Intakes: r.TotalIntakes, 'Start of Cycle': r.OpeningOccupancy, 'End of Cycle': r.ClosingOccupancy, Beds: r.BedsOccupied, 'Transfers in': r.TransfersIn, 'Transfers out': r.TransfersOut, Exits: r.Exits }));
      out.push({ title: t(label + ', citywide by Cycle'), text: city.length ? table(city, Object.keys(city[0])) : 'none' });
      for (const k of [...new Set(c.filter((r) => r.GeographicScope === 'neighborhood' && (!types || types.includes(r.IntakeType))).map((r) => r.IntakeType))]) {
        const hoods = [...new Set(c.filter((r) => r.GeographicScope === 'neighborhood').map((r) => r.Neighborhood))];
        const at = (h, cy) => c.find((x) => x.Neighborhood === h && Number(x.Cycle) === cy && x.GeographicScope === 'neighborhood' && x.IntakeType === k);
        const cell = (h, cy) => { const r = at(h, cy); return r ? r.TotalIntakes : ''; };
        // custody is held, not bedded: the judicial rows carry no beds (BedsOccupied blank, OccupancyMeasure in-custody)
        const held = system === 'judicial' ? 'in custody' : 'in care', beds = system !== 'judicial';
        const cols = ['Intakes', held.charAt(0).toUpperCase() + held.slice(1) + ' at end of Cycle'].concat(beds ? ['Beds'] : []);
        const vals = (r) => [r.TotalIntakes, r.ClosingOccupancy].concat(beds ? [r.BedsOccupied] : []);
        if (opts && opts.care && cyc.length === 1) {
          const rowsK = hoods.map((h) => { const v = vals(at(h, cyc[0]) || {}); return Object.assign({ Neighborhood: h }, ...cols.map((col, i) => ({ [col]: v[i] }))); });
          out.push({ title: t(label + ' — ' + k + ' by neighborhood, each Cycle'), text: table(rowsK, ['Neighborhood'].concat(cols)) });
        } else if (opts && opts.care) {
          const three = (h, cy) => { const r = at(h, cy); return r ? vals(r).join(' / ') : ''; };
          out.push({ title: t(label + ' — ' + k + ' by neighborhood, each Cycle (' + cols.map((col) => col.toLowerCase()).join(' / ') + ')'), text: table(hoods.map((h) => Object.assign({ Neighborhood: h }, ...cyc.map((cy) => ({ ['C' + cy]: three(h, cy) })))), ['Neighborhood'].concat(cyc.map((cy) => 'C' + cy))) });
        } else
        out.push({ title: t(label + ' — ' + k + ' intakes by neighborhood, each Cycle'), text: table(hoods.map((h) => Object.assign({ Neighborhood: h }, ...cyc.map((cy) => ({ ['C' + cy]: cell(h, cy) })))), ['Neighborhood'].concat(cyc.map((cy) => 'C' + cy))) });
      }
    },
  };
  return kit;
}
const made = (key, build, levers) => ({ key, levers: levers || [], build: async (cycle, ctx) => { const k = recordKit(cycle, ctx); await build(k, cycle, ctx); return { blocks: k.blocks, key }; } });
const projectFill = (id, key, more) => made(key, async (k, cycle, ctx) => {
  await k.initiative(id);
  await k.treasury('The city\'s payments on ' + id, (r) => String(r.Counterparty || '').trim() === id);
  if (more) await more(k, cycle, ctx);
});

Object.assign(FILLS, {
  // The police chief, the template's spec (2026-11-14), on the shared readers since 2026-11-17 (agy 2026-11-16 #14: his
  // hand-built fill ignored the window). Two blocks are his alone and stay as built: the high and low of each crime column
  // (builder 2026-11-14: "Agree on the idea for #1") and the setting in force beside each Cycle's figures, handed whole
  // in the lean pack (builder 2026-11-17: "Whole in his pack" — cut to one Cycle it cannot show what a setting did).
  'CHIEF-POLICE': made('crime clearance response time arrests custody patrol', async (k, cycle, ctx) => {
    const { sheets, readPrev, root } = defaults(ctx.deps);
    const cache = ctx.cache || {};
    const all = (tab) => (cache[tab] = cache[tab] || sheets.getSheetAsObjects(tab));
    // engine.399 (builder 2026-12-12, "A," then "B"): the engine's IncidentCount, ClearanceRate and ReportingRate are off his
    // table; he reads the incidents called in (ReportedIncidents) and arrests ÷ them (ReportedClearance)
    const crime = (await all('Crime_Metrics')).map(withoutCrimeEngineCols);
    if (!crime.length) throw new Error('Crime_Metrics returned no rows');
    const cols = Object.keys(crime[0]);   // the sheet as it stands, a blank column included: what is missing is his to notice
    k.blocks.push({ title: 'Crime by neighborhood, Cycle ' + cycle, text: table(crime, cols) });
    k.blocks.push({ title: 'The high and low of each column, Cycle ' + cycle, text: table(highLow(crime, cols.filter((c) => c !== 'LastUpdated' && c !== 'Neighborhood'), 'Neighborhood', ['ReportedClearance']), ['Column', 'Highest', 'Lowest']) });

    const movesUnread = [];   // a move record that cannot be read leaves the setting in force unknown, never the default
    const moves = loadMoves(root, movesUnread);
    const census = (await all('Care_Justice_Census')).filter((r) => r.System === 'judicial' && r.IntakeType === 'arrest');
    const cyc = [...new Set(census.map((r) => Number(r.Cycle)))].filter(isFinite).sort((a, b) => a - b);
    // The setting in force and each Cycle's figures in one table (builder 2026-11-14: "what he sets these at effect the sim"). The table states no link between them.
    // engine.399: incidents are the reported count once the tab has it, and the clearance that Cycle's arrests (the census
    // city row) ÷ them; a Cycle on the other basis than this one (the switch week's last Cycle) prints blank, never 0 (agy F6)
    const totals = (rows) => {
      const reported = rows.length > 0 && hasReportedCrime(rows[0]);
      const known = rows.filter((r) => reportedCrime(r).incidents != null);   // agy diff F2: all blank (a failed write) → blank, never 0
      return { reported, incidents: known.length ? known.reduce((a, r) => a + reportedCrime(r).incidents, 0) : null,
        response: round(rows.reduce((a, r) => a + (num(r.ResponseTimeAvg) || 0), 0) / rows.length, 2),
        clearance: reported ? null : round(rows.reduce((a, r) => a + (num(r.ClearanceRate) || 0), 0) / rows.length, 3) };
    };
    const sheetOf = {}; sheetOf[Number(cycle)] = totals(crime);
    let prev = [], prevFault = '';   // an unreadable previous dump is said under the table, never read as no previous Cycle
    try { prev = readPrev('Crime_Metrics') || []; } catch (e) { prevFault = (e && e.message) || String(e); }
    const prevCycle = prev.length ? Number(prev[0].LastUpdated) : NaN;
    if (prev.length && prevCycle === Number(cycle) - 1) {
      const p = totals(prev);
      sheetOf[prevCycle] = p.reported === sheetOf[Number(cycle)].reported ? p : Object.assign(p, { incidents: null, clearance: null });
    }
    const cityReported = sheetOf[Number(cycle)].reported;
    const city = cyc.map((c) => {
      const r = census.find((x) => x.GeographicScope === 'city' && Number(x.Cycle) === c) || {};
      const t = sheetOf[c] || {};
      return { Cycle: c, 'Patrol strategy in force': movesUnread.length ? 'could not be read' : patrolInForce(moves, c), Arrests: r.TotalIntakes, 'In custody, start': r.OpeningOccupancy, 'In custody, end': r.ClosingOccupancy, Released: r.Exits,
        'Incidents, all neighborhoods': t.incidents == null ? '' : t.incidents, 'Average response time': t.response == null ? '' : t.response,
        // engine.399: before the engine writes the reported pair, the column reads as it always has
        [cityReported ? 'Clearance rate' : 'Average clearance rate']: !t.reported ? (t.clearance == null ? '' : t.clearance) : (t.incidents > 0 && isFinite(num(r.TotalIntakes)) ? round(num(r.TotalIntakes) / t.incidents, 2) : '') };
    });
    const unreadNotes = [].concat(movesUnread.length ? ['(the patrol strategy in force could not be read: the move record, ' + movesUnread.join('; ') + ')'] : [],
      prevFault ? ['(the previous Cycle\'s crime figures could not be read: ' + prevFault + ')'] : []);
    if (city.length) k.blocks.push({ title: 'Citywide by Cycle', text: table(city, Object.keys(city[0])) + (unreadNotes.length ? '\n' + unreadNotes.join('\n') : '') });

    await k.census('Arrests and custody', 'judicial', ['arrest'], { care: true });
    await k.chaos('Patrol car events, every Cycle on the sheet', ['cop_car']);
    await k.treasury('Fines and tickets paid to the city', (r) => /^(COURT|TICKETS)/.test(r.Counterparty || ''));
    await k.hoodMap('Crime index and noise index on the neighborhood map', ['CrimeIndex', 'NoiseIndex']);
    await k.events('Safety events on the city\'s event ledger', ['SAFETY']);
    // the arcs the engine carries now, not the arc ledger's audit rows (the emergency director's fix, agy 2026-11-16 #1)
    await k.arcs('Safety arcs open now', (r) => /^safety$/i.test(r.DomainTag));
    await k.texture('Safety notes on the street-texture log, every Cycle on it', ['SAFETY']);
    await k.domains('Crime and safety event counts on the domain tracker, by Cycle', ['CRIME', 'SAFETY']);
  }, ['patrol']),
});

Object.assign(FILLS, {
  'PROJ-STABFUND': projectFill('INIT-001', 'stabilization fund households rent grants', async (k) => {
    await k.whole('Households the fund has paid a grant to', 'Household_Ledger', ['HouseholdId', 'Neighborhood', 'HousingType', 'MonthlyRent', 'HouseholdIncome', 'HouseholdSavings', 'LastGrantCycle', 'LastGrantInitiativeID', 'LastGrantAmount', 'Status'], (r) => String(r.LastGrantInitiativeID || '').trim() !== '');
    await k.hoodMap('Housing demand, rent and income on the neighborhood map', ['HousingPressure', 'MedianRent', 'MedianIncome', 'MigrationFlow', 'NeighborhoodTrajectory']);
    await k.ripples('What initiatives set moving in the neighborhoods', ['initiative-implementation', 'initiative']);
  }),
  'PROJ-OARI': projectFill('INIT-002', 'crisis response mental health dispatch', async (k) => {
    await k.chaos('OARI van events, every Cycle on the sheet', ['oari_van']);
    await k.census('Hospital intakes', 'hospital', ['mental-health-crisis', 'substance-treatment'], { care: true });   // builder 2026-11-16: "Yes, same as EMS"
    // her events: the calls OARI answers sit between the two (builder 2026-11-16: "Safety + health events")
    await k.events('Safety and health events on the city\'s event ledger', ['SAFETY', 'HEALTH']);
  }),
  'PROJ-HEALTHCTR': projectFill('INIT-005', 'health center clinic patients', async (k) => {
    await k.census('Hospital intakes', 'hospital', ['all'], { care: true });   // builder 2026-11-16: in care and beds, "Yes"
    await k.demographics('Residents sick, by neighborhood', ['Sick', 'Students', 'Adults', 'Seniors']);
    await k.whole('Health programs in the community', 'Community_Programs', null, (r) => /health/i.test(r.Type));
    await k.events('Health events on the city\'s event ledger', ['HEALTH']);   // builder 2026-11-16: "Health events only"
  }),
  'PROJ-TRANSITHUB': projectFill('INIT-003', 'transit hub ridership stations', async (k, cycle) => {
    await k.whole('Transit by station and corridor, Cycle ' + cycle, 'Transit_Metrics', ['Station', 'Corridor', 'RidershipVolume', 'OnTimePerformance', 'TrafficIndex', 'Notes', 'Factors'], (r) => Number(r.Cycle) === Number(cycle), { allCycles: true });
    await k.whole('Transit by station and corridor, the Cycle before', 'Transit_Metrics', ['Station', 'Corridor', 'RidershipVolume', 'OnTimePerformance', 'TrafficIndex', 'Notes'], (r) => Number(r.Cycle) === Number(cycle) - 1, { allCycles: true });
    await k.chaos('BART train events, every Cycle on the sheet', ['bart_train']);
    await k.ripples('What transit events set moving', ['transit-event']);
    await k.events('Traffic and infrastructure events on the city\'s event ledger', ['TRAFFIC', 'INFRASTRUCTURE']);   // builder 2026-11-16: "Traffic + infrastructure" (transit disruption is filed as infrastructure)
  }),
  'STAFF-BAYLIGHT': projectFill('INIT-006', 'baylight harbor construction', async (k) => {
    await k.hoodMap('Boom exposure and income on the neighborhood map', ['BoomExposure', 'BoomIndex', 'MedianIncome', 'RetailVitality', 'NeighborhoodTrajectory']);
    await k.chaos('Container ship events, every Cycle on the sheet', ['cargo_ship']);
    await k.whole('Construction and architecture firms on the business ledger', 'Business_Ledger', null, (r) => /construction|architecture/i.test(r.Sector));
    await k.events('Business, economic and infrastructure events on the city\'s event ledger', ['BUSINESS', 'ECONOMIC', 'INFRASTRUCTURE']);   // builder 2026-11-16: "Business + economic + infrastructure"
  }),
  'DA-01': made('charges custody arrests court', async (k, cycle, ctx) => {
    // builder 2026-11-16: in custody per neighborhood, "Yes". Arrest is the judicial system's one intake type, and the sheet
    // also writes it again as "all" with the same figures: ['arrest'] hands it once (agy 2026-11-17 #2.4: two identical tables)
    await k.census('Arrests and custody', 'judicial', ['arrest'], { care: true });
    await k.treasury('Fines the court paid to the city', (r) => /^COURT/.test(r.Counterparty || ''));
    await k.whole('Cases on the case ledger', 'Judicial_Ledger');
    // engine.399: the reported pair once the tab has it
    const crimeHead = (await defaults((ctx || {}).deps).sheets.getSheetAsObjects('Crime_Metrics'))[0];
    const pair = hasReportedCrime(crimeHead) ? ['ReportedIncidents', 'ReportedClearance'] : ['IncidentCount', 'ClearanceRate'];
    await k.whole('Clearance and incidents by neighborhood', 'Crime_Metrics', ['Neighborhood'].concat(pair, ['PropertyLevel', 'ViolentLevel', 'Trend']));
    // the stop is the police chief's, the case hers (builder 2026-11-16: "Patrol car calls + safety events")
    await k.chaos('Patrol car events, every Cycle on the sheet', ['cop_car']);
    await k.events('Safety events on the city\'s event ledger', ['SAFETY']);
  }),
  'EMS-DIR': made('hospital intakes ambulance illness injury', async (k) => {
    await k.census('Hospital intakes', 'hospital', null, { care: true });
    await k.whole('Residents on the hospital ledger', 'Hospital_Ledger');   // p133: no "tracked" in what a worker is handed
    await k.whole('Residents waiting on a cause', 'Health_Cause_Queue');
    await k.chaos('Ambulance events, every Cycle on the sheet', ['ambulance']);
    await k.demographics('Residents sick, by neighborhood', ['Sick', 'Students', 'Adults', 'Seniors']);
    await k.arcs('Health arcs open now', (r) => /^health$/i.test(r.DomainTag) || /health/i.test(r.Type));
    await k.events('Health events on the city\'s event ledger', ['HEALTH']);
    await k.domains('Health event counts on the domain tracker, by Cycle', ['HEALTH']);
  }),
  'MED-EXAM': made('deaths cause of death', async (k) => {
    await k.deaths('Residents on the archive as deceased');
    // the two below as the sheet holds them, old rows included (builder 2026-11-16: "As the sheet holds them")
    await k.whole('Residents on the hospital ledger', 'Hospital_Ledger');
    await k.whole('Residents waiting on a cause', 'Health_Cause_Queue');
    // the chaos cars and events in his scope are his records too (builder 2026-11-16: "as the data is the job the events
    // are also in their scope"; on him: "Ambulance calls + health events")
    await k.chaos('Ambulance events, every Cycle on the sheet', ['ambulance']);
    await k.events('Health events on the city\'s event ledger', ['HEALTH']);
  }),
  'STAFF-DM-COMM': made('community programs housing neighborhoods', async (k) => {
    await k.initiative('INIT-001');
    await k.whole('Community programs', 'Community_Programs');
    await k.hoodMap('Housing, migration and direction on the neighborhood map', ['HousingPressure', 'MedianRent', 'MedianIncome', 'MigrationFlow', 'NeighborhoodTrajectory', 'TrajectoryMomentum', 'Sentiment']);
    await k.ripples('What migration and neighborhood direction set moving', ['migration', 'trajectory', 'neighborhood-fold']);
    await k.whole('Faith organizations', 'Faith_Organizations', ['Organization', 'FaithTradition', 'Neighborhood', 'Congregation', 'Leader', 'ActiveStatus']);
    // builder 2026-11-16: "Ice cream truck + community, faith, culture, festival events"
    await k.chaos('Ice cream truck events, every Cycle on the sheet', ['ice_cream_truck']);
    await k.events('Community, faith, culture and festival events on the city\'s event ledger', ['COMMUNITY', 'FAITH', 'CULTURE', 'FESTIVAL']);
  }),
  'STAFF-MANAGER': made('city budget treasury services', async (k) => {
    await k.treasury('The city\'s treasury, every entry', null);
    await k.tracker();
    await k.chaos('Garbage truck, street sweeper and power-and-gas truck events, every Cycle on the sheet', ['garbage_truck', 'street_sweeper', 'pge_truck']);
    await k.events('Infrastructure and civic events on the city\'s event ledger', ['INFRASTRUCTURE', 'CIVIC']);   // builder 2026-11-16: "Infrastructure + civic"
    await k.whole('The city\'s loads this Cycle', 'World_Population', ['cycle', 'totalPopulation', 'employmentRate', 'illnessRate', 'civicLoad', 'trafficLoad', 'retailLoad', 'tourismLoad', 'nightlifeLoad', 'publicSpacesLoad', 'sentiment', 'shockFlag', 'patternFlag']);
    await k.domains('Event counts on the domain tracker, by Cycle', ['CIVIC', 'INFRASTRUCTURE', 'TRANSIT', 'ECONOMIC', 'HEALTH', 'SAFETY']);
  }),
  'STAFF-DM-ECON': made('business jobs employment retail', async (k, cycle, ctx) => {
    // the whole ledger is 283 rows (~25,000 characters) and not kept by Cycle, so the window cannot cut it: a lean wake is
    // handed each neighborhood's totals and reads the ledger whole (builder 2026-11-16: "Totals by neighborhood")
    if (ctx.window) await k.bizTotals('Businesses by neighborhood, Cycle ' + cycle + ' (every business: the record "Every business on the ledger")');
    else await k.whole('Every business on the ledger', 'Business_Ledger', ['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count', 'Avg_Salary', 'Annual_Revenue', 'Growth_Rate']);
    // a row archived as a duplicate entry is the ledger's cleanup, not a business closing (builder 2026-11-16: "Leave them out")
    await k.whole('Businesses that closed', 'Business_Archive', null, (r) => !/^canon-duplicate/i.test(String(r.ArchiveReason || '')));
    await k.hoodMap('Retail, income and employers on the neighborhood map', ['RetailVitality', 'MedianIncome', 'IncomeTier', 'EmployerCharacter', 'BoomIndex']);
    await k.demographics('Residents out of work, by neighborhood', ['Unemployed', 'Adults']);
    await k.chaos('Building inspector, mail truck and container ship events, every Cycle on the sheet', ['building_inspector', 'mail_truck', 'cargo_ship']);
    await k.ripples('What economic events set moving', ['economic-event']);
    await k.events('Business and economic events on the city\'s event ledger', ['BUSINESS', 'ECONOMIC']);
  }),
  'EMERG-DIR': made('crisis emergency weather alerts', async (k) => {
    await k.arcs('Crisis arcs open now', (r) => /crisis/i.test(r.Type));
    await k.whole('Weather by Cycle', 'Cycle_Weather', ['CycleID', 'Type', 'Temp', 'Impact', 'Advisory', 'Alerts', 'Streak', 'StreakType']);
    await k.ripples('What crisis events set moving', ['crisis-event']);
    await k.events('Weather and environment events on the city\'s event ledger', ['WEATHER', 'ENVIRONMENT']);
    await k.whole('The city\'s shock and pattern flags this Cycle', 'World_Population', ['cycle', 'shockFlag', 'patternFlag', 'civicLoad', 'weatherType', 'weatherImpact']);
  }),
  'CHIEF-FIRE': made('fire engine calls', async (k) => {
    await k.chaos('Fire engine events, every Cycle on the sheet', ['fire_engine']);
  }),
  // The Superintendent of Schools (pipeline.111, builder 2026-11-24: "schools superintendent worker" — "1"): the district's
  // record — every neighborhood's schools, the district and its staff, the schools, colleges and childcare on the business
  // ledger, the youth programs, and residents' own school and learning lines.
  'SUPT-SCHOOLS': made('schools enrollment graduation teachers funding youth programs', async (k) => {
    await k.demographics('Schools by neighborhood', ['Students', 'SchoolQualityIndex', 'GraduationRate', 'CollegeReadinessRate', 'TeacherQuality', 'Funding']);
    await k.whole('The district, and the schools, colleges and childcare on the business ledger', 'Business_Ledger', ['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count', 'Avg_Salary', 'Growth_Rate'],
      (r) => /education|school|college|university|academy|childcare|preschool|tutor/i.test(String(r.Sector || '') + ' ' + String(r.Name || '')) && !/dental|medical|cafe/i.test(String(r.Name || '')));
    await k.whole('The district\'s staff (Oakland City Schools)', 'Employment_Roster', ['POP_ID', 'CitizenName', 'RoleType', 'Status'], (r) => r.BIZ_ID === 'BIZ-00016');
    await k.whole('Youth and education programs', 'Community_Programs', null, (r) => /youth|school|education|apprentice|tutor|academy|league/i.test(String(r.Type || '') + ' ' + String(r.Name || '')));
    await k.initiative('INIT-007');
    await k.whole('Residents\' own school and learning lines', 'LifeHistory_Log', ['Cycle', 'Name', 'Neighborhood', 'EventText'], (r) => /^(Education|Graduation)/.test(String(r.EventTag || '')));
  }),
  // The Director of Cultural Affairs (pipeline.111, builder 2026-11-24: "3. yes - mint a new"): the city's culture record —
  // the cultural ledger, the venues, bars, galleries, theaters and studios on the business ledger, the arts programs, and the
  // culture, festival and celebrity events on the city's event ledger.
  'CULTURE-DIR': made('culture arts venues artists festivals nightlife', async (k) => {
    await k.whole('Every name on the city\'s cultural ledger', 'Cultural_Ledger', ['CUL-ID', 'Name', 'RoleType', 'FameCategory', 'CulturalDomain', 'Status', 'Neighborhood', 'FirstSeenCycle', 'LastSeenCycle', 'MediaCount', 'FameScore', 'TrendTrajectory', 'CityTier'], null, { allCycles: true });
    await k.whole('Venues, bars, galleries, theaters and studios on the business ledger', 'Business_Ledger', ['BIZ_ID', 'Name', 'Sector', 'Neighborhood', 'Employee_Count', 'Annual_Revenue', 'Growth_Rate', 'Key_Personnel'],
      (r) => /nightlife|entertainment|bar\b|lounge|saloon|music|gallery|art|theat|studio|comedy|club|karaoke|movie|cinema|museum/i.test(String(r.Sector || '')));
    await k.whole('Arts and culture programs', 'Community_Programs', null, (r) => /art|music|culture|theat|film|dance|media/i.test(String(r.Type || '') + ' ' + String(r.Name || '')));
    await k.events('Culture, festival and celebrity events on the city\'s event ledger', ['CULTURE', 'FESTIVAL', 'CELEBRITY']);
  }),
  // The City Clerk (pipeline.111, builder 2026-11-24: "data, canon, and whats been said on record … then the civic trio
  // can call on it"; "this worker will only respond to the questions, no summary"): the record the city keeps — every
  // initiative whole (its vote record and milestones in its own columns), every office and who holds it, and what the
  // city's offices put on the record, Cycle by Cycle. Canon is her canon_recall tool.
  'CLERK-01': made('record votes filings minutes statements', async (k, cycle, ctx) => {
    await k.whole('Every initiative on the city\'s tracker, every column', 'Initiative_Tracker', null, null, { allCycles: true });
    await k.whole('Every office and who holds it', 'Civic_Office_Ledger', ['OfficeId', 'Title', 'Type', 'District', 'Holder', 'Status', 'Faction', 'VotingPower', 'Approval', 'TermStart', 'TermEnd', 'NextElection', 'Notes'],
      (r) => String(r.Holder || r.OfficeId || '').trim());
    await k.appointed('Appointed offices and program directors (the city\'s office map; not on the office ledger)');
    // output/civic-voice is tracked in git, so it exists in every checkout: a folder that cannot be listed, or a statement file
    // that cannot be read or parsed, is said as unreadable — never "nothing on the record"
    const dir = path.join(defaults(ctx.deps).root, 'output', 'civic-voice');
    let listed = null, dirFault = '';
    try { listed = fs.readdirSync(dir); } catch (e) { dirFault = e.code === 'ENOENT' ? 'the folder is missing' : readFault(e); }
    for (const c of [Number(cycle), Number(cycle) - 1, Number(cycle) - 2]) {
      const title = 'What the city\'s offices put on the record, Cycle ' + c;
      if (!listed) { k.blocks.push({ title, text: 'unavailable (the offices\' statement files could not be read: ' + dirFault + ')' }); continue; }
      const files = listed.filter((f) => f.endsWith('_c' + c + '.json')).sort();
      const lines = [], unread = [];
      for (const f of files) {
        let d = null; try { d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { unread.push(f.replace(/_c\d+\.json$/, '').replace(/_/g, ' ') + ' (' + readFault(e) + ')'); continue; }
        if (!d || Number(d.cycle) !== c) continue;
        for (const st of d.statements || []) {
          lines.push(String(d.speaker || '').trim() + ' — ' + String(st.type || '').replace(/_/g, ' ') + (st.initiative ? ' on ' + st.initiative : '') + (st.topic ? ' (' + String(st.topic).trim() + ')' : '') +
            (st.decision ? '\n  decided: ' + String(st.decision).trim().slice(0, 300) : '') + (st.quote ? '\n  said: "' + String(st.quote).trim().slice(0, 300) + '"' : '') + (st.statementId ? '\n  [' + st.statementId + ']' : ''));
        }
      }
      const fault = unread.length ? '(could not be read: ' + unread.join('; ') + ')' : '';
      k.blocks.push({ title, text: lines.length ? lines.join('\n') + (fault ? '\n' + fault : '') : fault || 'nothing on the record this Cycle' });
    }
  }),
});

// What each worker's job is, in city words (builder 2026-11-16: "puppeting means putting words in their mouth and telling
// them what to say, it doesnt mean telling them what to do, theyre AI agents, they by definition need a task … these are
// data agents. if a council or media call on them they can answer the questions on the data as they have it … in their
// wakes is a scheduled wake on the same data to speak on what they see … think of these templates as agents in a workflow
// that also wake as a cron to report as the worker"). A worker with a job here wakes lean: this Cycle of each record,
// each record whole a read away (record_read), the neighborhood a read away (neighborhood_read), and the task last.
// A worker without one wakes as before until its job is written and read.
const JOBS = {
  'CHIEF-FIRE': 'You run the city\'s fire service. Your job is to answer for its record — each fire engine call, where it went and what came of it — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'EMERG-DIR': 'You run the city\'s emergency management office. Your job is to answer for the city\'s crises and its weather — what is open, how it is moving, what it set off — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'STAFF-MANAGER': 'You are the City Manager. Your job is to answer for the city\'s money and its operations — the treasury, every initiative\'s budget and progress, the city\'s services on the street, and the load on the city — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'STAFF-DM-ECON': 'You are the Deputy Mayor for economic development. Your job is to answer for the city\'s businesses and jobs — who is hiring and who is shrinking, pay, the retail in each neighborhood, who is out of work — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'STAFF-DM-COMM': 'You are the Deputy Mayor for community development. Your job is to answer for the city\'s community programs and its neighborhoods — housing, who is moving in and out, which way each neighborhood is heading, its faith communities — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'STAFF-BAYLIGHT': 'You run the Baylight Authority. Your job is to answer for the Baylight District\'s record — its money and progress, the boom in the neighborhoods around it, the port and the builders — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'PROJ-TRANSITHUB': 'You lead planning for the Fruitvale Transit Hub. Your job is to answer for its record — the hub\'s money and progress, ridership and on-time running at each station and corridor, the BART trains and the traffic — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'PROJ-STABFUND': 'You run the West Oakland Stabilization Fund. Your job is to answer for its record — the households it has paid and how much, the fund\'s money and progress, and the rent and housing demand in the neighborhoods — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'DA-01': 'You are the city\'s district attorney. Your job is to answer for the city\'s arrests and the people in custody, the cases before the court, and the fines the court collects — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'PROJ-HEALTHCTR': 'You run the Temescal Community Health Center. Your job is to answer for its record — the center\'s money and progress, the hospital intakes it serves alongside, the illness in each neighborhood, and the city\'s health programs — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'PROJ-OARI': 'You run the Oakland Alternative Response Initiative. Your job is to answer for its record — each OARI van call, where it went and what came of it, the mental-health and substance intakes at the hospital, and the program\'s money and progress — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'EMS-DIR': 'You run the city\'s emergency medical services. Your job is to answer for the city\'s ambulance calls and hospital intakes — who came in, from where and for what, who is in care, and the illness in each neighborhood — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'CHIEF-POLICE': 'You run the city\'s police department. Your job is to answer for the city\'s crime and policing — incidents, clearance and response time in each neighborhood, arrests and the people in custody, each patrol car call, and the patrol strategy you set — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'MED-EXAM': 'You are the city\'s medical examiner. Your job is to answer for the city\'s deaths and their causes — who died, when, and the cause on file, the residents in hospital care, and those still waiting on a cause — when the Mayor, the council or the press ask, and in your weekly report on the record.',
  'SUPT-SCHOOLS': 'You are the Superintendent of Schools. Your job is to answer for the city\'s schools — every neighborhood\'s schools and their numbers, the district and its staff, the colleges and childcare, the youth programs, and the students and families on the record — when the Mayor, the council or the press ask.',
  'CULTURE-DIR': 'You are the Director of Cultural Affairs. Your job is to answer for the city\'s culture — its artists and names, the venues, bars, galleries, theaters and studios, the arts programs, and the culture, festival and celebrity events — when the Mayor, the council or the press ask.',
  'CLERK-01': 'You are the City Clerk. Your job is to answer for the city\'s record — every initiative and its votes, every office and who holds it, every decision and statement the city\'s offices put on the record, and what the Tribune has printed on them — when the Mayor, the council or the press ask.',
};
// Every worker's job is the integrity of their record (builder 2026-11-24: "The job is data integrity as it's an agent built
// to be that … there was never a ruling I made that allowed the to make up data"). Found: the superintendent's first ask
// named a neighborhood the city does not have and a figure no record holds. A job line, said the same for all of them.
const RECORD_DUTY = 'You answer from your records and from what you read with your tools; what they do not hold, you say they do not hold.';
const CHAIN_PROSE_COLS = ['NextScheduledAction', 'MilestoneNotes'];
const isLean = (officeId) => Object.prototype.hasOwnProperty.call(JOBS, String(officeId || ''));
// The weekly report is made against the last one (builder 2026-11-16, on a quiet week: "2" — report against the last
// report). With no last report on file, it is made on this Cycle alone.
// What they reply is what is saved, word for word (builder 2026-11-16: "3" — the task says so; nothing is cut after they
// speak). Seen before it: "Weather table in hand … Let me put the report on the record."; "Do you want me to prepare …?".
const ON_RECORD = (what) => 'Your reply goes on the record as your ' + what + ', exactly as you give it.';
const reportTask = (cycle, last) => (last
  ? 'Cycle ' + cycle + ', your weekly report: speak on the record on what has changed in your records since your last report.'
  : 'Cycle ' + cycle + ', your weekly report: speak on the record on what you see in your records this Cycle.') + ' ' + ON_RECORD('report');
// Their last weekly report: the newest weekday record of theirs before this wake's date that the worker template made and
// that finished (cron-civic-run.js runWorkerDatawake writes output/cron-civic/datawake/<agentDir>_<date>.json). A record
// that ended mid-lookup is not a report (2026-11-16: the emergency director's "Let me check transit metrics…"); nor is one
// made before the lean shape (template worker/1 — builder 2026-11-17: "broken entries from a bad agent build").
// No datawake folder is none yet: runWorkerDatawake makes it before its first record. A record that cannot be read or
// parsed is not passed over as if it were not there (an older report would be handed as the last): it goes into `unread`
// (an array the caller passes), and without one it throws. The search still goes on to the newest readable report.
function lastReport(agentDir, beforeDate, deps, unread) {
  const root = (deps && deps.root) || ROOT;
  const dir = path.join(root, 'output', 'cron-civic', 'datawake');
  const fail = (what) => { if (!unread) throw new Error('your report record could not be read: ' + what); unread.push(what); };
  let files = [];
  try { files = fs.readdirSync(dir); } catch (e) { if (e.code !== 'ENOENT') fail('the folder that holds them, ' + readFault(e)); return null; }
  const pre = agentDir + '_';
  const dated = files.filter((f) => f.startsWith(pre) && /^\d{4}-\d{2}-\d{2}\.json$/.test(f.slice(pre.length)))
    .map((f) => f.slice(pre.length, pre.length + 10)).filter((d) => !beforeDate || d < beforeDate).sort().reverse();
  for (const d of dated) {
    // the fault alone, not the record's date: the worker is handed Cycles, never calendar dates
    let rec; try { rec = JSON.parse(fs.readFileSync(path.join(dir, pre + d + '.json'), 'utf8')); } catch (e) { fail(readFault(e)); continue; }
    // the finished endings are cron-civic-run.js workerReplyVerdict's own: what it saves as a statement is a report here
    // seat/1: a council seat's statement on the seat template (scripts/seatWake.js, pipeline.110 Task 11) is her last one
    if (rec && (rec.template === 'worker/2' || rec.template === 'seat/1') && ['stop', 'end_turn'].includes(rec.finishReason) && String(rec.statement || '').trim())
      return { date: d, cycle: Number(rec.cycle), statement: String(rec.statement).trim() };
  }
  return null;
}

// A fill that is built is not yet a wake that runs on it. LIVE names the workers whose scheduled wakes use the template
// (builder 2026-11-14, on the chief: "Turn it on"). Adding an office here is the switch; it is his word per worker.
// 2026-11-15: every built worker is on (builder 2026-11-14: "all workers will run on a schedule like police chief";
// 2026-11-15, on the thirteen built and held off: "why are tye swiched off"). To hold one off, take it out of this list.
const LIVE = new Set(Object.keys(FILLS));
// The name a worker's records are filed under: its folder name where it has one, else one made from its office id.
const slugFor = (office) => office.agentDir || ('worker-' + String(office.officeId || office.projectId || '').toLowerCase());
const isBuilt = (officeId) => Object.prototype.hasOwnProperty.call(FILLS, String(officeId || ''));
const hasFill = (officeId) => LIVE.has(String(officeId || '')) && isBuilt(officeId);

// The harness for one worker's wake. opts: { officeId, cycle, officeMap, question?, askerLine?, window?, date?, deps? }
//   date: the wake's date (YYYY-MM-DD); a lean worker's last report is its newest before this date.
//   window: Cycles of each by-Cycle record handed (recordKit); unset = every Cycle on the tab.
//   question + askerLine: someone's question to this worker, in their words, with who they are. Both or neither.
//   With no question: a lean worker (JOBS) is given its weekly report as the task; any other, nothing is added.
// -> { office, system, user, memory, decisions, records, lean }
async function buildWake(opts) {
  const o = opts || {};
  // a project director sits under `projects` with a projectId; everyone else under `offices`
  const om = o.officeMap || {};
  const found = (om.offices || []).concat(om.projects || []).find((x) => (x.officeId || x.projectId) === o.officeId);
  const office = found ? Object.assign({}, found, { officeId: found.officeId || found.projectId, agentDir: slugFor(found) }) : null;
  if (!office || !isBuilt(o.officeId)) throw new Error('no worker fill for ' + o.officeId);
  const question = String(o.question || '').trim(), askerLine = String(o.askerLine || '').trim();
  if (question && !askerLine) throw new Error('missing askerLine: a question is handed over with who asks it');
  const who = await whoTheyAre(office.popid, o.deps);
  const lean = isLean(o.officeId);
  const cache = {};
  const fill = await FILLS[o.officeId].build(Number(o.cycle), { deps: o.deps, nameOf: who.nameOf, window: lean ? 1 : o.window, cache });
  // lean: each record whole, every Cycle on it, read from the same tabs — what record_read hands back, untouched
  const records = {};
  if (lean) {
    const whole = await FILLS[o.officeId].build(Number(o.cycle), { deps: o.deps, nameOf: who.nameOf, cache });
    whole.blocks.forEach((b) => { records[b.title] = b.text; });
  }
  const memory = await gatherMemory(office.popid, question || fill.key, o.deps);
  // what of a record could not be read is said where the record would stand, never as "nothing on record"
  const unreadable = { decisions: [], lastReport: [] };
  const decisions = pastDecisions(office.popid, office.agentDir, o.deps, unreadable.decisions);
  const last = lean && !question ? lastReport(office.agentDir, o.date || new Date().toISOString().slice(0, 10), o.deps, unreadable.lastReport) : null;
  const decisionsFault = unreadable.decisions.length ? '(your record of what you decided could not be read' + (decisions.length ? ' in full' : '') + ': ' + unreadable.decisions.join('; ') + ')' : '';
  const system = [who.line].concat(lean ? ['', JOBS[o.officeId] + ' ' + RECORD_DUTY] : [], memory.entries.length ? ['', 'From your own memory:', ...memory.entries.map((m) => '- (' + m.when + ') ' + m.text)] : []).join('\n');
  const user = [
    ...fill.blocks.map((b) => b.title + ':\n' + b.text),
    'What you have decided and said on the record:\n' + (decisions.length
      ? decisions.map((d) => '- Cycle ' + d.cycle + ', ' + d.type + (d.askedBy ? ' — asked by ' + d.askedBy + ': ' + d.question + '\n  You answered: ' + d.said : ': ' + d.said)).join('\n')
      : decisionsFault ? '' : '- nothing on record') + (decisionsFault ? (decisions.length ? '\n' : '') + decisionsFault : ''),
    ...(last ? ['Your last report on the record (Cycle ' + last.cycle + '):\n' + last.statement] : []),
    ...(unreadable.lastReport.length ? ['(' + (last ? (unreadable.lastReport.length > 1 ? 'later weekly records of yours' : 'a later weekly record of yours') : 'your last report on the record') + ' could not be read: ' + unreadable.lastReport.join('; ') + ')'] : []),
    ...(question ? [askerLine + ' asks you:\n\n' + question].concat(lean ? [ON_RECORD('answer')] : []) : lean ? [reportTask(o.cycle, last)] : []),
  ].join('\n\n');
  return { office, system, user, memory, decisions, records, lean, last, unreadable };
}

// Who a worker is, alone: the sheet line and their gathered memory — the same system turn buildWake gives them, with
// no records. For a wake that hands the worker its own work (the Sunday hearing's packet): the worker opens as the
// same person on Sunday as on a weekday, off the sheet, never off a written file (builder 2026-11-15: "why are you
// loading old files whe we just rewrote them").
async function identity(officeId, officeMap, deps) {
  const om = officeMap || {};
  const found = (om.offices || []).concat(om.projects || []).find((x) => (x.officeId || x.projectId) === officeId);
  if (!found || !isBuilt(officeId)) throw new Error('no worker fill for ' + officeId);
  const who = await whoTheyAre(found.popid, deps);
  const memory = await gatherMemory(found.popid, FILLS[officeId].key || '', deps);
  return [who.line].concat(memory.entries.length ? ['', 'From your own memory:', ...memory.entries.map((m) => '- (' + m.when + ') ' + m.text)] : []).join('\n');
}

// ---- part 3: the tools. Described to the worker; nothing says when to use one. ----
// The reporters' twelve sheets plus the three no reporter reads: the chaos-car sheet, the city's money, the case ledger.
const SHEETS = ['Initiative_Tracker', 'Neighborhood_Map', 'Oakland_Sports_Feed', 'Civic_Office_Ledger', 'Faith_Organizations', 'Faith_Ledger', 'Business_Ledger',
  'Transit_Metrics', 'Neighborhood_Demographics', 'Care_Justice_Census', 'Community_Programs', 'Crime_Metrics', 'Chaos_Cars', 'City_Treasury', 'Judicial_Ledger',
  // the city's record tabs a worker could not reach before the full read (2026-11-15)
  'WorldEvents_V3_Ledger', 'Event_Arc_Ledger', 'Texture_Trigger_Log', 'Domain_Tracker', 'Cycle_Weather', 'Household_Ledger', 'Employment_Roster', 'Hospital_Ledger', 'Ripple_Ledger'];
const fn = (name, description, properties, required) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required } } });
const TOOLS = [
  fn('sheet_read', 'Read one of the city\'s sheets: ' + SHEETS.join(', ') + '. A sheet kept by Cycle reads newest first; earlier Cycles are read by naming them.',
    { tab: { type: 'string' }, match: { type: 'string', description: 'optional: only the rows naming this word (a neighborhood, a name, an id)' },
      from_cycle: { type: 'integer', description: 'optional: only rows from this Cycle on' }, to_cycle: { type: 'integer', description: 'optional: only rows up to this Cycle' } }, ['tab']),
  fn('citizen_lookup', 'Look up one person on the city\'s ledger by full name: role, neighborhood, birth year.', { name: { type: 'string' }, thread: { type: 'boolean', description: 'optional: also their recent life history' } }, ['name']),
  fn('canon_recall', 'What the Bay Tribune has published on a person, place or topic, each piece labelled with its Cycle.', { query: { type: 'string' } }, ['query']),
  fn('memory_recall', 'Read your own memory: your newest entries and, with a query, what you have said or noted on that topic.', { query: { type: 'string', description: 'optional topic' } }, []),
];
// engine.238: the patrol strategy is the Police Chief's alone; the wording of what each does is the seat contract's own.
const LEVER_TOOLS = {
  patrol: (strategies) => fn('patrol_set', 'Set the city\'s patrol strategy from the next Cycle on. Yours alone. suppress_hotspots clears more cases but pushes activity into the next neighborhood over; ' +
    'community_presence displaces far less and lifts quality of life, clearing fewer cases; balanced sits between. Your latest setting of the week is the one that stands.',
  { strategy: { type: 'string', enum: strategies }, note: { type: 'string', description: 'your reason, in your own words' } }, ['strategy']),
};
// A lean worker's two reads: a record in full, and a neighborhood — where something happened and who lives and works there.
const LEAN_TOOLS = (names) => [
  fn('record_read', 'Open one of your records in full, every Cycle on it: ' + names.join('; ') + '. A record kept by Cycle reads newest first; earlier Cycles are read by naming them.',
    { record: { type: 'string', enum: names }, match: { type: 'string', description: 'optional: only the rows naming this word (a neighborhood, a name, an id)' },
      from_cycle: { type: 'integer', description: 'optional: only rows from this Cycle on' }, to_cycle: { type: 'integer', description: 'optional: only rows up to this Cycle' } }, ['record']),
  fn('neighborhood_read', 'Read one neighborhood: its row on the neighborhood map, its people by age, the businesses in it, and the residents on the city\'s ledger who live there.', { neighborhood: { type: 'string' } }, ['neighborhood']),
];
function toolsFor(officeId, opts) {
  const levers = (FILLS[officeId] || {}).levers || [];
  const records = Object.keys((opts && opts.records) || {});
  return TOOLS.concat(isLean(officeId) && records.length ? LEAN_TOOLS(records) : [],
    levers.map((l) => LEVER_TOOLS[l]((opts && opts.patrolStrategies) || ['balanced', 'suppress_hotspots', 'community_presence'])));
}
// The ledger snapshot the engine's dump writes each Cycle (output/simulation_ledger_snapshot.jsonl): who lives where.
// dumpLedger.js rewrites it whole every Cycle, so missing is not none yet: a missing or unreadable snapshot throws, never
// "nobody lives there".
function ledgerSnapshot(deps) {
  const d = deps || {};
  if (d.ledgerRows) return d.ledgerRows;
  return readJsonl(path.join(d.root || ROOT, 'output', 'simulation_ledger_snapshot.jsonl')).filter((r) => r && r.POPID);
}
async function neighborhoodRead(input, deps) {
  const { sheets } = defaults(deps);
  const want = String((input || {}).neighborhood || '').trim().toLowerCase();
  let map = [];
  try { map = await sheets.getSheetAsObjects('Neighborhood_Map'); } catch (e) { return '(the neighborhood map could not be read: ' + e.message + ')'; }
  const row = map.find((r) => String(r.Neighborhood || '').trim().toLowerCase() === want);
  if (!row) return 'no neighborhood "' + (input || {}).neighborhood + '" on the map. The neighborhoods: ' + map.map((r) => r.Neighborhood).filter(Boolean).join(', ');
  const hood = String(row.Neighborhood).trim();
  const same = (v) => String(v || '').trim().toLowerCase() === hood.toLowerCase();
  const parts = ['On the neighborhood map:\n' + Object.keys(row).filter((k) => k).map((k) => k + ': ' + row[k]).join('\n')];
  try {
    const demo = (await sheets.getSheetAsObjects('Neighborhood_Demographics')).find((r) => same(r.Neighborhood));
    if (demo) parts.push('Its people:\n' + Object.keys(demo).filter((k) => k && k !== 'Neighborhood').map((k) => k + ': ' + demo[k]).join('\n'));
  } catch (e) { parts.push('Its people: unavailable (' + e.message + ')'); }
  try {
    const biz = (await sheets.getSheetAsObjects('Business_Ledger')).filter((r) => same(r.Neighborhood));
    parts.push('Businesses in it (' + biz.length + '):\n' + (biz.length ? table(biz, ['BIZ_ID', 'Name', 'Sector', 'Employee_Count'].filter((c) => c in biz[0])) : 'none'));
  } catch (e) { parts.push('Businesses in it: unavailable (' + e.message + ')'); }
  let ledger = null;
  try { ledger = ledgerSnapshot(deps); } catch (e) { parts.push('Residents on the city\'s ledger who live there: unavailable (the ledger snapshot could not be read: ' + e.message + ')'); }
  if (ledger) {
    const people = ledger.filter((r) => same(r.Neighborhood) && !/deceased|archived/i.test(String(r.Status || '')));
    parts.push('Residents on the city\'s ledger who live there (' + people.length + '):\n' + (people.length
      ? table(people.map((r) => ({ Name: r.Name || [r.First, r.Last].filter(Boolean).join(' '), Role: r.RoleType + (/^unemployed$/i.test(String(r.Status || '').trim()) ? ' (out of work)' : ''), Born: r.BirthYear })), ['Name', 'Role', 'Born']) : 'none')); // engine.390
  }
  return capLines(parts.join('\n\n'), RECORD_CAP);
}
const capTo = (s, n) => (s.length > n ? s.slice(0, n) + '\n(cut at ' + n + ' characters)' : s);
// A read handed back whole lines only, its note inside n: the tool loop cuts every result at 8,000 characters
// (cron-desk-writer.js openRouterToolLoop resultCap), and a note past that is cut off with it (agy 2026-11-17 #1).
function capLines(s, n) {
  if (s.length <= n) return s;
  const lines = s.split('\n'), kept = [];
  let len = 0;
  for (const l of lines) { if (len + l.length + 1 > n - 80) break; kept.push(l); len += l.length + 1; }
  return kept.join('\n') + '\n(' + (lines.length - kept.length) + ' more lines not shown)';
}
const RECORD_CAP = 7900;
// One record, read whole or by Cycle and word. A table whose first column is the Cycle reads newest first (agy
// 2026-11-17 #1: the oldest rows were kept and the newest cut — the community deputy's events stopped at Cycle 83);
// any other keeps the sheet's order. Rows are handed whole; the note says how many of how many, and how to reach the rest.
function readRecord(title, text, input) {
  const lines = String(text || '').split('\n');
  const isRow = (l) => l.includes(' | ');
  const m0 = String((input || {}).match || '').trim().toLowerCase();
  // text that is not a table (an initiative's row, field by field): a word picks its lines, Cycles do not apply (re-review 2.2)
  const plain = () => {
    const picked = m0 ? lines.filter((l) => l.toLowerCase().includes(m0)) : lines;
    if (m0 && !picked.length) return title + ':\nno line naming "' + input.match + '" (' + lines.length + ' lines on the record)';
    return capLines(title + ':\n' + picked.join('\n'), RECORD_CAP);
  };
  if (!lines.length || !isRow(lines[0])) return plain();
  const head = lines[0], notes = lines.slice(1).filter((l) => !isRow(l));
  let rows = lines.slice(1).filter(isRow);
  if (!rows.length && notes.length) return plain();   // a first line that only looks like a header (re-review 2.3)
  const total = rows.length;
  const byCycle = /^(Cycle|CycleId|CycleID|cycle)$/.test(head.split(' | ')[0].trim());
  const cyc = (r) => num(r.split(' | ')[0]);
  const match = m0;
  const from = num((input || {}).from_cycle), to = num((input || {}).to_cycle);
  const ranged = byCycle && (isFinite(from) || isFinite(to));
  if (ranged) rows = rows.filter((r) => { const c = cyc(r); return isFinite(c) && (!isFinite(from) || c >= from) && (!isFinite(to) || c <= to); });
  if (match) rows = rows.filter((r) => r.toLowerCase().includes(match));
  if (byCycle) rows = rows.map((r, i) => [r, i]).sort((a, b) => (cyc(b[0]) || 0) - (cyc(a[0]) || 0) || a[1] - b[1]).map((x) => x[0]);
  const asked = [match ? 'naming "' + input.match + '"' : '', ranged ? 'in Cycles ' + (isFinite(from) ? from : 'first') + '–' + (isFinite(to) ? to : 'latest') : ''].filter(Boolean).join(' ');
  const noCycle = !byCycle && (isFinite(from) || isFinite(to)) ? '\n(this record is not kept by Cycle: the Cycles asked for do not apply)' : '';
  if (!rows.length) return title + ':\nno row' + (asked ? ' ' + asked : '') + ' (' + total + ' rows on the record)' + noCycle;
  const top = title + ':\n' + head, tail = notes.length ? '\n' + notes.join('\n') : '';
  let shown = 0, len = top.length + tail.length + noCycle.length + 160;
  while (shown < rows.length && len + rows[shown].length + 1 <= RECORD_CAP) { len += rows[shown].length + 1; shown++; }
  const more = shown < rows.length ? '\n(' + shown + (byCycle ? ' newest' : ' first') + ' of ' + rows.length + ' rows' + (asked ? ' ' + asked : '') +
    (byCycle ? ' — name earlier Cycles with to_cycle to read them' : ' — pass match to pull rows by a word') + ')' : '';
  return top + '\n' + rows.slice(0, shown).join('\n') + tail + more + noCycle;
}
async function sheetRead(input, deps) {   // the reporters' reader (cron-desk-writer.js toolSheetRead), same shape, on the worker's list
  const { sheets } = defaults(deps);
  const tab = String((input || {}).tab || '').trim();
  if (!SHEETS.includes(tab)) return 'no such sheet. The sheets: ' + SHEETS.join(', ');
  try {
    // Employment_Roster is built from the ledger (lib/employmentRoster.js), never read from the March tab
    // engine.338: the builder's private question rows never leave the feed (cron-desk-writer.js privateRowsOff)
    const data = tab === 'Employment_Roster' ? rosterGridFromLedger(await sheets.getRawSheetData('Simulation_Ledger')) : require('./cron-desk-writer').privateRowsOff(tab, await sheets.getRawSheetData(tab)); const match = String(input.match || '').trim().toLowerCase();
    const head = data[0] || [];
    const ci = head.indexOf(cycleColOf(head));
    // a Cycle bound that is not a number is no bound (a blank or "latest" never empties the read)
    const from = num(input.from_cycle), to = num(input.to_cycle);
    const wantsRange = isFinite(from) || isFinite(to);
    const ranged = ci >= 0 && wantsRange;
    let rows = data.slice(1).filter((r) => r.some((v) => String(v == null ? '' : v).trim() !== ''));   // a sheet's blank tail is not rows
    if (ranged) rows = rows.filter((r) => { const c = num(r[ci]); return isFinite(c) && (!isFinite(from) || c >= from) && (!isFinite(to) || c <= to); });
    if (match) rows = rows.filter((r) => r.join(' ').toLowerCase().includes(match));
    // a sheet kept by Cycle: newest Cycle first (a stable sort keeps the sheet's order inside one Cycle)
    if (ci >= 0) rows = rows.map((r, i) => [r, i]).sort((a, b) => (num(b[0][ci]) || 0) - (num(a[0][ci]) || 0) || a[1] - b[1]).map((x) => x[0]);
    const range = ranged ? 'in Cycles ' + (isFinite(from) ? from : 'first') + '–' + (isFinite(to) ? to : 'latest') : '';
    const noCycle = wantsRange && ci < 0 ? '\n(' + tab + ' is not kept by Cycle: every row is shown, the Cycles asked for do not apply)' : '';
    if (!rows.length) return 'no row in ' + tab + (match ? ' names "' + input.match + '"' : '') + (range ? ' ' + range : '') + ' (' + Math.max(0, data.length - 1) + ' rows read)' + noCycle;
    const limit = match ? 12 : 40;
    const shown = rows.slice(0, limit);
    const asked = [match ? 'naming "' + input.match + '"' : '', range].filter(Boolean).join(' ');
    const more = rows.length > shown.length ? '\n(' + shown.length + (ci >= 0 ? ' newest' : ' first') + ' of ' + rows.length + ' rows' + (asked ? ' ' + asked : '') +
      (ci >= 0 ? ' — name earlier Cycles to read them' : ' — pass match to pull rows by a word') + ')' : '';
    return capTo([head].concat(shown).map((r) => r.join(' | ')).join('\n'), 6000) + more + noCycle;
  } catch (e) { return '(sheet read failed: ' + e.message + ')'; }
}
async function memoryRecall(popid, input, deps) {   // newest by date, and the page search on a query; unavailable is said as unavailable, never as empty
  const { page } = defaults(deps);
  // pipeline.112: an office statement or a filing is stored without its label; shown as it always read
  const line = (d) => '- (' + ((d.metadata || {}).cycle != null ? 'Cycle ' + d.metadata.cycle : 'earlier') + ') ' + String(pageLabels.shownLine(d.content, d.metadata)).replace(/\s+/g, ' ').trim().slice(0, 500);
  const rec = await page.recentPage_(popid, 5);
  if (!rec || rec.error) return 'Your memory is unavailable right now — this is not an empty record.';
  const parts = [];
  if ((rec.results || []).length) parts.push('Your newest entries:\n' + rec.results.map(line).join('\n'));
  const q = String((input || {}).query || '').trim();
  if (q) {
    const hit = await page.searchPage_(popid, q, 5);
    if (!hit || hit.error) parts.push('The search of your memory is unavailable right now.');
    else parts.push((hit.results || []).length ? 'On "' + q + '":\n' + hit.results.map(line).join('\n') : 'Nothing on "' + q + '".');
  }
  return parts.join('\n\n') || 'Your memory holds nothing yet.';
}
// ctx: { popid, cycle, stage: { patrol: [] }, normalizePatrol(v) -> strategy|null, records?, deps?, dw? }
// A lever is STAGED, never executed here: the caller files it through the move gate once the wake has a statement.
function toolExecutor(ctx) {
  return async function (name, input) {
    input = input || {};
    if (name === 'sheet_read') return sheetRead(input, ctx.deps);
    if (name === 'memory_recall') return memoryRecall(ctx.popid, input, ctx.deps);
    if (name === 'record_read') {
      const recs = ctx.records || {};
      const key = Object.keys(recs).find((k) => k === String(input.record || '').trim());
      return key ? readRecord(key, recs[key], input) : 'no record "' + input.record + '". Your records: ' + Object.keys(recs).join('; ');
    }
    if (name === 'neighborhood_read') return neighborhoodRead(input, ctx.deps);
    if (name === 'citizen_lookup') return (ctx.dw || require('./cron-desk-writer')).toolCitizenLookup(input);
    if (name === 'canon_recall') return (ctx.dw || require('./cron-desk-writer')).toolCanonRecall(input, Number(ctx.cycle) + 1);
    if (name === 'patrol_set') {
      const strategy = ctx.normalizePatrol ? ctx.normalizePatrol(input.strategy) : null;
      if (!strategy) return 'not set: the strategy is one of balanced, suppress_hotspots, community_presence';
      ctx.stage.patrol.push({ strategy, note: String(input.note || '').trim() });
      return 'set: ' + strategy + ', from the next Cycle on';
    }
    return 'unknown tool ' + name;
  };
}

module.exports = { JOBS, isLean, CHAIN_PROSE_COLS, readRecord, capLines, reportTask, lastReport, neighborhoodRead, FILLS, hasFill, isBuilt, LIVE, slugFor, identity, buildWake, toolsFor, toolExecutor, TOOLS, SHEETS,
  LEAN_TOOLS, ON_RECORD, RECORD_DUTY, readFault,   // pipeline.110 Task 11 — the seat template (scripts/seatWake.js) is built on these
  highLow, patrolInForce, askAndWhy, loadMoves, pastDecisions, gatherMemory, whoTheyAre, sheetRead, memoryRecall, table };
