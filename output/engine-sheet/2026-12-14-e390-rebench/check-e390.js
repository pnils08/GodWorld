// engine.390 bench readback (local snaps only; read-only). usage: node check-e390.js <prevLabel> <label> <cycle>
// Snaps: ./snaps/<label>/{Simulation_Ledger,Engine_Errors,Engine_Run_Log,LifeHistory_Log,Story_Seed_Deck,Story_Hook_Deck,Citizen_Archive}.json
const fs = require('fs'), path = require('path');
const W = new Function(fs.readFileSync('/root/GodWorld-e390/utilities/workLines.js', 'utf8') + ';return { isWorkLifeLine_, isWorkplaceLine_, workLineFits_, worksAtAll_, employerClassOf_ };')();
const [prevL, lab, cycS] = process.argv.slice(2); const N = Number(cycS); if (!prevL || !lab || !N) throw new Error('usage');
const S = path.join(__dirname, 'snaps');
const GZ_ = (l, t) => JSON.parse(require('zlib').gunzipSync(require('fs').readFileSync('/tmp/claude-0/-root-GodWorld/383ed0ca-66e9-46a8-9faa-74c20d407c6e/scratchpad/e390rb/snaps/' + l + '/' + t.replace(/[^A-Za-z0-9_.-]/g, '_') + '.json.gz'))); // 2026-12-14 re-bench copy: reads snap.js's gz snapshots
const ld = (l, t) => { try { return GZ_(l, t); } catch (e) { return null; } };
const objs = v => { if (!v || !v.length) return []; const h = v[0].map(x => String(x).trim()); return v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))); };
const s = v => String(v == null ? '' : v).trim();
const num = v => { const n = Number(String(v).replace(/^C/, '')); return isFinite(n) ? n : null; };
const simYear = c => 2040 + (Math.ceil(c / 52) - 1);
const prevR = objs(ld(prevL, 'Simulation_Ledger')), nowR = objs(ld(lab, 'Simulation_Ledger'));
const prev = Object.fromEntries(prevR.map(r => [s(r.POPID), r])), now = Object.fromEntries(nowR.map(r => [s(r.POPID), r]));
const arch = Object.fromEntries(objs(ld(lab, 'Citizen_Archive')).map(r => [s(r.POPID), r]));
const log = objs(ld(lab, 'LifeHistory_Log')).filter(r => num(r.Cycle) === N);
const out = { label: lab, cycle: N };
// Engine_Errors
const eeP = (ld(prevL, 'Engine_Errors') || []).length - 1, eeN = (ld(lab, 'Engine_Errors') || []).length - 1;
out.engineErrors = { before: eeP, after: eeN, newRows: (ld(lab, 'Engine_Errors') || []).slice(1 + eeP).map(r => r.map(x => String(x).slice(0, 200))) };
// Engine_Run_Log lines
const erl = ld(lab, 'Engine_Run_Log') || [];
const rl = erl.slice(1).filter(r => num(String(r[0]).replace(/^~/, '')) === N);
out.runLog = { rowsThisCycle: rl.length, lines: [].concat(...rl.map(r => (r.join('|').match(/engine\.(390|369)[^{"\\]*(\{[^}]*\})?/g) || []).map(x => x.slice(0, 400)))) };
out.runLogHead = erl[0];
// Layoffs
const lay = log.filter(r => s(r.EventTag).split('|')[0] === 'Career-Layoff');
out.layoffs = lay.map(r => { const p = s(r.POPID), a = prev[p], b = now[p], ar = arch[p]; const bb = b || ar;
  if (!a) return { pop: p, note: 'not on prev ledger' }; if (!bb) return { pop: p, note: 'gone from ledger and archive' };
  const lastPay = Number(a.Income) || 0;
  const exp = { Status: s(a.Status).toLowerCase() === 'active' ? 'Unemployed' : '(kept ' + s(a.Status) + ')', LastPay: lastPay, Income: Math.round(lastPay * 0.4), Former: s(a.EmployerBizId), Since: N };
  const got = { Status: s(bb.Status), LastPay: bb.LastPay, Income: bb.Income, Former: s(bb.FormerEmployerBizId), Since: bb.UnemployedSinceCycle, Employer: s(bb.EmployerBizId), where: b ? 'ledger' : 'archive' };
  const ok = (exp.Status.startsWith('(kept') ? s(bb.Status) === s(a.Status) : s(bb.Status) === 'Unemployed') && Number(bb.LastPay) === exp.LastPay && Number(bb.Income) === exp.Income && exp.Former === got.Former && Number(bb.UnemployedSinceCycle) === N && !got.Employer;
  return { pop: p, ok, prevStatus: s(a.Status), prevEmployer: s(a.EmployerBizId), prevIncome: a.Income, exp, got, text: s(r.EventText).slice(0, 80) }; });
// New ledger rows and 18th-birthday settles
const yrNow = simYear(N), yrPrev = simYear(N - 1);
const age = (r, y) => { const by = Number(r.BirthYear) || 0; return by > 0 ? y - by : null; };
out.newRows = nowR.filter(r => !prev[s(r.POPID)] && s(r.POPID)).map(r => ({ pop: s(r.POPID), age: age(r, yrNow), role: s(r.RoleType), emp: s(r.EmployerBizId), status: s(r.Status), income: r.Income, lastPay: r.LastPay, since: r.UnemployedSinceCycle, tags: s(r.SkillTags), clock: s(r.ClockMode) }));
out.newAdultsNoEmployer = out.newRows.filter(x => x.age != null && x.age >= 18 && !x.emp);
out.settledToAdult = nowR.filter(r => prev[s(r.POPID)] && age(prev[s(r.POPID)], yrPrev) < 18 && age(r, yrNow) >= 18).map(r => ({ pop: s(r.POPID), age: age(r, yrNow), role: s(r.RoleType), emp: s(r.EmployerBizId), status: s(r.Status), income: r.Income, since: r.UnemployedSinceCycle }));
// Status transitions
const trans = {}; Object.keys(now).forEach(p => { const a = prev[p]; if (!a) return; const k = s(a.Status) + '->' + s(now[p].Status); if (s(a.Status) !== s(now[p].Status)) trans[k] = (trans[k] || 0) + 1; });
out.statusTransitions = trans;
// Hires: Unemployed before, employer now
out.hires = nowR.filter(r => { const a = prev[s(r.POPID)]; return a && s(a.Status).toLowerCase() === 'unemployed' && s(r.EmployerBizId); }).map(r => { const a = prev[s(r.POPID)];
  return { pop: s(r.POPID), status: s(r.Status), emp: s(r.EmployerBizId), role: s(r.RoleType), prevRole: s(a.RoleType), tags: s(r.SkillTags), income: r.Income, lastPayPrev: a.LastPay, prevIncome: a.Income, since: r.UnemployedSinceCycle, lastPayNow: r.LastPay, sinceWas: a.UnemployedSinceCycle, former: s(r.FormerEmployerBizId) }; });
out.stillUnemployed = nowR.filter(r => { const a = prev[s(r.POPID)]; return a && s(a.Status).toLowerCase() === 'unemployed' && s(r.Status).toLowerCase() === 'unemployed'; })
  .map(r => ({ pop: s(r.POPID), incomePrev: prev[s(r.POPID)].Income, incomeNow: r.Income, same: Number(prev[s(r.POPID)].Income) === Number(r.Income), since: r.UnemployedSinceCycle }));
out.countsNow = { Unemployed: nowR.filter(r => s(r.Status).toLowerCase() === 'unemployed').length, Retired: nowR.filter(r => s(r.Status).toLowerCase() === 'retired').length, sinceMarked: nowR.filter(r => Number(r.UnemployedSinceCycle) > 0).length, lastPayMarked: nowR.filter(r => Number(r.LastPay) > 0).length };
// Work lines on rows Unemployed at the fire: (A) Unemployed or care/custody-with-marker on prev; (B) marked since==N at post (catch-up / layoff at this fire)
const unA = new Set(prevR.filter(r => s(r.Status).toLowerCase() === 'unemployed' || Number(r.UnemployedSinceCycle) > 0).map(r => s(r.POPID)));
const unB = new Set(nowR.filter(r => Number(r.UnemployedSinceCycle) === N).map(r => s(r.POPID)));
out.workLines = { unemployedAtFire: unA.size, unemployedStartedThisFire: unB.size, scanned: 0, hits: [], bond: [] };
log.forEach(r => { const p = s(r.POPID); const inA = unA.has(p), inB = unB.has(p); if (!inA && !inB) return; out.workLines.scanned++;
  const t = s(r.EventText), tag = s(r.EventTag).split('|')[0]; const wl = W.isWorkLifeLine_(t), wp = W.isWorkplaceLine_(t); if (!wl && !wp) return;
  const rec = { pop: p, set: inA ? 'unemployed-before' : 'started-at-fire', tag, kind: wl ? 'worklife' : 'workplace', t: t.slice(0, 120), nowStatus: s((now[p] || {}).Status), nowEmp: s((now[p] || {}).EmployerBizId) };
  (tag === 'Bond' ? out.workLines.bond : out.workLines.hits).push(rec); });
// Log lines for the Unemployed (tags histogram)
const hist = {}; log.forEach(r => { const p = s(r.POPID); if (unA.has(p) || unB.has(p)) { const tg = s(r.EventTag).split('|')[0]; hist[tg] = (hist[tg] || 0) + 1; } }); out.unemployedLogTags = hist;
const tagCount = t => log.filter(r => s(r.EventTag).split('|')[0] === t).length;
out.logTags = { Unemployed: tagCount('Unemployed'), Retired: tagCount('Retired'), 'Benefit-Ended': tagCount('Benefit-Ended'), 'Career-Layoff': lay.length, 'Retirement': tagCount('Retirement') };
// Decks
const deck = t => objs(ld(lab, t)).filter(r => num(r.Cycle) === N); const hit = (rows, re) => rows.filter(r => re.test(Object.values(r).join(' '))).length;
const sd = deck('Story_Seed_Deck'), hd = deck('Story_Hook_Deck');
out.decks = { seedRows: sd.length, hookRows: hd.length, seed: { stillLooking: hit(sd, /Still looking for steady work/), retiredFrom: hit(sd, /Retired from /) }, hook: { stillLooking: hit(hd, /Still looking for steady work/), retiredFrom: hit(hd, /Retired from /) } };
const f = path.join(__dirname, 'reads', lab + '-c' + N + '.json'); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(out, null, 1));
const brief = Object.assign({}, out, { layoffs: out.layoffs.length + ' (see file) ok=' + out.layoffs.filter(x => x.ok).length, newRows: out.newRows.length, hires: out.hires.length, stillUnemployed: out.stillUnemployed.length, workLines: { unemployedAtFire: unA.size, started: unB.size, scanned: out.workLines.scanned, hits: out.workLines.hits.length, bond: out.workLines.bond.length } });
console.log(JSON.stringify(brief, null, 1)); out.workLines.hits.forEach(h => console.log('WORKLINE-HIT', JSON.stringify(h)));
out.layoffs.filter(x => !x.ok).forEach(x => console.log('LAYOFF-MISMATCH', JSON.stringify(x)));
