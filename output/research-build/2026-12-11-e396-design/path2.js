const fs=require('fs');const R='/root/GodWorld/';
const jl=f=>fs.readFileSync(R+f,'utf8').split('\n').filter(Boolean).map(l=>JSON.parse(l));
const sl=jl('output/simulation_ledger_snapshot.jsonl'), hh=jl('output/beats/Household_Ledger.jsonl'), nm=jl('output/beats/Neighborhood_Map.jsonl');
const Y=2042; const by={}; sl.forEach(r=>by[r.POPID]=r);const hById={};hh.forEach(h=>hById[h.HouseholdId]=h);
const num=v=>{const n=Number(String(v||'').replace(/[$,\s]/g,''));return isFinite(n)?n:0};
const med=a=>{a=a.slice().sort((x,y)=>x-y);if(!a.length)return 0;const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
const rent={};nm.forEach(r=>rent[r.Neighborhood]=num(r.MedianRent));const cm=med(Object.values(rent));
const dead=r=>['deceased','inactive','traded'].includes(String(r.Status||'active').toLowerCase());
function hhNW(h){let m=[];try{m=JSON.parse(h.Members||'[]')}catch(e){}let nw=0,ad=0;m.forEach(id=>{const r=by[id];if(!r||dead(r))return;const b=num(r.BirthYear);if(b>1900&&Y-b<18)return;ad++;nw+=Math.max(0,num(r.NetWorth))});return{nw,ad}}
const hoodNW={};hh.forEach(h=>{if(String(h.Status).toLowerCase()!=='active')return;const x=hhNW(h);if(!x.ad)return;(hoodNW[h.Neighborhood]=hoodNW[h.Neighborhood]||[]).push(x.nw)});
const kids=sl.filter(r=>!dead(r)&&num(r.BirthYear)>1900&&Y-num(r.BirthYear)<18&&Y-num(r.BirthYear)>=5&&r.ClockMode!=='GAME');
console.log('kids 5-17 non-GAME',kids.length,'hoods',new Set(kids.map(k=>k.Neighborhood)).size);
const fam={};let odd=[];
kids.forEach(k=>{const h=hById[k.HouseholdId];if(!h){odd.push(k.POPID+' no household row '+k.HouseholdId);return}
 let m=[];try{m=JSON.parse(h.Members||'[]')}catch(e){} if(!m.includes(k.POPID))odd.push(k.POPID+' not in Members of '+h.HouseholdId);
 if(h.Neighborhood!==k.Neighborhood)odd.push(k.POPID+' hood '+k.Neighborhood+' vs household '+h.Neighborhood);
 if(String(h.Status).toLowerCase()!=='active')odd.push(k.POPID+' household '+h.Status);
 (fam[h.HouseholdId]=fam[h.HouseholdId]||{h,kids:[]}).kids.push(k)});
console.log('odd:',odd.join('; ')||'none');
const F=Object.values(fam).map(f=>{const x=hhNW(f.h);const hood=f.h.Neighborhood;const line=med(hoodNW[hood]||[]);return{id:f.h.HouseholdId,hood,n:f.kids.length,nw:x.nw,ad:x.ad,line,over:x.nw>line,ratio:rent[hood]/cm,inc:num(f.h.HouseholdIncome),hoodN:(hoodNW[hood]||[]).length}});
console.log('families',F.length,'over',F.filter(f=>f.over).length,'kids over',F.filter(f=>f.over).reduce((s,f)=>s+f.n,0),'no adults',F.filter(f=>!f.ad).length);
console.log('over-line families in hoods with <20 households:',F.filter(f=>f.over&&f.hoodN<20).map(f=>f.hood+'('+f.hoodN+')').join(', '));
for(const per of [10000,20000,40000]){let flap=0,borrow=0,tot=0;F.filter(f=>f.over).forEach(f=>{const bill=Math.round(per*f.ratio*f.n);tot+=bill;if(f.nw-bill<=f.line)flap++;if(f.nw<bill)borrow++});
 console.log('private per child $'+per+' at a median hood: total billed $'+tot+', families under the line after paying '+flap+', could not cover '+borrow)}
F.filter(f=>f.over).sort((a,b)=>a.nw/a.line-b.nw/b.line).slice(0,6).forEach(f=>console.log('closest over:',f.hood,Math.round(f.nw),'line',Math.round(f.line),'income',f.inc,'kids',f.n));
// 18-28 adults for Task 5
const ya=sl.filter(r=>!dead(r)&&r.ClockMode!=='GAME'&&String(r.Status).toLowerCase()==='active'&&Y-num(r.BirthYear)>=18&&Y-num(r.BirthYear)<=28);
const c={};ya.forEach(r=>{const k=r.EducationLevel||'(blank)';c[k]=(c[k]||0)+1});console.log('active non-GAME 18-28:',ya.length,JSON.stringify(c));
console.log('with [Graduation] line:',ya.filter(r=>/\[Graduation\]/.test(r.LifeHistory||'')).length);
const t=sl.filter(r=>!dead(r)&&r.ClockMode!=='GAME'&&[16,17].includes(Y-num(r.BirthYear)));console.log('turning 18 within two years:',t.length, t.map(r=>r.POPID+':'+(Y-num(r.BirthYear))).join(' '));
