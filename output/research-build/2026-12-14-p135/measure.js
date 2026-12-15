require('/root/GodWorld/lib/env');
const sh=require('/root/GodWorld/lib/sheets');
const fs=require('fs');
const {displacementIn,hardshipQuestion}=require('/root/GodWorld/lib/displacementFrame');
const RENTY=/\brent|priced?\b|price us|afford|displac|pushed out|squeez|for-rent|stay put|still (be able to )?stay|landlord|evict/i;
(async()=>{
 const L=await sh.getSheetAsObjects('Simulation_Ledger'); const H=await sh.getSheetAsObjects('Household_Ledger');
 const hh={};H.forEach(h=>{if(String(h.Status).toLowerCase()==='active')hh[h.HouseholdId]=h});
 const rec=p=>{const r=L.find(x=>x.POPID===p);if(!r)return{missing:1};const h=hh[r.HouseholdId];
   const type=h?String(h.HousingType).toLowerCase():'none';const pay=h?Number(h.MonthlyRent):NaN,inc=h?Number(h.HouseholdIncome):NaN;
   const share=(pay>0&&inc>0)?pay*12/inc:null;
   return{hood:r.Neighborhood,type,share:share==null?null:Math.round(share*100),overHalf:(type==='rented'||type==='owned')&&share>0.5,debt:r.DebtLevel,wealth:r.WealthLevel,occ:r.RoleType};};
 // whole pool
 let shown=0,over=0,rent=0,own=0;const sh2=[];
 L.forEach(r=>{const x=rec(r.POPID);if(x.type==='rented'||x.type==='owned'){shown++;x.type==='rented'?rent++:own++;if(x.overHalf)over++;if(x.share!=null)sh2.push(x.share)}});
 sh2.sort((a,b)=>a-b);
 console.log(`POOL: ${L.length} citizens; home line shown ${shown} (rent ${rent}, own ${own}); "over half" ${over}; share median ${sh2[sh2.length>>1]}% p90 ${sh2[Math.floor(sh2.length*.9)]}%`);
 const removed=require('/root/GodWorld/output/research-build/2026-12-14-hardship-out/tension-removed.json');
 const rem=Array.isArray(removed)?removed:Object.entries(removed).flatMap(([p,l])=>(Array.isArray(l)?l:[l]).map(t=>({p,...t})));
 const st=require('/root/GodWorld/logs/citizen-tension-state.json');
 const surv=[];for(const [p,l] of Object.entries(st))for(const t of l)if(RENTY.test(t.q))surv.push({p,...t,surv:1});
 const all=rem.map(t=>({...t,p:t.p||t.pop})).concat(surv);
 // texture tails per cycle/hood
 const tex={};for(let c=103;c<=120;c++){const f=`/root/GodWorld/output/neighborhood_texture_c${c}.md`;if(fs.existsSync(f))tex[c]=fs.readFileSync(f,'utf8');}
 const rows=[];let cOver=0,cRent=0,cOwn=0,cNone=0,cDebt=0,cTex=0;
 for(const t of all){const x=rec(t.p);const tx=tex[t.cy]||'';const hoodTail=x.hood&&new RegExp(x.hood+'[\\s\\S]{0,1500}?(rents? pushed|priced out|rent)','i').test(tx);
  if(x.overHalf)cOver++; if(x.type==='rented')cRent++; else if(x.type==='owned')cOwn++; else cNone++; if(Number(x.debt)>=4)cDebt++; if(hoodTail)cTex++;
  rows.push(`${t.surv?'KEPT':'DEL '} ${t.p} c${t.cy} ${x.type} ${x.share==null?'-':x.share+'%'}${x.overHalf?' OVER-HALF':''} debt${x.debt} wealth${x.wealth} ${x.hood} ${hoodTail?'[texture rent words]':''} | ${String(t.q).slice(0,90)}`);}
 console.log(`AUTHORS: ${all.length} questions (${rem.length} deleted + ${surv.length} kept-in-store matching rent words): rent ${cRent} own ${cOwn} no-home-line ${cNone}; over-half ${cOver}; debt>=4 ${cDebt}; hood texture that cycle had rent words ${cTex}`);
 rows.forEach(r=>console.log(r));
})().catch(e=>console.log('ERR',e.stack));
