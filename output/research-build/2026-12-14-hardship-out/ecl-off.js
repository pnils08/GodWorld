// Switch off 12 hardship rows on the live Event_Content_Ledger (Active = no). Reversible. Plan 2026-12-14 step 1.
require('/root/GodWorld/lib/env'); const s=require('/root/GodWorld/lib/sheets'); const fs=require('fs');
const OUT='/root/GodWorld/output/research-build/2026-12-14-hardship-out';
const TEXTS=[
 'stretched the grocery list across two stores for the better prices',
 'patched a jacket sleeve instead of replacing it and called it fine',
 'split a bill three ways down to the coin and made it work',
 'put half the paycheck toward the past-due notice and breathed easier',
 'calculated the exact total of the groceries before reaching the register to avoid any surprises',
 'ignored the check engine light for another week because rent was due on Tuesday',
 'weighed a weekend trip against the water heater and picked the water heater',
 'moved money between two accounts to cover a bill without anyone noticing',
 'A merchant in {hood} cornered them about rent and thin foot traffic.',
 'Someone in {hood} said they would leave the block if they could afford to, and let that sit.',
 'An unexpected bill emptied the house fund they had been building for {hood}.',
 'translated a landlord dispute into three sentences the whole room could rally behind'];
(async()=>{
  const apply=process.argv.includes('--apply');
  const vals=await s.getSheetData('Event_Content_Ledger'); const h=vals[0].map(String);
  const iText=h.indexOf('Text'), iAct=h.indexOf('Active'); if(iText<0||iAct<0) throw new Error('header');
  const col=String.fromCharCode(65+iAct);
  const hits=[]; vals.forEach((r,i)=>{ if(i&&TEXTS.includes(String(r[iText]).trim())) hits.push({row:i+1,pool:r[h.indexOf('PoolKey')],text:r[iText],active:r[iAct]}); });
  console.log('found',hits.length,'of',TEXTS.length,'| Active column',col); hits.forEach(x=>console.log(' row',x.row,x.active,x.pool,'|',String(x.text).slice(0,70)));
  const missing=TEXTS.filter(t=>!hits.some(x=>String(x.text).trim()===t)); if(missing.length) console.log('MISSING',missing);
  if(!apply){console.log('dry');return;}
  if(hits.length!==TEXTS.length) throw new Error('row count mismatch — stop');
  fs.writeFileSync(OUT+'/ecl-before.json', JSON.stringify({header:h,rows:hits},null,1));
  for(const x of hits) await s.updateRange('Event_Content_Ledger!'+col+x.row, [['no']]);
  const back=await s.getSheetData('Event_Content_Ledger'); let ok=0;
  for(const x of hits) if(String(back[x.row-1][iAct]).toLowerCase()==='no' && String(back[x.row-1][iText])===String(x.text)) ok++;
  const othersSame = back.length===vals.length && back.every((r,i)=> hits.some(x=>x.row===i+1) || JSON.stringify(r)===JSON.stringify(vals[i]));
  console.log('READ BACK', ok+'/'+hits.length, 'Active=no; every other row unchanged:', othersSame);
})().catch(e=>{console.error('ERR',e.message);process.exit(1);});
