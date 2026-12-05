// Retry only the pages whose read gave up, one at a time, slower.
const fs = require('fs');
const c = JSON.parse(fs.readFileSync(__dirname + '/_claims.json', 'utf8'));
const want = new Set(c.filter((x) => x.readError).map((x) => x.popid));
const src = fs.readFileSync(__dirname + '/dumpPages.js', 'utf8')
  .replace("rows.filter((r) => String(r.SMPageId || '').trim())", "rows.filter((r) => String(r.SMPageId || '').trim() && WANT.has(r.POPID))")
  .replace('const N = 4;', 'const N = 1;')
  .replace("require('/root/GodWorld/lib/env');", "require('/root/GodWorld/lib/env'); const WANT = new Set(" + JSON.stringify([...want]) + ");");
fs.writeFileSync(__dirname + '/_retry_run.js', src);
