#!/usr/bin/env node
/**
 * buildTransitSlice.js — Trevor Shimizu's transit slice (pipeline.68 Task 4).
 * Source: output/beats/Transit_Metrics.jsonl (this cycle vs the prior cycle in
 * the same table — 8 BART stations + 10 traffic corridors per cycle), transit
 * workers from the roster
 * (Public Transit / Transit & Infrastructure BIZ_IDs), Story_Hook_Deck hooks.
 * TRANSIT-SLICE-2 (engine.290, builder 2026-10-15 "riders fluctuate, holidays,
 * games, any chaos car that lands on transit, citizens that land a transit
 * event as a seed"): a week header (the union of the engine's Factors causes,
 * Cycle_Weather, the sports feed's home weeks), the chaos car on the line from
 * world_summary ## Chaos Events (Chaos_Cars is not a beats tab), and the
 * citizens whose LifeHistory line this cycle is a transit line (ECL
 * `transit:disruption` / `transit:crew` tags, text fallback) as sources.
 * Artifacts: output/slices/c{N}/trevor-shimizu.md · output/cron-compare/transit_slice_c{N}.json
 */
'use strict';
const path = require('path');
const K = require('./beatSliceKit');

const SEAT = {
  slug: 'trevor-shimizu', name: 'Trevor Shimizu', popid: 'POP-00155', desk: 'civic',
  kind: 'beat-transit', domain: 'transit', artifact: 'transit', builder: 'buildTransitSlice.js',
  version: 'TRANSIT-SLICE-5', nameRe: /trevor\s*shimizu/i,
  tabs: ['Transit_Metrics', 'Employment_Roster', 'Business_Ledger', 'Cycle_Weather', 'LifeHistory_Log'],
  approach: '',
  roomIsYours: '',
  build
};

function build(cycle, { root, beats, profiles }) {
  root = root || K.ROOT;
  profiles = profiles || K.loadProfiles(root);
  const all = beats.Transit_Metrics || [];
  const rows = all.filter(r => Number(r.Cycle) === cycle);
  if (!rows.length) return K.emptySlice(SEAT, cycle, 'no Transit_Metrics rows for C' + cycle);
  // engine.290 move 3: the engine moved to the ledger-share base this cycle —
  // every row carries `rebased` in Factors, and last cycle's numbers were on
  // the old authored table. No delta, lead mover or total comparison is true.
  const rebased = rows.some(r => /\brebased\b/.test(r.Factors || ''));
  const prev = rebased ? [] : all.filter(r => Number(r.Cycle) === cycle - 1);
  const REBASED = 'rebased this cycle — not comparable';
  // Composite key: corridor rows carry no Station and used to collide under
  // the empty string — every corridor delta read off one shared prev entry.
  // Stations key by station name, corridors by corridor name.
  const keyOf = r => ((r.Station || '') !== '' ? 'S:' + r.Station : 'C:' + (r.Corridor || ''));
  const prevBy = new Map(prev.map(r => [keyOf(r), r]));
  const src = 'output/beats/Transit_Metrics.jsonl Cycle ' + cycle;
  const isStation = r => (r.Station || '') !== '';
  // Cause: the engine's Factors column names why a row moved; the Notes column is what the platform looked like
  // (pipeline.131 Cut 6: all 8 C119 stations carry both, and Factors used to hide the note — now both print; a row with
  // one of them prints it as before. "noted", not "on the platform": corridor rows are roads).
  const causeOf = r => (r.Factors && r.Notes ? r.Factors + '; noted: ' + r.Notes : (r.Factors || r.Notes || null));
  const stations = rows.filter(isStation).map(r => {
    const p = prevBy.get(keyOf(r));
    const rid = K.num(r.RidershipVolume), otp = K.num(r.OnTimePerformance);
    const pr = p ? K.num(p.RidershipVolume) : null, po = p ? K.num(p.OnTimePerformance) : null;
    return {
      station: r.Station, ridership: rid, onTime: otp, corridor: r.Corridor || null, cause: causeOf(r),
      dRidership: rid != null && pr != null ? rid - pr : null,
      dOnTime: otp != null && po != null ? Math.round((otp - po) * 100) : null
    };
  });
  const corridors = rows.filter(r => !isStation(r)).map(r => {
    const p = prevBy.get(keyOf(r));
    const tix = K.num(r.TrafficIndex);
    const pt = p ? K.num(p.TrafficIndex) : null;
    return {
      corridor: r.Corridor, traffic: tix, cause: causeOf(r),
      dTraffic: tix != null && pt != null ? tix - pt : null
    };
  });
  const movers = stations.filter(s => s.dRidership != null).sort((a, b) => Math.abs(b.dRidership) - Math.abs(a.dRidership));
  const lead = movers[0] || stations.slice().sort((a, b) => (b.ridership || 0) - (a.ridership || 0))[0];
  const total = stations.reduce((a, s) => a + (s.ridership || 0), 0);
  const prevTotal = prev.filter(isStation).reduce((a, r) => a + (K.num(r.RidershipVolume) || 0), 0);
  const inventory = stations.length + ' stations' + (corridors.length ? ' + ' + corridors.length + ' corridors' : '');
  const facts = [];
  // --- the week on the line (TRANSIT-SLICE-2): the engine's causes across every row, once each
  const seenCause = new Set();
  const causes = [];
  for (const r of rows) {
    for (const tok of String(r.Factors || '').split(';').map(t => t.trim()).filter(Boolean)) {
      if (/^base: |^rebased$|^no row: /.test(tok) || seenCause.has(tok)) continue;
      seenCause.add(tok); causes.push(tok);
    }
  }
  // the cycle-wide frame at the head of every row's Factors (factorsString_): weather, 'weekend',
  // 'holiday: <label> (major)' / '(no cut)'. The frame IS the day-type cut — a major holiday cuts riders
  // and outranks the weekend; a weekend cuts; '(no cut)' changes nothing (transitDayMult_, never stacked).
  const frameTokens = String((rows.find(r => (r.Station || '') !== '') || rows[0]).Factors || '').split(';').map(t => t.trim());
  const holidayTok = frameTokens.find(t => /^holiday: /.test(t)) || null;
  const weekendTok = frameTokens.indexOf('weekend') >= 0;
  const majorHoliday = !!(holidayTok && /\(major\)$/.test(holidayTok));
  const dayType = majorHoliday ? holidayTok + ' — riders cut citywide by the major-holiday rule' + (weekendTok ? ' (outranks the weekend; the two never stack)' : '')
    : weekendTok ? 'weekend — riders cut citywide by the weekend rule' + (holidayTok ? '; ' + holidayTok + ' — no change to riders' : '')
    : holidayTok ? 'weekday; ' + holidayTok + ' — no change to riders'
    : frameTokens.indexOf('holiday') >= 0 ? 'holiday named on the row (older format — no cut rule recorded)' : 'ordinary weekday — no citywide cut';
  facts.push({ text: 'Day type this cycle: ' + dayType + '. A station that moved more than the citywide rule names its own reason on its row.', src: 'output/beats/Transit_Metrics.jsonl Cycle ' + cycle + ' Factors (frame)' });
  if (causes.length) facts.push({ text: 'The week on the line — every cause on the record this cycle, once: ' + causes.join('; '), src: 'output/beats/Transit_Metrics.jsonl Cycle ' + cycle + ' Factors' });
  const weather = (beats.Cycle_Weather || []).find(w => Number(w.CycleID) === cycle);
  if (weather) {
    facts.push({
      text: 'Weather this cycle: ' + (weather.Type || 'unrecorded') + (weather.Temp ? ', ' + weather.Temp + '°F' : '') +
        (weather.Advisory ? ', advisory: ' + weather.Advisory : '') + (weather.Alerts ? ', alerts: ' + weather.Alerts : '') +
        (Number(weather.Streak) > 1 ? ' (' + weather.Streak + ' cycles of ' + (weather.StreakType || weather.Type) + ')' : ''),
      src: 'output/beats/Cycle_Weather.jsonl CycleID ' + cycle
    });
  }
  // pipeline.111 (builder 2026-11-23: "he doesn't need sports outcomes if the ridership already flags game day traffic"):
  // no game lines; a station row's own Factors say "game day" where a game moved riders.
  // --- the chaos car on the line: world_summary ## Chaos Events (Chaos_Cars is not a beats tab)
  const summaryPath = 'output/world_summary_c' + cycle + '.md';
  const summary = K.loadText(path.join(root, summaryPath));
  // pipeline.131 Cut 3: the section is read by the kit's one chaos-table parser (moved from here); the transit filter
  // and the seed-to-row attach are unchanged.
  const chaosParsed = K.chaosTable(summary);
  const chaosSec = chaosParsed.found;
  const chaos = [];
  if (chaosSec) {
    const transitHit = (vehicle, target) => /^bart_train$/i.test(vehicle) || /BIZ-00013|BIZ-00014/.test(target || '');
    for (const e of chaosParsed.entries) {
      if (e.kind === 'row') {
        if (transitHit(e.vehicle, e.target)) chaos.push({ vehicle: e.vehicle, outcome: e.outcome, target: e.target, metric: e.metric, magnitude: e.magnitude, seed: null });
      } else if (transitHit(e.vehicle, e.target)) {
        const row = chaos.find(c => c.vehicle === e.vehicle && !c.seed && (c.target || '').indexOf(e.target) >= 0) || chaos.find(c => c.vehicle === e.vehicle && !c.seed);
        if (row) row.seed = e.text; else chaos.push({ vehicle: e.vehicle, outcome: null, target: e.target, metric: null, magnitude: null, seed: e.text });
      }
    }
    if (chaos.length) {
      for (const c of chaos) {
        facts.push({
          text: 'Chaos car on the line this cycle: ' + c.vehicle + (c.outcome ? ' — ' + c.outcome.replace(/_/g, ' ') : '') + ' → ' + c.target +
            (c.metric && c.magnitude ? ' (' + c.metric + ' ' + c.magnitude + ')' : '') + (c.seed ? ' — ' + c.seed : '') +
            (/^bart_train$/i.test(c.vehicle) ? '. A train hit carries one cycle: it reaches the platforms on NEXT cycle\'s station rows as "BART train: … (last week)"' : ''),
          src: summaryPath + ' ## Chaos Events'
        });
      }
    } else {
      facts.push({ text: 'No chaos car touched the trains or the transit agencies this cycle (Chaos_Cars rows read; none on bart_train, BART or AC Transit)', src: summaryPath + ' ## Chaos Events' });
    }
  }
  facts.push({
    text: inventory + ' on the record this cycle; total ridership ' + K.fmtInt(total) +
      (rebased ? ' (' + REBASED + ')' : prev.length ? ' (C' + (cycle - 1) + ': ' + K.fmtInt(prevTotal) + ')' : ' (no prior cycle in the table)'),
    src
  });
  for (const st of (movers.length ? movers : stations)) {
    facts.push({
      text: st.station + ': ridership ' + K.fmtInt(st.ridership) +
        (st.dRidership != null ? ' (' + (st.dRidership >= 0 ? '+' : '') + K.fmtInt(st.dRidership) + ' vs C' + (cycle - 1) + ')' : rebased ? ' (' + REBASED + ')' : '') +
        (st.onTime != null ? ', on-time ' + Math.round(st.onTime * 100) + '%' : '') +
        (st.dOnTime ? ' (' + (st.dOnTime > 0 ? '+' : '') + st.dOnTime + ' pts)' : '') +
        (st.corridor ? ', ' + st.corridor : '') + (st.cause ? ' — ' + st.cause : ''),
      src
    });
  }
  for (const co of corridors) {
    facts.push({
      text: co.corridor + ': traffic index ' + K.fmtInt(co.traffic) +
        (co.dTraffic != null ? ' (' + (co.dTraffic >= 0 ? '+' : '') + K.fmtInt(co.dTraffic) + ' vs C' + (cycle - 1) + ')' : rebased ? ' (' + REBASED + ')' : '') +
        (co.cause ? ' — ' + co.cause : ''),
      src
    });
  }
  const roster = K.rosterAtSectors(beats, /\bpublic transit\b|\btransit & infrastructure\b/i);
  // pipeline.131 Cut 3 (S5): the agencies the workers below work for, one line each — headcount, the employer's average pay, growth.
  for (const f of K.employerFacts(roster, cycle)) facts.push(f);
  const people = roster
    .map(w => K.person(w.popid, w.name, w.role, null, 'works at ' + w.business + ' (Employment_Roster)', w.business));
  const byPop = new Map(people.map(p => [p.popid, p]));
  const addPerson = (popid, why, hood, fallbackName) => {
    const id = String(popid || '').toUpperCase();
    if (!/^POP-\d+$/.test(id) || id === SEAT.popid || K.isMediaStaff(profiles, id)) return;   // pipeline.111: never himself, never the paper's staff
    if (byPop.has(id)) { byPop.get(id).why += '; ' + why; return; }
    const p = K.personFromProfile(profiles, id, why, hood) || (fallbackName ? K.person(id, fallbackName, null, hood, why) : null);
    if (p) { byPop.set(id, p); people.push(p); }
  };
  // citizens who lived a transit line this cycle — the ECL rows tag them transit:*; older lines fall back to the text
  const life = (beats.LifeHistory_Log || []).filter(r => Number(r.Cycle) === cycle);
  const tagged = life.filter(r => /(^|\|)transit:/.test(String(r.EventTag || '')));
  const transitText = /\bBART\b|\btrain\b|\bplatform\b|\bcommut|\bfare gate\b|\btransit\b|\bstation\b/i;
  const rosterCount = people.length;
  // pipeline.121 (builder 2026-11-29 "go"): the cut was the log's row order (C117: 8 of 92). The disruption's riders and the
  // crew first, then the rest of the tagged riders and the text matches, one neighborhood at a time so one hood never fills it.
  const kindOf = r => /(^|\|)transit:disruption\b/.test(String(r.EventTag || '')) ? 0 : /(^|\|)transit:crew\b/.test(String(r.EventTag || '')) ? 1 : tagged.indexOf(r) >= 0 ? 2 : 3;
  const pool = tagged.concat(life.filter(r => tagged.indexOf(r) < 0 && transitText.test(String(r.EventText || ''))));
  const lived = [];
  for (let k = 0; k <= 3 && lived.length < 8; k++) {
    const byHood = new Map();
    for (const r of pool.filter(r => kindOf(r) === k)) { const h = String(r.Neighborhood || '-'); if (!byHood.has(h)) byHood.set(h, []); byHood.get(h).push(r); }
    for (let round = 0; lived.length < 8 && [...byHood.values()].some(l => l.length > round); round++) {
      for (const l of byHood.values()) if (l[round] && lived.length < 8) lived.push(l[round]);
    }
  }
  for (const r of lived) {
    if (String(r.POPID || '').toUpperCase() === SEAT.popid) continue; // the reporter is not his own source
    const tag = /(^|\|)transit:crew\b/.test(String(r.EventTag || '')) ? 'crew line' : /(^|\|)transit:disruption\b/.test(String(r.EventTag || '')) ? 'rode the disruption' : 'transit line';
    addPerson(r.POPID, 'lived it this cycle (' + tag + '): "' + String(r.EventText || '').trim() + '" (LifeHistory_Log)', r.Neighborhood || null, String(r.Name || '').trim() || null);
  }
  for (const c of chaos) {
    const m = String(c.target || '').match(/citizen\s+(POP-\d+)/i);
    if (m) addPerson(m[1], 'the chaos car found them this cycle: ' + c.vehicle + (c.outcome ? ' ' + c.outcome.replace(/_/g, ' ') : '') + ' (world_summary Chaos_Cars)', null, null);
  }
  const dir = lead.dRidership == null ? null : (lead.dRidership >= 0 ? 'up' : 'down');
  const label = 'the transit and infrastructure record of C' + cycle + (rebased ? ' (' + REBASED + ')' : '');   // pipeline.111: no lead station picked
  const slice = K.makeSlice(SEAT, cycle, beats, {
    ref: src, hood: null, label,
    // pipeline.111: no code-written angle or hook — the record, and he picks.
    angle: 'the transit and infrastructure record of C' + cycle, hookLine: '',
    // pipeline.121 (agy tasks 7-15 #2): the W1 packet keeps peopleCap people (12 when unset) — 21-22 here at C117, so the
    // OARI residents / the lived riders at the end of the list never reached him; the cap is the list's own size, to 30
    facts, people, peopleCap: Math.min(30, Math.max(12, people.length)),
    deltas: { state: rebased ? 'REBASED' : prev.length ? 'PRIOR_CYCLE_IN_TABLE' : 'NO_PRIOR_CYCLE', vs: prev.length ? cycle - 1 : null },
    hooks: [],
    note: people.length ? null : 'no transit workers on the roster this cycle',
    extra: { stations, corridors, week: { causes, weather: weather || null }, chaos, lived: lived.map(r => ({ popid: r.POPID, text: r.EventText, tag: r.EventTag })) }
  });
  slice.pointers.push('output/beats/LifeHistory_Log.jsonl Cycle ' + cycle + ' (transit lines)');
  if (chaosSec) slice.pointers.push(summaryPath + ' ## Chaos Events');
  return slice;
}

const W = K.wire(SEAT);
if (require.main === module) W.main();
const sitsOutWhenEmpty = true;
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildTransitSlice: W.build, writeTransitSlice: W.write, loadTransitSlice: W.load,
  isTransitSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
