#!/usr/bin/env node
'use strict';

// Local disk only. Usage: node scripts/worldViewCheck.js
// This verifies the data contract, not the browser, tag ranking or spoken context.
// People and events resolve through POPID; residence comes from the ledger.
// Explicitly listed businesses outside the street map are known-unplaced.
// Missing placements on rendered streets still fail; no alias mapping is guessed.
const fs = require('node:fs');
const CITIZEN_ONLY = require('../utilities/setupSportsFeedValidation.js').EVENT_TRIGGER_CITIZEN_ONLY;
const path = require('node:path');
const vm = require('node:vm');
const { isDeepStrictEqual: equal } = require('node:util');

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
function readRows(file) {
  return fs.readFileSync(file, 'utf8').split(/\r?\n/).flatMap((line, i) => {
    if (!line.trim()) return [];
    try {
      const row = JSON.parse(line);
      if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('expected object');
      return [row];
    } catch (e) {
      throw new Error(`${file}:${i + 1}: ${e.message}`);
    }
  });
}
function readSources(root) {
  // BEATS=<dir>: the same look-test dump build.js reads (a sandbox week); the default is the week's own
  const beats = process.env.BEATS ? path.resolve(process.env.BEATS) : path.join(root, 'output/beats');
  return {
    meta: readJson(path.join(beats, 'meta.json')),
    ledgerMeta: readJson(path.join(root, 'output/simulation_ledger_snapshot.meta.json')),
    life: readRows(path.join(beats, 'LifeHistory_Log.jsonl')),
    reflections: readRows(path.join(beats, 'Reflection_Intake.jsonl')),
    businesses: readRows(path.join(beats, 'Business_Ledger.jsonl')),
    households: readRows(path.join(beats, 'Household_Ledger.jsonl')),
    // the show's applied nights under this root (the run's own tree; a test's private tree has none)
    undockedNights: (() => { try { return require('./undockedShowRecord.js').loadNights({ root: path.join(root, 'output', 'spacemolt-show') }); } catch (e) { return undefined; } })(),
    casino: fs.existsSync(path.join(beats, 'Casino_Ledger.jsonl')) ? readRows(path.join(beats, 'Casino_Ledger.jsonl')) : [],
    offices: fs.existsSync(path.join(beats, 'Civic_Office_Ledger.jsonl')) ? readRows(path.join(beats, 'Civic_Office_Ledger.jsonl')) : [],
    hospital: fs.existsSync(path.join(beats, 'Hospital_Ledger.jsonl')) ? readRows(path.join(beats, 'Hospital_Ledger.jsonl')) : [],
    articles: (() => { try { return fs.readFileSync(path.join(root, 'archive/ARTICLE_INDEX.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch (e) { return []; } })(),
    treasury: fs.existsSync(path.join(beats, 'City_Treasury.jsonl')) ? readRows(path.join(beats, 'City_Treasury.jsonl')) : [],
    ledger: readRows(path.join(root, 'output/simulation_ledger_snapshot.jsonl')),
    // the cold half of the ledger snapshot (scripts/dumpLedger.js, same stamp): the rows of everyone who has left.
    // Absent in a test's private tree and before the first exit: nobody is read as gone.
    archive: fs.existsSync(path.join(root, 'output/citizen_archive_snapshot.jsonl')) ? readRows(path.join(root, 'output/citizen_archive_snapshot.jsonl')) : [],
    archiveMeta: fs.existsSync(path.join(root, 'output/citizen_archive_snapshot.meta.json')) ? readJson(path.join(root, 'output/citizen_archive_snapshot.meta.json')) : null,
    canon: fs.readFileSync(path.join(root, 'docs/canon/INSTITUTIONS.md'), 'utf8'),
    style: require(path.join(root, 'world-view/hoods.js')),
    // the engine's own list of stations by neighborhood (the page draws a rail line where it names one)
    stations: (() => { const out = {}; try { new Function(fs.readFileSync(path.join(root, 'utilities/ensureTransitMetrics.js'), 'utf8') + '\nreturn OAKLAND_BART_STATIONS;')().forEach(s => { (out[s.neighborhood] = out[s.neighborhood] || []).push(s.station); }); } catch (e) { return null; } return out; })(),
    // each street's state this cycle, the engine's own row (absent from a dump made before the tab was added to it)
    nmap: (() => { try { return readRows(path.join(beats, 'Neighborhood_Map.jsonl')); } catch (e) { return null; } })(),
    // who knows whom: the bond engine's master state (absent from a dump made before the tab was added to it)
    bonds: (() => { try { return readRows(path.join(beats, 'Relationship_Bonds.jsonl')); } catch (e) { return null; } })(),
    // the saved conversations between bonded pairs (scripts/citizen-exchange.js), by file name
    exchanges: (() => { const out = {}, dir = path.join(root, 'output/exchanges'); try { for (const f of fs.readdirSync(dir).sort()) if (/_conversation\.md$/.test(f)) out[f] = fs.readFileSync(path.join(dir, f), 'utf8'); } catch (e) { return null; } return out; })(),
    // the week's faith events, the organizations behind them, and the sports feed (absent from an older dump)
    faith: (() => { try { return readRows(path.join(beats, 'Faith_Ledger.jsonl')); } catch (e) { return null; } })(),
    faithOrgs: (() => { try { return readRows(path.join(beats, 'Faith_Organizations.jsonl')); } catch (e) { return null; } })(),
    sports: (() => { try { return readRows(path.join(beats, 'Oakland_Sports_Feed.jsonl')); } catch (e) { return null; } })(),
    // community programs, cultural figures, and the cycle's station rows (with the engine's usual ridership)
    programs: (() => { try { return readRows(path.join(beats, 'Community_Programs.jsonl')); } catch (e) { return null; } })(),
    cultural: (() => { try { return readRows(path.join(beats, 'Cultural_Ledger.jsonl')); } catch (e) { return null; } })(),
    transit: (() => { try { return readRows(path.join(beats, 'Transit_Metrics.jsonl')); } catch (e) { return null; } })(),
    stationBase: (() => { const out = {}; try { new Function(fs.readFileSync(path.join(root, 'utilities/ensureTransitMetrics.js'), 'utf8') + '\nreturn OAKLAND_BART_STATIONS;')().forEach(s => { out[s.station] = { hood: s.neighborhood, base: Number(s.baseRidership) || 0 }; }); } catch (e) { return null; } return out; })(),
    // what the engine put on a street this cycle (absent from a dump made before the tabs were added to it)
    world: (() => { try { return readRows(path.join(beats, 'WorldEvents_V3_Ledger.jsonl')); } catch (e) { return null; } })(),
    textures: (() => { try { return readRows(path.join(beats, 'Texture_Trigger_Log.jsonl')); } catch (e) { return null; } })(),
    // deaths, retirements and promotions of the last two cycles (derived by the dump), and the initiatives
    lived: (() => { try { return readRows(path.join(beats, 'Lived_Events.jsonl')); } catch (e) { return null; } })(),
    initiatives: (() => { try { return readRows(path.join(beats, 'Initiative_Tracker.jsonl')); } catch (e) { return null; } })(),
    crime: (() => { try { return readRows(path.join(beats, 'Crime_Metrics.jsonl')); } catch (e) { return null; } })(),
    // who works where (absent from an older dump)
    roster: (() => { try { return readRows(path.join(beats, 'Employment_Roster.jsonl')); } catch (e) { return null; } })(),
    // the cycle's world summary, where the Chaos_Cars rows are printed (absent before the summary is built)
    // the chaos cars' own tab, when the dump carries it (governance.63 Task 7) — then build.js draws from it, and the
    // check asks it, not the summary's table
    chaosCars: (() => { try { const m = readJson(path.join(beats, 'meta.json')); if (!m.rows || !('Chaos_Cars' in m.rows)) return undefined;
      return readRows(path.join(beats, 'Chaos_Cars.jsonl')).filter(r => String(r.CycleId) === String(m.cycle)); } catch (e) { return null; } })(),
    // last week's rows (output/beats/prev/, the dump's other cycle): what "Since last week" (CHANGED) is read against
    prev: (() => { try { const d = path.join(beats, 'prev'), rows = f => readRows(path.join(d, f + '.jsonl'));
      return { meta: readJson(path.join(d, 'meta.json')), households: rows('Household_Ledger'), roster: rows('Employment_Roster'), bonds: rows('Relationship_Bonds'), businesses: rows('Business_Ledger') }; } catch (e) { return null; } })(),
    worldSummary: (() => { try { return fs.readFileSync(path.join(root, 'output', `world_summary_c${readJson(path.join(beats, 'meta.json')).cycle}.md`), 'utf8'); } catch (e) { return null; } })(),
  };
}
function loadEngine(root) {
  // These files declare functions only; no Apps Script services are supplied.
  // Execute the engine's own rules instead of copying the thresholds under test.
  const context = vm.createContext({});
  for (const relative of ['phase01-config/advanceSimulationCalendar.js', 'phase05-citizens/citizenContextBuilder.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, relative), 'utf8'), context,
      { filename: relative, timeout: 1000 });
  }
  if (typeof context.simYearFromCycle_ !== 'function' || typeof context.deriveLifeState_ !== 'function') {
    throw new Error('engine calendar/life-state functions unavailable');
  }
  return {
    year: cycle => context.simYearFromCycle_(cycle),
    band: (birthYear, simYear) => context.deriveLifeState_({ birthYear, simYear }).band,
  };
}
const nameOf = row => row.Name || `${row.First || ''} ${row.Last || ''}`.trim();
const normalize = text => String(text || '').replace(/\s+/g, ' ').trim();
const sexOf = value => ({ m: 'm', male: 'm', f: 'f', female: 'f' })[String(value || '').trim().toLowerCase()] || '';
const validCycle = value => /^\d+$/.test(String(value)) && Number.isSafeInteger(Number(value)) && Number(value) > 0;

// A trade's own room: the word the ledger row must carry (in its Sector or its Name) for the room to be drawn. Every
// trade the furniture file can furnish has a line here; one without a line fails every business given that room.
const ROOM_KIND = require('../world-view/room-kind.js'), ROOM_TRADES = ROOM_KIND.trades();
// Hood variety (TECH=1; world-view/life-tech.js): what may stand on a street's pavement, by the sheet's own
// Neighborhood_Map.BoomExposure, stated a second time here (build.js TECH_FURN) so a loosened table fails the check.
const TECH_GADGETS = { born: ['robot', 'drone', 'sensor', 'dock', 'kiosk'], anchor: ['pillar', 'canopy', 'edge'], 'new-build': ['charger', 'locker'] };
const TECH_DRESS = ['blocks', 'pavilions', 'bridge', 'fins', 'gardens'];
const ROOM_WORDS = { laundry: /\blaundr/i, barber: /\bbarbers?\b/i, salon: /\bsalon\b|\bbraids?\b/i, school: /\bschool\b|\beducation\b|\btutoring\b|\bcollege\b/i,
  nursery: /preschool|childcare|nursery/i, music: /\bmusic\b/i, gallery: /\bgallery\b/i, climb: /\bclimbing\b/i, gym: /\bgym\b|\bathletic club\b/i,
  garage: /\bauto\b|\btires?\b|\btransmission\b/i, rowing: /\browing\b/i, kayak: /\bkayaks?\b|\bpaddle\b/i, print: /\bprint/i };
function checkWorldView(build, sources, engine, secondBuild, reports = []) {
  const failures = [];
  const fail = (code, where, message) => failures.push(`${code} ${JSON.stringify(where)}: ${String(message).replace(/[\r\n]+/g, ' ')}`);
  const arr = (value, where) => {
    if (!Array.isArray(value)) { fail('shape', where, 'expected array'); return []; }
    return value;
  };
  const index = (rows, key, label) => {
    const map = new Map();
    for (const [i, row] of arr(rows, label).entries()) {
      if (!row || typeof row !== 'object' || !row[key]) { fail('source', `${label}:${i + 1}`, `missing ${key}`); continue; }
      if (map.has(row[key])) fail('source', `${label}:${i + 1}`, `duplicate ${key} ${row[key]}`);
      map.set(row[key], row);
    }
    return map;
  };
  const cycle = Number(build.CYCLE);
  if (!validCycle(build.CYCLE)) fail('cycle', 'build.CYCLE', 'expected positive integer');
  for (const [label, value] of [['meta.cycle', sources.meta?.cycle], ['ledgerMeta.cycle', sources.ledgerMeta?.cycle], ['data.cycle', build.data?.cycle]]) {
    if (!validCycle(value) || Number(value) !== cycle) fail('cycle', label, `must match build cycle ${build.CYCLE}`);
  }
  const simYear = engine.year(cycle);
  if (build.SIM_YEAR !== simYear) fail('year', 'SIM_YEAR', `expected engine year ${simYear}, got ${build.SIM_YEAR}`);
  const ledger = index(sources.ledger, 'POPID', 'Simulation_Ledger');
  // GONE: someone the fire of this cycle took off the ledger (Citizen_Archive, ExitCycle = this cycle) can still have
  // lines, printed pieces and a notice this week. Their identity is that archive row — only that row: an exit of
  // another cycle, a row whose id is still on the ledger, or an archive snapshot of another cycle proves nobody.
  // isGoneRow is the build's own test of a row (world-view/build.js), restated here so a loosened one fails
  const isGoneRow = (o, c) => !!o && /^\d+$/.test(String(o.ExitCycle == null ? '' : o.ExitCycle).trim()) && Number(o.ExitCycle) === Number(c) && /^POP-\d{5}$/.test(String(o.POPID || ''));
  const gone = new Map();
  if ((sources.archive || []).length) {
    if (Number(sources.archiveMeta?.cycle) !== cycle) fail('cycle', 'archiveMeta.cycle', `must match build cycle ${build.CYCLE}`);
    else for (const r of sources.archive) if (isGoneRow(r, cycle) && !ledger.has(r.POPID)) {
      if (gone.has(r.POPID)) fail('source', 'Citizen_Archive', `two rows have ${r.POPID} leaving in C${cycle}`);
      gone.set(r.POPID, r);
    }
  }
  const businesses = index(sources.businesses, 'BIZ_ID', 'Business_Ledger');
  // CLUB (2026-11-28): with the cards file, a club's lockers are its Players-active cards, one each, the page lines
  // from that card, the name and role the ledger's when the card resolved to a person; inactive and coach entries
  // are cards of their folders; staff and "no active card" are Active game-clock ledger rows on the club's payroll,
  // and every such row is a locker, staff or on that list, once. Without the file, the ledger rule (role verbatim).
  {
    let teams = null; try { teams = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'output', 'truesource_cards.json'), 'utf8')).teams || null; } catch (_) { teams = null; }
    const TEAM = [[/athletics/i, 'as'], [/\boaks\b/i, 'oaks']];
    const club = build.data?.club || {}; let nLock = 0, nCard = 0;
    for (const [bid, c] of Object.entries(club)) {
      const B = businesses.get(bid); if (!B) { fail('club', bid, 'not a business on the ledger'); continue; }
      if (c.same) { // a club's ground: a pointer to the club's own entry, and the ledger's Sector must name a ground
        const hc = club[c.same], HB = businesses.get(c.same); if (!hc || hc.same || !HB) fail('club', bid, `points at ${c.same}, which is no club`); else if (c.of !== String(HB.Name || '')) fail('club', bid, `says the room is "${c.of}", the ledger says "${HB.Name}"`);
        if (!/^\s*(A['’]?s|Oaks)\s+(?:stadium|ballpark|arena)\b/i.test(String(B.Sector || ''))) fail('club', bid, `has a club's locker room and its Sector ("${B.Sector}") names no ground`); continue;
      }
      const tk = (TEAM.find(t => t[0].test(String(B.Name || ''))) || [])[1], folders = (teams && tk && teams[tk]?.folders) || {};
      const cardsOf = re => { const k = Object.keys(folders).find(n => re.test(n)); return k ? folders[k].filter(x => x.text) : []; };
      const want = new Map(); for (const [id, L] of ledger) if (String(L.EmployerBizId || '').trim() === bid && String(L.Status || '').trim() === 'Active' && String(L.ClockMode || '').trim() === 'GAME') want.set(id, L);
      const seen = new Set();
      const person = (e, where) => { const L = ledger.get(e.id); if (!L) { fail('club', bid, `${where}: ${e.id} is not on the ledger`); return; } if (e.n !== nameOf(L)) fail('club', bid, `${where}: ${e.id} shown as "${e.n}"`); if (e.role !== String(L.RoleType || '').trim()) fail('club', bid, `${where}: ${e.id} role shown "${e.role}"`); };
      const matchCards = (list, cards, where) => {
        const left = cards.slice();
        for (const e of list || []) {
          const lines = String(e.page || '').split('\n'); const k = left.findIndex(x => { const src = new Set(String(x.text).split('\n').map(l => l.replace(/\r$/, ''))); return (e.id ? x.popId === e.id : !x.popId || !ledger.has(x.popId)) && lines.every(l => src.has(l)) && lines.length > 3; });
          if (k < 0) { fail('club', bid, `${where}: "${e.n}" is no card of that folder`); continue; }
          const x = left.splice(k, 1)[0]; nCard++;
          if (e.id) person(e, where); else if (where !== 'coaches' && e.n !== (x.name || String(x.file).replace(/\.txt$/i, ''))) fail('club', bid, `${where}: card "${x.name}" shown as "${e.n}"`);
        }
        if (left.length) fail('club', bid, `${where}: ${left.length} card(s) of the folder not shown (${left.slice(0, 3).map(x => x.name || x.file).join(', ')})`);
      };
      if (c.cards) {
        matchCards(c.lockers, cardsOf(/^players-active$/i), 'lockers'); matchCards(c.inactive, cardsOf(/^players-inactive$/i), 'inactive'); matchCards(c.coaches, cardsOf(/^coaches-active$/i), 'coaches');
        for (const e of c.lockers || []) if (e.id && want.has(e.id)) seen.add(e.id);
      } else for (const e of c.lockers || []) { if (!want.has(e.id)) fail('club', bid, `${e.id} has a locker and is not Active on the game clock there`); else { person(e, 'lockers'); seen.add(e.id); } }
      for (const e of [...(c.staff || []), ...(c.other || [])]) {
        if (!want.has(e.id)) { fail('club', bid, `${e.id} is on the board and is not Active on the game clock there`); continue; }
        if (seen.has(e.id)) fail('club', bid, `${e.id} is on the board twice`); seen.add(e.id); person(e, 'payroll');
      }
      for (const id of want.keys()) if (!seen.has(id)) fail('club', bid, `${id} is Active on the game clock there and not on the board`);
      nLock += (c.lockers || []).length;
    }
    if (nLock) reports.push(`CLUB ${Object.keys(club).length} clubs: ${nLock} lockers; ${nCard} cards matched to their folder's file; payroll lists matched to the ledger`);
  }
  // A street's night out (work list I8): shown only when the street's own sheet row says the week is one (FirstFriday
  // TRUE, or the row's Holiday), at the weight its Scenes give (0: said in the top line, nothing drawn). A look-test build (NIGHT=) is reported.
  {
    const rows = readRows(path.join(process.env.BEATS ? path.resolve(process.env.BEATS) : path.join(__dirname, '..', 'output', 'beats'), 'Neighborhood_Map.jsonl')).filter(r => String(r.Cycle) === String(build.data.cycle)), on = [];
    build.data.hoods.forEach(h => {
      const n = h.night; if (!n) return;
      if (n.test) { on.push(h.name + ' (look-test)'); return; }
      const row = rows.find(r => r.Neighborhood === h.name), sc = {}; String((row || {}).Scenes || '').split(',').forEach(t => { const m = t.trim().match(/^([A-Za-z]+):(\d+)$/); if (m) sc[m[1]] = +m[2]; });
      const ok = row && (n.n === 'FirstFriday' ? /^true$/i.test(String(row.FirstFriday)) : String(row.Holiday).trim() === n.n);
      if (!ok) fail('night', h.name, `drawn as on ${n.n}; the sheet row does not say so`);
      else if (n.w !== (sc[n.n] || 0)) fail('night', h.name, `${n.n} weight ${n.w}, the sheet's Scenes give ${sc[n.n] || 0}`);
      else if (n.also !== undefined && !(n.n === 'FirstFriday' && String(row.Holiday || '').trim() && String(row.Holiday).trim() !== 'none' && !(sc[String(row.Holiday).trim()] > 0))) fail('night', h.name, `also says ${n.also}; the sheet row has no undressed holiday beside the First Friday`);
      else on.push(`${h.name} ${n.label} ${n.w}`);
    });
    if (on.length) reports.push('a night out: ' + on.join(', '));
  }
  // Last night at a place: a business's `night` list is the cycle's night lines (source:prevEvening) whose tag names it
  // (biz:<id>), person and words as the row has them, each once; a person's `ln` is the business their first such line names.
  // Paid to the city: a person's `paid` lines are the cycle's City_Treasury rows whose Note names them.
  {
    const cyc = String(build.data.cycle), nights = new Map(), first = new Map();
    for (const r of (sources.life || [])) { const tags = String(r.EventTag || '').split('|'); if (String(r.Cycle) !== cyc || !r.EventText || !r.POPID || tags.indexOf('source:prevEvening') < 0) continue;
      const bid = (tags.find(t => t.indexOf('biz:') === 0) || '').slice(4).trim(); if (!bid) continue; if (!nights.has(bid)) nights.set(bid, []); nights.get(bid).push(r); if (!first.has(r.POPID)) first.set(r.POPID, bid); }
    const tres = (sources.treasury || []).filter(r => String(r.Cycle) === cyc), money = n => '$' + Math.round(n).toLocaleString('en-US'), noPop = t => String(t || '').replace(/,?\s*POP-\d+/g, '').trim();
    const seen = new Set();
    build.data.hoods.forEach(h => {
      (h.biz || []).forEach(b => { if (!b) return; const want = (nights.get(b.id) || []).slice(), got = b.night || []; if (want.length) seen.add(b.id);
        if (got.length !== want.length) fail('night', `${h.name}/${b.id}`, `${want.length} night lines name this business, ${got.length} on its panel`);
        for (const g of got) { const i = want.findIndex(r => r.POPID === g.id && String(r.EventText).trim() === g.x); if (i < 0) fail('night', `${h.name}/${b.id}`, `no night line of this cycle names this business for ${g.id}: ${String(g.x).slice(0, 60)}`); else want.splice(i, 1); } });
      (h.people || []).forEach(p => { if ((p.ln || '') !== (first.get(p.id) || '')) fail('night', `${h.name}/${p.id}`, `their night line names ${first.get(p.id) || 'no business'}, the page has ${p.ln || 'none'}`);
        const owe = tres.filter(r => Number(r.Amount) > 0 && (/POP-\d+/.exec(String(r.Note || '')) || [])[0] === p.id).map(r => 'Paid the city ' + money(Number(r.Amount)) + ': ' + noPop(r.Note) + ', week ' + cyc + '.');
        if (JSON.stringify(p.paid || []) !== JSON.stringify(owe)) fail('paid', `${h.name}/${p.id}`, `City_Treasury gives ${owe.length} line(s) naming them, the page has ${JSON.stringify(p.paid || []).slice(0, 90)}`); });
    });
    // In the paper: a person's `paper` lines are the printed pieces (published: true) of this cycle or the one before
    // that name them in the article index — cycle, headline and byline as the index has them, each piece once.
    const printed = (sources.articles || []).filter(a => a && a.published === true && (a.cycle === +cyc || a.cycle === +cyc - 1) && String(a.title || '').trim());
    let inPaper = 0;
    build.data.hoods.forEach(h => (h.people || []).forEach(p => {
      const want = printed.filter(a => (a.citizens || []).some(c => c && c.popid === p.id && String(c.name || '').trim() === p.n)), got = p.paper || [], left = want.slice(); if (got.length) inPaper++;
      if (got.length !== want.length) fail('paper', `${h.name}/${p.id}`, `${want.length} printed piece(s) name them, ${got.length} on the page`);
      for (const g of got) { const i = left.findIndex(a => a.cycle === g.c && String(a.title).trim() === g.t && String(a.byline || '').trim() === (g.by || '')); if (i < 0) fail('paper', `${h.name}/${p.id}`, `no printed piece names them with this headline: ${String(g.t).slice(0, 60)}`); else left.splice(i, 1); }
    }));
    if (inPaper) reports.push('in the paper: ' + inPaper + ' people');
    if (seen.size) reports.push('last night: ' + seen.size + ' businesses named');
    // City hall: `worked` is each seat an Initiative_Tracker row names as working it this cycle (LastWorkCycle, LastWorkSeat:
    // civic-office-council-d<N> the District N seat, civic-office-mayor the mayor), holder from the offices row; `money`
    // is the cycle's City_Treasury rows in order, amount, counterparty and note (less a citizen's id) as written.
    const act = (sources.offices || []).filter(r => String(r.Status || '').trim().toLowerCase() === 'active');
    const wantW = []; for (const r of (sources.initiatives || [])) { if (String(r.LastWorkCycle || '').trim() !== cyc || !String(r.Name || '').trim()) continue;
      for (const sid of String(r.LastWorkSeat || '').split(',').map(x => x.trim())) { const d = /^civic-office-council-d(\d+)$/.exec(sid);
        const row = d ? act.find(a => String(a.District || '').trim().toUpperCase() === 'D' + d[1] && String(a.Type || '').trim().toLowerCase() === 'elected') : sid === 'civic-office-mayor' ? act.find(a => /^mayor$/i.test(String(a.Title || '').trim())) : null;
        if (row) wantW.push({ t: d ? 'District ' + d[1] : String(row.Title).trim(), n: String(row.Holder).trim(), init: String(r.Name).trim() }); } }
    build.data.hoods.forEach(h => (h.biz || []).forEach(b => { if (!b || !b.offices) return;
      const got = b.offices.worked || [], left = wantW.slice();
      if (got.length !== left.length) fail('worked', h.name, `${left.length} seat-and-initiative pairs worked this cycle on Initiative_Tracker, ${got.length} at ${b.n}`);
      for (const g of got) { if (/civic-office|proj-/.test(JSON.stringify(g))) fail('worked', h.name, 'a seat id is printed'); const i = left.findIndex(w => w.t === g.t && w.n === g.n && w.init === g.init); if (i < 0) fail('worked', h.name, `no initiative row of this cycle says ${g.t} ${g.n} worked ${g.init}`); else left.splice(i, 1); }
      const m = b.offices.money, rows = (m && m.rows) || [];
      if (rows.length !== tres.length) fail('money', h.name, `${tres.length} City_Treasury rows this cycle, ${rows.length} at ${b.n}`);
      else tres.forEach((r, i) => { const g = rows[i]; if (g.amt !== (Number(r.Amount) || 0) || g.cp !== String(r.Counterparty || '').trim() || g.note !== noPop(r.Note)) fail('money', h.name, `row ${i + 1} is not the treasury's: ${JSON.stringify(g).slice(0, 100)}`);
        const ini = (sources.initiatives || []).find(x => String(x.InitiativeID || '').trim() === g.cp); if ((g.init || '') !== ((ini && String(ini.Name || '').trim()) || '')) fail('money', h.name, `row ${i + 1} names an initiative the tracker does not give that id`); });
      if (tres.length && (!m || m.bal !== (Number(tres[tres.length - 1].BalanceAfter) || 0))) fail('money', h.name, 'the balance is not the last row\'s BalanceAfter');
      reports.push('city hall: ' + got.length + ' seat(s) at work, ' + rows.length + ' treasury row(s)');
    }));
  }
  // City hall's seats are the active Civic_Office_Ledger rows, each once, title and holder as the row has them;
  // the game notice's count is the distinct people with an open sports slip on that club.
  {
    const act = (sources.offices || []).filter(r => String(r.Status || '').trim().toLowerCase() === 'active' && String(r.Title || '').trim() && String(r.Holder || '').trim());
    const halls = []; build.data.hoods.forEach(h => (h.biz || []).forEach(b => { if (b && b.offices) halls.push([h.name, b]); }));
    for (const [hn, b] of halls) {
      const shown = [].concat(b.offices.elected || [], b.offices.council || [], b.offices.appointed || []), left = act.slice();
      if (shown.length !== act.length) fail('offices', hn, `${act.length} active seats on Civic_Office_Ledger, ${shown.length} listed at ${b.n}`);
      for (const m of shown) {
        const i = left.findIndex(r => String(r.Holder).trim() === m.n && (m.id || '') === (/^POP-\d+$/.test(String(r.PopId || '').trim()) ? String(r.PopId).trim() : '') && (String(r.Title).trim() === m.t || (/^D\d+$/i.test(String(r.District || '').trim()) && m.t === 'District ' + String(r.District).replace(/\D/g, ''))));
        if (i < 0) fail('offices', hn, `no active seat says ${m.t}: ${m.n}`); else left.splice(i, 1);
      }
    }
    if (halls.length) reports.push('city hall: ' + act.length + ' active seats listed');
    const bets = build.data.bets;
    if (bets !== undefined) for (const club of ['oaks', 'as']) {
      const ids = new Set((sources.casino || []).filter(r => String(r.Status).trim() === 'open' && Number(r.Stake) > 0 && /^POP-\d+$/.test(String(r.POPID || '').trim()) && String(r.MarketId || '').indexOf('sports:') === 0 && (String(r.MarketId).indexOf('oaks') >= 0 ? 'oaks' : 'as') === club).map(r => String(r.POPID).trim()));
      const B = bets[club] || {};
      if (B.all !== ids.size) fail('bets', club, `${ids.size} people have an open slip on the club, the notice says ${B.all}`);
      build.data.hoods.forEach(h => { const n = (h.people || []).filter(p => ids.has(p.id)).length; if (((B.hoods || {})[h.name] || 0) !== n) fail('bets', club, `${n} of them are shown on ${h.name}, the notice says ${(B.hoods || {})[h.name] || 0}`); });
    }
  }
  // MONEY (follow the money down the street, 2026-12-13; build.js data.money, only with MONEY=1): for an initiative with a
  // notice, the City_Treasury rows of this cycle whose Counterparty is its InitiativeID, in the tab's order, amount and
  // note as city hall has them; and what is left (BudgetRemaining of BudgetTotal, the tracker row's own numbers) only
  // where the tab carries an APPROPRIATION or PREFUNDED row for that id. Every initiative with a notice and such a row
  // or such funding is there; nothing else is.
  const imoney = build.data?.money;
  if (imoney !== undefined) {
    if (!imoney || typeof imoney !== 'object' || Array.isArray(imoney)) fail('imoney', 'data.money', 'expected an object');
    else {
      const wsp = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim(), noPopM = t => String(t || '').replace(/,?\s*POP-\d+/g, '').trim();
      const tab = sources.treasury || [], now = tab.filter(r => String(r.Cycle) === String(build.CYCLE));
      const funded = new Set(tab.filter(r => /^(APPROPRIATION|PREFUNDED)$/.test(wsp(r.Entry)) && wsp(r.Counterparty)).map(r => wsp(r.Counterparty)));
      // the initiatives with a notice, from the tracker (the notices rule's own filter: a Name and a Status, not failed; it proves each is on the page)
      const noted = new Set(); for (const r of sources.initiatives || []) { const st = wsp(r.Status).toLowerCase(); if (wsp(r.Name) && st && st !== 'failed' && wsp(r.InitiativeID)) noted.add(wsp(r.InitiativeID)); }
      const want = {};
      for (const r of sources.initiatives || []) {
        const id = wsp(r.InitiativeID); if (!id || !noted.has(id)) continue;
        const rows = now.filter(t => wsp(t.Counterparty) === id).map(t => ({ amt: Number(t.Amount) || 0, cp: id, note: noPopM(t.Note) }));
        const o = {}; if (rows.length) o.rows = rows;
        const left = wsp(r.BudgetRemaining), of = wsp(r.BudgetTotal);
        if (funded.has(id) && left !== '' && isFinite(Number(left)) && of !== '' && Number(of) > 0 && Number(left) >= 0 && Number(left) <= Number(of)) { o.left = Number(left); o.of = Number(of); }
        if (o.rows || o.left != null) want[id] = o;
      }
      for (const [id, got] of Object.entries(imoney)) {
        if (!want[id]) { fail('imoney', id, noted.has(id) ? 'no treasury row of this cycle names it and the treasury never funded it' : 'no initiative notice on the page has this id'); continue; }
        if (!equal(got, want[id])) fail('imoney', id, `the page holds ${JSON.stringify(got).slice(0, 140)}, the rows give ${JSON.stringify(want[id]).slice(0, 140)}`);
      }
      for (const id of Object.keys(want)) if (!imoney[id]) fail('imoney', id, 'the rows give it money to show, the page shows none');
      reports.push(`MONEY ${Object.keys(imoney).length} initiative notice(s) carry city money: ${Object.keys(imoney).map(id => id + (imoney[id].rows ? ' ' + imoney[id].rows.length + ' row(s)' : '') + (imoney[id].left != null ? ' left' : '')).join(', ')}`);
    }
  }
  // A seat's week (SEATWEEK): a person's `sw` is each pair "Worked this week" is made of whose seat row carries their POPID
  // — the seat (District N / Mayor), the initiative's Name, and the streets its AffectedNeighborhoods names, in the
  // tracker's order; nobody else carries one. With the switch off nobody carries one at all.
  {
    const cyc = String(build.data.cycle), act = (sources.offices || []).filter(r => String(r.Status || '').trim().toLowerCase() === 'active' && String(r.Title || '').trim() && String(r.Holder || '').trim());
    const want = new Map();
    for (const r of (sources.initiatives || [])) { if (String(r.LastWorkCycle || '').trim() !== cyc || !String(r.Name || '').trim()) continue;
      for (const sid of String(r.LastWorkSeat || '').split(',').map(x => x.trim())) { const d = /^civic-office-council-d(\d+)$/.exec(sid);
        const row = d ? act.find(a => String(a.District || '').trim().toUpperCase() === 'D' + d[1] && String(a.Type || '').trim().toLowerCase() === 'elected') : sid === 'civic-office-mayor' ? act.find(a => /^mayor$/i.test(String(a.Title || '').trim())) : null;
        const id = row && String(row.PopId || '').trim(); if (!row || !/^POP-\d+$/.test(id)) continue;
        if (!want.has(id)) want.set(id, []);
        want.get(id).push({ t: d ? 'District ' + d[1] : String(row.Title).trim(), i: String(r.Name).trim(), s: String(r.AffectedNeighborhoods || '').split(/\s*[,;]\s*/).map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean) }); } }
    let n = 0;
    build.data.hoods.forEach(h => (h.people || []).forEach(p => {
      if (!build.SEATWEEK) { if (p.sw !== undefined) fail('seatweek', p.id, 'carries a seat\'s week with the switch off'); return; }
      if (p.sw !== undefined && /civic-office|proj-/.test(JSON.stringify(p.sw))) fail('seatweek', p.id, 'a seat id is printed');
      if (!equal(p.sw || null, want.get(p.id) || null)) fail('seatweek', p.id, `the page says ${JSON.stringify(p.sw || null).slice(0, 160)}; the tracker and the offices record say ${JSON.stringify(want.get(p.id) || null).slice(0, 160)}`);
      if (p.sw) n++;
    }));
    if (build.SEATWEEK) reports.push('seat week: ' + n + ' holder(s) on a street with their seat\'s work this week (' + want.size + ' holder(s) worked)');
  }
  // Who was seen (SEEN, 2026-12-13; build.js data.seen, only with SEEN=1): data.seen[<id>] is, for someone on a street,
  // every LifeHistory_Log row of this cycle tagged evening:sawFamous whose seen:<POPID> tag is theirs — never the
  // sentence — grouped by place in the log's order: { at: the Business_Ledger Name of the business the row names by id
  // (biz:, else PlaceId, else place:) } or { st: its nh: street } when it names no business on the ledger, and by: the
  // sighters ({ id: POPID, n: the row's Name, else the name on record }) in the log's order, once each. A seen id with no
  // ledger or gone-this-cycle row, or the sighter's own id, gives nothing; nobody else carries a sighting.
  {
    const seen = build.data?.seen;
    if (seen !== undefined) {
      if (!seen || typeof seen !== 'object' || Array.isArray(seen)) fail('seen', 'data.seen', 'expected an object');
      else {
        const cyc = String(build.CYCLE), onStreet = new Set();
        for (const h of build.data.hoods || []) for (const p of h?.people || []) if (p?.id) onStreet.add(p.id);
        const recName = id => { const row = ledger.get(id) || gone.get(id); return row ? nameOf(row).trim() : ''; };
        const want = new Map();
        for (const r of sources.life || []) {
          if (String(r.Cycle) !== cyc || !r.EventText || /^(CareerState|Question(\||$))/.test(r.EventTag || '')) continue;
          const tags = String(r.EventTag || '').split('|').map(t => t.trim());
          if (!tags.includes('evening:sawFamous')) continue;
          const val = pre => { for (const t of tags) if (t.startsWith(pre)) return t.slice(pre.length).trim(); return ''; };
          const who = val('seen:'), by = String(r.POPID || '').trim();
          if (!/^POP-\d+$/.test(who) || !by || who === by || !recName(who) || !onStreet.has(who)) continue;
          const n = String(r.Name || '').trim() || recName(by); if (!n) continue;
          const bid = val('biz:') || String(r.PlaceId || '').trim() || val('place:'), B = bid ? businesses.get(bid) : null, st = val('nh:');
          const key = B ? 'b:' + bid : st ? 's:' + st : null; if (!key) continue;
          if (!want.has(who)) want.set(who, new Map());
          const places = want.get(who);
          if (!places.has(key)) places.set(key, B ? { at: String(B.Name || '').trim(), by: [] } : { st, by: [] });
          const e = places.get(key); if (!e.by.some(x => x.id === by)) e.by.push({ id: by, n });
        }
        for (const [id, got] of Object.entries(seen)) {
          if (!onStreet.has(id)) { fail('seen', id, 'shown as seen, and they are on no street of the page'); continue; }
          if (!want.has(id)) { fail('seen', id, 'shown as seen, and no row of this cycle tags them seen'); continue; }
          const w = Array.from(want.get(id).values());
          if (!equal(got, w)) fail('seen', id, `the page says ${JSON.stringify(got).slice(0, 200)}; the rows say ${JSON.stringify(w).slice(0, 200)}`);
        }
        for (const id of want.keys()) if (!seen[id]) fail('seen', id, 'rows of this cycle tag them seen; the page shows none');
        reports.push(`SEEN ${want.size} person(s) on a street tagged seen last night: ${Array.from(want).map(([id, m]) => recName(id) + ' (' + Array.from(m.values()).map(e => (e.at || e.st) + ' by ' + e.by.length).join(', ') + ')').join('; ') || 'none'}`);
      }
    }
  }
  // This week against last (CHANGED): a person's `chg` is, in order, what two rows say changed — their one active
  // household's street (when it is the ledger's home this week) and HousingType, each bond row of the same BondId and
  // pair whose Status moved — "<field>: <last week> last week, <this week> this week." as the rows write them; none when
  // a line of theirs this week already says it (a move, wedding, divorce, birth or death, a home bought or sold;
  // ConnectionWithdrawn / ConnectionMaintained naming the other by id); none for or about someone who left the ledger
  // this week; none at all when prev/ is not the week before. Nobody carries a work line.
  {
    const t = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim(), cyc = String(build.data.cycle), P = sources.prev, want = new Map();
    const fresh = P && Number(P.meta && P.meta.cycle) === Number(cyc) - 1;
    if (build.CHANGED && fresh) {
      const heads = new Map();
      for (const r of (sources.life || [])) { if (String(r.Cycle) !== cyc || !r.EventText || /^(CareerState|Question(\||$))/.test(r.EventTag || '')) continue;
        const tags = String(r.EventTag || '').split('|'), cp = tags.find(x => x.indexOf('contactPopId:') === 0);
        if (!heads.has(r.POPID)) heads.set(r.POPID, []); heads.get(r.POPID).push({ h: tags[0], wi: t(r.WithPopId) || (cp ? t(cp.slice(13)) : '') }); }
      const said = (id, re) => (heads.get(id) || []).some(x => re.test(x.h)), add = (id, e) => { if (!want.has(id)) want.set(id, []); want.get(id).push(e); };
      const was = (a, b) => a + ' last week, ' + b + ' this week.';
      const homeOf = rows => { const m = new Map(); for (const h of (rows || [])) { if (t(h.Status).toLowerCase() !== 'active') continue; let mem = []; try { mem = JSON.parse(h.Members || '[]'); } catch (e) { mem = []; } for (const id of (Array.isArray(mem) ? mem : [])) m.set(id, m.has(id) ? null : h); } return m; };
      const hPrev = homeOf(P.households);
      homeOf(sources.households).forEach((b, id) => { const a = hPrev.get(id), L = ledger.get(id); if (!a || !b || !L || gone.has(id)) return; const x = [];
        if (t(a.Neighborhood) && t(b.Neighborhood) && t(a.Neighborhood) !== t(b.Neighborhood) && t(b.Neighborhood) === t(L.Neighborhood)) x.push('Home street: ' + was(t(a.Neighborhood), t(b.Neighborhood)));
        if (t(a.HousingType) && t(b.HousingType) && t(a.HousingType) !== t(b.HousingType)) x.push('Home: ' + was(t(a.HousingType), t(b.HousingType)));
        if (x.length && !said(id, /^(Relocation|Sports-Moved|Wedding|Divorce|Birth|Death)|^(Home|LifeEvent-Home-(Up|Down)-L)$/)) x.forEach(s => add(id, { x: s })); });
      const bPrev = new Map((P.bonds || []).map(r => [t(r.BondId), r])), nm = id => nameOf(ledger.get(id) || gone.get(id) || {});
      for (const r of (sources.bonds || [])) { const o = bPrev.get(t(r.BondId)); if (!o || t(o.CitizenA) !== t(r.CitizenA) || t(o.CitizenB) !== t(r.CitizenB)) continue;
        const a = t(o.Status).toLowerCase(), b = t(r.Status).toLowerCase(), A = t(r.CitizenA), B = t(r.CitizenB); if (!a || !b || a === b || !/^POP-\d+$/.test(A) || !/^POP-\d+$/.test(B) || A === B) continue;
        if (gone.has(A) || gone.has(B)) continue;   // someone who left the ledger this week: their exit is what is said
        const tag = b === 'dormant' ? 'ConnectionWithdrawn' : b === 'active' ? 'ConnectionMaintained' : '';
        for (const [me, other] of [[A, B], [B, A]]) { const n = nm(other); if (!n) continue; if (tag && (heads.get(me) || []).some(x => x.h === tag && x.wi === other)) continue; add(me, { x: 'Tie with ' + n + ': ' + was(a, b), id: other, n }); } }
    }
    let n = 0;
    build.data.hoods.forEach(h => (h.people || []).forEach(p => {
      if (p.chg !== undefined && !build.CHANGED) { fail('changed', p.id, 'carries a change since last week with the switch off'); return; }
      if (!build.CHANGED) return;
      if (!equal(p.chg || null, want.get(p.id) || null)) fail('changed', p.id, `the page says ${JSON.stringify(p.chg || null).slice(0, 160)}; last week's and this week's rows say ${JSON.stringify(want.get(p.id) || null).slice(0, 160)}`);
      if (p.chg) n++;
    }));
    if (build.CHANGED) reports.push(fresh ? 'since last week: ' + n + ' people on a street with a change two rows prove' : 'since last week: not read, output/beats/prev/ is not the week before (' + (P && P.meta ? P.meta.cycle : 'none') + ')');
  }
  // A street's own character (work list I9): converted works, lofts and the back row are drawn only where the sheet's
  // EmployerCharacter is campus, the back row and the untracked works to no more than its BoomIndex allows (any at all
  // needs a boom above 0), and never on a lot somebody on record lives or trades in unless it is a firm of the boom's.
  build.data.hoods.forEach(h => {
    const m = (h.nums && h.nums.map) || {}, lots = h.lay.parcels, wk = lots.filter(p => p.wk), works = lots.filter(p => p.wall === 'works'), loft = lots.filter(p => p.wall === 'loft'), back = h.lay.back || [];
    if (!works.length && !loft.length && !back.length) return;
    if (m.EmployerCharacter !== 'campus') { fail('character', h.name, `drawn as a campus street; the sheet has EmployerCharacter "${m.EmployerCharacter || ''}"`); return; }
    if ((wk.length || back.length) && !(Number(m.BoomIndex) > 0)) fail('character', h.name, `works drawn with BoomIndex "${m.BoomIndex || ''}"`);
    wk.forEach(p => { if (p.b != null || p.hm) fail('character', p.id, 'an untracked works on a lot somebody on record lives or trades in'); });
    works.forEach(p => { if (!p.wk && !p.c) fail('character', p.id, 'a works wall on a lot that is neither a firm of the boom nor untracked'); });
    reports.push(`${h.name}: campus, boom ${m.BoomIndex} — ${works.filter(p => p.c).length} firms and ${wk.length} untracked buildings as works, ${loft.length} homes and shops as lofts, ${back.length} works behind the row`);
  });
  // The news choice: the file the page names is the small copy of a completed daily show, and the page says its week
  // and length as that copy has them. Whether it is the newest delivered show is reported, not failed: the page is as
  // fresh as its last publish.
  {
    const nw = build.data?.news;
    if (nw) {
      let N = null, have = null, last = null;
      try { N = require('./worldViewNews.js'); have = N.cached(); last = N.latestShow(); } catch (e) { fail('news', nw.f, `the show's record could not be read: ${e.message}`); }
      if (N) {
        if (!have || have.file !== nw.f) fail('news', nw.f, 'the page names a show file the cache does not hold');
        else {
          if (nw.cycle !== Number(have.cycle) || nw.mins !== Math.round(have.secs / 60)) fail('news', nw.f, 'week or length does not match the copy');
          const newest = last && N.newsName(last.manifest) === nw.f;
          reports.push(`news: ${nw.f}, ${nw.mins} min, week ${nw.cycle}` + (newest ? ', the newest delivered show' : `, NOT the newest delivered show (${last ? N.newsName(last.manifest) : 'none on record'}): run scripts/worldViewNews.js`));
        }
      }
    }
  }
  // UNDOCKED (work list I6): the pilot shown for the ship in the sky is the pilot of the show's latest applied night up to
  // this week, by the show's own reader; named and given a role as the ledger has them; the line is that reader's own.
  {
    const u = build.data?.undocked; let U = null, nights = null;
    try { U = require('./undockedShowRecord.js'); nights = (Array.isArray(sources.undockedNights) ? sources.undockedNights : U.loadNights()).filter(n => n.cycle <= Number(build.data.cycle)); /* sources.undockedNights: a test's own nights; the run reads the show's record */ } catch (e) { fail('undocked', 'show', `the show's record could not be read: ${e.message}`); }
    if (nights) {
      const n = nights[nights.length - 1];
      if (!n) { if (u) fail('undocked', u.id, 'a pilot is shown and the show has no applied night'); }
      else if (!u) fail('undocked', n.pop, 'the show has an applied night and no pilot is shown');
      else {
        const L = ledger.get(n.pop), nm = L ? nameOf(L) : n.holder;
        if (u.id !== n.pop || u.cycle !== n.cycle || u.day !== U.dayName(n)) fail('undocked', u.id, `shown ${u.id} ${u.day} C${u.cycle}; the show's latest night is ${n.pop} ${U.dayName(n)} C${n.cycle}`);
        if (u.n !== nm) fail('undocked', u.id, `named "${u.n}", the ledger has "${nm}"`);
        if (L && String(n.holder || '').trim() !== nm) fail('undocked', u.id, `the show's row names its pilot "${n.holder}", the ledger has "${nm}" for ${n.pop}`);
        if (L && u.role !== String(L.RoleType || '').trim()) fail('undocked', u.id, 'role does not match the ledger');
        if (u.fact !== U.nightFact(n, nm)) fail('undocked', u.id, "the night's line is not the show reader's");
        if (u.nights !== U.nightsFor(nights, n.pop).length) fail('undocked', u.id, 'nights flown does not match the show');
        reports.push(`UNDOCKED pilot ${u.n} (${u.id}), ${u.day} night C${u.cycle}, matched to the show's record`);
      }
    }
  }
  const households = index(sources.households, 'HouseholdId', 'Household_Ledger');
  // a line under someone who left the city in an earlier cycle is on their record, not in this week's city (world-view/build.js awayBefore)
  const awayBefore = new Set((sources.archive || []).filter(r => /^\d+$/.test(String(r.ExitCycle == null ? '' : r.ExitCycle).trim()) && Number(r.ExitCycle) < cycle && r.POPID && !ledger.has(r.POPID)).map(r => r.POPID));
  const life = arr(sources.life, 'LifeHistory_Log').filter(r => String(r.Cycle) === String(build.CYCLE) && r.EventText && !/^(CareerState|Question(\||$))/.test(r.EventTag || '') && !awayBefore.has(r.POPID));
  const awayLines = arr(sources.life, 'LifeHistory_Log').filter(r => String(r.Cycle) === String(build.CYCLE) && awayBefore.has(r.POPID)).length;
  if (awayLines) reports.push(`AWAY ${awayLines} line(s) this cycle under people who left the city earlier — on their record, not on the page`);
  const reflections = arr(sources.reflections, 'Reflection_Intake');
  const byPerson = new Map(), byReflection = new Map(), shownPeople = new Set();
  for (const row of life) {
    if (!byPerson.has(row.POPID)) byPerson.set(row.POPID, []);
    byPerson.get(row.POPID).push(row);
  }
  for (const row of reflections) {
    if (!byReflection.has(row.POPID)) byReflection.set(row.POPID, []);
    byReflection.get(row.POPID).push(row);
  }
  for (const issue of arr(build.canonProblems, 'canonProblems')) fail('canon', 'build', issue);
  // a switch on and the page without what it adds, or off and with it: the build's own switch (exported) against its data
  for (const [sw, key] of [['TECH', 'tech'], ['SLIPS', 'slips'], ['MONEY', 'money'], ['NIGHTPART', 'nightPart'], ['PAIR', 'pair'], ['SEEN', 'seen']]) if (typeof build[sw] === 'boolean' && build[sw] !== (build.data?.[key] !== undefined)) fail('switch', sw, build[sw] ? `built with ${sw}=1 and the page carries no data.${key}` : `built without ${sw} and the page carries data.${key}`);
  // a street counts for hood variety when its entry is there and, on a page built by default (build.TECH_ONLY_YES), carries `yes`
  const techCounts = te => !!te && (!build.TECH_ONLY_YES || !!te.yes);
  if (build.data?.tech) for (const [n, te] of Object.entries(sources.style?.TECH || {}).filter(e => techCounts(e[1]))) { // every hood-variety entry hangs off phrases of the canon file (with the switch: an idea left off never fails the page)
    const why = Array.isArray(te?.why) ? te.why : [];
    if (!why.length) fail('tech', n, 'a tech entry with no canon phrase');
    for (const w of why) if (typeof w !== 'string' || !w || !sources.canon?.includes(w)) fail('tech', n, `tech phrase absent from canon: ${w}`);
  }
  if (typeof sources.canon !== 'string' || !sources.canon.trim()) fail('canon', 'INSTITUTIONS.md', 'missing canon text');
  const hoods = arr(build.data?.hoods, 'data.hoods');
  if (!hoods.length) fail('shape', 'data.hoods', 'no neighborhoods rendered');
  if (!equal(build.hoods, hoods)) fail('shape', 'hoods', 'export differs from rendered data.hoods');
  const hoodNames = new Set(), parcelIds = new Set(), displayedBiz = new Set(), assigned = new Set();
  for (const h of hoods) {
    if (!h || typeof h.name !== 'string') { fail('shape', 'neighborhood', 'missing name'); continue; }
    if (hoodNames.has(h.name)) fail('duplicate', h.name, 'neighborhood appears twice');
    hoodNames.add(h.name);
    const st = sources.style?.[h.name];
    if (!st || typeof st.q !== 'string' || !st.q || !sources.canon?.includes(st.q)) {
      fail('canon', h.name, 'missing drawing entry or phrase absent from INSTITUTIONS.md');
    }
    // a page built without the look carries none of it: its style is hoods.js less the look (build.js)
    const stOnPage = build.data?.look || !st?.look ? st : { ...st, look: undefined };
    if (!equal(build.data?.style?.[h.name], stOnPage)) fail('canon', h.name, 'rendered style differs from hoods.js');
    if (!build.data?.look && build.data?.style?.[h.name]?.look) fail('look', h.name, 'a street look on a page built without the look');
    for (const key of st?.set || []) {
      const landmark = sources.style?.LANDMARKS?.[key];
      if (landmark && !sources.canon?.includes(landmark)) fail('canon', h.name, `landmark absent from canon: ${landmark}`);
    }
    // The street's own dress (hoods.js look; not drawn on a page built with LOOK=0): every entry names at least one
    // phrase of the canon file, and each is in it. New-build walls and pavement furniture are on a page only when the
    // look is on.
    if (st?.look) {
      const why = Array.isArray(st.look.why) ? st.look.why : [];
      if (!why.length) fail('look', h.name, 'a look with no canon phrase');
      for (const w of why) if (typeof w !== 'string' || !w || !sources.canon?.includes(w)) fail('look', h.name, `look phrase absent from canon: ${w}`);
    }
    // Hood variety (TECH=1): a street wears it only where hoods.js TECH has an entry for it, every phrase of which is in
    // canon, and the sheet's BoomExposure for the cycle names its pavement pieces (TECH_GADGETS) with a BoomIndex above
    // 0. A page built without the switch carries none of it.
    const tk = h.lay?.tech;
    if (tk && !build.data?.tech) fail('tech', h.name, 'hood variety on a page built without it');
    const te = sources.style?.TECH?.[h.name], row = te || tk ? arr(sources.nmap || [], 'Neighborhood_Map').find(r => r.Neighborhood === h.name && String(r.Cycle) === String(build.CYCLE)) : null;
    // with the switch, every street the rule gives it wears it (build.js layout: an entry, a label TECH_GADGETS has, a BoomIndex above 0)
    if (!tk && build.data?.tech && techCounts(te) && row && TECH_GADGETS[String(row.BoomExposure ?? '').trim()] && Number(row.BoomIndex) > 0) fail('tech', h.name, 'an entry, the sheet\'s label and a BoomIndex above 0, and the street does not wear it');
    if (tk) {
      if (!te) fail('tech', h.name, 'hood variety on a street with no canon entry for it');
      else if (!techCounts(te)) fail('tech', h.name, 'hood variety on a street whose entry has no yes, on a page built by default');
      const why = Array.isArray(tk.why) ? tk.why : [];
      if (!why.length) fail('tech', h.name, 'hood variety with no canon phrase');
      for (const w of why) if (typeof w !== 'string' || !w || !sources.canon?.includes(w)) fail('tech', h.name, `tech phrase absent from canon: ${w}`);
      if (te && !equal(why, te.why)) fail('tech', h.name, 'tech phrases differ from hoods.js');
      const exp = String(row?.BoomExposure ?? '').trim();
      if (!row) fail('tech', h.name, 'hood variety with no Neighborhood_Map row for the cycle');
      else {
        if (tk.exp !== exp) fail('tech', h.name, `read as BoomExposure "${tk.exp}", the sheet has "${exp}"`);
        if (!TECH_GADGETS[exp] || !equal(tk.furn, TECH_GADGETS[exp])) fail('tech', h.name, `pavement pieces ${JSON.stringify(tk.furn)} are not the ones for BoomExposure "${exp}"`);
        if (!(Number(row.BoomIndex) > 0)) fail('tech', h.name, `hood variety with BoomIndex "${row.BoomIndex ?? ''}"`);
        else if (tk.boom !== Math.min(1, Number(row.BoomIndex))) fail('tech', h.name, `boom ${tk.boom} is not the sheet's BoomIndex ${row.BoomIndex} (held to 1 at most)`);
      }
      for (const k of TECH_DRESS) if ((k === 'blocks' ? tk.blocks?.length : tk[k]) && !te?.[k]) fail('tech', h.name, `${k} drawn and hoods.js TECH does not give them`);
      // and every dress the entry gives is on the page (the new blocks a list, which may be empty: the share BoomIndex builds, clear of the rail and big places)
      for (const k of TECH_DRESS) if (te?.[k] && !(k === 'blocks' ? Array.isArray(tk.blocks) : tk[k] === 1)) fail('tech', h.name, `hoods.js TECH gives ${k} and the page has none`);
      for (const q of tk.blocks || []) if (!(q.x >= 16) || q.s === h.lay.water || ![-1, 1].includes(q.s)) fail('tech', h.name, `a new block at ${q.s}/${q.z} stands on the street's own ground or on the water side`);
      reports.push(`TECH ${h.name}: ${exp}, ${why.length} canon phrase(s) — ${(tk.blocks || []).length} new blocks; ${TECH_DRESS.filter(k => k !== 'blocks' && tk[k]).join(', ') || 'no dress'}; ${tk.furn.join(', ')}`);
    }
    if (!build.data?.look) {
      if (h.lay?.furn) fail('look', h.name, 'pavement furniture on a page built without the look');
      for (const p of h.lay?.parcels || []) if (p.wall === 'flats') fail('look', p.id, 'a new-build wall on a page built without the look');
    }
    const biz = arr(h.biz, `${h.name}.biz`);
    for (const b of biz) {
      if (!b || !b.id) { fail('business', h.name, 'missing business id'); continue; }
      if (displayedBiz.has(b.id)) fail('duplicate', b.id, 'business listed more than once');
      displayedBiz.add(b.id);
      const source = businesses.get(b.id);
      if (!source || source.Neighborhood !== h.name || source.Name !== b.n || source.Sector !== b.s) {
        fail('business', `${h.name}/${b.id}`, 'name, sector or neighborhood does not match Business_Ledger');
      }
      // The room a business is given (room-kind.js; a trade's own room): the kind on the page is the one the ledger
      // row's own words give, and a trade's room needs that trade's word in the row — stated here a second time, on
      // its own, so a loosened read in room-kind.js fails here. None of it on a page built without the rooms.
      if (!build.data?.rooms) { if (b.rk) fail('room', b.id, 'a room kind on a page built without the rooms'); }
      else if (source) {
        const want = ROOM_KIND(source.Name, source.Sector, true, ROOM_TRADES).kind, word = ROOM_WORDS[b.rk];
        if (b.rk !== want) fail('room', b.id, `room kind ${b.rk} is not what the row's own words give (${want})`);
        else if (ROOM_TRADES[b.rk] && !(word && word.test(`${source.Sector} ${source.Name}`))) fail('room', b.id, `a ${b.rk} room with no such word in the row`);
      }
    }
    const placements = [
      ...arr(h.lay?.parcels, `${h.name}.parcels`).map(p => ({ p, parcel: true })),
      ...arr(h.lay?.places, `${h.name}.places`).map(p => ({ p, parcel: false })),
    ];
    for (const { p, parcel } of placements) {
      if (!p || typeof p !== 'object') { fail('shape', h.name, 'invalid placement'); continue; }
      if (parcel) {
        if (typeof p.id !== 'string' || !p.id) fail('parcel', h.name, 'missing parcel id');
        else if (parcelIds.has(p.id)) fail('duplicate', p.id, 'parcel id is not unique');
        else parcelIds.add(p.id);
      }
      if (p.b == null && parcel) continue; // unoccupied scenery is legitimate
      if (!parcel && p.type === 'rail' && p.b == null) { // a bare rail crossing: no business of its own, there because the engine lists a station for this neighborhood
        if (sources.stations && !sources.stations[h.name]) fail('rail', h.name, 'rail crossing on a street the engine lists no station for');
        continue;
      }
      if (!Number.isInteger(p.b) || p.b < 0 || !biz[p.b]?.id) { fail('placement', h.name, 'invalid business index'); continue; }
      const id = biz[p.b].id;
      if (assigned.has(id)) fail('duplicate', id, 'business assigned to more than one parcel/place');
      assigned.add(id);
    }
    for (const p of arr(h.people, `${h.name}.people`)) {
      if (!p || typeof p.n !== 'string' || !p.n) { fail('identity', h.name, 'person has no name'); continue; }
      const where = `${h.name}/${p.n}`;
      const id = p.id;
      if (typeof id !== 'string' || !/^POP-\d{5}$/.test(id) || (!ledger.has(id) && !gone.has(id))) {
        fail('identity', where, 'missing or unknown POPID'); continue;
      }
      if (shownPeople.has(id)) fail('identity', where, `${id} is drawn on a second street; one body stands on one`);
      shownPeople.add(id);
      const rows = byPerson.get(id) || [];
      if (!rows.length) fail('identity', where, `no current event rows for ${id}`);
      const events = [['x', p.x]];
      for (const [i, a] of arr(p.all, `${where}.all`).entries()) {
        if (!Array.isArray(a) || a.length !== 2) fail('shape', `${where}.all[${i}]`, 'expected [kind, EventText]');
        else events.push([`all[${i}][1]`, a[1]]);
      }
      for (const [field, text] of events) {
        if (typeof text !== 'string' || !text || !rows.some(r => r.EventText === text)) {
          fail('event', `${where}.${field}`, `no verbatim C${cycle} LifeHistory_Log row for ${id}: ${JSON.stringify(text)}`);
        }
      }
      const l = ledger.get(id) || gone.get(id);
      if (!l || nameOf(l) !== p.n) { fail('identity', where, `no matching citizen snapshot name for ${id}`); continue; }
      // gone this cycle: the page says so with the archive row's own reason, and carries nothing the ledger alone
      // gives (a home, a household, work, a business they run, their history) — the ledger no longer has them
      const wantGone = gone.has(id) ? (String(l.ArchiveReason || '').trim() || 'gone') : undefined;
      if (p.gone !== wantGone) fail('gone', where, wantGone ? `Citizen_Archive has them leaving this cycle (${wantGone}), the page says ${JSON.stringify(p.gone)}` : `the page says ${JSON.stringify(p.gone)}; no Citizen_Archive row has them leaving this cycle`);
      if (wantGone) for (const k of ['lives', 'hh', 'home', 'emp', 'fmr', 'runs', 'hist', 'bio', 'tier']) if (p[k] !== undefined) fail('gone', where, `carries ${k}, a ledger field, with no ledger row`);
      const residence = wantGone ? '' : String(l.Neighborhood || '').trim();
      if ((p.lives || '') !== residence) fail('lives', where, 'does not match snapshot Neighborhood');
      if (p.noPlace !== undefined && p.noPlace !== 1 && p.noPlace !== true) fail('noPlace', where, 'expected 1 or true when present');
      if (p.noPlace) {
        if (!residence || h.name !== residence || rows.some(r => r.Neighborhood)) {
          fail('noPlace', where, 'requires locationless events and placement at ledger home');
        }
      } else if (!rows.some(r => r.Neighborhood === h.name)) {
        fail('noPlace', where, 'no current event locates this person on this street; home placement must be disclosed');
      }
      if (p.g !== sexOf(l.Gender)) fail('sex', where, 'does not match snapshot Gender');
      if (p.ab !== engine.band(l.BirthYear, simYear)) fail('band', where, 'does not match engine deriveLifeState_');
      if ((p.role || '') !== String(l.RoleType || '').trim()) fail('role', where, 'does not match snapshot RoleType');
      const quotes = [];
      if (p.said !== undefined) quotes.push(['said', p.said]);
      if (p.saidMore !== undefined) quotes.push(...arr(p.saidMore, `${where}.saidMore`).map((s, i) => [`saidMore[${i}]`, s]));
      for (const [field, q] of quotes) {
        const prefix = typeof q?.x === 'string' ? q.x.replace(/…$/, '') : '';
        if (!prefix || q.x.length > 300 || !validCycle(q.c) || !(byReflection.get(id) || []).some(r =>
          Number(r.Cycle) === Number(q.c) && normalize(r.ReflectionExcerpt).startsWith(prefix))) {
          fail('reflection', `${where}.${field}`, `no matching excerpt prefix and cycle for ${id}`);
        }
        if (Number(q?.c) > cycle) fail('future', `${where}.${field}`, `reflection C${q.c} is later than page C${cycle}`);
      }
      // one answer, once (G-EC68): the same words from the same cycle never show twice on a card
      { const once = new Set(); for (const [field, q] of quotes) { if (typeof q?.x !== 'string') continue; const k = Number(q.c) + '|' + q.x; if (once.has(k)) fail('saidTwice', `${where}.${field}`, `the same C${q.c} answer is on the card twice`); once.add(k); } }
      if (p.home !== undefined || p.hh !== undefined) {
        const home = households.get(l.HouseholdId);
        if (!home || p.hh !== l.HouseholdId || !p.home || !Array.isArray(p.home.with)) {
          fail('home', where, 'no matching HouseholdId/household/with array');
        } else {
          let members;
          try { members = JSON.parse(home.Members); } catch { members = null; }
          if (!Array.isArray(members) || members.some(m => typeof m !== 'string') || !members.includes(id)) {
            fail('home', where, 'household Members is malformed or does not include this person');
          } else {
            const missing = members.filter(m => !ledger.has(m) && !gone.has(m));
            if (missing.length) fail('home', where, `unresolved member ids: ${missing.join(', ')}`);
            const expected = members.filter(m => m !== id && !gone.has(m)).map(m => ledger.has(m) ? nameOf(ledger.get(m)) : null);
            if (!equal(p.home.with.slice().sort(), expected.slice().sort())) fail('home', where, 'with names do not match household members');
          }
          if (p.home.type !== (home.HouseholdType || '') || p.home.housing !== (home.HousingType || '')) fail('home', where, 'household type/housing mismatch');
        }
      }
      { // an open hospital stay on the page is the Hospital_Ledger row's own, and every open stay of a shown person is on it
        const stay = (sources.hospital || []).find(r => r.POPID === id && String(r.Cause || '').trim() && String(r.AdmitCycle).trim() !== '' && Number(r.AdmitCycle) <= Number(cycle) && (String(r.DischargeCycle || '').trim() === '' || Number(r.DischargeCycle) > Number(cycle)));
        if (p.care !== undefined && !(stay && p.care.since === Number(stay.AdmitCycle) && p.care.cause === String(stay.Cause).trim())) fail('care', where, 'no open Hospital_Ledger stay says this');
        if (stay && p.care === undefined) fail('care', where, 'an open Hospital_Ledger stay is not on their page');
      }
      { // bets: each line on the page is one Casino_Ledger slip of theirs placed or settled this cycle, its stake and what it was on; every such slip is there
        const mine = (sources.casino || []).filter(r => r.POPID === id && (String(r.Status).trim() === 'open' || String(r.CyclePlaced).trim() === String(cycle) || String(r.CycleSettled).trim() === String(cycle)) && Number(r.Stake) > 0);
        const got = Array.isArray(p.bets) ? p.bets : p.bets === undefined ? [] : null;
        if (!got) fail('bets', where, 'expected a list of lines');
        else {
          if (got.length !== mine.length) fail('bets', where, `${mine.length} slips this cycle on Casino_Ledger, ${got.length} on the page`);
          const left = mine.slice(), money = n => '$' + Math.round(n).toLocaleString('en-US');
          for (const x of got) {
            const i = left.findIndex(r => { const st = String(r.Status).trim(), stake = Number(r.Stake), pay = Number(r.Payout);
              const lead = st === 'open' ? 'Has ' + money(stake) + ' on ' : st === 'settled-win' ? 'Won ' + money(pay - stake) + ' on ' : st === 'settled-loss' ? 'Lost ' + money(stake) + ' on ' : /^void/.test(st) ? 'Their ' + money(stake) + ' on ' : null;
              const tail = st === 'open' ? ', placed week ' + String(r.CyclePlaced).trim() + '.' : /^void/.test(st) ? ' came back, week ' + String(r.CycleSettled).trim() + '.' : ', week ' + String(r.CycleSettled).trim() + '.';
              return lead !== null && typeof x === 'string' && x.startsWith(lead) && x.endsWith(tail); });
            if (i < 0) fail('bets', where, `no slip of theirs this cycle says this: ${String(x).slice(0, 80)}`); else left.splice(i, 1);
          }
        }
      }
      if (p.emp !== undefined) {
        const emp = businesses.get(l.EmployerBizId);
        if (!emp || emp.Name !== p.emp) fail('employer', where, 'name does not resolve through EmployerBizId');
      }
      if (p.runs !== undefined) {
        const seenRuns = new Set();
        for (const run of arr(p.runs, `${where}.runs`)) {
          const matches = Array.from(businesses.values()).filter(b => b.Name === run?.n && b.Neighborhood === run?.hood &&
            (String(b.Key_Personnel || '').match(/\bPOP-\d+\b/g) || []).includes(id));
          if (matches.length !== 1) fail('runs', where, 'business name/neighborhood does not resolve uniquely through Key_Personnel');
          else if (seenRuns.has(matches[0].BIZ_ID)) fail('runs', where, 'duplicate business');
          else seenRuns.add(matches[0].BIZ_ID);
        }
      }
    }
  }
  // notShown has names rather than ids. Prefer citizens missing everywhere;
  // a per-street cap can also omit someone who appears on a different street.
  const omitted = new Set(), omissionEntries = new Set();
  for (const p of arr(build.data?.notShown, 'data.notShown')) {
    const rowOf = id => ledger.get(id) || gone.get(id);
    const candidates = Array.from(byPerson.keys()).filter(id => rowOf(id) && nameOf(rowOf(id)) === p?.n);
    const unseen = candidates.filter(id => !shownPeople.has(id));
    const matches = unseen.length ? unseen : candidates;
    if (matches.length !== 1 || !p?.why || typeof p.why !== 'string') {
      fail('notShown', p?.n || 'entry', 'must identify one omitted current-event citizen and explain omission'); continue;
    }
    const id = matches[0];
    const entry = JSON.stringify([id, p.why]);
    if (omissionEntries.has(entry)) fail('notShown', id, 'duplicate omission');
    omissionEntries.add(entry);
    omitted.add(id);
    if (p.role && p.role !== String(rowOf(id).RoleType || '').trim()) fail('notShown', id, 'role does not match snapshot');
  }
  for (const id of byPerson.keys()) {
    if (!shownPeople.has(id) && !omitted.has(id)) fail('missing-person', id, 'current events have neither a person nor a notShown entry');
  }
  if (gone.size) reports.push(`GONE ${gone.size} left the ledger this cycle (Citizen_Archive): ${Array.from(gone.values()).filter(r => shownPeople.has(r.POPID)).map(r => nameOf(r) + ' (' + (String(r.ArchiveReason || '').trim() || 'gone') + ')').join(', ') || 'none'} on a street with this week's lines`);
  const knownUnplaced = new Set();
  for (const b of arr(build.data?.unplacedBiz, 'data.unplacedBiz')) {
    const matches = Array.from(businesses.values()).filter(source => source.Name === b?.n && source.Neighborhood === b?.hood);
    if (matches.length !== 1 || hoodNames.has(b?.hood) || assigned.has(matches[0]?.BIZ_ID)) {
      fail('unplaced-list', b?.n || 'entry', 'must identify one ledger business outside the rendered streets'); continue;
    }
    const id = matches[0].BIZ_ID;
    if (knownUnplaced.has(id)) { fail('unplaced-list', id, 'duplicate known-unplaced entry'); continue; }
    knownUnplaced.add(id);
    reports.push(`KNOWN-UNPLACED ${id}: ${JSON.stringify(b.n)} (${JSON.stringify(b.hood)})`);
  }
  for (const b of businesses.values()) {
    if (!assigned.has(b.BIZ_ID) && !knownUnplaced.has(b.BIZ_ID)) fail('unplaced', b.BIZ_ID, `${b.Name} (${b.Neighborhood}) has no parcel or place and is not listed as known-unplaced`);
  }
  // the rail line: a street says it has stations exactly when the engine's list does
  if (sources.stations) for (const h of hoods) if (!equal(h.rail || [], sources.stations[h.name] || [])) fail('rail', h.name, 'stations differ from the engine list (OAKLAND_BART_STATIONS)');
  // chaos cars: every one on a street is a row of the world summary's Chaos Events table, on the street that row
  // points to, with the summary's own seed line; every row of the table is on a street or listed as elsewhere
  if (sources.chaosCars !== undefined || sources.worldSummary !== undefined) {
    const fromTab = sources.chaosCars !== undefined;
    if (fromTab && !Array.isArray(sources.chaosCars)) fail('chaos', 'source', 'the Chaos_Cars copy could not be read');
    const tab = fromTab && Array.isArray(sources.chaosCars) ? sources.chaosCars : [];
    const section = fromTab ? null : /^## Chaos Events[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(sources.worldSummary || '');
    const tableRows = section ? section[1].split('\n').filter(l => /^\| [a-z_]+ \|/.test(l)).map(l => l.split('|').map(x => x.trim())) : [];
    const pool = fromTab ? tab.map(r => `${r.VehicleType || ''}|${r.DiceOutcome || ''}|${r.TargetScope || ''} ${r.TargetId || ''}`)
      : tableRows.map(c => `${c[1]}|${c[2]}|${c[3].replace(/\s+\(T\d\)$/, '')}`);
    const seedKnown = (seed) => fromTab ? tab.some(r => String(r.ChaosNarrativeSeed || '').trim() === seed) : (sources.worldSummary || '').includes(seed);
    const drawn = [];
    for (const h of hoods) for (const ev of arr(h.chaos || [], `${h.name}.chaos`)) {
      const key = `${ev?.v}|${ev?.o}|${ev?.scope} ${ev?.id}`, at = pool.indexOf(key);
      if (ev?.test) { fail('chaos', h.name, 'look-test chaos car in a build'); continue; }
      if (at < 0) { fail('chaos', h.name, `no Chaos Events row for ${key}`); continue; }
      pool.splice(at, 1); drawn.push(key);
      if (ev.seed && !seedKnown(ev.seed)) fail('chaos', h.name, `seed line is not the ${fromTab ? "tab's" : "summary's"}: ${JSON.stringify(ev.seed)}`);
      if (ev.scope === 'neighborhood' && ev.id !== h.name) fail('chaos', h.name, `neighborhood row for ${ev.id} drawn here`);
      if (ev.scope === 'business' && businesses.get(ev.id)?.Neighborhood !== h.name) fail('chaos', h.name, `business ${ev.id} is not on this street`);
      if (ev.scope === 'port' && !arr(h.biz, `${h.name}.biz`).some(b => b.n === ev.id)) fail('chaos', h.name, `${ev.id} is not on this street`);
      if (ev.v === 'bart_train' && !arr(h.lay?.places || [], `${h.name}.places`).some(p => p.type === 'station' || p.type === 'rail')) fail('chaos', h.name, 'a train on a street with no line');
      if (ev.scope === 'citizen' && !arr(h.people, `${h.name}.people`).some(p => p.id === ev.id) && String(ledger.get(ev.id)?.Neighborhood || '').trim() !== h.name) fail('chaos', h.name, `citizen ${ev.id} is neither shown nor living on this street`);
    }
    for (const ev of arr(build.data?.chaos?.elsewhere || [], 'data.chaos.elsewhere')) { const key = `${ev?.v}|${ev?.o}|${ev?.scope} ${ev?.id}`, at = pool.indexOf(key); if (at < 0) fail('chaos', 'elsewhere', `no Chaos Events row for ${key}`); else pool.splice(at, 1); }
    for (const key of pool) fail('chaos', 'missing', `Chaos Events row neither on a street nor listed elsewhere: ${key}`);
    if (drawn.length) reports.push(`CHAOS ${drawn.length} on streets: ${drawn.join('; ')}`);
  }
  // direction scale: where a street stands is the engine's own Neighborhood_Map row for it this cycle, never the
  // page's. The word is NeighborhoodTrajectory; the scale is TrajectoryMomentum - 5 (a blank cell is 5, as the engine
  // reads it); since is TrajectoryStartCycle.
  {
    const rows = new Map(arr(sources.nmap || [], 'Neighborhood_Map').filter(r => String(r.Cycle) === String(build.CYCLE)).map(r => [r.Neighborhood, r]));
    let matched = 0;
    for (const h of hoods) {
      const st = h?.state, row = rows.get(h?.name);
      if (st?.test) { fail('state', h.name, 'look-test scale in a build'); continue; }
      if (!row) { if (st) fail('state', h.name, 'a state with no Neighborhood_Map row for this cycle'); continue; }
      const m = row.TrajectoryMomentum === '' || row.TrajectoryMomentum == null ? 5 : Number(row.TrajectoryMomentum);
      const want = Number.isFinite(m) ? { dir: String(row.NeighborhoodTrajectory || '').trim().toLowerCase(), scale: Math.max(-5, Math.min(5, Math.round(m) - 5)) } : null;
      if (want && /^\d+$/.test(String(row.TrajectoryStartCycle))) want.since = Number(row.TrajectoryStartCycle);
      if (!equal(st || null, want)) fail('state', h.name, `does not match its Neighborhood_Map row: page ${JSON.stringify(st || null)}, row ${JSON.stringify(want)}`);
      else matched++;
    }
    if (matched) reports.push(`STATE ${matched} streets on the direction scale, each matched to its Neighborhood_Map row`);
  }
  // ties: every tie on the page is an active Relationship_Bonds row between two citizen ids, in the row's own
  // order, with the row's type, intensity, note (less the seeding mark) and cycles; every such row with someone on
  // a street is on the page; a name given for someone off the streets is the ledger's; and a conversation shown on
  // a tie is that pair's latest saved one at or before the page's cycle, line for line.
  {
    const ties = arr(build.data?.ties || [], 'data.ties'), off = build.data?.offStreet || {};
    const isPop = v => /^POP-\d+$/.test(String(v || '')), key = (a, b) => (a < b ? `${a}|${b}` : `${b}|${a}`);
    const rows = new Map();
    for (const r of arr(sources.bonds || [], 'Relationship_Bonds')) {
      if (String(r?.Status || '').trim().toLowerCase() !== 'active' || !isPop(r.CitizenA) || !isPop(r.CitizenB) || r.CitizenA === r.CitizenB) continue;
      if (rows.has(key(r.CitizenA, r.CitizenB))) fail('tie', key(r.CitizenA, r.CitizenB), 'two active Relationship_Bonds rows for one pair');
      rows.set(key(r.CitizenA, r.CitizenB), r);
    }
    const latest = new Map();
    for (const [f, text] of Object.entries(sources.exchanges || {})) {
      const m = /^exchange_c(\d+)_(\d{4}-\d{2}-\d{2})_conversation\.md$/.exec(f); if (!m || Number(m[1]) > cycle) continue;
      const pm = /^- participants: (.+)$/m.exec(text), ps = pm ? pm[1].split(' | ').map(x => /^(POP-\d+) (.+)$/.exec(x.trim())) : [];
      if (ps.length !== 2 || ps.some(x => !x)) continue;
      const lines = []; let stray = 0;
      for (const l of text.split('\n')) { const lm = /^\*\*(.+?):\*\* (.*)$/.exec(l); if (!lm) continue; const i = lm[1] === ps[0][2] ? 0 : lm[1] === ps[1][2] ? 1 : -1; if (i < 0) stray++; else lines.push([ps[i][1], lm[2].trim()]); }
      if (stray || !lines.length) continue;
      const k = key(ps[0][1], ps[1][1]), prev = latest.get(k);
      if (!prev || prev.c < Number(m[1]) || (prev.c === Number(m[1]) && prev.date < m[2])) latest.set(k, { c: Number(m[1]), date: m[2], lines });
    }
    const seen = new Set(); let talks = 0;
    for (const t of ties) {
      const where = `${t?.a}~${t?.b}`, row = rows.get(key(t?.a, t?.b));
      if (!row) { fail('tie', where, 'no active Relationship_Bonds row between these two citizen ids'); continue; }
      if (seen.has(key(t.a, t.b))) { fail('tie', where, 'tie listed twice'); continue; }
      seen.add(key(t.a, t.b));
      if (t.a !== row.CitizenA || t.b !== row.CitizenB) fail('tie', where, 'not in the row\'s own order (CitizenA, CitizenB)');
      if (!shownPeople.has(t.a) && !shownPeople.has(t.b)) fail('tie', where, 'neither person is on a street');
      const want = { a: row.CitizenA, b: row.CitizenB, t: String(row.BondType || '').trim().toLowerCase(), i: Number(row.Intensity) || 0 };
      const note = String(row.Notes || '').replace(/^seeded\s*/, '').trim(); if (note) want.note = note;
      if (/^\d+$/.test(String(row.CycleCreated))) want.since = Number(row.CycleCreated);
      if (/^\d+$/.test(String(row.LastUpdate))) want.up = Number(row.LastUpdate);
      const tk = latest.get(key(t.a, t.b));
      if (tk) { want.talk = { c: tk.c, lines: tk.lines.map(l => [l[0] === row.CitizenA ? 0 : 1, l[1]]) }; talks++; }
      if (!equal(t, want)) fail('tie', where, `does not match its Relationship_Bonds row${tk || t.talk ? ' and saved conversation' : ''}: page ${JSON.stringify(t).slice(0, 300)}, source ${JSON.stringify(want).slice(0, 300)}`);
      for (const id of [t.a, t.b]) if (!shownPeople.has(id) && (!ledger.get(id) || off[id] !== nameOf(ledger.get(id)))) fail('tie', where, `${id} is off the streets and its name is not the ledger's`);
    }
    for (const [k, row] of rows) {
      if (seen.has(k) || (!shownPeople.has(row.CitizenA) && !shownPeople.has(row.CitizenB))) continue;
      const away = shownPeople.has(row.CitizenA) ? row.CitizenB : row.CitizenA;
      if (shownPeople.has(away) || (ledger.get(away) && nameOf(ledger.get(away)))) fail('tie', k, 'an active bond with someone on a street is missing from the page');
    }
    for (const id of Object.keys(off)) if (!ties.some(t => t?.a === id || t?.b === id)) fail('tie', id, 'named as off the streets but on no tie');
    if (ties.length) reports.push(`TIES ${ties.length} matched to active Relationship_Bonds rows; ${talks} carry the pair's latest saved conversation`);
  }
  // homes: every home on the page is an active Household_Ledger row of that street's neighborhood, with the row's
  // own housing type, kind, head, members (named from the ledger), rent (a renter's) and cycle; it stands on a lot
  // of that street that points back at it, alone in a house or in a unit nobody else has; and every active
  // household of a shown neighborhood has exactly one home (one in a neighborhood with no street is listed).
  {
    const seen = new Set(); let matched = 0;
    for (const h of hoods) {
      const lots = new Map(arr(h?.lay?.parcels || [], `${h?.name}.parcels`).concat(arr(h?.block?.parcels || [], `${h?.name}.block.parcels`)).map(p => [p?.id, p])), taken = new Set(), homes = arr(h?.homes || [], `${h?.name}.homes`);
      homes.forEach((hm, k) => {
        const where = `${h.name}/${hm?.hh}`, row = households.get(hm?.hh);
        if (!row || String(row.Status || '').trim().toLowerCase() !== 'active') { fail('home', where, 'no active Household_Ledger row'); return; }
        if (seen.has(hm.hh)) { fail('home', where, 'household has more than one home'); return; }
        seen.add(hm.hh);
        if (row.Neighborhood !== h.name) fail('home', where, `the household's neighborhood is ${row.Neighborhood}`);
        let mem = []; try { mem = JSON.parse(row.Members || '[]'); } catch (e) { mem = []; }
        const own = /^own/i.test(String(row.HousingType || '')) ? 1 : 0;
        const want = { hh: row.HouseholdId, own, type: String(row.HouseholdType || ''), mem: (Array.isArray(mem) ? mem : []).map(id => [id, ledger.get(id) ? nameOf(ledger.get(id)) : '']).filter(m => m[1]) };
        if (row.HeadOfHousehold) want.head = String(row.HeadOfHousehold);
        if (!own && Number(row.MonthlyRent) > 0) want.rent = Number(row.MonthlyRent);
        if (/^\d+$/.test(String(row.FormedCycle))) want.since = Number(row.FormedCycle);
        const got = Object.assign({}, hm); delete got.lot; delete got.unit;
        if (!equal(got, want)) fail('home', where, `does not match its Household_Ledger row: page ${JSON.stringify(got).slice(0, 260)}, row ${JSON.stringify(want).slice(0, 260)}`);
        else matched++;
        const lot = lots.get(hm.lot);
        if (!lot) { fail('home', where, `lot ${hm.lot} is not a parcel of this street`); return; }
        if (!Array.isArray(lot.hm) || !lot.hm.includes(k)) fail('home', where, `lot ${hm.lot} does not point back at this home`);
        const spot = lot.k === 'h' ? lot.id : `${lot.id}/${hm.unit}`;
        if (lot.k === 'h' ? hm.unit !== undefined : !hm.unit) fail('home', where, lot.k === 'h' ? 'a unit in a house' : 'no unit in a building');
        if (taken.has(spot)) fail('home', where, `${spot} already has a household`);
        taken.add(spot);
      });
      for (const p of lots.values()) for (const k of arr(p?.hm || [], `${h.name}.${p?.id}.hm`)) if (homes[k]?.lot !== p.id) fail('home', `${h.name}/${p.id}`, 'lot points at a home that is not on it');
    }
    const elsewhere = new Set(arr(build.data?.homesElsewhere || [], 'data.homesElsewhere').map(e => e?.hh));
    for (const row of households.values()) {
      if (String(row.Status || '').trim().toLowerCase() !== 'active' || !row.Neighborhood) continue;
      if (hoodNames.has(row.Neighborhood) ? !seen.has(row.HouseholdId) : !elsewhere.has(row.HouseholdId)) fail('home', row.HouseholdId, hoodNames.has(row.Neighborhood) ? `active household of ${row.Neighborhood} has no home on the page` : 'active household of a neighborhood with no street is not listed');
    }
    if (matched) reports.push(`HOMES ${matched} households matched to active Household_Ledger rows, each on one lot of its street`);
  }
  // staff: someone marked as working at a business on their street has an Active Employment_Roster row there, and
  // anyone with such a row at a business on the street they are shown on is marked (unless they run the place)
  {
    const works = new Map(); for (const r of arr(sources.roster || [], 'Employment_Roster')) if (String(r?.Status || '').trim().toLowerCase() === 'active' && r.POP_ID && r.BIZ_ID) { if (!works.has(r.POP_ID)) works.set(r.POP_ID, new Set()); works.get(r.POP_ID).add(r.BIZ_ID); }
    let n = 0;
    for (const h of hoods) for (const p of arr(h?.people || [], `${h?.name}.people`)) {
      const biz = arr(h.biz || [], `${h.name}.biz`), mine = works.get(p?.id) || new Set(), first = biz.findIndex(b => mine.has(b?.id));
      if (p?.wk !== undefined) { if (!mine.has(biz[p.wk]?.id)) fail('staff', `${h.name}/${p.id}`, 'no Active Employment_Roster row at that business'); else n++; }
      else if (first >= 0 && p?.at !== first) fail('staff', `${h.name}/${p?.id}`, `the roster has them at ${biz[first].id} on this street and the page does not say so`);
    }
    if (n) reports.push(`STAFF ${n} people matched to an Active Employment_Roster row at a business on their street`);
  }
  // The night as a fourth part of the day (NIGHTPART=1): with the switch off no person carries `nt`. On, a shown person
  // with night lines this cycle (source:prevEvening) carries `nt.l`, those lines word for word in the log's order, and
  // nobody else does; `nt.at` / `nt.b` is the first of them whose place (biz:<id>, else PlaceId, else its first
  // place:<id> tag) is a business on their street, and that business; failing that, `nt.in` is the first that is a
  // night in (evening:watched / evening:watchedSports); nothing else.
  {
    const on = build.data.nightPart === 1, cyc = String(build.data.cycle), WORDS = /^(employer|their-home|congregation)$/, lines = new Map();
    if (on) for (const r of (sources.life || [])) { const t = String(r.EventTag || '').split('|'); if (String(r.Cycle) !== cyc || !r.EventText || !r.POPID || t.indexOf('source:prevEvening') < 0 || /^(CareerState|Question(\||$))/.test(r.EventTag || '')) continue;
      const tag = pre => { const x = t.find(y => y.indexOf(pre) === 0); return x ? x.slice(pre.length).trim() : ''; };
      const pl = tag('biz:') || String(r.PlaceId || '').trim() || t.filter(y => y.indexOf('place:') === 0).map(y => y.slice(6).trim()).find(y => y && !WORDS.test(y)) || '';
      if (!lines.has(r.POPID)) lines.set(r.POPID, []); lines.get(r.POPID).push({ x: r.EventText, pl, ev: tag('evening:') }); }
    let n = 0, at = 0, home = 0;
    build.data.hoods.forEach(h => (h.people || []).forEach(p => {
      if (!on) { if (p.nt !== undefined) fail('nightpart', `${h.name}/${p.id}`, 'a night part on the page with the switch off'); return; }
      const L = lines.get(p.id), biz = h.biz || [];
      if (!L) { if (p.nt !== undefined) fail('nightpart', `${h.name}/${p.id}`, 'a night on the page and no night line of theirs this cycle'); return; }
      const want = { l: L.map(r => r.x) };
      for (let i = 0; i < L.length && want.at == null; i++) { const k = L[i].pl ? biz.findIndex(b => b && b.id === L[i].pl) : -1; if (k >= 0) { want.at = i; want.b = k; } }
      if (want.at == null) { const k = L.findIndex(r => r.ev === 'watched' || r.ev === 'watchedSports'); if (k >= 0) want.in = k; }
      if (!equal(p.nt, want)) { fail('nightpart', `${h.name}/${p.id}`, `their night lines give ${JSON.stringify(want).slice(0, 80)}, the page has ${JSON.stringify(p.nt || null).slice(0, 80)}`); return; }
      n++; if (want.b != null) at++; else if (want.in != null) home++;
    }));
    if (on) reports.push(`NIGHT ${n} people's night lines matched to their own rows (${at} at a place on their street, ${home} stayed in)`);
  }
  // Two people, one moment (PAIR=1): with the switch off no day line carries `pv`. On, `pv` marks, on both records, the
  // line of a moment the engine wrote on both (shared:both, each row's WithPopId the other, the same when:), naming no
  // place (PlaceId, place:<id>), on the pavement by its tags (act:game, no at:<kind>, no dial:fandom), both people shown
  // on one street; one pair a person a part, pairs taken in the log's order (the first of the two rows). Every such
  // line carries it and no other does.
  {
    const on = build.data.pair === 1, cyc = String(build.data.cycle), PARTS = ['morning', 'afternoon', 'evening'], WORDS = /^(employer|their-home|congregation)$/;
    const want = new Map(); let pairs = 0, dropped = 0;
    if (on) {
      const where = new Map(); build.data.hoods.forEach(h => (h.people || []).forEach(p => where.set(p.id, h.name)));
      const cand = [];
      (sources.life || []).forEach((r, ix) => {
        const t = String(r.EventTag || '').split('|'), tag = pre => { const x = t.find(y => y.indexOf(pre) === 0); return x ? x.slice(pre.length).trim() : ''; };
        if (String(r.Cycle) !== cyc || !r.EventText || !r.POPID || /^(CareerState|Question(\||$))/.test(r.EventTag || '') || t.indexOf('shared:both') < 0) return;
        const w = PARTS.indexOf(tag('when:')), wi = String(r.WithPopId || '').trim() || tag('contactPopId:'), pl = String(r.PlaceId || '').trim() || t.filter(y => y.indexOf('place:') === 0).map(y => y.slice(6).trim()).find(y => y && !WORDS.test(y)) || '';
        if (w < 0 || !wi || pl || t.indexOf('act:game') < 0 || t.some(y => y.indexOf('at:') === 0) || t.some(y => y.indexOf('dial:fandom') === 0)) return;
        if (!where.has(r.POPID) || where.get(r.POPID) !== where.get(wi)) return;
        cand.push({ id: r.POPID, wi, w, x: r.EventText, ix });
      });
      const found = [];
      cand.forEach(c => { if (c.id >= c.wi) return; const m = cand.find(d => d.id === c.wi && d.wi === c.id && d.w === c.w); if (m) found.push({ c, m, ix: Math.min(c.ix, m.ix) }); });
      const busy = new Set();
      found.sort((a, b) => a.ix - b.ix).forEach(f => { const ka = f.c.id + '|' + f.c.w, kb = f.m.id + '|' + f.m.w; if (busy.has(ka) || busy.has(kb)) { dropped++; return; } busy.add(ka); busy.add(kb); pairs++;
        [f.c, f.m].forEach(l => want.set(l.id + '|' + l.w, l)); });
    }
    let n = 0;
    build.data.hoods.forEach(h => (h.people || []).forEach(p => (p.day || []).forEach(m => {
      if (m.pv === undefined) return;
      if (!on) { fail('pair', `${h.name}/${p.id}`, 'a line stood as two people together with the switch off'); return; }
      const l = want.get(p.id + '|' + m.w);
      if (!l || l.x !== m.x || l.wi !== m.wi || m.pv !== 1) { fail('pair', `${h.name}/${p.id}`, `not a moment the two share on the pavement in this part: ${String(m.x).slice(0, 60)}`); return; }
      want.delete(p.id + '|' + m.w); n++;
    })));
    want.forEach((l, k) => fail('pair', k, `a moment the two share on the pavement is not stood together: ${String(l.x).slice(0, 60)}`));
    if (on) reports.push(`PAIR ${pairs} pair(s) on the pavement (${n} lines) matched to their rows; ${dropped} left out, one of the two already in a pair that part`);
  }
  // the day (engine.356 cut C): every entry of a person's day is one of their own timed rows of this Cycle, word
  // for word, in the row's own part; morning before afternoon before evening; the business it points at is the
  // one the row names (PlaceId, else its first place:<id> tag) and stands on this street; the household and the
  // person are the row's own; and every timed row of a shown person is on their day.
  {
    const PARTS = ['morning', 'afternoon', 'evening'], WORDS = /^(employer|their-home|congregation)$/;
    const facts = r => { const t = String(r.EventTag || '').split('|'), tag = pre => { const x = t.find(y => y.indexOf(pre) === 0); return x ? x.slice(pre.length).trim() : ''; };
      return { bc: t.indexOf('bond:called') >= 0, wk: tag('with:'), sh: t.indexOf('shared:both') >= 0, w: PARTS.indexOf(tag('when:')), x: r.EventText, pl: String(r.PlaceId || '').trim() || t.filter(y => y.indexOf('place:') === 0).map(y => y.slice(6).trim()).find(y => y && !WORDS.test(y)) || '', wi: String(r.WithPopId || '').trim() || tag('contactPopId:') }; };
    const timed = new Map(); for (const r of arr(sources.life, 'LifeHistory_Log')) { if (String(r.Cycle) !== String(build.CYCLE) || !r.EventText || /^(CareerState|Question(\||$))/.test(r.EventTag || '')) continue; const f = facts(r); if (f.w < 0) continue; f.hood = String(r.Neighborhood || '').trim(); if (!timed.has(r.POPID)) timed.set(r.POPID, []); timed.get(r.POPID).push(f); }
    // One body (2026-12-10): a person stands on one street and their day is every timed row of theirs this cycle,
    // whichever street the row names (a mover's week on the old street travels with them to the new one).
    let n = 0, walked = 0;
    for (const h of hoods) for (const p of arr(h?.people || [], `${h?.name}.people`)) {
      const biz = arr(h.biz || [], `${h.name}.biz`), mine = (timed.get(p?.id) || []).slice(), day = arr(p?.day || [], `${h.name}.${p?.id}.day`);
      if (day.length !== mine.length) fail('day', `${h.name}/${p?.id}`, `${mine.length} timed rows this cycle, ${day.length} on the day`);
      let last = 0;
      for (const m of day) {
        if (!(m.w >= last && m.w <= 2)) fail('day', `${h.name}/${p.id}`, 'not in morning, afternoon, evening order'); last = m.w;
        const i = mine.findIndex(f => f.w === m.w && f.x === m.x && (f.wi || '') === (m.wi || '') && !!f.bc === !!m.bc && (m.bc ? f.wk : '') === (m.wk || '') && (m.b != null ? biz[m.b]?.id === f.pl : m.hh ? m.hh === f.pl : true));
        if (i < 0) { fail('day', `${h.name}/${p.id}`, `no timed row of theirs says this, there, with them, bond-called or not: ${String(m.x).slice(0, 60)}`); continue; }
        const f = mine.splice(i, 1)[0]; n++; if (m.b != null) walked++;
        if (m.b == null && biz.some(b => b?.id === f.pl)) fail('day', `${h.name}/${p.id}`, `the row names ${f.pl} on this street and the day does not point at it`);
      }
    }
    if (n) reports.push(`DAY ${n} timed lines matched to their own rows (${walked} at a business on the person's street)`);
    // inside a business (2026-11-27): every line the page puts inside a business is a row of this Cycle that names
    // that business, on that person's record, word for word, in the row's own part and with the row's own person;
    // parts run morning, afternoon, evening, then untimed; and every row naming a business on a street is inside it.
    const placed = new Map(); for (const r of arr(sources.life, 'LifeHistory_Log')) { if (String(r.Cycle) !== String(build.CYCLE) || !r.EventText || /^(CareerState|Question(\||$))/.test(r.EventTag || '') || !r.POPID) continue; const f = facts(r); if (!f.pl) continue; if (!placed.has(f.pl)) placed.set(f.pl, []); placed.get(f.pl).push(Object.assign({ id: r.POPID, rn: String(r.Name || '') }, f)); }
    let inN = 0, inB = 0;
    // (homes and community programs too, 2026-11-28: data.inHome by household id, data.inProg by hood|name with its Program_ID)
    const inHome = build.data?.inHome || {}, inProg = build.data?.inProg || {};
    const spots = h => arr(h?.biz || [], `${h?.name}.biz`).concat(arr(h?.homes || [], `${h?.name}.homes`).map(x => ({ id: x?.hh, inn: (inHome[x?.hh] || {}).inn })),
      arr(sources.programs || [], 'Community_Programs').filter(r => String(r?.Neighborhood || '').trim() === h.name && String(r?.Status || '').trim().toLowerCase() === 'active' && r?.Program_ID).map(r => { const e = inProg[h.name + '|' + String(r.Name).trim()] || {}; if (e.id && e.id !== String(r.Program_ID).trim()) fail('inside', `${h.name}/${r.Program_ID}`, `the page holds it as ${e.id}`); return { id: String(r.Program_ID).trim(), inn: e.inn }; }));
    for (const h of hoods) for (const b of spots(h)) {
      if (!b?.id) continue;
      const mine = (placed.get(b?.id) || []).slice(), inn = arr(b?.inn || [], `${h.name}.${b?.id}.inn`);
      if (inn.length !== mine.length) fail('inside', `${h.name}/${b?.id}`, `${mine.length} rows this cycle name the business, ${inn.length} inside it`);
      let last = 0; if (inn.length) inB++;
      for (const m of inn) {
        const ord = m.w < 0 ? 9 : m.w; if (ord < last) fail('inside', `${h.name}/${b.id}`, 'not in morning, afternoon, evening, untimed order'); last = ord;
        const i = mine.findIndex(f => f.id === m.id && f.w === m.w && f.x === m.x && (f.wi || '') === (m.wi || '') && !!f.sh === !!m.sh && !!f.bc === !!m.bc && (m.bc ? f.wk : '') === (m.wk || ''));
        if (i < 0) { fail('inside', `${h.name}/${b.id}`, `no row of ${m.id} says this, here, then, with them, shared or not: ${String(m.x).slice(0, 60)}`); continue; }
        const f = mine.splice(i, 1)[0]; inN++;
        // the names shown are the row's own Name (else the ledger's) and the ledger's name for the person the row names
        const ln = id => (ledger.get(id) ? nameOf(ledger.get(id)) : '');
        { let soc = NaN; try { soc = Number(JSON.parse(ledger.get(m.id)?.DialState || '{}').base?.sociability); } catch (_) { soc = NaN; } if (!!m.fun !== (soc >= 60)) fail('inside', `${h.name}/${b.id}`, `${m.id} fun ${!!m.fun}, the ledger's sociability is ${soc}`); }
        if (m.n !== (f.rn || ln(m.id))) fail('inside', `${h.name}/${b.id}`, `${m.id} is shown as "${m.n}"`);
        if ((m.wn || '') !== (m.wi ? ln(m.wi) : '')) fail('inside', `${h.name}/${b.id}`, `${m.wi} is shown as "${m.wn}"`);
      }
    }
    // nothing rides in inHome / inProg that is not a home on the page or an active program of a street, by its id
    const pageHomes = new Set(hoods.flatMap(h => arr(h?.homes || [], 'homes').map(x => x?.hh)));
    for (const k of Object.keys(inHome)) if (!pageHomes.has(k)) fail('inside', k, 'lines inside a household that is not a home on the page');
    const progKeys = new Map(); for (const r of arr(sources.programs || [], 'Community_Programs')) if (String(r?.Status || '').trim().toLowerCase() === 'active' && hoods.some(h => h.name === String(r?.Neighborhood || '').trim())) progKeys.set(String(r.Neighborhood).trim() + '|' + String(r.Name).trim(), String(r.Program_ID || '').trim());
    for (const [k, e] of Object.entries(inProg)) { if (!progKeys.has(k)) fail('inside', k, 'lines inside a program that is not an active program of a street'); else if (!e?.id || e.id !== progKeys.get(k)) fail('inside', k, `held as "${e?.id}", the row is ${progKeys.get(k)}`); }
    // rows that name a place the page has no room for (a business or program on no street, a household not on a parcel)
    const roomIds = new Set(hoods.flatMap(h => spots(h).map(b => b?.id))); let lost = 0; for (const [k, rows] of placed) if (!roomIds.has(k)) lost += rows.length;
    if (inN) reports.push(`INSIDE ${inN} lines matched to rows naming the place, in ${inB} businesses, homes and programs; ${lost} more name a place with no room on the page`);
    // SLIPS (the slip on the wall, 2026-12-13; build.js data.slips, only with SLIPS=1): the people a row of this cycle puts
    // inside a bar on a street (the room room-kind.js gives the ledger row — BAR, not a club's room) who hold a slip
    // still open on Casino_Ledger: each carries exactly their open slips, every one, in the tab's order, each line the
    // engine's words for the slip (casinoBetWords_) as their own page words it; nobody else is on the board. A settled slip
    // is never on it. Absent from a page built without the switch.
    const slips = build.data?.slips;
    if (slips !== undefined) {
      if (!slips || typeof slips !== 'object' || Array.isArray(slips)) fail('slips', 'data.slips', 'expected an object');
      else {
        let words = null; try { words = require('../phase05-citizens/casinoLedgerEngine.js').casinoBetWords_; } catch (e) { words = null; }
        if (typeof words !== 'function') fail('slips', 'casinoBetWords_', 'the engine\'s bet words could not be read');
        const usd = n => '$' + Math.round(n).toLocaleString('en-US'), lnm = id => (ledger.get(id) ? nameOf(ledger.get(id)) : '');
        const openOf = id => (sources.casino || []).filter(r => String(r.POPID || '').trim() === id && String(r.Status || '').trim() === 'open' && Number(r.Stake) > 0)
          .map(r => 'Has ' + usd(Number(r.Stake)) + ' on ' + (typeof words === 'function' ? words({ marketFamily: r.MarketFamily, marketId: r.MarketId, eventId: r.EventId, side: r.Side }, lnm) : '?') + ', placed week ' + String(r.CyclePlaced).trim() + '.');
        // a club's room is no bar, worked out from the rows (build.js CLUB_WORDS / CLUB_GROUND): a business named for a club
        // with an active-players card folder or Active game-clock staff, and a ground whose Sector names that club
        let cardTeams = null; try { cardTeams = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'output', 'truesource_cards.json'), 'utf8')).teams || null; } catch (_) { cardTeams = null; }
        const CLUBW = [[/athletics/i, 'as'], [/\boaks\b/i, 'oaks']], clubs = new Set();
        const isClub = (bid, B) => { const t = CLUBW.find(w => w[0].test(String(B.Name || ''))); if (!t) return false; const fo = (cardTeams && cardTeams[t[1]] && cardTeams[t[1]].folders) || {};
          return Object.keys(fo).some(n => /^players-active$/i.test(n) && fo[n].some(c => c.text)) || [...ledger].some(([lid, L]) => L.EmployerBizId === bid && nameOf(L) && String(L.Status || '').trim() === 'Active' && String(L.ClockMode || '').trim() === 'GAME'); };
        for (const [bid, B] of businesses) if (isClub(bid, B)) clubs.add(bid);
        for (const [bid, B] of businesses) { const m = String(B.Sector || '').match(/^\s*(A['’]?s|Oaks)\s+(?:stadium|ballpark|arena)\b/i); if (m && !clubs.has(bid) && [...clubs].some(k => CLUBW[/^a/i.test(m[1]) ? 0 : 1][0].test(String(businesses.get(k).Name || '')))) clubs.add(bid); }
        const inBar = new Set();
        for (const h of hoods) for (const b of arr(h?.biz || [], `${h?.name}.biz`)) {
          const src = b && businesses.get(b.id); if (!src || clubs.has(b.id) || !ROOM_KIND(src.Name, src.Sector, !!build.data?.rooms, ROOM_TRADES).BAR) continue;
          for (const f of placed.get(b.id) || []) inBar.add(f.id);
        }
        const pageBets = new Map(); for (const h of hoods) for (const p of h?.people || []) if (p?.id) pageBets.set(p.id, Array.isArray(p.bets) ? p.bets : []);
        let sN = 0;
        for (const [id, got] of Object.entries(slips)) {
          if (!inBar.has(id)) { fail('slips', id, 'on the board, and no row of this cycle puts them inside a bar on a street'); continue; }
          const want = openOf(id);
          if (!Array.isArray(got) || !equal(got, want)) { fail('slips', id, `the board holds ${JSON.stringify(got).slice(0, 120)}, their open slips are ${JSON.stringify(want).slice(0, 120)}`); continue; }
          if (!want.length) fail('slips', id, 'on the board with no open slip');
          if (pageBets.has(id)) for (const x of got) if (!pageBets.get(id).includes(x)) fail('slips', id, `not as their own page words it: ${x.slice(0, 80)}`);
          sN += got.length;
        }
        for (const id of inBar) if (!slips[id] && openOf(id).length) fail('slips', id, `inside a bar with ${openOf(id).length} open slip(s), none on the board`);
        reports.push(`SLIPS ${Object.keys(slips).length} people a row puts in a bar hold ${sN} open slip(s)`);
      }
    }
  }
  // notices: every notice on a street is a row of this cycle (a Faith_Ledger row of that neighborhood, or a sports
  // feed row whose HomeNeighborhood it is), word for word; a faith notice at a building is at the business of the
  // organization's own name; and every row of this cycle is on a street or listed as elsewhere.
  {
    const ws = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim(), dash = v => (ws(v) === '-' ? '' : ws(v)), thisCycle = r => String(r?.Cycle) === String(build.CYCLE);
    const orgs = new Map(arr(sources.faithOrgs || [], 'Faith_Organizations').map(o => [o.Organization, o]));
    const want = [], homeGame = new Set();
    for (const r of arr(sources.faith || [], 'Faith_Ledger').filter(thisCycle)) {
      const nt = { k: 'f', n: ws(r.Organization), x: ws(r.EventDescription), type: ws(r.EventType) }, o = orgs.get(r.Organization);
      if (ws(r.FaithTradition)) nt.trad = ws(r.FaithTradition); if (Number(r.Attendance) > 0) nt.att = Number(r.Attendance);
      if (o) { if (ws(o.Leader)) nt.leader = ws(o.Leader); if (/^POP-\d+$/.test(ws(o.LeaderPOPID))) nt.lid = ws(o.LeaderPOPID); if (Number(o.Congregation) > 0) nt.cong = Number(o.Congregation); if (ws(o.Character)) nt.ch = ws(o.Character); }
      want.push({ hood: ws(r.Neighborhood), nt, used: false });
    }
    for (const r of arr(sources.sports || [], 'Oakland_Sports_Feed').filter(thisCycle)) {
      if (CITIZEN_ONLY.indexOf(String(r.EventTrigger || '').trim().toLowerCase()) >= 0) continue; // one citizen's private row (engine.338 / engine.394) is never a notice: the page showing it fails as a notice no row gives
      const notes = ws(r.Notes), angle = ws(r.StoryAngle), nt = { k: 's', n: dash(r.TeamsUsed), x: angle, type: dash(r.EventType) };
      if (angle && notes) nt.notes = notes;
      for (const [col, key] of [['SeasonType', 'season'], ['Team Record', 'rec'], ['Streak', 'streak'], ['FanSentiment', 'fan'], ['WeekRecord', 'week'], ['NamesUsed', 'names']]) if (dash(r[col])) nt[key] = dash(r[col]);
      // a team's news stands at the team's own business where the ledger has it on a street (the engine's own pairing,
      // applyGameNightMoments.js SPORTS_FRANCHISE_EMPLOYER_), carrying the row's neighborhood as `lands`
      want.push({ hood: dash(r.HomeNeighborhood), nt, used: false, notes, team: { "A's": 'BIZ-00005', Oaks: 'BIZ-00074' }[nt.n] });
      if (/^H:/.test(dash(r.WeekRecord))) homeGame.add(dash(r.HomeNeighborhood));
    }
    const WORD = { death: 'Died', retirement: 'Retired', promotion: 'Promoted' };
    for (const r of arr(sources.lived || [], 'Lived_Events')) {
      const c = Number(r.cycle), kind = ws(r.kind), when = c === cycle ? 'this week' : c === cycle - 1 ? 'last week' : `in week ${c}`;
      const nt = { k: 'l', id: ws(r.id), n: ws(r.subjectName), kind, c, x: `${WORD[kind] || kind.charAt(0).toUpperCase() + kind.slice(1)} ${when}${ws(r.roleType) ? ' \u00B7 ' + ws(r.roleType) : ''}` };
      if (ws(r.roleType)) nt.role = ws(r.roleType); if (/^POP-\d+$/.test(String(r.subject || ''))) nt.sub = r.subject;
      const rec = (Array.isArray(r.recipients) ? r.recipients : []).filter(x => x && x.rel !== 'self' && /^POP-\d+$/.test(String(x.pop || '')) && ws(x.name)).map(x => [x.pop, ws(x.name), ws(x.rel)]); if (rec.length) nt.rec = rec;
      want.push({ hood: ws(r.neighborhood), nt, used: false, future: !(c > 0) || c > cycle });
    }
    for (const r of arr(sources.initiatives || [], 'Initiative_Tracker')) {
      const st = ws(r.Status).toLowerCase(); if (!ws(r.Name) || !st || st === 'failed') continue;
      const nt = { k: 'i', id: ws(r.InitiativeID), n: ws(r.Name), st, x: [st, ws(r.ImplementationPhase), ws(r.Stage) && ws(r.Stage) !== 'FAILED' ? 'stage: ' + ws(r.Stage).toLowerCase() : ''].filter(Boolean).join(' \u00B7 ') };
      if (ws(r.ImplementationPhase)) nt.ph = ws(r.ImplementationPhase); if (ws(r.Stage)) nt.stage = ws(r.Stage); if (ws(r.PolicyDomain)) nt.dom = ws(r.PolicyDomain);
      if (Number(r.Budget) > 0) nt.bud = Number(r.Budget); if (/^\d+$/.test(ws(r.VoteCycle))) nt.vote = Number(ws(r.VoteCycle));
      const where = ws(r.AffectedNeighborhoods).split(/\s*[,;]\s*/).filter(Boolean); if (where.length) nt.hoods = where.join(', ');
      const on = where.filter(n => hoodNames.has(n));
      if (!on.length) want.push({ hood: where.join(', '), nt, used: false, future: true });
      for (const n of on) want.push({ hood: n, nt, used: false, bizId: ws(r.BizID) });
    }
    const listed = (k, title, rows, hoodOf, item) => { const by = {}; for (const r of rows) (by[ws(hoodOf(r))] = by[ws(hoodOf(r))] || []).push(item(r)); for (const [n, list] of Object.entries(by)) { const names = list.map(x => x.n); want.push({ hood: n, nt: { k, n: title, x: names.slice(0, 2).join(', ') + (names.length > 2 ? ` and ${names.length - 2} more` : ''), list }, used: false, future: !hoodNames.has(n) }); } };
    const activeNamed = r => ws(r?.Status).toLowerCase() === 'active' && ws(r?.Name), pop = v => /^POP-\d+$/.test(ws(v));
    listed('p', 'Community programs', arr(sources.programs || [], 'Community_Programs').filter(activeNamed), r => r.Neighborhood, r => { const o = { n: ws(r.Name) }; if (ws(r.Type)) o.type = ws(r.Type); if (pop(r.Founder_POPID)) { o.f = ws(r.Founder_POPID); const L = ledger.get(o.f); if (L && nameOf(L)) o.fn = nameOf(L); } if (/^\d+$/.test(ws(r.Founded_Cycle))) o.since = Number(ws(r.Founded_Cycle)); return o; });
    listed('c', 'Cultural figures', arr(sources.cultural || [], 'Cultural_Ledger').filter(activeNamed), r => r.Neighborhood, r => { const o = { n: ws(r.Name) }; for (const [col, key] of [['RoleType', 'role'], ['FameCategory', 'cat'], ['CulturalDomain', 'dom'], ['CityTier', 'tier'], ['TrendTrajectory', 'trend']]) if (ws(r[col])) o[key] = ws(r[col]); if (pop(r.UniverseLinks)) o.pop = ws(r.UniverseLinks); return o; });
    for (const r of arr(sources.transit || [], 'Transit_Metrics').filter(thisCycle)) {
      const sb = (sources.stationBase || {})[ws(r.Station)]; if (!sb) continue;
      const riders = Number(r.RidershipVolume), ot = Number(r.OnTimePerformance);
      const nt = { k: 't', n: `${ws(r.Station)} station`, x: [riders > 0 ? `${riders.toLocaleString('en-US')} riders` : '', ot > 0 ? `${Math.round(ot * 100)}% on time` : '', ws(r.Notes)].filter(Boolean).join(' \u00B7 '), st: ws(r.Station) };
      if (riders > 0) nt.riders = riders; if (ot > 0) nt.ot = ot; if (sb.base > 0) nt.base = sb.base; if (ws(r.Notes)) nt.notes = ws(r.Notes); if (ws(r.Factors)) nt.why = ws(r.Factors);
      want.push({ hood: sb.hood, nt, used: false, future: !hoodNames.has(sb.hood) });
    }
    const capw = v => { v = ws(v).toLowerCase().replace(/[_-]/g, ' '); return v.charAt(0).toUpperCase() + v.slice(1); };
    for (const r of arr(sources.world || [], 'WorldEvents_V3_Ledger').filter(thisCycle)) { if (ws(r.Domain).toUpperCase() === 'FAITH' || !ws(r.EventDescription)) continue; const nt = { k: 'w', n: capw(r.Domain) || 'This week', x: ws(r.EventDescription) }; if (ws(r.EventType)) nt.type = ws(r.EventType); if (ws(r.Severity)) nt.sev = ws(r.Severity); want.push({ hood: ws(r.Neighborhood), nt, used: false, future: !hoodNames.has(ws(r.Neighborhood)) }); }
    for (const r of arr(sources.textures || [], 'Texture_Trigger_Log').filter(thisCycle)) { if (!ws(r.Neighborhood) || !ws(r.Reason)) continue; const nt = { k: 'x', n: capw(r.Domain) || 'This week', x: ws(r.Reason) }; if (ws(r.TextureKey)) nt.key = ws(r.TextureKey); if (ws(r.Intensity)) nt.sev = ws(r.Intensity); want.push({ hood: ws(r.Neighborhood), nt, used: false, future: !hoodNames.has(ws(r.Neighborhood)) }); }
    // a sports row with no headline is shown by the start of its note
    const same = (got, w) => { const g = Object.assign({}, got); delete g.b; delete g.hood; delete g.hh; delete g.line; delete g.lands; if (w.nt.k === 's' && !w.nt.x) { const cut = String(g.x || '').replace(/…$/, ''); if (!cut || !w.notes.startsWith(cut)) return false; g.x = ''; } return equal(g, w.nt); };
    let matched = 0;
    for (const h of hoods) for (const nt of arr(h?.notes || [], `${h?.name}.notes`)) {
      const atTeam = x => !!x.team && nt.k === 's' && nt.b !== undefined && arr(h.biz, `${h.name}.biz`)[nt.b]?.id === x.team && (nt.lands || '') === x.hood;
      const w = want.find(x => !x.used && (nt.k === 's' && nt.b !== undefined ? atTeam(x) : x.hood === h.name) && same(nt, x));
      if (!w) { fail('notice', h.name, `no row of this cycle for ${JSON.stringify(nt).slice(0, 220)}`); continue; }
      w.used = true; matched++;
      const at = nt.b !== undefined ? arr(h.biz, `${h.name}.biz`)[nt.b] : null;
      if (nt.b !== undefined && !(nt.k === 'f' ? at?.n === nt.n : nt.k === 's' ? at?.id === w.team : nt.k === 'i' ? at?.id === w.bizId : nt.k === 'l' ? businesses.get(at?.id)?.Key_Personnel?.includes(nt.sub) : false)) fail('notice', h.name, `${nt.n} is placed at a building that is not its own`);
      if (nt.hh !== undefined && !(nt.k === 'l' && ledger.get(nt.sub)?.HouseholdId === nt.hh && arr(h.homes || [], `${h.name}.homes`).some(x => x.hh === nt.hh))) fail('notice', h.name, `${nt.n} is placed at a home that is not theirs`);
    }
    for (const h of hoods) if (!!h?.gameNight !== homeGame.has(h?.name)) fail('notice', h?.name, 'game night does not match this cycle\'s home games in the sports feed');
    for (const nt of arr(build.data?.notesElsewhere || [], 'data.notesElsewhere')) { const w = want.find(x => !x.used && x.hood === (nt?.hood || '') && same(nt, x)); if (!w) fail('notice', 'elsewhere', `no row of this cycle for ${JSON.stringify(nt).slice(0, 200)}`); else { w.used = true; if (hoodNames.has(w.hood) && !w.future && w.nt.n && (w.nt.x || w.notes)) fail('notice', 'elsewhere', `${w.nt.n} belongs on ${w.hood}`); } }
    for (const w of want) if (!w.used) fail('notice', w.hood || 'no neighborhood', `a row of this cycle is neither on a street nor listed elsewhere: ${w.nt.n} ${w.nt.x.slice(0, 80)}`);
    if (matched) reports.push(`NOTICES ${matched} matched to their rows: this cycle's Faith_Ledger and sports feed, Lived_Events, Initiative_Tracker, Community_Programs, Cultural_Ledger, Transit_Metrics, WorldEvents_V3_Ledger, Texture_Trigger_Log`);
  }
  // the street's numbers: every value shown is the cell of the street's own Neighborhood_Map row for the cycle, or
  // of its Crime_Metrics row, under the column's own name
  {
    const nm = new Map(arr(sources.nmap || [], 'Neighborhood_Map').filter(r => String(r.Cycle) === String(build.CYCLE)).map(r => [r.Neighborhood, r])), cm = new Map(arr(sources.crime || [], 'Crime_Metrics').map(r => [r.Neighborhood, r]));
    let n = 0;
    for (const h of hoods) for (const [part, rows] of [['map', nm], ['crime', cm]]) for (const [k, v] of Object.entries(h?.nums?.[part] || {})) {
      const cell = String(rows.get(h.name)?.[k] ?? '').trim();
      if (!cell || cell !== v) fail('numbers', `${h.name}.${k}`, `shown ${JSON.stringify(v)}, the row holds ${JSON.stringify(cell)}`); else n++;
    }
    if (n) reports.push(`NUMBERS ${n} values matched to the streets' Neighborhood_Map and Crime_Metrics rows`);
  }
  // the overview map: its joins are exactly the Neighborhood_Map.Adjacent pairs between shown neighborhoods, each
  // neighborhood has a place on it and the row's own district
  {
    const m = build.data?.map, rows = new Map(arr(sources.nmap || [], 'Neighborhood_Map').filter(r => String(r.Cycle) === String(build.CYCLE)).map(r => [r.Neighborhood, r]));
    const names = hoods.map(h => h?.name), want = new Set();
    names.forEach((n, i) => String(rows.get(n)?.Adjacent || '').split(/\s*[,;|]\s*/).filter(Boolean).forEach(a => { const j = names.indexOf(a); if (j >= 0 && j !== i) want.add(i < j ? `${i}|${j}` : `${j}|${i}`); }));
    if (m || want.size) {
      const got = new Set(arr(m?.edges || [], 'data.map.edges').map(e => `${e?.[0]}|${e?.[1]}`));
      for (const k of want) if (!got.has(k)) fail('map', k, `${names[k.split('|')[0]]} and ${names[k.split('|')[1]]} border each other by Neighborhood_Map and the map does not join them`);
      for (const k of got) if (!want.has(k)) fail('map', k, 'the map joins two neighborhoods Neighborhood_Map does not');
      if (arr(m?.xy || [], 'data.map.xy').length !== hoods.length || (m?.xy || []).some(p => !Array.isArray(p) || !(p[0] >= 0 && p[0] <= 1 && p[1] >= 0 && p[1] <= 1))) fail('map', 'places', 'every neighborhood needs one place on the map');
      names.forEach((n, i) => { if (((m?.d || [])[i] || '') !== String(rows.get(n)?.District || '').trim()) fail('map', n, 'district is not the Neighborhood_Map row\'s'); });
      if (want.size) reports.push(`MAP ${want.size} joins matched to Neighborhood_Map.Adjacent`);
    }
  }
  if (!secondBuild?.data?.hoods || !equal(
    hoods.map(h => ({ name: h.name, lay: h.lay, block: h.block })),
    secondBuild.data.hoods.map(h => ({ name: h.name, lay: h.lay, block: h.block })))) {
    fail('layout', 'two builds', 'layouts differ or second build is missing');
  }
  return failures;
}

function run(root = path.resolve(__dirname, '..'), io = console) {
  try {
    const sources = readSources(root);
    const engine = loadEngine(root);
    const file = require.resolve(path.join(root, 'world-view/build.js'));
    delete require.cache[file];
    const first = require(file); // module mode: no HTML/ambient reads or writes
    delete require.cache[file];
    delete require.cache[require.resolve(path.join(root, 'world-view/hoods.js'))];
    const second = require(file);
    // Reject inputs changing underneath the two builds instead of validating a mix.
    if (!equal(sources, readSources(root))) throw new Error('source files changed during check; rerun on a stable snapshot');
    const reports = [];
    const failures = checkWorldView(first, sources, engine, second, reports);
    for (const report of reports) io.log(report);
    for (const failure of failures) io.error(`FAIL ${failure}`);
    if (failures.length) return 1;
    io.log(`PASS world-view C${first.CYCLE}: ${first.hoods.length} neighborhoods; ${reports.filter(r => r.startsWith('KNOWN-UNPLACED')).length} known-unplaced businesses; ${reports.filter(r => r.startsWith('CHAOS')).length ? 'chaos cars matched to their record (the Chaos_Cars tab, or the world summary for a dump without it); ' : ''}provenance and repeated layouts checked`);
    return 0;
  } catch (e) {
    io.error(`FAIL input: ${String(e.message).replace(/[\r\n]+/g, ' ')}`);
    return 1;
  }
}
if (require.main === module) {
  if (process.argv.length > 2) { console.error('FAIL usage: node scripts/worldViewCheck.js (no arguments)'); process.exitCode = 1; }
  else process.exitCode = run();
}
module.exports = { checkWorldView, loadEngine, readSources, run, ROOM_WORDS, TECH_GADGETS };
