#!/usr/bin/env node
// pipeline.126 Task 5: Simon's record — both clubs' rows, colleagues' staged headlines and his
// own, sits out on an empty or stale feed — and the wiring that hands it to her (builder maps, writer tool seats,
// the delivery log). Offline: a temp root, no sheet, no model.
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const S = require('./buildSimonRecord');
const CYCLE = 120;

function tempRoot(feed, staged) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'simon-record-'));
  fs.mkdirSync(path.join(root, 'output', 'sports'), { recursive: true });
  fs.mkdirSync(path.join(root, 'output', 'cron-compare', 'staged'), { recursive: true });
  if (feed) fs.writeFileSync(path.join(root, 'output', 'sports', 'feed_live.json'), JSON.stringify(feed));
  for (const [name, body] of Object.entries(staged || {})) fs.writeFileSync(path.join(root, 'output', 'cron-compare', 'staged', name), body);
  return root;
}
const row = (n, cycle, teams, notes) => ({ row: n, Cycle: String(cycle), TeamsUsed: teams, EventType: 'game', Notes: notes });

let passed = 0;
const ok = (name, cond) => { assert.ok(cond, name); passed++; };

// 1. The Oaks rows of C-1..C+1 only, newest row first; an A's row and an old Oaks row stay out.
const feed = { readAt: new Date().toISOString(), rows: [
  row(10, CYCLE, 'Oaks', 'Oaks win at home'),
  row(11, CYCLE, "A's", 'A\'s walk-off'),
  row(12, CYCLE - 5, 'Oaks', 'Oaks old loss'),
  row(16, CYCLE, 'Warriors', 'Warriors only'),
  row(13, CYCLE - 1, 'Oaks, Warriors', 'Oaks drop the road trip opener'),
  row(14, CYCLE + 1, 'Oaks', 'Oaks next week preview'),
  row(15, CYCLE + 2, 'Oaks', 'Oaks two weeks out'),
] };
const staged = {
  'sports_c120_anthony-raines_packet-v2.staged.md': '# The A\'s Bullpen Holds\n\nbody',
  'sports_c120_simon-leary_packet-v2.staged.md': '# The Oaks Rotation Settles\n\nbody',
  'sports_c120_hal-richmond_packet-v2.staged-1830.md': '# The Long Road In\n\nbody',
};
const root = tempRoot(feed, staged);
const slice = S.SEAT.build(CYCLE, { root });
const texts = slice.facts.map((f) => f.text);
ok('not empty with Oaks rows', !slice.empty);
ok('Oaks rows in', texts.some((t) => /Oaks win at home/.test(t)) && texts.some((t) => /road trip opener/.test(t)));
ok("an A's row rides too", texts.some((t) => /walk-off/.test(t)));
ok('a row for neither club stays out', !texts.some((t) => /Warriors only/.test(t)));
ok('a row outside C-1..C+1 stays out', !texts.some((t) => /old loss/.test(t)) && !texts.some((t) => /two weeks out/.test(t)));
ok('the next Cycle row rides (C+1)', texts.some((t) => /next week preview/.test(t)));
ok('a suffixed staged file (a second filing) still rides', texts.some((t) => t === 'Filed this Cycle by Hal Richmond: "The Long Road In"'));
ok('newest feed row before older', texts.findIndex((t) => /road trip opener/.test(t)) < texts.findIndex((t) => /win at home/.test(t)));
ok('her own filed piece leads', /^Your piece already filed this Cycle: "The Oaks Rotation Settles"/.test(texts[0]));
ok("a colleague's piece rides, by name", texts.some((t) => t === 'Filed this Cycle by Anthony Raines: "The A\'s Bullpen Holds"'));

// the feed's people are his to talk to (his interviews are kept)
{
  const r = tempRoot({ readAt: new Date().toISOString(), rows: [Object.assign(row(20, CYCLE, 'Oaks', 'Oaks win'), { NamesUsed: 'Test Player (PG)' })] });
  fs.writeFileSync(path.join(r, 'output', 'simulation_ledger_snapshot.jsonl'), JSON.stringify({ Name: 'Test Player', POPID: 'POP-90001', First: 'Test', Last: 'Player', RoleType: 'Point Guard', Status: 'Active', Tier: '3', BirthYear: '2015' }) + '\n');
  const s = S.SEAT.build(CYCLE, { root: r });
  ok("a feed row's player is handed to him", (s.citizens || []).length === 1);
}

// 2. Sits out: no Oaks row; no morning copy; a stale copy.
const onlyAs = tempRoot({ readAt: new Date().toISOString(), rows: [row(16, CYCLE, 'Warriors', 'Warriors only')] });
ok('no row for either club → empty', S.SEAT.build(CYCLE, { root: onlyAs }).empty === true);
ok('no feed copy → empty', S.SEAT.build(CYCLE, { root: tempRoot(null) }).empty === true);
const stale = tempRoot({ readAt: new Date(Date.now() - 30 * 3600 * 1000).toISOString(), rows: feed.rows });
ok('a copy over 20 h old → empty', S.SEAT.build(CYCLE, { root: stale }).empty === true);
ok('the seat sits out when empty', S.sitsOutWhenEmpty === true);
ok('artifact is simon_record', S.SEAT.artifact === 'simon_record' && /simon_record_slice_c120\.json$/.test(S.slicePaths(CYCLE).json));

// 3. Wiring: both builder maps name her record, she holds her own writer tools, the delivery log reads her record.
const src = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
for (const f of ['cron-desk-run.js', 'newsroom-fanout.js']) {
  ok(f + ': BEAT_BUILDERS simon-leary → buildSimonRecord', /'simon-leary':\s*'buildSimonRecord'/.test(src(f)));
}
const grid = src('newsroom-fanout.js').match(/\n\s*4: \[([^\]]*)\]/);
ok('on the Thursday grid', grid && /'simon-leary'/.test(grid[1]));
const own = src('cron-desk-writer.js').match(/const OWN_TOOL_SEATS = \[([^\]]*)\]/);
ok('OWN_TOOL_SEATS holds simon-leary', own && /'simon-leary'/.test(own[1]));
const delivery = src('sportsSubstrate.js').match(/'Simon Leary': \[([^\]]*)\]/);
ok('delivery log reads her record slice', delivery && /cron-compare\/simon_record_slice_c\{N\}\.json/.test(delivery[1]));

console.log('buildSimonRecord tests: ' + passed + ' passed');
