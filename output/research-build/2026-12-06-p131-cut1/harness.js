// pipeline.131 Cut 1 proof harness — offline, no model call, no write outside the scratch root / out file.
// usage: node harness.js <out.json>
const fs = require('fs');
const path = require('path');
const WT = '/root/GodWorld/.claude/worktrees/agent-a49f666fa5e79913d';
const SR = '/tmp/claude-0/-root-GodWorld/b9ebfac0-5046-430c-9e65-ef8b3c924f90/scratchpad/root';
const CYCLE = 118;
const K = require(WT + '/scripts/beatSliceKit.js');
const SEEDS = require(WT + '/scripts/seedRecord.js');
const SEATS = {
  'business-desk': 'buildEconomySlice', 'carmen-delaine': 'buildCivicSlice', 'luis-navarro': 'buildInvestigationsSlice',
  'rachel-torres': 'buildSafetySlice', 'trevor-shimizu': 'buildTransitSlice', 'lila-mezran': 'buildHealthSlice',
  'angela-reyes': 'buildSchoolsSlice', 'noah-tan': 'buildEnvironmentSlice', 'elliot-graye': 'buildFaithSlice',
  'kai-marston': 'buildArtsSlice', 'mason-ortega': 'buildFoodSlice', 'sharon-okafor': 'buildLifestyleSlice',
  'celeste-tran': 'buildTrendsSlice', 'maria-keen': 'buildNeighborhoodSlice'
};
const rd = (f) => fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(JSON.parse);
const seedRows = rd(SR + '/output/beats/Story_Seed_Deck.jsonl');
const biz = rd(SR + '/output/beats/Business_Ledger.jsonl');
const out = { generatedFrom: 'scratch copy of /root/GodWorld/output (C118 dump)', seedsVersion: SEEDS.VERSION, routes: {}, slices: {}, calendar: {} };
for (const slug of Object.keys(SEATS)) {
  out.routes[slug] = {};
  for (const c of [115, 116, 117, 118]) {
    // count before the MAX_SEEDS cut too: call with a huge cap by reading the matcher
    const got = SEEDS.seedsForSeat(slug, seedRows, c, { businesses: biz });
    const uncapped = SEEDS.routeMatches ? SEEDS.routeMatches(slug, seedRows, c, { businesses: biz }).length
      : require('/tmp/claude-0/-root-GodWorld/b9ebfac0-5046-430c-9e65-ef8b3c924f90/scratchpad/seedRecord_uncapped_before.js').seedsForSeat(slug, seedRows, c).length;
    out.routes[slug]['C' + c] = { seeds: got.length, uncapped, ids: got.map((s) => String(s.row.SeedID).slice(0, 8)) };
  }
}
for (const [slug, file] of Object.entries(SEATS)) {
  const mod = require(WT + '/scripts/' + file + '.js');
  let slice;
  try { slice = K.wire(mod.SEAT).build(CYCLE, { root: SR }); }
  catch (e) { out.slices[slug] = { error: e.message }; continue; }
  if (!slice || slice.empty) { out.slices[slug] = { empty: true, reason: slice && slice.reason }; continue; }
  out.slices[slug] = {
    seeds: slice.seeds || [], seedsVersion: slice.seedsVersion || null,
    facts: (slice.facts || []).map((f) => f.text),
    citizens: (slice.citizens || []).map((c) => c.popid + ' | ' + c.profile)
  };
}
for (const c of [115, 116, 117, 118]) { const cal = K.calendarContext(c, SR); out.calendar['C' + c] = cal && cal.text; }
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 2));
console.log('wrote', process.argv[2]);
for (const [slug, r] of Object.entries(out.routes)) console.log(slug.padEnd(16), Object.entries(r).map(([c, v]) => c + ' ' + v.seeds + (v.uncapped != null ? '/' + v.uncapped : '')).join('  '));
for (const [slug, s] of Object.entries(out.slices)) console.log(slug.padEnd(16), s.error ? 'ERROR ' + s.error : s.empty ? 'empty' : ('facts ' + s.facts.length + ' citizens ' + s.citizens.length + ' seeds ' + s.seeds.length));
console.log(out.calendar);
