#!/usr/bin/env node
'use strict';
// Drives a built Oakland week page in headless Chrome at a phone's size and reports what it saw (work list M4).
// node scripts/worldViewSmoke.js <built page.html>   — exits 1 on a page error or a step that did not land.
// Reads the page only; writes nothing. The page check (worldViewCheck.js) proves the data; this proves it opens.
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 420, height: 800 } });
  const errs = []; pg.on('pageerror', e => errs.push('PAGEERR ' + e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 200)); });
  await pg.goto('file://' + require('path').resolve(process.argv[2]), { waitUntil: 'load' });
  await pg.waitForTimeout(6000);
  const out = {};
  out.hint = await pg.evaluate(() => [document.getElementById('hint').textContent, (document.getElementById('top') || {}).innerText || ''].join(' || ').slice(0, 300));
  await pg.click('#bPeople'); 
  for (const q of ['married', 'POP-00325', 'OakHouse', 'isabel', 'zzzqqq', '']) {
    await pg.fill('#q', q); await pg.waitForTimeout(150);
    out['q:' + q] = await pg.evaluate(() => [document.getElementById('pcount').textContent, Array.from(document.querySelectorAll('#peopleList li')).slice(0, 2).map(l => l.innerText.replace(/\n/g, ' / ').slice(0, 150)), document.querySelectorAll('#peopleList li').length]);
  }
  await pg.evaluate(() => { const l = document.querySelectorAll('#peopleList li'); l[l.length - 1].querySelector('button').click(); });
  out.more = await pg.evaluate(() => [document.getElementById('pcount').textContent, document.querySelectorAll('#peopleList li').length]);
  await pg.fill('#q', ''); await pg.waitForTimeout(150);
  await pg.evaluate(() => document.querySelector('#peopleList li button').click()); await pg.waitForTimeout(5000);
  out.person = await pg.evaluate(() => [document.getElementById('person').hidden, document.getElementById('pName').textContent, document.getElementById('pMeta').innerText.slice(0, 400), location.hash]);
  out.top = await pg.evaluate(() => Array.from(document.querySelectorAll('#top *')).map(e => e.childElementCount ? '' : e.textContent).filter(Boolean).join(' | ').slice(0, 300));
  // a street with a big life event opens on it: the line under the facts, and a tap opens that person
  await pg.goto('file://' + require('path').resolve(process.argv[2]) + '#fruitvale', { waitUntil: 'load' }); await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(5000);
  out.sharp = await pg.evaluate(() => { const b = document.querySelector('#facts button.sharp'); return b ? b.textContent : ''; });
  if (out.sharp) { await pg.evaluate(() => document.querySelector('#facts button.sharp').click()); await pg.waitForTimeout(1500); out.sharpOpens = await pg.evaluate(() => [document.getElementById('person').hidden, document.getElementById('pName').textContent]); }
  // city hall lists its seats; someone with a slip this week has it on their page (a second page, with the look-test handle)
  { let dp = await b.newPage({ viewport: { width: 420, height: 800 } }); dp.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    await dp.addInitScript(() => { window.WV_DEBUG = {}; });
    await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#downtown', { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.hall = await dp.evaluate(() => { const H = __wv.world.H, bi = H.biz.findIndex(x => x.offices); if (bi < 0) return 'no city hall on Downtown'; __wv.biz(bi); return document.getElementById('pName').textContent + ' | ' + document.getElementById('pBody').innerText.replace(/\n+/g, ' / ').slice(0, 2400); });
    out.bets = await dp.evaluate(() => { const d = __wv.world.H.people.find(p => p.bets); if (!d) return 'nobody on Downtown has a slip'; __wv.visit(d.id); return d.n + ' | ' + (/Bets\s*([^]*?)(In their words|This week|$)/i.exec(document.getElementById('pBody').innerText) || ['', ''])[1].replace(/\n+/g, ' / ').slice(0, 200); });
    // a link straight to a business, and into its room (M2); someone named in a printed piece has it on their page
    await dp.close(); dp = await b.newPage({ viewport: { width: 420, height: 800 } }); dp.on('pageerror', e => errs.push('PAGEERR ' + e.message)); await dp.addInitScript(() => { window.WV_DEBUG = {}; }); await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#place-00041', { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.link = await dp.evaluate(() => document.getElementById('pName').textContent + ' | ' + __wv.world.H.name + ' | ' + location.hash + ' | ' + (/Last night[^]*?(?=Key people|$)/i.exec(document.getElementById('pBody').innerText) || [''])[0].replace(/\n+/g, ' / ').slice(0, 160));
    await dp.close(); dp = await b.newPage({ viewport: { width: 420, height: 800 } }); dp.on('pageerror', e => errs.push('PAGEERR ' + e.message)); await dp.addInitScript(() => { window.WV_DEBUG = {}; }); await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#place-00041-inside', { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.room = await dp.evaluate(() => document.getElementById('pBody').innerText.replace(/\n+/g, ' / ').slice(0, 90));
    await dp.close(); dp = await b.newPage({ viewport: { width: 420, height: 800 } }); dp.on('pageerror', e => errs.push('PAGEERR ' + e.message)); await dp.addInitScript(() => { window.WV_DEBUG = {}; }); await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#who-' + (process.env.WV_PAPER || 'teodoro-villalpando'), { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.paper = await dp.evaluate(() => document.getElementById('pName').textContent + ' | ' + (/In the paper\s*([^]*?)(In their words|This week|$)/i.exec(document.getElementById('pBody').innerText) || ['', ''])[1].replace(/\n+/g, ' / ').slice(0, 200));
    await dp.close(); }
  // the day on the street: three parts under the facts; a tap holds one, a second tap lets the day run
  await pg.goto('file://' + require('path').resolve(process.argv[2]) + '#lake-merritt', { waitUntil: 'load' }); await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(4000);
  const dayRead = () => pg.evaluate(() => { const bs = Array.from(document.querySelectorAll('#dayBar button')); return [bs.map(b => b.textContent).join('/'), bs.findIndex(b => b.getAttribute('aria-pressed') === 'true'), document.getElementById('dayBar') ? document.getElementById('dayBar').textContent : '']; });
  out.day0 = await dayRead();
  await pg.evaluate(() => document.querySelectorAll('#dayBar button')[2].click()); await pg.waitForTimeout(1500); out.dayHeld = await dayRead();
  await pg.evaluate(() => document.querySelectorAll('#dayBar button')[2].click()); await pg.waitForTimeout(1500); out.dayRuns = await dayRead();
  const hallAll = out.hall; if (out.hall.length > 300) out.hall = out.hall.slice(0, 120) + ' … ' + out.hall.slice(out.hall.search(/worked this week/i), out.hall.search(/worked this week/i) + 520);
  console.log(JSON.stringify(out, null, 1)); console.log(errs.slice(0, 8).join('\n') || 'no page errors');
  await b.close();
  const bad = [];
  if (errs.length) bad.push(errs.length + ' page error(s)');
  if (!/found/.test(out['q:married'][0])) bad.push('a search on a line of the week found nobody');
  if (out['q:zzzqqq'][2] !== 0) bad.push('a nonsense search listed someone');
  if (!(out.more[1] > out['q:'][2])) bad.push('Show more did not lengthen the list');
  if (out.person[0] || !out.person[1]) bad.push('a person did not open from the list');
  if (process.argv[3] === '--sharp' && !(out.sharp && out.sharpOpens && !out.sharpOpens[0] && out.sharp.indexOf(out.sharpOpens[1]) === 0)) bad.push('Fruitvale did not open on its big event, or the line did not open its person');
  if (out.day0[0] !== 'Morning/Afternoon/Evening' || out.day0[1] !== 0) bad.push('a street did not open on its morning with the three parts under its facts');
  if (out.dayHeld[1] !== 2 || !/held/.test(out.dayHeld[2])) bad.push('a tap on Evening did not hold the street at evening');
  if (/held/.test(out.dayRuns[2])) bad.push('a second tap did not let the day run');
  const outOf = t => Number((/(\d+) out/.exec(t) || [])[1]); if (!(outOf(out.day0[2]) > 0 && outOf(out.dayHeld[2]) > 0 && outOf(out.day0[2]) !== outOf(out.dayHeld[2]))) bad.push('morning and evening have the same people out on Lake Merritt');
  if (!/Elected.*Mayor.*Council.*District 1.*Appointed \(\d+\)/i.test(hallAll)) bad.push('city hall did not list its seats, elected first');
  if (!/Worked this week.*District \d.*City money this week.*In \$[\d,]+.*The city holds \$/i.test(hallAll)) bad.push('city hall did not show the week\'s council work and money');
  if (!/^Green & Gold Tavern \| Jack London \| #place-00041 \| Last night/i.test(out.link)) bad.push('a link to a business did not open it');
  if (!/Back to the front of/.test(out.room)) bad.push('a link into a room did not go inside');
  if (!/Week \d+/.test(out.paper)) bad.push('a person named in a printed piece does not show it');
  if (!/\$\d/.test(out.bets)) bad.push('a bettor\'s page did not show their slip');
  if (bad.length) { console.error('SMOKE FAIL ' + bad.join('; ')); process.exit(1); }
  console.log('SMOKE PASS');
})().catch(e => { console.error('SMOKE FAIL', e.message); process.exit(1); });
