// engine.394 Task 5 — ledger BirthYear = 2042 − the card's age (builder 2026-11-25 "the card's is right"; 2026-12-11 "Set the 5 from the cards").
require('/root/GodWorld/lib/env'); const S=require('/root/GodWorld/lib/sheets');
// Devine (card '— 2041'), Conrad ('— 2039') and Ramiro (reformatted inactive card) dropped before any write: their card ages are
// as of the card's season, and the ledger already gives the 2042 age (Conrad 29 in 2039 = 32 now = 2042 − 2010).
const W=[['POP-01024','AJ','Dybantsa','2024',2023],['POP-01079','Dillon','Brooks','2013',2012]];
const APPLY=process.argv.includes('--apply');
const col=i=>{let s='';i++;while(i){const m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=Math.floor((i-1)/26);}return s;};
(async()=>{ const d=await S.getSheetData('Simulation_Ledger'); const h=d[0]; const iP=h.indexOf('POPID'), iB=h.indexOf('BirthYear'), iF=h.indexOf('First'), iL=h.indexOf('Last'); let bad=0; const ups=[];
 for (const [p,f,l,o,n] of W) { const r=d.findIndex(x=>x[iP]===p); if (r<1) { console.log('NO ROW', p); bad++; continue; } const row=d[r];
   if (String(row[iF]).trim()!==f || !String(row[iL]).startsWith(l)) { console.log('NAME MISMATCH', p, row[iF], row[iL]); bad++; }
   if (String(row[iB])!==o) { console.log('OLD MISMATCH', p, row[iB], 'expected', o); bad++; }
   ups.push({ range:`Simulation_Ledger!${col(iB)}${r+1}`, values:[[n]], p, n }); }
 if (bad) { console.log('aborted, nothing written'); process.exit(1); }
 console.log(ups.length, 'cells checked:', ups.map(u=>u.range+'='+u.n).join(', ')); if (!APPLY) { console.log('dry run'); return; }
 await S.batchUpdate(ups.map(({range,values})=>({range,values})));
 const a=await S.getSheetData('Simulation_Ledger'); let ok=0; for (const u of ups) { const r=a.findIndex(x=>x[iP]===u.p); const got=String(a[r][iB]); const m=got===String(u.n); console.log(m?'MATCH':'DIFF ', u.p, got); if (m) ok++; } console.log(ok+'/'+ups.length,'read back');
})();
