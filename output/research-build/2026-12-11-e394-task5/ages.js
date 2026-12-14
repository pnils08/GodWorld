require('/root/GodWorld/lib/env'); const S=require('/root/GodWorld/lib/sheets'); const fs=require('fs');
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z]/g,'');
(async()=>{ const rows=await S.getSheetAsObjects('Simulation_Ledger'); const by={}; rows.forEach(r=>by[r.POPID]=r);
 const byName=n=>rows.filter(r=>norm(r.First+r.Last)===norm(n));
 const cards=require('/root/GodWorld/output/gridiron/cards.json').teams.As.players; const out=[];
 for (const c of cards) { const L=c.popid?by[c.popid]:(byName(c.name)[0]); if (!L||c.profile.Age==null) continue; const a=2042-(+L.BirthYear); if (a!==+c.profile.Age) out.push(`${c.name} ${L.POPID}: card ${c.profile.Age} / live ledger ${a} (BY ${L.BirthYear})`); }
 const dir='/root/GodWorld/output/gridiron/raw/Oaks/Players-active/';
 const oaksRoster=await S.getSheetData('Oaks_Roster');
 for (const f of fs.readdirSync(dir)) { const t=fs.readFileSync(dir+f,'utf8'); const name=(t.match(/^Name:\s*(.+)$/m)||[])[1]; const age=(t.match(/^Age:\s*(\d+)/m)||[])[1]; const last=name.replace(/^[A-Z]\.\s*/,'').split(' ').slice(-1)[0];
   const rr=oaksRoster.find(r=>norm(r[2]).startsWith(norm(name.replace(/^[A-Z]\.\s*/,'')))||norm(r[1]+r[2])===norm(name)); const L=rr&&rr[0]?by[rr[0]]:null;
   if (L&&age) { const a=2042-(+L.BirthYear); if (a!==+age) out.push(`${name} ${L.POPID}: card ${age} / live ledger ${a} (BY ${L.BirthYear})`); } }
 console.log(out.join('\n')||'none');
})();
