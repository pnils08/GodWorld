'use strict';

const assert = require('assert');
const packagesApi = require('./newsroomWakePackages');

const packages = packagesApi.loadPackages();
const active = packagesApi.activePackages(packages);
assert.deepStrictEqual(active.map(row => row.key),
  ['freelance-firebrand', 'carmen-delaine', 'luis-navarro', 'trevor-shimizu', 'p-slayer', 'anthony-raines', 'elliot-marbury', 'hal-richmond', 'tanya-cruz', 'simon-leary', 'maria-keen', 'elliot-graye', 'mason-ortega', 'sharon-okafor', 'business-desk', 'kai-marston', 'rachel-torres', 'lila-mezran', 'angela-reyes', 'noah-tan', 'nia-rook', 'nia-rook-weekly', 'selena-grant', 'talia-finch', 'celeste-tran', 'tamsin-pruitt', 'ines-sorensen', 'farrah-del-rio']);

// pipeline.60 — Nia Rook's UNDOCKED show seat (own desk key, feed-built lane)
const nia = packages['nia-rook'];
assert.equal(nia.version, 'NIAROOK-UNDOCKED-3');
assert.equal(nia.seatFile, '.claude/agents/nia-rook/SEAT.md');   // pipeline.111 (builder 2026-11-24): what the show is and how the board works, no scripted voice
assert.equal(nia.reviewProfile.articleContract.opening, undefined);
assert.equal(nia.active, true);
assert.equal(nia.requiredDaily, true);
assert.equal(nia.assignment.desk, 'undocked');
assert.equal(nia.assignment.popid, 'POP-01076');
assert.equal(nia.packetContract, 'v2');
assert.equal(packagesApi.routeFor(nia, 'write').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 (ruled 2026-12-15: Haiku on the Anthropic API)
assert.equal(nia.reviewProfile.canonPolicy, 'load-bearing');

// (e) NEXT BUILD (2026-09-25) — Nia's weekly leaderboard/digest: own desk key
// (undocked-digest), NOT in the daily rota (requiredDaily false keeps it out
// of activeRotaCandidates() / rotaPool below), dispatched by direct
// --persona invocation on its own Saturday-morning crontab triple.
const niaWeekly = packages['nia-rook-weekly'];
assert.equal(niaWeekly.version, 'NIAROOK-UNDOCKED-WEEKLY-3');
assert.equal(niaWeekly.seatFile, '.claude/agents/nia-rook/SEAT.md');
assert.equal(niaWeekly.active, true);
assert.equal(niaWeekly.requiredDaily, false);
assert.equal(niaWeekly.assignment.desk, 'undocked-digest');
assert.equal(niaWeekly.assignment.popid, 'POP-01076');
assert.equal(niaWeekly.packetContract, 'v2');
assert.equal(packagesApi.routeFor(niaWeekly, 'write').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 (ruled 2026-12-15: Haiku on the Anthropic API)
assert.equal(niaWeekly.reviewProfile.canonPolicy, 'load-bearing');
assert.ok(nia.reviewProfile.canonBlockers.some(b => /video game/.test(b)));

const jax = packages['freelance-firebrand'];
assert.equal(jax.version, 'JAX-LEP2-4');
assert.equal(jax.seatFile, '.claude/agents/freelance-firebrand/SEAT.md');   // pipeline.111 (builder 2026-11-24)
assert.equal(jax.reviewProfile.articleContract.opening, undefined);   // no scripted opening or closing (builder 2026-11-24)
assert.equal(jax.reviewProfile.articleContract.closing, undefined);
assert.equal(jax.active, true);
assert.equal(jax.requiredDaily, true);
assert.equal(jax.assignment.name, 'Jax Caldera');
assert.equal(jax.assignment.popid, 'POP-00799');
assert.equal(jax.packetContract, 'v2');
assert.equal(packagesApi.routeFor(jax, 'angle').model, 'anthropic/claude-haiku-5.5');   // 2026-12-11: Jax's wake 1 to Haiku like the other Grok seats; wakes 2 and 3 stay Sonnet (2026-11-24)
assert.equal(jax.seatMemory, true);   // his own page, recall only
assert.equal(jax.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'anthropic/claude-sonnet-5.5')
assert.equal(packagesApi.routeFor(jax, 'write').model, 'x-ai/grok-4.3');   // infrastructure.21 (ruled 2026-12-17 after his DeepSeek piece printed as tool-call markup)
assert.equal(jax.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(jax.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
// Gate axis: real-world Oakland landmarks (Frank Ogawa), not "already on a sheet",
// and not BART — BART is a train in this city. Jax may name an in-world bar.
assert.ok(jax.reviewProfile.authorizedTexture.some(v => /named in-world spots welcome/.test(v)),
  'Jax may name an in-world spot');
assert.ok(jax.reviewProfile.authorizedTexture.some(v => v.includes('count of generic bar visits')));
assert.ok(!/not found in the ledger/i.test(JSON.stringify(jax.reviewProfile)),
  'ledger membership is not the gate axis');
assert.ok(jax.reviewProfile.textureConditions.some(v => /INTAKE BIZ/.test(v)),
  'a newly named in-world spot mints rather than failing');
const slayer = packages['p-slayer'];
assert.ok(!/not found in the supplied record/i.test(JSON.stringify(slayer.reviewProfile)),
  'P Slayer is not gated on ledger membership');
assert.ok(jax.reviewProfile.textureConditions.some(v => v.includes('backend-composed')));
assert.ok(jax.reviewProfile.canonBlockers.some(v => v.includes('official inaction')));

const carmen = packages['carmen-delaine'];
assert.equal(carmen.version, 'CARMEN-LEP2-4');
assert.equal(carmen.seatFile, '.claude/agents/carmen-delaine/SEAT.md');   // pipeline.111 (builder 2026-11-23)
assert.equal(carmen.seatReasoning, 'medium');   // builder 2026-11-24: "turn her thinking on to medium effort"
assert.equal(packagesApi.sourcingFor(carmen), 'offices');
assert.equal(carmen.requiredDaily, true);
assert.equal(carmen.assignment.desk, 'civic');
assert.equal(carmen.assignment.name, 'Carmen Delaine');
assert.equal(carmen.assignment.popid, 'POP-00011');
assert.equal(carmen.packetContract, 'v2');
assert.equal(packagesApi.routeFor(carmen, 'angle').model, 'anthropic/claude-sonnet-5.5');
assert.equal(carmen.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'deepseek/deepseek-v4.1-flash-1017')
assert.equal(packagesApi.routeFor(carmen, 'write').model, 'anthropic/claude-sonnet-5.5');
assert.equal(carmen.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(carmen.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(carmen.reviewProfile.textureConditions, []);

const luis = packages['luis-navarro'];
assert.equal(luis.version, 'LUIS-LEP2-4');
assert.equal(luis.seatFile, '.claude/agents/luis-navarro/SEAT.md');   // pipeline.111 (builder 2026-11-24)
assert.equal(luis.seatReasoning, 'medium');
assert.equal(luis.requiredDaily, true);
assert.equal(luis.assignment.desk, 'civic');
assert.equal(luis.assignment.name, 'Luis Navarro');
assert.equal(luis.assignment.popid, 'POP-00636');
assert.equal(luis.assignment.beatDomain, 'CIVIC');
assert.equal(luis.packetContract, 'v2');
assert.equal(packagesApi.routeFor(luis, 'angle').model, 'anthropic/claude-haiku-5.5');   // builder 2026-11-24: "yes to haiku" (a different voice from Carmen's Sonnet)
assert.equal(luis.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'deepseek/deepseek-v4.1-flash-1017')
assert.equal(packagesApi.routeFor(luis, 'write').model, 'anthropic/claude-haiku-5.5');
assert.equal(luis.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(luis.reviewProfile.articleContract.targetWords, 'evidence-bounded');
assert.deepStrictEqual(luis.reviewProfile.textureConditions, []);
assert.ok(luis.reviewProfile.canonBlockers.some(v => v.includes('invented response or silence')));

// pipeline.111 (builder 2026-11-24): Farrah Del Rio's opinion column, a new seat on the Sharon mold
const farrah = packages['farrah-del-rio'];
assert.equal(farrah.version, 'FARRAH-LEP2-1');
assert.equal(farrah.seatFile, '.claude/agents/farrah-del-rio/SEAT.md');
assert.equal(farrah.seatReasoning, 'medium');
assert.equal(farrah.assignment.popid, 'POP-00161');
assert.deepStrictEqual(farrah.reviewProfile.textureConditions, []);

// pipeline.111 (builder 2026-11-24): Tamsin and Ines on seat files; the scripted opening, closing and voice off
assert.equal(packages['tamsin-pruitt'].seatFile, '.claude/agents/tamsin-pruitt/SEAT.md');
assert.equal(packages['ines-sorensen'].seatFile, '.claude/agents/ines-sorensen/SEAT.md');
assert.equal(packages['ines-sorensen'].reviewProfile.articleContract.opening, undefined);

const trevor = packages['trevor-shimizu'];
assert.equal(trevor.version, 'TREVOR-LEP2-3');
assert.equal(trevor.requiredDaily, true);
assert.equal(trevor.assignment.desk, 'civic');
assert.equal(trevor.assignment.name, 'Trevor Shimizu');
assert.equal(trevor.assignment.popid, 'POP-00155');
assert.equal(trevor.assignment.beatDomain, 'INFRASTRUCTURE');
assert.equal(trevor.packetContract, 'v2');
assert.equal(packagesApi.routeFor(trevor, 'angle').model, 'anthropic/claude-haiku-5.5');   // pipeline.111 (builder 2026-11-23)   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(trevor.seatFile, '.claude/agents/trevor-shimizu/SEAT.md');
assert.equal(trevor.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'deepseek/deepseek-v4.1-flash-1017')
assert.equal(packagesApi.routeFor(trevor, 'write').model, 'deepseek/deepseek-v4.1-flash-1017');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(trevor.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(trevor.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(trevor.reviewProfile.textureConditions, []);

const pSlayer = packages['p-slayer'];
assert.equal(pSlayer.version, 'PSLAYER-LEP2-2');
assert.equal(pSlayer.requiredDaily, true);
assert.equal(pSlayer.assignment.desk, 'sports');
assert.equal(pSlayer.assignment.name, 'P Slayer');
assert.equal(pSlayer.assignment.popid, 'POP-00008');
assert.equal(pSlayer.packetContract, 'v2');
assert.equal(packagesApi.routeFor(pSlayer, 'angle').model, 'anthropic/claude-haiku-5.5');   // pipeline.111 (2026-11-25): Haiku plans, Grok writes
assert.equal(pSlayer.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'meta-llama/llama-4-maverick')
assert.equal(packagesApi.routeFor(pSlayer, 'write').model, 'x-ai/grok-4.3');
assert.equal(pSlayer.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(pSlayer.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(pSlayer.reviewProfile.textureConditions, []);   // pipeline.111: the seat file, facts-only gate
assert.equal(pSlayer.seatFile, '.claude/agents/p-slayer/SEAT.md');

// pipeline.111 (builder 2026-11-25): Talia on her seat file — Luna plans and writes, Maverick interviews; facts-only gate
const talia = packages['talia-finch'];
assert.equal(talia.version, 'TALIA-OAKS-2');
assert.equal(talia.seatFile, '.claude/agents/talia-finch/SEAT.md');
assert.equal(talia.seatMemory, true);
assert.equal(packagesApi.routeFor(talia, 'angle').model, 'openai/gpt-5.6-luna');
assert.equal(talia.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'meta-llama/llama-4-maverick')
assert.equal(packagesApi.routeFor(talia, 'write').model, 'openai/gpt-5.6-luna');
assert.deepStrictEqual(talia.reviewProfile.textureConditions, []);
assert.ok(!talia.reviewProfile.canonBlockers.some(v => /Chicago|the A's as the subject/.test(v)));

const anthony = packages['anthony-raines'];
assert.equal(anthony.version, 'ANTHONY-LEP2-4');
assert.equal(packagesApi.sourcingFor(anthony), 'records');
assert.equal(anthony.active, true);
assert.equal(anthony.requiredDaily, true);
assert.equal(anthony.assignment.desk, 'sports');
assert.equal(anthony.assignment.name, 'Anthony Raines');
assert.equal(anthony.assignment.popid, 'POP-00017');
assert.equal(anthony.assignment.beatDomain, 'SPORTS_ANALYTICS');
assert.equal(anthony.packetContract, 'v2');
assert.equal(packagesApi.routeFor(anthony, 'angle').model, 'anthropic/claude-sonnet-5.5');   // pipeline.111 (2026-11-24): morning matches the writing
assert.equal(anthony.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'anthropic/claude-sonnet-5.5')
assert.equal(packagesApi.routeFor(anthony, 'write').model, 'anthropic/claude-sonnet-5.5'); // 2026-10-19: tools on, lead analytic seat
assert.equal(anthony.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(anthony.reviewProfile.textureConditions, []);   // pipeline.111: the seat file
assert.ok(anthony.reviewProfile.canonBlockers.some(v => v.includes('wrong player')));

// pipeline.126 Task 2 (2026-12-15): Selena's seat from Anthony's mold; her morning on Haiku 5.5 (builder 2026-12-16, as the other seat mornings)
const selena = packages['selena-grant'];
assert.equal(selena.version, 'SELENA-OAKS-3');
assert.equal(selena.reviewProfile.id, 'selena-grant-oaks-v2');
assert.equal(selena.seatFile, '.claude/agents/selena-grant/SEAT.md');
assert.equal(selena.seatMemory, true);
assert.equal(selena.seatDossier, true);
assert.equal(selena.rosterTabs, true);
assert.equal(selena.writerTools.maxToolCalls, 6);
assert.equal(packagesApi.routeFor(selena, 'angle').model, 'anthropic/claude-haiku-5.5');
assert.equal(packagesApi.routeFor(selena, 'write').model, 'openai/gpt-5.6-luna');
const hal = packages['hal-richmond'];
assert.equal(hal.version, 'HAL-LEP2-4');
assert.equal(packagesApi.sourcingFor(hal), 'records');
// One sourcing mode per registered package (builder ruling 2026-10-01).
for (const key of ['anthony-raines', 'selena-grant', 'hal-richmond', 'elliot-marbury']) {
  assert.equal(packagesApi.sourcingFor(packages[key]), 'records', key + ' interviews nobody');
}
assert.equal(packagesApi.sourcingFor(packages['trevor-shimizu']), 'workplace');
const modeKeys = {
  offices: ['carmen-delaine', 'luis-navarro', 'rachel-torres'],
  workplace: ['trevor-shimizu', 'angela-reyes', 'mason-ortega', 'business-desk'],
  named: ['lila-mezran', 'tanya-cruz', 'simon-leary', 'elliot-graye', 'kai-marston', 'nia-rook', 'nia-rook-weekly', 'farrah-del-rio'],
  street: ['noah-tan', 'freelance-firebrand', 'p-slayer', 'talia-finch', 'maria-keen', 'sharon-okafor', 'celeste-tran', 'tamsin-pruitt', 'ines-sorensen'],
  records: ['anthony-raines', 'elliot-marbury', 'hal-richmond', 'selena-grant'],
};
assert.deepStrictEqual(Object.values(modeKeys).flat().sort(), Object.keys(packages).sort());
for (const [mode, keys] of Object.entries(modeKeys)) for (const key of keys) {
  assert.equal(packagesApi.sourcingFor(packages[key]), mode);
}
assert.equal(packagesApi.sourcingFor({}), 'named');
assert.throws(() => packagesApi.sourcingFor({ sourcing: 'people' }), /unknown sourcing mode/);
const marbury = packages['elliot-marbury'];
assert.equal(marbury.version, 'MARBURY-LEP2-2');
// pipeline.76 — Marbury is the one package with writer tools; every other package has none
assert.equal(marbury.writerTools.maxToolCalls, 6);
// pipeline.79 (builder 2026-10-15: "all Journalists should be graded") — every package is on the reward loop
const seats = Object.entries(packages).filter(([, v]) => v && v.persona);
assert(seats.length >= 25);
assert.deepStrictEqual(seats.filter(([, v]) => v.rewardLoop !== true).map(([k]) => k), []);
assert.throws(() => packagesApi.validatePackage(marbury.persona, Object.assign({}, marbury, { rewardLoop: 'yes' })), /rewardLoop/);
assert.deepStrictEqual(Object.entries(packages).filter(([, v]) => v && v.writerTools).map(([k]) => k), ['freelance-firebrand', 'carmen-delaine', 'luis-navarro', 'trevor-shimizu', 'p-slayer', 'anthony-raines', 'elliot-marbury', 'hal-richmond', 'simon-leary', 'maria-keen', 'elliot-graye', 'mason-ortega', 'sharon-okafor', 'business-desk', 'kai-marston', 'rachel-torres', 'lila-mezran', 'angela-reyes', 'noah-tan', 'nia-rook', 'nia-rook-weekly', 'selena-grant', 'talia-finch', 'celeste-tran', 'tamsin-pruitt', 'ines-sorensen', 'farrah-del-rio']); // registry order; Hal + Anthony: builder 2026-10-19; Jax + Carmen 2026-10-26; the rest 2026-10-27; Sharon 2026-11-21 (pipeline.111)
assert.equal(packages['hal-richmond'].writerTools.maxToolCalls, 6);
// pipeline.111: Celeste ran without her voice-file Essence ("archived only") and lost her read of why; builder 2026-11-22:
// "if taking out the voice file made her not sound like herself you can put it back" — it is back. The switch stays for any seat.
assert.equal(packages['celeste-tran'].seatEssence, undefined);
assert.equal(packages['celeste-tran'].seatFile, '.claude/agents/celeste-tran/SEAT.md');
assert.equal(packagesApi.routeFor(packages['celeste-tran'], 'angle').model, 'anthropic/claude-haiku-5.5');
assert.throws(() => packagesApi.validatePackage('kai-marston', Object.assign({}, packages['kai-marston'], { seatEssence: true })), /seatEssence/);
assert.throws(() => packagesApi.validatePackage('elliot-marbury', Object.assign({}, packages['elliot-marbury'], { rosterTabs: false })), /rosterTabs/);   // engine.394
// pipeline.111 (builder 2026-11-24): thinking effort per seat — low/medium/high, only on a seat-file seat
assert.throws(() => packagesApi.validatePackage('kai-marston', Object.assign({}, packages['kai-marston'], { seatReasoning: 'max' })), /seatReasoning/);
assert.throws(() => packagesApi.validatePackage('noah-tan', Object.assign({}, packages['noah-tan'], { seatFile: undefined, seatMemory: true })), /seatMemory/);
assert.throws(() => packagesApi.validatePackage('noah-tan', Object.assign({}, packages['noah-tan'], { seatFile: undefined, seatReasoning: 'medium' })), /seatReasoning/);
// pipeline.111 — Sharon wakes on her seat file; a seat file outside an agent folder is refused
assert.equal(packages['sharon-okafor'].seatFile, '.claude/agents/sharon-okafor/SEAT.md');
assert.throws(() => packagesApi.validatePackage('sharon-okafor', Object.assign({}, packages['sharon-okafor'], { seatFile: 'docs/x.md' })), /seatFile/);
assert.equal(packages['hal-richmond'].version, 'HAL-LEP2-4');
assert.throws(() => packagesApi.validatePackage(marbury.persona, Object.assign({}, marbury, { writerTools: { maxToolCalls: 9 } })), /writerTools/);
assert.equal(jax.writerTools.maxToolCalls, 6);
assert.equal(packages['carmen-delaine'].writerTools.maxToolCalls, 6);
const noToolsPkg = packages['tanya-cruz'];   // Noah (2026-11-23), P Slayer (2026-11-25) and Simon (2026-12-19, pipeline.126) gained tools; Tanya holds none
assert.throws(() => packagesApi.validatePackage(noToolsPkg.persona, Object.assign({}, noToolsPkg, { writerTools: { maxToolCalls: 6 } })), /writerTools is granted only to/);
assert.equal(marbury.assignment.popid, 'POP-00166');
assert.equal(packagesApi.routeFor(marbury, 'write').model, 'deepseek/deepseek-v4.1-flash-1017');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(hal.active, true);
assert.equal(hal.requiredDaily, true);
assert.equal(hal.assignment.desk, 'sports');
assert.equal(hal.assignment.name, 'Hal Richmond');
assert.equal(hal.assignment.popid, 'POP-00007');
assert.equal(hal.assignment.beatDomain, 'SPORTS_HISTORY');
assert.equal(hal.packetContract, 'v2');
assert.equal(packagesApi.routeFor(hal, 'angle').model, 'anthropic/claude-haiku-5.5');
assert.equal(hal.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'meta-llama/llama-4-maverick')
assert.equal(packagesApi.routeFor(hal, 'write').model, 'anthropic/claude-sonnet-5.5');
assert.equal(hal.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
// 2026-10-19: Hal rebuilt on the Origins of the Dynasty bar — the archive is read through the tools.
assert.match(hal.reviewProfile.purpose, /Origins of the Dynasty series is the bar/);
assert.ok(hal.reviewProfile.authorizedTexture.some(v => /nickname|locker row/i.test(v)));
assert.ok(hal.reviewProfile.canonBlockers.some(v => /origin, hometown, family, nickname/.test(v)));
assert.ok(hal.reviewProfile.canonBlockers.some(v => v.includes('real-world Oakland')));
assert.ok(!hal.reviewProfile.canonBlockers.some(v => v.includes('historical person')));

const tanya = packages['tanya-cruz'];
assert.equal(tanya.version, 'TANYA-LEP2-1');
assert.equal(tanya.active, true);
assert.equal(tanya.assignment.popid, 'POP-00014');
assert.equal(tanya.assignment.beatDomain, 'SPORTS_SIDELINE');
assert.equal(packagesApi.routeFor(tanya, 'angle').model, 'deepseek/deepseek-v4.1-flash-1017');
assert.equal(tanya.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.ok(tanya.reviewProfile.canonBlockers.some(v => v.includes('real-world Oakland venues')));
assert.ok(tanya.reviewProfile.authorizedTexture.some(v => /clubhouse/i.test(v)));

const simon = packages['simon-leary'];
assert.equal(simon.version, 'SIMON-LEP2-2');
assert.equal(simon.active, true);
assert.equal(simon.assignment.popid, 'POP-00016');
assert.equal(simon.assignment.beatDomain, 'SPORTS_LONG_VIEW');
assert.equal(packagesApi.routeFor(simon, 'angle').model, 'deepseek/deepseek-v4.1-flash-1017');
assert.equal(simon.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.equal(simon.seatFile, '.claude/agents/simon-leary/SEAT.md');   // pipeline.126 Task 5: free pick, interviews kept
assert.equal(simon.writerTools.maxToolCalls, 6);
assert.deepStrictEqual(simon.reviewProfile.textureConditions, []);
assert.ok(simon.reviewProfile.canonBlockers.some(v => v.includes('collective memory')));

const maria = packages['maria-keen'];
assert.equal(maria.version, 'MARIA-LEP2-2');
assert.equal(maria.active, true);
assert.equal(maria.assignment.popid, 'POP-00013');
assert.equal(maria.assignment.beatDomain, 'CULTURE_GROUND');
// pipeline.111 (builder 2026-11-21: "following the Sharon mold"): seat file, morning on her writer's model, the fact reviewer.
assert.equal(packagesApi.routeFor(maria, 'angle').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 media models (ruled 2026-12-14): morning on Haiku, write on DeepSeek V4.1 (was: morning on her writer's model)
assert.equal(packagesApi.routeFor(maria, 'write').model, 'deepseek/deepseek-v4.1-flash-1017');
assert.equal(maria.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'meta-llama/llama-4-maverick')
assert.equal(maria.seatFile, '.claude/agents/maria-keen/SEAT.md');
assert.equal(maria.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(maria.reviewProfile.textureConditions, []);
assert.ok(maria.reviewProfile.authorizedTexture.some(v => v.includes('as a witness')));
assert.deepStrictEqual(maria.reviewProfile.canonBlockers.map(v => v.split(':')[0].split(' (')[0]), ['an invented or altered location', 'an invented or altered citizen', 'an invented or altered data point']);
assert.equal(maria.rewardLoop, true);

const graye = packages['elliot-graye'];
assert.equal(graye.version, 'GRAYE-LEP2-3');
assert.equal(graye.active, true);
assert.equal(graye.assignment.popid, 'POP-00012');
assert.equal(graye.assignment.beatDomain, 'COMMUNITY');
// pipeline.111 (builder 2026-11-23: "1 - keep it 2 go 3 go"): seat file, morning on his writer's model, the fact reviewer.
assert.equal(packagesApi.routeFor(graye, 'angle').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(graye.seatFile, '.claude/agents/elliot-graye/SEAT.md');
assert.equal(graye.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(graye.reviewProfile.textureConditions, []);
assert.deepStrictEqual(graye.reviewProfile.canonBlockers.map(v => v.split(':')[0].split(' (')[0]), ['an invented or altered location', 'an invented or altered citizen', 'an invented or altered data point']);

const mason = packages['mason-ortega'];
assert.equal(mason.version, 'MASON-LEP2-2');
assert.equal(mason.active, true);
assert.equal(mason.assignment.popid, 'POP-00160');
assert.equal(mason.assignment.beatDomain, 'CULTURE');
// pipeline.111 (builder 2026-11-22: "mason next"): morning on his writer's model, seat file, the fact reviewer.
assert.equal(packagesApi.routeFor(mason, 'angle').model, 'anthropic/claude-haiku-5.5');
assert.equal(mason.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'deepseek/deepseek-v4.1-flash-1017')
assert.equal(mason.seatFile, '.claude/agents/mason-ortega/SEAT.md');
assert.equal(mason.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(mason.reviewProfile.textureConditions, []);
assert.ok(mason.reviewProfile.authorizedTexture.some(v => v.includes('shadowing the line')));
assert.deepStrictEqual(mason.reviewProfile.canonBlockers.map(v => v.split(':')[0].split(' (')[0]), ['an invented or altered location', 'an invented or altered citizen', 'an invented or altered data point']);
assert.equal(mason.rewardLoop, true);

const sharon = packages['sharon-okafor'];
assert.equal(sharon.version, 'SHARON-LEP2-3');
assert.equal(sharon.active, true);
assert.equal(sharon.requiredDaily, true);
assert.equal(sharon.assignment.popid, 'POP-00159');
assert.equal(sharon.assignment.beatDomain, 'CULTURE');
assert.equal(packagesApi.routeFor(sharon, 'angle').model, 'openai/gpt-5.6-luna');   // builder 2026-11-21: "go" — her morning plan on the writer's model
assert.equal(sharon.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'meta-llama/llama-4-maverick')
assert.equal(packagesApi.routeFor(sharon, 'write').model, 'openai/gpt-5.6-luna');
assert.equal(sharon.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
// pipeline.111 (builder 2026-11-21: "loosen her reviewer to stick to facts about locations , citizens data points"):
// her visit is authorized texture; the blockers are a location, a citizen, a data point; no opening is set.
assert.deepStrictEqual(sharon.reviewProfile.textureConditions, []);
assert.ok(sharon.reviewProfile.authorizedTexture.some(v => v.includes('places she writes about')));
assert.deepStrictEqual(sharon.reviewProfile.canonBlockers.map(v => v.split(':')[0].split(' (')[0]), ['an invented or altered location', 'an invented or altered citizen', 'an invented or altered data point']);
assert.equal(sharon.reviewProfile.articleContract.opening, undefined);
assert.equal(sharon.rewardLoop, true);

const jordan = packages['business-desk'];
assert.equal(jordan.version, 'JORDAN-LEP2-3');
assert.equal(jordan.requiredDaily, true);
assert.equal(jordan.assignment.desk, 'business');
assert.equal(jordan.assignment.name, 'Jordan Velez');
assert.equal(jordan.assignment.popid, 'POP-00153');
assert.equal(jordan.assignment.beatDomain, 'ECONOMIC');
assert.equal(jordan.packetContract, 'v2');
// pipeline.111 (builder 2026-11-22: "be curius if sonnet 5.5 would be sufficient? yes follow pattern"): morning and write on Sonnet 5.5.
assert.equal(packagesApi.routeFor(jordan, 'angle').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(jordan.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'deepseek/deepseek-v4.1-flash-1017')
assert.equal(packagesApi.routeFor(jordan, 'write').model, 'thinkingmachines/inkling-2-small');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(jordan.seatFile, '.claude/agents/business-desk/SEAT.md');
assert.equal(jordan.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(jordan.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(jordan.reviewProfile.textureConditions, []);
assert.deepStrictEqual(jordan.reviewProfile.canonBlockers.map(v => v.split(':')[0].split(' (')[0]), ['an invented or altered location', 'an invented or altered citizen', 'an invented or altered data point']);

const kai = packages['kai-marston'];
assert.equal(kai.version, 'KAI-LEP2-2');
assert.equal(kai.requiredDaily, true);
assert.equal(kai.assignment.desk, 'culture');
assert.equal(kai.assignment.name, 'Kai Marston');
assert.equal(kai.assignment.popid, 'POP-00158');
assert.equal(kai.assignment.beatDomain, 'CULTURE');
assert.equal(kai.packetContract, 'v2');
assert.equal(packagesApi.routeFor(kai, 'angle').model, 'anthropic/claude-haiku-5.5');   // pipeline.111: morning on his writer's model
assert.equal(kai.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'meta-llama/llama-4-maverick')
assert.equal(packagesApi.routeFor(kai, 'write').model, 'anthropic/claude-haiku-5.5');
assert.equal(kai.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(kai.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
// pipeline.111 (builder 2026-11-22): seat file, the fact reviewer, his presence in the room authorized, still graded.
assert.equal(kai.seatFile, '.claude/agents/kai-marston/SEAT.md');
assert.deepStrictEqual(kai.reviewProfile.textureConditions, []);
assert.ok(kai.reviewProfile.authorizedTexture.some(v => v.includes('in the room')));
assert.deepStrictEqual(kai.reviewProfile.canonBlockers.map(v => v.split(':')[0].split(' (')[0]), ['an invented or altered location', 'an invented or altered citizen', 'an invented or altered data point']);
assert.equal(kai.rewardLoop, true);

const rachel = packages['rachel-torres'];
assert.equal(rachel.version, 'RACHEL-LEP2-3');
assert.equal(rachel.seatFile, '.claude/agents/rachel-torres/SEAT.md');   // pipeline.111 (builder 2026-11-23)
assert.equal(packagesApi.routeFor(rachel, 'angle').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(rachel.assignment.popid, 'POP-00057');
assert.equal(rachel.assignment.beatDomain, 'SAFETY');
assert.equal(packagesApi.routeFor(rachel, 'write').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 (ruled 2026-12-15: Haiku on the Anthropic API after her DeepSeek read)
assert.equal(rachel.reviewProfile.canonPolicy, 'load-bearing');
assert.equal(rachel.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.ok(rachel.reviewProfile.canonBlockers.some(v => v.includes('an invented or altered data point')));

const lila = packages['lila-mezran'];
assert.equal(lila.version, 'LILA-LEP2-3');
assert.equal(lila.requiredDaily, true);
assert.equal(lila.assignment.name, 'Dr. Lila Mezran');
assert.equal(lila.assignment.popid, 'POP-00154');
assert.equal(lila.assignment.beatDomain, 'HEALTH');
assert.equal(packagesApi.routeFor(lila, 'angle').model, 'anthropic/claude-haiku-5.5');   // pipeline.111 (builder 2026-11-23)   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(lila.seatFile, '.claude/agents/lila-mezran/SEAT.md');
assert.equal(lila.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'deepseek/deepseek-v4.1-flash-1017')
assert.equal(packagesApi.routeFor(lila, 'write').model, 'thinkingmachines/inkling-2-small');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(lila.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(lila.reviewProfile.textureConditions, []);

const angela = packages['angela-reyes'];
assert.equal(angela.version, 'ANGELA-LEP2-3');
assert.equal(angela.seatFile, '.claude/agents/angela-reyes/SEAT.md');   // pipeline.111 (builder 2026-11-23)
assert.equal(angela.requiredDaily, true);
assert.equal(angela.assignment.name, 'Angela Reyes');
assert.equal(angela.assignment.popid, 'POP-00156');
assert.equal(angela.assignment.beatDomain, 'EDUCATION');
assert.equal(packagesApi.routeFor(angela, 'angle').model, 'anthropic/claude-haiku-5.5');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(angela.models.report, undefined);   // D9 (infrastructure.21 Task 2 cut 2): the report slot left the package — the citizen answers on their own model (was 'deepseek/deepseek-v4.1-flash-1017')
assert.equal(packagesApi.routeFor(angela, 'write').model, 'deepseek/deepseek-v4.1-flash-1017');   // infrastructure.21 media models (ruled 2026-12-14)
assert.equal(angela.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(angela.reviewProfile.textureConditions, []);

const noah = packages['noah-tan'];
assert.equal(noah.version, 'NOAH-LEP2-2');
assert.equal(noah.assignment.popid, 'POP-00157');
assert.equal(noah.assignment.beatDomain, 'ENVIRONMENT');
// pipeline.111 (builder 2026-11-23: "Same approach as the rest"): seat file, morning on his writer's model, the fact reviewer.
assert.equal(packagesApi.routeFor(noah, 'angle').model, 'anthropic/claude-haiku-5.5');
assert.equal(noah.seatFile, '.claude/agents/noah-tan/SEAT.md');
assert.equal(noah.reviewProfile.articleContract.renderMode, 'SOURCE_BRIEF');
assert.deepStrictEqual(noah.reviewProfile.textureConditions, []);

const gate = packagesApi.gateAssignments([
  { desk: 'civic', name: 'Jax Caldera', persona: 'freelance-firebrand' },
  { desk: 'civic', name: 'Carmen Delaine', persona: 'carmen-delaine' },
  { desk: 'sports', name: 'P Slayer', persona: 'p-slayer' },
  { desk: 'sports', name: 'Anthony Raines', persona: 'anthony-raines' },
  { desk: 'business', name: 'Jordan Velez', persona: 'business-desk' },
  { desk: 'culture', name: 'TEST-ONLY Unpackaged Reporter', persona: 'test-only' },
], packages);
assert.equal(gate.eligible.length, 5);
assert.equal(gate.eligible[0].wakePackage, 'JAX-LEP2-4');
assert.equal(gate.eligible[1].wakePackage, 'CARMEN-LEP2-4');
assert.equal(gate.eligible[2].wakePackage, 'PSLAYER-LEP2-2');
assert.equal(gate.eligible[3].wakePackage, 'ANTHONY-LEP2-4');
assert.equal(gate.eligible[4].wakePackage, 'JORDAN-LEP2-3');
assert.deepStrictEqual(gate.skipped.map(row => row.name),
  ['TEST-ONLY Unpackaged Reporter']);
assert.ok(gate.skipped.every(row => row.reason === 'no-active-wake-package'));

assert.throws(() => packagesApi.routeFor(jax, 'publish'), /unknown wake stage/);
assert.throws(() => packagesApi.routeFor(jax, 'report'), /has no package model/);   // D9: report stays a wake stage, with no model
// D9: the validator refuses a report slot (or any models key outside angle / write), naming D9
assert.throws(() => packagesApi.validatePackage(jax.persona, Object.assign({}, jax, { models: Object.assign({}, jax.models, { report: { provider: 'openrouter', model: 'deepseek/deepseek-v4.1-flash-1017' } }) })),
  /models\.report is not allowed \(infrastructure\.21 D9/);
assert.throws(() => packagesApi.validatePackage(jax.persona, Object.assign({}, jax, { models: Object.assign({}, jax.models, { publish: { provider: 'openrouter', model: 'x/y' } }) })),
  /models\.publish is not allowed/);
assert.doesNotThrow(() => packagesApi.validatePackage(jax.persona, jax), 'angle + write alone is a valid package');
assert.throws(() => packagesApi.validatePackage('bad', { active: true }), /invalid wake package/);
// pipeline.89 — gate 'off': optional, only the value 'off'. Ines's seat, and Tamsin's.
{
  const gated = Object.entries(packagesApi.loadPackages ? packagesApi.loadPackages() : {}).filter(([, v]) => v && v.gate !== undefined).map(([k]) => k);
  assert.deepStrictEqual(gated, ['tamsin-pruitt', 'ines-sorensen']);
  const ok = Object.values(packagesApi.loadPackages()).find(v => v.persona === 'ines-sorensen');
  assert.doesNotThrow(() => packagesApi.validatePackage(ok.persona, Object.assign({}, ok, { gate: 'off' })));
  assert.throws(() => packagesApi.validatePackage(ok.persona, Object.assign({}, ok, { gate: 'on' })), /gate/);
  assert.throws(() => packagesApi.validatePackage(ok.persona, Object.assign({}, ok, { gate: true })), /gate/);
}
// pipeline.75 — thinFloor optional; when present, a positive integer
{
  const ok = JSON.parse(JSON.stringify(jax));
  assert.doesNotThrow(() => packagesApi.validatePackage(ok.persona, Object.assign({}, ok, { thinFloor: 40 })));
  assert.throws(() => packagesApi.validatePackage(ok.persona, Object.assign({}, ok, { thinFloor: 0 })), /thinFloor/);
  assert.throws(() => packagesApi.validatePackage(ok.persona, Object.assign({}, ok, { thinFloor: '40' })), /thinFloor/);
}

const { applyWakePackageGate, activeRotaCandidates, boundDailyAssignments,
  DAILY_QUOTAS } = require('./newsroom-fanout');
const runApi = require('./cron-desk-run');
const testCandidate = (pop, name, profile) => ({ pop, name, profile,
  mode: 'named', sourceKind: 'slice-row', evidence: { source: 'TEST-ONLY-slice', pop } });
const fixedTwo = [testCandidate('POP-90001', 'Test Civic One', 'Test profile one'),
  testCandidate('POP-90002', 'Test Civic Two', 'Test profile two')];
runApi.activateWakeContext(null, 'luis-navarro');
const packetAsks = runApi.collectQuoteAsks([
  { label: 'TEST-ONLY generic civic fallback', popids: ['POP-90003', 'POP-90004'] }
], { name: 'Luis Navarro', popid: 'POP-00636' }, {
  ref: 'TEST-ONLY-ASSIGNMENT', label: 'TEST-ONLY assigned investigation',
  popids: ['POP-90001', 'POP-90002'],
  citizens: ['Test Civic One (POP-90001)', 'Test Civic Two (POP-90002)']
}, {
  cycle: 999, desk: 'civic',
  sourcingPool: { mode: 'named', candidates: fixedTwo, officeRecords: [] },
  inputPacket: {
    v: 'LEP/2', wake: 'W1', actor: {}, task: {}, signal: {}, exposure: {
      candidates: fixedTwo
    }, known: [], limits: {}, output: {}
  },
  angleRead: { plan: { focus: 'TEST-ONLY focus', targets: [
    { pop: 'POP-90001', question: 'TEST-ONLY one?', basis: 'assignment' },
    { pop: 'POP-90002', question: 'TEST-ONLY two?', basis: 'assignment' }
  ], closeQuestion: 'TEST-ONLY close' } }
});
assert.deepStrictEqual(packetAsks.slice(0, 2).map(row => row.pop), ['POP-90001', 'POP-90002'],
  'assigned citizens must remain first in the completed quote pool');
assert.ok(!packetAsks.some(row => ['POP-90003', 'POP-90004'].includes(row.pop)),
  'Packet quote pool must not fill from the generic desk lane');
assert.equal(packetAsks[0].inputPacket.actor.name, 'Test Civic One');
assert.equal(packetAsks[0].inputPacket.exposure.self, 'Test profile one');
assert.equal(packetAsks[0].inputPacket.output.contract, 'CITIZEN_INTERVIEW/1');
assert.equal(packetAsks[0].interviewMode, true);
assert.equal(packetAsks[0].inputPacket.lattice, undefined,
  'Wake 2 must ask for citizen-authored speech, not backend lattice selection');
const cityBenchAsks = runApi.collectQuoteAsks([], {
  name: 'Luis Navarro', popid: 'POP-00636'
}, {
  ref: 'TEST-ONLY-ASSIGNMENT', label: 'TEST-ONLY city bench', hood: 'Downtown'
}, {
  cycle: 999, desk: 'civic',
  sourcingPool: { mode: 'named', candidates: [testCandidate('POP-91001', 'Test Affected', 'Test affected profile')], officeRecords: [] },
  inputPacket: {
    v: 'LEP/2', wake: 'W1', actor: {}, task: {}, signal: {}, exposure: {
      candidates: [
        testCandidate('POP-91001', 'Test Affected', 'Test affected profile'),
        { pop: 'POP-91002', name: 'Test Neighbor', profile: 'Test neighbor profile', why: 'same-hood-ledger' },
        { pop: 'POP-91003', name: 'Test Resident One', profile: 'Test city profile one', why: 'ledger-resident' },
        { pop: 'POP-91004', name: 'Test Resident Two', profile: 'Test city profile two', why: 'ledger-resident' }
      ]
    }, known: [], limits: {}, output: {}
  },
  angleRead: { plan: { focus: 'TEST-ONLY city focus', targets: [
    { pop: 'POP-91001', question: 'TEST-ONLY affected?', basis: 'assignment' }
  ], closeQuestion: 'TEST-ONLY close' } }
});
// Builder ruling 2026-09-30: only a citizen the story touched is asked. The
// same-hood neighbor and the two city residents are bystanders.
assert.deepStrictEqual(cityBenchAsks.map(row => row.pop),
  ['POP-91001'],
  'a bystander bench is never asked; the attached citizen is');
assert.match(cityBenchAsks[0].inputPacket.task.question, /^TEST-ONLY affected\?/,
  'the reporter\'s own question reaches its target');
const noOneAttached = runApi.collectQuoteAsks([], { name: 'Luis Navarro', popid: 'POP-00636' },
  { ref: 'TEST-ONLY-ASSIGNMENT', label: 'TEST-ONLY nobody attached', hood: 'Downtown' },
  { cycle: 999, desk: 'civic', sourcingPool: { mode: 'named', candidates: [], officeRecords: [] },
    inputPacket: { v: 'LEP/2', wake: 'W1', actor: {}, task: {}, signal: {},
    exposure: { candidates: [
      { pop: 'POP-91002', name: 'Test Neighbor', profile: 'Test neighbor profile', why: 'same-hood-ledger' }
    ] }, known: [], limits: {}, output: {} },
    angleRead: { plan: { focus: 'TEST-ONLY focus', targets: [], closeQuestion: 'TEST-ONLY close' } } });
assert.deepStrictEqual(noOneAttached, [], 'a story with nobody attached asks nobody');
// pipeline.121 (agy 2026-11-29 #1): the weekly digest's lane is its weekly slice — its record rides on .story
{
  const lines = runApi.undockedRecordLines([{ story: { ref: 'undocked-week:TEST-ONLY', angle: 'TEST-ONLY week angle', facts: ['TEST-ONLY fact one', 'TEST-ONLY fact two'] } }]);
  assert.deepStrictEqual(lines.map(l => l.text), ['TEST-ONLY week angle', 'TEST-ONLY fact one', 'TEST-ONLY fact two']);
  assert.ok(lines.every(l => l.src === 'undocked-week:TEST-ONLY'), 'each line names the week record as its source');
  assert.deepStrictEqual(runApi.undockedRecordLines([{ ref: 'r', handle: { angle: 'a', facts: ['f'] } }]).map(l => l.text), ['a', 'f'], 'the daily lane still reads its handle');
}
// pipeline.121 (builder 2026-11-29 "live interview"): a seat reporter's question to an official goes to the official live;
// an office record nobody asked stays a record (Carmen C117: three questions dropped for three statements)
{
  const office = (pop, name) => ({ pop, name, profile: name + ' profile', mode: 'offices', sourceKind: 'office-record', evidence: { source: 'TEST-ONLY-civic-voice', pop } });
  const offices = [office('POP-92001', 'Test Official One'), office('POP-92002', 'Test Official Two')];
  const art = (freeAngle) => Object.assign({ cycle: 999, desk: 'civic',
    sourcingPool: { mode: 'offices', candidates: offices, officeRecords: [] },
    inputPacket: { v: 'LEP/2', wake: 'W1', actor: {}, task: {}, signal: {}, exposure: { candidates: offices }, known: [], limits: {}, output: {} },
    angleRead: { plan: { focus: 'TEST-ONLY focus', targets: [{ pop: 'POP-92001', question: 'TEST-ONLY was it signed first?', basis: 'assignment' }], closeQuestion: 'x' } } },
    freeAngle ? { freeAngle } : {});
  const st = { ref: 'TEST-ONLY-OFFICES', label: 'TEST-ONLY offices story' };
  assert.deepStrictEqual(runApi.collectQuoteAsks([], { name: 'Luis Navarro', popid: 'POP-00636' }, st, art(null)), [],
    'a fixed-pool seat still reads office statements');
  const live = runApi.collectQuoteAsks([], { name: 'Luis Navarro', popid: 'POP-00636' }, st, art('free-rows'));
  assert.deepStrictEqual(live.map(r => r.pop), ['POP-92001'], 'the official the seat reporter asked is interviewed; the other is not');
}
runApi.activateWakeContext(null, 'p-slayer');
const fanAsks = runApi.collectQuoteAsks([], { name: 'P Slayer', popid: 'POP-00008' }, {
  ref: 'TEST-ONLY-SPORTS', label: 'TEST-ONLY no-hitter', popids: ['POP-90005'],
  hood: 'Downtown'
}, {
  cycle: 999, desk: 'sports',
  sourcingPool: { mode: 'street', candidates: [], officeRecords: [] },
  inputPacket: {
    v: 'LEP/2', wake: 'W1', actor: {}, task: {}, signal: { hood: 'Downtown' },
    exposure: { candidates: [] }, known: [], limits: {}, output: {}
  },
  angleRead: { plan: { focus: 'TEST-ONLY fan focus', targets: [], closeQuestion: 'TEST-ONLY close' } }
});
assert.deepStrictEqual(fanAsks, [], 'an empty W1 street pool remains empty despite story POPIDs');
const sourceFixture = {
  offices: { seat: 'rachel-torres', sourceKind: 'civic-worker',
    evidence: { source: 'output/beats/Employment_Roster.jsonl', bizId: 'BIZ-90001', topicId: 'INIT-900' } },
  workplace: { seat: 'trevor-shimizu', sourceKind: 'active-roster',
    evidence: { source: 'output/beats/Employment_Roster.jsonl', bizId: 'BIZ-90001', status: 'Active' } },
  named: { seat: 'lila-mezran', sourceKind: 'slice-row',
    evidence: { source: 'TEST-ONLY-slice', pop: 'POP-92001' } },
  street: { seat: 'noah-tan', sourceKind: 'life-line',
    evidence: { source: 'output/simulation_ledger_snapshot.jsonl', cycle: 999,
      line: 'C999 — [Weather] noticed Test Storm', entity: 'Test Storm', predicate: 'observe' } },
};
for (const [mode, fixture] of Object.entries(sourceFixture)) {
  runApi.activateWakeContext(null, fixture.seat);
  const candidate = { pop: 'POP-92001', name: 'Test Source', role: 'Test Director',
    profile: 'Test-only source', mode, sourceKind: fixture.sourceKind, evidence: fixture.evidence };
  const modeAsks = runApi.collectQuoteAsks([
    { label: 'TEST-ONLY wrong lane', popids: ['POP-92002'] }
  ], { name: 'Test Reporter', popid: 'POP-92003' },
  { ref: 'TEST-ONLY-ASSIGNMENT', label: 'TEST-ONLY sourcing', popids: ['POP-92002'] },
  { cycle: 999, desk: 'civic', sourcingPool: { mode, candidates: [candidate], officeRecords: [] },
    inputPacket: { v: 'LEP/2', wake: 'W1', actor: {}, task: {}, signal: {},
      exposure: { candidates: [candidate] }, known: [], limits: {}, output: {} },
    angleRead: { plan: { focus: 'TEST-ONLY focus', targets: [], closeQuestion: 'TEST-ONLY close' } } });
  assert.deepStrictEqual(modeAsks.map(a => a.pop), ['POP-92001'], mode + ' cannot fill from story or lane');
}
runApi.activateWakeContext(null, 'anthony-raines');
assert.deepStrictEqual(runApi.collectQuoteAsks([], { name: 'Test Reporter', popid: 'POP-92003' },
  { ref: 'TEST-ONLY-ASSIGNMENT', label: 'TEST-ONLY records', popids: ['POP-92002'] },
  { cycle: 999, desk: 'sports', sourcingPool: { mode: 'records', candidates: [], officeRecords: [] },
    inputPacket: { exposure: { candidates: [] } } }), [], 'records has no interview fallback');
const approaches = {
  civic: 'generic civic',
  sports: 'generic sports',
  culture: 'generic culture',
  business: 'generic business',
  'freelance-firebrand': 'Jax accountability',
  'carmen-delaine': 'Carmen civic ledger',
  'luis-navarro': 'Luis investigation record',
  'trevor-shimizu': 'Trevor systems warning',
  'p-slayer': 'P Slayer fan heat',
  'anthony-raines': 'Anthony analytic board',
  'hal-richmond': 'Hal historical continuity',
  'tanya-cruz': 'Tanya sideline record',
  'simon-leary': 'Simon long-view structure',
  'maria-keen': 'Maria neighborhood ground',
  'elliot-graye': 'Graye faith ground',
  'mason-ortega': 'Mason kitchen ground',
  'sharon-okafor': 'Sharon behavior ground',
  'business-desk': 'Jordan storefront ledger',
  'kai-marston': 'Kai arts pulse',
  'rachel-torres': 'Rachel public safety',
  'lila-mezran': 'Lila health service',
  'angela-reyes': 'Angela education stability',
  'noah-tan': 'Noah weather ground',
};

const rotaPool = activeRotaCandidates(packages);
assert.equal(rotaPool.length, 27); // + elliot-marbury (2026-09-30); + Tamsin Pruitt, Ines Sorensen (pipeline.73, landed 2026-10-19); + Farrah Del Rio (pipeline.111, 2026-11-24)
assert.deepStrictEqual(
  Object.fromEntries(Object.keys(DAILY_QUOTAS).map(desk => [desk,
    rotaPool.filter(row => row.desk === desk).length])),
  { civic: 9,   // + Farrah Del Rio (pipeline.111, 2026-11-24)
  sports: 8, culture: 7, business: 1, undocked: 1 }); // celeste-tran's desk is 'wire', outside DAILY_QUOTAS' known buckets; Tamsin + Ines are culture (COMMUNITY)

// The daily selector supplies at most the declared 2/2/1/1 seats. The package
// gate normalizes those selected identities but cannot insert the other active
// packages or consume another desk's capacity.
const selected = [
  Object.assign({ story: { ref: 'TEST-CIVIC-ONE' } }, carmen.assignment, { persona: 'carmen-delaine' }),
  Object.assign({ story: { ref: 'TEST-CIVIC-TWO' } }, luis.assignment, { persona: 'luis-navarro' }),
  Object.assign({ story: { ref: 'TEST-SPORTS-ONE' } }, pSlayer.assignment, { persona: 'p-slayer' }),
  Object.assign({ story: { ref: 'TEST-SPORTS-TWO' } }, anthony.assignment, { persona: 'anthony-raines' }),
  Object.assign({ story: { ref: 'TEST-CULTURE' } }, kai.assignment, { persona: 'kai-marston' }),
  Object.assign({ story: { ref: 'TEST-BUSINESS' } }, jordan.assignment, { persona: 'business-desk' }),
  Object.assign({ story: { ref: 'TEST-UNDOCKED' } }, nia.assignment, { persona: 'nia-rook' }),
];
const bounded = applyWakePackageGate(selected, approaches, packages);
assert.equal(bounded.assignments.length, 7);
assert.deepStrictEqual(bounded.pinned, []);
assert.deepStrictEqual(bounded.skipped, []);
assert.deepStrictEqual(
  Object.fromEntries(Object.keys(DAILY_QUOTAS).map(desk => [desk,
    bounded.assignments.filter(row => row.desk === desk).length])),
  DAILY_QUOTAS);
assert.equal(bounded.assignments[0].approach, 'Carmen civic ledger');
assert.equal(bounded.assignments[0].story.ref, 'TEST-CIVIC-ONE');
assert.equal(bounded.assignments[5].wakePackage, 'JORDAN-LEP2-3');

const staleSeat = applyWakePackageGate(selected.concat({
  desk: 'culture', name: 'TEST-ONLY Unpackaged Reporter', persona: 'test-only', popid: 'POP-99999'
}), approaches, packages);
assert.equal(staleSeat.assignments.length, 7);
assert.deepStrictEqual(staleSeat.skipped.map(row => row.name),
  ['TEST-ONLY Unpackaged Reporter']);

const oversizedSavedRota = applyWakePackageGate([
  Object.assign({}, noah.assignment, { persona: 'noah-tan' }),
  Object.assign({}, angela.assignment, { persona: 'angela-reyes' }),
  Object.assign({}, lila.assignment, { persona: 'lila-mezran' }),
  Object.assign({}, rachel.assignment, { persona: 'rachel-torres' }),
  Object.assign({ story: { ref: 'TEST-JAX-SEED' } }, jax.assignment,
    { persona: 'freelance-firebrand' }),
  Object.assign({ story: { ref: 'TEST-LUIS-SEED' } }, luis.assignment,
    { persona: 'luis-navarro' }),
  Object.assign({ story: { ref: 'TEST-SPORTS-SEED' } }, pSlayer.assignment,
    { persona: 'p-slayer' }),
  Object.assign({ story: { ref: 'TEST-CULTURE-SEED' } }, kai.assignment,
    { persona: 'kai-marston' }),
  Object.assign({ story: { ref: 'TEST-BUSINESS-SEED' } }, jordan.assignment,
    { persona: 'business-desk' }),
], approaches, packages).assignments;
const runtimeBound = boundDailyAssignments(oversizedSavedRota);
assert.deepStrictEqual(runtimeBound.assignments.map(row => row.persona), [
  'freelance-firebrand', 'luis-navarro', 'p-slayer', 'kai-marston', 'business-desk'
]);
assert.equal(runtimeBound.dropped.length, 4);
assert.ok(runtimeBound.assignments.length <=
  Object.values(DAILY_QUOTAS).reduce((sum, value) => sum + value, 0));

console.log('newsroomWakePackages.test.js: PASS');
