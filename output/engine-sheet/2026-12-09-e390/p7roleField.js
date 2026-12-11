require('/root/GodWorld/lib/env');const {getSheetData}=require('/root/GodWorld/lib/sheets');(async()=>{const econ=await getSheetData('Economic_Parameters');const fs=require('fs'),vm=require('vm');const ctx={Logger:{log(){}},console,openSimSpreadsheet_:()=>({getSheetByName:n=>n==='Economic_Parameters'?{getDataRange:()=>({getValues:()=>econ})}:null})};vm.createContext(ctx);
for (const f of ['utilities/citizenDerivation.js','phase05-citizens/runCareerEngine.js','phase05-citizens/educationCareerEngine.js']) vm.runInContext(fs.readFileSync('/root/GodWorld-e390/'+f,'utf8'),ctx,{filename:f});
const d=JSON.parse(fs.readFileSync('/root/GodWorld/output/engine-sheet/2026-12-09-e390/catchupPredict-c119.json'));
const rows=require('fs').readFileSync('/root/GodWorld/output/simulation_ledger_snapshot.jsonl','utf8').trim().split('\n').map(JSON.parse);
const olds=new Set(d.retire65.map(r=>r[0]));
const skip=new Set(['POP-00508','POP-00509','POP-00510','POP-01058','POP-00972']);
const sel=rows.filter(r=>String(r.ClockMode).trim().toUpperCase()==='ENGINE'&&String(r.Status).trim().toLowerCase()==='active'&&String(r.RoleType).trim()&&String(r.RoleType).trim().toLowerCase()!=='student'&&!String(r.EmployerBizId).trim()&&2042-Number(r.BirthYear)>=18&&!skip.has(r.POPID)&&!olds.has(r.POPID));
const out={};for(const r of sel){const f=ctx.roleFieldOf_(r.RoleType);const k=r.RoleType+' -> '+(f||('NULL, settle: '+ctx.settleSkillTag_(r.RoleType)));out[k]=(out[k]||0)+1;}
console.log(sel.length);for(const k of Object.keys(out).sort())console.log(out[k],k);
})();
