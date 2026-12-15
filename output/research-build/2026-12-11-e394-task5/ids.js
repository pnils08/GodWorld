require('/root/GodWorld/lib/env'); const S=require('/root/GodWorld/lib/sheets');
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z]/g,'');
(async()=>{ const rows=await S.getSheetAsObjects('Simulation_Ledger');
 const cards=require('/root/GodWorld/output/gridiron/cards.json').teams.As.players.filter(c=>!c.popid);
 const hit=[],miss=[]; for (const c of cards) { const h=rows.filter(r=>norm(r.First+r.Last)===norm(c.name)); (h.length?hit:miss).push(c.name+(h.length?' '+h.map(r=>r.POPID).join('/'):'')); }
 console.log('no-POPID cards on the live ledger by name:', hit.length, hit.join(', ')); console.log('not on the ledger:', miss.length, miss.join(', '));
})();
