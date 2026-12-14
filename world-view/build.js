// Read-only: turns last week's beat dump into one self-contained page. Writes nothing to the project.
// node world-view/build.js [dest]      WX=rain|fog|overcast overrides the week's weather for a look-test.
//                                      SCALE=-5..5 puts every street at that notch of the direction scale for a look-test.
const fs = require('fs');
const path = require('path');
const { isJobDaypart } = require('../lib/jobStatementRows');
// BEATS=<dir> reads another dump (a look-test against a sandbox week); the default is the week's own.
const BEATS = (process.env.BEATS ? path.resolve(process.env.BEATS) : path.join(__dirname, '..', 'output', 'beats')) + path.sep;
const rd = f => fs.readFileSync(BEATS + f + '.jsonl', 'utf8').trim().split('\n').filter(Boolean).map(l => JSON.parse(l));

const meta = JSON.parse(fs.readFileSync(BEATS + 'meta.json', 'utf8'));
const CYCLE = String(meta.cycle);

// Which line leads a card (builder 2026-12-10: "Big life events first" — a wedding, move, birth, injury, hospital
// stay or arrest leads; an ordinary day only when the week had none; then, asked which others lead: "Divorce,
// Death, Becoming an owner"; two in one week: "Family first" — birth and death, wedding and divorce, hospital,
// arrest, injury, a move, then work). The lowest rank leads; a tie keeps the log's order. Read off the tag the
// engine wrote: an arrest is the chaos car's own outcome (chaosOutcome:arrested), a chaos injury is a Health line
// from the ambulance car (utilities/chaosCarsConfig.js: its Health outcome is minor_injury; Critical and
// Hospitalized are its emergency and its accident). A layoff does not lead (not picked).
// A ledger bookkeeping line (the same prefixes scripts/cron-saturday-run.js LIVED_BOOKKEEPING holds) is on the
// person's page and never leads their card.
const BOOKKEEPING = /^(Updated to Tier|Added to Simulation_Ledger|Emerged into Tier|Intake at Tier|Promoted to Tier)/i;
function kindOf(tag, text) {
  const g = String(tag || ''), t = g.split('|')[0];
  if (BOOKKEEPING.test(String(text || ''))) return ['p', 9];
  if (t === 'Birth') return ['t', -9];
  if (t === 'Death') return ['h', -9];
  if (t === 'Wedding') return ['t', -8];
  if (t === 'Divorce') return ['h', -8];
  if (t === 'Hospitalized' || t === 'Critical') return ['h', -7];
  if (/\|chaosOutcome:arrested(\||$)/.test(g)) return ['h', -6];
  // engine.404: a small ambulance call's line now carries Care-Visit (it was Health); it leads the card as it did.
  // A walk-in small visit (Care-Visit|care_visit|…) is an everyday line and leads nothing, like a cold.
  if (t === 'Sports-Injured' || ((t === 'Health' || t === 'Care-Visit') && /\|chaos_cars\|/.test(g))) return ['h', -5];
  // engine.398: a victim of one of the week's crimes is a hard line — hurt (violent) leads as a small ambulance call does;
  // robbed (property) or a rough night (disorder) at Friction's place
  if (/\|crime_victim\|/.test(g)) return /\|crime_victim\|violent(\||$)/.test(g) ? ['h', -5] : ['h', 3];
  if (/^(Relocation|Sports-Moved)/.test(t)) return ['v', -4];
  // a retiree's everyday line (PostCareer-<dial>-Up|Down-<size>, the retirement pools) is an ordinary day, not the
  // turning point; the retirement itself and the post-career events (PostCareer-Travel …) are
  if (/^PostCareer-[A-Za-z]+-(Up|Down)-[A-Z]$/.test(t)) return /-Down-/.test(t) ? ['h', 6] : ['p', 6];
  if (/^(Retirement|Promotion|Graduation|PostCareer|Career-Hired|Business-Owner)/.test(t)) return ['m', 0];
  if (/^QoL/.test(t)) return /-Down-/.test(t) ? ['h', 6] : ['p', 6];
  if (/^(Household|Relationship|Alliance)/.test(t)) return ['t', 2];
  if (/^(Strain|Friction|Stumble|Rivalry|BoundaryCompromised|Recovering)/.test(t)) return ['h', 3];   // Stumble: the pressure family's first-breach state, beside Friction and Strain
  // the legend's colors for the tags the engine writes most: a tie made or kept and a family line are "family and
  // ties"; a tie gone quiet or a falling-out is "a hard week". Color only: they lead no sooner than before.
  if (t === 'Bond' || t === 'ConnectionMaintained' || /-Family-Up-[A-Z]$/.test(t)) return ['t', 6];
  if (t === 'ConnectionWithdrawn' || t === 'TrustGuarded') return ['h', 6];
  // infrastructure.22 K5: a bad week's own lines — a Setback (a ticket, a mail theft, a lost package: composure -5), a layoff
  // (Career-Layoff, composure -5 and drive -2, the dial map's "Setback with a drive cost"), a settled casino loss
  // (Casino-Loss-S|M|L), a venture closed (RoutineRetrenched) — take the hard color and lead nothing: rank 6, the rank a
  // layoff and a ticket already had ("A layoff does not lead"; scripts/worldViewCardLead.test.js pins Setback at 6).
  if (t === 'Setback' || t === 'Career-Layoff' || t === 'RoutineRetrenched' || /^Casino-Loss-[SML]$/.test(t)) return ['h', 6];
  // infrastructure.22 (owner 2026-12-13, "Yes"): a citizen's own crime (Transgression-Petty|Serious|Grave, the conduct engine's
  // tags) takes the hard color too; colour only — rank 6, so it leads no sooner than before (an arrest already leads at -6).
  if (/^Transgression-(Petty|Serious|Grave)$/.test(t)) return ['h', 6];
  // infrastructure.22: these two families keep their rank, but a graded -Down- line in them (Media-Composure-Down-S,
  // Work-Drive-Down-S) lowered the citizen's dial: it takes the hard color at the family's own rank, as PostCareer and QoL do.
  if (/^(Work|Faith|Education|Cultural|Community|BoundaryKept|Maneuver)/.test(t)) return /-Down-[A-Z]$/.test(t) ? ['h', 4] : ['p', 4];
  if (/^(Advancement|Media|Undocked-Audience|Reputation|Business-Gain)/.test(t)) return /-Down-[A-Z]$/.test(t) ? ['h', 9] : ['p', 9];
  if (/^Sports/.test(t)) return ['s', 5];
  if (/-Down-/.test(t)) return ['h', 6];
  return ['p', 6];
}

if (!(Number(CYCLE) > 0)) { throw new Error('world-view: output/beats/meta.json has no valid cycle'); }
// A `Question` line is words put to one citizen, private to them (engine.338: applyGameNightMoments.js writes the
// question as the line) — it is not something they did, and is on no card, page, room or count here.
const isEvent = r => String(r.Cycle) === CYCLE && r.EventText && !/^(CareerState|Question(\||$))/.test(r.EventTag || '');
// A line under someone who left the city in an earlier cycle (engine.379: a press note logged to an archived citizen's
// record — Carmen Mesa, C120) is on their record, not in this week's city: not on the page, here and in the check.
const awayBefore = (() => {
  try {
    const dir = path.join(__dirname, '..', 'output');
    const onLedger = new Set(fs.readFileSync(path.join(dir, 'simulation_ledger_snapshot.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).POPID));
    const out = new Set();
    fs.readFileSync(path.join(dir, 'citizen_archive_snapshot.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
      .forEach(o => { const x = String(o.ExitCycle == null ? '' : o.ExitCycle).trim(); if (/^\d+$/.test(x) && Number(x) < Number(CYCLE) && o.POPID && !onLedger.has(o.POPID)) out.add(o.POPID); });
    return out;
  } catch (e) { return new Set(); }
})();
const lifeAll = rd('LifeHistory_Log').filter(isEvent).filter(r => !awayBefore.has(r.POPID));
const life = lifeAll.filter(r => r.Neighborhood);
const biz = rd('Business_Ledger');
const demo = rd('Neighborhood_Demographics');
const weather = rd('Cycle_Weather').filter(r => String(r.CycleID) === CYCLE)[0] || {};

// The part of the day the engine gave a line (EventTag when:morning|afternoon|evening, engine.356 A4), the place
// it names by id (the PlaceId cell, else the line's first place:<id> tag) and the person (WithPopId, else
// contactPopId:). A line with no when: tag has no part and is not on the day. Nothing is worked out here.
const DAY_PARTS = ['morning', 'afternoon', 'evening'];
// momentOf: the same three reads for any line, timed or not (w = -1 when the line has no when: tag).
function momentOf(r) {
  const tags = String(r.EventTag || '').split('|'), tag = pre => { const t = tags.find(x => x.indexOf(pre) === 0); return t ? t.slice(pre.length).trim() : ''; };
  const tagPlace = tags.filter(x => x.indexOf('place:') === 0).map(x => x.slice(6).trim()).find(x => x && !/^(employer|their-home|congregation)$/.test(x)) || '';
  // bc: the engine's bond:called — the tie itself called for this moment (engine.356); wk: its with:<kind>
  return { bc: tags.indexOf('bond:called') >= 0, wk: tag('with:'), sh: tags.indexOf('shared:both') >= 0, w: DAY_PARTS.indexOf(tag('when:')), pl: String(r.PlaceId || '').trim() || tagPlace, wi: String(r.WithPopId || '').trim() || tag('contactPopId:') };
}
// Two people, one moment (on by default since 2026-12-13; PAIR=0 leaves it out). A moment the engine wrote on both records
// (shared:both, each row naming the other by WithPopId) that names no place and whose tags put it on the pavement:
// act:game with no at:<kind> (at:school, at:field ... is a place of that kind, not the street) and not a fandom line
// (dial:fandom: the engine's "took ... to the game", at a game). The pair is worked out per street in the hood loop
// (pairsFor). ps = the line is such a moment; ix = its place in the log (the engine's order).
const PAIR = process.env.PAIR !== '0'; // on by default (yes 2026-12-13, from its still: the played-catch pairs only, by the rule below); PAIR=0 builds the page without it
const pairIx = PAIR ? new Map(lifeAll.map((r, i) => [r, i])) : null;
const onPavement = r => { const t = String(r.EventTag || '').split('|'); return t.indexOf('act:game') >= 0 && !t.some(x => x.indexOf('at:') === 0) && !t.some(x => x.indexOf('dial:fandom') === 0); };
function dayOf(r) { const m = momentOf(r); if (m.w < 0) return null; if (PAIR && m.sh && m.wi && !m.pl && onPavement(r)) { m.ps = 1; m.ix = pairIx.get(r); } return m; }
const ledgerEarly = new Map(fs.readFileSync(path.join(__dirname, '..', 'output', 'simulation_ledger_snapshot.jsonl'), 'utf8').trim().split('\n').filter(Boolean).map(l => { const o = JSON.parse(l); return [o.POPID, o]; }));
// Someone who left the ledger in this cycle's fire (died, traded away): the engine moved their row to Citizen_Archive
// with ExitCycle = this cycle, and the ledger snapshot (dumped after the fire) no longer has them — while this
// week's lines, the printed pieces and the death notice still name them. Who they were is read off that row
// (scripts/dumpLedger.js writes it beside the ledger snapshot, same stamp). An exit of an earlier cycle is not read:
// that person is off the page as before. A missing or older file reads as nobody gone.
// isGoneRow: the one test of an archive row, here and in scripts/worldViewCheck.js (exported) — an exit stamped this
// cycle as a whole number ("120", not "120.0" or blank) on a whole citizen id.
const isGoneRow = (o, cycle) => !!o && /^\d+$/.test(String(o.ExitCycle == null ? '' : o.ExitCycle).trim()) && Number(o.ExitCycle) === Number(cycle) && /^POP-\d{5}$/.test(String(o.POPID || ''));
const goneNow = new Map();
try {
  const am = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'output', 'citizen_archive_snapshot.meta.json'), 'utf8'));
  if (Number(am.cycle) !== Number(CYCLE)) console.warn('world-view: the citizen archive snapshot is C' + am.cycle + ', the week C' + CYCLE + '; nobody read as gone this week');
  else fs.readFileSync(path.join(__dirname, '..', 'output', 'citizen_archive_snapshot.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
    .forEach(o => { if (isGoneRow(o, CYCLE) && !ledgerEarly.has(o.POPID)) goneNow.set(o.POPID, o); });
} catch (e) { console.warn('world-view: no citizen archive snapshot (' + e.message + '); nobody read as gone this week'); }
const rowName = L => (L ? (L.Name || ((L.First || '') + ' ' + (L.Last || '')).trim()) : '');
// the name on record: the ledger's, else the archive row of someone who left this cycle
const nameOnRecord = id => rowName(ledgerEarly.get(id)) || rowName(goneNow.get(id));
const byHood = {};
// One body (work list T1; builder 2026-11-28: "they appear only where there walking body is at"): someone whose
// lines this week name more than one street — a mover, on the street they left and the one they came to — stands
// on one: the ledger's home when a line of theirs is there (after a move, the new street), else the street most
// of their lines name. Every line of theirs is on that one card; a street's line count stays the rows' own.
const hoodsOf = new Map();
life.forEach(r => { if (!hoodsOf.has(r.POPID)) hoodsOf.set(r.POPID, new Map()); const m = hoodsOf.get(r.POPID); m.set(r.Neighborhood, (m.get(r.Neighborhood) || 0) + 1); });
const streetOf = new Map();
hoodsOf.forEach((m, id) => {
  if (m.size < 2) return;
  const L = ledgerEarly.get(id), home = L ? String(L.Neighborhood || '').trim() : '';
  streetOf.set(id, m.has(home) ? home : Array.from(m).sort((a, b) => b[1] - a[1])[0][0]);
});
life.forEach(r => {
  (byHood[r.Neighborhood] = byHood[r.Neighborhood] || { lines: 0, people: {} }).lines++;
  const st = streetOf.get(r.POPID) || r.Neighborhood, h = (byHood[st] = byHood[st] || { lines: 0, people: {} });
  const [k, pr] = kindOf(r.EventTag, r.EventText);
  const p = (h.people[r.POPID] = h.people[r.POPID] || { id: r.POPID, n: r.Name || '', c: 0, pr: 99 });
  if (!p.n && r.Name) p.n = r.Name;
  p.c++;
  if (pr < p.pr) { p.pr = pr; p.k = k; p.x = r.EventText; }
  (p.all = p.all || []).push([pr, k, r.EventText, dayOf(r)]);
});

// ---------- who each person is: sex, age band, role (ledger), and the last thing they said (reflections) ----------
const ledger = ledgerEarly;
// Same year and same bands the engine uses: simYearFromCycle_ (phase01-config/advanceSimulationCalendar.js)
// and deriveLifeState_ (phase05-citizens/citizenContextBuilder.js). If either changes there, change it here.
const SIM_YEAR = 2040 + (Math.ceil(Number(CYCLE) / 52) - 1);
function band(birthYear) {
  const by = Number(birthYear) || 0; if (!(by > 1900 && by < 2100)) return 'adult';
  const age = SIM_YEAR - by;
  return age <= 12 ? 'child' : age <= 17 ? 'teen' : age <= 22 ? 'youth' : age <= 35 ? 'youngAdult' : age <= 64 ? 'adult' : 'senior';
}
const SAID_HOW = { PRESS: 'to a reporter', CONVO: 'in conversation', DISCORD: 'in conversation', DEBATE: 'in debate', morning: 'in the morning', midday: 'at midday', afternoon: 'in the afternoon', evening: 'in the evening', night: 'at night', nightly: 'at night', work: 'at work' };
function trimSaid(s) {
  s = String(s || '').replace(/\s+/g, ' ').trim(); if (s.length <= 300) return s;
  const cut = s.slice(0, 300), end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
  return end > 120 ? cut.slice(0, end + 1) : cut.slice(0, cut.lastIndexOf(' ')) + '…';
}
const said = new Map();
rd('Reflection_Intake').forEach(r => {
  if (!r.ReflectionExcerpt || !(Number(r.Cycle) <= Number(CYCLE)) || /^(filed|graded):/i.test(r.ReflectionExcerpt) || r.Daypart === 'PRINT' || isJobDaypart(r.Daypart)) return;   // PRINT: the printed-reporter row, a record not a thing said; job statements (engine.347 Task 5) are dial rows
  const key = [Number(r.Cycle) || 0, /^20/.test(r.Timestamp) ? r.Timestamp : ''];
  if (!said.has(r.POPID)) said.set(r.POPID, []);
  said.get(r.POPID).push({ key, r });
});
said.forEach(list => list.sort((a, b) => b.key[0] - a.key[0] || (a.key[1] < b.key[1] ? 1 : a.key[1] > b.key[1] ? -1 : 0)));
// one answer, once (G-EC68): the intake tab can hold the same person's same words twice in one cycle (two rows, days apart);
// the newest row stays and the next different answer takes the freed place. The same words in another cycle are another answer.
said.forEach((list, id) => { const seen = new Set(); said.set(id, list.filter(s => { const k = s.key[0] + '|' + trimSaid(s.r.ReflectionExcerpt); return seen.has(k) ? false : (seen.add(k), true); })); });
const saidOne = s => ({ x: trimSaid(s.r.ReflectionExcerpt), c: Number(s.r.Cycle) || 0, how: SAID_HOW[s.r.Daypart] || '', mood: /^flat$/i.test(s.r.Affect || '') ? '' : (s.r.Affect || '') });
const households = new Map(rd('Household_Ledger').map(h => [h.HouseholdId, h]));
const nameOf = id => { const L = ledger.get(id); return L ? (L.Name || ((L.First || '') + ' ' + (L.Last || '')).trim()) : ''; };
const bizById = new Map(biz.map(x => [x.BIZ_ID, x]));
const runs = new Map(); // POPID -> businesses that name them as key personnel
biz.forEach(x => { (String(x.Key_Personnel || '').match(/POP-\d+/g) || []).forEach(id => { if (!runs.has(id)) runs.set(id, []); runs.get(id).push(x); }); });
function history(text) {
  return String(text || '').split('\n').map(l => /^(Y(\d+)C(\d+))\s+—\s+\[([^\]]+)\]\s+(.+)$/.exec(l.trim())).filter(m => m && (Number(m[2]) - 1) * 52 + Number(m[3]) < Number(CYCLE)).slice(-6).reverse().map(m => [m[1], m[5]]);
}
// A hospital stay still open this cycle (work list N5; builder 2026-11-29: "a quiet presence"): the person's page
// says it beside their lines, from the Hospital_Ledger row's own cause and admit cycle. Open is the health desk's
// rule (scripts/buildHealthSlice.js stayOpen, engine.364): admitted by this cycle, no discharge or one past it —
// never StatusNow, which three closed pre-engine.364 rows still carry as 'active'. Nothing is drawn on the street.
const openStay = new Map();
{ let hosp = []; try { hosp = rd('Hospital_Ledger'); } catch (e) { console.warn('world-view: no Hospital_Ledger in the dump; no open stays on a person\'s page'); }
  const num = v => (String(v == null ? '' : v).trim() === '' || !isFinite(Number(v)) ? null : Number(v));
  hosp.forEach(r => { const adm = num(r.AdmitCycle), dis = num(r.DischargeCycle); if (!r.POPID || !String(r.Cause || '').trim() || adm == null || adm > Number(CYCLE) || (dis != null && dis <= Number(CYCLE))) return; if (!openStay.has(r.POPID)) openStay.set(r.POPID, { since: adm, cause: String(r.Cause).trim() }); }); } // the first open row, as the check reads it
// Bets (builder 2026-12-10: "Person page and the game notice"): a Casino_Ledger slip placed or settled this cycle, or still open, is
// a line on the bettor's page, in the engine's own words for what it was on (casinoLedgerEngine.js casinoBetWords_)
// and the row's own stake, payout and status. A payout includes the stake (engine.262), so what was won is
// payout less stake. Open sports slips are counted per club for the game notice (data.bets).
const nameOfEarly = id => { const L = ledgerEarly.get(id); return L ? (L.Name || ((L.First || '') + ' ' + (L.Last || '')).trim()) : ''; };
const betsOf = new Map(), openOn = { oaks: new Set(), as: new Set() }, openSlipsOf = new Map(); // openSlipsOf: the open slips' lines alone, by the row's Status (the slip on the wall, SLIPS=1)
{ let slips = [], words = null;
  try { slips = rd('Casino_Ledger'); } catch (e) { console.warn('world-view: no Casino_Ledger in the dump; no bets shown'); }
  try { words = require('../phase05-citizens/casinoLedgerEngine.js').casinoBetWords_; } catch (e) { console.warn('world-view: the engine\'s bet words not read (' + e.message + '); no bets shown'); }
  if (typeof words === 'function') slips.forEach(r => {
    const id = String(r.POPID || '').trim(), cp = String(r.CyclePlaced || '').trim(), cs = String(r.CycleSettled || '').trim(), st = String(r.Status || '').trim(), stake = Number(r.Stake), pay = Number(r.Payout);
    if (!/^POP-\d+$/.test(id) || (st !== 'open' && cp !== CYCLE && cs !== CYCLE) || !(stake > 0)) return; // an open slip stays on the page until it settles, whatever week it was placed
    const on = words({ marketFamily: r.MarketFamily, marketId: r.MarketId, eventId: r.EventId, side: r.Side }, nameOfEarly), $ = n => '$' + Math.round(n).toLocaleString('en-US');
    const x = st === 'open' ? 'Has ' + $(stake) + ' on ' + on + ', placed week ' + cp + '.'
      : st === 'settled-win' && pay > stake ? 'Won ' + $(pay - stake) + ' on ' + on + ', week ' + cs + '.'
      : st === 'settled-loss' ? 'Lost ' + $(stake) + ' on ' + on + ', week ' + cs + '.'
      : /^void/.test(st) ? 'Their ' + $(stake) + ' on ' + on + ' came back, week ' + cs + '.' : '';
    if (!x) { console.warn('world-view: a slip with status "' + st + '" is not shown (' + r.WagerId + ')'); return; }
    if (!betsOf.has(id)) betsOf.set(id, []); betsOf.get(id).push(x);
    if (st === 'open') { if (!openSlipsOf.has(id)) openSlipsOf.set(id, []); openSlipsOf.get(id).push(x); }
    if (st === 'open' && String(r.MarketId || '').indexOf('sports:') === 0) openOn[String(r.MarketId).indexOf('oaks') >= 0 ? 'oaks' : 'as'].add(id);
  }); }
// Last night at a place (builder 2026-12-10: "Last night at a place"): a night line (source:prevEvening) whose tag
// names a business (biz:<id>) is on that business's panel, the person and the line as written, and on the person as
// `ln` (the business id). Paid to the city (builder 2026-12-10: "City money this week"): a City_Treasury row of this
// cycle whose Note names a citizen is on that citizen's page, amount and note as the row has them.
const nightAt = new Map(), nightOf = new Map(), paidOf = new Map();
lifeAll.forEach(r => {
  const tags = String(r.EventTag || '').split('|'); if (String(r.Cycle) !== CYCLE || tags.indexOf('source:prevEvening') < 0 || !r.POPID) return;
  const bid = (tags.find(t => t.indexOf('biz:') === 0) || '').slice(4).trim(); if (!bid) return;
  if (!nightAt.has(bid)) nightAt.set(bid, []); nightAt.get(bid).push({ id: r.POPID, n: r.Name || nameOnRecord(r.POPID), x: String(r.EventText || '').trim() });
  if (!nightOf.has(r.POPID)) nightOf.set(r.POPID, bid);
});
// The night as a fourth part of the day (on by default since 2026-12-13; NIGHTPART=0 leaves it out). Every night line of the cycle
// (source:prevEvening: the engine's lines about the evening before, phase01-config/loadPreviousEvening.js — "last
// night" in the row's own words), in the log's order, with the place it names (biz:<id>, else the PlaceId cell, else
// its first place:<id> tag) and its evening:<kind>. Who is where at night is worked out per street in the hood loop
// (ntFor): at the first place on their street a night line names; else at home if a line is a night in (the engine's
// own test, evening:watched / evening:watchedSports, phase05-citizens/generateCitizensEvents.js applyGriefPoolWeights_);
// else not out.
const NIGHTPART = process.env.NIGHTPART !== '0'; // on by default (yes 2026-12-13, from its still); NIGHTPART=0 builds the page without it
const nightLinesOf = new Map();
if (NIGHTPART) lifeAll.forEach(r => {
  const tags = String(r.EventTag || '').split('|'); if (tags.indexOf('source:prevEvening') < 0 || !r.POPID) return;
  const tag = pre => { const t = tags.find(x => x.indexOf(pre) === 0); return t ? t.slice(pre.length).trim() : ''; };
  if (!nightLinesOf.has(r.POPID)) nightLinesOf.set(r.POPID, []);
  nightLinesOf.get(r.POPID).push({ x: r.EventText, pl: tag('biz:') || momentOf(r).pl, ev: tag('evening:') });
});
const NIGHT_IN = /^(watched|watchedSports)$/;
let treasuryRows = []; try { treasuryRows = rd('City_Treasury').filter(r => String(r.Cycle) === CYCLE); } catch (e) { console.warn('world-view: no City_Treasury in the dump; no city money shown'); }
const noPop = t => String(t || '').replace(/,?\s*POP-\d+/g, '').trim();
treasuryRows.forEach(r => { const m = /POP-\d+/.exec(String(r.Note || '')); if (!m || !(Number(r.Amount) > 0)) return; if (!paidOf.has(m[0])) paidOf.set(m[0], []); paidOf.get(m[0]).push('Paid the city $' + Math.round(Number(r.Amount)).toLocaleString('en-US') + ': ' + noPop(r.Note) + ', week ' + CYCLE + '.'); });
// In the paper (work list I12, builder 2026-11-29 "all sounds cool to me"): a printed piece (archive/ARTICLE_INDEX.jsonl
// published: true) of this cycle or the one before that names a citizen is on their page — week, headline and byline
// as the index has them, nothing of the piece itself. An id the index attached to another name is not this person. A piece that passed the gate and was not printed is not "in the paper".
const paperOf = new Map();
try {
  fs.readFileSync(path.join(__dirname, '..', 'archive', 'ARTICLE_INDEX.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))
    .filter(a => a.published === true && (a.cycle === +CYCLE || a.cycle === +CYCLE - 1) && String(a.title || '').trim())
    .sort((a, b) => b.cycle - a.cycle)
    .forEach(a => { const seen = new Set(); (a.citizens || []).forEach(c => { const id = String((c && c.popid) || '').trim(); if (!/^POP-\d+$/.test(id) || seen.has(id)) return; if (nameOnRecord(id) !== String(c.name || '').trim()) { console.warn('world-view: the article index gives ' + id + ' the name "' + c.name + '", the ledger "' + nameOnRecord(id) + '"; not listed in the paper'); return; } seen.add(id); if (!paperOf.has(id)) paperOf.set(id, []); const e = { c: a.cycle, t: String(a.title).trim() }; if (String(a.byline || '').trim()) e.by = String(a.byline).trim(); paperOf.get(id).push(e); }); });
} catch (e) { console.warn('world-view: the article index was not read (' + e.message + '); no "in the paper" lines'); }
// This week against last (on by default since 2026-12-13; CHANGED=0 leaves it out): what two rows of the dump — this week's tab and last week's
// (output/beats/prev/, stamped the cycle before) — say changed for a person, before and after as the rows have them.
// Home (Household_Ledger: the one active household listing them each week): its street (only when it is the ledger's
// home this week), rented or owned. Not its HouseholdType: the reconcile re-derives it each cycle from the head's status
// and income (householdFormationEngine.js), so one-member homes flip single / solo / family with nobody coming or going.
// A tie (Relationship_Bonds, the same BondId and pair both weeks): its Status. A change the engine already says in a
// line of theirs this week is not said again: a move, a wedding, a divorce, a birth or a death, a home bought or sold
// (Home, LifeEvent-Home-*-L; today those reach only the ledger cell) for home; "had not really talked to …" /
// "picked things back up with …" (ConnectionWithdrawn / ConnectionMaintained) naming the other by id for a tie gone
// dormant / active. Someone who left the ledger this week carries none, and a tie to them is not said (their exit is).
// Not said: work (every engine writer that moves EmployerBizId from one business to another logs a Career-Hired,
// Career-FieldChange or Advancement line, so a roster change with no line is an edit outside the engine); a row with
// no row the other week (a new tie is on "People they know" as "On record since week …"); a tie's BondType (the
// engine's Bond lines say it); who else is in the household.
const CHANGED = process.env.CHANGED !== '0', changedOf = new Map(), /* on by default (yes 2026-12-13, from its still, worded as shown); CHANGED=0 builds the page without it */ changedCount = { home: 0, tie: 0, said: 0 };
const HOME_SAID = /^(Relocation|Sports-Moved|Wedding|Divorce|Birth|Death)|^(Home|LifeEvent-Home-(Up|Down)-L)$/;
let changedPrev = null;
if (CHANGED) {
  try { changedPrev = JSON.parse(fs.readFileSync(BEATS + 'prev' + path.sep + 'meta.json', 'utf8')); } catch (e) { changedPrev = null; }
  if (!changedPrev || Number(changedPrev.cycle) !== Number(CYCLE) - 1) { console.warn('world-view: output/beats/prev/ is not the week before (' + (changedPrev && changedPrev.cycle) + '); nothing is said changed'); changedPrev = null; }
}
if (changedPrev) {
  const t = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim(), heads = new Map();
  lifeAll.forEach(r => { if (!heads.has(r.POPID)) heads.set(r.POPID, []); heads.get(r.POPID).push({ h: String(r.EventTag || '').split('|')[0], wi: momentOf(r).wi }); });
  const said = (id, re) => (heads.get(id) || []).some(x => re.test(x.h));
  const add = (id, e) => { if (!changedOf.has(id)) changedOf.set(id, []); changedOf.get(id).push(e); };
  const was = (a, b) => a + ' last week, ' + b + ' this week.';
  const homeOf = rows => { const m = new Map(); rows.filter(h => t(h.Status).toLowerCase() === 'active').forEach(h => { let mem = []; try { mem = JSON.parse(h.Members || '[]'); } catch (e) { mem = []; } (Array.isArray(mem) ? mem : []).forEach(id => m.set(id, m.has(id) ? null : h)); }); return m; };
  const hNow = homeOf([...households.values()]), hPrev = homeOf(rd('prev/Household_Ledger'));
  hNow.forEach((b, id) => { const a = hPrev.get(id), L = ledger.get(id); if (!a || !b || !L || goneNow.has(id)) return;
    const lines = [];
    if (t(a.Neighborhood) && t(b.Neighborhood) && t(a.Neighborhood) !== t(b.Neighborhood) && t(b.Neighborhood) === t(L.Neighborhood)) lines.push('Home street: ' + was(t(a.Neighborhood), t(b.Neighborhood)));
    if (t(a.HousingType) && t(b.HousingType) && t(a.HousingType) !== t(b.HousingType)) lines.push('Home: ' + was(t(a.HousingType), t(b.HousingType)));
    if (!lines.length) return; if (said(id, HOME_SAID)) { changedCount.said += lines.length; return; }
    lines.forEach(x => { add(id, { x }); changedCount.home++; }); });
  let bNow = [], bPrev = new Map();
  try { bNow = rd('Relationship_Bonds'); bPrev = new Map(rd('prev/Relationship_Bonds').map(r => [t(r.BondId), r])); } catch (e) { console.warn('world-view: no Relationship_Bonds for both weeks; no tie said changed'); }
  bNow.forEach(r => { const o = bPrev.get(t(r.BondId)); if (!o || t(o.CitizenA) !== t(r.CitizenA) || t(o.CitizenB) !== t(r.CitizenB)) return;
    const a = t(o.Status).toLowerCase(), b = t(r.Status).toLowerCase(), A = t(r.CitizenA), B = t(r.CitizenB); if (!a || !b || a === b || !/^POP-\d+$/.test(A) || !/^POP-\d+$/.test(B) || A === B) return;
    const tag = b === 'dormant' ? 'ConnectionWithdrawn' : b === 'active' ? 'ConnectionMaintained' : '';
    if (goneNow.has(A) || goneNow.has(B)) return;
    [[A, B], [B, A]].forEach(([me, other]) => { const n = nameOnRecord(other); if (!n) return;
      if (tag && (heads.get(me) || []).some(x => x.h === tag && x.wi === other)) { changedCount.said++; return; }
      add(me, { x: 'Tie with ' + n + ': ' + was(a, b), id: other, n }); changedCount.tie++; }); });
}
function who(id) {
  const L = ledger.get(id), G = L ? null : goneNow.get(id), o = {};
  if (L || G) {
    const R = L || G, g = String(R.Gender || '').trim().toLowerCase(); o.g = /^m/.test(g) ? 'm' : /^f/.test(g) ? 'f' : '';
    o.ab = band(R.BirthYear); if (R.RoleType) o.role = String(R.RoleType).trim();
  }
  // gone this cycle: the archive row's reason, as written (deceased, traded-away). No home, work or history fields:
  // those are the ledger's, and the ledger no longer has them.
  if (G) o.gone = String(G.ArchiveReason || '').trim() || 'gone';
  if (L) {
    o.tier = Number(L.Tier) || 4; if (L.Famous) o.fame = 1;
    if (L.CitizenBio) o.bio = String(L.CitizenBio).trim();
    const tp = /Archetype:([^|]+)\|Mods:([^|]+)/.exec(L.TraitProfile || ''); if (tp) { o.arch = tp[1]; o.mods = tp[2].split(',').join(', '); }
    if (L.OrginCity) o.from = String(L.OrginCity).trim();
    if (L.Neighborhood) o.lives = String(L.Neighborhood).trim();
    const H = households.get(L.HouseholdId);
    if (H) { let mem = null; try { mem = JSON.parse(H.Members || '[]'); } catch (e) { console.warn('household ' + L.HouseholdId + ': Members is not a list, left off the page'); } o.hh = L.HouseholdId; o.home = { type: H.HouseholdType || '', housing: H.HousingType || '', with: (mem || []).filter(m => m !== id).map(nameOf).filter(Boolean) }; }
    const emp = bizById.get(L.EmployerBizId); if (emp) o.emp = emp.Name;
    if (!emp && /^unemployed$/i.test(String(L.Status || '').trim())) o.oow = 1; // engine.390: out of work, said on the page
    // engine.369: the job a retiree left is its own field, never emp (worldViewCheck resolves emp through EmployerBizId)
    const fmr = String(L.FormerEmployerBizId || '').trim();
    if (!emp && fmr === 'SELF_EMPLOYED') o.fmr = 'self-employed'; else if (!emp && bizById.has(fmr)) o.fmr = bizById.get(fmr).Name;
    const rn = runs.get(id); if (rn) o.runs = rn.map(x => ({ id: x.BIZ_ID, n: x.Name, hood: x.Neighborhood }));
    const hist = history(L.LifeHistory); if (hist.length) o.hist = hist;
  }
  const st = openStay.get(id); if (st) o.care = st;
  if (betsOf.has(id)) o.bets = betsOf.get(id);
  if (paidOf.has(id)) o.paid = paidOf.get(id);
  if (paperOf.has(id)) o.paper = paperOf.get(id);
  if (nightOf.has(id)) o.ln = nightOf.get(id);
  if (seatWeekOf.has(id)) o.sw = seatWeekOf.get(id);
  if (L && changedOf.has(id)) o.chg = changedOf.get(id);
  const s = said.get(id);
  if (s) { o.said = saidOne(s[0]); if (s.length > 1) o.saidMore = s.slice(1, 4).map(saidOne); }
  return o;
}

const notShownEarly = [];
const loose = new Map();
lifeAll.filter(r => !r.Neighborhood).forEach(r => { const [k, pr] = kindOf(r.EventTag, r.EventText); if (!loose.has(r.POPID)) loose.set(r.POPID, []); loose.get(r.POPID).push([pr, k, r.EventText, dayOf(r)]); });
const placed = new Set();
// a person whose rows carry no Name takes the ledger's; with no name anywhere they cannot be shown
Object.keys(byHood).forEach(name => { const h = byHood[name]; Object.keys(h.people).forEach(id => { const p = h.people[id]; if (!p.n) p.n = nameOnRecord(id); if (!p.n) { delete h.people[id]; notShownEarly.push(id); } }); });
Object.keys(byHood).forEach(name => Object.values(byHood[name].people).forEach(p => {
  placed.add(p.id); p.all = p.all.concat(loose.get(p.id) || []).sort((a, b) => a[0] - b[0]);
  p.pr = p.all[0][0]; p.k = p.all[0][1]; p.x = p.all[0][2]; p.c = p.all.length;
}));
// Someone whose lines this week carry no neighborhood stands on their home street (the ledger's), flagged as such.
// If the ledger's home is not one of the streets, they are listed as recorded but not shown.
const notShown = [];
notShownEarly.forEach(id => notShown.push({ n: id, role: '', why: 'no name on the ledger or on their lines' }));
loose.forEach((rows, id) => {
  if (placed.has(id)) return;
  const L = ledger.get(id), G = L ? null : goneNow.get(id), home = L && String(L.Neighborhood || '').trim(), name = nameOnRecord(id);
  if (!name) return;
  rows.sort((a, b) => a[0] - b[0]);
  if (home && byHood[home]) byHood[home].people[id] = { id, n: name, c: rows.length, pr: rows[0][0], k: rows[0][1], x: rows[0][2], all: rows, noPlace: 1 };
  else notShown.push({ n: name, role: (L || G) && (L || G).RoleType ? String((L || G).RoleType).trim() : '', why: 'no neighborhood on this week\'s lines' });
});

// A business's own ledger figures, and the tracked citizens the ledger says work there (EmployerBizId).
const staffOf = new Map();
ledger.forEach((L, id) => { const e = L.EmployerBizId; if (!e || !bizById.has(e)) return; if (!staffOf.has(e)) staffOf.set(e, []); staffOf.get(e).push({ id, n: nameOf(id), role: String(L.RoleType || '').trim(), st: String(L.Status || '').trim(), cm: String(L.ClockMode || '').trim() }); });
// Inside a place (2026-11-27; homes and programs 11-28): every line of the Cycle that names a business, a
// household or a community program by id (b.inn, a home's inn, a program's inn), whoever's record it is
// on and whichever street they are shown on — the person, the part of the day (w, -1 when the line has none), the
// engine's line whole, the person it names. Morning, afternoon, evening, then untimed; the log's order inside a
// part. g / ab are the ledger's sex and age band, for the figure. A line shared by two people is on both records
// (the engine's shared:both twin), so both are here.
// fun: who dances where there is dancing (builder 2026-11-28: "some can dance if they dials make them as a fun or
// happy person"). Read off the person's own dials: sociability at or over FUN_BAR (60, the bar the builder's other
// dial bars use — fandom, ambition, drive). The reading is the page's; the dial is the ledger's (DialState.base).
const FUN_BAR = 60;
function funOf(L) { try { const d = JSON.parse(L.DialState || '{}').base || {}; return Number(d.sociability) >= FUN_BAR; } catch (_) { return false; } }
function looks(id) { const L = ledger.get(id), R = L || goneNow.get(id), o = {}; if (R) { const g = String(R.Gender || '').trim().toLowerCase(); o.g = /^m/.test(g) ? 'm' : /^f/.test(g) ? 'f' : ''; o.ab = band(R.BirthYear); if (L && funOf(L)) o.fun = 1; } return o; }
const insideOf = new Map();
lifeAll.forEach((r, i) => {
  const m = momentOf(r); if (!m.pl || !(bizById.has(m.pl) || households.has(m.pl) || /^PRG-/.test(m.pl)) || !r.POPID) return; // a business, a household, a community program
  const o = Object.assign({ id: r.POPID, n: r.Name || nameOf(r.POPID), w: m.w, x: r.EventText, i }, looks(r.POPID));
  if (m.wi) { o.wi = m.wi; const wn = nameOf(m.wi); if (wn) o.wn = wn; }
  if (m.bc) { o.bc = 1; if (m.wk) o.wk = m.wk; }
  if (m.sh) o.sh = 1; // the engine's shared:both — the same moment is on the other person's record
  if (!insideOf.has(m.pl)) insideOf.set(m.pl, []); insideOf.get(m.pl).push(o);
});
insideOf.forEach(list => { list.sort((a, b) => (a.w < 0 ? 9 : a.w) - (b.w < 0 ? 9 : b.w) || a.i - b.i); list.forEach(o => { delete o.i; }); });
// The locker room (builder 2026-11-28: "Locker rooms would be active mlb or nba rosters" … "Go on the roster board";
// then, on the card folders: "these are the new true source files , from active , which I gave you , inactive ,
// coaches , season stats"). A club is a business named in CLUB_WORDS. Its lockers are the cards in the team's
// Players-active folder (output/truesource_cards.json, written by scripts/ingestPlayerTrueSource.js --team-folders):
// one locker a card, the card its page, the ledger person's name and role when the card resolved to one. The board
// also holds the coaches' cards, the inactive cards, the ledger's staff there, and anyone Active on the game clock
// there with no active card. No cards file: the lockers fall back to the ledger (role names the club, not staff).
const CLUB_WORDS = [[/athletics/i, /\bA['’]?s\b/, 'as'], [/\boaks\b/i, /\bOaks\b/, 'oaks']]; // business name, how a role names the club, the cards' team key
const CLUB_STAFF = /coach|manager|scout|director/i;
let teamCards = null; try { teamCards = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'output', 'truesource_cards.json'), 'utf8')).teams || null; } catch (_) { teamCards = null; }
function pageText(text) { // a card as held, its verification footer left off
  const out = []; let skip = false;
  String(text || '').split('\n').forEach(l => {
    if (l.trim() === 'METADATA & VERIFICATION FOOTER') { skip = true; while (out.length && /^-+$/.test(out[out.length - 1].trim())) out.pop(); return; }
    if (skip) { if (/^=+$/.test(l.trim())) skip = false; return; }
    out.push(l.replace(/\r$/, ''));
  });
  return out.join('\n').trim();
}
const club = {};
bizById.forEach((b, id) => {
  const cw = CLUB_WORDS.find(w => w[0].test(String(b.Name || ''))); if (!cw) return;
  const game = (staffOf.get(id) || []).filter(x => x.n && x.st === 'Active' && x.cm === 'GAME').sort((x, y) => (x.n < y.n ? -1 : 1));
  const folders = (teamCards && teamCards[cw[2]] && teamCards[cw[2]].folders) || {}, folder = re => { const k = Object.keys(folders).find(n => re.test(n)); return k ? folders[k].filter(c => c.text) : []; };
  const card = c => { const L = c.popId && ledger.get(c.popId), e = { n: (L && nameOf(c.popId)) || c.name || String(c.file).replace(/\.txt$/i, ''), page: pageText(c.text) }; if (L && nameOf(c.popId)) { e.id = c.popId; e.role = String(L.RoleType || '').trim(); } return e; };
  const byN = (x, y) => (x.n < y.n ? -1 : x.n > y.n ? 1 : 0);
  const active = folder(/^players-active$/i);
  const o = { lockers: [], staff: [], other: [] };
  if (active.length) {
    o.cards = 1; o.lockers = active.map(card).sort(byN);
    const inact = folder(/^players-inactive$/i).map(card).sort(byN); if (inact.length) o.inactive = inact;
    const coach = folder(/^coaches-active$/i).map(c => ({ n: String(c.file).replace(/\.txt$/i, '').replace(/_/g, ' '), page: pageText(c.text) })); if (coach.length) o.coaches = coach;
    const has = new Set(o.lockers.map(e => e.id).filter(Boolean));
    game.forEach(x => { const e = { id: x.id, n: x.n, role: x.role }; if (has.has(x.id)) return; if (cw[1].test(x.role) && CLUB_STAFF.test(x.role)) o.staff.push(e); else o.other.push(e); });
  } else {
    if (!game.length) return;
    game.forEach(x => { const e = { id: x.id, n: x.n, role: x.role }; if (!cw[1].test(x.role)) o.other.push(e); else if (CLUB_STAFF.test(x.role)) o.staff.push(e); else o.lockers.push(e); });
  }
  club[id] = o;
});
// The club's own ground opens on the same locker room (builder 2026-11-29, on going into the A's stadium and finding
// armchairs: "A's locker room looks like a lounge or something"). A ground is a business whose Sector says stadium, arena or
// ballpark and names the club the way a role does ("As Stadium"); it carries a pointer to the club's entry, not a copy.
const CLUB_GROUND = /^\s*(A['’]?s|Oaks)\s+(?:stadium|ballpark|arena)\b/i; // the club's word first, then the ground's ("As Stadium"): not any Sector with "as" in it
bizById.forEach((b, id) => {
  const m = String(b.Sector || '').match(CLUB_GROUND); if (club[id] || !m) return;
  const cw = CLUB_WORDS[/^a/i.test(m[1]) ? 0 : 1];
  const home = [...bizById.keys()].find(k => club[k] && !club[k].same && cw[0].test(String(bizById.get(k).Name || '')));
  if (home) club[id] = { same: home, of: String(bizById.get(home).Name || '') };
});
// City hall's seats (builder 2026-12-10: "Elected, then staff"): the active Civic_Office_Ledger rows, on the business
// whose Sector is the municipal government. Elected citywide seats first (the mayor leading), the council by
// district, then every other seat. Title, holder and id are the row's own; nothing else of the row is shown.
let offices = null;
// A seat's week on the holder's own page (on by default since 2026-12-13; SEATWEEK=0 leaves it out): the same pairs as "Worked this week" below, under
// the holder's POPID — the seat, the initiative's name, and the streets its AffectedNeighborhoods names, as written.
const SEATWEEK = process.env.SEATWEEK !== '0', seatWeekOf = new Map(); // on by default (yes 2026-12-13, from its still); SEATWEEK=0 builds the page without it
{ let rows = []; try { rows = rd('Civic_Office_Ledger'); } catch (e) { console.warn('world-view: no Civic_Office_Ledger in the dump; city hall lists no seats'); }
  const act = rows.filter(r => String(r.Status || '').trim().toLowerCase() === 'active' && String(r.Title || '').trim() && String(r.Holder || '').trim());
  const seat = r => { const o = { t: String(r.Title).trim(), n: String(r.Holder).trim() }; if (/^POP-\d+$/.test(String(r.PopId || '').trim())) o.id = String(r.PopId).trim(); return o; };
  const isCouncil = r => /^D\d+$/i.test(String(r.District || '').trim()), elected = r => String(r.Type || '').trim().toLowerCase() === 'elected';
  const o = { elected: act.filter(r => elected(r) && !isCouncil(r)).sort((a, b) => (/^mayor$/i.test(String(b.Title).trim()) ? 1 : 0) - (/^mayor$/i.test(String(a.Title).trim()) ? 1 : 0)).map(seat),
    council: act.filter(r => elected(r) && isCouncil(r)).sort((a, b) => Number(String(a.District).replace(/\D/g, '')) - Number(String(b.District).replace(/\D/g, ''))).map(r => Object.assign(seat(r), { t: 'District ' + String(r.District).replace(/\D/g, '') })),
    appointed: act.filter(r => !elected(r)).map(seat) };
  // Council work (builder 2026-12-10: "Council work at city hall"): an Initiative_Tracker row whose LastWorkCycle is
  // this cycle, under each seat its LastWorkSeat names. `civic-office-council-d<N>` is the District N seat and
  // `civic-office-mayor` the mayor (scripts/civicSeat.js); the holder is the offices row's. A project office
  // (`proj-…`) is no seat on the offices record and is not listed. The initiative's name is the row's own.
  let inits = []; try { inits = rd('Initiative_Tracker'); } catch (e) { /* said where the notices read it */ }
  const worked = [];
  inits.filter(r => String(r.LastWorkCycle || '').trim() === CYCLE && String(r.Name || '').trim()).forEach(r => String(r.LastWorkSeat || '').split(',').map(x => x.trim()).forEach(sid => {
    const d = /^civic-office-council-d(\d+)$/.exec(sid), row = d ? act.find(a => String(a.District || '').trim().toUpperCase() === 'D' + d[1] && elected(a)) : sid === 'civic-office-mayor' ? act.find(a => /^mayor$/i.test(String(a.Title).trim())) : null;
    if (row) worked.push(Object.assign(seat(row), d ? { t: 'District ' + d[1] } : {}, { init: String(r.Name).trim() }));
    const w = worked[worked.length - 1];
    if (SEATWEEK && row && w.id) { if (!seatWeekOf.has(w.id)) seatWeekOf.set(w.id, []); seatWeekOf.get(w.id).push({ t: w.t, i: w.init, s: String(r.AffectedNeighborhoods || '').split(/\s*[,;]\s*/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean) }); }
  }));
  worked.sort((a, b) => (a.t === 'Mayor' ? 0 : Number(a.t.replace(/\D/g, '')) || 99) - (b.t === 'Mayor' ? 0 : Number(b.t.replace(/\D/g, '')) || 99));
  if (worked.length) o.worked = worked;
  // City money (builder 2026-12-10): the City_Treasury rows of this cycle in the tab's order — amount, counterparty
  // and note as written; an INIT-<n> counterparty carries the initiative's name, a citizen in a note their name.
  let money = []; try { money = rd('City_Treasury').filter(r => String(r.Cycle) === CYCLE); } catch (e) { /* said above */ }
  if (money.length) o.money = { rows: money.map(r => { const m = { amt: Number(r.Amount) || 0, cp: String(r.Counterparty || '').trim(), note: String(r.Note || '').replace(/,?\s*POP-\d+/g, '').trim() };
      const pid = /POP-\d+/.exec(String(r.Note || '')); if (pid) { m.id = pid[0]; const nm = nameOnRecord(pid[0]); if (nm) m.n = nm; }
      const ini = inits.find(x => String(x.InitiativeID || '').trim() === m.cp); if (ini && String(ini.Name || '').trim()) m.init = String(ini.Name).trim(); return m; }),
    bal: Number(money[money.length - 1].BalanceAfter) || 0 };
  if (o.elected.length || o.council.length || o.appointed.length) offices = o; }
function bizDetail(b) {
  const o = {}, num = v => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  if (num(b.Avg_Salary) != null) o.pay = num(b.Avg_Salary);
  if (num(b.Annual_Revenue) != null) o.rev = num(b.Annual_Revenue);
  if (num(b.Growth_Rate) != null) o.gr = num(b.Growth_Rate);
  const kp = String(b.Key_Personnel || ''); const keyP = []; kp.replace(/(POP-\d+)\s+([^,;]+)/g, (m, id, label) => { keyP.push({ id, n: label.trim() }); return m; });
  if (/Municipal Government/i.test(String(b.Sector || '')) && offices) o.offices = offices;
  if (keyP.length) o.keyP = keyP; else { const key = kp.replace(/POP-\d+\s*/g, '').trim(); if (key) o.key = key; }
  const st = (staffOf.get(b.BIZ_ID) || []).filter(x => x.n).sort((x, y) => (x.n < y.n ? -1 : 1));
  if (st.length) o.staff = st.map(x => Object.assign({ id: x.id, n: x.n, role: x.role, st: x.st === 'Active' ? '' : x.st }, looks(x.id)));
  const inn = insideOf.get(b.BIZ_ID); if (inn) o.inn = inn;
  if (nightAt.has(b.BIZ_ID)) o.night = nightAt.get(b.BIZ_ID);
  return o;
}

const CAP = 140;
// A trade's own room (room-kind.js reads the kind off the ledger row; life-rooms.js P.trade furnishes it): on since
// 2026-12-12, on its own yes. ROOMS=0 builds the page with the general room for every such business, as before.
const ROOMS = process.env.ROOMS !== '0', ROOM_KIND = require('./room-kind.js'), ROOM_TRADES = ROOM_KIND.trades();
const hoods = Object.keys(byHood).map(name => {
  const h = byHood[name];
  const all = Object.values(h.people);
  const shown = all.slice().sort((a, b) => a.pr - b.pr || b.c - a.c).slice(0, CAP);
  all.slice().sort((a, b) => a.pr - b.pr || b.c - a.c).slice(CAP).forEach(p => notShown.push({ n: p.n, role: '', why: 'more people on ' + name + ' than the street shows' }));
  const d = demo.find(x => x.Neighborhood === name);
  const hoodBiz = biz.filter(b => b.Neighborhood === name);
  // a person's day: their timed lines, morning then afternoon then evening (the card's own order kept inside a
  // part). b = the business the line names, when it stands on this street; hh = the household it names (the
  // page knows which homes are on the street); wi / wn = the person it names.
  // the night (NIGHTPART): l = their night lines as written; at / b = the first that names a business on this street, and
  // which; in = else the first that is a night in. Nobody else is out at night.
  const ntFor = p => {
    const L = nightLinesOf.get(p.id); if (!L) return null;
    const o = { l: L.map(r => r.x) };
    for (let i = 0; i < L.length && o.at == null; i++) { const k = L[i].pl ? hoodBiz.findIndex(b => b.BIZ_ID === L[i].pl) : -1; if (k >= 0) { o.at = i; o.b = k; } }
    if (o.at == null) { const k = L.findIndex(r => NIGHT_IN.test(r.ev)); if (k >= 0) o.in = k; }
    return o;
  };
  // two people, one moment (PAIR): a moment on the pavement (ps) on both records of two people shown on this street,
  // each line naming the other, in the same part. One pair a person a part: pairs taken in the log's order (the first
  // of the two rows), a pair dropped when either already has one in that part. pv = the line the pair stands for.
  const pairLines = new Set();
  if (PAIR) {
    const here = new Map(shown.map(p => [p.id, p])), cand = [];
    shown.forEach(p => p.all.forEach(a => { const d = a[3]; if (!d || !d.ps || !here.has(d.wi) || d.wi === p.id) return;
      const m = here.get(d.wi).all.map(b => b[3]).find(e => e && e.ps && e.wi === p.id && e.w === d.w);
      if (m && p.id < d.wi) cand.push({ a: p.id, b: d.wi, w: d.w, da: d, db: m, ix: Math.min(d.ix, m.ix) }); }));
    const busy = new Set();
    cand.sort((x, y) => x.ix - y.ix).forEach(c => { if (busy.has(c.a + '|' + c.w) || busy.has(c.b + '|' + c.w)) return; busy.add(c.a + '|' + c.w); busy.add(c.b + '|' + c.w); pairLines.add(c.da); pairLines.add(c.db); });
  }
  const dayFor = p => {
    const rows = p.all.filter(a => a[3]).map((a, i) => ({ a, i })).sort((x, y) => x.a[3].w - y.a[3].w || x.i - y.i);
    return rows.map(({ a }) => {
      const dd = a[3], o = { w: dd.w, x: a[2] }, bi = dd.pl ? hoodBiz.findIndex(b => b.BIZ_ID === dd.pl) : -1;
      if (bi >= 0) o.b = bi; else if (dd.pl && households.has(dd.pl)) o.hh = dd.pl;
      else if (dd.pl) o.el = 1; // names a place that is not on this street (another street's business, a program): not a moment with no place
      if (dd.wi) { o.wi = dd.wi; const wn = nameOf(dd.wi); if (wn) o.wn = wn; }
      if (dd.bc) { o.bc = 1; if (dd.wk) o.wk = dd.wk; }
      if (pairLines.has(dd)) o.pv = 1;
      return o;
    });
  };
  return {
    name,
    lines: h.lines,
    total: all.length,
    people: shown.map(p => Object.assign({ id: p.id, n: p.n, k: p.k, x: p.x, c: p.c, pr: p.pr, all: p.all.map(a => [a[1], a[2]]) }, p.noPlace ? { noPlace: 1 } : {}, (dy => dy.length ? { day: dy } : {})(dayFor(p)), who(p.id), (nt => nt ? { nt } : {})(NIGHTPART ? ntFor(p) : null))),
    // rk: the kind of room the row's own words give (room-kind.js); the page works it out again from the same function when the room is gone into, and the check holds the two to the ledger row
    biz: hoodBiz.map(b => Object.assign({ id: b.BIZ_ID, n: b.Name, s: b.Sector, e: Number(b.Employee_Count) || 1 }, ROOMS ? { rk: ROOM_KIND(b.Name, b.Sector, true, ROOM_TRADES).kind } : {}, bizDetail(b))),
    pop: d ? { a: +d.Adults, st: +d.Students, se: +d.Seniors } : null
  };
}).sort((a, b) => (b.name === 'Grand Lake') - (a.name === 'Grand Lake') || b.lines - a.lines);

// ---------- neighborhood state: the engine's own row for each street this cycle (Neighborhood_Map) ----------
// The direction scale is the engine's. TrajectoryMomentum runs 0..10 with 5 neutral: up a notch on a growth cycle,
// down a notch on a decay cycle, a notch back toward 5 on a steady one (phase05-citizens/neighborhoodTrajectoryEngine.js;
// a blank cell is 5 there too). The page shows it as -5..+5 (builder 2026-11-14: "The scale slides 5 to -5", "A decline
// on a decline is a Notch"). Nothing here moves the scale: the cycle does.
let nmap = [];
try { nmap = rd('Neighborhood_Map').filter(r => String(r.Cycle) === CYCLE); } catch (e) { console.warn('world-view: no Neighborhood_Map in the dump; streets are drawn without their state'); }
const scaleTest = process.env.SCALE != null && process.env.SCALE !== '' ? Math.max(-5, Math.min(5, Math.round(Number(process.env.SCALE)) || 0)) : null;
if (scaleTest != null) console.warn('world-view: SCALE — every street is drawn at ' + scaleTest + ' on the direction scale. Do not publish this build.');
hoods.forEach(h => {
  const row = nmap.find(x => x.Neighborhood === h.name);
  if (row) {
    const m = row.TrajectoryMomentum === '' || row.TrajectoryMomentum == null ? 5 : Number(row.TrajectoryMomentum);
    if (isFinite(m)) h.state = { dir: String(row.NeighborhoodTrajectory || '').trim().toLowerCase(), scale: Math.max(-5, Math.min(5, Math.round(m) - 5)) };
    if (h.state && /^\d+$/.test(String(row.TrajectoryStartCycle))) h.state.since = Number(row.TrajectoryStartCycle);
  }
  if (scaleTest != null) h.state = { dir: scaleTest > 0 ? 'growth' : scaleTest < 0 ? 'decay' : 'steady', scale: scaleTest, test: 1 };
});
if (nmap.length) console.log('direction scale: ' + [5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5].map(n => { const at = hoods.filter(h => h.state && h.state.scale === n).map(h => h.name); return at.length ? (n > 0 ? '+' : '') + n + ' ' + at.join(', ') : ''; }).filter(Boolean).join(' | '));

// ---------- the street's numbers: its own Neighborhood_Map row for the cycle, and its Crime_Metrics row ----------
// Shown as the engine holds them, behind the top line (add-list 1 and 10). Nothing is drawn from them except the
// direction scale above: how a street should look for its nightlife, retail, noise, mood or crime is the builder's.
const NUM_MAP = ['Sentiment', 'NightlifeProfile', 'NoiseIndex', 'RetailVitality', 'EventAttractiveness', 'CrimeIndex', 'HousingPressure', 'MigrationFlow', 'MedianIncome', 'MedianRent', 'DemographicMarker', 'IncomeTier', 'EmployerCharacter', 'BoomIndex', 'District'];
// engine.399 (builder 2026-12-12, "Probably the reported pair"): the card shows the incidents called in and arrests ÷ them
// once the tab has them (NUM_CRIME_BEFORE for a dump from before the engine wrote the columns)
const NUM_CRIME = ['ReportedIncidents', 'PropertyCrimeIndex', 'ViolentCrimeIndex', 'ResponseTimeAvg', 'ReportedClearance', 'Trend', 'Hotspot', 'PressureRatio'];
const NUM_CRIME_BEFORE = ['IncidentCount', 'PropertyCrimeIndex', 'ViolentCrimeIndex', 'ResponseTimeAvg', 'ClearanceRate', 'Trend', 'Hotspot', 'PressureRatio'];
let crimeRows = []; try { crimeRows = rd('Crime_Metrics'); } catch (e) { console.warn('world-view: no Crime_Metrics in the dump; the street\'s numbers are shown without it'); }
hoods.forEach(h => {
  const pick = (row, cols) => { const o = {}; if (row) cols.forEach(c => { const v = String(row[c] == null ? '' : row[c]).trim(); if (v) o[c] = v; }); return o; };
  const m = pick(nmap.find(x => x.Neighborhood === h.name), NUM_MAP), cr = crimeRows.find(x => x.Neighborhood === h.name),
    c = pick(cr, cr && Object.prototype.hasOwnProperty.call(cr, 'ReportedIncidents') ? NUM_CRIME : NUM_CRIME_BEFORE);
  if (Object.keys(m).length || Object.keys(c).length) h.nums = { map: m, crime: c };
});

// ---------- the city's shape: which neighborhoods border which (Neighborhood_Map.Adjacent, District) ----------
// The sim holds no coordinates, only adjacency (the engine reads the same column into S.neighborhoodAdjacency). The
// overview map is a picture of that graph: neighborhoods that border each other are drawn near each other, by a
// spring layout with fixed starting places, so it is the same every build. It is not a street map of anywhere.
const cityMap = { xy: [], edges: [], d: [] };
{
  const idx = new Map(hoods.map((h, i) => [h.name, i])), seen = new Set(), n = hoods.length;
  hoods.forEach((h, i) => {
    const row = nmap.find(x => x.Neighborhood === h.name) || {};
    cityMap.d.push(String(row.District || '').trim());
    String(row.Adjacent || '').split(/\s*[,;|]\s*/).filter(Boolean).forEach(a => { const j = idx.get(a); if (j == null || j === i) return; const k = i < j ? i + '|' + j : j + '|' + i; if (!seen.has(k)) { seen.add(k); cityMap.edges.push(i < j ? [i, j] : [j, i]); } });
  });
  cityMap.edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const order = hoods.map((h, i) => i).sort((a, b) => (hoods[a].name < hoods[b].name ? -1 : 1)), P = [];
  order.forEach((i, k) => { const a = 2 * Math.PI * k / n; P[i] = [Math.cos(a), Math.sin(a)]; });
  const K = 0.55;
  for (let it = 0; it < 900; it++) {
    const F = P.map(() => [0, 0]), t = 0.12 * (1 - it / 900);
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { let dx = P[a][0] - P[b][0], dy = P[a][1] - P[b][1], d = Math.max(0.02, Math.hypot(dx, dy)), f = K * K / d; F[a][0] += dx / d * f; F[a][1] += dy / d * f; F[b][0] -= dx / d * f; F[b][1] -= dy / d * f; }
    cityMap.edges.forEach(e => { const dx = P[e[0]][0] - P[e[1]][0], dy = P[e[0]][1] - P[e[1]][1], d = Math.max(0.02, Math.hypot(dx, dy)), f = d * d / K; F[e[0]][0] -= dx / d * f; F[e[0]][1] -= dy / d * f; F[e[1]][0] += dx / d * f; F[e[1]][1] += dy / d * f; });
    for (let a = 0; a < n; a++) { const m = Math.hypot(F[a][0], F[a][1]); if (m > 0) { P[a][0] += F[a][0] / m * Math.min(m, t); P[a][1] += F[a][1] / m * Math.min(m, t); } }
  }
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
  let Q = P.map(p => [(p[0] - x0) / (x1 - x0 || 1), (p[1] - y0) / (y1 - y0 || 1)]);
  // room for the names: nudge apart any two that sit closer than a label needs (more across than down), then fit again
  for (let it = 0; it < 300; it++) for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const dx = Q[a][0] - Q[b][0], dy = Q[a][1] - Q[b][1], ox = 0.2 - Math.abs(dx), oy = 0.12 - Math.abs(dy);
    if (ox > 0 && oy > 0) { if (ox / 0.2 < oy / 0.12) { const s = (dx < 0 ? -1 : 1) * ox / 2 * 0.5; Q[a][0] += s; Q[b][0] -= s; } else { const s = (dy < 0 ? -1 : 1) * oy / 2 * 0.5; Q[a][1] += s; Q[b][1] -= s; } }
  }
  const qx = Q.map(p => p[0]), qy = Q.map(p => p[1]), a0 = Math.min.apply(null, qx), a1 = Math.max.apply(null, qx), b0 = Math.min.apply(null, qy), b1 = Math.max.apply(null, qy);
  cityMap.xy = Q.map(p => [Math.round((p[0] - a0) / (a1 - a0 || 1) * 1000) / 1000, Math.round((p[1] - b0) / (b1 - b0 || 1) * 1000) / 1000]);
}

// ---------- neighborhood character: every drawing choice hangs off a phrase in the canon file ----------
const STYLE = require('./hoods.js');
const canon = fs.readFileSync(path.join(__dirname, '..', 'docs', 'canon', 'INSTITUTIONS.md'), 'utf8');
const missing = [];
hoods.forEach(h => {
  const st = STYLE[h.name];
  if (!st) { missing.push('no drawing entry for neighborhood: ' + h.name); return; }
  if (!canon.includes(st.q)) missing.push(h.name + ': phrase not in INSTITUTIONS.md: ' + st.q);
  (st.set || []).forEach(k => { const n = STYLE.LANDMARKS[k]; if (n && !canon.includes(n)) missing.push(h.name + ': landmark not in INSTITUTIONS.md: ' + n); });
  if (st.look) { // the street's own dress (LOOK): each entry names the canon phrases it is read off
    if (!(st.look.why || []).length) missing.push(h.name + ': look with no canon phrase (why)');
    (st.look.why || []).forEach(w => { if (!canon.includes(w)) missing.push(h.name + ': look phrase not in INSTITUTIONS.md: ' + w); });
  }
});
// Each street's own dress (hoods.js `look`, STREET_CHARACTER `furn`; life-look.js draws it): on since 2026-12-12, when
// the pictures of all 22 streets got a yes. LOOK=0 builds the page without it, lot for lot the page before.
const LOOK = process.env.LOOK !== '0';
// Hood variety (2026-12-13): it rides on the look, so LOOK=0 leaves it off too. Its building dress is hoods.js TECH, by canon phrase; its pavement pieces are TECH_FURN, by the sheet's label.
// A street wears it by default once its entry carries `yes` (shown and approved, street by street); TECH=1 dresses every
// entry (a look-test of the ones not yet approved), TECH=0 none.
const TECH_ONLY_YES = process.env.TECH !== '1';
const techOn = n => LOOK && process.env.TECH !== '0' && !!(STYLE.TECH && STYLE.TECH[n]) && (!TECH_ONLY_YES || !!STYLE.TECH[n].yes);
const TECH = Object.keys(STYLE.TECH || {}).some(techOn);
if (TECH) Object.keys(STYLE.TECH || {}).filter(techOn).forEach(n => { // (read only with the switch: an idea left off never stops the build)
  const t = STYLE.TECH[n];
  if (!hoods.some(h => h.name === n)) missing.push('tech entry for a neighborhood not on the page: ' + n);
  if (!(t.why || []).length) missing.push(n + ': tech with no canon phrase (why)');
  (t.why || []).forEach(w => { if (!canon.includes(w)) missing.push(n + ': tech phrase not in INSTITUTIONS.md: ' + w); });
});
if (missing.length && require.main === module) { console.error(missing.join('\n')); process.exit(1); }

// ---------- parcels ----------
// A street is a row of parcels with stable ids. A business sits on one parcel, chosen here, not at random in the
// page: a ledger row that is a place in its own right (a stadium, a theater, city hall, a house of worship) gets
// its own kind of parcel; the rest take the street's ordinary parcels, biggest employer on the widest lot.
// When the ledger carries a parcel per business, read it here and skip the choosing.
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const DEF = { wall: 'stucco', tone: [30, 0.15, 0.5], h: [4, 9], w: [6, 11], gap: [0.6, 2.1], lit: 0.45, fill: 'box', trees: 0, slope: 0, neon: 0, set: [] };
// A firm of the boom, by the ledger's own Sector (Tech, Tech / Software, Civic Tech, Urban Systems Intelligence Firm,
// Coworking / Tech Hub, Biotech...). Its building is drawn as a workplace, not a shop (builder 2026-11-29, a still of
// West Oakland: "West Oakland doesn't look like a tech boom" — the sheet has it EmployerCharacter "campus", income tier 5,
// six such firms; each stood behind a striped awning). The rule is the Sector's, so it holds on any street.
const CAMPUS = /\btech\b|biotech|software|robotic|systems intelligence|\bAI\b|cloud infrastructure|analytics|community platform/i;
// [type, half-length of street it needs, sits at the far end instead of on a side]
function placeType(b) {
  if (/As Stadium/i.test(b.s)) return ['stadium', 0, true];
  if (b.n === 'Oakland Oaks') return ['arena', 27];
  if (/^Stadium/i.test(b.s)) return ['coliseum', 30];
  if (/Municipal Government/i.test(b.s)) return ['cityhall', 11];
  if (/Theater/i.test(b.s)) return ['theater', 10];
  if (/Cultural Center/i.test(b.s)) return ['cultural', 10];
  if (/Saloon/i.test(b.s)) return ['saloon', 6];
  if (/Faith|Church|Synagogue/i.test(b.s)) return ['faith', 8];
  if (/Farmers Market/i.test(b.s)) return ['market', 0];
  if (/Transit Hub/i.test(b.n)) return ['station', 7];
  if (b.n === 'Port of Oakland') return ['port', 0];
  return null;
}
// ---------- the rail line: which streets have a station, by the engine's own list ----------
// utilities/ensureTransitMetrics.js OAKLAND_BART_STATIONS gives each station's neighborhood (the list the chaos
// train's 'transit-served' filter reads). A street on it gets the line across it. Where the ledger has the station
// as a business (a Transit Hub), that place is the line and trains call there; elsewhere layout() holds ground for
// a bare crossing and trains run through. A waterside street gets none: the line would have to bridge the water.
const RAIL = {};
try { new Function(fs.readFileSync(path.join(__dirname, '..', 'utilities', 'ensureTransitMetrics.js'), 'utf8') + '\nreturn OAKLAND_BART_STATIONS;')().forEach(s => { (RAIL[s.neighborhood] = RAIL[s.neighborhood] || []).push(s.station); }); }
catch (e) { console.warn('world-view: station list not loaded (' + e.message + '); no rail lines drawn'); }
// ---------- homes: the active households of each neighborhood (Household_Ledger) ----------
// A home is a parcel of the street, or a unit of one, with one household on it, chosen in layout() the way a
// business's parcel is. Renters take units over the shops and in the plain buildings of the main street, dearer
// rent higher up; owners take houses: the ones a house street already has between its businesses, and otherwise
// the lots of a residential stretch the street runs on into past its last business, where a few houses are
// nobody's on record (the ledger is the tracked share of the city). Whoever a street has no unit or house for
// goes on the stretch too. Ids are not addresses and are not shown; ROLLOUT engine.345 is the ledger's side.
// When the ledger carries a parcel per household, read it in layout() and drop the choosing.
const hhByHood = {}, isOwned = h => /^own/i.test(String(h.HousingType || ''));
households.forEach(h => { if (String(h.Status || '').trim().toLowerCase() === 'active' && h.Neighborhood) (hhByHood[h.Neighborhood] = hhByHood[h.Neighborhood] || []).push(h); });
function homeRec(h) {
  let mem = []; try { mem = JSON.parse(h.Members || '[]'); } catch (e) { console.warn('household ' + h.HouseholdId + ': Members is not a list; the home is shown with nobody named'); }
  const o = { hh: h.HouseholdId, own: isOwned(h) ? 1 : 0, type: String(h.HouseholdType || ''), mem: (Array.isArray(mem) ? mem : []).map(id => [id, nameOf(id)]).filter(m => m[1]) };
  if (h.HeadOfHousehold) o.head = String(h.HeadOfHousehold);
  if (!o.own && Number(h.MonthlyRent) > 0) o.rent = Number(h.MonthlyRent);
  if (/^\d+$/.test(String(h.FormedCycle))) o.since = Number(h.FormedCycle);
  return o;
}
const r2 = x => Math.round(x * 100) / 100;
const BLOCK_MIN = 60; // a residential block is at least this long, however few tracked households stand on it
// ---------- a street's night out (work list I8; builder 2026-11-29: "Start with west Oakland , then holidays") ----------
// The sheet says when: Neighborhood_Map.FirstFriday / Holiday on the street's row for the cycle (the engine's calendar,
// phase02-world-state/getSimHoliday.js). The sheet says where and how much: the row's Scenes tags (`FirstFriday:4`,
// `Halloween:3`; authored canon). The tiers are the engine's own (applyCityDynamics.js applyHolidayModifiers_): a First
// Friday weight of 3 or more is the arts walk's epicentre, 1 or 2 spillover, none the citywide lift (said in the top
// line, nothing drawn). A holiday is drawn only on a street whose Scenes carry it; elsewhere it is said, not drawn. The name on the banner is the
// street's own world event when the week's ledger has one ("KONO First Friday Gallery Hop"), else the calendar's label.
// NIGHT=<FirstFriday|Halloween|...> draws every street as if the calendar said so (a look-test; the top line says so).
const nightTest = process.env.NIGHT || '';
if (nightTest) console.warn('world-view: NIGHT — every street is drawn as on ' + nightTest + '. A look-test: not the week\'s own calendar.');
{
  let CAL = {}; try { CAL = require('../phase02-world-state/getSimHoliday.js').SIM_HOLIDAYS || {}; } catch (e) { console.warn('world-view: the calendar\'s holiday labels not read (' + e.message + ')'); }
  const labelOf = n => { const k = Object.keys(CAL).find(c => CAL[c].name === n); return k && CAL[k].label ? String(CAL[k].label) : n.replace(/([a-z])([A-Z])/g, '$1 $2'); };
  hoods.forEach(h => {
    const row = nmap.find(x => x.Neighborhood === h.name); if (!row) return;
    const scenes = {}; String(row.Scenes || '').split(',').forEach(t => { const m = t.trim().match(/^([A-Za-z]+):(\d+)$/); if (m) scenes[m[1]] = +m[2]; });
    const rowHol = String(row.Holiday || '').trim(), ff = /^true$/i.test(String(row.FirstFriday)) || nightTest === 'FirstFriday';
    const hol = nightTest && nightTest !== 'FirstFriday' ? nightTest : rowHol && rowHol !== 'none' ? rowHol : '';
    let night = null;
    // a holiday the street's Scenes do not carry is still the calendar's week: said in the top line, nothing drawn (weight 0, as a First Friday off the walk is)
    if (hol) night = { n: hol, label: labelOf(hol), w: scenes[hol] || 0 };
    // a First Friday that outweighs (or ties) the holiday is the night; a holiday it displaced that the Scenes do not dress is still said (also)
    if (ff && (!night || (scenes.FirstFriday || 0) >= night.w)) night = Object.assign({ n: 'FirstFriday', label: 'First Friday', w: scenes.FirstFriday || 0 }, night && !night.w ? { also: night.label } : {});
    if (night) { if (nightTest) night.test = 1; h.night = night; }
  });
}
// The street's own character: Neighborhood_Map.EmployerCharacter, by label and never by neighbourhood (the engine's rule
// for the same column, applyCityDynamics.js HOOD_CHARACTER_BY_EMPLOYER). A label with no row here draws as before.
// campus (work list I9; builder 2026-11-29, of a still of West Oakland: "West Oakland doesn't look like a tech boom",
// then "Start with west Oakland"): canon has "warehouses and rail yards that became the first campuses ... a working
// landscape that got rich ... brick and crane, not glass" (docs/canon/INSTITUTIONS.md). So on a campus street a brick
// building nobody on record lives or trades in is drawn as a converted works (wall 'works', mark wk), and so is a firm
// of the boom's (mark c). How many of the untracked buildings, and how many of their windows are lit: the sheet's own BoomIndex (0..1) is the share.
// lofts: the street's other brick buildings, the homes and shops, are the same old sheds lived and traded in (wall
// 'loft': the works' factory sash with rooms behind it) — the builder's to rule; false keeps them plain brick. Every lot between a street's gates is somebody's on record (West Oakland:
// the 11 untracked lots stand past its two ends), so the landscape itself is drawn behind the row: lay.back, a line
// of big works on each landward side, taller than the street's own buildings; BoomIndex is again the share of the
// line that is built and of its windows that are lit. Their sizes (BACK) are drawing numbers, the builder's to change. The engine's campus texture lines speak of students and lectures; nothing
// here is drawn from those.
const STREET_CHARACTER = { campus: { works: true, lofts: true } };
// What stands on a street's pavement (LOOK), by the same label and never by neighbourhood. One row a label of the
// sheet's column; a label with no row gets a bench and a bin. The shapes are life-look.js's; nothing is lettered.
//   kerb: along the kerb between the lamps        shop: at the front of a business (food: where food or drink is sold)
const STREET_FURN = {
  institutional: { kerb: ['flag', 'bollard', 'stoneplanter', 'bench', 'bin'], shop: ['planter'] },
  clinic: { kerb: ['bench', 'bin'], shop: [] },
  'schools-retail': { kerb: ['schoolsign', 'bikerack', 'bench', 'bin'], shop: ['aboard', 'planter'] },
  campus: { kerb: ['bikerack', 'bench', 'planter', 'bin'], shop: ['planter'], food: ['table'] },
  'transit-retail': { kerb: ['bikerack', 'shelter', 'bin', 'planter'], shop: ['aboard', 'crate'], food: ['table'] },
  nightlife: { kerb: ['bin', 'planter', 'bikerack'], shop: ['planter'], food: ['table', 'table'] },
  professional: { kerb: ['bench', 'boxball', 'bin'], shop: ['boxball', 'planter'], food: ['table'] },
  residential: { kerb: ['bench', 'bikerack', 'bin'], shop: ['planter'] },
  retail: { kerb: ['bench', 'planter', 'bin', 'bikerack'], shop: ['aboard', 'planter', 'crate'], food: ['table'] },
  medical: { kerb: ['bench', 'boxball', 'bin'], shop: ['boxball'] },
  'family-retail': { kerb: ['bin', 'bikerack'], shop: ['crate', 'crate', 'aboard'], food: ['crate', 'table'] },
  mixed: { kerb: ['bench', 'bin'], shop: ['aboard'] },
  'village-retail': { kerb: ['barrel', 'bench'], shop: ['barrel', 'aboard'] },
  'service-labor': { kerb: ['bin', 'bikerack'], shop: ['crate'] },
  arts: { kerb: ['banner', 'drum', 'bikerack', 'bin'], shop: ['aboard', 'planter'], food: ['table'] },
  stadium: { kerb: ['banner', 'bollard', 'bench', 'bin'], shop: ['planter'], food: ['table'] },
  construction: { kerb: ['cone', 'bin', 'barrier'], shop: [], lot: 'hoarding' }
};
const BACK = { w: [26, 42], h: [15, 22], d: [18, 26], gap: [5, 14], off: 16 }; // metres: along the street, tall, deep, between two, behind the pavement's back edge
// Hood variety (TECH): what stands on the pavement and over it, by the sheet's own Neighborhood_Map.BoomExposure (one
// value a street today: born West Oakland, anchor Baylight, new-build Brooklyn), never by neighbourhood; a street gets
// it only where hoods.js TECH has an entry for it too. Shapes are life-tech.js's; nothing is lettered, nothing is an event.
//   robot: a small delivery robot going up and down a clear stretch of the kerb   drone: a delivery drone between two roofs
//   sensor: a sensor pod on a lamp post   dock: a robot's charging bay at the kerb   kiosk: an unlettered light post
//   pillar: a slim light post   canopy: a bench under a solar canopy   edge: a lit line along the water's edge
//   charger: a car charging post beside a parked car   locker: a parcel locker at a door
const TECH_FURN = { born: ['robot', 'drone', 'sensor', 'dock', 'kiosk'], anchor: ['pillar', 'canopy', 'edge'], 'new-build': ['charger', 'locker'] };
const TECH_BLOCK = { w: [18, 30], h: [24, 34], d: [16, 22], gap: [10, 22], off: 56, fill: [16, 24] }; // metres: a new block's length, height, depth, the space between two, how far behind the pavement's back edge the far line stands, the height of one in an empty spot of the back row
function layout(H) {
  const ST = Object.assign({}, DEF, STYLE[H.name]);
  const r = rng(hash(H.name + '|parcels')), rr = a => a[0] + r() * (a[1] - a[0]);
  const water = ST.water ? ST.water.side : 0, sides = water ? [-water] : [-1, 1];
  const sideStyle = s => (s < 0 && ST.left ? Object.assign({}, ST, ST.left) : ST);
  const places = [], ordinary = [];
  H.biz.forEach((b, i) => { const t = placeType(b); if (t) places.push({ i, type: t[0], half: t[1], end: !!t[2] }); else ordinary.push(i); });
  if (RAIL[H.name] && !water && !places.some(p => p.type === 'station')) places.push({ type: 'rail', half: 7, end: false }); // a crossing with no business of its own
  const onStreet = places.filter(p => p.half > 0);
  const need = onStreet.reduce((a, p) => a + p.half * 2 + 6, 0);
  const L = Math.max(110, H.people.length * 2.2 + 30, (ordinary.length * 15 + need) / sides.length + 40);
  // places take their ground first, spread down the street, alternating sides
  onStreet.forEach((p, k) => {
    p.z = r2(-L * (k + 1) / (onStreet.length + 1));
    p.s = p.type === 'station' || p.type === 'rail' ? 0 : p.type === 'coliseum' && !water ? -1 : sides[k % sides.length];
  });
  const held = (s, a, b) => onStreet.some(p => (p.s === 0 || p.s === s) && a < p.z + p.half && b > p.z - p.half);
  const parcels = [], ends = {}, counts = {};
  sides.forEach(s => {
    const st = sideStyle(s); let z = 42, k = 0;
    while (z > -L - 30) { const w = rr(st.w), g = rr(st.gap); if (!held(s, z - w, z)) parcels.push({ id: slug(H.name) + '-' + (s < 0 ? 'w' : 'e') + String(++k).padStart(2, '0'), s, z: z - w / 2, w, st }); z -= w + g; }
    ends[s] = z; counts[s] = k;
  });
  const cand = parcels.filter(p => p.z < 4 && p.z > -L + 6);
  const K = Math.min(ordinary.length, cand.length);
  if (K < ordinary.length) console.warn(H.name + ': ' + (ordinary.length - K) + ' businesses without a parcel');
  const chosen = []; for (let k = 0; k < K; k++) chosen.push(cand[Math.floor((k + 0.5) * cand.length / K)]);
  chosen.sort((a, b) => b.w - a.w);
  ordinary.slice().sort((a, b) => H.biz[b].e - H.biz[a].e || (H.biz[a].id < H.biz[b].id ? -1 : 1)).slice(0, K).forEach((bi, k) => { chosen[k].b = bi; });
  const station = onStreet.find(p => p.type === 'station');
  // lit windows follow the direction scale: 14% of the street's own share for each notch (0.3 of it at -5, 1.7 at +5), kept to steps of 0.05 so streets share wall tiles
  const sc = H.state ? H.state.scale : 0, lit = v => sc ? Math.round(Math.max(0.05, Math.min(0.95, v * (1 + 0.14 * sc))) * 20) / 20 : v;
  // LOOK: a building takes one of the street's wall colours (hoods.js look.tones; a side with a style of its own keeps
  // that side's), by a draw of its own so the lots fall where they did; the blocks by a station are new housing
  // ("new housing above the platform"), not office glass, and a street of new build wears it throughout.
  const LK = LOOK ? ST.look || {} : {}, rT = rng(hash(H.name + '|tones')), flatT = [[40, 0.1, 0.8], [200, 0.1, 0.74], [28, 0.28, 0.66], [0, 0, 0.84]];
  const toneOf = (p, st) => { const k = rT(), pal = p.s < 0 && ST.left ? st.tones : LK.tones; return pal && pal.length ? pal[Math.floor(k * pal.length)] : st.tone; };
  const out = parcels.map(p => {
    const st = p.st, b = p.b != null ? H.biz[p.b] : null, near = station && Math.abs(p.z - station.z) < 38, tn = toneOf(p, st), kF = rT();
    const o = { id: p.id, s: p.s, z: r2(p.z), w: r2(p.w) };
    if (st.fill === 'house' && !b) { o.k = 'h'; o.h = r2(rr(st.h)); o.d = r2(7 + r() * 2); o.tone = tn; o.lit = lit(st.lit); o.tr = st.trees; return o; }
    o.k = 'b'; o.d = r2(8 + r() * 5); o.wall = near ? (LOOK ? 'flats' : 'glass') : st.wall; o.tone = near ? (LOOK ? flatT[Math.floor(kF * flatT.length)] : [200, 0.2, 0.6]) : tn;
    if (LOOK && !near && LK.wall && !(p.s < 0 && ST.left)) o.wall = LK.wall;
    o.h = r2(near ? 15 + r() * 8 : b ? (st.fill === 'house' ? 4.6 + r() * 1.4 : st.h[0] + Math.min(st.h[1] - st.h[0], Math.sqrt(b.e) * 1.3)) : rr(st.h));
    const camp = !!b && CAMPUS.test(String(b.s || ''));
    o.lit = lit(camp ? 0.85 : near ? 0.45 : b ? Math.max(st.lit, 0.45) : st.lit); o.tr = st.trees; o.neon = st.neon;
    if (b) o.b = p.b;
    if (camp) o.c = 1; // (the floors lit: people at work)
    return o;
  });
  // ---------- homes ----------
  // Its own seeded numbers, so the main street's parcels, businesses and landmark places are laid out exactly as
  // they were before homes. (Scenery that stands at a share of the street's length moves with a longer street.)
  const rH = rng(hash(H.name + '|homes')), rrH = a => a[0] + rH() * (a[1] - a[0]);
  const byId = (a, b) => (a.HouseholdId < b.HouseholdId ? -1 : 1), rentOf = h => Number(h.MonthlyRent) || 0;
  const hhs = (hhByHood[H.name] || []).slice().sort(byId), homes = [];
  const put = (h, lot, unit) => { const rec = homeRec(h); rec.lot = lot.id; if (unit) rec.unit = unit; homes.push(rec); (lot.hm = lot.hm || []).push(homes.length - 1); };
  const even = (list, n) => { const pick = []; for (let k = 0; k < n; k++) pick.push(list[Math.floor((k + 0.5) * list.length / n)]); return pick; };
  const inMain = p => p.z < 4 && p.z > -L + 6;
  const renters = hhs.filter(h => !isOwned(h)).sort((a, b) => rentOf(b) - rentOf(a) || byId(a, b)), owners = hhs.filter(isOwned);
  // units: floors by the building's height (the ground floor too where no business has it), units a floor by its width
  const blds = out.filter(o => o.k === 'b' && inMain(o)).sort((a, b) => b.z - a.z || a.s - b.s).map(o => { const fl = Math.max(1, Math.round(o.h / 3.3)), per = Math.max(1, Math.round(o.w / 6.5)), g = o.b != null ? 1 : 0; return { o, per, g, cap: (fl - g) * per }; });
  const slots = [], maxCap = blds.reduce((m, x) => Math.max(m, x.cap), 0);
  for (let round = 0; slots.length < renters.length && round < maxCap; round++) {
    const avail = blds.filter(x => x.cap > round), need = renters.length - slots.length;
    (need >= avail.length ? avail : even(avail, need)).forEach(x => slots.push({ o: x.o, fl: x.g + 1 + Math.floor(round / x.per), unit: (x.g + 1 + Math.floor(round / x.per)) + String.fromCharCode(97 + round % x.per) }));
  }
  slots.map((x, k) => [x, k]).sort((a, b) => b[0].fl - a[0].fl || a[1] - b[1]).forEach((x, k) => put(renters[k], x[0].o, x[0].unit));
  let left = renters.slice(slots.length);
  // houses the street already has: owners first, then any renter with no unit
  const houses = out.filter(o => o.k === 'h' && inMain(o)).sort((a, b) => b.z - a.z || a.s - b.s);
  const own1 = Math.min(owners.length, houses.length); even(houses, own1).forEach((o, k) => put(owners[k], o));
  const spare = houses.filter(o => !o.hm), rent1 = Math.min(left.length, spare.length); even(spare, rent1).forEach((o, k) => put(left[k], o));
  left = owners.slice(own1).concat(left.slice(rent1));
  // The residential block (builder 2026-11-15: "I thought it was a new block not on the Main Street"): a street of
  // its own beside the main one, reached from it, never part of it. House lots, one household each (the owners the
  // main street had no house for, and any renter it had no unit for), with houses nobody on record lives in among
  // them: the ledger is the tracked share of the city. The main street is left exactly as it was before homes.
  let block = null;
  if (left.length) {
    // lots are kept narrow so the block stays walkable: terraced where the main street is dense, brick or glass,
    // a house street's own lots a little narrower, detached houses elsewhere. No water: the block is inland of it.
    const hs = sideStyle(sides[0]), row = hs.fill !== 'house' && (hs.gap[1] <= 1 || hs.wall === 'glass' || hs.wall === 'brick');
    const dim = hs.fill === 'house' ? { w: [hs.w[0] * 0.8, hs.w[1] * 0.8], g: hs.gap, h: hs.h } : row ? { w: [6, 7.5], g: [0.1, 0.4], h: [6, 8.5] } : { w: [8, 10], g: [0.5, 1.2], h: [4, 5.6] };
    const bs = [-1, 1], cur = { '-1': 42, 1: 42 }, kk = { '-1': 0, 1: 0 }, bout = [], lots = [];
    const rBT = rng(hash(H.name + '|block-tones'));
    const lot = s => { const w = rrH(dim.w), g = rrH(dim.g), o = { id: slug(H.name) + '-r' + (s < 0 ? 'w' : 'e') + String(++kk[s]).padStart(2, '0'), s, z: r2(cur[s] - w / 2), w: r2(w), k: 'h', h: r2(rrH(dim.h)), d: r2(7 + rH() * 2), tone: LK.tones && !ST.left ? LK.tones[Math.floor(rBT() * LK.tones.length)] : hs.tone, lit: lit(Math.max(hs.lit, 0.45)), tr: Math.max(hs.trees || 0, 0.35), res: 1 }; cur[s] -= w + g; bout.push(o); return o; };
    bs.forEach(s => { while (cur[s] > 4) lot(s); });                       // houses behind where the block is entered
    const n = left.length + Math.max(2, Math.round(left.length * 0.15));   // a sixth more lots than households, at least two
    for (let i = 0; lots.length < n || Math.max(cur[-1], cur[1]) > -BLOCK_MIN + 6; i++) lots.push(lot(bs[i % 2])); // and never a block shorter than BLOCK_MIN
    even(lots, left.length).forEach((o, k) => put(left[k], o));
    const LB = -Math.min(cur[-1], cur[1]) + 2;
    bs.forEach(s => { while (cur[s] > -LB - 30) lot(s); });                // houses beyond its far end
    block = { L: r2(LB), Lm: r2(LB), water: 0, slope: ST.slope || 0, parcels: bout, places: [] };
  }
  const nm = (H.nums && H.nums.map) || {}, chr = STREET_CHARACTER[String(nm.EmployerCharacter || '').trim()];
  if (chr && chr.works) {
    const boom = Math.max(0, Math.min(1, Number(nm.BoomIndex) || 0)), rw = rng(hash(H.name + '|works'));
    out.forEach(o => {
      if (o.k !== 'b' || o.wall !== 'brick') return;
      if (o.c) { o.wall = 'works'; return; }
      if (o.b != null || o.hm) { if (chr.lofts) o.wall = 'loft'; return; }
      if (rw() < boom) { o.wall = 'works'; o.wk = 1; o.lit = Math.max(o.lit, Math.round(boom * 20) / 20); } // (its floors lit to the same share: people at work)
      else if (chr.lofts) o.wall = 'loft';
    });
  }
  let back = null;
  if (chr && chr.works) {
    const boom = Math.max(0, Math.min(1, Number(nm.BoomIndex) || 0)), rb = rng(hash(H.name + '|back')), span = a => a[0] + rb() * (a[1] - a[0]);
    back = [];
    (water ? [-water] : [-1, 1]).forEach(s => {
      for (let z = 30 - rb() * 20; z > -(L + 30);) {
        const w = r2(span(BACK.w)), h = r2(span(BACK.h)), d = r2(span(BACK.d)), g = span(BACK.gap), built = rb() < boom, zc = r2(z - w / 2);
        // not across a rail line, a station or a big place on its side
        const clear = !places.some(p => p.z != null && (p.type === 'rail' || p.type === 'station' ? Math.abs(p.z - zc) < w / 2 + 14 : p.half >= 20 && p.s === s && Math.abs(p.z - zc) < w / 2 + p.half + 6));
        if (built && clear) back.push({ s, z: zc, w, h, d, lit: Math.round(boom * 20) / 20 });
        z -= w + g;
      }
    });
  }
  const furn = LOOK ? STREET_FURN[String(nm.EmployerCharacter || '').trim()] || { kerb: ['bench', 'bin'], shop: [] } : undefined;
  // Hood variety (TECH): the street's canon entry (hoods.js TECH) and its sheet label (TECH_FURN by BoomExposure), both.
  let tech;
  const TS = techOn(H.name) && STYLE.TECH[H.name], expT = TS ? String((nmap.find(x => x.Neighborhood === H.name) || {}).BoomExposure || '').trim() : '';
  const TF = TS && TECH_FURN[expT], boomT = Math.max(0, Math.min(1, Number(nm.BoomIndex) || 0));
  if (TS && TF && boomT > 0) {
    tech = { why: TS.why.slice(), exp: expT, furn: TF.slice(), boom: boomT };
    ['pavilions', 'bridge', 'fins', 'gardens'].forEach(k => { if (TS[k]) tech[k] = 1; });
    if (TS.blocks) {
      // new blocks: in the back row's empty spots (the same walk as the back row, its own stream read again, so the row
      // is as it was) and a line further back, a share BoomIndex of it built; all on a stream of their own
      const rb = rng(hash(H.name + '|back')), span = a => a[0] + rb() * (a[1] - a[0]), rt = rng(hash(H.name + '|tech-blocks')), tsp = a => a[0] + rt() * (a[1] - a[0]);
      const clearOf = (s, zc, w) => !places.some(p => p.z != null && (p.type === 'rail' || p.type === 'station' ? Math.abs(p.z - zc) < w / 2 + 14 : p.half >= 20 && p.s === s && Math.abs(p.z - zc) < w / 2 + p.half + 6));
      const blocks = [];
      (water ? [-water] : [-1, 1]).forEach(s => {
        for (let z = 30 - rb() * 20; z > -(L + 30);) {
          const w = r2(span(BACK.w)); span(BACK.h); const d = r2(span(BACK.d)), g = span(BACK.gap), built = rb() < boomT, zc = r2(z - w / 2);
          if (back && !built && clearOf(s, zc, w) && zc < 10 && zc > -L) blocks.push({ s, z: zc, w: r2(w - 4), h: r2(tsp(TECH_BLOCK.fill)), d, x: BACK.off });
          z -= w + g;
        }
        for (let z = 20 - rt() * 30; z > -(L + 40);) {
          const w = r2(tsp(TECH_BLOCK.w)), h = r2(tsp(TECH_BLOCK.h)), d = r2(tsp(TECH_BLOCK.d)), g = tsp(TECH_BLOCK.gap), zc = r2(z - w / 2);
          if (rt() < boomT && clearOf(s, zc, w)) blocks.push({ s, z: zc, w, h, d, x: TECH_BLOCK.off });
          z -= w + g;
        }
      });
      tech.blocks = blocks;
    }
  }
  return { furn, tech, back: back || undefined, L: r2(L), Lm: r2(L), water, slope: water ? 0 : ST.slope, parcels: out, places: places.map(p => ({ b: p.i, type: p.type, half: p.half, s: p.s, z: p.z, end: p.end })), homes, block };
}
hoods.forEach(h => { const lay = layout(h); h.homes = lay.homes; delete lay.homes; if (lay.block) h.block = lay.block; delete lay.block; h.lay = lay; if (RAIL[h.name]) h.rail = RAIL[h.name]; });
const homesElsewhere = []; Object.keys(hhByHood).forEach(n => { if (!hoods.some(h => h.name === n)) hhByHood[n].forEach(h => homesElsewhere.push({ hh: h.HouseholdId, hood: n })); });
hoods.forEach(h => h.people.forEach(p => { if (p.runs) { const i = h.biz.findIndex(x => p.runs.some(rn => rn.id === x.id)); if (i >= 0) p.at = i; p.runs = p.runs.map(rn => ({ n: rn.n, hood: rn.hood })); } }));

// ---------- staff: who the roster has working at a business on the street they are shown on ----------
// Employment_Roster Active rows (BIZ_ID, POP_ID). A person shown on the same street as the business they work at
// carries wk (its index in the street's businesses) and now and then goes and stands outside it (life-people.js).
// Someone who runs the place (Key_Personnel) already stands outside it and carries at, not wk.
const rosterBy = new Map();
try { rd('Employment_Roster').forEach(r => { if (String(r.Status || '').trim().toLowerCase() !== 'active' || !r.POP_ID || !r.BIZ_ID) return; if (!rosterBy.has(r.POP_ID)) rosterBy.set(r.POP_ID, []); rosterBy.get(r.POP_ID).push(r.BIZ_ID); }); } catch (e) { console.warn('world-view: no Employment_Roster in the dump; nobody is shown going to work'); }
hoods.forEach(h => h.people.forEach(p => { const ids = rosterBy.get(p.id) || [], i = h.biz.findIndex(b => ids.includes(b.id)); if (i >= 0 && p.at !== i) p.wk = i; }));

// ---------- chaos cars: the week's Chaos_Cars rows, as the world summary printed them ----------
// Chaos_Cars is not a beats tab. buildWorldSummary.js prints the cycle's rows as a table under "## Chaos Events",
// with the narrative seeds below it; that file is read here, never the sheet. Each row goes on the street it
// hit: a neighborhood's own street, the street its business stands on, the street its citizen is shown on (or
// lives on, by the ledger). A row that lands on none of the 22 streets is listed in data.chaos.elsewhere, not drawn.
// Vehicle names are the engine's own (utilities/chaosCarsConfig.js displayName).
const CHAOS_NAMES = {};
try { require('../utilities/chaosCarsConfig.js').VEHICLE_CONFIGS.forEach(v => { CHAOS_NAMES[v.name] = v.displayName; }); } catch (e) { console.warn('world-view: chaos car names not loaded (' + e.message + '); the row\'s own key is shown'); }
function chaosRows(cycle) {
  const f = path.join(__dirname, '..', 'output', 'world_summary_c' + cycle + '.md');
  if (!fs.existsSync(f)) return null;
  const m = /^## Chaos Events[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(fs.readFileSync(f, 'utf8'));
  if (!m) return null;
  const rows = [], seeds = {};
  m[1].split('\n').forEach(l => {
    const c = l.split('|').map(x => x.trim());
    if (l.startsWith('|') && c.length >= 7 && /^[a-z_]+$/.test(c[1])) rows.push({ v: c[1], o: c[2], target: c[3], metric: c[4] === '—' ? '' : c[4], mag: c[5] === '—' ? '' : c[5] });
    const sd = /^- ([a-z_]+) → (.+?): (.+)$/.exec(l); if (sd) seeds[sd[1] + '|' + sd[2]] = sd[3].trim();
  });
  rows.forEach(r => { const tm = /^(\w+)\s+(.+?)(?:\s+\(T(\d)\))?$/.exec(r.target) || []; r.scope = tm[1] || ''; r.id = tm[2] || ''; r.seed = seeds[r.v + '|' + r.id] || ''; });
  return rows;
}
// governance.63 Task 7: the tab itself, from the beat dump, when the dump carries it and is at this cycle. The summary
// scrape above stays as the fallback for a dump made before the tab was added.
function chaosRowsFromDump(cycle) {
  const f = BEATS + 'Chaos_Cars.jsonl';
  let meta = null; try { meta = JSON.parse(fs.readFileSync(BEATS + 'meta.json', 'utf8')); } catch (e) { return null; }
  if (!meta || Number(meta.cycle) !== Number(cycle) || !meta.rows || !('Chaos_Cars' in meta.rows) || !fs.existsSync(f)) return null;
  return fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).filter(r => String(r.CycleId) === String(cycle))
    .map(r => ({ v: String(r.VehicleType || ''), o: String(r.DiceOutcome || ''), scope: String(r.TargetScope || ''), id: String(r.TargetId || ''),
      metric: String(r.PrimaryMetric || ''), mag: String(r.MetricMagnitude == null ? '' : r.MetricMagnitude), seed: String(r.ChaosNarrativeSeed || '').trim() }));
}
const chaosRead = chaosRowsFromDump(CYCLE) || chaosRows(CYCLE), chaosElsewhere = [];
hoods.forEach(h => { h.chaos = []; });
(chaosRead || []).forEach(r => {
  const ev = { v: r.v, n: CHAOS_NAMES[r.v] || r.v.replace(/_/g, ' '), o: r.o, scope: r.scope, id: r.id };
  if (r.metric) ev.metric = r.metric; if (r.mag) ev.mag = r.mag; if (r.seed) ev.seed = r.seed;
  let h = null;
  if (r.scope === 'neighborhood') { ev.to = r.id; h = hoods.find(x => x.name === r.id); }
  else if (r.scope === 'business') { const row = bizById.get(r.id); if (row) { ev.to = row.Name; h = hoods.find(x => x.name === row.Neighborhood); const bi = h ? h.biz.findIndex(x => x.id === r.id) : -1; if (bi >= 0) ev.b = bi; } }
  else if (r.scope === 'citizen') { ev.to = nameOnRecord(r.id) || r.id; h = hoods.find(x => x.people.some(p => p.id === r.id)); if (h) ev.p = r.id; else { const L = ledger.get(r.id); h = L && hoods.find(x => x.name === String(L.Neighborhood || '').trim()); } }
  else if (r.scope === 'port') { ev.to = r.id; h = hoods.find(x => x.biz.some(b => b.n === r.id)); const pi = h ? h.biz.findIndex(b => b.n === r.id) : -1; if (pi >= 0) ev.b = pi; }
  else ev.to = r.id;
  if (r.v === 'bart_train') {
    // a train is on a line: the citizen's home street if the line crosses it (the engine draws them from the served hoods), else nowhere
    const lined = x => x && x.lay.places.some(p => p.type === 'station' || p.type === 'rail');
    if (r.scope === 'citizen') { const L = ledger.get(r.id), home = L && hoods.find(x => x.name === String(L.Neighborhood || '').trim()); if (lined(home)) { h = home; if (!home.people.some(p => p.id === r.id)) delete ev.p; else ev.p = r.id; } }
    if (!lined(h)) h = null;
  }
  if (h) h.chaos.push(ev); else chaosElsewhere.push(ev);
});
// CHAOS_TEST=<street> puts one of every road vehicle on that street to look at the shapes. Never for a published build.
if (process.env.CHAOS_TEST) {
  const th = hoods.find(x => x.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') === process.env.CHAOS_TEST);
  if (th) { th.chaos = Object.keys(CHAOS_NAMES).map(v => ({ v, n: CHAOS_NAMES[v], o: 'look_test', scope: 'neighborhood', id: th.name, to: th.name, test: 1 })); console.warn('world-view: CHAOS_TEST — ' + th.name + ' carries made-up chaos cars. Do not publish this build.'); }
}

// ---------- who knows whom: Relationship_Bonds, the bond engine's master state ----------
// One row a pair: BondType, Intensity 0..10, Status. The page carries every active bond between two citizen ids
// where at least one of them is on a street this week (the wake tells a citizen about active bonds only:
// lib/wakePerception.js loadBonds). A row whose second party is not a citizen id (a bare name, an off-camera
// partner) cannot be shown and is counted in the log. The engine records the tie, not a meeting: two people
// stopping to talk on a street is drawn from the tie (life-people.js), never stated as something that happened.
// What did happen is a saved conversation (scripts/citizen-exchange.js writes output/exchanges/, one bonded pair a
// day): the pair's latest one, at or before the dumped cycle, rides on their tie with its week, word for word.
let bondRows = null;
try { bondRows = rd('Relationship_Bonds'); } catch (e) { console.warn('world-view: no Relationship_Bonds in the dump; nobody is shown knowing anybody'); }
const shownAt = new Map(); hoods.forEach(h => h.people.forEach(p => shownAt.set(p.id, h.name)));
const isPop = v => /^POP-\d+$/.test(String(v || ''));
const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
const EXCHANGES = path.join(__dirname, '..', 'output', 'exchanges');
function talksRead(cycle) {
  const latest = new Map();
  let files = []; try { files = fs.readdirSync(EXCHANGES).sort(); } catch (e) { return latest; }
  files.forEach(f => {
    const m = /^exchange_c(\d+)_(\d{4}-\d{2}-\d{2})_conversation\.md$/.exec(f); if (!m || !(Number(m[1]) <= Number(cycle))) return;
    const text = fs.readFileSync(path.join(EXCHANGES, f), 'utf8'), pm = /^- participants: (.+)$/m.exec(text);
    const ps = pm ? pm[1].split(' | ').map(x => /^(POP-\d+) (.+)$/.exec(x.trim())) : [];
    if (ps.length !== 2 || ps.some(x => !x)) { console.warn('world-view: ' + f + ' does not name two citizens; left off the page'); return; }
    const lines = []; let stray = 0;
    text.split('\n').forEach(l => { const lm = /^\*\*(.+?):\*\* (.*)$/.exec(l); if (!lm) return; const i = lm[1] === ps[0][2] ? 0 : lm[1] === ps[1][2] ? 1 : -1; if (i < 0) stray++; else lines.push([i, lm[2].trim()]); });
    if (stray || !lines.length) { console.warn('world-view: ' + f + ' has lines from someone other than its two citizens, or none; left off the page'); return; }
    const key = pairKey(ps[0][1], ps[1][1]), prev = latest.get(key), at = [Number(m[1]), m[2]];
    if (!prev || prev.at[0] < at[0] || (prev.at[0] === at[0] && prev.at[1] < at[1])) latest.set(key, { at, ids: [ps[0][1], ps[1][1]], lines, f });
  });
  return latest;
}
const talks = bondRows ? talksRead(CYCLE) : new Map();
const ties = [], offStreet = {}, tieSkips = { notCitizen: 0, noName: 0, talksNoTie: 0 };
(bondRows || []).forEach(r => {
  if (String(r.Status || '').trim().toLowerCase() !== 'active') return;
  if (!isPop(r.CitizenA) || !isPop(r.CitizenB)) { tieSkips.notCitizen++; return; }
  const a = r.CitizenA, b = r.CitizenB;
  if (a === b || (!shownAt.has(a) && !shownAt.has(b))) return;
  const other = shownAt.has(a) ? (shownAt.has(b) ? null : b) : a;
  if (other) { const nm = nameOf(other); if (!nm) { tieSkips.noName++; return; } offStreet[other] = nm; }
  const t = { a, b, t: String(r.BondType || '').trim().toLowerCase(), i: Number(r.Intensity) || 0 };
  const note = String(r.Notes || '').replace(/^seeded\s*/, '').trim(); if (note) t.note = note;
  if (/^\d+$/.test(String(r.CycleCreated))) t.since = Number(r.CycleCreated);
  if (/^\d+$/.test(String(r.LastUpdate))) t.up = Number(r.LastUpdate);
  const tk = talks.get(pairKey(a, b));
  if (tk) { t.talk = { c: tk.at[0], lines: tk.lines.map(l => [tk.ids[l[0]] === a ? 0 : 1, l[1]]) }; tk.used = true; }
  ties.push(t);
});
talks.forEach(tk => { if (!tk.used && tk.ids.some(id => shownAt.has(id))) tieSkips.talksNoTie++; });

// ---------- the week's notices: faith events and the sports feed ----------
// Faith_Ledger holds each faith event of the cycle (organization, what happened, where, how many came);
// Oakland_Sports_Feed holds the week's sports rows, each with the neighborhood it lands on (HomeNeighborhood).
// A row of this cycle goes on its neighborhood's street as a notice: at the organization's own building when the
// ledger has it as a business there, else on the pavement. Every word shown is the row's. A row whose neighborhood
// is not one of the streets is listed in data.notesElsewhere, not drawn.
hoods.forEach(h => { h.notes = []; });
const notesElsewhere = [], ws = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim(), dash = v => { v = ws(v); return v === '-' ? '' : v; };
const faithOrg = new Map(); try { rd('Faith_Organizations').forEach(o => faithOrg.set(o.Organization, o)); } catch (e) { console.warn('world-view: no Faith_Organizations in the dump; faith events are shown without their organization\'s details'); }
// the feed's team names and their franchise businesses: phase05-citizens/applyGameNightMoments.js SPORTS_FRANCHISE_EMPLOYER_
const TEAM_BIZ = { "A's": 'BIZ-00005', Oaks: 'BIZ-00074' };
let faithRows = [], sportRows = [];
try { faithRows = rd('Faith_Ledger').filter(r => String(r.Cycle) === CYCLE); } catch (e) { console.warn('world-view: no Faith_Ledger in the dump; no faith events shown'); }
// A citizen-only row (EventTrigger `question`, engine.338 / engine.394) is one citizen's private matter: the engine keeps
// it from the city (utilities/setupSportsFeedValidation.js isCitizenOnlyFeedEntry_), and so it is no notice here.
const citizenOnlyRow = require('../utilities/setupSportsFeedValidation.js').isCitizenOnlyFeedEntry_;
try { sportRows = rd('Oakland_Sports_Feed').filter(r => String(r.Cycle) === CYCLE && !citizenOnlyRow({ eventTrigger: r.EventTrigger })); } catch (e) { console.warn('world-view: no Oakland_Sports_Feed in the dump; no sports rows shown'); }
const noteTo = (nt, hood) => { const h = hoods.find(x => x.name === hood); if (!h || !nt.n || !nt.x) { notesElsewhere.push(Object.assign({ hood: hood || '' }, nt)); return null; } h.notes.push(nt); return h; };
faithRows.forEach(r => {
  const nt = { k: 'f', n: ws(r.Organization), x: ws(r.EventDescription), type: ws(r.EventType) };
  if (ws(r.FaithTradition)) nt.trad = ws(r.FaithTradition); if (Number(r.Attendance) > 0) nt.att = Number(r.Attendance);
  const o = faithOrg.get(r.Organization);
  if (o) { if (ws(o.Leader)) nt.leader = ws(o.Leader); if (isPop(ws(o.LeaderPOPID))) nt.lid = ws(o.LeaderPOPID); if (Number(o.Congregation) > 0) nt.cong = Number(o.Congregation); if (ws(o.Character)) nt.ch = ws(o.Character); }
  const h = noteTo(nt, ws(r.Neighborhood));
  if (h) { const bi = h.biz.findIndex(b => b.n === nt.n); if (bi >= 0 && (h.lay.places.some(p => p.b === bi && p.half > 0) || h.lay.parcels.some(p => p.b === bi))) nt.b = bi; }
});
sportRows.forEach(r => {
  const notes = ws(r.Notes), angle = ws(r.StoryAngle), nt = { k: 's', n: dash(r.TeamsUsed), x: angle || trimSaid(notes), type: dash(r.EventType) };
  if (angle && notes) nt.notes = notes;
  [['SeasonType', 'season'], ['Team Record', 'rec'], ['Streak', 'streak'], ['FanSentiment', 'fan'], ['WeekRecord', 'week'], ['NamesUsed', 'names']].forEach(f => { const v = dash(r[f[0]]); if (v) nt[f[1]] = v; });
  // Where it stands (builder 2026-11-15: "Isn't the As it's own location ?"): at the team's own place, the franchise's
  // business on the ledger, on whichever street that is. The row's own neighborhood (HomeNeighborhood, where the
  // engine lands its effects) rides along as `lands`, and a home game still hangs that neighborhood's pennants.
  // A team with no business on a street stays a notice of the row's neighborhood.
  const lands = dash(r.HomeNeighborhood), tb = TEAM_BIZ[nt.n]; let th = null, tbi = -1;
  if (tb) hoods.forEach(h => { const bi = h.biz.findIndex(b => b.id === tb); if (bi >= 0 && (h.lay.places.some(p => p.b === bi && p.half > 0) || h.lay.parcels.some(p => p.b === bi))) { th = h; tbi = bi; } });
  if (th) { nt.b = tbi; if (lands) nt.lands = lands; noteTo(nt, th.name); } else noteTo(nt, lands);
  if (/^H:/.test(nt.week || '')) { const gh = hoods.find(x => x.name === lands); if (gh) gh.gameNight = 1; }
});
// Lived_Events (derived by the dump from LifeHistory_Log, the hospital and the archive: deaths, retirements,
// promotions in the last two cycles, each with the people it reached). The label is put together from the row's
// own fields (kind, cycle, roleType), not written. It stands at the person's home when their household has one on
// the street, else at a business they are key personnel of there, else on the pavement.
let livedRows = []; try { livedRows = rd('Lived_Events'); } catch (e) { console.warn('world-view: no Lived_Events in the dump; no deaths, retirements or promotions marked'); }
const LIVED_WORD = { death: 'Died', retirement: 'Retired', promotion: 'Promoted' };
livedRows.forEach(r => {
  const c = Number(r.cycle), kind = ws(r.kind), when = c === Number(CYCLE) ? 'this week' : c === Number(CYCLE) - 1 ? 'last week' : 'in week ' + c;
  const nt = { k: 'l', id: ws(r.id), n: ws(r.subjectName), kind, c, x: (LIVED_WORD[kind] || kind.charAt(0).toUpperCase() + kind.slice(1)) + ' ' + when + (ws(r.roleType) ? ' \u00B7 ' + ws(r.roleType) : '') };
  if (ws(r.roleType)) nt.role = ws(r.roleType); if (isPop(r.subject)) nt.sub = r.subject;
  const rec = (Array.isArray(r.recipients) ? r.recipients : []).filter(x => x && x.rel !== 'self' && isPop(x.pop) && ws(x.name)).map(x => [x.pop, ws(x.name), ws(x.rel)]); if (rec.length) nt.rec = rec;
  const h = !(c > 0) || c > Number(CYCLE) ? (notesElsewhere.push(Object.assign({ hood: ws(r.neighborhood) }, nt)), null) : noteTo(nt, ws(r.neighborhood));
  if (h) {
    const L = nt.sub && ledger.get(nt.sub), hh = L && L.HouseholdId;
    if (hh && h.homes.some(x => x.hh === hh)) nt.hh = hh;
    else { const bi = h.biz.findIndex(b => (runs.get(nt.sub) || []).some(x => x.BIZ_ID === b.id)); if (bi >= 0 && (h.lay.places.some(p => p.b === bi && p.half > 0) || h.lay.parcels.some(p => p.b === bi))) nt.b = bi; }
  }
});
// Initiative_Tracker: an initiative that passed, or is proposed or waiting on its vote, stands on each street its
// AffectedNeighborhoods names: at its own office when the row's BizID is a business there, else on the pavement.
// Only the row's status fields are shown (Status, ImplementationPhase, Stage, PolicyDomain, Budget, VoteCycle);
// its free-text notes are not, since they carry build notes (gap log G-EC62). A failed one stands nowhere.
let initRows = []; try { initRows = rd('Initiative_Tracker'); } catch (e) { console.warn('world-view: no Initiative_Tracker in the dump; no initiatives shown'); }
initRows.forEach(r => {
  const st = ws(r.Status).toLowerCase(); if (!ws(r.Name) || !st || st === 'failed') return;
  const base = { k: 'i', id: ws(r.InitiativeID), n: ws(r.Name), st, x: [st, ws(r.ImplementationPhase), ws(r.Stage) && ws(r.Stage) !== 'FAILED' ? 'stage: ' + ws(r.Stage).toLowerCase() : ''].filter(Boolean).join(' \u00B7 ') };
  if (ws(r.ImplementationPhase)) base.ph = ws(r.ImplementationPhase); if (ws(r.Stage)) base.stage = ws(r.Stage); if (ws(r.PolicyDomain)) base.dom = ws(r.PolicyDomain);
  if (Number(r.Budget) > 0) base.bud = Number(r.Budget); if (/^\d+$/.test(ws(r.VoteCycle))) base.vote = Number(ws(r.VoteCycle));
  const where = ws(r.AffectedNeighborhoods).split(/\s*[,;]\s*/).filter(Boolean); if (where.length) base.hoods = where.join(', ');
  const on = where.filter(n => hoods.some(h => h.name === n));
  if (!on.length) { notesElsewhere.push(Object.assign({ hood: where.join(', ') }, base)); return; }
  on.forEach(n => { const nt = Object.assign({}, base), h = noteTo(nt, n); if (h && ws(r.BizID)) { const bi = h.biz.findIndex(b => b.id === ws(r.BizID)); if (bi >= 0 && (h.lay.places.some(p => p.b === bi && p.half > 0) || h.lay.parcels.some(p => p.b === bi))) nt.b = bi; } });
});
// Community_Programs and Cultural_Ledger: what runs on a street and who of note belongs to it. There can be nine
// of them on one street, so each street gets one notice for its programs and one for its cultural figures, with
// the rows listed behind it. Active rows only; a row with no street (a City-wide program) is listed elsewhere.
const listNote = (k, title, rows, hoodOf, item) => {
  const by = {}; rows.forEach(r => { const n = ws(hoodOf(r)); (by[n] = by[n] || []).push(item(r)); });
  Object.keys(by).forEach(n => { const names = by[n].map(x => x.n); noteTo({ k, n: title, x: names.slice(0, 2).join(', ') + (names.length > 2 ? ' and ' + (names.length - 2) + ' more' : ''), list: by[n] }, n); });
};
let progRows = [], cultRows = [];
try { progRows = rd('Community_Programs').filter(r => ws(r.Status).toLowerCase() === 'active' && ws(r.Name)); } catch (e) { console.warn('world-view: no Community_Programs in the dump; no programs shown'); }
try { cultRows = rd('Cultural_Ledger').filter(r => ws(r.Status).toLowerCase() === 'active' && ws(r.Name)); } catch (e) { console.warn('world-view: no Cultural_Ledger in the dump; no cultural figures shown'); }
listNote('p', 'Community programs', progRows, r => r.Neighborhood, r => { const o = { n: ws(r.Name) }; if (ws(r.Type)) o.type = ws(r.Type); if (isPop(ws(r.Founder_POPID))) { o.f = ws(r.Founder_POPID); if (nameOf(o.f)) o.fn = nameOf(o.f); } if (/^\d+$/.test(ws(r.Founded_Cycle))) o.since = Number(ws(r.Founded_Cycle)); return o; });
listNote('c', 'Cultural figures', cultRows, r => r.Neighborhood, r => { const o = { n: ws(r.Name) }; [['RoleType', 'role'], ['FameCategory', 'cat'], ['CulturalDomain', 'dom'], ['CityTier', 'tier'], ['TrendTrajectory', 'trend']].forEach(f => { if (ws(r[f[0]])) o[f[1]] = ws(r[f[0]]); }); if (isPop(ws(r.UniverseLinks))) o.pop = ws(r.UniverseLinks); return o; });
// Transit_Metrics: this cycle's row for each station the engine's own list puts in a neighborhood (RAIL). It
// stands at the line where the street has one. The engine's usual ridership for the station (baseRidership)
// rides along, and life-rail.js runs trains closer together on a busier week than usual.
let transitRows = []; try { transitRows = rd('Transit_Metrics').filter(r => String(r.Cycle) === CYCLE && ws(r.Station)); } catch (e) { console.warn('world-view: no Transit_Metrics in the dump; no station ridership shown'); }
const stationBase = {}; try { new Function(fs.readFileSync(path.join(__dirname, '..', 'utilities', 'ensureTransitMetrics.js'), 'utf8') + '\nreturn OAKLAND_BART_STATIONS;')().forEach(s => { stationBase[s.station] = { hood: s.neighborhood, base: Number(s.baseRidership) || 0 }; }); } catch (e) { /* the station list is already warned about above */ }
transitRows.forEach(r => {
  const sb = stationBase[ws(r.Station)]; if (!sb) return; // a corridor row, or a station the engine's list does not have
  const riders = Number(r.RidershipVolume), ot = Number(r.OnTimePerformance);
  const nt = { k: 't', n: ws(r.Station) + ' station', x: [riders > 0 ? riders.toLocaleString('en-US') + ' riders' : '', ot > 0 ? Math.round(ot * 100) + '% on time' : '', ws(r.Notes)].filter(Boolean).join(' \u00B7 '), st: ws(r.Station) };
  if (riders > 0) nt.riders = riders; if (ot > 0) nt.ot = ot; if (sb.base > 0) nt.base = sb.base; if (ws(r.Notes)) nt.notes = ws(r.Notes); if (ws(r.Factors)) nt.why = ws(r.Factors);
  const h = noteTo(nt, sb.hood); if (h && h.lay.places.some(p => p.type === 'station' || p.type === 'rail')) nt.line = 1;
});
// WorldEvents_V3_Ledger and Texture_Trigger_Log: what the engine put on a street this cycle (an incident, a
// grievance, a busy pavement). A FAITH world event is the same event Faith_Ledger holds, already on the street, so
// it is left out here. A texture trigger with no neighborhood is citywide and is not put on any street.
const cap = v => { v = ws(v).toLowerCase().replace(/[_-]/g, ' '); return v.charAt(0).toUpperCase() + v.slice(1); };
let worldRows = [], textureRows = [];
try { worldRows = rd('WorldEvents_V3_Ledger').filter(r => String(r.Cycle) === CYCLE && ws(r.Domain).toUpperCase() !== 'FAITH' && ws(r.EventDescription)); } catch (e) { console.warn('world-view: no WorldEvents_V3_Ledger in the dump; no world events shown'); }
try { textureRows = rd('Texture_Trigger_Log').filter(r => String(r.Cycle) === CYCLE && ws(r.Neighborhood) && ws(r.Reason)); } catch (e) { console.warn('world-view: no Texture_Trigger_Log in the dump; no street textures shown'); }
hoods.forEach(h => { if (!h.night) return; const key = h.night.label.toLowerCase(), r = worldRows.find(x => ws(x.Neighborhood) === h.name && ws(x.EventDescription).toLowerCase().includes(key) && ws(x.EventDescription).length <= 48); if (r) h.night.ev = ws(r.EventDescription); });
worldRows.forEach(r => { const nt = { k: 'w', n: cap(r.Domain) || 'This week', x: ws(r.EventDescription) }; if (ws(r.EventType)) nt.type = ws(r.EventType); if (ws(r.Severity)) nt.sev = ws(r.Severity); noteTo(nt, ws(r.Neighborhood)); });
textureRows.forEach(r => { const nt = { k: 'x', n: cap(r.Domain) || 'This week', x: ws(r.Reason) }; if (ws(r.TextureKey)) nt.key = ws(r.TextureKey); if (ws(r.Intensity)) nt.sev = ws(r.Intensity); noteTo(nt, ws(r.Neighborhood)); });

const onStreets = new Set(hoods.map(h => h.name));
const unplacedBiz = biz.filter(x => !onStreets.has(x.Neighborhood)).map(x => ({ n: x.Name, hood: x.Neighborhood }));
const wx = process.env.WX || '';
// ---------- the UNDOCKED ship (work list I6; builder 2026-11-29: "the \"easter egg\" random \"undocked\" ship fly over a sky ,
// where you can tap and see the current pilot") ----------
// Who is flying: the pilot of the show's latest applied night up to this page's week, read by the show's own reader
// (scripts/undockedShowRecord.js loadNights: intake rows with Applied = yes, joined to their archive). `fact` is that
// reader's third-person line for a reporter: the archive's facts, no captain's log. In-world time only (a weekday, a Cycle).
// The newsroom's latest daily show, if scripts/worldViewNews.js has made its small copy (a step of its own: the build
// never fetches). The page plays that file from beside itself; a publish sends it with the page.
let news = null;
try { const nw = require('../scripts/worldViewNews.js').cached(); if (nw) news = { f: nw.file, cycle: +nw.cycle, mins: Math.round(nw.secs / 60) }; } catch (e) { console.warn('world-view: news copy not read (' + e.message + '); no news choice'); }
let undocked = null;
try {
  const U = require('../scripts/undockedShowRecord.js');
  const nights = U.loadNights().filter(n => n.cycle <= +CYCLE), n = nights[nights.length - 1];
  if (n) { const L = ledger.get(n.pop), nm = nameOf(n.pop) || n.holder; undocked = { id: n.pop, n: nm, role: L && L.RoleType ? String(L.RoleType).trim() : '', cycle: n.cycle, day: U.dayName(n), fact: U.nightFact(n, nm), nights: U.nightsFor(nights, n.pop).length }; }
} catch (e) { console.warn('world-view: UNDOCKED record not read (' + e.message + '); no ship in the sky'); }
const betCount = club => { const all = openOn[club], byHood = {}; hoods.forEach(h => { const n = h.people.filter(p => all.has(p.id)).length; if (n) byHood[h.name] = n; }); return { all: all.size, hoods: byHood }; };
const data = {
  cycle: +CYCLE,
  rooms: ROOMS ? 1 : undefined, // a trade's own room (absent with ROOMS=0)
  tech: TECH ? 1 : undefined, // hood variety (life-tech.js; hoods.js TECH, TECH_FURN): absent when no street wears it
  look: LOOK ? 1 : undefined, // (absent with LOOK=0: the page's data is then the page before the look, byte for byte) each street's own dress (life-look.js; hoods.js look, STREET_FURN): off until the builder has seen it
  nightPart: NIGHTPART ? 1 : undefined, // the night as a fourth part of the day (NIGHTPART=1; absent otherwise, the page then byte for byte the page before it)
  pair: PAIR ? 1 : undefined, // two people, one moment (PAIR=1; absent otherwise, the page then byte for byte the page before it)
  light: process.env.LIGHT === '0' ? 0 : 1, // morning, afternoon and dusk light (template.html, the light of the day; builder 2026-12-11: "On, as pictured"); LIGHT=0 = every part the one dusk
  bets: { oaks: betCount('oaks'), as: betCount('as') },
  weather: { type: wx || weather.Type || '', temp: weather.Temp || '', streak: weather.Streak || '', streakType: wx || weather.StreakType || '' },
  hoods,
  style: {},
  landmarks: STYLE.LANDMARKS,
  notShown,
  unplacedBiz,
  chaos: { read: chaosRead != null, total: (chaosRead || []).length, elsewhere: chaosElsewhere },
  ties,
  offStreet,
  club,
  undocked,
  news,
  // inside a home / a community program (2026-11-28): the Cycle's lines that name the household or the program by
  // id, kept beside the home and notice records (those are checked field for field against their own rows).
  // inHome[household id] = { inn, look: sex and age band of each member in the Members order }; inProg[hood|name] = { id, inn }.
  inHome: (() => { const o = {}; hoods.forEach(h => h.homes.forEach(x => { const inn = insideOf.get(x.hh); if (inn) o[x.hh] = { inn, look: x.mem.map(m => looks(m[0])) }; })); return o; })(),
  inProg: (() => { const o = {}; progRows.forEach(r => { const inn = hoods.some(h => h.name === ws(r.Neighborhood)) && insideOf.get(ws(r.Program_ID)); if (inn) o[ws(r.Neighborhood) + '|' + ws(r.Name)] = { id: ws(r.Program_ID), inn }; }); return o; })(),
  homesElsewhere,
  notesElsewhere,
  map: cityMap
};
hoods.forEach(h => { const st = STYLE[h.name]; data.style[h.name] = LOOK || !st || !st.look ? st : Object.assign({}, st, { look: undefined }); });
// The slip on the wall (2026-12-13; on by default since the yes of 12-13, SLIPS=0 leaves it out).
// Someone a line of the week puts inside a bar (the room room-kind.js gives a business on a street: BAR, not a club's
// room) who holds a slip still open on Casino_Ledger (Status open, whatever week it was placed): their open slips, each
// line as their own page words it (betsOf). Which of them are in the room in the part shown is the page's (insideWho).
// No game-night gate: no row puts anyone in a bar during a game (the feed carries no day or part; every open slip
// rides on a game still to come — EventId next-<club> / c<next>:…).
const SLIPS = process.env.SLIPS !== '0'; // on by default (yes 2026-12-13, from its still); SLIPS=0 builds the page without it
if (SLIPS) {
  const sl = {};
  hoods.forEach(h => h.biz.forEach(b => { if (club[b.id] || !b.inn || !ROOM_KIND(b.n, b.s, ROOMS, ROOM_TRADES).BAR) return; b.inn.forEach(m => { if (openSlipsOf.has(m.id)) sl[m.id] = openSlipsOf.get(m.id); }); }));
  data.slips = sl;
  console.log('slips: ' + Object.keys(sl).length + ' people a line puts in a bar hold an open slip' + (Object.keys(sl).length ? ' — ' + Object.keys(sl).map(id => nameOnRecord(id) + ' (' + sl[id].length + ')').join(', ') : ''));
}
// Follow the money down the street (2026-12-13; on by default since the yes of 12-13, MONEY=0 leaves it out). For an initiative with a
// notice: this cycle's City_Treasury rows whose Counterparty is its InitiativeID, as city hall words them (offices.money
// rows: amount, counterparty, note), and what is left in its budget — BudgetRemaining of BudgetTotal, the tracker's own
// figures (applyInitiativeImplementationEffects.js / householdFormationEngine.js draw it down; BudgetTotal stays the
// program's size) — only when the treasury put money in it (an APPROPRIATION or PREFUNDED row for that id, the engine's
// own test, readTreasuryLedger_). A program's weekly spend from its own budget writes no treasury row and is not shown.
const MONEY = process.env.MONEY !== '0'; // on by default (yes 2026-12-13, from its still); MONEY=0 builds the page without it
if (MONEY) {
  let tab = []; try { tab = rd('City_Treasury'); } catch (e) { /* said above */ }
  const funded = new Set(tab.filter(r => /^(APPROPRIATION|PREFUNDED)$/.test(ws(r.Entry)) && ws(r.Counterparty)).map(r => ws(r.Counterparty)));
  const noted = new Set(); hoods.forEach(h => h.notes.forEach(nt => { if (nt.k === 'i' && nt.id) noted.add(nt.id); })); notesElsewhere.forEach(nt => { if (nt.k === 'i' && nt.id) noted.add(nt.id); });
  const mo = {};
  initRows.forEach(r => {
    const id = ws(r.InitiativeID); if (!id || !noted.has(id)) return;
    const rows = treasuryRows.filter(t => ws(t.Counterparty) === id).map(t => ({ amt: Number(t.Amount) || 0, cp: id, note: noPop(t.Note) }));
    const o = {}; if (rows.length) o.rows = rows;
    const left = ws(r.BudgetRemaining), of = ws(r.BudgetTotal);
    if (funded.has(id) && left !== '' && isFinite(Number(left)) && of !== '' && Number(of) > 0 && Number(left) >= 0 && Number(left) <= Number(of)) { o.left = Number(left); o.of = Number(of); } // (only a figure inside its budget: none below 0, none above the total)
    if (o.rows || o.left != null) mo[id] = o;
  });
  data.money = mo;
  console.log('money: ' + Object.keys(mo).map(id => id + (mo[id].rows ? ' ' + mo[id].rows.length + ' treasury row(s)' : '') + (mo[id].left != null ? ' left ' + mo[id].left + ' of ' + mo[id].of : '')).join('; '));
}
// Who was seen (2026-12-13; on by default, SEEN=0 builds without it). A night line of this cycle tagged evening:sawFamous is the
// sighter's (POPID); the seen citizen is the row's seen:<POPID> tag (the engine writes it only when that citizen is on
// the ledger under the name in the sentence; phase05-citizens/generateCitizensEvents.js). Only the tag decides who: a
// row with no seen: tag gives nothing, and nobody is read out of the sentence by name. On the seen person's own page
// (when they are on a street): where — the business the row names by id (biz:, else PlaceId, else place:) by its
// Business_Ledger name, else the street its nh: tag names — and by whom, the sighters in the log's order, each name as
// the night lines take it (the row's Name, else the name on record). Sightings at one place are one line. A seen: id
// with no name on record (not on the ledger, not gone this cycle), or the sighter's own id, gives nothing.
const SEEN = process.env.SEEN !== '0'; // on by default (yes 2026-12-13, from its still, worded as shown); SEEN=0 builds the page without it
if (SEEN) {
  const onStreet = new Set(); hoods.forEach(h => h.people.forEach(p => onStreet.add(p.id)));
  const se = {}, at = new Map(); let rowsN = 0, offN = 0;
  lifeAll.forEach(r => {
    const tags = String(r.EventTag || '').split('|').map(t => t.trim()); if (tags.indexOf('evening:sawFamous') < 0) return;
    const tag = pre => (tags.find(t => t.indexOf(pre) === 0) || '').slice(pre.length).trim();
    const sid = tag('seen:'), by = String(r.POPID || '').trim();
    if (!/^POP-\d+$/.test(sid) || !by || by === sid || !nameOnRecord(sid)) return;
    const n = String(r.Name || '').trim() || nameOnRecord(by); if (!n) return;
    const bid = tag('biz:') || String(r.PlaceId || '').trim() || tag('place:'), b = bizById.get(bid), st = tag('nh:');
    const k = b ? 'b:' + bid : st ? 's:' + st : ''; if (!k) return;
    rowsN++; if (!onStreet.has(sid)) { offN++; return; }
    if (!se[sid]) { se[sid] = []; at.set(sid, new Map()); }
    let e = at.get(sid).get(k); if (!e) { e = b ? { at: String(b.Name || '').trim(), by: [] } : { st, by: [] }; at.get(sid).set(k, e); se[sid].push(e); }
    if (!e.by.some(x => x.id === by)) e.by.push({ id: by, n });
  });
  data.seen = se;
  console.log('seen: ' + rowsN + ' sighting row(s) tagged with who was seen; ' + Object.keys(se).length + ' person(s) on a street carry them' + (Object.keys(se).length ? ' — ' + Object.keys(se).map(id => nameOnRecord(id) + ' (' + se[id].map(e => (e.at || e.st) + ': ' + e.by.length).join(', ') + ')').join('; ') : '') + (offN ? '; ' + offN + ' row(s) name someone on no street, not shown' : ''));
}

// A switch's page code sits in template.html between /*NAME{*/ and /*}NAME*/: with the switch off the block goes,
// markers and all, and the page is the page before byte for byte; on, only the markers go.
const gate = (src, tag, on) => on ? src.split('/*' + tag + '{*/').join('').split('/*}' + tag + '*/').join('') : src.replace(new RegExp('/\\*' + tag + '\\{\\*/[\\s\\S]*?/\\*\\}' + tag + '\\*/', 'g'), '');
// Required as a module (a check script, a test): the data and the pieces that made it, nothing written.
module.exports = { gate, SEATWEEK, CHANGED, PAIR, isGoneRow, NUM_MAP, NUM_CRIME, data, hoods, canonProblems: missing, layout, placeType, kindOf, band, SIM_YEAR, CYCLE, STYLE, chaosRows, RAIL, talksRead, TECH_FURN };
Object.assign(module.exports, { TECH, TECH_ONLY_YES, SLIPS, MONEY, NIGHTPART, SEEN }); // the switches as built: the check fails a page whose data lacks what its switch adds, or carries it without the switch
if (require.main === module) {
const tpl = gate(fs.readFileSync(path.join(__dirname, 'template.html'), 'utf8'), 'TECH', TECH); // (TECH's one line in the template: kept only with the switch)
const places = fs.readFileSync(path.join(__dirname, 'places.js'), 'utf8');
if (!tpl.includes('/*__PLACES__*/')) { console.error('template has no places marker'); process.exit(1); }
const LIFE_FILES = ['life-traffic.js', 'life-rail.js', 'life-nature.js', 'life-water.js', 'life-street.js', 'life-people.js', 'life-rooms.js', 'life-look.js'].concat(TECH ? ['life-tech.js'] : [], ['sound.js']);
// NOLIFE=1 builds without the ambient modules; LIFE=life-water.js,sound.js builds with only those (to publish while another is mid-edit)
// COMMITTED=life-water.js takes those files as last committed, not as they sit on disk (one may be mid-edit by a helper).
const committed = (process.env.COMMITTED || '').split(',').filter(Boolean);
const readLife = f => (committed.includes(f) ? require('child_process').execSync('git show HEAD:world-view/' + f, { cwd: path.join(__dirname, '..'), encoding: 'utf8', maxBuffer: 1 << 26 }) : fs.readFileSync(path.join(__dirname, f), 'utf8'));
const lifeSrc = process.env.NOLIFE ? '' : LIFE_FILES.filter(f => !process.env.LIFE || process.env.LIFE.split(',').includes(f)).map(f => '// ---- ' + f + ' ----\n' + readLife(f)).join('\n');
if (!tpl.includes('/*__LIFE__*/')) { console.error('template has no life marker'); process.exit(1); }
// Page weight (work list M1): a line of someone's week is on the page several times over (their card, their day, their
// whole week, the room it happened in). Every string of 13+ characters that occurs more than once is written once, in
// a table, and stands in the data as \u0001 + its place in base 36; the page puts them back before reading anything
// (template.html, under `var DATA`). `module.exports.data` is the data as built, unpacked.
const packData = d => {
  const seen = new Map(), walk = o => { if (typeof o === 'string') { if (o.length > 12) seen.set(o, (seen.get(o) || 0) + 1); } else if (o && typeof o === 'object') for (const k in o) walk(o[k]); };
  walk(d);
  const T = [], at = new Map(); seen.forEach((c, s) => { if (c > 1) { at.set(s, T.length); T.push(s); } });
  const rep = o => typeof o === 'string' ? (at.has(o) ? '\u0001' + at.get(o).toString(36) : o) : Array.isArray(o) ? o.map(rep) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rep(v)])) : o;
  return { T, D: rep(d) };
};
const dataText = JSON.stringify(process.env.NOPACK ? data : packData(data)).replace(/</g, '\\u003c');
const roomKindSrc = '// ---- room-kind.js ----\n' + fs.readFileSync(path.join(__dirname, 'room-kind.js'), 'utf8') + '\n'; // always on the page: every room is read through it
// A switch's page code sits in template.html between /*<NAME*/ and /*NAME>*/; with the switch off the block goes, markers
// and all, and the page is the page without it byte for byte.
const blocks = (t, on) => Object.keys(on).reduce((x, k) => x.replace(new RegExp('/\\*<' + k + '\\*/([\\s\\S]*?)/\\*' + k + '>\\*/', 'g'), (m, body) => (on[k] ? body : '')), t);
const tplOn = blocks(gate(gate(gate(gate(tpl, 'SLIPS', SLIPS), 'MONEY', MONEY), 'PAIR', PAIR), 'SEEN', SEEN), { SEATWEEK, CHANGED });
// The night part's code sits in the template and life-people.js between /*N3{ and }N3*/: kept (unwrapped) with
// NIGHTPART=1, cut out whole otherwise, so the page without it is the page before it, byte for byte.
const N3 = /\/\*N3\{([\s\S]*?)\}N3\*\//g;
const out = tplOn.replace('/*__LIFE__*/', () => roomKindSrc + gate(lifeSrc, 'PAIR', PAIR)).replace(N3, (m, code) => (NIGHTPART ? code : '')).replace('/*__PLACES__*/', () => places).replace('/*__DATA__*/null', () => dataText);
if (/N3\{|\}N3/.test(out.replace(dataText, ''))) { console.error('world-view: a night-part marker is left on the page'); process.exit(1); }
if (/\/\*\}?SEEN\{?\*\//.test(out.replace(dataText, ''))) { console.error('world-view: a who-was-seen marker is left on the page'); process.exit(1); }
if (/\/\*\}?PAIR\{?\*\//.test(out.replace(dataText, ''))) { console.error('world-view: a two-people marker is left on the page'); process.exit(1); } // (the life files are gated on their own: they go in after the template's gates)
const dest = process.argv[2] || path.join(__dirname, 'oakland-week.html');
// written beside the page and renamed over it: a write cut off part-way leaves last week's page whole.
// A dest that is not a regular file (/dev/null, a pipe) is written straight through: renaming over
// /dev/null replaced the device with a plain file on 2026-12-13 and git's repack read junk from it.
const destStat = (() => { try { return fs.statSync(dest); } catch (e) { return null; } })();
if (destStat && !destStat.isFile()) fs.writeFileSync(dest, out);
else { fs.writeFileSync(dest + '.tmp', out); fs.renameSync(dest + '.tmp', dest); }
console.log('hoods', hoods.length, 'people shown', hoods.reduce((s, h) => s + h.people.length, 0), 'of', hoods.reduce((s, h) => s + h.total, 0),
  'lines', hoods.reduce((s, h) => s + h.lines, 0), 'parcels', hoods.reduce((s, h) => s + h.lay.parcels.length, 0), 'bytes', out.length);
const everyone = hoods.reduce((a, h) => a.concat(h.people), []);
console.log('sex known', everyone.filter(p => p.g).length, 'bands', JSON.stringify(everyone.reduce((a, p) => { a[p.ab] = (a[p.ab] || 0) + 1; return a; }, {})), 'with something said', everyone.filter(p => p.said).length, 'sim year', SIM_YEAR);
console.log('recorded but not shown:', notShown.length, '| businesses with no street:', unplacedBiz.length, unplacedBiz.map(x => x.n + ' (' + x.hood + ')').join('; '));
console.log(hoods.map(h => h.name + ': ' + h.lay.places.map(p => p.type).join(',')).filter(s => !/: $/.test(s)).join('\n'));
console.log('rail line on:', hoods.filter(h => h.lay.places.some(p => p.type === 'station' || p.type === 'rail')).map(h => h.name).join(', '), '| stations by the engine with no line drawn:', Object.keys(RAIL).filter(n => { const h = hoods.find(x => x.name === n); return !h || !h.lay.places.some(p => p.type === 'station' || p.type === 'rail'); }).join(', ') || 'none');
{
  const onOne = ties.filter(t => shownAt.get(t.a) && shownAt.get(t.a) === shownAt.get(t.b)), byType = {};
  onOne.forEach(t => { byType[t.t] = (byType[t.t] || 0) + 1; });
  console.log('ties:', bondRows == null ? 'no Relationship_Bonds in the dump (none shown)' : ties.length + ' active bonds with someone on a street; ' + onOne.length + ' with both on one street (' + Object.keys(byType).sort((x, y) => byType[y] - byType[x]).map(k => byType[k] + ' ' + k).join(', ') + '); '
    + ties.filter(t => t.talk).length + ' carry a saved conversation (' + onOne.filter(t => t.talk).length + ' of them on one street)'
    + (tieSkips.notCitizen ? '; ' + tieSkips.notCitizen + ' active row(s) name someone who is not a citizen id, not shown' : '') + (tieSkips.noName ? '; ' + tieSkips.noName + ' with no name on the ledger, not shown' : '')
    + (tieSkips.talksNoTie ? '; ' + tieSkips.talksNoTie + ' saved conversation(s) between people whose bond is no longer active, not shown' : ''));
}
console.log('homes: ' + hoods.reduce((a, h) => a + h.homes.length, 0) + ' active households on parcels (' + hoods.reduce((a, h) => a + h.homes.filter(x => x.own).length, 0) + ' owned); '
  + hoods.filter(h => h.homes.length).map(h => { const res = new Set(((h.block || {}).parcels || []).map(p => p.id)), onRes = h.homes.filter(x => res.has(x.lot)).length; return h.name + ' ' + h.homes.length + (h.block ? ' (' + onRes + ' on its ' + Math.round(h.block.L) + ' m residential block)' : ''); }).join(', ')
  + (homesElsewhere.length ? '; ' + homesElsewhere.length + ' household(s) in a neighborhood with no street this week, not shown' : ''));
if (CHANGED) { const on = hoods.reduce((a, h) => a + h.people.filter(p => p.chg).length, 0); console.log('changed since last week' + (changedPrev ? ': ' + changedCount.home + ' home, ' + changedCount.tie + ' tie line(s) for anyone on record (' + on + ' people on a street carry one); ' + changedCount.said + ' left unsaid, the engine says them in a line this week' : ': not read (output/beats/prev/ is not the week before)')); }
console.log('staff: ' + hoods.reduce((a, h) => a + h.people.filter(p => p.wk != null).length, 0) + ' people are shown on the street of the business the roster has them working at');
console.log('notices: ' + faithRows.length + ' faith event(s), ' + sportRows.length + ' sports row(s), ' + livedRows.length + ' lived event(s), ' + initRows.filter(r => ws(r.Status).toLowerCase() !== 'failed').length + ' initiative(s) not failed, ' + progRows.length + ' program(s), ' + cultRows.length + ' cultural figure(s), ' + transitRows.filter(r => stationBase[ws(r.Station)]).length + ' station row(s), ' + worldRows.length + ' world event(s), ' + textureRows.length + ' street texture(s) — ' + hoods.filter(h => h.notes.length).map(h => h.name + ': ' + h.notes.map(nt => nt.n + (nt.k === 's' ? ' ' + nt.type + (nt.week ? ' ' + nt.week : '') : nt.list ? ' (' + nt.list.length + ')' : nt.k === 't' ? (nt.line ? ' (at the line)' : ' (no line drawn)') : nt.hh ? ' (at their home)' : nt.b != null ? ' (at its building)' : ' (on the pavement)')).join(', ')).join('; ') + (notesElsewhere.length ? '; not on a street: ' + notesElsewhere.map(nt => nt.n + ' → ' + (nt.hood || 'no neighborhood')).join(', ') : ''));
if (NIGHTPART) { // the night part: who is where, street by street (at = at a place on their street; in = stayed in, home on the main street / the block / not drawn; off = a night line that puts them nowhere on the street)
  const per = hoods.map(h => { const blk = new Set(((h.block || {}).parcels || []).map(p => p.id)), c = { at: 0, noLot: 0, inMain: 0, inBlk: 0, inNone: 0, off: 0 };
    h.people.forEach(p => { const t = p.nt; if (!t) return; if (t.b != null) { c.at++; if (!h.lay.parcels.some(q => q.b === t.b) && !h.lay.places.some(q => q.b === t.b && q.half > 0)) c.noLot++; }
      else if (t.in != null) { const hm = h.homes.find(x => x.hh === p.hh); if (!hm) c.inNone++; else if (blk.has(hm.lot)) c.inBlk++; else c.inMain++; } else c.off++; });
    return [h.name, c]; }), sum = k => per.reduce((a, x) => a + x[1][k], 0);
  console.log('night part: ' + hoods.reduce((a, h) => a + h.people.filter(p => p.nt).length, 0) + ' people on a street with a night line; at a place on their street ' + sum('at') + (sum('noLot') ? ' (' + sum('noLot') + ' of those places with no lot drawn)' : '') + '; stayed in ' + (sum('inMain') + sum('inBlk') + sum('inNone')) + ' (home lit on the main street ' + sum('inMain') + ', on the block ' + sum('inBlk') + ', home not drawn ' + sum('inNone') + '); not out ' + sum('off') + ' — '
    + per.filter(x => x[1].at + x[1].inMain + x[1].inBlk + x[1].inNone + x[1].off).map(x => x[0] + ' ' + x[1].at + '/' + (x[1].inMain + x[1].inBlk) + '/' + x[1].inNone + '/' + x[1].off).join(', ') + ' (at / lit / in, not drawn / not out)');
}
console.log('chaos cars:', chaosRead == null ? 'no world summary for C' + CYCLE + ' (none drawn)' : chaosRead.length + ' this week — ' + hoods.filter(h => h.chaos.length).map(h => h.name + ': ' + h.chaos.map(c => c.n + ' (' + c.o + (c.to && c.to !== h.name ? ' → ' + c.to : '') + ')').join(', ')).join('; ') + (chaosElsewhere.length ? '; not on a street: ' + chaosElsewhere.map(c => c.n + ' → ' + c.to).join(', ') : ''));
}
