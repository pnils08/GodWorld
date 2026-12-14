require('/root/GodWorld/lib/env');
const fs=require('fs');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const {moves}=require('./moves.json');
const state={};
for(const f of ['a','b','c','d','e']){ fs.readFileSync('nm_'+f+'.jsonl','utf8').trim().split('\n').forEach(l=>{const o=JSON.parse(l); const c=+o.Cycle; (state[c]=state[c]||{})[o.Neighborhood]={inc:+o.MedianIncome,rent:+o.MedianRent,traj:String(o.NeighborhoodTrajectory).toLowerCase(),press:+o.HousingPressure||0}; }); }
console.log('hood state on file for cycles:',Object.keys(state).join(', '));
(async()=>{
  const sl = await getSheetData('Simulation_Ledger'); const sh=sl[0]; const si=k=>sh.indexOf(k);
  const byPop={}, hhInc={}; sl.slice(1).forEach(r=>{byPop[r[si('POPID')]]=r; const hh=r[si('HouseholdId')]; if(hh) hhInc[hh]=(hhInc[hh]||0)+(+r[si('Income')]||0);});
  const parts=(inc,hd)=>{const b=hd.rent/(inc/12);return {rent:Math.max(0,4-Math.abs(b-0.30)*20),growth:hd.traj==='growth'?1.5:hd.traj==='decay'?-2:0,demand:-hd.press/4,level:Math.max(0,3-Math.abs(inc-hd.inc)/25000)}};
  const tot=p=>p.rent+p.growth+p.demand+p.level;
  const seen={}; const tab={}; const stay=[]; const tab2={}; const wk={}; const wk0={}; let units=0, onlyOwn=0, noState=0, below=0; const ex=[];
  moves.forEach(m=>{ const st=state[m.c]; if(!st){noState++;return;} const r=byPop[m.pop]; if(!r)return; const hh=r[si('HouseholdId')]||m.pop; const k=m.c+'|'+m.from+'|'+m.to+'|'+m.text; if(seen[k+hh])return; seen[k+hh]=1;
    const inc=hhInc[hh]||(+r[si('Income')]||0); if(!(inc>0))return; const a=parts(inc,st[m.from]), b=parts(inc,st[m.to]); const margin=tot(b)-tot(a);
    const gains=['growth','demand','rent','level'].map(x=>[x,b[x]-a[x]]).sort((x,y)=>y[1]-x[1]); const why=gains[0][0]; const dir=st[m.to].inc>st[m.from].inc?'up':'down';
    units++; const key=dir+'.'+why; tab[key]=(tab[key]||0)+1;
    const ownPen=-a.demand; const marginNoOwn=margin-ownPen;
    if(margin<1.5) below++; wk0[m.c]=(wk0[m.c]||0)+1; if(marginNoOwn>=1.5){ const b2=Object.assign({},b), a2=Object.assign({},a,{demand:0}); const g2=["growth","demand","rent","level"].map(x=>[x,b2[x]-a2[x]]).sort((x,y)=>y[1]-x[1]); tab2[dir+"."+g2[0][0]]=(tab2[dir+"."+g2[0][0]]||0)+1; wk[m.c]=(wk[m.c]||0)+1; stay.push(`C${m.c} ${(r[si("First")]+" "+r[si("Last")]).padEnd(20)} ${m.from}(${st[m.from].traj[0]}${st[m.from].press})→${m.to}(${st[m.to].traj[0]}${st[m.to].press}) ${dir} — ${g2[0][0]} margin ${marginNoOwn.toFixed(2)} [${m.tag.replace("Relocation-","")}]`);}
    if(margin>=1.5 && marginNoOwn<1.5){onlyOwn++; ex.push(`C${m.c} ${(r[si('First')]+' '+r[si('Last')]).padEnd(18)} ${m.from}(${st[m.from].traj[0]}${st[m.from].press})→${m.to}(${st[m.to].traj[0]}${st[m.to].press}) margin ${margin.toFixed(2)}, without own-hood number ${marginNoOwn.toFixed(2)}`);}
  });
  console.log('moves with no hood state on file (people):',noState,'| households scored:',units,'| margin under 1.5 on today\'s income (not reproducible):',below);
  console.log('why x direction:',JSON.stringify(tab));
  console.log("AFTER: still move",stay.length,"| by week",JSON.stringify(wk),"| why x dir",JSON.stringify(tab2)); stay.forEach(x=>console.log("  "+x)); console.log("before by week",JSON.stringify(wk0));
})().catch(e=>{console.error(e.stack);process.exit(1)});
