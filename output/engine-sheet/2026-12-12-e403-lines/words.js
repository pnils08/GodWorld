// engine.403 Task 13 bench read: the move rows of d (PROD) and e (+ move lines), side by side; hooks; the pools drawn.
const { load } = require('./tabdiff.js');
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [h, r[i]]))) : []);
const rel = (arm) => objs(load(arm + '120-post', 'LifeHistory_Log.json.gz')).filter((r) => String(r.Cycle) === '120' && /^Relocation-/.test(String(r.EventTag)));
const text = (r) => r.EventText || r.Text || r.Description || JSON.stringify(r);
const D = rel('d'), E = rel('e'), rows = require('./rows.json');
const pool = (t) => { const line = String(t).split(' — ').slice(1).join(' — '); const hit = rows.find((r) => new RegExp('^' + r[3].replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\\\{from\\\}|\\\{to\\\}|\{from\}|\{to\}/g, '.+?') + '( — .*)?$').test(line)); return hit ? hit[1] : (line ? 'NOT AN APPROVED LINE' : 'bare'); };
console.log('move rows d ' + D.length + ', e ' + E.length);
const key = (r) => r.POPID + '|' + String(r.EventTag).split('|')[0] + '|' + String(text(r)).split(' — ')[0];
const dk = new Set(D.map(key)), ek = new Set(E.map(key));
console.log('same person, same tag, same from → to in both: ' + [...ek].filter((k) => dk.has(k)).length + '; only d ' + [...dk].filter((k) => !ek.has(k)).length + '; only e ' + [...ek].filter((k) => !dk.has(k)).length);
const by = {};
E.forEach((r) => { const p = pool(text(r)); by[p] = (by[p] || 0) + 1; const d = D.find((x) => key(x) === key(r)); console.log('\n  ' + r.Name + ' [' + String(r.EventTag).split('|')[0] + '] ' + p + '\n    before: ' + (d ? text(d) : '-') + '\n    after:  ' + text(r)); });
console.log('\npools drawn: ' + JSON.stringify(by));
const hk = (arm) => objs(load(arm + '120-post', 'Story_Hook_Deck.json.gz')).filter((r) => String(r.Cycle) === '120' && r.HookType === 'CITIZEN_RELOCATED');
console.log('CITIZEN_RELOCATED hooks d ' + hk('d').length + ', e ' + hk('e').length); hk('e').slice(0, 3).forEach((h) => console.log('  ' + h.HookText + ' | ' + h.SuggestedDesks + ' | ' + h.SuggestedJournalist));
