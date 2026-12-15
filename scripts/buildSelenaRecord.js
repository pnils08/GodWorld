#!/usr/bin/env node
/**
 * buildSelenaRecord.js — Selena Grant's record: the Oaks on the sports feed, read live (pipeline.126; her seat from
 * Anthony's mold, ruled 2026-11-29). Replaces buildOaksBeatSlice.js for her seat: that builder scored the Oaks rows and
 * made a pick. This hands her every public Oaks row of the previous, current and next Cycle, the pieces the other sports
 * seats filed this Cycle, and her own — no row made the story (scripts/sportsRecord.js). A records seat: no feed people
 * handed as sources. Rebuilt every morning (seat.live).
 * Artifacts: output/slices/c{N}/selena-grant.md · output/cron-compare/selena_record_slice_c{N}.json
 */
'use strict';
const K = require('./beatSliceKit');
const R = require('./sportsRecord');

const SEAT = {
  slug: 'selena-grant', name: 'Selena Grant', popid: 'POP-00591', desk: 'sports',
  kind: 'beat-sports-oaks', domain: 'sports_analytics', artifact: 'selena_record', builder: 'buildSelenaRecord.js',
  version: 'SELENA-RECORD-1', nameRe: /selena\s*grant/i, live: true,
  tabs: [],
  approach: '',
  roomIsYours: '',
  build: null
};
SEAT.build = R.makeSportsRecord(SEAT, { teams: /\boaks\b/i, clubsLabel: 'the Oaks', colleagues: true, people: false, names: R.SPORTS_NAMES });

const sitsOutWhenEmpty = true;
const W = K.wire(SEAT);
if (require.main === module) W.main();
module.exports = { SEAT, sitsOutWhenEmpty, loadSlice: W.load, buildSelenaRecord: W.build, writeSelenaRecord: W.write, loadSelenaRecord: W.load,
  isSelenaSeat: W.isSeat, assignmentFromSlice: W.assignmentFromSlice, enrichAssignment: W.enrichAssignment, slicePaths: W.paths };
