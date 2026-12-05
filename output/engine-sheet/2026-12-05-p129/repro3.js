// pipeline.129 Tasks 1-3: each fault on the old code (HEAD), gone on the new (working tree). Offline except one
// live read of Undocked_Feed (already saved to feed.json by parity.js) — no sheet writes, no flights.
require('/root/GodWorld/lib/env');
const fs = require('fs'), path = require('path'), os = require('os');
const SP = __dirname;
const OLDS = require(path.join(SP, 'old-undockedStandings.js'));
const NEWS = require('/root/GodWorld/scripts/undockedStandings.js');
const B = require('/root/GodWorld/scripts/undockedMissionBrief');
let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
(async () => {
  console.log('');
  console.log('\n== Task 3: board vs engine (live Undocked_Feed, K 120)');
  const feed = JSON.parse(fs.readFileSync(path.join(SP, 'feed.json'), 'utf8'));
  const sum = (rows, i) => rows.reduce((a, r) => a + r[i], 0);
  const o = OLDS.compute(feed, { gameFrom: 120, cycle: 118 }), n = NEWS.compute(feed, { gameFrom: 120, cycle: 118 });
  const top = rows => rows[0][2] + ' led ' + rows[0][10] + ' streak ' + rows[0][11];
  ok(sum(o, 10) === 16 && o.some(r => r[9] > 118), 'old @C118: CyclesLed sums 16 (incl. unaired C119), ' + o.filter(r => r[9] > 118).length + ' pilots show LastAired 119; #1 ' + top(o));
  ok(sum(n, 10) === 15 && !n.some(r => r[9] > 118), 'new @C118: CyclesLed sums 15 (aired 15 cycles), no LastAired past 118; #1 ' + top(n));
  ok(Object.keys(n.week).length === 3, 'new: week so far = ' + Object.values(n.week).map(w => w.holder + ' ' + w.nights + 'n ' + w.points + 'pts' + (w.pointsPending ? ' +' + w.pointsPending + ' unread' : '')).join('; '));
  // Tipping night: a pilot scores big on an unaired row. Old board's leader moves mid-week; the engine's does not.
  const h = feed[0], tip = h.map(() => '');
  tip[h.indexOf('TargetCycle')] = 119; tip[h.indexOf('Cycle')] = 118; tip[h.indexOf('POPID')] = 'POP-00151';
  tip[h.indexOf('Holder')] = 'Victor Han'; tip[h.indexOf('EpisodeId')] = 'tip-test'; tip[h.indexOf('PointsDelta')] = 100; tip[h.indexOf('CreditsDelta')] = 0;
  const tipped = feed.concat([tip]);
  const vm = require('vm'); const cx = { Logger: { log: () => {} } }; vm.createContext(cx);
  vm.runInContext(fs.readFileSync('/root/GodWorld/phase02-world-state/loadEventContentLedger.js', 'utf8'), cx);
  const engineLeader = (rows, c) => { const ctx = { summary: { cycle: c }, config: { cycleCount: c, undockedGamePointsFrom: 120 },
    ss: { getSheetByName: () => ({ getDataRange: () => ({ getValues: () => rows }) }) } }; cx.ctx = ctx; vm.runInContext('loadUndockedFeed_(ctx)', cx); return ctx.summary.undockedBoard.leaderPopId; };
  const eng118 = engineLeader(tipped, 118);
  const o2 = OLDS.compute(tipped, { gameFrom: 120, cycle: 118 }), n2 = NEWS.compute(tipped, { gameFrom: 120, cycle: 118 });
  ok(o2[0][1] !== eng118, 'old, mid-week tipping night: board #1 ' + o2[0][2] + ' vs engine ' + eng118 + ' -> two leaders');
  ok(n2[0][1] === eng118, 'new, mid-week tipping night: board #1 ' + n2[0][1] + ' = engine ' + eng118 + '; Han week ' + n2.week['POP-00151'].points + ' pts beside it');
  const eng119 = engineLeader(tipped, 119), n3 = NEWS.compute(tipped, { gameFrom: 120, cycle: 119 });
  ok(n3[0][1] === eng119 && eng119 === 'POP-00151', 'new, after the C119 fire: board #1 ' + n3[0][2] + ' = engine ' + eng119 + ', week empty: ' + (Object.keys(n3.week).length === 0));
  for (const c of [110, 114, 117, 118, 119]) { const nn = NEWS.compute(feed, { gameFrom: 120, cycle: c }); ok(nn[0][1] === engineLeader(feed, c), 'parity @C' + c + ': ' + nn[0][1]); }

  // ---- Readers ----
  console.log('\n== Readers');
  const SR = require('/root/GodWorld/scripts/undockedShowRecord');
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'p129s-'));
  fs.writeFileSync(path.join(root, 'standings.json'), JSON.stringify({ v: 'UNDOCKED-STANDINGS/3', airedThrough: 118,
    week: { 'POP-00151': { Holder: 'Victor Han', TargetCycle: 119, Nights: 2, Points: 5, PointsPending: 1, Credits: 0 } },
    rows: [{ Rank: 1, POPID: 'POP-01188', Holder: 'M', PointsTotal: 49, CreditsTotal: 10, CyclesLed: 2, CurrentStreak: 2 }] }));
  const st = SR.loadStanding('POP-00151', { root });
  const blk = SR.showBlock([{ pop: 'POP-00151', cycle: 118 }], st, 118);
  console.log('  newcomer standing:', JSON.stringify(st)); console.log('  ' + blk.split('\n').slice(-1)[0]);
  ok(st && st.Rank === 0 && /when the week airs: 5 more points so far, the count is not in for one night/.test(blk), 'show record: newcomer gets the week line, no board line');
  const N = require('/root/GodWorld/scripts/buildNiaSlice');
  const wf = N.weekFact(JSON.parse(fs.readFileSync(path.join(root, 'standings.json'))));
  console.log('  nia fact: ' + wf);
  ok(/aired through C118.*until C119 airs: Victor Han 5/.test(wf), 'nia: week fact names the week and the cut');
  ok(N.weekFact({ rows: [] }) === '' && N.weekFact(null) === '', 'nia: old sidecar / none -> no fact');
  console.log('\n' + (fail ? fail + ' FAILED' : 'all pass'));
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
