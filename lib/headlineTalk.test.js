#!/usr/bin/env node
'use strict';
// infrastructure.21 (ruled 2026-12-15): talk above the headline is cut; everything else is left as written.
const assert = require('assert');
const { cutTalkAboveHeadline: cut, MAX_WORDS } = require('./headlineTalk');

// The two shapes seen live (C120, 2026-12-15), as they opened.
const angela = "I'm out of tool budget, so I'll write from what's in hand and on the record — the approved facts, the four quotes, and the Pipeline's documented history.\n\n---\n\n# The Pipeline Is Still Stalled.\n\n*By Angela Reyes · Bay Tribune · Cycle 120*\n\nI taught long enough to know what an empty room means.\n";
let r = cut(angela);
assert.ok(r.text.startsWith('# The Pipeline Is Still Stalled.\n'), r.text.slice(0, 60));
assert.ok(r.text.includes('I taught long enough'));
assert.ok(r.cut.startsWith("I'm out of tool budget") && !r.cut.includes('---'), r.cut);

const tamsin = "I have what I need: the household ledger numbers, both life histories, both interviews. One note before writing: neither subject would hand me a wedding-day scene, and I won't invent one.\n\n---\n\n# The House Before the Name\n\n**Fruitvale — Cycle 120, Spring**\n\nThe wedding happened in Cycle 120.\n\n## INTAKE\nNAMES: Bodhi Davis | quoted-source\n";
r = cut(tamsin);
assert.ok(r.text.startsWith('# The House Before the Name\n'));
assert.ok(r.text.includes('## INTAKE'), 'the tail is untouched');

// Talk with no rule line between it and the headline is cut the same.
assert.equal(cut("Let me write it now.\n# Headline\n\nBody.\n").text, '# Headline\n\nBody.\n');

// Left as written.
const asIs = (t, why) => { const o = cut(t); assert.equal(o.text, t, why); assert.equal(o.cut, '', why); };
asIs('# Headline\n\nBody.\n', 'headline first');
asIs('\n\n# Headline\n\nBody.\n', 'blank lines only above the headline');
asIs('**Oakland\'s Screens Are Talking Back**\n\nCity mood slipped again this cycle.\n\n## What changed\n\nMore.\n', 'no top-level headline: a lede above a subhead stays');
asIs('I spent three shifts shadowing the line at Green & Gold Tavern.\n\nThirty people.\n', 'no headline at all');
asIs('## SPORTS\n\nMike Paulson is in West Oakland.\n\n# Late headline\n\nMore.\n', 'a heading above the headline');
asIs('# SPORTS\n\n## The Oaks’ second board read is about continuity\n\nAdash Stanley’s 16 assists.\n', 'section label first');
asIs('<｜DSML｜ calls>\n<｜DSML｜ invoke name="ask_worker">\n</｜DSML｜ calls>\n\n## INTAKE\nCLAIM: x\n', 'tool markup with no headline is not this cut');
asIs('#Hashtag lede, no headline below\n\nBody.\n', 'a # with no space is not a headline');
asIs(Array(MAX_WORDS + 1).fill('word').join(' ') + '\n\n# Headline\n\nBody.\n', 'an opening longer than the cap stays');
asIs('', 'empty');
assert.equal(cut(null).text, '');
assert.equal(cut(undefined).text, '');

// agy 2026-12-16 review: BOM, a fence, a rule line alone, two spaces after the #.
asIs('\uFEFF# Real Headline\n\nOpening prose.\n\n# Section Two\n\nMore.\n', 'a BOM does not hide the headline');
asIs('\uFEFF## SPORTS\n\nOpening.\n\n# Headline\n', 'a BOM does not hide a section label');
asIs('Real opening paragraph.\n\n```bash\n# comment\necho hi\n```\n', 'a # line inside a fence is not a headline');
asIs('---\n\n# Headline\n\nBody.\n', 'a rule line alone is not talk');
assert.deepEqual(cut('Let me write now.\n\n#  Headline\n\nBody.\n'), { text: '#  Headline\n\nBody.\n', cut: 'Let me write now.' });
assert.deepEqual(cut('I have what I need.\n\n---\n\n# H\n\nMiddle stays.\n\nEnd.\n'), { text: '# H\n\nMiddle stays.\n\nEnd.\n', cut: 'I have what I need.' });

// At the cap exactly, it is cut.
r = cut(Array(MAX_WORDS).fill('word').join(' ') + '\n\n---\n\n# Headline\n');
assert.equal(r.text, '# Headline\n');

console.log('headlineTalk tests: PASS');
