/**
 * magsIdentity.test.js — pipeline.100 Task 3: who Mags is for her Saturday seats.
 * Every loader injected (no sheet, no page store, no model); one check reads the real CHARACTER.md off disk.
 *
 * Run: node lib/magsIdentity.test.js
 */
const mi = require('./magsIdentity');
const mags = require('./mags');

let passed = 0, failed = 0;
function assert(label, cond, detail) {
  if (cond) { console.log(`  ok   ${label}`); passed++; }
  else { console.error(`  FAIL ${label}${detail ? ': ' + detail : ''}`); failed++; }
}

const nightly = (id, content) => ({ customId: id, content, metadata: { daypart: 'NIGHTLY', type: 'reflection' } });
const page = (results) => async () => ({ results });
const wrap = (t, src) => `<<${src}>>\n${t}\n<</>>`;
const SHEET = { line: 'Mags Corliss, 56, Editor-in-Chief at the Bay Tribune, lives in Jack London.' };
const BG = 'I run the Bay Tribune. The paper is the city talking to itself.';
const base = (over) => Object.assign({
  sheetLine: async () => SHEET,
  loadIdentity: () => BG,
  recentPage: page([nightly('r2', 'Second night, newest. Quiet desk.'), nightly('r1', 'First night. Rain on the window.')]),
  wrap,
}, over || {});

(async () => {
  console.log('magsIdentity — blocks and order');
  {
    const r = await mi.magsIdentity(base());
    assert('three blocks land', r.blocks.length === 3, JSON.stringify(r.blocks.map((b) => b.name)));
    assert('order: sheet line, background, reflections',
      r.blocks.map((b) => b.name).join('|') === 'sheet line|background|her own reflections');
    assert('text = blocks joined by blank lines', r.text === r.blocks.map((b) => b.text).join('\n\n'));
    assert('no notes when every read lands', r.notes.length === 0, JSON.stringify(r.notes));
    assert('page ids oldest first', r.pageIds.join(',') === 'r1,r2', r.pageIds.join(','));
    const refl = r.blocks[2].text;
    assert('reflections oldest first inside the fence', refl.indexOf('First night') < refl.indexOf('Second night'));
    assert('reflections fenced with her page as source', refl.includes('<<citizen-page:POP-00005>>'));
    let asked = '';
    await mi.magsIdentity(base({ sheetLine: async (p) => { asked = p; return SHEET; } }));
    assert('the sheet line is asked for POP-00005', asked === 'POP-00005', asked);
  }

  console.log('magsIdentity — every read fails');
  {
    const boom = () => { throw new Error('down'); };
    const r = await mi.magsIdentity({ sheetLine: async () => boom(), loadIdentity: boom, recentPage: async () => boom(), wrap });
    assert('text is empty', r.text === '');
    assert('no blocks', r.blocks.length === 0);
    assert('three notes, one per read', r.notes.length === 3, JSON.stringify(r.notes));
    assert('each note says what could not be read',
      /sheet line could not be read: down/.test(r.notes[0]) && /background could not be read: down/.test(r.notes[1]) && /page could not be read: down/.test(r.notes[2]),
      JSON.stringify(r.notes));
  }
  {
    const r = await mi.magsIdentity(base({ sheetLine: async () => ({ error: 'no row' }) }));
    assert('a sheet-line error is a note, the rest lands', r.notes.some((n) => /sheet line could not be read: no row/.test(n)) && r.blocks.length === 2, JSON.stringify(r.notes));
  }

  console.log('magsIdentity — Rule 3 on the sheet line and background');
  {
    const r = await mi.magsIdentity(base({ loadIdentity: () => BG + ' Mike set this up.' }));
    assert('a background naming the builder is dropped whole', !r.blocks.some((b) => b.name === 'background'));
    assert('…with a note', r.notes.some((n) => /background was dropped/.test(n)), JSON.stringify(r.notes));
    assert('…and the other blocks still land', r.blocks.length === 2);
  }
  {
    const r = await mi.magsIdentity(base({ sheetLine: async () => ({ line: SHEET.line + ' Runs on GodWorld.' }) }));
    assert('a sheet line with a build term is dropped with a note',
      !r.blocks.some((b) => b.name === 'sheet line') && r.notes.some((n) => /sheet line was dropped/.test(n)), JSON.stringify(r.notes));
  }
  {
    const r = await mi.magsIdentity(base({ loadIdentity: () => BG + ' She talks with Mike Paulson about the Oaks.' }));
    assert('Mike Paulson (the in-world man) is not a Rule 3 hit in the background', r.blocks.some((b) => b.name === 'background'), JSON.stringify(r.notes));
  }

  console.log('pageBlock');
  {
    const r = await mi.pageBlock({ wrap, recentPage: page([
      { customId: 'd1', content: 'Discord talk.', metadata: { daypart: 'DISCORD', type: 'reflection' } },
      { customId: 't1', content: 'A tension.', metadata: { daypart: 'NIGHTLY', type: 'tension' } },
      nightly('n2', 'Night two.'), nightly('n1', 'Night one.'), nightly('n0', 'Night zero, too old.'),
    ]) });
    assert('only nightly reflections, the newest two', r.ids.join(',') === 'n1,n2', r.ids.join(','));
    assert('discord and tension docs left out', !/Discord talk|A tension/.test(r.block));
    assert('the third-newest left out', !/Night zero/.test(r.block));
  }
  {
    let opts = null;
    await mi.pageBlock({ wrap, recentPage: async (p, n, o) => { opts = { p, n, o }; return { results: [] }; } });
    assert('reads her page, skipping tension docs, room for more than two', opts.p === 'POP-00005' && opts.n >= 2 && opts.o.skipTypes.includes('tension'), JSON.stringify(opts));
  }
  {
    const r = await mi.pageBlock({ wrap, recentPage: page([nightly('p1', 'The desk was loud. Mike Paulson called about the Oaks. I went home late.')]) });
    assert('a Paulson sentence is dropped', !/Paulson/.test(r.block), r.block);
    assert('…the rest of the reflection kept', /The desk was loud\./.test(r.block) && /I went home late\./.test(r.block), r.block);
    assert('…and the block lands', r.note === '' && r.ids.join(',') === 'p1', JSON.stringify(r));
  }
  {
    const r = await mi.pageBlock({ wrap, recentPage: page([nightly('p1', 'Quiet night. The simulation ran long.')]) });
    assert('a surviving build term drops the block', r.block === '');
    assert('…with a note', /dropped: a builder or build term survived/.test(r.note), r.note);
  }
  {
    const r = await mi.pageBlock({ wrap, recentPage: page([nightly('p1', 'Quiet night. Claude was on the line.')]) });
    assert('a model name drops the block', r.block === '' && /survived/.test(r.note), r.note);
  }
  {
    const r = await mi.pageBlock({ wrap, recentPage: async () => { throw new Error('timeout'); } });
    assert('a read that throws → empty block and a note', r.block === '' && r.ids.length === 0 && /could not be read: timeout/.test(r.note), JSON.stringify(r));
  }
  {
    const r = await mi.pageBlock({ wrap, recentPage: async () => ({ error: 'HTTP 500' }) });
    assert('a read that returns an error → empty block and a note', r.block === '' && /could not be read: HTTP 500/.test(r.note), r.note);
  }
  {
    const r = await mi.pageBlock({ wrap, recentPage: async () => null });
    assert('no reply → empty block and a note', r.block === '' && /could not be read: no reply/.test(r.note), r.note);
  }
  {
    const r = await mi.pageBlock({ wrap, recentPage: page([nightly('p1', 'Mike Paulson came by.')]) });
    assert('a reflection that is only a Paulson sentence leaves nothing → note', r.block === '' && /no nightly reflection/.test(r.note), r.note);
  }

  console.log('dropPaulson');
  const dp = mi.dropPaulson('One. Paulson two. Three.\nFour.');
  assert('drops the sentence, keeps lines', dp === 'One. Three.\nFour.', JSON.stringify(dp));
  assert('null is empty', mi.dropPaulson(null) === '');

  console.log('the real background off disk');
  {
    let bg = '';
    try { bg = mags.loadIdentity(); } catch (e) { bg = ''; }
    assert('her character file loads', bg.length > 0);
    const m = bg.match(mi.rule3Re());
    assert('her character file has 0 Rule 3 hits', !m, m ? JSON.stringify(m[0]) + ' at ' + bg.indexOf(m[0]) : '');
  }

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
