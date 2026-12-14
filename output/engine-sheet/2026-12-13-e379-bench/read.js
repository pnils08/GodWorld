// engine.379 bench read (local, read-only, from the two post snapshots). PASS rule:
//  a (PROD 145): Mesa's two rows still on the queue, waiting (C120); 0 life lines under POP-00081 at C120.
//  b (candidate): no Mesa row on the queue; exactly two C120 lines under POP-00081, the notes' own words; no Carmen Mesa on
//  the ledger; his archive row equal to a's; Leo Valdez minted in both arms with the same hood and income; Engine_Errors equal.
const { load } = require('./tabdiff.js');
const T = (l, t) => load(l, t + '.json.gz');
const obj = (v) => { const h = v[0].map(String); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
let fail = 0; const chk = (n, c, d) => { if (!c) fail++; console.log((c ? 'ok   ' : 'FAIL ') + n + (d !== undefined ? ' — ' + d : '')); };
const R = {};
for (const arm of ['a', 'b']) {
  const q = obj(T(arm + '-post', 'Advancement_Intake1')).filter(r => /mesa/i.test(r.Last));
  const log = obj(T(arm + '-post', 'LifeHistory_Log')).filter(r => String(r.POPID) === 'POP-00081' && Number(r.Cycle) === 120);
  const sl = obj(T(arm + '-post', 'Simulation_Ledger'));
  const mesa = sl.filter(r => /^carmen$/i.test(r.First) && /^mesa$/i.test(r.Last));
  const leo = sl.filter(r => r.First === 'Leo' && r.Last === 'Valdez');
  const arch = T(arm + '-post', 'Citizen_Archive').filter(r => r[0] === 'POP-00081');
  const ee = T(arm + '-post', 'Engine_Errors').length - 1;
  const queue = obj(T(arm + '-post', 'Advancement_Intake1')).filter(r => String(r.First || '').trim() || String(r.Last || '').trim()).length;
  R[arm] = { q, log, mesa, leo, arch: JSON.stringify(arch), ee, queue };
  console.log(arm + ': queue rows left ' + queue + '; Mesa queue rows ' + q.length + (q[0] ? ' [' + q.map(x => x.IntakeStatus).join(' | ') + ']' : '') + '; POP-00081 C120 lines ' + log.length + '; Leo ' + leo.map(l => l.POPID + ' ' + l.Neighborhood + ' ' + l.Income + ' T' + l.Tier).join(',') + '; Engine_Errors ' + ee);
  log.forEach(l => console.log('   ' + JSON.stringify([l.POPID, l.Name, l.EventTag, l.EventText, l.Cycle])));
}
chk('a: both Mesa rows still wait at C120', R.a.q.length === 2 && R.a.q.every(x => /waiting — needs BirthYear, Neighborhood, RoleType \(C120\)/.test(x.IntakeStatus)));
chk('a: no line under POP-00081', R.a.log.length === 0);
chk('b: no Mesa row left on the queue', R.b.q.length === 0);
chk('b: two lines under POP-00081, the notes\' own words', R.b.log.length === 2 && R.b.log.every(l => l.EventTag === 'Advancement' && /^Media usage C117 \((mentioned|quoted)\): a Bay Tribune sports desk piece, C116$/.test(l.EventText)));
chk('b: no Carmen Mesa minted (either arm)', R.a.mesa.length === 0 && R.b.mesa.length === 0);
chk('b: his archive row equals a\'s', R.a.arch === R.b.arch && R.b.arch.length > 10);
chk('Leo Valdez minted in both arms, same hood and income', R.a.leo.length === 1 && R.b.leo.length === 1 && R.a.leo[0].Neighborhood === R.b.leo[0].Neighborhood && Number(R.b.leo[0].Income) === 28500000 && !!R.b.leo[0].Neighborhood, R.b.leo[0] && (R.b.leo[0].Neighborhood + ' ' + R.b.leo[0].Income));
chk('Engine_Errors equal across arms', R.a.ee === R.b.ee, R.a.ee + '/' + R.b.ee);
chk('queue: b leaves exactly two fewer rows than a', R.a.queue - R.b.queue === 2, R.a.queue + '/' + R.b.queue);
console.log(fail ? 'READ FAIL (' + fail + ')' : 'READ PASS');
process.exit(fail ? 1 : 0);
