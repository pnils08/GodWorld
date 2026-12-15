// engine.394 Task 5 — As_Roster 2041 lines rewritten from the TrueSource cards (builder 2026-12-11: "Rewrite from cards").
// Each cell: checked against its expected old value first (any mismatch aborts before a write), written RAW, read back.
require('/root/GodWorld/lib/env'); const S=require('/root/GodWorld/lib/sheets');
const W=[ // [row, col, header, old, new]
 [4,'P','IP','140.2',150.1],[4,'Q','ERA','4.61',4.43],[4,'R','W-L','9-8','10-8'],[4,'S','SV','0',1],[4,'T','SO','120',132],[4,'U','BB','56',65],[4,'V','WAR','2',2.2],
 [27,'I','AB','280',285],[27,'J','AVG','0.286',0.291],[27,'K','H','80',83],[27,'M','RBI','43',44],[27,'N','SB','25',28],[27,'V','WAR','2.2',2.5],
 [30,'J','AVG','0.299',0.298],[30,'K','H','55',57],
 [54,'P','IP','',56],[54,'Q','ERA','',3.21],[54,'R','W-L','','5-3'],[54,'S','SV','',0],[54,'T','SO','',67],[54,'U','BB','',11],[54,'V','WAR','',1.3],
 [97,'I','AB','',555],[97,'K','H','',158],[97,'O','SO','',111],[97,'V','WAR','',7.9],
];
const WHO={4:'POP-00018',27:'POP-00051',30:'POP-00054',54:'POP-00081',97:'Leo Valdez'};
const APPLY=process.argv.includes('--apply');
(async()=>{ const d=await S.getSheetData('As_Roster'); const h=d[0]; const ci=c=>c.charCodeAt(0)-65; let bad=0;
 for (const [r,c,k,o] of W) { const row=d[r-1]; const id=WHO[r]; if (!(row[0]===id || (row[1]+' '+row[3])===id)) { console.log('ROW MISMATCH', r, row[0], row[1], row[3]); bad++; }
   if (h[ci(c)]!==k) { console.log('HEADER MISMATCH', c, h[ci(c)], k); bad++; } const cur=row[ci(c)]===undefined?'':String(row[ci(c)]); if (cur!==o) { console.log('OLD MISMATCH', r, c, k, JSON.stringify(cur), 'expected', JSON.stringify(o)); bad++; } }
 if (bad) { console.log('aborted, nothing written'); process.exit(1); }
 console.log(W.length, 'cells checked'); if (!APPLY) { console.log('dry run'); return; }
 await S.batchUpdate(W.map(([r,c,,,v])=>({ range:`As_Roster!${c}${r}`, values:[[v]] })));
 const a=await S.getSheetData('As_Roster'); let ok=0; for (const [r,c,k,,v] of W) { const got=String(a[r-1][ci(c)]); const want=String(v); const m=got===want||Math.abs(+got - +want)<1e-9; console.log(m?'MATCH':'DIFF ', `${c}${r}`, k, got, m?'':'want '+want); if (m) ok++; }
 console.log(ok+'/'+W.length, 'read back');
})();
