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
  // what this week's data has to show (the same build the page was made from): a target is picked from it, and a
  // check whose rows the week does not have is skipped with a line, not failed
  const WV = require('../world-view/build.js'), slugOf = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), skipped = [];
  const T = { hall: null, link: null, paper: null };
  WV.hoods.forEach(h => { const placed = bi => h.lay.parcels.some(q => q.b === bi);
    h.biz.forEach((x, bi) => { if (x.offices && !T.hall) T.hall = { hood: slugOf(h.name), worked: !!x.offices.worked, money: !!x.offices.money, bets: h.people.some(q => q.bets) };
      if (placed(bi) && (!T.link || (x.night && !T.link.night))) T.link = { n: x.n, hood: h.name, num: String(x.id).replace(/\D/g, ''), night: !!x.night }; });
    h.people.forEach(q => { if (q.paper && !T.paper) T.paper = slugOf(q.n) + '-' + String(q.id).replace(/\D/g, ''); }); });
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
    await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#' + (T.hall ? T.hall.hood : 'downtown'), { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.hall = await dp.evaluate(() => { const H = __wv.world.H, bi = H.biz.findIndex(x => x.offices); if (bi < 0) return 'no city hall on Downtown'; __wv.biz(bi); return document.getElementById('pName').textContent + ' | ' + document.getElementById('pBody').innerText.replace(/\n+/g, ' / ').slice(0, 2400); });
    out.bets = await dp.evaluate(() => { const d = __wv.world.H.people.find(p => p.bets); if (!d) return 'nobody on Downtown has a slip'; __wv.visit(d.id); return d.n + ' | ' + (/Bets\s*([^]*?)(In their words|This week|$)/i.exec(document.getElementById('pBody').innerText) || ['', ''])[1].replace(/\n+/g, ' / ').slice(0, 200); });
    // a link straight to a business, and into its room (M2); someone named in a printed piece has it on their page
    await dp.close(); dp = await b.newPage({ viewport: { width: 420, height: 800 } }); dp.on('pageerror', e => errs.push('PAGEERR ' + e.message)); await dp.addInitScript(() => { window.WV_DEBUG = {}; }); await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#place-' + T.link.num, { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.link = await dp.evaluate(() => document.getElementById('pName').textContent + ' | ' + __wv.world.H.name + ' | ' + location.hash + ' | ' + (/Last night[^]*?(?=Key people|$)/i.exec(document.getElementById('pBody').innerText) || [''])[0].replace(/\n+/g, ' / ').slice(0, 160));
    await dp.close(); dp = await b.newPage({ viewport: { width: 420, height: 800 } }); dp.on('pageerror', e => errs.push('PAGEERR ' + e.message)); await dp.addInitScript(() => { window.WV_DEBUG = {}; }); await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#place-' + T.link.num + '-inside', { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.room = await dp.evaluate(() => document.getElementById('pBody').innerText.replace(/\n+/g, ' / ').slice(0, 90));
    await dp.close(); dp = await b.newPage({ viewport: { width: 420, height: 800 } }); dp.on('pageerror', e => errs.push('PAGEERR ' + e.message)); await dp.addInitScript(() => { window.WV_DEBUG = {}; }); await dp.goto('file://' + require('path').resolve(process.argv[2]) + '#who-' + (T.paper || 'nobody'), { waitUntil: 'load' }); await dp.waitForTimeout(4000);
    out.paper = await dp.evaluate(() => document.getElementById('pName').textContent + ' | ' + (/In the paper\s*([^]*?)(In their words|This week|$)/i.exec(document.getElementById('pBody').innerText) || ['', ''])[1].replace(/\n+/g, ' / ').slice(0, 200));
    await dp.close(); }
  // the day on the street: three parts under the facts; a tap holds one, a second tap lets the day run
  await pg.goto('file://' + require('path').resolve(process.argv[2]) + '#lake-merritt', { waitUntil: 'load' }); await pg.reload({ waitUntil: 'load' }); await pg.waitForTimeout(4000);
  const dayRead = () => pg.evaluate(() => { const bs = Array.from(document.querySelectorAll('#dayBar button')); return [bs.map(b => b.textContent).join('/'), bs.findIndex(b => b.getAttribute('aria-pressed') === 'true'), document.getElementById('dayBar') ? document.getElementById('dayBar').textContent : '', document.body.classList.contains('day')]; });
  out.day0 = await dayRead();
  // a page built NIGHTPART=1 has last night first (four keys): the street opens on it; its morning is read by a tap, and Evening is the fourth key
  const night = out.day0[0].indexOf('Last night/') === 0, EVE = night ? 3 : 2; out.night = night;
  if (night) { await pg.evaluate(() => document.querySelectorAll('#dayBar button')[1].click()); await pg.waitForTimeout(1500); out.dayMorning = await dayRead(); await pg.evaluate(() => document.querySelectorAll('#dayBar button')[1].click()); await pg.waitForTimeout(500); }
  await pg.evaluate(i => document.querySelectorAll('#dayBar button')[i].click(), EVE); await pg.waitForTimeout(1500); out.dayHeld = await dayRead();
  await pg.evaluate(i => document.querySelectorAll('#dayBar button')[i].click(), EVE); await pg.waitForTimeout(1500); out.dayRuns = await dayRead();
  // a friend across the road, seen to arrive (work list N17): the look-test knob takes every chance to go over, the
  // clock is stepped with nothing drawn (__wv.tick) until someone who set off for a friend has crossed and met them, or
  // the pass down the street ends. The busiest streets, each part of the day, until one does.
  { const order = WV.hoods.map(h => [slugOf(h.name), h.people.length]).sort((x, y) => y[1] - x[1]).slice(0, 6).map(x => x[0]); out.tie = { setOff: 0, runs: 0 };
    for (const hood of order) { for (const part of [0, 1, 2]) {
      const tp = await b.newPage({ viewport: { width: 420, height: 800 } }); tp.on('pageerror', e => errs.push('PAGEERR ' + e.message));
      await tp.addInitScript(pt => { window.WV_DEBUG = { tie: true, manual: true, part: pt }; }, part);
      await tp.goto('file://' + require('path').resolve(process.argv[2]) + '#' + hood, { waitUntil: 'load' }); await tp.waitForTimeout(3500);
      const r = await tp.evaluate(() => { let n = 0, ok = true; while (n < 2400 && ok && !(window.__wvTieMet >= 1)) { for (let i = 0; i < 100 && ok; i++) ok = __wv.tick(0.05); n += 100; }
        return { sim: n * 0.05, over: window.__wvTieOver || 0, crossed: (window.__wvX || []).filter(x => x[2] === 'tie').length, met: window.__wvTieMet || 0 }; });
      await tp.close(); out.tie.runs++; out.tie.setOff += r.over;
      if (r.met && r.crossed) { out.tie.met = hood + ', ' + ['morning', 'afternoon', 'evening'][part] + ': ' + r.over + ' set off, ' + r.crossed + ' over the stripes, ' + r.met + ' met, in ' + r.sim + ' s of street time'; break; } }
      if (out.tie.met) break; } }
  // through the door (work list I11): from a business's front, Go inside walks up and lands in the room; the way back lands outside
  if (T.link) { const gp = await b.newPage({ viewport: { width: 420, height: 800 } }); gp.on('pageerror', e => errs.push('PAGEERR ' + e.message));
    await gp.goto('file://' + require('path').resolve(process.argv[2]) + '#place-' + T.link.num, { waitUntil: 'load' }); await gp.waitForTimeout(4000);
    const tap = re => gp.evaluate(src => { const x = Array.from(document.querySelectorAll('button')).filter(q => new RegExp(src).test(q.textContent.trim()))[0]; if (x) x.click(); return !!x; }, re);
    const inNow = () => gp.evaluate(() => document.body.classList.contains('inside'));
    out.door = [await tap('^Go inside$')]; await gp.waitForTimeout(2500); out.door.push(await inNow()); out.door.push(await tap('^Back to the front of|^Back outside')); await gp.waitForTimeout(2500); out.door.push(await inNow()); await gp.close(); }
  // the 3D library blocked (work list M3): the page says so in plain words and shows no dead keys
  { const np = await b.newPage({ viewport: { width: 420, height: 800 } }); await np.route(/cdnjs|jsdelivr/, r => r.abort());
    await np.goto('file://' + require('path').resolve(process.argv[2]), { waitUntil: 'load' }); await np.waitForTimeout(1500);
    out.no3d = await np.evaluate(() => { const n = document.getElementById('note'), k = document.getElementById('keys'); return [n.hidden, n.textContent, k ? getComputedStyle(k).display : 'none']; }); await np.close(); }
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
  if (out.night) { if (out.day0[0] !== 'Last night/Morning/Afternoon/Evening' || out.day0[1] !== 0 || out.day0[3]) bad.push('a street of a night-part page did not open on last night, in the dark, with the four parts under its facts'); }
  else if (out.day0[0] !== 'Morning/Afternoon/Evening' || out.day0[1] !== 0) bad.push('a street did not open on its morning with the three parts under its facts');
  if (out.dayHeld[1] !== (out.night ? 3 : 2) || !/held/.test(out.dayHeld[2])) bad.push('a tap on Evening did not hold the street at evening');
  if (/held/.test(out.dayRuns[2])) bad.push('a second tap did not let the day run');
  // the light of the day (I7 cut 2): the morning is daylight unless the page was built LIGHT=0; either way a street held at evening is the dusk
  if (out.dayHeld[3]) bad.push('a street held at evening is in daylight');
  console.log('the light of the day: ' + (out.day0[3] ? 'on' : 'off (this page was built with LIGHT=0: one dusk)'));
  const outOf = t => Number((/(\d+) out/.exec(t) || [])[1]), am = out.night ? out.dayMorning : out.day0; if (!(outOf(am[2]) > 0 && outOf(out.dayHeld[2]) > 0 && outOf(am[2]) !== outOf(out.dayHeld[2]))) bad.push('morning and evening have the same people out on Lake Merritt');
  if (out.night) console.log('the night part: on (Lake Merritt opens on last night, ' + outOf(out.day0[2]) + ' out)');
  if (!/Elected.*Mayor.*Council.*District 1.*Appointed \(\d+\)/i.test(hallAll)) bad.push('city hall did not list its seats, elected first');
  if (!T.hall || !T.hall.worked) skipped.push('no seat worked an initiative this week'); else if (!/Worked this week.*(District \d|Mayor)/i.test(hallAll)) bad.push('city hall did not show the week\'s council work');
  if (!T.hall || !T.hall.money) skipped.push('no treasury row this week'); else if (!/City money this week.*(In|Out) \$[\d,]+.*The city holds \$/i.test(hallAll)) bad.push('city hall did not show the week\'s money');
  if (out.link.indexOf(T.link.n + ' | ' + T.link.hood + ' | #place-' + T.link.num + ' |') !== 0) bad.push('a link to a business did not open it');
  if (!T.link.night) skipped.push('no business was named in a night line'); else if (!/\| Last night/i.test(out.link)) bad.push('a business named in a night line does not list who was there');
  if (!/Back to the front of/.test(out.room)) bad.push('a link into a room did not go inside');
  if (!T.paper) skipped.push('nobody on a street is in a printed piece'); else if (!/Week \d+/.test(out.paper)) bad.push('a person named in a printed piece does not show it');
  if (!T.hall || !T.hall.bets) skipped.push('nobody on city hall\'s street has a slip'); else if (!/\$\d/.test(out.bets)) bad.push('a bettor\'s page did not show their slip');
  if (!T.link) skipped.push('no business on a street to go into'); else if (!(out.door[0] && out.door[1] === true && out.door[2] && out.door[3] === false)) bad.push('Go inside did not land in the room, or the way back did not land outside (' + out.door.join(',') + ')');
  if (out.no3d[0] || !/did not load/.test(out.no3d[1]) || out.no3d[2] !== 'none') bad.push('with the 3D library blocked the page did not say so, or left its keys up');
  if (out.tie.met) console.log('a friend across the road: ' + out.tie.met); else if (!out.tie.setOff) skipped.push('nobody had a friend across the road on the six busiest streets'); else bad.push(out.tie.setOff + ' set off across the road for a friend on the six busiest streets and none was seen to arrive');
  if (skipped.length) console.log('skipped (the week has no such row): ' + skipped.join('; '));
  if (bad.length) { console.error('SMOKE FAIL ' + bad.join('; ')); process.exit(1); }
  console.log('SMOKE PASS');
})().catch(e => { console.error('SMOKE FAIL', e.message); process.exit(1); });
