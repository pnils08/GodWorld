// The retirees' one-pool analog: how often a Retired citizen drew a retirement.depth line, C116-C119 (live, read-only).
require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const rows=require(__dirname+'/ecl-live.json');
const ret=new Set(rows.filter(r=>r[1]==='retirement.depth'&&r[8]==='yes').map(r=>String(r[3]).trim()));
(async()=>{
  const L=await getSheetData('Simulation_Ledger');const H=L[0].map(String);const st={};L.slice(1).forEach(r=>st[String(r[H.indexOf('POPID')]).trim()]=String(r[H.indexOf('Status')]).toLowerCase());
  const G=await getSheetData('LifeHistory_Log');const h=G[0].map(String),j=n=>h.indexOf(n);
  for(const c of ['116','117','118','119']){
    const rs=G.slice(1).filter(r=>String(r[j('Cycle')])===c);
    const retPeople=new Set(rs.filter(r=>st[String(r[j('POPID')]).trim()]==='retired').map(r=>String(r[j('POPID')]).trim()));
    const per={};rs.forEach(r=>{const p=String(r[j('POPID')]).trim();if(st[p]!=='retired')return;per[p]=(per[p]||0)+1;});
    const heads=[...ret].map(t=>t.slice(0,25));const hits=rs.filter(r=>heads.some(hh=>String(r[j("EventText")]).includes(hh)));
    const n=Object.keys(per).length,tot=Object.values(per).reduce((a,b)=>a+b,0);
    console.log('C'+c,'retirees with lines',n,'their lines',tot,'(avg '+(tot/n).toFixed(1)+')','retirement.depth draws',hits.length,'(per retiree '+(hits.length/n).toFixed(2)+')');
  }
})();
