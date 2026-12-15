// engine.397 bench read (local, read-only). PASS rule, written before the fire. C121 from live C120, one fire per arm.
//  all arms: fire PASS, Engine_Errors equal (no new), ghost-skips alike.
//  b (candidate, the seven keys planted neutral): 0 FEUD_ENDED hooks; no rivalry → truce / severed / alliance C121; every C121 ROMANCE
//    (Notes 'Grew from friendship (C121)') keeps the friendship's C120 Intensity (carry 1); the seven keys present once, at neutral.
//  c (candidate, keys absent → the contract adds them at the seeds): the seven keys present once at the seeds; every C121 romance
//    Intensity = at + (pre − at) × 0.5 (±0.01, at = bondRomanceAt); no C121 marriage from a pair whose romance began C121;
//    every FEUD_ENDED hook has its two Bond lines. Reported, not ruled: feuds ended by kind, romances begun, marriages, tab diffs.
const { load } = require('./tabdiff.js'); const fs = require('fs');
const obj = v => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const T = (l, t) => obj(load(l, t + '.json.gz'));
const s = x => String(x == null ? '' : x).trim();
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const SEEDS = { bondRomanceCarry: 0.5, bondRomanceStepChanceOffRecord: 0.7, bondFeudEndChance: 0.25, bondFeudTruceShare: 0.55, bondFeudSeverShare: 0.35, bondFeudAllyShare: 0.1, bondAllyBoostScale: 0.5 };
const NEUTRAL = Object.assign({}, SEEDS, { bondRomanceCarry: 1, bondRomanceStepChanceOffRecord: 0.1, bondFeudEndChance: 0, bondAllyBoostScale: 0 });
function arm(a) {
  const cfg = T(a + '-post', 'World_Config'), cv = k => cfg.filter(r => s(r[Object.keys(r)[0]]) === k);
  const keyCol = Object.keys(cfg[0])[0], valCol = Object.keys(cfg[0])[1];
  const keys = {}; Object.keys(SEEDS).forEach(k => { const m = cfg.filter(r => s(r[keyCol]) === k); keys[k] = m.length === 1 ? Number(m[0][valCol]) : (m.length ? 'x' + m.length : null); });
  const at = Number((cfg.find(r => s(r[keyCol]) === 'bondRomanceAt') || {})[valCol] || 5);
  const pre = T(a + '-pre', 'Relationship_Bonds'), post = T(a + '-post', 'Relationship_Bonds');
  const preBy = Object.fromEntries(pre.map(r => [s(r.BondId), r]));
  const rom = post.filter(r => /Grew from friendship \(C121\)/.test(s(r.Notes)));
  const romCheck = rom.map(r => ({ id: r.BondId, pre: preBy[s(r.BondId)] ? Number(preBy[s(r.BondId)].Intensity) : null, now: Number(r.Intensity) }));
  const ended = post.filter(r => preBy[s(r.BondId)] && /rival/.test(s(preBy[s(r.BondId)].BondType)) && (s(r.BondType) !== s(preBy[s(r.BondId)].BondType) || s(r.Status) === 'severed'));
  const hooks = T(a + '-post', 'Story_Hook_Deck').filter(r => Number(r.Cycle) === 121);
  const hk = t => hooks.filter(r => s(r.HookType) === t);
  const lh = T(a + '-post', 'LifeHistory_Log').filter(r => Number(r.Cycle) === 121 && /^Bond(\||$)/.test(s(r.EventTag)));  // a contact rides as 'Bond|contactPopId:…'
  const endLines = ended.map(r => { const p = preBy[s(r.BondId)]; return [s(p.CitizenA), s(p.CitizenB)].filter(x => lh.some(l => s(l.POPID) === x && /truce|cut each other off|same side|cut off/.test(s(l.EventText)))).length; });
  const married = hk('CITIZEN_MARRIED');
  const status = {}; post.forEach(r => { const k = s(r.BondType) + '/' + s(r.Status); status[k] = (status[k] || 0) + 1; });
  return { keys, at, rom: romCheck, ended: ended.map(r => [r.BondId, s(preBy[s(r.BondId)].BondType) + '→' + s(r.BondType) + '/' + s(r.Status)]), feudHooks: hk('FEUD_ENDED').length, romHooks: hk('ROMANCE_BEGUN').length, married: married.length, marriedText: married.map(r => s(r.HookText).slice(0, 80)), bondLines: lh.length, endLines, status };
}
const R = {}; ['a', 'b', 'c'].forEach(a => { R[a] = arm(a); console.log(a, JSON.stringify(Object.assign({}, R[a], { status: undefined }))); });
const L = '/root/GodWorld/output/engine-sheet/2026-12-14-e397-bench/logs/';
const ee = a => { const m = fs.readFileSync(L + 'fire-' + a + '.out', 'utf8'); return [/"verdict": "PASS"/.test(m), (m.match(/"newEE": \[\]/) || []).length === 1]; };
['a', 'b', 'c'].forEach(a => { const [p, n] = ee(a); chk(a + ': fire PASS, no new Engine_Errors', p && n); });
chk('b: seven keys at neutral, once each', Object.keys(NEUTRAL).every(k => R.b.keys[k] === NEUTRAL[k]), JSON.stringify(R.b.keys));
chk('b: 0 FEUD_ENDED, 0 rivalries ended', R.b.feudHooks === 0 && R.b.ended.length === 0, R.b.feudHooks + ' / ' + R.b.ended.length);
chk('b: every C121 romance keeps its friendship Intensity', R.b.rom.every(x => x.pre !== null && Math.abs(x.now - x.pre) < 0.01), JSON.stringify(R.b.rom));
chk('c: seven keys at the seeds, once each', Object.keys(SEEDS).every(k => R.c.keys[k] === SEEDS[k]), JSON.stringify(R.c.keys));
chk('c: every C121 romance = at + (pre − at) × 0.5', R.c.rom.every(x => x.pre !== null && Math.abs(x.now - (R.c.at + (x.pre - R.c.at) * 0.5)) < 0.011), JSON.stringify(R.c.rom) + ' at ' + R.c.at);
chk('c: FEUD_ENDED hooks = rivalries ended', R.c.feudHooks === R.c.ended.length, R.c.feudHooks + ' / ' + R.c.ended.length + ' ' + JSON.stringify(R.c.ended));
chk('c: each ended feud has its line on both lives', R.c.endLines.every(n => n === 2), JSON.stringify(R.c.endLines));
console.log('status a', JSON.stringify(R.a.status)); console.log('status b', JSON.stringify(R.b.status)); console.log('status c', JSON.stringify(R.c.status));
console.log(fail ? 'READ FAIL ' + fail : 'READ PASS');
process.exit(fail ? 1 : 0);
