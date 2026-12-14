const { load } = require('./tabdiff.js');
const T = (l, t) => { try { return load(l, t + '.json.gz'); } catch (e) { return null; } };
const objs = (t) => (t ? t.slice(1).map((r) => Object.fromEntries(t[0].map((h, i) => [h, r[i]]))) : []);
for (const arm of ['a120', 'c120']) {
  const hk = objs(T(arm + '-post', 'Story_Hook_Deck')).filter((r) => String(r.Cycle) === '120' && /^HOUSING_/.test(String(r.HookType)));
  console.log(arm, 'housing hooks', hk.length, hk.map((h) => `${h.Neighborhood}|${h.Domain}|${h.SuggestedDesks}|${h.SuggestedJournalist}|p${h.Priority}`).join(' ; '));
  const seeds = objs(T(arm + '-post', 'Story_Seed_Deck')).filter((r) => String(r.Cycle) === '120' && /housing (pressure|demand)/i.test(JSON.stringify(r)));
  console.log(arm, 'seeds naming it', seeds.length, seeds.slice(0, 2).map((s) => JSON.stringify(s).slice(0, 260)).join('\n   '));
  const lh = objs(T(arm + '-post', 'LifeHistory_Log')).filter((r) => String(r.Cycle) === '120');
  const ns = lh.filter((r) => /pricing a move off the block|counted the moving trucks/.test(JSON.stringify(r)));
  console.log(arm, 'drafter stub lines in the life log', ns.length, '| state:housing tags', lh.filter((r) => /state:housing/.test(String(r.EventTag))).length);
  const ecl = objs(T(arm + '-pre', 'Event_Content_Ledger'));
  const disp = ecl.filter((r) => /displacement/.test(String(r.Conditions)));
  const by = {}; disp.forEach((r) => { const k = r.PoolKey + ' | active ' + r.Active; by[k] = (by[k] || 0) + 1; });
  console.log(arm, 'ECL rows', ecl.length, 'with a displacement condition', disp.length, JSON.stringify(by));
  disp.slice(0, 4).forEach((r) => console.log('   ', r.PoolKey, '|', r.Text, '|', r.Conditions));
}
