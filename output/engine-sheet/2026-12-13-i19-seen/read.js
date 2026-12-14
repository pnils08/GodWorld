// infrastructure.19 who-was-seen bench read (local, read-only; reads the full snapshots snap.js kept).
//   node read.js            — arms a (PROD stage 142) and b (+ the three files), C120 then C121 on each arm's own C120
// Reads: (1) the evening carry each fire saved (Carry_Forward_Store, PREV_EVENING_JSON): famousSeen with / without pop;
// (2) each Cycle's evening:sawFamous lines: the seen: tag, its place among the tags, WithPopId, and the tagged id's ledger
// name against the name in the sentence; (3) a vs b, LifeHistory_Log of each Cycle compared row for row with the seen: tag
// taken off — the tag must be the only difference.
const { load } = require('./tabdiff.js');
const T = (lab, tab) => load(lab, tab + '.json.gz');
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [String(h).trim(), r[i] === undefined ? '' : r[i]]))) : []);
const say = (...a) => console.log(...a);
let bad = 0; const fail = (m) => { bad++; say('  FAIL ' + m); };
const SEEN = /\|seen:POP-\d+/;
const carry = (lab, cyc) => {
  const t = T(lab, 'Carry_Forward_Store'); if (!t) return null;
  const rows = t.filter((r) => r.some((c) => c === 'PREV_EVENING_JSON'));
  const blobs = rows.map((r) => { const j = r.find((c) => typeof c === 'string' && c.charAt(0) === '{'); try { return JSON.parse(j); } catch (e) { return null; } }).filter(Boolean);
  return blobs.find((b) => Number(b.cycle) === cyc) || null;
};
const saw = (lab, cyc) => objs(T(lab, 'LifeHistory_Log')).filter((r) => Number(r.Cycle) === cyc && String(r.EventTag).indexOf('evening:sawFamous') >= 0);
const nameOf = (lab) => { const m = new Map(); objs(T(lab, 'Simulation_Ledger')).forEach((r) => m.set(String(r.POPID).trim().toUpperCase(), (String(r.First || '').trim() + ' ' + String(r.Last || '').trim()).trim())); return m; };

for (const arm of ['a', 'b']) for (const cyc of [120, 121]) {
  const lab = arm + cyc + '-post';
  if (!T(lab, 'LifeHistory_Log')) { say(`\n=== ${lab}: no snapshot`); continue; }
  say(`\n=== arm ${arm} C${cyc}`);
  const c = carry(lab, cyc);
  if (!c) fail('no PREV_EVENING_JSON blob stamped C' + cyc + ' on Carry_Forward_Store');
  else {
    say(`  carry saved at C${cyc}: famousSeen ${JSON.stringify(c.famousSeen)}`);
    const withPop = (c.famousSeen || []).filter((x) => 'pop' in x);
    if (arm === 'a' && withPop.length) fail('the base arm carries a pop key');
    if (arm === 'b') (c.famousSeen || []).forEach((x) => { if ('pop' in x && !/^POP-\d+$/.test(String(x.pop))) fail('carried pop is not a citizen id: ' + JSON.stringify(x)); });
    if (arm === 'b') { const names = nameOf(lab); withPop.forEach((x) => { const n = names.get(String(x.pop)); say(`    ${x.pop} on the ledger: ${n === undefined ? '(not on the ledger after the fire)' : n} — sighting name: ${x.name}`); }); }
  }
  const lines = saw(lab, cyc), names = nameOf(lab);
  say(`  evening:sawFamous lines at C${cyc}: ${lines.length}`);
  lines.forEach((r) => {
    const tags = String(r.EventTag).split('|'), seen = tags.filter((t) => t.indexOf('seen:') === 0);
    say(`    ${r.POPID} "${r.EventText}" tags ${tags.slice(0, 7).join('|')} PlaceId ${r.PlaceId || '-'} WithPopId ${r.WithPopId || '-'}`);
    if (String(r.WithPopId || '') !== '') fail('WithPopId filled on a sighting line');
    if (arm === 'a' && seen.length) fail('the base arm wrote a seen: tag');
    if (seen.length > 1) fail('more than one seen: tag');
    if (seen.length === 1) {
      const pop = seen[0].slice(5), n = names.get(pop);
      if (tags.indexOf(seen[0]) < 3) fail('seen: among the head tags');
      if (n === undefined) say(`      ${pop}: not on the ledger after the fire`);
      else if (String(r.EventText).indexOf('saw ' + n + ' ') !== 0) say(`      NAME DIFFERS: ${pop} is "${n}" on the ledger; the sentence is "${r.EventText}"`);
      else say(`      ${pop} = ${n} — the name in the sentence`);
      if (String(r.POPID).trim().toUpperCase() === pop) fail('a citizen saw themselves');
    }
  });
}

say('\n=== a vs b, LifeHistory_Log row for row with the seen: tag taken off');
for (const cyc of [120, 121]) {
  const A = T('a' + cyc + '-post', 'LifeHistory_Log'), B = T('b' + cyc + '-post', 'LifeHistory_Log');
  if (!A || !B) { say(`  C${cyc}: a snapshot is missing`); continue; }
  const h = A[0].map(String), iT = h.indexOf('Timestamp') >= 0 ? h.indexOf('Timestamp') : 0, iTag = h.indexOf('EventTag'), iC = h.indexOf('Cycle');
  const key = (r, strip) => JSON.stringify(h.map((_, i) => i === iT ? '' : (i === iTag && strip ? String(r[i] === undefined ? '' : r[i]).replace(SEEN, '') : (r[i] === undefined ? '' : r[i]))));
  const rowsOf = (t) => t.slice(1).filter((r) => Number(r[iC]) === cyc);
  const cmp = (strip) => { const m = new Map(); rowsOf(A).forEach((r) => { const k = key(r, strip); m.set(k, (m.get(k) || 0) + 1); }); let onlyB = 0; rowsOf(B).forEach((r) => { const k = key(r, strip); const c = m.get(k) || 0; if (c > 0) m.set(k, c - 1); else onlyB++; }); let onlyA = 0; m.forEach((c) => { onlyA += c; }); return [onlyA, onlyB]; };
  const raw = cmp(false), stripped = cmp(true), tagged = rowsOf(B).filter((r) => SEEN.test(String(r[iTag]))).length;
  say(`  C${cyc}: rows a ${rowsOf(A).length} / b ${rowsOf(B).length}; as written only-a ${raw[0]} only-b ${raw[1]}; with seen: off only-a ${stripped[0]} only-b ${stripped[1]}; b rows carrying seen: ${tagged}`);
  if (stripped[0] || stripped[1]) fail(`C${cyc}: the arms differ beyond the seen: tag`);
  if (raw[1] !== tagged) fail(`C${cyc}: ${raw[1]} rows differ as written, ${tagged} carry the tag`);
}
say(bad ? `\n${bad} FAILURE(S)` : '\nread: no failure');
process.exit(bad ? 1 : 0);
