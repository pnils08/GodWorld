require('/root/GodWorld/lib/env');
const { getSheetData } = require('/root/GodWorld/lib/sheets');
const ids = new Set(['POP-01085','POP-01086','POP-01087','POP-01090','POP-01091','POP-01100','POP-01101','POP-01103','POP-01104','POP-01105','POP-01116','POP-01117','POP-01118','POP-01119','POP-01121']);
(async () => {
  const first = {};
  for (const tab of ['LifeHistory_Archive', 'LifeHistory_Log']) {
    const d = await getSheetData(tab); const h = d[0], pi = h.indexOf('POPID'), ti = h.indexOf('EventTag'), ci = h.indexOf('Cycle'), xi = h.indexOf('EventText');
    for (const r of d.slice(1)) if (ids.has(r[pi])) { const c = Number(r[ci]); if (!first[r[pi]] || c < first[r[pi]][0]) first[r[pi]] = [c, r[ti], String(r[xi]).slice(0, 110)]; }
  }
  for (const id of ids) console.log(id, JSON.stringify(first[id] || null));
})();
