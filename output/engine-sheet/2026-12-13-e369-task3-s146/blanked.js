// engine.369 Task 3 s113 re-bench check 7b (local snaps only): work-life / workplace lines (the engine.380 rule's own regexes, utilities/workLines.js)
// landing on a row whose employer the Task 3 pass blanked at C121. usage: node blanked.js <cycle> <ledgerLabel>
const fs = require('fs'), path = require('path');
const W = new Function(fs.readFileSync('/root/GodWorld/utilities/workLines.js', 'utf8') + ';return { isWorkLifeLine_, isWorkplaceLine_, workLineFits_, worksAtAll_, employerClassOf_ };')();
const N = Number(process.argv[2]), lab = process.argv[3], S = path.join(__dirname, 'snaps');
const ld = (l, t) => JSON.parse(fs.readFileSync(path.join(S, l, t + '.json'), 'utf8'));
const objs = v => { const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim();
const pre = objs(ld('post120', 'Simulation_Ledger')), now = objs(ld(lab, 'Simulation_Ledger'));
const by = Object.fromEntries(now.map(r => [s(r.POPID), r]));
// pass-blanked = was Retired with an employer key at post120, and (at the end of C121) employer blank + FormerEmployerBizId set
const blanked = new Set(pre.filter(r => s(r.Status).toLowerCase() === 'retired' && s(r.EmployerBizId) && by[s(r.POPID)] && !s(by[s(r.POPID)].EmployerBizId) && s(by[s(r.POPID)].FormerEmployerBizId)).map(r => s(r.POPID)));
const G = objs(ld(lab, 'LifeHistory_Log')).filter(r => Number(String(r.Cycle).replace(/^C/, '')) === N);
let wl = 0, wp = 0; const hits = [];
G.forEach(r => { const p = s(r.POPID); if (!blanked.has(p)) return; const t = s(r.EventText), tag = s(r.EventTag).split('|')[0];
  const a = W.isWorkLifeLine_(t), b = W.isWorkplaceLine_(t); if (!a && !b) return; if (a) wl++; else wp++; hits.push({ p, tag, kind: a ? 'worklife' : 'workplace', emp: s(by[p].EmployerBizId), former: s(by[p].FormerEmployerBizId), fits: a ? W.workLineFits_(by[p].EmployerBizId, by[p].RoleType, by[p].Status, null) : W.worksAtAll_(by[p].EmployerBizId, by[p].RoleType, by[p].Status, null), t: t.slice(0, 110) }); });
console.log(JSON.stringify({ cycle: N, ledger: lab, blankedRows: blanked.size, logRowsOnBlanked: G.filter(r => blanked.has(s(r.POPID))).length, workLifeLines: wl, workplaceLines: wp }));
hits.forEach(h => console.log('HIT', JSON.stringify(h)));
