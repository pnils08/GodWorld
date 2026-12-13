// infrastructure.19, who was seen (2026-12-13): the look-test fixture. No live row carries the engine's seen:<POPID> tag
// yet, so this makes a SCRATCH COPY of a beats dump (the bench C120 week) in which every evening:sawFamous row gets
// `|seen:<POPID>` appended to its EventTag — the seen name read off the sentence ("saw <Name> at …" / "saw <Name> out in
// the neighborhood …") and resolved against the given ledger snapshot by exact full name, only when exactly one citizen
// has it (the engine's own rule: it tags only a citizen on the ledger under that name). The fixture reads the sentence;
// the page never does. Then one SYNTHETIC row (Timestamp SYNTH-SEEN-1; a real Rockridge citizen with lines this week as
// the sighter) puts the first seen person of the week out on Rockridge too, so the page shows one person seen at two
// places. Reads the source dump; writes only <outBeats>.
//   node mkfixture.js <srcBeats> <ledgerSnapshot.jsonl> <outBeats>
const fs = require('fs'), path = require('path');
const [src, ledgerFile, out] = process.argv.slice(2);
if (!src || !ledgerFile || !out || path.resolve(out).startsWith('/root/GodWorld/output/')) { console.error('usage: node mkfixture.js <srcBeats> <ledger.jsonl> <outBeats> (a scratch folder, never the repo\'s own output/)'); process.exit(1); }
fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(src, out, { recursive: true, dereference: true });
const L = fs.readFileSync(ledgerFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const nm = o => (o.Name || ((o.First || '') + ' ' + (o.Last || '')).trim());
const f = path.join(out, 'LifeHistory_Log.jsonl');
const rows = fs.readFileSync(f, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
const meta = JSON.parse(fs.readFileSync(path.join(out, 'meta.json'), 'utf8')), cyc = String(meta.cycle);
let tagged = 0, first = null;
rows.forEach(r => {
  if (String(r.EventTag || '').split('|').indexOf('evening:sawFamous') < 0) return;
  const m = /^saw (.+?) (?:at .+|out in the neighborhood) last night$/.exec(String(r.EventText || '').trim()); if (!m) return;
  const hits = L.filter(o => nm(o) === m[1]);
  if (hits.length !== 1) { console.log('not tagged (' + hits.length + ' citizens named ' + m[1] + '):', r.EventText); return; }
  r.EventTag += '|seen:' + hits[0].POPID; tagged++;
  console.log('tagged C' + r.Cycle, r.POPID, r.Name, '->', hits[0].POPID, m[1]);
  if (String(r.Cycle) === cyc && !first) first = { id: hits[0].POPID, n: m[1] };
});
if (first) {
  const lined = new Map(); rows.filter(r => String(r.Cycle) === cyc && r.Neighborhood).forEach(r => lined.set(r.POPID, r.Neighborhood));
  const by = L.find(o => o.POPID !== first.id && /^Active$/i.test(String(o.Status || '')) && o.Neighborhood === 'Rockridge' && lined.get(o.POPID) === 'Rockridge');
  if (by) {
    rows.push({ Timestamp: 'SYNTH-SEEN-1', POPID: by.POPID, Name: nm(by), EventTag: 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:sawFamous|nh:Rockridge|neighborhood:Rockridge|seen:' + first.id,
      EventText: 'saw ' + first.n + ' out in the neighborhood last night', Neighborhood: 'Rockridge', Cycle: cyc, PlaceId: '', WithPopId: '' });
    console.log('SYNTHETIC row SYNTH-SEEN-1:', by.POPID, nm(by), 'Rockridge, saw', first.n, 'out in the neighborhood');
  }
}
// --edges <archive.jsonl>: the edge cases through the real build, each a SYNTHETIC row (Timestamp SYNTH-SEEN-<n>):
//   2 someone who left the ledger this cycle (archive ExitCycle = the week, with lines this week) seen at Eight Treasures
//   3 that same person as a sighter of Dax Monroe        4 seen:POP-99999 (on no record)        5 a self-sighting
//   6 a ledger citizen with no lines this week seen (no page)   7 a sighter on no street (no neighborhood on the row,
//     a ledger home that is not one of the page's streets, no other lines this week)
const ei = process.argv.indexOf('--edges');
if (ei > 0 && first) {
  const A = fs.readFileSync(process.argv[ei + 1], 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  const lined = new Map(); rows.filter(r => String(r.Cycle) === cyc).forEach(r => lined.set(r.POPID, (lined.get(r.POPID) || 0) + 1));
  const ledgerIds = new Set(L.map(o => o.POPID));
  const gone = A.find(o => String(o.ExitCycle).trim() === cyc && !ledgerIds.has(o.POPID) && lined.get(o.POPID) && rows.some(r => r.POPID === o.POPID && String(r.Cycle) === cyc && r.Neighborhood));
  const goneHood = gone && rows.find(r => r.POPID === gone.POPID && String(r.Cycle) === cyc && r.Neighborhood).Neighborhood;
  const streets = new Set(rows.filter(r => String(r.Cycle) === cyc && r.Neighborhood).map(r => r.Neighborhood));
  const nolines = L.find(o => /^Active$/i.test(String(o.Status || '')) && !lined.get(o.POPID) && streets.has(String(o.Neighborhood || '')));
  const offStreet = L.find(o => /^Active$/i.test(String(o.Status || '')) && !lined.get(o.POPID) && o.Neighborhood && !streets.has(String(o.Neighborhood)));
  const dax = rows.find(r => String(r.Cycle) === cyc && /\|seen:/.test(r.EventTag) && !/Desmond/.test(r.EventText));
  const daxId = dax && /seen:(POP-\d+)/.exec(dax.EventTag)[1], daxName = dax && /^saw (.+?) at /.exec(dax.EventText)[1];
  const T = (by, hood, sid, words, n, extra = {}) => Object.assign({ Timestamp: 'SYNTH-SEEN-' + n, POPID: by.POPID, Name: nm(by), EventTag: 'PrevEvening-Outabout-Up-S|source:prevEvening|evening:sawFamous|nh:' + hood + (extra.biz ? '|biz:' + extra.biz + '|place:' + extra.biz : '') + '|neighborhood:' + hood + '|seen:' + sid, EventText: words, Neighborhood: hood, Cycle: cyc, PlaceId: extra.biz || '', WithPopId: '' }, extra.row || {});
  const herrin = L.find(o => o.POPID === 'POP-00494'), tamus = L.find(o => o.POPID === 'POP-00676'), abebe = L.find(o => o.POPID === 'POP-00933'), morton = L.find(o => o.POPID === first.id);
  const add = (r, what) => { rows.push(r); console.log('SYNTHETIC ' + r.Timestamp + ' (' + what + '):', r.POPID, r.Name, '|', r.EventTag.split('|').filter(t => /^(nh|biz|seen):/.test(t)).join(' '), '|', r.EventText); };
  if (gone) add(T(herrin, 'Chinatown', gone.POPID, 'saw ' + nm(gone) + ' at Eight Treasures Dim Sum House last night', 2, { biz: 'BIZ-00204' }), 'seen person left the ledger this cycle: ' + gone.ArchiveReason);
  if (gone && daxId) add(T(gone, goneHood, daxId, 'saw ' + daxName + ' out in the neighborhood last night', 3), 'sighter left the ledger this cycle');
  add(T(tamus, 'Chinatown', 'POP-99999', 'saw SYNTHETIC Nobody out in the neighborhood last night', 4), 'seen id on no record');
  add(T(morton, String(morton.Neighborhood), first.id, 'saw ' + first.n + ' out in the neighborhood last night', 5), 'self-sighting');
  if (nolines) add(T(abebe, 'Chinatown', nolines.POPID, 'saw ' + nm(nolines) + ' out in the neighborhood last night', 6), 'seen person with no lines this week');
  if (offStreet && daxId) add(T(offStreet, String(offStreet.Neighborhood), daxId, 'saw ' + daxName + ' out in the neighborhood last night', 7, { row: { Neighborhood: '' } }), 'sighter on no street (home ' + offStreet.Neighborhood + ')');
}
fs.writeFileSync(f, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log(tagged + ' row(s) tagged; written ' + out);
