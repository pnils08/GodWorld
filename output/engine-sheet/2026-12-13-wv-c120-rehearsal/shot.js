const { chromium } = require('/root/GodWorld/node_modules/playwright');
(async () => {
  const [page, hash, out] = process.argv.slice(2);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 420, height: 800 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + page + '#' + hash, { waitUntil: 'load' });
  await pg.waitForTimeout(9000);
  await pg.screenshot({ path: out });
  console.log('errors', errs.length, errs.slice(0, 3).join(' | '), '| body text:', (await pg.evaluate(() => document.body.innerText)).replace(/\n+/g, ' / ').slice(0, 700));
  await b.close();
})();
