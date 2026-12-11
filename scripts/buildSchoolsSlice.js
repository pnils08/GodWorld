#!/usr/bin/env node
/**
 * buildSchoolsSlice.js — Angela Reyes's schools slice (pipeline.68 Task 4).
 * Sources:
 *   Neighborhood_Demographics (Students, SchoolQualityIndex, GraduationRate,
 *     CollegeReadinessRate, TeacherQuality, Funding) per hood, in name order. The
 *     quality columns drift now (C118 -> C119: quality index, college readiness and
 *     teacher quality moved in all 22 hoods, graduation in 20), so each prints its
 *     change vs output/beats/prev/ (pipeline.131 Cut 6); enrollment leads.
 *   Business_Ledger — the district card (BIZ-00016 by ID, not name: canon.5
 *     holds the OUSD rename).
 *   (No Story_Hook_Deck: the hooks reader was never called; retired pipeline.131 Cut 6.)
 * Educators come from the schools' own rosters (round-robin across each school and role, those with a line this
 *   Cycle first, up to STAFF_CAP); students and families from their own lines
 *   (Youth_Events is dead by ruling, last row C102, and is not read).
 * Every hood's row prints in name order (builder 2026-11-23); no lead hood is picked.
 * Artifacts: output/slices/c{N}/angela-reyes.md · output/cron-compare/schools_slice_c{N}.json
 */
'use strict';
const K = require('./beatSliceKit');

const SEAT = {
  slug: 'angela-reyes', name: 'Angela Reyes', popid: 'POP-00156', desk: 'civic',
  kind: 'beat-schools', domain: 'schools', artifact: 'schools', builder: 'buildSchoolsSlice.js',
  version: 'SCHOOLS-SLICE-6', nameRe: /angela\s*reyes/i,
  allowPrograms: true,   // pipeline.131 Cut 5
  tabs: ['Neighborhood_Demographics', 'Business_Ledger', 'Employment_Roster', 'Community_Programs', 'LifeHistory_Log'],   // Initiative_Tracker read fail-soft (pipeline.131 Cut 3)
  approach: '',
  roomIsYours: '',
  build
};

const PEOPLE_RE = /\b(student|schooler|teacher|principal|school psychologist|after-school|daycare)\b/i;
const EDUCATOR_RE = /\b(teacher|principal|school psychologist|after-school|daycare)\b/i;
const DISTRICT_BIZ_ID = 'BIZ-00016';
const PEOPLE_CAP = 30;
const STAFF_CAP = 15;

function personOf(p, hood, why) {
  return K.person(String(p.POPID).toUpperCase(), String(p.Name).trim(), String(p.RoleType || '').trim() || null, hood, why);
}

// engine.396 Task 3: school money on the page — the city's quarter to the public schools (City_Treasury) and, per
// hood, the tracked families on the private path and their children (Household_Ledger SchoolPath + the ledger
// snapshot). Pure; every line is silent until its dial is on (no PUBLIC-SCHOOLS row / no SchoolPath = no facts).
function schoolMoneyFacts(cycle, treasury, households, profiles, simYear) {
  const facts = [];
  for (const t of (treasury || []).filter(r => String(r.Cycle) === String(cycle) && String(r.Entry).toUpperCase() === 'EXPENSE' && String(r.Counterparty).toUpperCase() === 'PUBLIC-SCHOOLS')) {
    const paid = Math.abs(K.num(t.Amount) || 0);
    facts.push({ text: 'The city paid $' + K.fmtInt(paid) + ' to the public schools this quarter' + (String(t.Note || '').trim() ? ' — ' + String(t.Note).trim() : '') +
      (K.num(t.BalanceAfter) != null ? '; the general fund stood at $' + K.fmtInt(K.num(t.BalanceAfter)) + ' after it' : ''),
      src: 'output/beats/City_Treasury.jsonl PUBLIC-SCHOOLS @C' + cycle });
  }
  const decided = (households || []).filter(h => h.SchoolPathCycle !== undefined && String(h.SchoolPathCycle).trim() !== '' && /active/i.test(String(h.Status || '')));
  if (!decided.length) return facts;
  const kidsBy = new Map();
  for (const p of profiles.values()) {
    const by = K.num(p.BirthYear), hh = String(p.HouseholdId || '').trim();
    if (!hh || !by || /deceased|inactive|traded/i.test(String(p.Status || ''))) continue;
    const age = simYear - by;
    if (age < 5 || age > 17 || String(p.ClockMode || '').toUpperCase() === 'GAME' || String(p.EconomicProfileKey || '') === 'SPORTS_OVERRIDE') continue;
    kidsBy.set(hh, (kidsBy.get(hh) || 0) + 1);
  }
  const by = new Map();
  for (const h of decided) {
    const hood = String(h.Neighborhood || '').trim(); if (!hood) continue;
    const o = by.get(hood) || { privF: 0, privK: 0, pubF: 0, pubK: 0, at: 0 };
    const kids = kidsBy.get(String(h.HouseholdId).trim()) || 0;
    if (String(h.SchoolPath || '').trim().toLowerCase() === 'private') { o.privF++; o.privK += kids; } else { o.pubF++; o.pubK += kids; }
    o.at = Math.max(o.at, K.num(h.SchoolPathCycle) || 0);
    by.set(hood, o);
  }
  const fam = n => n + (n === 1 ? ' family' : ' families'), kid = n => n + (n === 1 ? ' child' : ' children');
  for (const hood of [...by.keys()].sort((a, b) => a.localeCompare(b))) {
    const o = by.get(hood);
    facts.push({ text: hood + ': of the families on the record with school-age children, ' + fam(o.privF) + ' in private school (' + kid(o.privK) + '), ' +
      fam(o.pubF) + ' in public (' + kid(o.pubK) + ') — as last set at C' + o.at,
      src: 'output/beats/Household_Ledger.jsonl SchoolPath @C' + cycle });
  }
  return facts;
}

function build(cycle, { root, beats, profiles }) {
  const rows = (beats.Neighborhood_Demographics || []).map(r => ({
    hood: r.Neighborhood, students: K.num(r.Students), sqi: K.num(r.SchoolQualityIndex), grad: K.num(r.GraduationRate),
    college: K.num(r.CollegeReadinessRate), teacher: K.num(r.TeacherQuality), funding: K.num(r.Funding)
  })).filter(r => r.hood && r.sqi != null)
    .sort((a, b) => b.sqi - a.sqi || (b.students || 0) - (a.students || 0) || String(a.hood).localeCompare(String(b.hood)));
  if (!rows.length) return K.emptySlice(SEAT, cycle, 'no Neighborhood_Demographics school columns');
  const prevDemoRaw = K.prevTabRows(root, 'Neighborhood_Demographics');
  // agy Cut 6 F1: only last cycle's dump is a baseline
  const prevDemo = Number(prevDemoRaw.vs) === Number(cycle) - 1 ? prevDemoRaw : { state: 'NO_PRIOR_CYCLE', vs: null, rows: [] };
  const prevBy = new Map(prevDemo.rows.map(r => [K.hoodKey(r.Neighborhood), { sqi: K.num(r.SchoolQualityIndex), students: K.num(r.Students),
    grad: K.num(r.GraduationRate), college: K.num(r.CollegeReadinessRate), teacher: K.num(r.TeacherQuality) }]));
  // pipeline.131 Cut 6: every quality column says where it was last cycle when it moved (only the index did before)
  const was = (r, k) => { const p = prevBy.get(K.hoodKey(r.hood)); return p && p[k] != null && r[k] != null && p[k] !== r[k] ? ' (was ' + p[k] + ' at C' + prevDemo.vs + ')' : ''; };
  const src = 'output/beats/Neighborhood_Demographics.jsonl @C' + cycle;

  // Enrollment is the live number on this table — it drifts every cycle.
  const moved = rows.filter(r => {
    const p = prevBy.get(K.hoodKey(r.hood));
    return p && p.students != null && r.students != null && p.students !== r.students;
  }).map(r => ({ hood: r.hood, from: prevBy.get(K.hoodKey(r.hood)).students, to: r.students }))
    .sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from));
  const sqiMoved = rows.some(r => {
    const p = prevBy.get(K.hoodKey(r.hood));
    return p && p.sqi != null && p.sqi !== r.sqi;
  });

  const fmt = r => r.hood + ': school quality index ' + r.sqi +
    (prevBy.get(K.hoodKey(r.hood)) && prevBy.get(K.hoodKey(r.hood)).sqi != null && prevBy.get(K.hoodKey(r.hood)).sqi !== r.sqi
      ? ' (was ' + prevBy.get(K.hoodKey(r.hood)).sqi + ' at C' + prevDemo.vs + ')' : '') +
    (r.grad != null ? ', graduation ' + r.grad + '%' + was(r, 'grad') : '') + (r.college != null ? ', college-ready ' + r.college + '%' + was(r, 'college') : '') +
    (r.teacher != null ? ', teacher quality ' + r.teacher + was(r, 'teacher') : '') + (r.funding != null ? ', funding ' + K.fmtInt(r.funding) : '') +
    (r.students != null ? ', ' + K.fmtInt(r.students) + ' students' : '');

  // pipeline.111 (builder 2026-11-23: "This looks good"): every hood's row in name order; no strongest/weakest pick.
  const facts = [];
  if (moved.length) {
    facts.push({
      text: 'Enrollment moved: ' + moved.map(m => m.hood + ' ' + (m.to - m.from > 0 ? '+' : '') + (m.to - m.from) + ' students').join(', ') + ' vs C' + prevDemo.vs,
      src: 'output/beats/prev/Neighborhood_Demographics.jsonl vs current @C' + cycle
    });
  }
  if (prevDemo.state === 'PRIOR_CYCLE_ON_DISK' && !sqiMoved) facts.push({ text: 'The school quality table is unchanged since C' + prevDemo.vs + ' — no score moved this cycle.', src });
  for (const r of rows.slice().sort((a, b) => String(a.hood).localeCompare(String(b.hood)))) facts.push({ text: fmt(r), src });

  // engine.396 Task 3: school money — read fail-soft, a dump without either tab costs only these lines
  {
    const { simYearFromCycle } = require('../lib/citizenDerivation');
    const soft = tab => { try { return K.loadBeatTabs(root, cycle, [tab])[tab] || []; } catch (e) { return []; } };
    for (const f of schoolMoneyFacts(cycle, beats.City_Treasury || soft('City_Treasury'), beats.Household_Ledger || soft('Household_Ledger'), profiles, simYearFromCycle(cycle))) facts.push(f);
  }

  // The schools, colleges and childcare as businesses, and the programs for the young.
  const SCHOOL_BIZ = /education|school|college|university|academy|childcare|preschool|tutor/i;
  const schools = (beats.Business_Ledger || []).filter(b => b.BIZ_ID && b.Name && SCHOOL_BIZ.test(String(b.Sector || '') + ' ' + String(b.Name)) && !/dental|medical|cafe/i.test(String(b.Name)));
  for (const b of schools) {
    facts.push({ text: String(b.Name).trim() + ' (' + String(b.Sector || '').trim() + ')' + (b.Neighborhood ? ', ' + b.Neighborhood : '') +
      (K.num(b.Employee_Count) != null ? ' — ' + K.fmtInt(K.num(b.Employee_Count)) + ' employees' : '') +
      (K.avgPayText(b) ? ', ' + K.avgPayText(b) : '') +   // pipeline.131 Cut 6: the district's (and each school's) pay, Cut 3's wording
      (K.num(b.Growth_Rate) != null ? ', growing ' + K.num(b.Growth_Rate).toFixed(1) + '% a year' : ''),
      src: 'output/beats/Business_Ledger.jsonl ' + b.BIZ_ID + ' @C' + cycle });
  }
  for (const pr of (beats.Community_Programs || []).filter(p => p.Name && /active/i.test(String(p.Status || '')) && /youth|tech-education|school|academy|apprentice|league|tutor/i.test(String(p.Type || '') + ' ' + String(p.Name)))) {
    const founder = pr.Founder_POPID ? profiles.get(String(pr.Founder_POPID).toUpperCase()) : null;
    facts.push({ text: String(pr.Name).trim() + ' (' + String(pr.Type || '') + ')' + (pr.Neighborhood ? ', ' + pr.Neighborhood : '') +
      (founder && founder.Name ? ' — founded by ' + String(founder.Name).trim() : '') + (pr.Founded_Cycle ? ', since C' + pr.Founded_Cycle : ''),
      src: 'output/beats/Community_Programs.jsonl ' + (pr.Program_ID || pr.Name) + ' @C' + cycle });
  }

  // pipeline.131 Cut 3 (S10): the city's initiatives for the young as the tracker holds them — status, then the record
  // through Carmen's reader (vote, roll call, proposer, mayor, phase, money left, next action and when, dated milestones).
  // Picked by the row's own PolicyDomain or name, never by ID.
  const YOUTH_INIT = /\b(education|school|schools|student|youth|apprentice\w*|workforce|childcare|early learning)\b/i;
  let tracker = beats.Initiative_Tracker;   // read on its own, fail-soft: a dump without the tab costs only these lines
  if (!tracker) { try { tracker = K.loadBeatTabs(root, cycle, ['Initiative_Tracker']).Initiative_Tracker; } catch (e) { tracker = []; } }
  for (const r of (tracker || []).filter(r => String(r.InitiativeID || '').trim() && String(r.Name || '').trim() &&
    YOUTH_INIT.test(String(r.PolicyDomain || '') + ' ' + String(r.Name || '')))
    .sort((a, b) => String(a.InitiativeID).localeCompare(String(b.InitiativeID), 'en', { numeric: true }))) {
    const isrc = 'output/beats/Initiative_Tracker.jsonl ' + r.InitiativeID + ' @C' + cycle;
    facts.push({ text: String(r.Name).trim() + ' — status ' + (String(r.Status || '').trim() || 'listed'), src: isrc });
    for (const t of K.initiativeRecordLines(r, { dropBudget: 'if-funds' })) facts.push({ text: t, src: isrc });   // the money rides the 'budget total; remaining' line
  }

  // People: the staff on the schools' roster, and the citizens whose week was about school, learning or a graduation.
  const { simYearFromCycle } = require('../lib/citizenDerivation');
  const people = [];
  const add = (popid, why) => {
    const id = String(popid || '').toUpperCase();
    if (!/^POP-\d+$/.test(id) || id === SEAT.popid || K.isMediaStaff(profiles, id) || people.some(p => p.popid === id) || people.length >= PEOPLE_CAP) return;
    const p = K.personFromProfile(profiles, id, why);
    if (!p) return;
    const by = K.num((profiles.get(id) || {}).BirthYear);
    if (by) p.age = simYearFromCycle(cycle) - by;   // her craft names a teacher by years in the room — the row's age, never a guess
    p.profile = p.profile + (p.age ? ' — age ' + p.age : '') + ' — ' + why;
    people.push(p);
  };
  const life = (beats.LifeHistory_Log || []).filter(r => String(r.Cycle) === String(cycle) && String(r.EventText || '').trim());
  const schoolIds = new Map(schools.map(b => [b.BIZ_ID, String(b.Name).trim()]));
  // pipeline.121 (builder 2026-11-29 "go"): the roster's row order kept the first 15 of the district's 32 (C117: one school,
  // Oakland City Schools, BIZ-00016 — the after-school, high-school and specialist staff sat past the cut). Each school and
  // role takes a turn, staff with a line this cycle first inside it, round by round to the cap.
  const lined = new Set(life.map(r => String(r.POPID).toUpperCase()));
  const bySchool = new Map();
  for (const w of (beats.Employment_Roster || []).filter(w => schoolIds.has(w.BIZ_ID))) {
    const key = w.BIZ_ID + '|' + String(w.RoleType || '').trim().toLowerCase();
    if (!bySchool.has(key)) bySchool.set(key, []);
    bySchool.get(key).push(w);
  }
  for (const list of bySchool.values()) list.sort((a, b) => lined.has(String(b.POP_ID).toUpperCase()) - lined.has(String(a.POP_ID).toUpperCase()));
  const staff = [];
  for (let round = 0; staff.length < STAFF_CAP && [...bySchool.values()].some(l => l.length > round); round++) {
    for (const list of bySchool.values()) if (list[round] && staff.length < STAFF_CAP) staff.push(list[round]);
  }
  for (const w of staff) {   // room left for the students and families
    const own = life.find(r => String(r.POPID).toUpperCase() === String(w.POP_ID).toUpperCase());
    add(w.POP_ID, String(w.RoleType || 'works').trim() + ' at ' + schoolIds.get(w.BIZ_ID) + (own ? '; C' + cycle + ': ' + String(own.EventText).trim() : ''));
  }
  // The ledger's students with a line this cycle, before the adults' learning lines.
  const studentIds = new Set([...profiles.values()].filter(p => /\b(student|schooler)\b/i.test(String(p.RoleType || ''))).map(p => String(p.POPID).toUpperCase()));
  // pipeline.121: a student's school line ahead of the rest of their week (C117 kept the sheet's first 10 of 57)
  const SCHOOLISH = /\b(school|class|classes|teacher|homework|graduat\w*|diploma|tutor\w*|recess|principal|classroom|campus|exam|enroll\w*|study|studied)\b/i;
  const studentLines = life.filter(r => studentIds.has(String(r.POPID).toUpperCase()));
  for (const r of studentLines.filter(r => SCHOOLISH.test(String(r.EventText))).concat(studentLines.filter(r => !SCHOOLISH.test(String(r.EventText)))).slice(0, 10)) {
    add(r.POPID, 'student, C' + cycle + (r.Neighborhood ? ' in ' + r.Neighborhood : '') + ': ' + String(r.EventText).trim());
  }
  const SCHOOL_LINE = /\b(school|class|classes|teacher|student|homework|graduat\w*|diploma|tutor\w*|recess|principal|classroom|campus|commencement|semester|exam|enroll\w*)\b/i;
  for (const r of life.filter(r => /^(Education|Graduation)/.test(String(r.EventTag || '')) || SCHOOL_LINE.test(String(r.EventText)))) {
    add(r.POPID, 'C' + cycle + (r.Neighborhood ? ' in ' + r.Neighborhood : '') + ': ' + String(r.EventText).trim());
  }

  const label = 'the schools and youth record of C' + cycle;
  return K.makeSlice(SEAT, cycle, beats, {
    ref: src, hood: null, label, angle: label, hookLine: '',
    facts, people, peopleCap: PEOPLE_CAP, factCap: Math.max(12, facts.length),
    deltas: { state: prevDemo.state, vs: prevDemo.vs },
    hooks: [], note: null,
    extra: { table: rows, enrollmentMoves: moved }
  });
}

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, schoolMoneyFacts, loadSlice: W.load, buildSchoolsSlice: W.build, writeSchoolsSlice: W.write, loadSchoolsSlice: W.load,
  isSchoolsSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
