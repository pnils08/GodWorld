const fs=require('fs');
const R=JSON.parse(fs.readFileSync('/root/GodWorld/output/research-build/2026-12-14-i21-w4-trial/results.json','utf8'));
const rerun=new Set(fs.readFileSync('/root/GodWorld/output/research-build/2026-12-14-i21-w4-trial/rerun.tsv','utf8').split('\n').filter(Boolean).map(l=>l.split('\t')[3]));
const BN=JSON.parse(fs.readFileSync('/root/GodWorld/output/research-build/2026-12-14-i21-w4-trial/bodynames.json','utf8'));
const QC=JSON.parse(fs.readFileSync('/root/GodWorld/output/research-build/2026-12-14-i21-w4-trial/quotecheck.json','utf8'));
const PRE={'anthony-raines|qwen/qwen3.8-flash':1,'anthony-raines|z-ai/glm-5.3-flash':1,'business-desk|z-ai/glm-5.3-flash':1};
const INVENT={'business-desk|z-ai/glm-5.3-flash':'puts a line in the deputy mayor\u2019s mouth he never said'};
const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const NAME={'baseline':null,'deepseek/deepseek-v4.1-flash-1017':'DeepSeek V4.1 Flash','tencent/hy4-flash':'Tencent HY4 Flash','qwen/qwen3.8-flash':'Qwen 3.8 Flash','z-ai/glm-5.3-flash':'GLM 5.3 Flash','thinkingmachines/inkling-2-small':'Inkling 2 Small','minimax/minimax-m3.1-flash':'MiniMax M3.1 Flash'};
const OWN={'anthropic/claude-sonnet-5.5':'Sonnet 5.5'};
const SEAT={'business-desk':['Business desk','Jordan Velez · Monday, C120 · Glenview payrolls'],'anthony-raines':['Sports','Anthony Raines · Monday, C120 · spring camp']};
const NOTE={'tencent/hy4-flash':'No article from the writer\u2019s look-up loop as it is built: its last turn said what it meant to look up next.','minimax/minimax-m3.1-flash':'No article from the writer\u2019s look-up loop as it is built: its last turn came out as raw look-up commands.'};
function body(t){const i=t.indexOf('## INTAKE');return (i>0?t.slice(0,i):t).trim();}
const sections=Object.keys(SEAT).map(p=>{
  const rs=R.filter(r=>r.persona===p); const base=rs.find(r=>r.model==='baseline');
  const rows=rs.map(r=>{const nm=r.model==='baseline'?(OWN[r.writtenOn]||r.writtenOn)+' (today’s writer)':NAME[r.model];
    const pct=r.model==='baseline'?'—':Math.round(100*r.cost/base.cost)+'%';
    const key=r.persona+'|'+r.model; const thin=r.words<300; const q=QC[key];
    const pills=[]; if(thin) pills.push('<span class="pill bad">no article</span>');
    if(INVENT[key]) pills.push('<span class="pill bad">invented quote</span>');
    if(r.contamination.length) pills.push('<span class="pill warn">decline frame caught</span>');
    if(PRE[key]) pills.push('<span class="pill warn">opens talking to itself</span>');
    if(!pills.length) pills.push('<span class="pill ok">clean</span>');
    const quotes=thin?'\u2014':(q?q.quotes+(q.quotes?' · '+(q.quotes-(INVENT[key]?q.unsourced.length:0))+' on record':''):'\u2014');
    return `<tr class="${r.model==='baseline'?'own':''}${thin?' fail':''}"><th scope="row">${esc(nm)}${rerun.has(r.dir)?'<span class="tag">after fix</span>':''}</th><td class="num">$${r.cost.toFixed(4)}</td><td class="num">${pct}</td><td class="num">${r.lookups}</td><td class="num">${r.words.toLocaleString()}</td><td class="num">${thin?'-':BN[key].onLedger}</td><td class="num">${quotes}</td><td><div class="pills">${pills.join('')}</div></td></tr>`;}).join('');
  const pieces=rs.map(r=>{const nm=r.model==='baseline'?(OWN[r.writtenOn]||r.writtenOn)+' — today’s writer':NAME[r.model];
    return `<details${r.model==='baseline'?' open':''}><summary><span>${esc(nm)}</span><span class="meta">${r.words.toLocaleString()} words · $${r.cost.toFixed(4)}</span></summary>${NOTE[r.model]&&r.words<300?'<p class="note">'+NOTE[r.model]+'</p>':''}${INVENT[r.persona+'|'+r.model]?'<p class="note">Invented: \u201cThree businesses with real revenue on the books, zero reported headcount, and no closure in the archive is a gap I want closed, not a story I can explain away.\u201d \u2014 not in anything the deputy mayor said.</p>':''}<div class="piece">${esc(body(r.piece))}</div></details>`;}).join('');
  return `<section><h2>${SEAT[p][0]}</h2><p class="sub">${SEAT[p][1]}</p><div class="tw"><table><thead><tr><th>Writer</th><th>Cost</th><th>vs today</th><th>Look-ups</th><th>Words</th><th>Citizens named</th><th>Quotes</th><th>Read</th></tr></thead><tbody>${rows}</tbody></table></div>${pieces}</section>`;}).join('');
const html=`<title>Citizen Models Write the Desk</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600&family=Source+Serif+4:opsz,wght@8..60,400;8..60,600&display=swap">
<style>
/* Layout: one reading column; per desk a scoreboard table, then the pieces folded below it */
:root{--bg:#f7f7f5;--fg:#1d1f22;--muted:#5d636b;--line:#dcdfe3;--panel:#ffffff;--accent:#1f5f8b;--ok:#2e7d4f;--warn:#9a6a00;--bad:#b3261e;
--ui:Inter,system-ui,sans-serif;--read:"Source Serif 4",Georgia,serif}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#15171a;--fg:#e6e8eb;--muted:#9aa1aa;--line:#2c3036;--panel:#1c1f23;--accent:#7fb6dc;--ok:#6fcf97;--warn:#e0b44c;--bad:#f08a80;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#15171a;--fg:#e6e8eb;--muted:#9aa1aa;--line:#2c3036;--panel:#1c1f23;--accent:#7fb6dc;--ok:#6fcf97;--warn:#e0b44c;--bad:#f08a80;color-scheme:dark}
body{background:var(--bg);color:var(--fg);font:15px/1.55 var(--ui)}
main{max-width:880px;margin:0 auto;padding-block:32px 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));display:grid;gap:28px}
h1{font:600 1.7rem/1.2 var(--ui);margin:0;text-wrap:balance}h2{font:600 1.25rem/1.3 var(--ui);margin:0}
.lede{color:var(--muted);max-width:68ch;margin:6px 0 0}.sub{color:var(--muted);margin:2px 0 12px}
section{display:grid;gap:10px}
.tw{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:13.5px}
th,td{text-align:left;padding:7px 10px;border-bottom:1px solid var(--line);white-space:nowrap}thead th{color:var(--muted);font-weight:600;font-size:12px;letter-spacing:.03em}
tbody th{font-weight:600}.num{font-variant-numeric:tabular-nums;text-align:right}tr.own{background:var(--panel)}tr.fail th,tr.fail td{color:var(--muted)}
.tag{font-size:11px;font-weight:600;color:var(--accent);margin-left:8px;letter-spacing:.03em}
.pills{display:flex;gap:6px;flex-wrap:wrap}.pill{font-size:12px;font-weight:600;padding:2px 8px;border-radius:99px;border:1px solid currentColor}.ok{color:var(--ok)}.warn{color:var(--warn)}.bad{color:var(--bad)}
details{border:1px solid var(--line);border-radius:6px;background:var(--panel)}
summary{cursor:pointer;padding:10px 14px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;font-weight:600}
summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.meta{color:var(--muted);font-weight:400;font-variant-numeric:tabular-nums}
.piece{white-space:pre-wrap;font:16.5px/1.65 var(--read);padding:4px 18px 18px;max-width:68ch;min-width:0;overflow-wrap:anywhere}
.note{margin:0 18px 8px;color:var(--bad);font-size:14px}
.key{color:var(--muted);font-size:13.5px;max-width:72ch}
</style>
<main>
<header><h1>Citizen Models Write the Desk</h1>
<p class="lede">Two of Monday's desk pieces, each rewritten by today's writer and by the six models your citizens speak on. Same day, same plan, same interviews, same look-up tools. Nothing here was published.</p></header>
${sections}
<p class="key">Cost is the provider\u2019s bill for the piece. \u201cCitizens named\u201d counts people in the article who are on the ledger. \u201cQuotes\u201d counts quoted lines and how many trace to the reporter\u2019s interviews or an archived piece the writer looked up; the sports seat works from records and quotes no one. \u201cOpens talking to itself\u201d: the piece starts with the writer\u2019s own planning line before the article. \u201cAfter fix\u201d: these came back empty when their look-ups ran out; the writer now asks once more for the article, and they wrote it. Anthony\u2019s seat thinks before it writes (medium), and every model on his seat ran with that setting. The newsroom\u2019s sign-off note at the foot of each piece is left off. No fact-check gate ran on any piece.</p>
<p class="key">Food desk did not run: Mason\u2019s last day (Friday, C119) can\u2019t be replayed on this week\u2019s data. Running his seat means another paid run on his next day.</p>
</main>`;
fs.writeFileSync('citizen-models-write.html',html); console.log(html.length);
