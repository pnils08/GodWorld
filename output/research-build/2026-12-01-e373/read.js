// engine.373 bench read-back. Bench only (SANDBOX 1004 sheet); read-only.
//   node read.js snap <label>        → snap-<label>.json (ledger money + life lines, Casino_Ledger, Dial_Moves by cycle)
//   node read.js compare <a> <b>     → what differs between two snaps
//   node read.js lines <label>       → every casino line written at the snap's cycle, by tag
require('/root/GodWorld/lib/env');
const B = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA';
if (process.env.GODWORLD_SHEET_ID === B) throw new Error('env already bench?');
process.env.GODWORLD_SHEET_ID = B;
const fs = require('fs'), path = require('path');
const S = require('/root/GodWorld/lib/sheets');
const D = __dirname;
const [cmd, a, b] = process.argv.slice(2);

async function snap(label) {
  const cfg = await S.getSheetData('World_Config');
  const cycle = Number((cfg.find(r => r[0] === 'cycleCount') || [])[1]);
  const sl = await S.getRawSheetData('Simulation_Ledger');
  const h = sl[0], ix = n => h.indexOf(n);
  const ledger = {};
  for (const r of sl.slice(1)) {
    const p = String(r[ix('POPID')] || '').trim().toUpperCase();
    if (!p) continue;
    const life = String(r[ix('LifeHistory')] || '').split('\n').filter(Boolean);
    ledger[p] = { nw: r[ix('NetWorth')], debt: r[ix('DebtLevel')], dial: r[ix('DialState')], lifeN: life.length, life: life.slice(-12) };
  }
  const casino = await S.getRawSheetData('Casino_Ledger');
  let dm = null;
  try {
    const d = await S.getRawSheetData('Dial_Moves');
    const ic = d[0].indexOf('Cycle');
    dm = {};
    for (const r of d.slice(1)) { const c = r[ic]; dm[c] = (dm[c] || 0) + 1; }
  } catch (e) { dm = { error: e.message }; }
  const out = { label, cycle, ledger, casino, dialMoves: dm };
  fs.writeFileSync(path.join(D, 'snap-' + label + '.json'), JSON.stringify(out));
  console.log('snap ' + label + ': cycle ' + cycle + ', ' + Object.keys(ledger).length + ' citizens, ' + (casino.length - 1) + ' casino rows');
}

const load = l => JSON.parse(fs.readFileSync(path.join(D, 'snap-' + l + '.json'), 'utf8'));
const stampOf = c => 'Y' + (Math.floor((c - 1) / 52) + 1) + 'C' + (((c - 1) % 52) + 1);

function compare(la, lb) {
  const A = load(la), Bs = load(lb);
  const diff = { cycle: [A.cycle, Bs.cycle], money: [], dials: [], lifeOther: [], casinoLines: 0 };
  for (const p of Object.keys(A.ledger)) {
    const x = A.ledger[p], y = Bs.ledger[p];
    if (!y) { diff.lifeOther.push(p + ' missing in ' + lb); continue; }
    if (String(x.nw) !== String(y.nw) || String(x.debt) !== String(y.debt)) diff.money.push(p + ' nw ' + x.nw + '→' + y.nw + ' debt ' + x.debt + '→' + y.debt);
    if (String(x.dial) !== String(y.dial)) diff.dials.push(p);
    const st = stampOf(A.cycle) + ' — ';
    const nx = x.life.filter(l => l.startsWith(st) && !/\[(Casino|Setback)/.test(l));
    const ny = y.life.filter(l => l.startsWith(st) && !/\[(Casino|Setback)/.test(l));
    if (JSON.stringify(nx) !== JSON.stringify(ny)) diff.lifeOther.push(p);
  }
  // casino slips: who placed, what stake, by the rng — the market may differ by design
  const slips = (C, cyc) => C.casino.slice(1).filter(r => Number(r[1]) === cyc).map(r => r[3] + ' ' + r[9]).sort();
  diff.slipsSamePeopleStakes = JSON.stringify(slips(A, A.cycle)) === JSON.stringify(slips(Bs, Bs.cycle));
  diff.slipsA = slips(A, A.cycle).length; diff.slipsB = slips(Bs, Bs.cycle).length;
  diff.dialMovesThisCycle = [A.dialMoves && A.dialMoves[A.cycle], Bs.dialMoves && Bs.dialMoves[Bs.cycle]];
  console.log(JSON.stringify({ cycle: diff.cycle, moneyDiffs: diff.money.length, dialDiffs: diff.dials.length, nonCasinoLifeDiffs: diff.lifeOther.length,
    slipsSamePeopleStakes: diff.slipsSamePeopleStakes, slips: [diff.slipsA, diff.slipsB], dialMovesThisCycle: diff.dialMovesThisCycle }, null, 1));
  if (diff.money.length) console.log('money:\n  ' + diff.money.slice(0, 20).join('\n  '));
  if (diff.dials.length) console.log('dials: ' + diff.dials.slice(0, 30).join(' '));
  if (diff.lifeOther.length) console.log('other life lines differ: ' + diff.lifeOther.slice(0, 30).join(' '));
}

function lines(l) {
  const A = load(l), st = stampOf(A.cycle) + ' — ', by = {};
  for (const p of Object.keys(A.ledger)) {
    for (const x of A.ledger[p].life) {
      if (!x.startsWith(st)) continue;
      const m = /^\S+ — \[([^\]]+)\]/.exec(x);
      if (!m || !/^(Casino|Setback)/.test(m[1])) continue;
      (by[m[1]] = by[m[1]] || []).push(p + ' | ' + x);
    }
  }
  for (const k of Object.keys(by).sort()) { console.log('== ' + k + ' (' + by[k].length + ')'); by[k].slice(0, 6).forEach(x => console.log('  ' + x)); }
  const c = A.casino, h = c[0];
  const st2 = {};
  for (const r of c.slice(1)) if (Number(r[h.indexOf('CycleSettled')]) === A.cycle) st2[r[h.indexOf('Status')]] = (st2[r[h.indexOf('Status')]] || 0) + 1;
  const placed = {};
  for (const r of c.slice(1)) if (Number(r[h.indexOf('CyclePlaced')]) === A.cycle) placed[r[h.indexOf('MarketId')]] = (placed[r[h.indexOf('MarketId')]] || 0) + 1;
  console.log('settled this cycle by status ' + JSON.stringify(st2) + '; placed by market ' + JSON.stringify(placed));
}

(async () => {
  if (cmd === 'snap') await snap(a);
  else if (cmd === 'compare') compare(a, b);
  else if (cmd === 'lines') lines(a);
  else throw new Error('usage');
})().catch(e => { console.error(e.message); process.exit(1); });
