'use strict';

// civic.47 M1 item 4 — Mara's promise record. What an office said it would
// do, quoted from its own public statement, kept in front of her until
// evidence tied to that promise closes it. Append-only JSONL; nothing is
// edited. Pure validation here; runDirective stages and commits the rows.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const maraDirective = require('./maraDirective');

const REL = path.join('output', 'mara-directives', 'promises.jsonl');
const SUNDAY_FIELDS = new Set(['quote', 'fullStatement', 'decision']);
// pipeline.110 Task 11 (builder 2026-12-01, "Agree on Mara"): the next-step prose leaves her evidence; a promise
// recorded before keeps its NextScheduledAction reading on file, and nothing reads it now.
const TRACKER_FIELDS = ['ImplementationPhase', 'Status', 'NextActionCycle'];
// resolved: a motion whose run is over, or one that lapsed off the floor (civicMotionStep_).
const TERMINAL_STATUS_RE = /^(failed|withdrawn|rejected|expired|cancell?ed|closed|completed|resolved)$/i;
// Which tracker change supports which status (code M1 review finding 2): the
// row must have moved since the promise, in the way the status claims.
//   kept    — ImplementationPhase moved (Status not terminal)
//   dropped — Status became terminal
//   changed — no tracker field (builder 2026-12-02, call 6: "changed" by a rescheduled date leaves her evidence);
//             she records changed on the office's own word (statement or answer), or on a ballot / motion fact.
//             A changed row already on file with NextActionCycle evidence still loads: loadRecord reads rows, it
//             does not re-validate them.
// kept: the work stage moved. Status is the legislative arc and advances on
// its own from the vote (code re-review finding 1), so it never shows a kept promise.
const STATUS_FIELDS = { kept: ['ImplementationPhase'], dropped: ['Status'], changed: [] };
const STATUSES = new Set(['kept', 'dropped', 'changed']);
const MIN_WORDS = 4;

const hash = s => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
function norm(text) {
  return String(text == null ? '' : text)
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ').trim();
}
const slugOf = agentDir => String(agentDir).replace(/^civic-(office|project)-/, '').replace(/-/g, '_');
function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return null; }
}
// A motion row's Ballots cell, read strictly: blank is no ballots yet; a cell that is not an office -> vote object
// is unreadable, never an empty roll (agy 2026-12-01 paperwork-feed #4).
function readBallotCell(cell) {
  const raw = String(cell == null ? '' : cell).trim();
  if (!raw) return { ok: true, ballots: {} };
  let o;
  try { o = JSON.parse(raw); } catch (e) { return { ok: false, fault: 'the Ballots cell is not JSON' }; }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return { ok: false, fault: 'the Ballots cell is not an office -> vote object' };
  return { ok: true, ballots: o };
}
// A whole Cycle number off a cell, or null when the cell holds none.
function cycleCell(v) {
  const t = norm(v);
  const n = Number(t);
  return t !== '' && Number.isInteger(n) ? n : null;
}
// A JSON file read with what failed, in the worker wake's plain words (pipeline.110 Task 11: a record that cannot be
// read is said as unreadable with its cause, never dropped).
function readJsonWhy(file) {
  try { return { j: JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch (e) { return { why: require('./workerWake').readFault(e) }; }
}

// pipeline.110 Task 11 — no calendar date is handed to her or asked of her. A weekday statement is named by its week
// (the record's own Cycle) and its number among that office's records of that week, in file-date order; the dated
// file name stays internal, so every stored key and label keeps its bytes.
const WEEKDAY_FILE_RE = /^(civic-[a-z0-9-]+)_(\d{4}-\d{2}-\d{2})\.json$/;
const WEEKDAY_LABEL_RE = /^(civic-[a-z0-9-]+)_(\d{4}-\d{2}-\d{2}) statement$/;
const weekdayDir = root => path.join(root, 'output', 'cron-civic', 'datawake');
// Returns { week, byOffice: Map<agentDir, [{agentDir, date, file, j|null, why|null, n, of, week}]>, fault|null }.
// A record goes to the week its own cycle says. A record that cannot be read (or carries no whole-number Cycle) is
// placed in the week when its date falls after the newest readable record of an earlier week and before the oldest
// readable record of a later week (a side with no such record is open), and is shown unreadable with its cause.
function weekdayIndex(root, week) {
  week = Number(week);
  const byOffice = new Map();
  let listed;
  try { listed = fs.readdirSync(weekdayDir(root)); } catch (e) {
    if (e.code === 'ENOENT') return { week, byOffice, fault: null };   // no weekday record yet is none on file
    return { week, byOffice, fault: require('./workerWake').readFault(e).replace(/^the file\b/, 'the folder') };
  }
  const recs = listed.map(f => { const m = f.match(WEEKDAY_FILE_RE); return m ? { agentDir: m[1], date: m[2], file: f } : null; })
    .filter(Boolean).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
  for (const r of recs) {
    const got = readJsonWhy(path.join(weekdayDir(root), r.file));
    r.j = got.why ? null : got.j;
    r.cycle = r.j && typeof r.j === 'object' ? cycleCell(r.j.cycle) : null;
    r.why = got.why || (r.cycle === null ? 'the record carries no Cycle' : null);
    if (r.why) r.j = null;
  }
  const readable = recs.filter(r => !r.why);
  const before = readable.filter(r => r.cycle < week).map(r => r.date).sort().pop() || null;
  const after = readable.filter(r => r.cycle > week).map(r => r.date).sort()[0] || null;
  const inWeek = recs.filter(r => (r.why ? (before === null || r.date > before) && (after === null || r.date < after) : r.cycle === week));
  for (const r of inWeek) {
    if (!byOffice.has(r.agentDir)) byOffice.set(r.agentDir, []);
    byOffice.get(r.agentDir).push({ agentDir: r.agentDir, date: r.date, file: r.file, j: r.j, why: r.why, week });
  }
  for (const list of byOffice.values()) list.forEach((e, i) => { e.n = i + 1; e.of = list.length; });
  return { week, byOffice, fault: null };
}

// How a stored promise source is shown to her: a weekday label as its week and number, any other label as written
// (a Sunday label holds no date). The stored label itself is never changed.
function shownSource(p, root, cache) {
  const label = String((p && p.source) || '');
  const m = label.match(WEEKDAY_LABEL_RE);
  if (!m) return label;
  const agentDir = m[1], date = m[2];
  const got = readJsonWhy(path.join(weekdayDir(root), agentDir + '_' + date + '.json'));
  if (got.why) return agentDir + ' weekday statement (its record is unreadable: ' + got.why + ')';
  const week = got.j && typeof got.j === 'object' ? cycleCell(got.j.cycle) : null;
  if (week === null) return agentDir + ' weekday statement (its record carries no Cycle)';
  let idx = cache && cache.get(week);
  if (!idx) { idx = weekdayIndex(root, week); if (cache) cache.set(week, idx); }
  if (idx.fault) return agentDir + ' weekday statement, C' + week + ' week (the weekday records could not be read: ' + idx.fault + ')';
  const e = (idx.byOffice.get(agentDir) || []).find(x => x.date === date);
  if (!e) return agentDir + ' weekday statement, C' + week + ' week (its place in that week could not be read)';
  return agentDir + ' weekday statement ' + e.n + ' of ' + e.of + ', C' + week + ' week';
}

function readJsonl(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  return text.split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
}

// ctx: { root, cycle (the directive Cycle), roster: Set<agentDir>, trackerRows, officeIds: Map<agentDir, officeId> (motion evidence) }
// Sources Mara may cite this run: the Cycle's Sunday statements, and the
// weekday statements of its office week (civicHallCycle.closeWeek: the week before
// it in the old order, the week just filed from civic.52's cutover).
function resolveSource(src, ctx) {
  if (!src || typeof src !== 'object') return { error: 'source missing' };
  const agentDir = String(src.office || '');
  if (!ctx.roster.has(agentDir)) return { error: 'office not on the roster: ' + agentDir };
  if (src.kind === 'sunday') {
    if (Number(src.cycle) !== Number(ctx.cycle)) return { error: 'Sunday source must be C' + ctx.cycle };
    const slug = slugOf(agentDir);
    let file = slug;
    if (slug === 'mayor') {
      if (src.statement !== 'open' && src.statement !== 'gavel') return { error: 'the mayor has two Sunday statements — statement must be "open" or "gavel"' };
      file = 'mayor_' + src.statement;
    } else if (src.statement) return { error: 'statement applies to the mayor only' };
    const j = readJson(path.join(ctx.root, 'output', 'civic-voice', file + '_c' + ctx.cycle + '.json'));
    if (!j) return { error: 'no Sunday statement on file for ' + agentDir + (src.statement ? ' (' + src.statement + ')' : '') };
    if (j.office !== file) return { error: 'Sunday file office "' + j.office + '" does not match ' + file };
    const i = Number(src.index);
    const st = Number.isInteger(i) && Array.isArray(j.statements) ? j.statements[i] : null;
    if (!st) return { error: 'no statement at index ' + src.index };
    if (!SUNDAY_FIELDS.has(src.field)) return { error: 'field must be quote, fullStatement or decision' };
    return { agentDir, text: st[src.field], initiative: st.initiative || null,
      key: ['sunday', ctx.cycle, file, i, src.field].join('|'), label: file + '_c' + ctx.cycle + ' statements[' + i + '].' + src.field };
  }
  if (src.kind === 'weekday') {
    // pipeline.110 Task 11: cited by week and number, as each weekday statement is headed; a date input lands here and is not repeated back
    const week = cycleCell(src.week), n = cycleCell(src.n);
    if (week === null || n === null || n < 1) return { error: 'weekday source needs week (the Cycle number of the week) and n (its statement number in that week)' };
    // civic.52: the office week this directive answers — the week before C<N> (old order) or the C<N> week just filed
    const officeWeek = require('./civicHallCycle').closeWeek(ctx.cycle);
    if (week !== officeWeek) return { error: 'weekday source must be from the C' + officeWeek + ' week' };
    const idx = ctx.weekdayIndex && ctx.weekdayIndex.week === week ? ctx.weekdayIndex : weekdayIndex(ctx.root, week);
    if (idx.fault) return { error: 'the weekday records could not be read: ' + idx.fault };
    const list = idx.byOffice.get(agentDir) || [];
    const e = list[n - 1];
    if (!e) return { error: 'no weekday statement ' + n + ' of the C' + week + ' week on file for ' + agentDir + ' (' + list.length + ' on file)' };
    if (e.why) return { error: 'weekday statement ' + n + ' of the C' + week + ' week for ' + agentDir + ' is unreadable: ' + e.why };
    const j = e.j;
    if (j.agentDir !== agentDir) return { error: 'weekday file agentDir does not match' };
    if (src.field && src.field !== 'statement') return { error: 'weekday field must be statement' };
    // the stored key and label keep the file's date, byte for byte (promiseId and every recorded row stay matched)
    return { agentDir, text: j.statement, initiative: null,
      key: ['weekday', e.date, agentDir, 'statement'].join('|'), label: agentDir + '_' + e.date + ' statement' };
  }
  return { error: 'source kind must be sunday or weekday' };
}

function resolveInitiative(value, trackerRows) {
  const v = norm(value).toLowerCase();
  if (!v) return null;
  const row = (trackerRows || []).find(r => String(r.InitiativeID || '').toLowerCase() === v || norm(r.Name).toLowerCase() === v);
  return row ? row.InitiativeID : null;
}

function quoteIn(said, text) {
  const q = norm(said);
  if (q.split(' ').filter(Boolean).length < MIN_WORDS) return 'quote must be at least ' + MIN_WORDS + ' words';
  if (typeof text !== 'string' || !norm(text).includes(q)) return 'quote is not in that statement';
  return null;
}

function validatePromise(input, ctx) {
  const src = resolveSource(input && input.source, ctx);
  if (src.error) return { ok: false, why: src.error };
  const bad = quoteIn(input.said, src.text);
  if (bad) return { ok: false, why: bad };
  const said = norm(input.said);
  const promiseId = 'P-' + hash([src.agentDir, src.key, said].join('|'));
  const initiativeId = resolveInitiative(src.initiative, ctx.trackerRows);
  const row = initiativeId ? (ctx.trackerRows || []).find(r => r.InitiativeID === initiativeId) : null;
  const trackerAtPromise = row ? Object.fromEntries(TRACKER_FIELDS.map(f => [f, norm(row[f])])) : null;
  return { ok: true, row: { kind: 'promise', eventId: promiseId, promiseId, office: src.agentDir, cycle: Number(ctx.cycle),
    said, source: src.label, initiativeId, trackerAtPromise, note: norm(input.note) || null } };
}

// Is a statement this run can cite later than the promise? (builder 2026-12-02, call 5 — a promise tied to no
// initiative.) A run at Cycle N cites the Sunday C<N> statements and the weekday statements of the C<N-1> week
// (resolveSource). A weekday record carries the Cycle current when it was written (runDatawake's detectCycle), so the
// C<W> week is the weekdays after the C<W> Sunday close and its directive, before the C<W+1> Sunday. A promise of
// Cycle P was recorded in the C<P> directive, from the C<P> Sunday or the C<P-1> week. So a Sunday C<N> statement is
// later when N > P, and a weekday statement of the C<N-1> week is later when N-1 >= P: for both kinds, N > P.
// A re-run at the promise's own Cycle cites nothing later than it.
function laterThanPromise(p, ctx) {
  return Number(ctx.cycle) > Number(p.cycle);
}

// Status evidence must be tied to the promise (re-review finding 3):
//  tracker   — the promise's initiative, a tracker field quoted exactly
//  statement — a later statement of the same office on the same initiative; for a promise tied to no initiative
//              (builder 2026-12-02, call 5), a later statement of the same office, quoted
//  answer    — the office's answer to the directive block that carried it
// Statement and answer closes are Mara's reading of the office's own words:
// she quotes the words she relies on, and the row is marked basis
// 'office-word' (code re-review finding 1).
function validateStatus(input, ctx, record) {
  const p = record.promises.get(input && input.promiseId);
  if (!p) return { ok: false, why: 'unknown promiseId' };
  if (!record.openIds.has(p.promiseId)) return { ok: false, why: 'promise already closed' };
  if (!STATUSES.has(input.status)) return { ok: false, why: 'status must be kept, dropped or changed' };
  const ev = input.evidence || {};
  let evidence;
  if (ev.type === 'tracker') {
    if (!p.initiativeId) return { ok: false, why: 'promise has no initiative — tracker evidence cannot speak to it' };
    if (ev.initiativeId !== p.initiativeId) return { ok: false, why: 'tracker evidence is for another initiative' };
    if (!STATUS_FIELDS[input.status].length) return { ok: false, why: input.status + ' is recorded on the office\'s own word (a statement or its answer) or on a ballot or motion fact — no tracker field shows it' };
    if (!STATUS_FIELDS[input.status].includes(ev.field)) return { ok: false, why: input.status + ' needs ' + STATUS_FIELDS[input.status].join(' or ') + ' evidence' };
    const row = (ctx.trackerRows || []).find(r => r.InitiativeID === ev.initiativeId);
    if (!row || norm(row[ev.field]) !== norm(ev.value) || !norm(ev.value)) return { ok: false, why: 'tracker value does not match the live row' };
    const before = p.trackerAtPromise ? p.trackerAtPromise[ev.field] : undefined;
    if (before === undefined) return { ok: false, why: 'no tracker reading from when the promise was made' };
    if (norm(ev.value) === before) return { ok: false, why: 'the tracker has not moved since the promise' };
    const terminal = TERMINAL_STATUS_RE.test(norm(row.Status));
    if (input.status === 'dropped' && !terminal) return { ok: false, why: 'dropped needs a terminal Status' };
    if (input.status === 'kept' && terminal) return { ok: false, why: 'a terminal Status is not a kept promise' };
    evidence = { type: 'tracker', initiativeId: ev.initiativeId, field: ev.field, before, value: norm(ev.value), basis: 'tracker' };
  } else if (ev.type === 'statement') {
    const src = resolveSource(ev.source, ctx);
    if (src.error) return { ok: false, why: src.error };
    if (src.agentDir !== p.office) return { ok: false, why: 'evidence statement is from another office' };
    if (p.initiativeId) {
      if (src.key.startsWith('sunday') && Number(ctx.cycle) <= p.cycle) return { ok: false, why: 'evidence must be later than the promise' };
      if (resolveInitiative(src.initiative, ctx.trackerRows) !== p.initiativeId) return { ok: false, why: 'evidence statement is about another initiative' };
    } else if (!laterThanPromise(p, ctx)) return { ok: false, why: 'evidence must be later than the promise' };
    const bad = quoteIn(ev.quote, src.text);
    if (bad) return { ok: false, why: bad };
    evidence = { type: 'statement', source: src.label, quote: norm(ev.quote), basis: 'office-word' };
  } else if (ev.type === 'answer') {
    const m = String(ev.confrontationId || '').match(/^CONF-(\d+)-(.+)$/);
    if (!m || m[2] !== p.office) return { ok: false, why: 'answer must be bound to a question to this office' };
    const auto = path.join(ctx.root, 'output', 'mara-directives', 'mara_directive_c' + m[1] + '_AUTO.txt');
    let text = '';
    try { text = fs.readFileSync(auto, 'utf8'); } catch (e) { return { ok: false, why: 'no directive C' + m[1] }; }
    if (!maraDirective.blocksFor(text, p.office).some(b => maraDirective.promiseIdsIn(b).includes(p.promiseId))) {
      return { ok: false, why: 'that question did not carry this promise' };
    }
    const reply = (ctx.answers || []).find(a => a.confrontationId === ev.confrontationId && a.agentDir === p.office);
    if (!reply) return { ok: false, why: 'the office has not answered that question' };
    // A deferral ("not known yet") closes nothing — the promise stays open.
    if (reply.kind === 'deferral') return { ok: false, why: 'the office deferred — the promise stays open' };
    const badQuote = quoteIn(ev.quote, reply.text);
    if (badQuote) return { ok: false, why: 'quote the words of the reply you rely on — ' + badQuote };
    evidence = { type: 'answer', confrontationId: ev.confrontationId, quote: norm(ev.quote), text: norm(reply.text), basis: 'office-word' };
  } else if (ev.type === 'ballot' || ev.type === 'motion') {
    // A motion's own record (agy 2026-12-01 paperwork-feed #4): the fact is checked, the status is hers. Valid on a
    // row whose Status is terminal — a ballot cast as said on a motion that failed is still the ballot cast.
    const officeId = ctx.officeIds && ctx.officeIds.get(p.office);
    if (!officeId) return { ok: false, why: 'the promising office has no office id on the map — motion evidence cannot speak to it' };
    const id = norm(ev.initiativeId);
    const row = id ? (ctx.trackerRows || []).find(r => norm(r.InitiativeID) === id) : null;
    if (!row) return { ok: false, why: 'no tracker row ' + (id || '(none named)') };
    const proposed = cycleCell(row.ProposedCycle);
    if (ev.type === 'ballot') {
      if (p.initiativeId) {
        if (row.InitiativeID !== p.initiativeId) return { ok: false, why: 'ballot evidence is for another initiative' };
        // agy 2026-12-01 mara-floor #3: a ballot cast before the promise is not the promise's ballot
        const voted = cycleCell(row.VoteCycle);
        if (voted === null) return { ok: false, why: 'the row\'s VoteCycle is unreadable — it cannot show the ballot came after the promise' };
        // civic.55 (agy 12-17 F1): the override vote on the Mayor's veto is a ballot too; a vote before the promise is
        // not its ballot, an override dated on or after it is
        const ovcEarly = cycleCell(row.OverrideVoteCycle);
        if (voted < p.cycle && !(norm(row.OverrideBallots) && ovcEarly !== null && ovcEarly >= p.cycle)) return { ok: false, why: 'that vote was in C' + voted + ', before the promise (C' + p.cycle + ')' };
      } else {
        if (proposed === null) return { ok: false, why: 'the row\'s ProposedCycle is unreadable — it cannot show the motion came after the promise' };
        if (proposed < p.cycle) return { ok: false, why: 'that motion was proposed in C' + proposed + ', before the promise (C' + p.cycle + ')' };
      }
      // civic.55 (agy 12-17 F1): the ballots cast on or after the promise — the vote (unless it came before a linked
      // promise) and the override vote on the Mayor's veto (when dated on or after it); the evidence matches either
      const ovc = cycleCell(row.OverrideVoteCycle);
      const sets = [];
      if (!p.initiativeId || cycleCell(row.VoteCycle) >= p.cycle) sets.push({ cell: row.Ballots, col: 'Ballots', override: false });
      if (norm(row.OverrideBallots) && ovc !== null && ovc >= p.cycle) sets.push({ cell: row.OverrideBallots, col: 'OverrideBallots', override: true });
      let cast = '', hit = null, fault = null;
      for (const set of sets) {
        const b = readBallotCell(set.cell);
        if (!b.ok) { fault = fault || 'the row\'s ' + set.col + ' are unreadable: ' + b.fault; continue; }
        const c = norm(b.ballots[officeId]).toUpperCase();
        if (c && !cast) cast = c;
        if (c && c === norm(ev.value).toUpperCase()) { hit = set; cast = c; break; }
      }
      if (!hit && fault) return { ok: false, why: fault };
      if (!cast) return { ok: false, why: 'the office has no ballot on ' + row.InitiativeID };
      if (!hit) return { ok: false, why: 'the office\'s ballot on ' + row.InitiativeID + ' is ' + cast + ', not ' + (norm(ev.value) || 'blank') };
      evidence = Object.assign({ type: 'ballot', initiativeId: row.InitiativeID, office: officeId, value: cast, basis: 'tracker' }, hit.override ? { override: true } : {});
    } else {
      if (norm(row.Type).toLowerCase() !== 'motion') return { ok: false, why: row.InitiativeID + ' is not a motion' };   // agy 2026-12-01 mara-floor #3
      if (norm(row.ProposingOffice) !== officeId) return { ok: false, why: 'that motion was brought by another office' };
      if (proposed === null) return { ok: false, why: 'the row\'s ProposedCycle is unreadable — it cannot show the motion came after the promise' };
      if (proposed < p.cycle) return { ok: false, why: 'that motion was brought in C' + proposed + ', before the promise (C' + p.cycle + ')' };
      evidence = { type: 'motion', initiativeId: row.InitiativeID, proposingOffice: officeId, proposedCycle: proposed, basis: 'tracker' };
    }
  } else return { ok: false, why: 'evidence type must be tracker, statement, answer, ballot or motion' };
  const eventId = 'S-' + hash([p.promiseId, ctx.cycle, input.status, JSON.stringify(evidence)].join('|'));
  return { ok: true, row: { kind: 'status', eventId, promiseId: p.promiseId, cycle: Number(ctx.cycle), status: input.status, evidence, note: norm(input.note) || null } };
}

// opts.beforeCycle (a trial at Cycle N — pipeline.110 Task 11): only rows of an earlier Cycle are read, so a trial
// works from the record as it stood before its own week; a row whose Cycle cannot be read is left out too. leftOut
// counts what was left out. Without opts the whole file is read, as always.
function loadRecord(root, opts) {
  let rows = readJsonl(path.join(root, REL));
  let leftOut = null;
  if (opts && opts.beforeCycle != null) {
    const before = Number(opts.beforeCycle);
    const kept = rows.filter(r => { const c = r ? cycleCell(r.cycle) : null; return c !== null && c < before; });
    leftOut = rows.length - kept.length;
    rows = kept;
  }
  const promises = new Map(), closed = new Set(), eventIds = new Set();
  for (const r of rows) {
    eventIds.add(r.eventId);
    if (r.kind === 'promise' && !promises.has(r.promiseId)) promises.set(r.promiseId, r);
    if (r.kind === 'status') closed.add(r.promiseId);
  }
  const openIds = new Set([...promises.keys()].filter(id => !closed.has(id)));
  const out = { rows, promises, openIds, eventIds, open: [...openIds].map(id => promises.get(id)) };
  if (leftOut !== null) out.leftOut = leftOut;
  return out;
}

// Append rows whose eventId is not already in the file. Returns what landed.
function appendRows(root, rows) {
  const file = path.join(root, REL);
  const have = loadRecord(root).eventIds;
  const fresh = rows.filter(r => r && r.eventId && !have.has(r.eventId));
  if (fresh.length) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.appendFileSync(file, fresh.map(r => JSON.stringify(r)).join('\n') + '\n');
  }
  return { written: fresh.map(r => r.eventId), skipped: rows.filter(r => !fresh.includes(r)).map(r => r && r.eventId) };
}

module.exports = { REL, norm, resolveSource, laterThanPromise, STATUS_FIELDS, weekdayIndex, shownSource, resolveInitiative, validatePromise, validateStatus, loadRecord, appendRows, slugOf, readBallotCell, cycleCell, TERMINAL_STATUS_RE };
