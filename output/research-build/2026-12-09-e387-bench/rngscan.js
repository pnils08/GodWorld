// Read-only: replay the C120 ctx.rng stream (seededRng_(120), utilities/cycleModes.js) and find every start index at which
// textureTriggers.js's hood loop (rate 0.25, 6 textures) reproduces each arm's observed hood rows exactly.
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync('/root/gw-e387/utilities/cycleModes.js', 'utf8');
const sb = { Logger: { log() {} } }; vm.createContext(sb); vm.runInContext(src, sb);
const { load } = require('/root/GodWorld/output/research-build/2026-12-09-e387-bench/tabdiff.js');
const nm = load('base-pre', 'Neighborhood_Map.json.gz'); const h = nm[0].map(String);
const iH = h.indexOf('Neighborhood'), iR = h.indexOf('CoreSimRank');
const core = nm.slice(1).filter(r => r[iR] !== '' && r[iR] != null && isFinite(Number(r[iR])) && Number(r[iR]) > 0).map(r => ({ hood: String(r[iH]).trim(), rank: Number(r[iR]) })).sort((a, b) => a.rank - b.rank).map(x => x.hood);
console.log('core hoods (' + core.length + '): ' + core.join(', '));
const TEX = ['local_gathering', 'street_noise', 'foot_traffic', 'quiet_block', 'sidewalk_activity', 'dog_walkers'];
const N = 40000, rng = sb.seededRng_(120), v = []; for (let i = 0; i < N; i++) v.push(rng());
const loop = s => { let k = s; const out = []; for (const hd of core) { if (v[k++] < 0.25) out.push(TEX[Math.floor(v[k++] * 6)] + '@' + hd); } return { out: out.join(', '), end: k }; };
const obs = L => { const t = load(L, 'Texture_Trigger_Log.json.gz'); return t.slice(1).filter(r => Number(r[1]) === 120 && r[2] === 'COMMUNITY' && r[3]).map(r => r[4] + '@' + r[3]).join(', '); };
for (const L of (process.argv.length > 2 ? process.argv.slice(2) : ['base-post120', 't12-post120', 't123-post120', 'cand-post120'])) {
  const want = obs(L); const hits = []; for (let s = 0; s < N - 200; s++) if (loop(s).out === want) hits.push(s + '→' + loop(s).end);
  console.log(L + ': observed [' + want + '] — start index (→ end) reproducing it: ' + (hits.join(', ') || 'none'));
}
