require('/root/GodWorld/lib/env'); const s=require('/root/GodWorld/lib/sheets');
const d=require('/root/GodWorld/output/research-build/2026-12-14-hardship-out/ecl-before.json');
const TEXT='translated a landlord dispute into three sentences the whole room could rally behind';
(async()=>{
  const x=d.rows.find(r=>r.text===TEXT); console.log('backup row',x.row,'Active was',JSON.stringify(x.active));
  const v=await s.getSheetData('Event_Content_Ledger'); const h=v[0].map(String); const iT=h.indexOf('Text'), iA=h.indexOf('Active');
  const r=v[x.row-1]; if(String(r[iT])!==TEXT) throw new Error('row moved — stop'); console.log('live now',r[iA]);
  if(!process.argv.includes('--apply')) return console.log('dry');
  await s.updateRange('Event_Content_Ledger!'+String.fromCharCode(65+iA)+x.row,[[x.active]]);
  const b=await s.getSheetData('Event_Content_Ledger');
  const same=b.length===v.length&&b.every((q,i)=>i===x.row-1||JSON.stringify(q)===JSON.stringify(v[i]));
  console.log('READ BACK Active =',b[x.row-1][iA],'| text ok',b[x.row-1][iT]===TEXT,'| every other row unchanged',same);
})().catch(e=>{console.error('ERR',e.message);process.exit(1)});
