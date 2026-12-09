// engine.369 Cut 1 bench readback: reads snaps/pre and snaps/post (bench, read-only snapshots) and, for item 6, last
// night's stage-104 snaps (../2026-12-08-stage104-bench/snaps). Prints the per-item evidence. No sheet access.
//   node output/engine-sheet/2026-12-08-e369-cut1-bench/check.js
const fs = require('fs');
const D = '/root/GodWorld/output/engine-sheet/2026-12-08-e369-cut1-bench/snaps/';
const N = '/root/GodWorld/output/engine-sheet/2026-12-08-stage104-bench/snaps/';
const rd = (dir, lab, t) => { const f = dir + lab + '/' + t + '.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; };
const obj = rows => { if (!rows) return []; const h = rows[0]; return rows.slice(1).map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => { o[k] = r[j] === undefined ? '' : r[j]; }); return o; }); };
const CYC = 120;
const say = s => console.log(s);
const low = v => String(v || '').trim().toLowerCase();
const nm = r => (String(r.First || '') + ' ' + String(r.Last || '')).trim();

const slPre = obj(rd(D, 'pre', 'Simulation_Ledger')), slPost = obj(rd(D, 'post', 'Simulation_Ledger'));
const pre = {}, post = {}; slPre.forEach(r => { pre[r.POPID] = r; }); slPost.forEach(r => { post[r.POPID] = r; });
const retPre = slPre.filter(r => low(r.Status) === 'retired');
const retIds = new Set(retPre.map(r => r.POPID));
const actIds = new Set(slPre.filter(r => low(r.Status) === 'active').map(r => r.POPID));

// 1. Engine_Errors
const ee0 = rd(D, 'pre', 'Engine_Errors'), ee1 = rd(D, 'post', 'Engine_Errors');
const eeSet = new Set((ee0 || []).slice(1).map(r => JSON.stringify(r)));
const eeNew = (ee1 || []).slice(1).filter(r => !eeSet.has(JSON.stringify(r)));
say(`== 1. Engine_Errors pre ${(ee0 || []).length - 1} post ${(ee1 || []).length - 1}; new ${eeNew.length}`);
eeNew.forEach(r => say('   NEW EE: ' + JSON.stringify(r)));
const wc = r => { const m = {}; (r || []).forEach(x => { m[x[0]] = x[1]; }); return m; };
const w0 = wc(rd(D, 'pre', 'World_Config')), w1 = wc(rd(D, 'post', 'World_Config'));
say(`   cycleCount ${w0.cycleCount} -> ${w1.cycleCount}; ledger rows pre ${slPre.length} post ${slPost.length}`);

// 2. CareerMobility on pre-Retired rows
const mob = rows => { const c = {}; rows.forEach(r => { c[r.CareerMobility] = (c[r.CareerMobility] || 0) + 1; }); return JSON.stringify(c); };
const diff2 = retPre.filter(r => !post[r.POPID] || String(post[r.POPID].CareerMobility) !== String(r.CareerMobility));
say(`\n== 2. pre-Retired rows ${retPre.length}; CareerMobility pre ${mob(retPre)} post ${mob(retPre.map(r => post[r.POPID]).filter(Boolean))}; differing ${diff2.length}`);
diff2.forEach(r => say(`   DIFF ${r.POPID} ${nm(r)} ${r.CareerMobility} -> ${post[r.POPID] ? post[r.POPID].CareerMobility : '(row gone)'}`));
const stillRet = retPre.filter(r => post[r.POPID] && low(post[r.POPID].Status) === 'retired').length;
say(`   of them still Retired post: ${stillRet}; BIZ- EmployerBizId holders among them: ${retPre.filter(r => /^BIZ-/.test(String(r.EmployerBizId).trim())).length}`);
const newRet = slPost.filter(r => low(r.Status) === 'retired' && pre[r.POPID] && low(pre[r.POPID].Status) !== 'retired');
say(`   newly Retired this fire: ${newRet.length}`);
newRet.forEach(r => say(`   NEW RETIRED ${r.POPID} ${nm(r)} Status ${pre[r.POPID].Status} -> ${r.Status}; CareerMobility ${pre[r.POPID].CareerMobility} -> ${r.CareerMobility}; Employer ${pre[r.POPID].EmployerBizId} -> ${r.EmployerBizId}`));
// mobility moves across the whole ledger (the pass still runs for everyone else)
const mobMoves = slPost.filter(r => pre[r.POPID] && String(pre[r.POPID].CareerMobility) !== String(r.CareerMobility));
const mm = {}; mobMoves.forEach(r => { const k = pre[r.POPID].CareerMobility + '->' + r.CareerMobility; mm[k] = (mm[k] || 0) + 1; });
say(`   CareerMobility changes ledger-wide: ${mobMoves.length} ${JSON.stringify(mm)}`);

// 3. Story hooks
const sh0 = obj(rd(D, 'pre', 'Story_Hook_Deck')), sh1 = obj(rd(D, 'post', 'Story_Hook_Deck'));
const hooks = sh1.filter(r => Number(r.Cycle) === CYC);
const ht = {}; hooks.forEach(r => { ht[r.HookType] = (ht[r.HookType] || 0) + 1; });
const cs = hooks.filter(r => r.HookType === 'CAREER_STAGNATION');
const retNames = retPre.map(nm).filter(Boolean);
const csRet = cs.filter(r => retNames.some(n => String(r.HookText).startsWith(n + ' ')));
say(`\n== 3. Story_Hook_Deck rows pre ${sh0.length} post ${sh1.length}; C${CYC} rows ${hooks.length} ${JSON.stringify(ht)}`);
say(`   CAREER_STAGNATION at C${CYC}: ${cs.length}; naming a pre-Retired citizen: ${csRet.length}`);
cs.forEach(r => { const who = slPre.filter(x => String(r.HookText).startsWith(nm(x) + ' ')); say(`   HOOK "${r.HookText}" -> ${who.map(x => x.POPID + ' ' + x.Status + ' ' + x.EmployerBizId).join('; ') || '(no ledger name match)'}`); });

// 4. Life lines
const lhAll = obj(rd(D, 'post', 'LifeHistory_Log'));
const lh = lhAll.filter(r => Number(r.Cycle) === CYC);
const cw = x => x.filter(r => /overheard coworkers/i.test(r.EventText));
const lhRet = lh.filter(r => retIds.has(r.POPID)), lhAct = lh.filter(r => actIds.has(r.POPID));
say(`\n== 4. LifeHistory_Log C${CYC} lines ${lh.length}; on pre-Retired ${lhRet.length}; on pre-Active ${lhAct.length}`);
say(`   "overheard coworkers": pre-Retired ${cw(lhRet).length}; pre-Active ${cw(lhAct).length}; any row ${cw(lh).length}`);
cw(lhRet).forEach(r => say('   RETIRED COWORKER LINE ' + JSON.stringify([r.POPID, r.Name, r.EventText])));
const prevEve = lh.filter(r => /source:prevEvening/.test(r.EventTag));
const pe = {}; prevEve.forEach(r => { const t = String(r.EventTag).split('|').find(x => /^evening:/.test(x)) || '?'; pe[t] = (pe[t] || 0) + 1; });
say(`   C${CYC} prevEvening lines ${prevEve.length} by evening tag ${JSON.stringify(pe)}`);
say(`   prevEvening lines on pre-Retired ${prevEve.filter(r => retIds.has(r.POPID)).length}: ${JSON.stringify(prevEve.filter(r => retIds.has(r.POPID)).map(r => r.EventText))}`);

// last night's run, same pre-Retired set (by last night's pre)
const nPre = obj(rd(N, 'pre', 'Simulation_Ledger')), nPost = obj(rd(N, 'post', 'Simulation_Ledger'));
const nRet = new Set(nPre.filter(r => low(r.Status) === 'retired').map(r => r.POPID));
const nAct = new Set(nPre.filter(r => low(r.Status) === 'active').map(r => r.POPID));
const nLh = obj(rd(N, 'post', 'LifeHistory_Log')).filter(r => Number(r.Cycle) === CYC);
say(`   last night (stage 104): C${CYC} lines ${nLh.length}; on pre-Retired ${nLh.filter(r => nRet.has(r.POPID)).length}; coworkers pre-Retired ${cw(nLh.filter(r => nRet.has(r.POPID))).length} pre-Active ${cw(nLh.filter(r => nAct.has(r.POPID))).length}`);
const nPe = nLh.filter(r => /source:prevEvening/.test(r.EventTag));
const npe = {}; nPe.forEach(r => { const t = String(r.EventTag).split('|').find(x => /^evening:/.test(x)) || '?'; npe[t] = (npe[t] || 0) + 1; });
say(`   last night C${CYC} prevEvening lines ${nPe.length} by evening tag ${JSON.stringify(npe)}`);
say(`   same pre-Retired set both nights: ${nRet.size === retIds.size && [...nRet].every(x => retIds.has(x))}`);

// 5. Transit_Metrics (commute stats are Logger-only; this is the downstream tab that reads S.commuteInbound)
const tm = obj(rd(D, 'post', 'Transit_Metrics')).filter(r => Number(r.Cycle) === CYC);
say(`\n== 5. Transit_Metrics C${CYC} rows ${tm.length}`);
tm.slice(0, 40).forEach(r => say('   ' + JSON.stringify([r.Station, r.RidershipVolume, r.OnTimePerformance, r.TrafficIndex, r.Corridor, String(r.Factors).slice(0, 80)])));

// 6. Random-stream side by side (not a controlled comparison)
const counts = (P, Q, L) => {
  const p = {}; P.forEach(r => { p[r.POPID] = r; });
  const st = Q.filter(r => p[r.POPID] && String(p[r.POPID].Status) !== String(r.Status));
  const t = L.map(r => String(r.EventText));
  return { statusChanges: st.length, statusDetail: st.map(r => r.POPID + ':' + p[r.POPID].Status + '->' + r.Status).join(' '),
    retirement: L.filter(r => String(r.EventTag).split('|')[0] === 'Retirement' || /\[Retirement\]/.test(r.EventText)).length,
    promotion: L.filter(r => String(r.EventTag).split('|')[0] === 'Promotion' || /\[Promotion\]/.test(r.EventText)).length,
    lifeEventPromotionTags: L.filter(r => /^LifeEvent-Promotion/.test(String(r.EventTag))).length,
    layoffLines: L.filter(r => /\blaid off\b|\blayoffs?\b|\[Layoff\]/i.test(r.EventText)).map(r => r.POPID + ' ' + String(r.EventText).slice(0, 70)),
    layoff: t.filter(x => /\blaid off\b|\blayoffs?\b|\[Layoff\]/i.test(x)).length, settlement: t.filter(x => /settlement/i.test(x)).length,
    lines: L.length, newRows: Q.length - P.length };
};
say(`\n== 6. NOT A CONTROLLED COMPARISON`);
say('   this fire (stage 104 + Cut 1): ' + JSON.stringify(counts(slPre, slPost, lh)));
say('   last night (stage 104):        ' + JSON.stringify(counts(nPre, nPost, nLh)));
