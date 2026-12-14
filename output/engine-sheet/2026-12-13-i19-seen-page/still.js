// infrastructure.19, who was seen (2026-12-13): a phone-sized still of a person's page with "Seen last night" scrolled into
// view (the rehearsal kit's shot.js, plus the scroll). Reads the built page; writes only the PNG.
//   node still.js <page.html> <who-hash> <out.png>      e.g. who-desmond-morton-00051
const { chromium } = require('/root/GodWorld/node_modules/playwright');
(async () => {
  const [page, hash, out] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 420, height: 800 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });
  await pg.goto('file://' + page + '#' + hash, { waitUntil: 'load' });
  await pg.waitForTimeout(9000);
  const seen = await pg.evaluate(() => {
    const h = Array.from(document.querySelectorAll('#pBody h3')).find(x => x.textContent === 'Seen last night'); if (!h) return null;
    h.scrollIntoView({ block: 'start' });
    const ul = h.nextElementSibling;
    return { lines: Array.from(ul.querySelectorAll('li')).map(li => li.innerText), links: Array.from(ul.querySelectorAll('button.link')).map(x => x.textContent) };
  });
  await pg.waitForTimeout(500);
  await pg.screenshot({ path: out });
  console.log(JSON.stringify({ hash, errors: errs, name: await pg.evaluate(() => document.getElementById('pName').textContent), seen }));
  await b.close();
})();
