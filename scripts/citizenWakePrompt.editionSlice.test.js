'use strict';
// engine.413 4.3 — the wake's paper reader takes both edition naming eras (cycle_pulse_edition_N through 102,
// cycle_pulse_cN from 103) and, where the edition has no NAMES INDEX, finds the citizen in the printed pieces of
// archive/ARTICLE_INDEX.jsonl. Reads the real files on disk; no model, no sheet.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const P = require('/root/GodWorld/lib/citizenWakePrompt');

const ROOT = '/root/GodWorld';
const printed = (n) => fs.readFileSync(path.join(ROOT, 'archive', 'ARTICLE_INDEX.jsonl'), 'utf8').trim().split('\n')
  .map((l) => { try { return JSON.parse(l); } catch (e) { return null; } })
  .filter((r) => r && Number(r.cycle) === n && r.source === 'edition' && r.published);

test('a pre-103 edition still reads its NAMES INDEX', () => {
  assert.match(P.loadEditionSlice('POP-00136', 'Rafael Montez', 'Downtown', 102), /^The Tribune wrote about you this week: Chief, Oakland Police Department\.$/);
});

test('a citizen named in the newest cN edition hears the piece and its reporter', () => {
  const pieces = printed(119);
  const piece = pieces.find((r) => (r.citizens || []).length);
  const who = piece.citizens[0];
  const first = pieces.find((r) => (r.citizens || []).some((c) => c.popid === who.popid));
  const line = P.loadEditionSlice(who.popid, who.name, '', 119);
  assert.equal(line, `The Tribune wrote about you this week, in "${first.title.trim()}" by ${first.byline.trim()}.`);
  assert.match(line, /^The Tribune wrote about you\b/); // provocationBank PAPER_NAMED
});

test('no reading next week\'s paper: at cycle 110 the c110 edition is the one read', () => {
  const named119 = new Set(printed(119).flatMap((r) => (r.citizens || []).map((c) => c.popid)));
  const named110 = new Set(printed(110).flatMap((r) => (r.citizens || []).map((c) => c.popid)));
  const only119 = [...named119].find((p) => !named110.has(p));
  assert.ok(only119);
  assert.doesNotMatch(P.loadEditionSlice(only119, '', '', 110), /wrote about you/);
});

test('unnamed citizen: hood fallback on a cN edition, else nothing', () => {
  const body = fs.readFileSync(path.join(ROOT, 'editions', 'cycle_pulse_c119.txt'), 'utf8');
  assert.ok(/\bFruitvale\b/.test(body));
  assert.equal(P.loadEditionSlice('POP-99999', 'Nobody', 'Fruitvale', 119), 'The Tribune ran a piece touching Fruitvale this week.');
  assert.equal(P.loadEditionSlice('POP-99999', 'Nobody', 'Nowhereville', 119), '');
});
