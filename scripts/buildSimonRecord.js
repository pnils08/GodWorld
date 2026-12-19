#!/usr/bin/env node
/**
 * buildSimonRecord.js — Simon Leary's record: the A's and the Oaks on the sports feed, read live (pipeline.126 Task 5; his
 * seat from Hal's long-form mold, his interviews kept; builder 2026-12-19 "simon is good to go"). Replaces
 * buildSimonSlice.js for his seat: that builder scored the feed and handed him the first row it liked ("15-4" while the
 * feed ended 17-5). This hands him every public row for both clubs of the previous, current and next Cycle, the pieces the
 * other sports seats filed this Cycle, his own, and the feed's people to talk to — no row made the story
 * (scripts/sportsRecord.js). Rebuilt every morning (seat.live).
 * Artifacts: output/slices/c{N}/simon-leary.md · output/cron-compare/simon_record_slice_c{N}.json
 */
'use strict';
const K = require('./beatSliceKit');
const R = require('./sportsRecord');

const SEAT = {
  slug: 'simon-leary', name: 'Simon Leary', popid: 'POP-00016', desk: 'sports',
  kind: 'beat-sports-longview', domain: 'sports', artifact: 'simon_record', builder: 'buildSimonRecord.js',
  version: 'SIMON-RECORD-1', nameRe: /simon\s*leary/i, live: true,
  tabs: [],
  approach: '',
  roomIsYours: '',
  build: null
};
SEAT.build = R.makeSportsRecord(SEAT, { teams: /\bA['’]s\b|athletics|\boaks\b/i, clubsLabel: 'the A\'s and the Oaks', colleagues: true, people: true, names: R.SPORTS_NAMES });

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildSimonRecord: W.build, writeSimonRecord: W.write, loadSimonRecord: W.load,
  isSimonSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
