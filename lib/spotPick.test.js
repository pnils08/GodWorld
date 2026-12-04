/**
 * spotPick.test.js — engine.356 cut C, the reserved turn (builder 2026-12-04: "A. A reserved turn").
 * The asks owed as the wake's reserve reads them, the hood-has-spots check, and the spend: settle marks the ask,
 * a page that never lands leaves it owed. Temp ask files only; the live logs/ file is never read.
 *
 * Run: node lib/spotPick.test.js
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const sp = require('./spotPick');
const { spotCandidates, owedStateFrom, owedJournalLine, owedPageStep, owedFor } = require('./wakePerception');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'spot-ask-'));
const file = (name, text) => { const f = path.join(dir, name); if (text != null) fs.writeFileSync(f, text); return f; };

console.log('the asks owed (owedAsks / loadOwedAsks)');
const asks = {
  'POP-00859': { cycle: 115, named: ['BIZ-00101'], asked: 0, picked: '' },
  'POP-01020': { cycle: 114, named: ['BIZ-00102'], asked: 0, picked: '' },
  'POP-00266': { cycle: 116, named: ['BIZ-00103'], asked: 0, picked: '' },
  'POP-00500': { cycle: 110, named: ['BIZ-00104'], asked: 112, picked: 'BIZ-00104' }, // asked: not owed
};
const owed = sp.owedAsks(asks);
assert('one candidate per owed ask, the asked one left out', owed.map((e) => e.pop).sort().join(',') === 'POP-00266,POP-00859,POP-01020', JSON.stringify(owed));
assert('id = spot:<POP>:c<naming Cycle>:n<places named>, carrying the naming Cycle', owed.find((e) => e.pop === 'POP-01020').id === 'spot:POP-01020:c114:n1' && owed.find((e) => e.pop === 'POP-01020').cycle === 114);
// agy 2026-12-04 #3: a second place named in the same Cycle is a new mark, not the spent one
assert('a new place named the same Cycle is a new id', sp.owedAsks({ 'POP-01020': { cycle: 114, named: ['BIZ-00102', 'BIZ-00999'], asked: 0 } })[0].id === 'spot:POP-01020:c114:n2');
// agy 2026-12-04 #1: a key prepare could never find (lower case, spaces) holds no reserved wake
assert('a key not written as the POPID is left out', sp.owedAsks({ 'pop-00859': { cycle: 115, named: ['B'], asked: 0 }, ' POP-00266 ': { cycle: 116, named: ['B'], asked: 0 } }).length === 0);
assert('the same entries prepare would ask (askOwed)', owed.every((e) => sp.askOwed(asks, e.pop)) && !sp.askOwed(asks, 'POP-00500'));
assert('an empty file ({}, as written when the tab was made) owes nothing', sp.owedAsks({}).length === 0);
assert('no ask file = off (null), as prepare treats it', sp.loadOwedAsks(file('absent.json')) === null);
const good = file('good.json', JSON.stringify(asks));
assert('the file read = the pure read', JSON.stringify(sp.loadOwedAsks(good)) === JSON.stringify(owed));
const badText = '{"POP-00859": {"cycle": 115, "named": [';
const bad = file('bad.json', badText);
assert('an unreadable ask file throws (the wake says it and holds the spot slot)', (() => { try { sp.loadOwedAsks(bad); return false; } catch (e) { return true; } })());
assert('... and is never written over', fs.readFileSync(bad, 'utf8') === badText);
const arr = file('array.json', '[]');
assert('a file that is not an object of asks throws', (() => { try { sp.loadOwedAsks(arr); return false; } catch (e) { return /object of asks/.test(e.message); } })());
assert('null in the file throws, not an empty list', (() => { try { sp.owedAsks(null); return false; } catch (e) { return true; } })());

console.log('the hood has spots (hoodHasSpots, the local beat dump)');
const has = sp.hoodHasSpots();
assert('a hood on the engine\'s list has spots', has('KONO') === true && has('Fruitvale') === true);
assert('a hood not on the list has none → not ready', has('Nowhere Flats') === false && has('') === false);
const pool = [{ popId: 'POP-00859', nh: 'KONO' }, { popId: 'POP-01020', nh: 'Nowhere Flats' }, { popId: 'POP-00266', nh: 'Fruitvale' }];
const spc = spotCandidates(pool, owed, {}, has);
assert('a citizen whose hood has no spots holds no reserved slot (noSpots, logged "not reserved")', spc.noSpots.map((e) => e.pop).join() === 'POP-01020' && !spc.ready.some((e) => e.pop === 'POP-01020'));
assert('the rest wait, oldest naming first', spc.ready.map((e) => e.pop).join(',') === 'POP-00859,POP-00266', spc.ready.map((e) => e.pop).join(','));

console.log('the spend: a landed asked wake marks the ask; a page that never lands leaves it owed');
(async () => {
  // a reserved spot wake whose page errors: pending stands (slot spot, the id receipted), settle never runs
  const f = file('flow.json', JSON.stringify(asks));
  const st0 = sp.loadAsks(f);
  const pick = owedFor('POP-00859', sp.owedAsks(st0), {});
  let journal = '';
  const line = (status) => owedJournalLine({ key: 'k1', page: 'POP-00859|c116|morning|thu', cycle: 116, pop: 'POP-00859', slot: 'spot', ids: pick, status });
  const step = await owedPageStep({ on: true, journal: (l) => { journal += l; return true; }, line, page: async () => ({ error: 'store down' }) });
  assert('page error: the pending receipt stands', step.outcome === 'page-error-pending-stands' && /"status":"pending"/.test(journal) && !/"status":"shown"/.test(journal));
  const js = owedStateFrom(journal, 116);
  assert('... the reserved wake is counted once, against the spot reserve only', js.spotWakes[116] === 1 && !js.owedWakes[116] && !js.showWakes[116]);
  assert('... the mark is held out of the reserve for the window (no second reserved wake on it)', spotCandidates(pool, sp.loadOwedAsks(f), js, has).ready.every((e) => e.pop !== 'POP-00859'));
  assert('... and the ask itself stays owed in the file (settle never ran)', sp.askOwed(sp.loadAsks(f), 'POP-00859'));
  assert('... once the journal window has passed, the ask is reservable again', spotCandidates(pool, sp.loadOwedAsks(f), owedStateFrom(journal, 118), has).ready.some((e) => e.pop === 'POP-00859'));
  // an asked wake that landed: settle spends the ask in the file, so it is no candidate at all
  const sp1 = { ask: true, asks: sp.loadAsks(f), spots: [{ id: 'BIZ-00101', name: 'Corner Cafe', sector: 'Cafe' }], current: '' };
  const outNone = await sp.settle(sp1, { popId: 'POP-00859' }, 116, { pick: null, raw: '' }, 'no regular place', { askFile: f });
  assert('a landed asked wake that picks none spends the ask', /was asked and picked none/.test(outNone.join()) && !sp.askOwed(sp.loadAsks(f), 'POP-00859'));
  assert('... and leaves the reserve', !sp.loadOwedAsks(f).some((e) => e.pop === 'POP-00859') && sp.loadOwedAsks(f).length === 2);
  const dry = file('dry.json', JSON.stringify(asks));
  const sp2 = { ask: true, asks: sp.loadAsks(dry), spots: sp1.spots, current: '' };
  await sp.settle(sp2, { popId: 'POP-00266' }, 116, { pick: null, raw: '' }, '', { askFile: dry, dry: true });
  assert('a dry run spends nothing', sp.askOwed(sp.loadAsks(dry), 'POP-00266'));
})().catch((e) => { assert('async cases ran', false, e.stack); }).then(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
});
