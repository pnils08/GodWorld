const fs=require('fs');
const R='/root/GodWorld/';
const cards=require(R+'output/gridiron/cards.json').teams.As.players;
const M=require(R+'scripts/buildMarburySlice');
const mirror=Object.values(require(R+'output/player_truesource_mirror.json')).map(M.parseCard).filter(Boolean);
const roster=require(process.env.TABS+'/As_Roster.json'); const rh=roster[0];
const pdata=require(process.env.TABS+'/As_Player_Data.json'); const ph=pdata[0];
const led={}; for (const l of fs.readFileSync(R+'output/simulation_ledger_snapshot.jsonl','utf8').split('\n')) { if(!l.trim())continue; const r=JSON.parse(l); led[r.POPID]=r; }
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'');
const n=v=>{const t=String(v==null?'':v).trim().replace(/^\./,'0.').replace(/[$,]/g,''); return t===''||t==='-'?null:(isNaN(+t)?t:+t);};
const eq=(a,b)=>a==null||b==null?null:(typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<0.0015:String(a)===String(b));
const rosterBy={}; for (const r of roster.slice(1)) { const nm=norm(r[1]+(r[2]?r[2]:'')+r[3]); rosterBy[r[0]||nm]=r; rosterBy[nm]=r; }
const pdBy={}; for (const r of pdata.slice(1)) { pdBy[r[0]]=r; pdBy[norm(r[1])]=r; }
const mirBy={}; for (const c of mirror) { mirBy[c.pop]=c; mirBy[norm(c.name)]=c; }
const out=[]; const seen=new Set();
const ri=(h,name,from=0)=>h.indexOf(name,from);
for (const c of cards) {
  const key=c.popid||norm(c.name); const r=rosterBy[c.popid]||rosterBy[norm(c.name)]; const pd=pdBy[c.popid]||pdBy[norm(c.name)]; const mi=mirBy[c.popid]||mirBy[norm(c.name)];
  if (r) seen.add(r);
  const s41=(c.seasons||[]).find(s=>+s.YEAR===2041)||null;
  const row={name:c.name,pop:c.popid||'',kind:c.kind,status:c.status||'',cardAge:c.profile&&c.profile.Age,cardOvr:c.profile&&c.profile.Overall,cardLastSeason:(c.seasons&&c.seasons[0]&&c.seasons[0].YEAR)||'none',issues:[]};
  // ledger
  const L=c.popid&&led[c.popid];
  if (!c.popid) row.issues.push('card has no POPID');
  else if (!L) row.issues.push('POPID not on ledger snapshot');
  else { const la=2042-(+L.BirthYear); if (row.cardAge!=null && la!==+row.cardAge) row.issues.push(`age: card ${row.cardAge} vs ledger ${la} (BirthYear ${L.BirthYear})`); if (norm(L.First+L.Last)!==norm(c.name)) row.issues.push(`name: card "${c.name}" vs ledger "${L.First} ${L.Last}"`); }
  // roster
  if (!r) row.issues.push('not on As_Roster');
  else {
    const yr=r[ri(rh,'Year')]; const age=n(r[ri(rh,'Age')]); const rating=n(r[ri(rh,'Current MLB rating')]);
    row.rosterYear=yr||'(blank)';
    if (r[0]!==c.popid) row.issues.push(`POPID: card ${c.popid} vs roster ${r[0]||'(blank)'}`);
    if (age!=null && row.cardAge!=null && age!==+row.cardAge) row.issues.push(`age: card ${row.cardAge} vs roster ${age}`);
    if (rating!=null && row.cardOvr!=null && rating!==+row.cardOvr) row.issues.push(`rating: card ${row.cardOvr} vs roster ${rating}`);
    if (s41) {
      const diffs=[];
      if (c.kind==='pitcher') {
        const soIdx=ri(rh,'SO',ri(rh,'IP'));
        const pairs=[['IP',r[ri(rh,'IP')],s41.IP],['ERA',r[ri(rh,'ERA')],s41.ERA],['W-L',r[ri(rh,'W-L')],s41.W!=null?s41.W+'-'+s41.L:null],['SV',r[ri(rh,'SV')],s41.SV],['SO',r[soIdx],s41.SO],['BB',r[ri(rh,'BB')],s41.BB]];
        for (const [k,a,b] of pairs) { const x=k==='W-L'?(a||null):n(a), y=k==='W-L'?b:n(b); if (x==null&&y!=null) diffs.push(`${k} roster blank / card ${y}`); else if (eq(x,y)===false) diffs.push(`${k} roster ${x} / card ${y}`);}
      } else {
        const pairs=[['AB',r[ri(rh,'AB')],s41.AB],['AVG',r[ri(rh,'AVG')],s41.AVG],['H',r[ri(rh,'H')],s41.H],['HR',r[ri(rh,'HR')],s41.HR],['RBI',r[ri(rh,'RBI')],s41.RBI],['SB',r[ri(rh,'SB')],s41.SB],['SO',r[ri(rh,'SO')],s41.SO]];
        for (const [k,a,b] of pairs) { const x=n(a), y=n(b); if (x==null&&y!=null) diffs.push(`${k} roster blank / card ${y}`); else if (eq(x,y)===false) diffs.push(`${k} roster ${x} / card ${y}`);}
      }
      if (diffs.length) row.issues.push(`2041 line (roster Year ${row.rosterYear}): `+diffs.join('; '));
    }
  }
  // player data tab
  if (!pd) row.issues.push('not on As_Player_Data');
  else { const age=n(pd[ri(ph,'Age')]); const ov=n(pd[ri(ph,'Overall')]); if (age!==n(row.cardAge)||ov!==n(row.cardOvr)) row.issues.push(`As_Player_Data age/ovr ${age}/${ov} vs card ${row.cardAge}/${row.cardOvr}`); }
  // mirror
  if (mi) { row.inMirror=true; const m41=mi.seasons.find(s=>s.year==='2041'); if (m41&&s41) { const ks=c.kind==='pitcher'?['IP','ERA','W','L','SO','BB','SV']:['AB','AVG','H','HR','RBI','SB','SO']; const d=ks.filter(k=>eq(n(m41[k]),n(s41[k]))===false).map(k=>`${k} mirror ${m41[k]} / card ${s41[k]}`); if (d.length) row.issues.push('mirror 2041: '+d.join('; ')); } else if (s41 && !m41) row.issues.push('mirror has no 2041 season (has '+mi.seasons.map(s=>s.year).join(',')+')'); }
  out.push(row);
}
const rosterOnly=roster.slice(1).filter(r=>!seen.has(r)&&r[1]).map(r=>`${r[0]||'(no POPID)'} ${r[1]} ${r[3]} — ${r[5]} — Salary ${r[7]} Year ${r[ri(rh,'Year')]||'(blank)'}`);
const mirrorOnly=mirror.filter(m=>!cards.some(c=>c.popid===m.pop||norm(c.name)===norm(m.name))).map(m=>`${m.pop} ${m.name} (${m.seasons.map(s=>s.year).join(',')})`);
fs.writeFileSync('as-diff.json',JSON.stringify({out,rosterOnly,mirrorOnly},null,1));
const bad=out.filter(r=>r.issues.length);
console.log('cards',out.length,'with a difference',bad.length,'| roster rows with no card',rosterOnly.length,'| mirror-only',mirrorOnly.length);
const tally={}; for (const r of out) for (const i of r.issues) { const k=i.split(/[:(]/)[0].trim(); tally[k]=(tally[k]||0)+1; } console.log(tally);
