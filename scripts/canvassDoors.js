'use strict';
/**
 * scripts/canvassDoors.js — a council seat's door-knock (pipeline.110 Task 11, cut 2).
 * Plan: docs/plans/2026-11-10-role-citizens-wake-as-themselves.md §Task 11 — canvass kept and made real (builder
 * 2026-12-01: "yes you can build the canvass as a door knock"), built to agy's seven (output/antigravity/
 * 2026-12-01-review-canvass-door-knock.md).
 *
 * The councilmember names residents of one neighborhood of her district, or knocks on doors: up to three adults who
 * live there answer, each as themselves, through the citizen-voice interview the press uses (scripts/citizenVoice.js
 * voiceOne → wakeForInterview: their dials, their life, their page memory, their hood), told who is at the door and her
 * question in her words. Their words come back to her as they said them.
 *
 * Nothing is written while she is awake: the doors are voiced with record off and their answers staged. Each answer
 * becomes the resident's own — a page doc and one Reflection_Intake row under CANVASS — only after her wake lands
 * (commitDoors), never under --no-write. One CANVASS row per resident per Cycle.
 *
 * Who answers (agy canvass #3): an adult (18+ by BirthYear, the sim's year for the Cycle), not deceased / archived /
 * moved / traded, with dials, a name and a neighborhood, living in that hood (child areas folded to it), not the seat
 * herself, not in hospital care, not held in custody, not already knocked this Cycle. The draw is a seed of the wake
 * (Cycle, office, date, hood), never a pick by code for a reason. A hood short of three knocks what it has.
 *
 * Every read goes through `deps` for tests.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');

const DOORS = 3;
const DOOR_TIMEOUT_MS = 90000;    // one door's model call, retries included; a hung door cannot hold the civic run (agy canvass #6)
const DOOR_DEADLINE_MS = 150000;  // one door whole — its reads, its page memory and its call: past it the door is not reached
const LABEL = 'CANVASS';
const GONE_RE = /deceased|archived|moved|traded/i;
const CUSTODY_RE = /^(pending|held)$/i;   // beatSliceKit.js CUSTODY_STATES — a case that still holds someone

const s = (v) => String(v == null ? '' : v).trim();
const low = (v) => s(v).toLowerCase();
const blank = (v) => s(v) === '';
const simYear = (cycle) => require('../lib/citizenDerivation').simYearFromCycle(cycle);   // the engine's calendar (2042 = C105–C156)

function readJsonl(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); }
  catch (e) { throw new Error(e && e.code === 'ENOENT' ? 'the file is missing' : 'the file could not be opened'); }
  const out = [];
  let torn = 0;
  for (const l of text.split('\n')) { if (!l.trim()) continue; try { out.push(JSON.parse(l)); } catch (e) { torn++; } }
  if (torn && !out.length) throw new Error('the file is damaged');
  return out;
}
function defaults(deps) {
  const d = deps || {};
  const root = d.root || ROOT;
  const beat = (tab) => () => readJsonl(path.join(root, 'output', 'beats', tab + '.jsonl'));
  return {
    root,
    ledgerRows: d.ledgerRows ? () => d.ledgerRows : () => readJsonl(path.join(root, 'output', 'simulation_ledger_snapshot.jsonl')).filter((r) => r && r.POPID),
    hospitalRows: d.hospitalRows ? () => d.hospitalRows : beat('Hospital_Ledger'),
    judicialRows: d.judicialRows ? () => d.judicialRows : beat('Judicial_Ledger'),
    voice: d.voice || null,           // { buildPool, voiceOne, withReadMemo, clearRunCache, recordSaid } — citizenVoice + wakePerception
    intakeRows: d.intakeRows || null, // async () => Reflection_Intake as objects, read fresh at commit
  };
}
function voiceKit(d) {
  if (d.voice) return d.voice;
  const cv = require('./citizenVoice');
  return { buildPool: require('../lib/wakePerception').buildPool, voiceOne: cv.voiceOne, withReadMemo: cv.withReadMemo, clearRunCache: cv.clearRunCache, recordSaid: cv.recordSaid };
}

// Who is out: in hospital care (not discharged, no outcome) or held in custody. A record that cannot be read throws —
// a resident is never knocked on as if at home when the record that says where they are is unreadable.
function awayFromHome(d) {
  const away = new Set();
  let hosp, jud;
  try { hosp = d.hospitalRows(); } catch (e) { throw new Error('the hospital record could not be read (' + e.message + ')'); }
  try { jud = d.judicialRows(); } catch (e) { throw new Error('the court record could not be read (' + e.message + ')'); }
  for (const r of hosp) if (blank(r.DischargeCycle) && blank(r.Outcome) && s(r.POPID)) away.add(s(r.POPID).toUpperCase());
  for (const r of jud) if (CUSTODY_RE.test(s(r.StatusNow)) && s(r.POPID)) away.add(s(r.POPID).toUpperCase());
  return away;
}

// Every resident the councilmember could find at home in `hood` this Cycle, by POPID order. c2p: child area -> hood
// (lowercased keys, as buildCivicOfficeSlice.childToParentFromAudit); null = the map could not be read -> throws.
function residentsAtHome({ hood, cycle, ledger, c2p, away, seatPop, knocked }) {
  if (!c2p) throw new Error('the neighborhood map could not be read, so a resident of a child area cannot be placed');
  const fold = (h) => { const k = low(h); return (Object.prototype.hasOwnProperty.call(c2p, k) && c2p[k]) || s(h); };
  const year = simYear(cycle);
  return ledger.filter((r) => {
    const pop = s(r.POPID).toUpperCase(), born = Number(r.BirthYear);
    return pop && pop !== s(seatPop).toUpperCase() && !GONE_RE.test(s(r.Status)) && !blank(r.DialState) && !blank(r.Name) &&
      !blank(r.Neighborhood) && low(fold(r.Neighborhood)) === low(hood) && !blank(r.BirthYear) && isFinite(born) && year - born >= 18 &&
      !away.has(pop) && !knocked.has(pop);
  }).sort((a, b) => s(a.POPID).localeCompare(s(b.POPID)));
}
// The draw: each resident's place is a hash of the wake's seed and their POPID. The same wake draws the same doors.
function drawDoors(residents, seed, n) {
  const key = (r) => crypto.createHash('sha1').update(seed + '|' + s(r.POPID).toUpperCase()).digest('hex');
  return residents.map((r) => [key(r), r]).sort((a, b) => a[0].localeCompare(b[0])).slice(0, n == null ? DOORS : n).map((x) => x[1]);
}
// The doors she named: by POPID or by name (case and spacing aside). A name that matches no resident at home is
// "could not be reached" — never why (a draw rule is not hers to see) — and the other doors go on.
// One door per resident: a second name for someone already on the list is dropped (agy 2026-12-03 cut-2 #1 — the same
// resident twice was voiced twice in parallel). Two residents of one name: the first by POPID; she can name the POPID.
function namedDoors(people, residents) {
  const want = (people || []).map(s).filter(Boolean);
  const norm = (v) => low(v).replace(/\s+/g, ' ');
  const plan = [], seen = new Set();
  for (const w of want) {
    if (plan.length >= DOORS) break;
    const hit = residents.find((r) => s(r.POPID).toUpperCase() === w.toUpperCase() || norm(r.Name) === norm(w));
    if (hit && seen.has(s(hit.POPID).toUpperCase())) continue;
    if (hit) seen.add(s(hit.POPID).toUpperCase());
    else if (seen.has('?' + norm(w))) continue;
    else seen.add('?' + norm(w));
    plan.push(hit ? { resident: hit } : { asked: w });
  }
  return plan;
}

// Knock. o: { office, cycle, date, hood, ask, people?, c2p, knocked (Set of POPIDs), line (who is at the door), deps? }
// -> { doors: [{ popid, name, answer } | { name, reached: false }], none?: string }. Writes nothing.
async function knockDoors(o) {
  const d = defaults(o.deps);
  const v = voiceKit(d);
  let ledger;
  try { ledger = d.ledgerRows(); } catch (e) { throw new Error('the citizen ledger could not be read (' + e.message + ')'); }
  const away = awayFromHome(d);
  const residents = residentsAtHome({ hood: o.hood, cycle: o.cycle, ledger, c2p: o.c2p, away, seatPop: o.office.popid, knocked: o.knocked || new Set() });
  const plan = (o.people && o.people.length) ? namedDoors(o.people, residents)
    : drawDoors(residents, [o.cycle, o.office.officeId, o.date, low(o.hood)].join('|')).map((r) => ({ resident: r }));
  if (!plan.length) return { doors: [], none: 'No adult resident of ' + o.hood + ' could be reached at home this week.' };
  return v.withReadMemo(async () => {
    v.clearRunCache();
    const pool = await v.buildPool({ shapedMin: 0, lifeMinChars: 0 });
    const doors = await Promise.all(plan.map(async (p) => {
      if (!p.resident) return { name: p.asked, reached: false };
      const popid = s(p.resident.POPID).toUpperCase(), name = s(p.resident.Name);
      let timer;
      try {
        const late = new Promise((_, no) => { timer = setTimeout(() => no(new Error('no answer within ' + (o.deadlineMs || DOOR_DEADLINE_MS) / 1000 + ' s')), o.deadlineMs || DOOR_DEADLINE_MS); });
        const r = await Promise.race([late, v.voiceOne(pool, popid, o.ask, { cycle: o.cycle, record: false, dry: false, interviewMode: true,
          ownWake: { question: o.ask, door: o.line }, daypart: LABEL, timeoutMs: DOOR_TIMEOUT_MS })]);
        const answer = s(r.spoken != null ? r.spoken : r.text);
        if (!answer || r.abstain) return { popid, name, reached: false };
        return { popid, name, answer, entry: pool.find((c) => c.popId === popid), bondPairs: r.bondPairs || [], model: r.model || null };   // infrastructure.21 D11: the answering model to the page
      } catch (e) {
        return { popid, name, reached: false, fault: e.message };
      } finally { clearTimeout(timer); }
    }));
    return { doors };
  });
}
// What she hears: each answer word for word with who said it; a door nobody answered said as that.
function doorsText(hood, k) {
  if (k.none) return k.none;
  return 'At the doors in ' + hood + ':\n' + k.doors.map((x) => x.answer ? x.name + ' (' + x.popid + '): ' + x.answer : x.name + ': could not be reached').join('\n\n');
}

// After her wake lands: each answer becomes the resident's own, under CANVASS. One row per resident per Cycle: a
// resident who already has a CANVASS row this Cycle is skipped (a rerun of the wake, agy canvass #2). The Reflection_Intake
// read is fresh (no memo). o: { cycle, ask, deps?, log? } -> [{ popid, recorded, skipped?, error? }]
async function commitDoors(knocks, o) {
  const d = defaults(o.deps);
  const v = voiceKit(d);
  const say = o.log || (() => {});
  const heard = [];
  for (const k of knocks || []) for (const x of k.doors || []) if (x.answer && x.entry) heard.push({ x, ask: k.ask });
  if (!heard.length) return [];
  let rows;
  try { rows = await (d.intakeRows || (() => require('../lib/sheets').getSheetAsObjects('Reflection_Intake')))(); }
  catch (e) { say('canvass: Reflection_Intake could not be read, no door answer recorded (' + e.message + ')'); return heard.map(({ x }) => ({ popid: x.popid, recorded: false, error: 'Reflection_Intake unreadable' })); }
  const already = new Set(rows.filter((r) => s(r.Daypart).toUpperCase() === LABEL && Number(r.Cycle) === Number(o.cycle)).map((r) => s(r.POPID).toUpperCase()));
  const out = [];
  for (const { x, ask } of heard) {
    if (already.has(x.popid)) { out.push({ popid: x.popid, recorded: false, skipped: 'already has a CANVASS row this Cycle' }); continue; }
    try {
      await v.recordSaid(x.entry, { spoken: x.answer }, { ask, cycle: o.cycle, daypart: LABEL, bondPairs: x.bondPairs, model: x.model });
      already.add(x.popid);
      out.push({ popid: x.popid, recorded: true });
    } catch (e) { out.push({ popid: x.popid, recorded: false, error: e.message }); say('canvass: ' + x.popid + ' not recorded: ' + e.message); }
  }
  return out;
}
// Residents already knocked this Cycle, off the week's move ledger (each canvass move's answered POPIDs).
function knockedThisCycle(moveLedger, cycle) {
  const k = new Set();
  for (const m of (moveLedger && moveLedger.values ? moveLedger.values() : [])) {
    if (m && m.type === 'canvass' && Number(m.cycle) === Number(cycle) && m.status !== 'rejected') ((m.payload && m.payload.answered) || []).forEach((p) => k.add(s(p).toUpperCase()));
  }
  return k;
}

module.exports = { DOORS, DOOR_TIMEOUT_MS, DOOR_DEADLINE_MS, LABEL, simYear, awayFromHome, residentsAtHome, drawDoors, namedDoors, knockDoors, doorsText, commitDoors, knockedThisCycle };
