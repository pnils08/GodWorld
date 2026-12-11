/**
 * engine.381 Task 3 — the logged move is the memory (builder 2026-12-08: "it essentially acts a the memory chain once
 * it is logged"). The wake's five-line life block keeps up to three salient lines of any age; a move line was texture
 * and left the block once newer texture landed. Pure: the tail function only, no wake run, no sheet, no model.
 *
 * Fixture: Elle Lilo (POP-00177)'s real LifeHistory cell tail, C11–C15 of Y3 (live snapshot read 2026-12-11).
 */
const assert = require('assert');
const path = require('path');
const wp = require(path.resolve(__dirname, '../lib/wakePerception'));

const ELLE = [
  'Y3C11 — [PrevEvening-Outabout-Up-S] left the playoff watch party with hoarse vocals and sticky shoes',
  'Y3C12 — [Civic Perception-Openness-Up-S] stopped to read the architectural renderings for the Temescal Community Health Center posted on the chain-link fence',
  'Y3C12 — [Relocation-Composure-Down-M] moved from Jack London to Lake Merritt — moving for a better fit between household income and housing costs',
  'Y3C13 — [Background-Outabout-Down-S] got dressed to go out, sat down for a minute, and stayed there',
  'Y3C14 — [Background-Composure-Up-S] stepped outside briefly; peaceful moment',
  'Y3C14 — [Neighborhood-Openness-Up-S] noticed increased cultural activity in the area',
  'Y3C14 — [LifeEvent-Promotion-Up-S] Got the shift at Port of Oakland everyone wants, and nobody argued.',
  'Y3C14 — [Education-Openness-Up-S] reflected on personal growth and understanding',
  'Y3C15 — [Sports-Fandom-Up-S] checked the Civis Systems Field livestream just to see if the grass had been laid down yet',
  'Y3C15 — [Lifestyle-Openness-Up-S] read about something unfamiliar and kept pulling the thread',
  'Y3C15 — [Holiday-Outabout-Up-S] enjoyed the seasonal atmosphere',
];
const MOVE = ELLE[2];
let n = 0;
const check = (label, cond, detail) => { assert.ok(cond, label + (detail ? ': ' + detail : '')); n++; console.log('  ok  ' + label); };

// 1. Three weeks of texture after the move: the move is still in the block.
const tail = wp.lifeTailOf(ELLE).split('\n');
check('three weeks on, the move line is still in the wake\'s life block', tail.includes(MOVE), JSON.stringify(tail));
check('the block is still five lines', tail.length === 5, String(tail.length));
check('the newest texture still leads the rest of the block', tail[tail.length - 1] === ELLE[ELLE.length - 1]);

// 2. Every graded move tag the one writer emits is salient; a bare old 'Neighborhood' move line (C109–C111) is not
//    (forward only: old lines stay as written).
for (const tag of ['Relocation-Drive-Up-M', 'Relocation-Composure-Up-M', 'Relocation-Composure-Down-M']) {
  const lines = ['Y3C1 — [' + tag + '] moved from A to B — why'].concat(Array.from({ length: 6 }, (_, i) => 'Y3C' + (2 + i) + ' — [Daily-Composure-Up-S] texture ' + i));
  check(tag + ' holds a slot behind six texture lines', wp.lifeTailOf(lines).split('\n').includes(lines[0]));
}

// 3. N1: three newer milestone-class lines push the move out, as they push out any older salient line (no crowding).
const crowd = [MOVE,
  'Y3C13 — [Wedding] married Sam Rook',
  'Y3C14 — [Promotion] promoted to harbor pilot',
  'Y3C15 — [Birth] welcomed a new child',
  'Y3C15 — [Daily-Composure-Up-S] texture'];
const ct = wp.lifeTailOf(crowd).split('\n');
check('three newer milestones keep all three slots; the older move yields', !ct.includes(MOVE) && ['Wedding', 'Promotion', 'Birth'].every((t) => ct.some((l) => l.includes('[' + t + ']'))), JSON.stringify(ct));

console.log('\nengine381MoveMemory: ' + n + ' checks passed');
