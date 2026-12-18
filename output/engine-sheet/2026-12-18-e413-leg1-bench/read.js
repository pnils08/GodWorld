// engine.413 Leg 1 bench read (local snapshots; one arm, switch on, C121 then C122). node read.js
// Reads (plan §Leg 1 Proof): (1) under-5 rows take only "stays" lines, cell and log, and 5+ rows still take the gated
// engines' lines; (2) each under-5 child's DialState follows the household's week; (3) same-household family bonds
// between living housemates hold, cross-household family bonds and same-house friendships still fade, no
// "had not really talked to" between housemates; (4) parents' lines naming the child still written; (5) 0 new Engine_Errors.
const fs = require('fs'), zlib = require('zlib');
const FULL = '/tmp/claude-0/s/793898505120/scratchpad/e413-snaps';
const load = (l, t) => { const f = FULL + '/' + l + '/' + t + '.json.gz'; return fs.existsSync(f) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(f))) : null; };
const objs = v => v ? v.slice(1).map(r => Object.fromEntries(v[0].map((h, i) => [h, r[i] === undefined ? '' : r[i]]))) : [];
let fail = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const errs = l => objs(load(l, 'Engine_Errors')).filter(r => !/Checkpoint|checkpoint|Resum/.test(JSON.stringify(r))).length;
const GONE = ['deceased', 'inactive', 'traded', 'pending'];
const SIMYEAR = 2042; // C121, C122: 2040 + ceil(c/52) - 1
const head = t => String(t || '').split('|')[0];
// a tag family that is a "stops" writer (Part A table) — never on an under-5 row at switch on
const STOP = /^(Neighborhood|Daily|Background|Micro|Holiday|Relationship|Household|ConnectionWithdrawn|ConnectionMaintained|Bond|TrustGuarded|Friction|Strain|SettledIn|Settled|Lifestyle|Personal|PrevEvening|Civic Perception|Community)/;
const GATED_5UP = /^(Neighborhood|Relationship|Micro|Background|Holiday|Household)/; // relationship / hood / micro / household engines

const pre = 'c-c121-pre';
const led0 = objs(load(pre, 'Simulation_Ledger'));
const kids = led0.filter(r => Number(r.BirthYear) > 0 && SIMYEAR - Number(r.BirthYear) < 5 && GONE.indexOf(String(r.Status).toLowerCase()) < 0);
const kidSet = new Set(kids.map(r => r.POPID));
console.log('under-5 living rows on the bench:', kids.length, kids.map(r => r.POPID + ' ' + r.First + ' (' + (SIMYEAR - r.BirthYear) + ', ' + (r.HouseholdId || 'no HH') + ')').join('; '));

['121', '122'].forEach(cy => {
  const post = 'c-c' + cy + '-post', before = cy === '121' ? pre : 'c-c121-post';
  console.log('\n══ C' + cy);
  const log = objs(load(post, 'LifeHistory_Log')).filter(r => String(r.Cycle) === cy);
  const ledB = objs(load(before, 'Simulation_Ledger')), ledA = objs(load(post, 'Simulation_Ledger'));
  // (1) log
  const kidLog = log.filter(r => kidSet.has(r.POPID));
  console.log('under-5 log rows:', kidLog.length); kidLog.forEach(r => console.log('   ', r.POPID, head(r.EventTag), '|', String(r.EventText).slice(0, 90)));
  ok(!kidLog.some(r => STOP.test(head(r.EventTag))), '(1) C' + cy + ' log: no "stops" line on an under-5 row');
  // (1) cell: new lines in the LifeHistory cell
  const cellNew = [];
  kids.forEach(k => {
    const b = ledB.find(x => x.POPID === k.POPID), a = ledA.find(x => x.POPID === k.POPID);
    if (!a) return;
    const was = new Set(String(b ? b.LifeHistory : '').split('\n'));
    String(a.LifeHistory || '').split('\n').filter(l => l && !was.has(l)).forEach(l => cellNew.push(k.POPID + ' ' + l));
  });
  console.log('under-5 new cell lines:', cellNew.length); cellNew.forEach(l => console.log('   ', l.slice(0, 140)));
  ok(!cellNew.some(l => /\[(Neighborhood|Daily|Background|Micro|Holiday|Relationship|Household|ConnectionWithdrawn|ConnectionMaintained|Bond|TrustGuarded|Friction|Strain|Settled|Lifestyle|Personal|PrevEvening|Civic Perception|Community)/.test(l)), '(1) C' + cy + ' cell: no "stops" line on an under-5 row');
  // (1) 5+ still take the gated engines' lines
  const g = {}; log.filter(r => !kidSet.has(r.POPID) && GATED_5UP.test(head(r.EventTag))).forEach(r => { const f = head(r.EventTag).split('-')[0]; g[f] = (g[f] || 0) + 1; });
  console.log('5+ rows, gated-engine lines:', JSON.stringify(g));
  ok((g.Neighborhood || 0) > 0 && Object.keys(g).length >= 2, '(1) C' + cy + ' rows aged 5+ still take hood and other gated-engine lines');
  // (2) DialState follows the household's week
  kids.forEach(k => {
    const b = ledB.find(x => x.POPID === k.POPID), a = ledA.find(x => x.POPID === k.POPID);
    let db = null, da = null; try { db = JSON.parse(b.DialState); } catch (e) {} try { da = JSON.parse(a.DialState); } catch (e) {}
    const hh = String(k.HouseholdId || '').trim();
    const members = hh ? ledA.filter(x => String(x.HouseholdId || '').trim() === hh && !kidSet.has(x.POPID) && GONE.indexOf(String(x.Status).toLowerCase()) < 0) : [];
    const mLines = log.filter(r => members.some(m => m.POPID === r.POPID));
    const moved = da && db ? Object.keys(da.base || {}).filter(d => Math.abs((da.base[d] || 0) - ((db.base || {})[d] || 0)) > 1e-9 || Math.abs(((da.mood || {})[d] || 0) - ((db.mood || {})[d] || 0)) > 1e-9) : [];
    console.log('   ', k.POPID, 'HH', hh || '-', 'members', members.length, 'member lines', mLines.length, 'folded', db && db.folded, '->', da && da.folded, 'dials moved', moved.join(',') || 'none');
  });
  // (3) bonds
  const bondsB = objs(load(before, 'Relationship_Bonds')), bondsA = objs(load(post, 'Relationship_Bonds'));
  const hhOf = {}, live = {}; ledA.forEach(r => { hhOf[r.POPID] = String(r.HouseholdId || '').trim(); live[r.POPID] = GONE.indexOf(String(r.Status).toLowerCase()) < 0; });
  const same = b => hhOf[b.CitizenA] && hhOf[b.CitizenA] === hhOf[b.CitizenB];
  let famSameFell = 0, famSame = 0, famCrossFell = 0, friendSameFell = 0;
  bondsA.forEach(a => {
    const b = bondsB.find(x => x.BondId === a.BondId); if (!b) return;
    const fell = Number(a.Intensity) < Number(b.Intensity) - 1e-9, type = String(a.BondType).toLowerCase();
    if (type === 'family' && same(a) && live[a.CitizenA] && live[a.CitizenB]) { famSame++; if (fell) { famSameFell++; console.log('    same-house family bond fell', a.BondId, a.CitizenA, a.CitizenB, b.Intensity, '->', a.Intensity); } }
    if (type === 'family' && !same(a) && fell) famCrossFell++;
    if (type !== 'family' && same(a) && fell) friendSameFell++;
  });
  console.log('    same-house family bonds', famSame, '| cross-house family fell', famCrossFell, '| same-house other fell', friendSameFell);
  ok(famSameFell === 0, '(3) C' + cy + ' no same-household family bond between living housemates lost intensity');
  ok(famCrossFell + friendSameFell > 0, '(3) C' + cy + ' cross-household family / same-house other bonds still fade');
  const nameOf = {}; ledA.forEach(r => { nameOf[r.POPID] = (r.First + ' ' + r.Last).trim(); });
  const withdrawn = log.filter(r => /^ConnectionWithdrawn/.test(head(r.EventTag)) && r.WithPopId && hhOf[r.POPID] && hhOf[r.POPID] === hhOf[r.WithPopId]);
  ok(withdrawn.length === 0, '(3) C' + cy + ' no "had not really talked to" between housemates (' + withdrawn.length + ')');
  // (4) parents' lines naming the child
  const naming = log.filter(r => !kidSet.has(r.POPID) && kids.some(k => hhOf[k.POPID] && hhOf[k.POPID] === hhOf[r.POPID] && (r.WithPopId === k.POPID || String(r.EventText).indexOf(k.First) >= 0)));
  console.log('(4) C' + cy + ' household lines naming an under-5 child:', naming.length); naming.slice(0, 8).forEach(r => console.log('   ', r.POPID, head(r.EventTag), '|', String(r.EventText).slice(0, 90)));
  // (5)
  ok(errs(post) === errs(before), '(5) C' + cy + ' 0 new Engine_Errors (' + errs(before) + ' -> ' + errs(post) + ')');
  const wc = objs(load(post, 'World_Config')).find(r => String(r.Key || Object.values(r)[0]) === 'householdCarriesChildOn');
  ok(wc && Number(wc.Value !== undefined ? wc.Value : Object.values(wc)[1]) === 1, 'switch read 1 on the bench World_Config');
});
console.log('\n' + (fail ? 'READ FAIL ' + fail : 'READ PASS'));
