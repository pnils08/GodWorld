// G-EC54 read-only: every quoted title the suites pass to roleSectorCategory_ / roleFieldOf_ / jobReferencePay_, read under the
// engine as is and under F2 (role text stops at the hint table). Lists the ones whose answer flips — the suite lines F2 must re-pin.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const { engine } = require('./harness');
const TAIL = "return (typeof sectorCategory_ === 'function') ? sectorCategory_(t, true) : null;";
const base = engine(), f2 = engine(null, { 'phase05-citizens/generationalWealthEngine.js': s => s.replace(TAIL, 'return null;') });
const files = cp.execSync("grep -rlE \"roleSectorCategory_|roleFieldOf_|jobReferencePay_\" /root/GodWorld/scripts /root/GodWorld/phase05-citizens --include=*.test.js").toString().trim().split('\n');
const lits = new Set();
for (const f of files) { const s = fs.readFileSync(f, 'utf8'); const re = /(?:roleSectorCategory_|roleFieldOf_|jobReferencePay_)\(\s*'([^']+)'/g; let m; while ((m = re.exec(s))) lits.add(path.basename(f) + '\t' + m[1]); }
let flips = 0;
for (const l of lits) { const [f, t] = l.split('\t'); const a = base.roleSectorCategory_(t), b = f2.roleSectorCategory_(t), fa = base.roleFieldOf_(t), fb = f2.roleFieldOf_(t);
  if (a !== b || fa !== fb) { flips++; console.log('FLIP', f, '|', t, '| roleSectorCategory_', a, '→', b, '| roleFieldOf_', fa, '→', fb); } }
console.log('literals', lits.size, 'flips', flips, '| files', files.length);
console.log('POP-00698 Elder Care Coordinator:', base.roleFieldOf_('Elder Care Coordinator'), '| catalog?', !!base.jobPayTable_().byRole['elder care coordinator']);
