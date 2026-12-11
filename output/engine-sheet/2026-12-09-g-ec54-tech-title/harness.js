// G-EC54 read-only harness: the four engine files the real engine loads for pay, in one vm context, with the
// live Economic_Parameters snapshot. Exposes the engine sandbox plus a path tracer. Writes nothing.
const fs = require('fs'), path = require('path'), vm = require('vm');
const SNAP = path.join(__dirname, 'snap');
const load = t => JSON.parse(fs.readFileSync(path.join(SNAP, t + '.json')));
function engine(tree, patch) {
  const econ = load('Economic_Parameters');
  const sb = { Logger: { log() {} }, console, openSimSpreadsheet_: () => ({ getSheetByName: n => n === 'Economic_Parameters' ? { getDataRange: () => ({ getValues: () => econ }) } : null }) };
  vm.createContext(sb);
  for (const f of ['utilities/citizenDerivation.js', 'phase05-citizens/runCareerEngine.js', 'phase05-citizens/educationCareerEngine.js', 'phase05-citizens/generationalWealthEngine.js']) {
    let src = fs.readFileSync(path.join(tree || '/root/GodWorld', f), 'utf8');
    if (patch && patch[f]) src = patch[f](src);
    vm.runInContext(src, sb, { filename: f });
  }
  return sb;
}
// sectorCategory_'s rules, read off the function's own source (one rule per `if (/re/.test(s)) return 'Cat'` line).
function sectorRules(sb) {
  const src = sb.sectorCategory_.toString(), out = [];
  const re = /if \(\/(.+?)\/\.test\(s\)\) return '([^']+)'/g; let m;
  while ((m = re.exec(src))) out.push({ re: new RegExp(m[1]), cat: m[2], src: m[1] });
  return out;
}
// Which rule places a title, step by step, exactly as jobReferencePay_ → roleFieldOf_ → roleSectorCategory_ → sectorCategory_.
function trace(sb, rules, roleText, skillTags) {
  const t = String(roleText || '').trim();
  const pay = sb.jobPayTable_();
  if (!t) return { step: 'blank' };
  if (pay.byRole[t.toLowerCase()]) return { step: 'catalog', cat: pay.byRole[t.toLowerCase()].cat };
  const H = sb.ROLE_SECTOR_HINTS_;
  let cat; let step; let hit = null;
  for (let i = 0; i < H.length; i++) { const m = t.match(H[i][0]); if (m) { cat = H[i][1]; step = 'hint#' + i; hit = m[0]; break; } }
  if (step === undefined) {
    if (/sports|stadium|franchise|athletic/i.test(t)) { cat = null; step = 'sportsword'; }
    else {
      const lc = t.toLowerCase();
      for (let k = 0; k < rules.length; k++) { const m = lc.match(rules[k].re); if (m) { cat = rules[k].cat; step = 'sector#' + k; hit = m[0]; break; } }
      if (step === undefined) { cat = null; step = 'none'; }
      if (sb.sectorCategory_(t, true) !== cat) throw new Error('replica mismatch on ' + t + ': ' + sb.sectorCategory_(t, true) + ' vs ' + cat);
    }
  }
  const field = sb.roleFieldOf_(t);
  let finalCat = field || sb.roleSectorCategory_(t), via = step;
  if (!finalCat) {
    for (const tg of String(skillTags || '').split('|').map(x => x.trim())) if (tg && pay.byCat[tg]) { finalCat = tg; via = step + '→skilltag'; break; }
  }
  return { step, via, hit, cat: finalCat || null, ruleCat: cat };
}
module.exports = { engine, sectorRules, trace, load };
