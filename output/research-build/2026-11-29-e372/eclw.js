require('/root/GodWorld/lib/env');
const s=require('/root/GodWorld/lib/sheets');
const APPLY=process.argv[2]==='--apply';
const T='Event_Content_Ledger';
// row, expected text fragment, edits {col: fn(old)->new}
const addCond=(c)=>(old)=>{old=String(old||'').trim();return old?old+'; '+c:c;};
const plan=[
 [244,"A's third straight win",{F:addCond('asstreak=3'),I:()=>'yes'}],
 [337,"still riding the high from last night's win",{F:addCond('clubwon')}],
 [146,'around a day game',{F:addCond('asseason')}],
 [150,'ninth inning on the porch radio',{F:addCond('asplayed')}],
 [328,"A’s playoff chances",{F:addCond('asseason')}],
 [324,'game replay on the bar tv',{F:addCond('clubplayed')}],
 [329,"recap of last night's game at the counter",{F:addCond('clubplayed')}],
 [1154,"recap of last night's game start up",{F:addCond('clubplayed')}],
 [1160,'Oaks pull off a last-minute play',{F:addCond('oaksstreak>0')}],
 [193,'Oaks bullpen depth',{D:(t)=>t.replace('bullpen depth','bench depth')}],
 [159,'starting rotation for the Oaks',{D:(t)=>t.replace('starting rotation','starting five')}],
 [194,'Civis Systems Field livestream',{B:(p)=>{if(p!=='sports.oaks')throw new Error('194 pool '+p);return 'sports.as';}}],
];
const C={A:0,B:1,C:2,D:3,E:4,F:5,G:6,H:7,I:8};
(async()=>{const d=await s.getSheetData(T);console.log('sheet',process.env.GODWORLD_SHEET_ID.slice(0,8));const ups=[];
for(const [row,frag,ed] of plan){const r=d[row-1];if(!String(r[3]).includes(frag))throw new Error('row '+row+' moved: '+r[3]);
 for(const [col,fn] of Object.entries(ed)){const nv=fn(r[C[col]]);if(String(nv)===String(r[C[col]]||''))continue;
  if(col==='F'&&/asstreak|clubwon|asseason|asplayed|oaksplayed|clubplayed|oaksstreak/.test(String(r[5])))throw new Error('row '+row+' already conditioned: '+r[5]);
  console.log(row,col,JSON.stringify(r[C[col]]||''),'->',JSON.stringify(nv));ups.push({range:`${T}!${col}${row}`,values:[[nv]]});}}
if(!APPLY){console.log('dry run',ups.length);return;}
await s.batchUpdate(ups);const d2=await s.getSheetData(T);
for(const u of ups){const m=u.range.match(/!([A-I])(\d+)/);const got=d2[+m[2]-1][C[m[1]]];console.log('readback',u.range,got===u.values[0][0]?'OK':'MISMATCH '+got);}})().catch(e=>{console.error('STOP',e.message);process.exit(1);});
