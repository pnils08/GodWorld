// engine.395 bench read (local, read-only, from the full snapshots): predictions.md P1–P4, P6–P9 for arms a, b (C120), b2 (C121).
//   node read.js
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/-root-GodWorld/fc23f525-898f-41a8-896f-cc47969b60f6/scratchpad/e395-snaps';
const LINES = require('../2026-12-10-e395-lines/lines.json');
const load = (l, t) => { const f = FULL + '/' + l + '/' + t + '.json.gz'; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const objs = t => { if (!t) return []; const h = t[0].map(String); return t.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };
const APPROVED = new Set([].concat(...Object.values(LINES)));
const MAP = { business: 'ECONOMIC', port: 'ECONOMIC' };
const deskOf = (v, s) => (s === 'business' || s === 'port') ? 'business' : (v === 'cop_car' || v === 'oari_van') ? 'safety' : v === 'ambulance' ? 'health'
  : s === 'citizen' ? 'lives' : v === 'bart_train' ? 'transit' : v === 'ice_cream_truck' ? 'culture' : 'neighborhood';
const DOM = { business: 'ECONOMIC', health: 'HEALTH', safety: 'SAFETY', lives: 'LIVES', transit: 'TRANSIT', neighborhood: 'NEIGHBORHOOD', culture: 'COMMUNITY' };
let fails = 0; const say = (ok, m) => { if (!ok) fails++; console.log((ok ? '  ok   ' : '  FAIL ') + m); };

function arm(label, cyc, cand) {
  console.log('== ' + label + ' (C' + cyc + ', ' + (cand ? 'candidate' : 'PROD') + ')');
  const lh = objs(load(label, 'LifeHistory_Log')).filter(r => Number(r.Cycle) === cyc);
  const chaosLines = lh.filter(r => /\|chaos_cars\|/.test(String(r.EventTag)));
  const cars = objs(load(label, 'Chaos_Cars')).filter(r => Number(r.CycleId) === cyc);
  const deck = objs(load(label, 'Story_Seed_Deck')).filter(r => Number(r.Cycle) === cyc);
  const sl = objs(load(label, 'Simulation_Ledger'));
  const by = Object.fromEntries(sl.map(r => [String(r.POPID), r]));
  console.log('  chaos hits ' + cars.length + ' (' + cars.map(c => c.VehicleType + '/' + c.DiceOutcome + '@' + c.TargetScope).join(', ') + ')');
  // P1
  if (!cand) say(chaosLines.every(r => /^[A-Z][^:]+: [a-z ]+\.$/.test(String(r.EventText))), 'P1 (PROD) ' + chaosLines.length + ' chaos life lines in the old shape');
  else {
    const bad = chaosLines.filter(r => { const o = (String(r.EventTag).match(/\|chaosOutcome:([a-z_]+)/) || [])[1]; const v = (String(r.EventTag).match(/\|chaos_cars\|([a-z_]+)/) || [])[1];
      return !o || (LINES['chaos.' + v + '.' + o] || []).indexOf(String(r.EventText)) < 0; });
    say(chaosLines.length > 0 && !bad.length, 'P1 ' + chaosLines.length + ' chaos life lines, each an approved line of its pool, tag carries chaosOutcome' + (bad.length ? ' — bad: ' + JSON.stringify(bad.slice(0, 3).map(r => [r.EventTag, r.EventText])) : ''));
    chaosLines.slice(0, 4).forEach(r => console.log('       ' + r.Name + ': ' + r.EventText));
  }
  // P2
  const seeded = cars.filter(c => String(c.NarrativeSeed || c.ChaosNarrativeSeed || '').trim());
  const sceneOf = c => String(c.NarrativeSeed || c.ChaosNarrativeSeed || '');
  if (cand) {
    const badS = seeded.filter(c => (LINES['chaosScene.' + c.VehicleType + '.' + c.DiceOutcome] || []).indexOf(sceneOf(c)) < 0);
    say(!badS.length, 'P2 ' + seeded.length + ' scenes on Chaos_Cars, each an approved scene' + (badS.length ? ' — bad: ' + JSON.stringify(badS.map(c => [c.VehicleType, c.DiceOutcome, sceneOf(c)])) : ''));
  } else console.log('  P2 (PROD) ' + seeded.length + ' fixed scenes');
  // P3
  const scenes = new Set(seeded.map(sceneOf));
  const chaosDeck = deck.filter(d => [...scenes].some(s => s && String(d.Why).indexOf(s) >= 0) || /Port of Oakland/.test(String(d.Why)));
  chaosDeck.forEach(d => console.log('       deck ' + d.Neighborhood + ' | ' + d.Domain + '/' + d.Desk + ' | ' + d.What + ' | ' + String(d.Why).slice(0, 70) + ' | ' + String(d.Citizens).slice(0, 40)));
  if (!cand) say(chaosDeck.every(d => d.Domain === 'SAFETY' || /Port of Oakland/.test(String(d.Why))), 'P3 (PROD) chaos rows all SAFETY');
  else {
    const want = new Set(seeded.map(c => { const hood = c.TargetScope === 'neighborhood' ? c.TargetId : null; return DOM[deskOf(c.VehicleType, c.TargetScope)] + (hood ? '@' + hood : ''); }));
    const badD = chaosDeck.filter(d => !Object.values(DOM).includes(d.Domain) || (want.size && ![...want].some(w => w.split('@')[0] === d.Domain)));
    say(!badD.length, 'P3 chaos deck rows on map domains (' + chaosDeck.length + ' rows; wanted ' + [...want].join(', ') + ')' + (badD.length ? ' — bad: ' + JSON.stringify(badD.map(d => [d.Neighborhood, d.Domain])) : ''));
    const keys = chaosDeck.map(d => d.Neighborhood + '|' + d.Domain);
    say(new Set(keys).size === keys.length, 'P3 one row per hood per desk');
    const citTargets = new Set(seeded.filter(c => c.TargetScope === 'citizen').map(c => String(c.TargetId)));
    const badDrawn = chaosDeck.filter(d => { const lead = String(d.Citizens || '').split(';')[0].trim().split(' ')[0]; const named = citTargets.has(lead); return named === /· drawn$/.test(String(d.What)); });
    say(!badDrawn.length, 'P3 drawn mark exactly when no citizen was the target' + (badDrawn.length ? ' — ' + JSON.stringify(badDrawn.map(d => [d.What, d.Citizens])) : ''));
  }
  // P4
  if (cand) { const leak = lh.filter(r => !/\|chaos_cars\|/.test(String(r.EventTag)) && APPROVED.has(String(r.EventText))); say(!leak.length, 'P4 no approved chaos line on a non-chaos row' + (leak.length ? ' — ' + leak.length : '')); }
  // P8
  const kids = cars.filter(c => c.DiceOutcome === 'parking_ticket' && by[c.TargetId] && 2041 - Number(by[c.TargetId].BirthYear) < 16);
  if (cand) say(!kids.length, 'P8 no parking ticket under 16 (' + cars.filter(c => c.DiceOutcome === 'parking_ticket').length + ' tickets)');
  // P9
  const ee = (load(label, 'Engine_Errors') || []).length - 1;
  console.log('  Engine_Errors rows ' + ee);
  return { ee, cars, chaosDeck, label };
}
const a = arm('a-post', 120, false), b = arm('b-post', 120, true), b2 = arm('b2-post', 121, true);
const pre = (load('a-pre', 'Engine_Errors') || []).length - 1;
say(a.ee === pre && b.ee === pre && b2.ee === pre, 'P9 no new Engine_Errors (pre ' + pre + ', a ' + a.ee + ', b ' + b.ee + ', b2 ' + b2.ee + ')');
// P6
const cf = (load('b-post', 'Carry_Forward_Store') || []).map(r => r.join('|')).filter(s => /chaosLastHits/.test(s));
const m = cf.map(s => (s.match(/"chaosLastHits":(\{[^}]*\}|null)/) || [])[1]).filter(Boolean);
console.log('  carry chaosLastHits after C120: ' + JSON.stringify(m));
say(m.some(x => /"c":120/.test(x)), 'P6 the C120 carry holds chaosLastHits');
// P7
const again = b2.chaosDeck.filter(d => /\(again — the same here a week ago\)/.test(String(d.Why)));
console.log('  P7 C121 "again" rows: ' + again.length + (again.length ? ' — ' + again.map(d => d.Neighborhood).join(', ') : ' (organic: no repeat this draw)'));
console.log(fails ? fails + ' FAIL' : 'all checks pass');
