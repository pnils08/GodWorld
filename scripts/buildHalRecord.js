#!/usr/bin/env node
/**
 * buildHalRecord.js — Hal Richmond's record: the A's on the sports feed, read live (pipeline.118 fix 2; builder
 * 2026-11-28: "1 - yes" — he picks his own subject). Replaces buildHalSlice.js for his seat: that builder scored the
 * feed, made the top row his story, wrote the pulse class, the bag modes and the frame ("present first, then echo").
 * This hands him every public A's row of the current and previous Cycle, the pieces the other sports seats filed this
 * Cycle, and his own — no row made the story (scripts/sportsRecord.js). He interviews no one (no people list). The man behind a row, his origin and his past
 * are his tools (canon_search, canon_recall, dossier_read, citizen_lookup). Rebuilt every morning (seat.live). No A's
 * row sits him out.
 * The A's only, not the Oaks: the Oaks' players carry real NBA names (CLAUDE.md), and an origin is invented only for a
 * man this city made.
 * Artifacts: output/slices/c{N}/hal-richmond.md · output/cron-compare/hal_record_slice_c{N}.json
 */
'use strict';
const K = require('./beatSliceKit');
const R = require('./sportsRecord');

const SEAT = {
  slug: 'hal-richmond', name: 'Hal Richmond', popid: 'POP-00007', desk: 'sports',
  kind: 'beat-sports-history', domain: 'sports_history', artifact: 'hal_record', builder: 'buildHalRecord.js',
  version: 'HAL-RECORD-1', nameRe: /hal\s*richmond/i, live: true,
  tabs: [],
  approach: '',
  roomIsYours: '',
  build: null
};
SEAT.build = R.makeSportsRecord(SEAT, { teams: /\bA['’]s\b|athletics/i, clubsLabel: 'the A\'s', colleagues: true, people: false, names: R.SPORTS_NAMES });

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildHalRecord: W.build, writeHalRecord: W.write, loadHalRecord: W.load,
  isHalSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
