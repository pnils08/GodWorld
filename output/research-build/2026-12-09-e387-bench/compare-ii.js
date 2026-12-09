// engine.387 Task 8 (ii) acceptance readback (local snapshots, read-only). usage: node compare-ii.js
// Reads base-pre / base-post120 / base-post121 / cand-pre / cand-post120 / cand-post121 (full snaps, tabdiff.js load).
const { load } = require('./tabdiff.js');
const T = (l, t) => { const v = load(l, t + '.json.gz'); if (!v) return null; const h = v[0].map(String); return { h, rows: v.slice(1).map(r => Object.fromEntries(h.map((k, i) => [k, r[i] === undefined ? '' : r[i]]))) }; };
const cyc = x => Number(String(x).replace(/^~/, '').replace(/^C/, ''));
const J = s => { try { return JSON.parse(String(s).replace(/^~/, '')); } catch (e) { return null; } };
let fails = 0; const ok = (n, c, d) => { console.log((c ? '  PASS ' : '  FAIL ') + n + (d ? ' — ' + d : '')); if (!c) fails++; }; const info = s => console.log('       ' + s);
const riley = (l, N) => { const r = T(l, 'Riley_Digest').rows.filter(x => cyc(x.Cycle) === N).pop(); return r ? { r, nl: J(r.NightLife), em: J(r.EveningMedia), ef: J(r.EveningFood), ce: String(r.CityEvents) } : null; };
const snapOf = (l, N) => { const r = T(l, 'Carry_Forward_Store').rows.filter(x => x.Key === 'PREV_EVENING_JSON' && cyc(x.Cycle) === N).pop(); return r ? J(r.JSON) : null; };
const runLog = (l, N) => { const rows = T(l, 'Engine_Run_Log').rows.filter(x => cyc(x.Cycle) === N); const byStart = {}; rows.forEach(x => { (byStart[x.StartedAt] = byStart[x.StartedAt] || []).push(x); }); return Object.values(byStart).map(rs => { rs.sort((a, b) => cyc(a.Part) - cyc(b.Part)); return J(rs.map(x => String(x.RecordJSON).replace(/^~/, '')).join('')); }).filter(Boolean); };
const logLines = (l, N, re) => runLog(l, N).flatMap(r => (r.log || []).filter(x => re.test(x)));
const sportsProse = (l, N) => {
  const tex = T(l, 'Texture_Trigger_Log').rows.filter(x => cyc(x.Cycle) === N && String(x.Domain) === 'SPORTS');
  const hooks = T(l, 'Story_Hook_Deck').rows.filter(x => cyc(x.Cycle) === N && /^(PLAYOFFS|CHAMPIONSHIP|LATE SEASON)/i.test(String(x.HookText)));
  // applyStorySeeds' list never reaches Story_Seed_Deck (saveV3Seeds v4.0, applyStorySeeds.js:1416-1417); it rides the carry
  // PREV_STORY_SEEDS_JSON (compactStorySeeds_: n, d, p, t). The sports-phase block's seeds are t 'sports'.
  const cs = T(l, 'Carry_Forward_Store').rows.filter(x => x.Key === 'PREV_STORY_SEEDS_JSON' && cyc(x.Cycle) === N).pop();
  const seeds = ((cs && J(cs.JSON) || {}).seeds || []).filter(x => x.t === 'sports').map(x => ({ What: x.d + '@' + (x.n || 'city') + ' p' + x.p }));
  const R = riley(l, N);
  const sportsEv = ['Jack London Pre-Game Block Party', 'Downtown Sports Bar Crawl', 'Lake Merritt Tailgate Gathering', 'Jack London Playoff Tailgate', 'Downtown Playoff Watch Zone', 'Lake Merritt Fan Gathering'].filter(n => R.ce.indexOf(n) >= 0);
  return { tex, hooks, seeds, R, sportsEv, suffix: String(R.em && R.em.sportsBroadcast), vibe: R.nl && R.nl.vibe, trend: R.ef && (R.ef.trend || R.ef.foodTrend) };
};
const newEE = (pre, post) => { const a = T(pre, 'Engine_Errors').rows.map(x => JSON.stringify(x)); const b = T(post, 'Engine_Errors').rows; return b.filter(x => !a.includes(JSON.stringify(x))); };

for (const arm of ['base', 'cand']) {
  console.log('\n===== ' + arm + ' =====');
  for (const N of [120, 121]) {
    const L = arm + '-post' + N; if (!load(L, 'World_Config.json.gz')) { console.log('  (no ' + L + ')'); continue; }
    const p = sportsProse(L, N), S = snapOf(L, N);
    console.log(' C' + N + ': vibe ' + p.vibe + ' · broadcast "' + p.suffix + '" · food trend "' + p.trend + '" · tv[0..2] ' + JSON.stringify(p.R.em && (p.R.em.tv || []).slice(0, 3)) + ' · streaming(EM) "' + (p.R.em && p.R.em.streaming) + '" · Riley T "' + p.R.r.StreamingTrend + '"');
    console.log('   SPORTS textures ' + p.tex.length + ' [' + p.tex.map(x => x.TextureKey + '@' + (x.Neighborhood || 'city')).join(', ') + '] · phase hooks ' + p.hooks.length + ' [' + p.hooks.map(x => String(x.HookText).slice(0, 40)).join(' | ') + '] · sports seeds ' + p.seeds.length + ' [' + p.seeds.map(x => String(x.What).slice(0, 50)).join(' | ') + '] · sports city events ' + JSON.stringify(p.sportsEv));
    console.log('   NightLife volume ' + (p.R.nl && p.R.nl.volume) + ' · snapshot nightlifeVolume ' + (S && S.nightlifeVolume) + ' · snapshot vibe ' + (S && S.nightlifeVibe) + ' · clubNight ' + JSON.stringify(S && S.clubNight) + ' · nightClubPhase ' + JSON.stringify(S && S.nightClubPhase));
    console.log('   snapshot nightSpots ' + JSON.stringify(S && S.nightSpots) + '\n   restaurants ' + JSON.stringify(S && S.restaurants) + '\n   tv ' + JSON.stringify(S && S.tv) + ' · famousSeen ' + JSON.stringify(S && S.famousSeen));
    console.log('   log: ' + logLines(L, N, /game-week bars|\[ContentLedger\]|engine\.387 config|sportsWeek|resumed|checkpoint/i).map(s => s.slice(0, 200)).join('\n        '));
    const ee = newEE(arm + '-pre', L); console.log('   new Engine_Errors since ' + arm + '-pre: ' + ee.length + (ee.length ? ' ' + ee.map(x => x.Cycle + ' ' + x.Phase + ': ' + String(x.Error).slice(0, 150)).join(' || ') : ''));
  }
}
const C1 = 'cand-post120', C2 = 'cand-post121';
console.log('\n===== ACCEPTANCE (candidate) =====');
// A1
for (const [L, N] of [[C1, 120], [C2, 121]]) {
  const R = riley(L, N), S = snapOf(L, N);
  ok('A1 C' + N + ': Riley NightLife volume = snapshot nightlifeVolume; Riley T = EveningMedia streaming', R.nl.volume === S.nightlifeVolume && String(R.r.StreamingTrend) === String(R.em.streaming), 'volume ' + R.nl.volume + ' / ' + S.nightlifeVolume + ', T "' + R.r.StreamingTrend + '" / EM "' + R.em.streaming + '"');
}
// A2
const f1 = sportsProse(C1, 120), f2 = sportsProse(C2, 121);
ok('A2 fire 1: playoffs texture, hook, story seed, broadcast suffix and vibe game-night each fire', f1.tex.some(x => /playoff|watch_party/.test(x.TextureKey)) && f1.hooks.length === 1 && f1.seeds.length >= 1 && /Playoff Special/.test(f1.suffix) && f1.vibe === 'game-night',
  'textures ' + f1.tex.map(x => x.TextureKey).join('/') + '; hook "' + (f1.hooks[0] && String(f1.hooks[0].HookText).slice(0, 60)) + '"; seeds ' + f1.seeds.length + '; "' + f1.suffix + '"; vibe ' + f1.vibe);
ok('A2 fire 2 (season-state, g=0): no SPORTS texture, phase hook, sports seed, suffix, game-night/sports-fever vibe, sports city event', f2.tex.length === 0 && f2.hooks.length === 0 && f2.seeds.length === 0 && !/Playoff|Championship/.test(f2.suffix) && !/game-night|sports-fever/.test(f2.vibe) && f2.sportsEv.length === 0,
  'textures ' + f2.tex.length + ', hooks ' + f2.hooks.length + ', seeds ' + f2.seeds.length + ', "' + f2.suffix + '", vibe ' + f2.vibe + ', sports events ' + f2.sportsEv.length);
// A3 snapshot facts
const S1 = snapOf(C1, 120);
const gw = (S1.nightSpots || []).concat(S1.restaurants || [], S1.fastFood || []).filter(x => x.gameWeek);
ok('A3 fire-1 snapshot: clubNight Oaks played / playoffs, A\'s not played, nightClubPhase playoffs, gameWeek on a moved place', S1.clubNight && S1.clubNight.Oaks.played === true && S1.clubNight.Oaks.phase === 'playoffs' && S1.clubNight["A's"].played === false && S1.nightClubPhase === 'playoffs' && gw.length > 0,
  JSON.stringify(S1.clubNight) + ' ' + S1.nightClubPhase + '; gameWeek places ' + JSON.stringify(gw));
// A3 fire 2 telemetry
const ct = T(C2, 'Content_Telemetry').rows.filter(x => cyc(x.Cycle) === 121).pop();
const el = J(ct.EligibleJSON) || {}, dr = J(ct.DrawsJSON) || {}, cn = J(ct.ComposeNullJSON) || {};
const moodKeys = Object.keys(el).filter(k => /^evening\.mood\./.test(k));
const vibesSeen = [...new Set(moodKeys.filter(k => el[k] > 0).map(k => k.split('#')[0]))];
ok('A3 fire 2 offers mood rows only for the carried vibe (' + S1.nightlifeVibe + ')', vibesSeen.length === 1 && vibesSeen[0] === 'evening.mood.' + S1.nightlifeVibe, 'PoolKeys with eligible > 0: ' + JSON.stringify(vibesSeen));
moodKeys.forEach(k => info(k + ': eligible ' + el[k] + ', draws ' + (dr[k] || 0) + ', composeNull ' + (cn[k] || 0)));
const ckNull = Object.keys(cn).filter(k => /^evening\.mood\./.test(k) && cn[k] > 0);
ok('A3 composeNull 0 on every mood row', ckNull.length === 0, JSON.stringify(ckNull));
// mood lines written at C121
const lh = T(C2, 'LifeHistory_Log').rows.filter(x => cyc(x.Cycle) === 121 && /nightmood:/.test(x.EventTag));
const sl = Object.fromEntries(T(C1, 'Simulation_Ledger').rows.map(r => [r.POPID, r]));
const out = p => { const d = J(sl[p] && sl[p].DialState); return d ? Math.max(0, Math.min(100, d.base.outabout + (d.mood.outabout || 0))) : null; };
const spotIds = Object.fromEntries((S1.nightSpots || []).concat(S1.restaurants || []).map(x => [x.bizId, x.neighborhood]));
let badPlace = [], nonTravOwn = 0;
console.log('   C121 mood lines written: ' + lh.length);
lh.forEach(x => {
  const pl = (String(x.EventTag).match(/place:([^,|]+)/) || [])[1] || '', nh = (String(x.EventTag).match(/nh:([^,|]+)/) || [])[1] || '';
  const home = String(sl[x.POPID] && sl[x.POPID].Neighborhood || x.Neighborhood), o = out(x.POPID);
  info(x.POPID + ' ' + x.Name + ' [' + home + ', outabout ' + (o === null ? '?' : o.toFixed(1)) + '] "' + x.EventText + '" PlaceId ' + JSON.stringify(x.PlaceId) + ' nh ' + JSON.stringify(nh) + ' | ' + x.EventTag);
  if (pl || x.PlaceId) {
    if (String(x.PlaceId) !== pl || !(pl in spotIds) || spotIds[pl] !== nh) badPlace.push(x.POPID + ' place ' + pl + ' PlaceId ' + x.PlaceId + ' nh ' + nh + ' carried hood ' + spotIds[pl]);
    else if (!(home === nh || (o !== null && o >= 60))) badPlace.push(x.POPID + ' not resident of ' + nh + ' (' + home + ') and outabout ' + o);
    if (home === nh && o !== null && o < 62) nonTravOwn++;
  }
});
ok('A3 every mood line naming a business: PlaceId = a carried bizId, nh: = its hood, citizen resident or traveler (current outabout >= ~62)', badPlace.length === 0, lh.filter(x => x.PlaceId).length + ' lines with PlaceId' + (badPlace.length ? '; ' + badPlace.slice(0, 4).join('; ') : ''));
const hoods = [...new Set((S1.nightSpots || []).map(x => x.neighborhood))];
info('fire-1 snapshot night-spot hoods: ' + JSON.stringify(hoods) + ' — cross-hood half ' + (hoods.length >= 2 ? (nonTravOwn > 0 ? 'read here: ' + nonTravOwn + ' non-traveler line(s) name their own hood\'s spot' : 'NOT shown on the sheet') : 'not readable on the sheet (fewer than 2 hoods): contentLedgerCompose.test.js'));
// A4
const bars = logLines(C1, 120, /game-week bars/);
ok('A4 fire 1 log: game-week bars N > 0', bars.some(s => /game-week bars [1-9]/.test(s)), bars.map(s => s.slice(s.indexOf('game-week bars'))).join(' | '));
const bl = Object.fromEntries(T(C1, 'Business_Ledger').rows.map(r => [r.BIZ_ID, r]));
const archived = new Set(T(C1, 'Business_Archive').rows.map(r => String(r.BIZ_ID || r.BizId || Object.values(r)[0])));
const R1 = riley(C1, 120);
const spotsD = (R1.nl.spotDetails || []), restD = (R1.ef.restaurantDetails || []);
info('fire-1 night spots: ' + spotsD.map(x => x.name + ' (' + x.neighborhood + ', ' + x.bizId + (x.gameWeek ? ', gameWeek' : '') + ')').join('; '));
info('fire-1 restaurants: ' + restD.map(x => x.name + ' (' + x.neighborhood + ', ' + x.bizId + (x.gameWeek ? ', gameWeek' : '') + ')').join('; '));
const closingGw = spotsD.concat(restD).filter(x => x.gameWeek && (archived.has(x.bizId) || !bl[x.bizId]));
ok('A4 a moved spot and a moved restaurant lead the lists; none closing', spotsD.some(x => x.gameWeek) && restD.some(x => x.gameWeek) && closingGw.length === 0, 'spots gameWeek ' + spotsD.filter(x => x.gameWeek).length + ', restaurants gameWeek ' + restD.filter(x => x.gameWeek).length + ', closing ' + closingGw.length);
const fs1 = (S1.famousSeen || []);
const venSect = fs1.filter(x => x.bizId).map(x => x.venue + ' ' + x.bizId + ' sector ' + (bl[x.bizId] && bl[x.bizId].Sector));
ok('A4 sighting venues are evening-index sectors', fs1.filter(x => x.bizId).every(x => bl[x.bizId] && /fast food|quick service|nightlife|\bbar\b|lounge|club|hospitality|restaurant|dining|cafe|café|food|bakery|beverage|market/i.test(bl[x.bizId].Sector)), venSect.join('; ') || 'no sighting with a venue');
// A5
ok('A5 fire 1: tv[0] UNDOCKED, in snapshot.tv, first in Riley EveningMedia', R1.em.tv && R1.em.tv[0] === 'UNDOCKED' && (S1.tv || [])[0] === 'UNDOCKED', JSON.stringify(R1.em.tv && R1.em.tv.slice(0, 3)) + ' / snapshot ' + JSON.stringify(S1.tv));
// A7
const ct1 = T(C1, 'Content_Telemetry').rows.filter(x => cyc(x.Cycle) === 120).pop();
ok('A7 ECL skipped count unchanged after the Task 9 load (C120 → C121)', Number(ct1.Skipped) === Number(ct.Skipped), 'skipped ' + ct1.Skipped + ' → ' + ct.Skipped + ', lines ' + ct1.LineCount + ' → ' + ct.LineCount);
const k335 = ['evening.jackLondon#left the playoff watch party with hoarse', 'evening.nightlife#a bartender wipes down the counter, thei'];
ok('A7 rows 335 and 1166 eligible > 0 on fire 2', k335.every(k => el[k] > 0), k335.map(k => k + ' eligible ' + el[k] + ' draws ' + (dr[k] || 0)).join('; '));
// A8
const ee = newEE('cand-pre', C2);
ok('A8 no new Engine_Errors on the candidate (checkpoint info rows aside)', ee.filter(x => !/Checkpoint/i.test(x.Phase)).length === 0, ee.length + ' new: ' + ee.map(x => x.Phase).join(', '));
console.log(fails ? '\nFAILURES: ' + fails : '\nALL PASS'); process.exit(fails ? 1 : 0);
