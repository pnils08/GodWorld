// Builder 2026-12-08 (pipeline.131 Cut 7): player, coach and front-office titles take one shape — "Position, Team",
// positions spelled out ("Yes, spelled out"); the shape the sports desk's name matcher reads (scripts/sportsSubstrate.js:204,
// :238 — a team name or a baseball position word). "Legend" stays in the title ("Keep 'Legend' in the title";
// phase07-evening-media/buildEveningFamous.js:188 reads it). Players on an outside club: employer UNTRACKED, the club in the
// title ("Untracked + club in title"). Every cell checked against its value as read, one batch, read back. Dry by default.
require('/root/GodWorld/lib/env');
const sheets = require('/root/GodWorld/lib/sheets');
const fs = require('fs'), path = require('path');
const POS = { PG: 'Point Guard', SG: 'Shooting Guard', SF: 'Small Forward', PF: 'Power Forward', C: 'Center', SP: 'Starting Pitcher', RP: 'Relief Pitcher',
  '3B/1B': 'Third Baseman/First Baseman' };
const TEAM = t => String(t).trim().replace(/^The Oaks$/i, 'Oakland Oaks').replace(/^Oakland As$/i, "Oakland A's").replace(/& The Oaks$/i, '& Oakland Oaks');
const pos = p => POS[String(p).trim()] || String(p).trim();
function shape(title) {
  const t = String(title).replace(/\s+/g, ' ').trim();
  let m;
  if ((m = t.match(/^(Oakland Oaks|Oakland A's) - (.+)$/))) return `${pos(m[2])}, ${m[1]}`;          // "Oakland Oaks - Center"
  if ((m = t.match(/^(.+?)\s*\/\s*(The Oaks|Oakland A's|Oakland Oaks)$/))) return `${pos(m[1])}, ${TEAM(m[2])}`; // "PG / The Oaks"
  if ((m = t.match(/^(.+?)\s*,\s*(.+)$/))) {
    let team = TEAM(m[2]);
    team = team.replace(/\s*-\s*Best player in the MLB$/i, '');                                   // to the builder: the bio, not the title
    return `${pos(m[1])}, ${team}`;
  }
  return t;
}
const OUTSIDE = { 'POP-00003': 'Colorado Rockies', 'POP-00124': 'Philadelphia Phillies' }; // still EmployerBizId BIZ-00005 (A's)
(async () => {
  const d = await sheets.getSheetData('Simulation_Ledger'); const h = d[0];
  const c = n => { const i = h.indexOf(n); if (i < 0) throw new Error('no column ' + n); return i; };
  const iPop = c('POPID'), iRole = c('RoleType'), iClock = c('ClockMode'), iEmp = c('EmployerBizId'), iF = c('First'), iL = c('Last');
  const col = i => { let s = '', n = i + 1; while (n) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
  const plan = [];
  d.forEach((r, i) => {
    if (!i || String(r[iClock]).trim().toUpperCase() !== 'GAME') return;
    const pop = String(r[iPop]).trim(), name = `${r[iF]} ${r[iL]}`.trim(), from = r[iRole], to = shape(from);
    if (to !== from) plan.push({ pop, name, row: i + 1, col: iRole, field: 'RoleType', from, to });
    if (OUTSIDE[pop]) {
      if (!String(from).includes(OUTSIDE[pop])) throw new Error(pop + ' title no longer names ' + OUTSIDE[pop]);
      if (String(r[iEmp]).trim() !== 'BIZ-00005') throw new Error(pop + ' employer not as read: ' + r[iEmp]);
      plan.push({ pop, name, row: i + 1, col: iEmp, field: 'EmployerBizId', from: r[iEmp], to: 'UNTRACKED' });
    }
  });
  fs.writeFileSync(path.join(__dirname, 'plan.json'), JSON.stringify(plan, null, 1));
  plan.forEach(p => console.log(`${p.pop} ${p.name.padEnd(20)} ${p.field.padEnd(13)} ${String(p.from).padEnd(52)} -> ${p.to}`));
  console.log('cells', plan.length);
  if (!process.argv.includes('--apply')) return console.log('dry run');
  await sheets.batchUpdate(plan.map(p => ({ range: `Simulation_Ledger!${col(p.col)}${p.row}`, values: [[p.to]] })));
  const b = await sheets.getSheetData('Simulation_Ledger');
  const bad = plan.filter(p => String(b[p.row - 1][iPop]).trim() !== p.pop || b[p.row - 1][p.col] !== p.to);
  console.log('read back', plan.length - bad.length, '/', plan.length, bad.length ? 'MISMATCH ' + JSON.stringify(bad) : 'OK');
})().catch(e => { console.error('STOP:', e.message); process.exit(1); });
