// Stage-104 bench readback: reads snaps/pre and snaps/post (both bench, read-only snapshots) and prints the per-stage evidence.
//   node output/engine-sheet/2026-12-08-stage104-bench/check.js
const fs = require('fs'), path = require('path');
const D = '/root/GodWorld/output/engine-sheet/2026-12-08-stage104-bench/snaps/';
const rd = (lab, t) => { const f = D + lab + '/' + t + '.json'; return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f)) : null; };
const obj = rows => { if (!rows) return []; const h = rows[0]; return rows.slice(1).map((r, i) => { const o = { _row: i + 2 }; h.forEach((k, j) => { o[k] = r[j] === undefined ? '' : r[j]; }); return o; }); };
const CYC = 120;
const STAMP = 'Y' + (Math.floor((CYC - 1) / 52) + 1) + 'C' + (((CYC - 1) % 52) + 1);
const out = [];
const say = s => { out.push(s); console.log(s); };

const slPre = obj(rd('pre', 'Simulation_Ledger')), slPost = obj(rd('post', 'Simulation_Ledger'));
const pre = {}; slPre.forEach(r => { pre[r.POPID] = r; });
const post = {}; slPost.forEach(r => { post[r.POPID] = r; });
const lh = obj(rd('post', 'LifeHistory_Log')).filter(r => Number(r.Cycle) === CYC);
const lhPreCount = obj(rd('pre', 'LifeHistory_Log')).filter(r => Number(r.Cycle) === CYC).length;
say(`== general: LifeHistory_Log C${CYC} rows ${lh.length} (pre-fire C${CYC} rows ${lhPreCount}); ledger rows pre ${slPre.length} post ${slPost.length}; stamp ${STAMP}`);
const stPre = {}, stPost = {}; slPre.forEach(r => { stPre[r.Status] = (stPre[r.Status] || 0) + 1; }); slPost.forEach(r => { stPost[r.Status] = (stPost[r.Status] || 0) + 1; });
say(`   Status counts pre ${JSON.stringify(stPre)} post ${JSON.stringify(stPost)}`);
const ee0 = rd('pre', 'Engine_Errors'), ee1 = rd('post', 'Engine_Errors');
const k = r => JSON.stringify(r);
const eeSet = new Set((ee0 || []).slice(1).map(k));
const eeNew = (ee1 || []).slice(1).filter(r => !eeSet.has(k(r)));
say(`   Engine_Errors pre ${(ee0 || []).length - 1} post ${(ee1 || []).length - 1}; new ${eeNew.length}`);
eeNew.forEach(r => say('   NEW EE: ' + JSON.stringify(r)));

// ---------- stage 104 / engine.377 ----------
say('\n== stage 104 / engine.377 retirement');
const tags = {}; lh.forEach(r => { const t = String(r.EventTag).split('|')[0]; if (/retire/i.test(r.EventTag) || /retire/i.test(r.EventText)) tags[t] = (tags[t] || 0) + 1; });
say(`   C${CYC} life rows whose tag or text says retire, by tag: ${JSON.stringify(tags)}`);
const ret = lh.filter(r => String(r.EventTag).trim() === 'Retirement');
say(`   generational [Retirement] rows (EventTag === "Retirement"): ${ret.length}`);
ret.forEach(r => {
  const a = pre[r.POPID] || {}, b = post[r.POPID] || {};
  say(`   ${r.POPID} ${r.Name} | pre Status "${a.Status}" Tier ${a.Tier} Income ${a.Income} | post Status "${b.Status}" Income ${b.Income} RoleType "${b.RoleType}" Employer ${b.EmployerBizId} | ${(b.Status === 'Retired') ? 'OK Retired' : 'FAIL not Retired'}${String(a.Status).toLowerCase() === 'retired' ? ' | FAIL was already Retired' : ''}${(Number(b.Tier) >= 3 && Number(b.Income) === 0) ? ' | T3-4 Income 0 (known gap)' : ''}`);
  say(`      text: ${String(r.EventText).slice(0, 160)}`);
});
// any [Retirement] line on the ledger LifeHistory cell stamped this cycle
const cellRet = slPost.filter(r => String(r.LifeHistory).split('\n').some(l => l.indexOf(STAMP + ' ') === 0 && l.indexOf('[Retirement]') >= 0));
say(`   ledger LifeHistory cells with a ${STAMP} [Retirement] line: ${cellRet.length} ${cellRet.map(r => r.POPID + ':' + r.Status).join(', ')}`);
// already-Retired re-roll
const preRetired = new Set(slPre.filter(r => String(r.Status).toLowerCase() === 'retired').map(r => r.POPID));
const reroll = lh.filter(r => String(r.EventTag).split('|')[0].trim() === 'Retirement' && preRetired.has(r.POPID)); // generational [Retirement] only — the occupation tag 'Retired' on ordinary lines is not a roll
say(`   pre-fire Retired rows ${preRetired.size}; C${CYC} retirement-tagged rows on any of them: ${reroll.length}${reroll.length ? ' FAIL ' + reroll.map(r => r.POPID + ' ' + r.EventTag).join('; ') : ''}`);
// status flips into Retired with / without a line
const flips = slPost.filter(r => String(r.Status) === 'Retired' && pre[r.POPID] && String(pre[r.POPID].Status) !== 'Retired');
say(`   rows flipped to Retired this fire: ${flips.length} ${flips.map(r => r.POPID + ' (pre ' + pre[r.POPID].Status + ', Tier ' + r.Tier + ', Income ' + pre[r.POPID].Income + ' -> ' + r.Income + ', line ' + (ret.some(x => x.POPID === r.POPID) ? 'yes' : 'NO') + ')').join('; ')}`);
const t34zero = flips.filter(r => Number(r.Tier) >= 3 && Number(r.Income) === 0 && Number(pre[r.POPID].Income) > 0);
say(`   newly Retired Tier 3-4 whose Income went to 0: ${t34zero.length} ${t34zero.map(r => r.POPID).join(', ')}`);
// all status changes for context
const chg = slPost.filter(r => pre[r.POPID] && String(pre[r.POPID].Status) !== String(r.Status));
say(`   all Status changes: ${chg.length} ${chg.map(r => r.POPID + ' ' + pre[r.POPID].Status + '->' + r.Status).join('; ')}`);
// judicial
const jl = obj(rd('post', 'Judicial_Ledger'));
const jh = (rd('post', 'Judicial_Ledger') || [[]])[0];
const jNew = jl.filter(r => Object.keys(r).some(c => /cycle/i.test(c) && Number(r[c]) === CYC) );
say(`   Judicial_Ledger header: ${JSON.stringify(jh)}`);
const retiredNow = new Set(flips.map(r => r.POPID).concat(ret.map(r => r.POPID)));
const jRet = jl.filter(r => retiredNow.has(r.POPID || r.PopId || r.POPId));
say(`   Judicial_Ledger rows touching C${CYC}: ${jNew.length}; rows for a citizen retired this fire: ${jRet.length} ${jRet.map(r => JSON.stringify(r)).join(' ')}`);
const jRetPrior = jl.filter(r => String(r.PriorStatus).toLowerCase() === 'retired');
say(`   Judicial_Ledger rows with PriorStatus Retired (any cycle): ${jRetPrior.length}`);

// ---------- stage 103 / engine.370 ----------
say('\n== stage 103 / engine.370 owner pay');
const shawA = pre['POP-01259'] || {}, shawB = post['POP-01259'] || {};
say(`   POP-01259 ${shawB.First} ${shawB.Last}: Income ${shawA.Income} -> ${shawB.Income}; Status ${shawB.Status}; Tier ${shawB.Tier}`);
const shawLines = String(shawB.LifeHistory || '').split('\n').filter(l => l.indexOf(STAMP + ' ') === 0);
say(`   POP-01259 ${STAMP} lines: ${shawLines.length}`); shawLines.forEach(l => say('      ' + l));
const sbz = obj(rd('post', 'Business_Ledger')).filter(b => /speedyburger/i.test(b.Name));
sbz.forEach(b => say(`   ${b.BIZ_ID} ${b.Name}: Annual_Revenue ${b.Annual_Revenue} Employee_Count ${b.Employee_Count} Avg_Salary ${b.Avg_Salary} Key_Personnel "${String(b.Key_Personnel).slice(0, 80)}"`));
// every owner-pay line this cycle: one per owner?
let ownerLines = 0, multi = 0, dupOwners = [];
slPost.forEach(r => {
  const ls = String(r.LifeHistory || '').split('\n').filter(l => l.indexOf(STAMP + ' ') === 0 && /\[Business-(Drive-Up|Composure-Down)-L\]/.test(l) && /paid (its|their) owner/.test(l));
  ownerLines += ls.length; if (ls.length > 1) dupOwners.push(r.POPID + ' x' + ls.length);
  if (ls.some(l => /paid their owner/.test(l))) multi++;
});
say(`   owner-pay lines ${STAMP} across the ledger: ${ownerLines}; owners with a multi-business line: ${multi}; owners with more than one owner-pay line: ${dupOwners.length} ${dupOwners.join(', ')}`);

// ---------- stage 102 ----------
say('\n== stage 102 / engine.362 Cultural_Ledger');
const clPre = obj(rd('pre', 'Cultural_Ledger')), clPost = obj(rd('post', 'Cultural_Ledger'));
const clh = (rd('post', 'Cultural_Ledger') || [[]])[0];
say(`   header has LastSeenHoliday: ${clh.includes('LastSeenHoliday')}, CalendarContext: ${clh.includes('CalendarContext')}; rows pre ${clPre.length} post ${clPost.length}`);
const clPreBy = {}; clPre.forEach(r => { clPreBy[r['CUL-ID']] = r; });
const seen = clPost.filter(r => Number(r.LastSeenCycle) === CYC);
say(`   rows with LastSeenCycle ${CYC}: ${seen.length} (new ${seen.filter(r => !clPreBy[r['CUL-ID']]).length}, refreshed ${seen.filter(r => clPreBy[r['CUL-ID']]).length})`);
seen.forEach(r => { const a = clPreBy[r['CUL-ID']]; say(`   ${r['CUL-ID']} ${String(r.Name).slice(0, 28)} | ${a ? 'pre H/HP/SS "' + a.Holiday + '"/"' + a.HolidayPriority + '"/"' + a.SportsSeason + '" LastSeen ' + a.LastSeenCycle : 'NEW'} -> post "${r.Holiday}"/"${r.HolidayPriority}"/"${r.SportsSeason}"${String(r.HolidayPriority) === 'none' ? ' FAIL HolidayPriority none' : ''}${String(r.SportsSeason) === '' ? ' WARN SportsSeason blank' : ''}`); });
const ssVals = [...new Set(seen.map(r => String(r.SportsSeason)))];
say(`   SportsSeason values written this fire: ${JSON.stringify(ssVals)}; any row anywhere with HolidayPriority "none": ${clPost.filter(r => String(r.HolidayPriority) === 'none').length}`);
const wc = obj(rd('post', 'World_Config'));
const wv = n => (wc.find(r => r[Object.keys(r)[1]] === n) || {});
say(`   World_Config sportsSeason-like keys: ${JSON.stringify(wc.filter(r => /season|holiday/i.test(String(Object.values(r)[1]))).map(r => [Object.values(r)[1], Object.values(r)[2]]))}`);

say('\n== stage 102 / engine.322 Initiative_Tracker stage moves');
const itPre = {}; obj(rd('pre', 'Initiative_Tracker')).forEach(r => { itPre[r.InitiativeID] = r; });
const itPost = obj(rd('post', 'Initiative_Tracker'));
const moves = itPost.filter(r => itPre[r.InitiativeID] && String(itPre[r.InitiativeID].Stage) !== String(r.Stage));
say(`   rows whose Stage changed: ${moves.length}`);
moves.forEach(r => { const a = itPre[r.InitiativeID]; say(`   ${r.InitiativeID} Stage "${a.Stage}" -> "${r.Stage}" (LastStageChangeCycle ${r.LastStageChangeCycle}) | NextScheduledAction pre "${String(a.NextScheduledAction).slice(0, 60)}" / ${a.NextActionCycle} -> post "${String(r.NextScheduledAction).slice(0, 60)}" / "${r.NextActionCycle}" ${(String(r.NextScheduledAction) === '' && String(r.NextActionCycle) === '') ? 'OK blank' : 'FAIL not blank'}`); });
const nsa = itPost.filter(r => itPre[r.InitiativeID] && (String(itPre[r.InitiativeID].NextScheduledAction) !== String(r.NextScheduledAction) || String(itPre[r.InitiativeID].NextActionCycle) !== String(r.NextActionCycle)));
say(`   rows whose NextScheduledAction/NextActionCycle changed: ${nsa.length} ${nsa.map(r => r.InitiativeID).join(', ')}`);

say('\n== stage 102 / engine.214 8b venue shut by chaos');
const shutLines = lh.filter(r => /temporarily shut pending an inspection/.test(r.EventText));
say(`   C${CYC} "temporarily shut pending an inspection" lines: ${shutLines.length}`);
const bizByName = {}; obj(rd('post', 'Business_Ledger')).forEach(b => { bizByName[String(b.Name).trim()] = b.BIZ_ID; });
const shutIds = new Set();
shutLines.forEach(r => { const m = /heard (.+?) was temporarily shut/.exec(r.EventText); const nm = m ? m[1].trim() : ''; const id = bizByName[nm] || r.PlaceId || ''; if (id) shutIds.add(id); say(`   ${r.POPID} "${String(r.EventText).slice(0, 120)}" PlaceId ${r.PlaceId} -> shut ${id || '?'}`); });
const visits = lh.filter(r => shutIds.has(String(r.PlaceId)) && !/temporarily shut|small fire|had a fire|went dark/.test(r.EventText));
say(`   shut spots ${JSON.stringify([...shutIds])}; other C${CYC} life rows placed at a shut spot: ${visits.length}`);
visits.slice(0, 12).forEach(r => say(`      ${r.POPID} [${r.EventTag}] ${String(r.EventText).slice(0, 120)} @${r.PlaceId}`));
const placed = lh.filter(r => /^BIZ-/.test(String(r.PlaceId))).length;
say(`   C${CYC} life rows with a BIZ- PlaceId: ${placed}`);

say('\n== stage 102 / engine.354 role tags');
const wk = ((CYC - 1) % 52) + 1;
say(`   C${CYC} is week ${wk} of the sim year — the kept-job pay at 18 runs only in week 1: ${wk === 1 ? 'exercised' : 'NOT EXERCISED by construction'}`);
const keyChg = slPost.filter(r => pre[r.POPID] && String(pre[r.POPID].EconomicProfileKey) !== String(r.EconomicProfileKey));
say(`   EconomicProfileKey changes: ${keyChg.length}`);
keyChg.forEach(r => say(`   ${r.POPID} age ${2041 - Number(r.BirthYear)}? RoleType "${pre[r.POPID].RoleType}" -> "${r.RoleType}" | key "${pre[r.POPID].EconomicProfileKey}" -> "${r.EconomicProfileKey}" | Income ${pre[r.POPID].Income} -> ${r.Income}`));
const newRows = slPost.filter(r => !pre[r.POPID]);
say(`   new ledger rows: ${newRows.length} ${newRows.slice(0, 10).map(r => r.POPID + ' "' + r.RoleType + '" key "' + r.EconomicProfileKey + '"').join('; ')}`);
const blankTagJob = slPost.filter(r => String(r.EconomicProfileKey).trim() === '' && /^BIZ-/.test(String(r.EmployerBizId)) && String(r.RoleType).trim() && pre[r.POPID] && String(pre[r.POPID].EconomicProfileKey).trim() !== '');
say(`   rows that lost a tag while holding a BIZ- job: ${blankTagJob.length}`);

fs.writeFileSync('/root/GodWorld/output/engine-sheet/2026-12-08-stage104-bench/check.out', out.join('\n') + '\n');
