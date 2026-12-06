// pipeline.131 Cut 3 proof harness — offline, no model call, no write outside the out file.
// Builds the C118 slices of every seat Cut 3 touches from a scratch copy of output/ (the C118 dump, the C118
// world summary, the C118 staged pages for opinion) through the build functions only — never load()/main(),
// which write the cached artifact. Also runs the free W1 packet (seat-file morning) per kit seat to count `known`.
// usage: node harness.js <out.json>
const fs = require('fs');
const WT = '/root/GodWorld/.claude/worktrees/agent-a2baf998f529c4214';
const SR = '/tmp/claude-0/-root-GodWorld/b9ebfac0-5046-430c-9e65-ef8b3c924f90/scratchpad/root3';
const CYCLE = 118;
const K = require(WT + '/scripts/beatSliceKit.js');
const LEP = require(WT + '/scripts/livedExperiencePacket.js');
const SEATS = {
  'trevor-shimizu': 'buildTransitSlice', 'rachel-torres': 'buildSafetySlice', 'business-desk': 'buildEconomySlice',
  'mason-ortega': 'buildFoodSlice', 'lila-mezran': 'buildHealthSlice', 'farrah-del-rio': 'buildOpinionSlice',
  'angela-reyes': 'buildSchoolsSlice'
};
const out = { generatedFrom: 'scratch copy of /root/GodWorld/output (C118 dump + world_summary_c118 + staged c118 pages)', slices: {}, chaosParse: {} };
for (const [slug, file] of Object.entries(SEATS)) {
  const mod = require(WT + '/scripts/' + file + '.js');
  let slice;
  try { slice = K.wire(mod.SEAT).build(CYCLE, { root: SR }); }
  catch (e) { out.slices[slug] = { error: e.message }; continue; }
  if (!slice || slice.empty) { out.slices[slug] = { empty: true, reason: slice && slice.reason }; continue; }
  let known = null, w1Bytes = null;
  try {
    const pkt = LEP.buildAnglePacket({ cycle: CYCLE, desk: mod.SEAT.desk, reporter: mod.SEAT.name, story: slice.story, slice, candidates: [], free: { rows: true } });
    known = (pkt.known || []).length; w1Bytes = Buffer.byteLength(JSON.stringify(pkt));
  } catch (e) { known = 'ERR ' + e.message; }
  out.slices[slug] = {
    version: slice.version,
    facts: (slice.facts || []).map((f) => ({ text: f.text, src: f.src })),
    citizens: (slice.citizens || []).map((c) => c.popid + ' | ' + c.profile),
    sliceBytes: Buffer.byteLength(JSON.stringify(slice)), w1Known: known, w1Bytes
  };
}
// The business desk's legacy one-hood slice, both variants (non-seat-file business desk; Mason off his seat file).
const E = require(WT + '/scripts/buildEconomicSlice.js');
for (const [key, opts] of [['economic', {}], ['economic-food', { foodFilter: true }]]) {
  try {
    const s = E.buildEconomicSlice(CYCLE, Object.assign({ root: SR }, opts));
    out.slices[key] = s.empty ? { empty: true, reason: s.reason } : {
      version: s.version, hood: s.hood,
      facts: (s.prewrite.evidence || []).map((f) => ({ text: f.text, src: f.src })),
      citizens: (s.citizens || []).map((c) => c.popid + ' | ' + c.profile), sliceBytes: Buffer.byteLength(JSON.stringify(s))
    };
  } catch (e) { out.slices[key] = { error: e.message }; }
}
// The shared chaos-table parser on every summary on disk (C118 carries no ambulance row; C113–C117 do).
if (typeof K.chaosTable === 'function') {
  for (const c of [113, 114, 115, 116, 117, 118]) {
    const md = K.loadText(SR + '/output/world_summary_c' + c + '.md');
    out.chaosParse['C' + c] = K.chaosTable(md);
    if (typeof K.chaosFacts === 'function') {
      const profiles = K.loadProfiles(SR);
      const biz = fs.readFileSync(SR + '/output/beats/Business_Ledger.jsonl', 'utf8').split('\n').filter(Boolean).map(JSON.parse);
      out.chaosParse['C' + c + ' safety'] = K.chaosFacts(K.chaosTable(md), K.CHAOS_SAFETY, { profiles, businesses: biz, src: 'world_summary_c' + c }).map((f) => f.text);
      out.chaosParse['C' + c + ' health'] = K.chaosFacts(K.chaosTable(md), K.CHAOS_HEALTH, { profiles, businesses: biz, src: 'world_summary_c' + c }).map((f) => f.text);
    }
  }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 2));
console.log('wrote', process.argv[2]);
for (const [slug, s] of Object.entries(out.slices)) {
  console.log(slug.padEnd(16), s.error ? 'ERROR ' + s.error : s.empty ? 'empty ' + s.reason
    : (s.version + ' facts ' + s.facts.length + ' citizens ' + s.citizens.length + ' bytes ' + s.sliceBytes + (s.w1Known != null ? ' W1 known ' + s.w1Known + ' / ' + s.w1Bytes + 'b' : '')));
}
