// i21-t2 cut-1 proofs: one Active citizen per pool model (by lib/citizenModel.modelsFor first model), LifeHistory
// preferred, NAMES-INDEX citizens of the freshest edition preferred (the exchange's street interview draws from it).
// Reads the ledger snapshot and an edition file only.
const fs = require('fs'), path = require('path');
const cm = require('/root/GodWorld/.claude/worktrees/agent-a76ded3a3216bdaad/lib/citizenModel');
const pool = cm.loadPool();
const rows = fs.readFileSync('/root/GodWorld/output/simulation_ledger_snapshot.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch (e) { return null; } }).filter(Boolean);
const ed = fs.readdirSync('/root/GodWorld/editions').filter((f) => /^cycle_pulse_edition_(\d+)\.txt$/.test(f)).map((f) => [Number(f.match(/(\d+)/)[1]), f]).sort((a, b) => b[0] - a[0])[0];
const txt = fs.readFileSync(path.join('/root/GodWorld/editions', ed[1]), 'utf8');
const idx = txt.indexOf('NAMES INDEX'); const named = new Set();
for (const line of txt.slice(idx).split('\n')) { const m = line.match(/^(POP-\d{5})\s*\|/); if (m) named.add(m[1]); }
const ok = rows.filter((r) => /^active$/i.test(String(r.Status || '').trim()) && String(r.DialState || '').trim() && String(r.Name || '').trim()
  && String(r.Neighborhood || '').trim() && String(r.LifeHistory || '').length > 300 && String(r.POPID) !== 'POP-00005');
console.log('edition', ed[1], 'named', named.size, 'eligible', ok.length);
for (const m of pool) {
  const mine = ok.filter((r) => cm.modelsFor(r.POPID)[0] === m);
  const inEd = mine.filter((r) => named.has(r.POPID));
  const plain = mine.filter((r) => Number(r.Tier) >= 3 && !named.has(r.POPID) && !/council|mayor|journalist|reporter|editor|columnist|chief|director|commissioner/i.test(String(r.RoleType)));
  const pick = plain[0];
  console.log([m, mine.length + ' citizens', inEd.length + ' in index', pick && pick.POPID, pick && pick.Name, pick && pick.Neighborhood, String(pick && pick.RoleType).replace(/\n/g, ' '), 'second=' + (pick && cm.modelsFor(pick.POPID)[1]), 'alsoInEd=' + inEd.slice(1, 3).map((r) => r.POPID).join(',')].join(' | '));
}
console.log('POP-00005', cm.modelsFor('POP-00005').join(', '));
