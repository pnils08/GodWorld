// lib/mags.searchDisk.test.js — the in-world disk search must never serve the
// compare sandbox as the record. Only a gate-passed draft in staged/ is canon
// (builder 2026-10-20); packets, A/B arms, samples, flagged drafts, sidecars and
// wake state stay out (pipeline.89 first-run read, 2026-10-27). pipeline.91: it
// reads the city's named shelves only — docs/, the lanes' output folders and the
// project papers filed in the archive stay out, and a new folder starts closed.
const assert = require('assert');
const { isCanonSearchPath, modelFreeStem } = require('./mags');

const keep = [
  'editions/cycle_pulse_edition_92.txt',
  'archive/articles/c69_general_unknown_oakland-tribune.txt',
  'archive/non-articles/truesource_pop-00126.txt',
  'output/simulation_ledger_snapshot.jsonl',
  'output/world_summary_c113.md',
  'output/engine_audit_c113.json',
  'output/cron-compare/staged/civic_c112_luis-navarro_packet-v2_anthropic-claude-sonnet-5-5.staged.md',
  'archive/editions/Cycle_1-69_The_Cycle_Pulse_Text_Mirror_Full_2026-01-01.txt',
  'archive/non-articles/unknown/INVESTIGATIONS _ Luis Navarro.txt',
  'archive/non-articles/data/A_S UNIVERSE STATCAST PLAYER CARD v1.0 BENJI DILLON.txt',
  'archive/articles/cXX_sports_unknown_mike-paulson-part-i-the-carpenter-s-line-finalized.txt',
  'output/beats/Business_Ledger.jsonl',
  'output/citizen_pages/index.jsonl',
  'output/city-civic-database/initiatives/baylight/decisions_c105.json',
  'output/civic-voice/council_d9_c105.json',
  'output/civis-journal/civis_journal_c110.md',
  'output/exchanges/exchange_c103_2026-08-11_interview.md',
  'output/spacemolt-show/feed/c113.json',
];
const drop = [
  'output/cron-compare/staged-packets/civic_c113_trevor-shimizu_packet-v2_openai-gpt-5-6-luna.staged.packet.json',
  'output/cron-compare/sm-canon-test/civic_c113_trevor-shimizu_packet-v2_openai-gpt-5-6-luna.b.state.json',
  'output/cron-compare/samples/culture_c100_ungated.md',
  'output/cron-compare/flagged/civic_c111_rachel-torres_packet-v2.md',
  'output/cron-compare/civic_c113_luis-navarro_packet-v2_anthropic-claude-sonnet-5-5.md',
  'output/cron-compare/civic_c113_luis-navarro_packet-v2_anthropic-claude-sonnet-5-5.rhea.json',
  'output/cron-compare/civic_c113_luis-navarro_packet-v2_story.md',
  'output/cron-compare/staged/not-a-draft.packet.json',
  'output/cron-compare/staged/nested/x.staged.md',
  // pipeline.91: the build's papers, wherever they sit
  'docs/plans/2026-09-21-care-and-justice-system.md',
  'docs/mags-corliss/legacy-memories/NOTES_TO_SELF.md',
  'docs/canon/INSTITUTIONS.md',
  'output/kimi/2026-09-19-engine240-review.md',
  'output/engine-sheet/2026-10-30-r31-bench.log.txt',
  'output/codex/HANDOFF.md',
  'output/antigravity/2026-10-19-review-engine214-prod-candidate.md',
  'output/grok/media-audit-c104-proposed-fixes.md',
  'output/audit-reports/cascade-audit-2026-08-08.md',
  'output/notebooklm/daily/c113/fa4b7b5e9fff/source-pack.md',
  'output/desk-briefings/business_archive_c105.md',
  'output/production_log_c113.md',
  'output/execution_log_c112.txt',
  'output/engine_review_c112.md',
  'output/agent_engine-wiring_2026-10-01T00-00-00.md',
  'output/spacemolt-show/episodes/undocked-pop00775-Y3C8.log',
  'output/spacemolt-show/missions/undocked-pop00775.txt',
  'output/cron-civic/packets/civic-office-mayor_pending_decisions_c111.md',
  'output/initiative-packets/baylight_c109.json',
  'output/desk-packets/base_context.json',
  'output/desk-packets/citizen_archive.json',
  'output/slices/c108/hal.md',
  'output/slices/c108/civic-domain.md',
  'output/beats/meta.json',
  'output/beats/prev/meta.json',
  'output/citizen_pages/meta.json',
  'output/city-civic-database/clerk_audit_c105.json',
  'output/city-civic-database/initiatives/_candidates/candidates_c108.json',
  'output/a-new-lane-nobody-named-yet/notes.md',
  'output/world_summary_c113.md.bak',
  'output/simulation_ledger_snapshot.meta.json',
  'archive/ARTICLE_INDEX.jsonl',
  'archive/drive-manifest.json',
  'archive/articles/cXX_general_unknown_godworld-realism-audit-report.txt',
  'archive/articles/cXX_general_unknown_autogen-integration-plan-for-godworld.txt',
  'archive/articles/cXX_general_unknown_story-narrative-enhancement-plan-godworld-v3.txt',
  'archive/articles/cXX_general_unknown_es5-write-intent-migration-status.txt',
  'archive/articles/cXX_chicago_unknown_archived-critical-issues-fixed-remaining-tech-debt.txt',
  'archive/articles/cXX_civic_unknown_archived-open-items-moved-to-docs-engine-project-s.txt',
  'archive/non-articles/unknown/WEEK1_DEPLOY.md',
  'archive/non-articles/unknown/OPENCLAW_INTEGRATION.md',
  'archive/non-articles/templates/CYCLE_PULSE_TEMPLATE.md',
  'editions/SUPPLEMENTAL_TEMPLATE.md',
  'editions/CYCLE_PULSE_TEMPLATE.md',
];
for (const p of keep) assert.strictEqual(isCanonSearchPath(p), true, 'should keep ' + p);
for (const p of drop) assert.strictEqual(isCanonSearchPath(p), false, 'should drop ' + p);

// ---- Everything below runs against a fixture city built in a temp dir, so the answers do not move
// when the live corpus grows (a new desk's staged drafts, more editions, a newer ledger dump).
// infrastructure.22 (2026-12-13): this section read the live output/ tree; a canon staged draft landing
// in the top ten failed it as a "leak" (the path parser kept the trailing ":"), and later Cycles' editions
// pushed decisions_c105.json out of the top 30. mags.js reads ROOT = <its dir>/.., so a copy of it under
// <tmp>/lib searches <tmp>. The rules under test are the live file's own text.
const fs = require('fs');
const os = require('os');
const path = require('path');
const FX = fs.mkdtempSync(path.join(os.tmpdir(), 'mags-searchdisk-'));
process.on('exit', () => { try { fs.rmSync(FX, { recursive: true, force: true }); } catch (e) { /* tmp only */ } });
fs.mkdirSync(path.join(FX, 'lib'));
fs.copyFileSync(path.join(__dirname, 'mags.js'), path.join(FX, 'lib', 'mags.js'));
const put = (rel, text) => { const f = path.join(FX, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };
const searchDisk = require(path.join(FX, 'lib', 'mags.js')).searchDisk;

// "— path: excerpt" for text, "— path (newest matching row, C114): ..." for jsonl: the path stops before the colon / tag.
// (A bare \S+ read "…staged.md:" as the path, which no rule keeps: a canon staged draft failed as a leak.)
const pathsOf = (res) => res.split('\n').slice(1).map(l => (l.match(/^— (.+?\.(?:jsonl?|md|txt))(?::| \[AGE| \(|$)/) || [])[1]).filter(Boolean);
assert.deepStrictEqual(pathsOf("1 file(s) matched on disk for 'x':\n— output/cron-compare/staged/a_c1_b.staged.md: text\n— output/beats/T.jsonl (newest matching row, C119): {}\n— archive/non-articles/data/A B.txt: t"),
  ['output/cron-compare/staged/a_c1_b.staged.md', 'output/beats/T.jsonl', 'archive/non-articles/data/A B.txt'], 'the path parser keeps a path, never its colon');

// The shelves: the record the writers may read.
put('output/city-civic-database/initiatives/baylight/decisions_c105.json', '{"initiative":"Baylight District","decision":"Baylight District final council vote passed 6-3"}\n');
put('editions/cycle_pulse_c112.txt', 'The Baylight District final council vote went to the floor. Keane [ was in the room.\n');
put('editions/cycle_pulse_edition_100.txt', 'Vinnie Keane circled the bases.\n');
put('output/cron-compare/staged/civic_c117_freelance-firebrand_packet-v2_model-a.staged.md', 'The Baylight District final council vote went straight to construction.\n');
put('output/cron-compare/staged/lore_c119_ramon-vega-profile.staged.md', 'Ramon Vega on the Baylight District final council vote and the books.\n');
put('output/simulation_ledger_snapshot.jsonl',
  JSON.stringify({ POPID: 'POP-00001', First: 'Vinnie', Last: 'Keane', OriginGame: 'x', Neighborhood: 'West Oakland', LifeHistory: 'DH' }) + '\n' +
  JSON.stringify({ POPID: 'POP-00002', First: 'Amara', Last: 'Keane', Neighborhood: 'Fruitvale', LifeHistory: 'cousin of Vinnie Keane' }) + '\n');
put('archive/non-articles/data/A_S UNIVERSE STATCAST PLAYER CARD v1.0 DESMOND MORTON.txt', 'STATCAST PLAYER CARD Desmond Morton, shortstop.\n');
put('archive/non-articles/data/A_S UNIVERSE STATCAST PLAYER CARD v1.0 BENJI DILLON.txt', 'STATCAST PLAYER CARD Benji Dillon, starter.\n');
put('archive/articles/cXX_sports_unknown_pandas.txt', 'PANDAS: a scouting acronym.\n');
put('archive/articles/cXX_sports_unknown_paper-cuts-vs-percentiles.txt', 'Paper Cuts versus percentiles.\n');
put('archive/articles/c100_opinion_heat-shield_jax-caldera.txt', 'Heat Shield, by Jax Caldera.\n');
// leak queries: one line on a shelf, copies in the build's papers and the lanes' folders.
const leakQueries = ['the builder', 'KONO clinic', 'KONO health', 'Eric Taveras UNDOCKED leaderboard', 'Jax Caldera Chinatown', 'Father Miguel UNDOCKED', 'tracker updates use only contract phases'];
leakQueries.forEach((q, i) => {
  put('editions/cycle_pulse_edition_9' + i + '.txt', 'Neighbors talked about ' + q + ' all week.\n');
  const paper = q + '\nAuditor: Claude Code\nGenerated by scripts/buildHalSlice.js\nsee docs/plans/x.md and .claude/agents/y.md\n';
  put('docs/plans/leak_' + i + '.md', paper);
  put('output/kimi/leak_' + i + '.md', paper);
  put('output/codex/leak_' + i + '.md', paper);
  put('output/slices/c108/leak_' + i + '.md', paper);
});
// Build-only strings: files exist, off the shelves.
put('output/slices/c108/hal.md', 'Generated by scripts/buildHalSlice.js\n');
put('output/desk-packets/base_context.json', '{"slug":"sports_c108_anthony-raines_packet-v2_deepseek-deepseek-chat"}\n');
put('output/cron-compare/staged-packets/x.staged.packet.json', '{"id":"MV-108-civic-office-council-d2-2026-09-21"}\n');
// The compare sandbox, each arm carrying the leaked query's words.
const BAY = 'Baylight District final council vote, sandbox copy.\n';
for (const rel of [
  'output/cron-compare/staged-packets/civic_c113_trevor-shimizu_packet-v2_openai-gpt-5-6-luna.staged.packet.json',
  'output/cron-compare/sm-canon-test/civic_c113_trevor-shimizu_packet-v2_openai-gpt-5-6-luna.b.state.json',
  'output/cron-compare/samples/culture_c100_ungated.md',
  'output/cron-compare/flagged/civic_c111_rachel-torres_packet-v2.md',
  'output/cron-compare/civic_c113_luis-navarro_packet-v2_anthropic-model-b.md',
  'output/cron-compare/civic_c113_luis-navarro_packet-v2_anthropic-model-b.rhea.json',
  'output/cron-compare/civic_c113_luis-navarro_packet-v2_story.md',
  'output/cron-compare/staged/not-a-draft.packet.json',
  'output/cron-compare/staged/nested/x.staged.md',
  'output/cron-compare/staged/civic_c113_flagged_packet-v2_model-c.rhea.json',
  'docs/plans/2026-09-21-care-and-justice-system.md',
  'output/kimi/2026-09-19-engine240-review.md',
  'output/engine_review_c112.md',
  'output/beats/prev/Story_Seed_Deck.jsonl',
]) put(rel, BAY);
put('docs/plans/claude_notes.md', 'Claude wrote this plan.\n');

// The exact query that leaked on 2026-10-27 returns the record and no sandbox path.
const out = searchDisk('Baylight District final council vote', 30);
const paths = pathsOf(out);
for (const p of paths) assert.ok(isCanonSearchPath(p), 'leaked sandbox path in search: ' + p);
for (const want of ['output/city-civic-database/initiatives/baylight/decisions_c105.json', 'editions/cycle_pulse_c112.txt',
  'output/cron-compare/staged/civic_c117_freelance-firebrand_packet-v2_model-a.staged.md', 'output/cron-compare/staged/lore_c119_ramon-vega-profile.staged.md'])
  assert.ok(paths.includes(want), 'the record dropped: ' + want + ' not in ' + JSON.stringify(paths));
assert.strictEqual(paths.length, 4, 'exactly the shelf files answer: ' + JSON.stringify(paths));
assert.ok(!/cron-compare\/(staged-packets|sm-canon-test|samples|flagged)|nested|not-a-draft|\.rhea\.json|docs\/plans|output\/kimi|prev\//.test(out), 'sandbox dir in output');

// pipeline.91 replay. A search that broke and returned nothing must fail here, so every case
// states what comes back, not only what does not.
const BUILD_SNIPPET = /Auditor: Claude Code|Generated by scripts\/|docs\/plans\/|\.claude\/agents\//;
const search = (q) => { const res = searchDisk(q, 30); return { res, paths: pathsOf(res) }; };
// Served the build's papers on 2026-10-30; each still answers, from the shelves only.
for (const q of leakQueries) {
  const { res, paths: ps } = search(q);
  assert.ok(/^\d+ file\(s\) matched/.test(res) && ps.length, 'no answer for "' + q + '": ' + res.slice(0, 120));
  assert.strictEqual(ps.length, 1, 'only the shelf answers "' + q + '": ' + JSON.stringify(ps));
  for (const p of ps) assert.ok(isCanonSearchPath(p), 'off-shelf path for "' + q + '": ' + p);
  assert.ok(!BUILD_SNIPPET.test(res), 'build text served for "' + q + '"');
}
// Strings only the build holds: no shelf answers them.
// research.32: 'Claude' answered only from output/beats/prev/ (a model slug inside a staged-file stem, pipeline.99);
// prev/ is last Cycle's copy of the same tabs and is off the shelves now, so nothing answers it.
const goneQueries = ['Claude', 'Auditor: Claude Code', 'Generated by scripts/buildHalSlice.js', 'sports_c108_anthony-raines_packet-v2_deepseek-deepseek-chat', 'MV-108-civic-office-council-d2-2026-09-21'];
for (const q of goneQueries) assert.strictEqual(searchDisk(q, 30), "No disk hits for '" + q + "'.");
// What the seats' frames promise canon_search will find, by exact path.
const held = [
  ['STATCAST PLAYER CARD Desmond Morton', 'archive/non-articles/data/A_S UNIVERSE STATCAST PLAYER CARD v1.0 DESMOND MORTON.txt'],
  ['PANDAS', 'archive/articles/cXX_sports_unknown_pandas.txt'],
  ['Paper Cuts', 'archive/articles/cXX_sports_unknown_paper-cuts-vs-percentiles.txt'],
  ['Vinnie Keane', 'output/simulation_ledger_snapshot.jsonl'],
  ['Baylight District final council vote', 'output/city-civic-database/initiatives/baylight/decisions_c105.json'],
  ['Heat Shield', 'archive/articles/c100_opinion_heat-shield_jax-caldera.txt'],
];
for (const [q, want] of held) {
  const { paths: ps } = search(q);
  assert.ok(ps.includes(want), 'the record dropped for "' + q + '", want ' + want + ': ' + JSON.stringify(ps.slice(0, 8)));
}
// A person's row is matched on who they are, not on a neighbour's LifeHistory mentioning them.
const vk = searchDisk('Vinnie Keane', 3);
assert.ok(/POP-00001/.test(vk) && !/POP-00002|Amara/.test(vk), 'the ledger excerpt is the person, not a neighbour: ' + vk.slice(0, 200));

// Live corpus, invariants only (no ranking, no required hit): whatever the real output/ tree holds,
// the real search never serves a path the predicate refuses.
const liveSearch = require('./mags').searchDisk;
let liveChecked = 0;
for (const q of ['Baylight District final council vote', 'Ramon Vega', 'council', 'Oakland']) {
  const res = liveSearch(q, 200);
  for (const p of pathsOf(res)) { assert.ok(isCanonSearchPath(p), 'leaked sandbox path in live search "' + q + '": ' + p); liveChecked++; }
}

// A search term is text, never a pattern: a bracket is a character to find, not a miss.
assert.ok(/^\d+ file\(s\) matched/.test(searchDisk('Keane [', 5)), 'a stray bracket read as absence');

// pipeline.99: the model is not part of the record, and a credit is per piece (codex 10-31 F1, R1).
const stemOf = (m) => 'culture_c113_tamsin-pruitt_packet-v2_' + m;
const grok = modelFreeStem(stemOf('x-ai-grok-4-3')), sonnet = modelFreeStem(stemOf('anthropic-claude-sonnet-5-5'));
for (const k of [grok, sonnet]) assert.ok(/^culture_c113_tamsin-pruitt-[0-9a-f]{4}$/.test(k), k);
assert.notStrictEqual(grok, sonnet, 'two pieces that differ only by model stay two');
const k1615 = modelFreeStem(stemOf('x-ai-grok-4-3-1615')), k1814 = modelFreeStem(stemOf('x-ai-grok-4-3-1814'));
assert.ok(/-1615$/.test(k1615) && /-1814$/.test(k1814), 'the filing suffix stays');
assert.strictEqual(k1615.slice(0, -5), k1814.slice(0, -5), 'one model, one code');
assert.notStrictEqual(k1615, grok, 'a suffixed filing is its own piece');
assert.ok(!/flash|0731|deepseek/.test(modelFreeStem(stemOf('deepseek-deepseek-v4-flash-0731'))), 'a dated model name leaves no trace');
assert.notStrictEqual(modelFreeStem(stemOf('deepseek-deepseek-chat')), modelFreeStem(stemOf('deepseek-deepseek-chat-almanzar-debut')), 'a feature suffix stays distinct');
for (const m of ['x-ai-grok-4-3', 'anthropic-claude-sonnet-5-5', 'x-ai-grok-4-3-1615']) assert.strictEqual(modelFreeStem(modelFreeStem(stemOf(m))), modelFreeStem(stemOf(m)), 'idempotent');
for (const human of ['Edition 113', '47, Lake Merritt, principal of OUASA', 'cp-POP-00221-c109-night-tension', '']) assert.strictEqual(modelFreeStem(human), human);
assert.ok(!/OriginGame/.test(searchDisk('Vinnie Keane', 3)), 'the ledger excerpt carries OriginGame');

// grep outcomes, stubbed. A file vanishing mid-walk costs that file, never the other
// hits. Any other grep error stays a visible error, on every stage.
const cp = require('child_process');
const realExec = cp.execFileSync;
const stubGrep = (stage, stderr, stdout) => {
  cp.execFileSync = function (cmd, args) {
    if (args[0] === stage) { const e = new Error('grep failed'); e.status = 2; e.stdout = stdout; e.stderr = stderr; throw e; }
    return realExec.apply(this, arguments);
  };
};
const HIT = 'editions/cycle_pulse_edition_100.txt\n';
stubGrep('-rIliF', 'grep: output/beats/x.jsonl: No such file or directory\n', HIT);
const partial = searchDisk('Keane', 5);
stubGrep('-rIliF', 'grep: output/beats: Permission denied\n', HIT);
const unread = searchDisk('Keane', 5);
stubGrep('-IliF', 'grep: editions/x.txt: Input/output error\n', '');
const andError = searchDisk('Vinnie Keane zzqxunmatched', 5);
cp.execFileSync = realExec;
assert.ok(/^1 file\(s\) matched/.test(partial) && partial.includes(HIT.trim()), 'vanished file lost the other hits: ' + partial.slice(0, 120));
assert.ok(/^\(disk search error/.test(unread), 'an unreadable shelf read as a full answer: ' + unread.slice(0, 120));
assert.ok(/^\(disk search error/.test(andError), 'an AND-stage error read as absence: ' + andError.slice(0, 120));

console.log('mags.searchDisk: ' + (keep.length + drop.length) + ' path rules ok; fixture query returned ' + paths.length + ' canon paths, 0 sandbox; live corpus: ' + liveChecked + ' paths all canon; ' + leakQueries.length + ' leak queries on-shelf, ' + goneQueries.length + ' build strings gone, ' + held.length + ' records held, grep outcomes ok');
