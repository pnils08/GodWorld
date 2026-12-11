require('/root/GodWorld/lib/env'); const S=require('/root/GodWorld/lib/sheets');
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z]/g,'');
(async()=>{ const rows=await S.getSheetAsObjects('Simulation_Ledger'); console.log('live ledger rows', rows.length);
 for (const [n,l] of [['Leo','Valdez'],['Peter','Busch'],['Ty','Jerome'],['Justin','Champagnie'],['Ben','Simmons'],['Dame','Sarr'],['Jonas','Valanciunas'],['','Valanciunas'],['Buford','Park'],['Ross','Cabral'],['Carmen','Mesa'],['Coen','Carr'],['Trevor','Henderson']]) {
   const h=rows.filter(r=>norm(r.Last)===norm(l)&&(!n||norm(r.First).startsWith(norm(n))));
   console.log((n+' '+l).padEnd(22), h.map(r=>r.POPID+' '+r.Status+' BY'+r.BirthYear+' '+String(r.RoleType).slice(0,45)).join(' | ')||'— none');
 }
 for (const p of ['POP-00059','POP-00055','POP-01025','POP-00081','POP-01026','POP-01224']) { const r=rows.find(x=>x.POPID===p); console.log(p, r?(r.First+' '+r.Last+' '+r.Status):'— no row'); }
 for (const p of ['POP-01082','POP-01028','POP-01024','POP-01079','POP-01223']) { const r=rows.find(x=>x.POPID===p); console.log(p, r.First, r.Last, 'BY', r.BirthYear); }
})();
