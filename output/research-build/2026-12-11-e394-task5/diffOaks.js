const fs=require('fs'); const R='/root/GodWorld/';
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
const roster=require(process.env.TABS+'/Oaks_Roster.json'); const h=roster[0];
const feed=require(process.env.TABS+'/Oakland_Sports_Feed.json').slice(1);
const led={}; for (const l of fs.readFileSync(R+'output/simulation_ledger_snapshot.jsonl','utf8').split('\n')) { if(!l.trim())continue; const r=JSON.parse(l); led[r.POPID]=r; }
const dir=R+'output/gridiron/raw/Oaks/Players-active/';
const cards=fs.readdirSync(dir).map(f=>{const t=fs.readFileSync(dir+f,'utf8'); const g=k=>{const m=t.match(new RegExp('^'+k+':\\s*(.+)$','m')); return m?m[1].trim():null;}; const c=t.match(/CONTRACT\s*\n\s*\n?([^\n]+)/); const st=t.match(/SEASON STATS\s*\n\s*\n?([^\n]+)/); return {file:f,name:g('Name'),pop:g('Canonical POPID'),age:g('Age'),ovr:g('Overall'),pos:g('Position'),contract:c?c[1].trim():null,season:st?st[1].trim():null};});
// latest season line per player from the feed: "Name/season/..." or a rumor/profile line "Name/<n>MIN/<n>PTS/..."
const last={};
for (const r of feed) for (const seg of String(r[6]||'').split(/,\s*(?=[A-Z][^\/,]*\/)/)) {
  const parts=seg.split('/'); const who=norm(parts[0]); let rest=parts.slice(1);
  if (rest[0]==='season') rest=rest.slice(1); else if (!/^\d+(\.\d+)?MIN$/.test(rest[0]||'')) continue;
  const o={cycle:r[0],raw:seg}; for (const p of rest) { const m=p.match(/^(-?\d+(?:\.\d+)?)\s*(MIN|PTS|REB|AST|STL|BLK|TO|FG%|3P%)$/); if (m) o[m[2]]=+m[1]; }
  last[who]=o;
}
const cols=['MIN','PTS','REB','AST','STL','BLK','TO','FG%','3P%'];
const lines=[];
for (const r of roster.slice(1)) {
  if (r[4]==='Coach') continue;
  const name=(r[1]+' '+r[2]).replace(/\s+/g,' ').trim(); const k=norm(r[1]+r[2]);
  const iss=[];
  if (!r[0]) iss.push('roster has no POPID');
  const L=r[0]&&led[r[0]]; if (r[0]&&!L) iss.push('POPID not on ledger');
  const card=cards.find(c=>norm(c.name)===k || (c.name&&norm(c.name.replace(/^[A-Z]\.\s*/,''))===norm(r[2]) && c.name[0]===String(r[1]).trim()[0]));
  if (!card) iss.push('no Oaks card on Drive');
  else {
    if (L && card.age && 2042-(+L.BirthYear)!==+card.age) iss.push(`age: card ${card.age} vs ledger ${2042-(+L.BirthYear)} (BirthYear ${L.BirthYear})`);
    iss.push(`card: ovr ${card.ovr}, age ${card.age}, contract "${card.contract}", season stats "${card.season}", card POPID "${card.pop}"; roster Salary ${r[6]||'(blank)'}`);
  }
  const f=last[k];
  if (!f) iss.push('no season line in the feed');
  else { const d=cols.map((c,i)=>{const rv=r[h.indexOf(c)]; const x=rv===''||rv==null||rv==='-'?null:+rv; return (f[c]!=null&&x!=null&&Math.abs(f[c]-x)>0.05)?`${c} roster ${x} / feed ${f[c]}`:(f[c]!=null&&x==null?`${c} roster blank / feed ${f[c]}`:null);}).filter(Boolean); iss.push(`feed C${f.cycle} season line: `+(d.length?d.join('; '):'agrees with roster')); }
  lines.push(`${name} ${r[0]||''} (${r[4]})\n    `+iss.join('\n    '));
}
const onCardNotRoster=cards.filter(c=>!roster.slice(1).some(r=>norm(r[1]+r[2])===norm(c.name)||(c.name&&norm(c.name.replace(/^[A-Z]\.\s*/,''))===norm(r[2])))).map(c=>c.name);
console.log(lines.join('\n')); console.log('cards with no roster row:', onCardNotRoster);
fs.writeFileSync('oaks-diff.txt', lines.join('\n')+'\ncards with no roster row: '+onCardNotRoster.join(', '));
