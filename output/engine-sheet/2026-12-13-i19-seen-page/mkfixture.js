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
fs.writeFileSync(f, rows.map(r => JSON.stringify(r)).join('\n') + '\n');
console.log(tagged + ' row(s) tagged; written ' + out);
