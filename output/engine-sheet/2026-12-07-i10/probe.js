// infrastructure.10 Task 1 — read-only v5 probe. No write, no delete.
require('/root/GodWorld/lib/env');
const https = require('https'); const fs = require('fs');
const KEY = process.env.SUPERMEMORY_CC_API_KEY;
const OUT = process.argv[2];
function call(method, path, body) {
  return new Promise(res => {
    const t0 = Date.now(); const payload = body ? JSON.stringify(body) : null;
    const h = { Authorization: 'Bearer ' + KEY };
    if (payload) { h['Content-Type'] = 'application/json'; h['Content-Length'] = Buffer.byteLength(payload); }
    const r = https.request({ hostname: 'api.supermemory.ai', path, method, headers: h }, resp => {
      let d = ''; resp.on('data', c => d += c); resp.on('end', () => {
        let j = null; try { j = JSON.parse(d); } catch (e) {}
        res({ method, path, body, status: resp.statusCode, ms: Date.now() - t0, headers: { deprecation: resp.headers.deprecation, sunset: resp.headers.sunset }, json: j, raw: j ? undefined : d.slice(0, 500) });
      });
    });
    r.on('error', e => res({ method, path, body, status: 'ERR', err: String(e) }));
    r.setTimeout(30000, () => { r.destroy(); res({ method, path, body, status: 'TIMEOUT' }); });
    if (payload) r.write(payload); r.end();
  });
}
(async () => {
  const runs = [];
  const nss = ['bay-tribune', 'wd-business', 'citizen-pages', 'cp-POP-00005'];
  const q = { 'bay-tribune': 'Vinnie Keane', 'wd-business': 'Dillon Clinic', 'citizen-pages': 'Mags Corliss', 'cp-POP-00005': 'journal' };
  for (const ns of nss) for (const mode of ['chunks', 'hybrid']) runs.push(await call('POST', `/ns/${ns}/search`, { query: q[ns], searchMode: mode, limit: 5, threshold: 0.6 }));
  // §Search quality comparison: v3 vs v5 chunks @0.6 on world-data
  for (const qq of ['who owns Dillon Clinic', 'Baylight District location']) {
    runs.push(await call('POST', '/v3/search', { q: qq, containerTags: ['world-data'], limit: 5 }));
    runs.push(await call('POST', '/ns/world-data/search', { query: qq, searchMode: 'chunks', limit: 5, threshold: 0.6 }));
  }
  // cross-namespace score scale: same query, two namespaces
  runs.push(await call('POST', '/ns/world-data/search', { query: 'Vinnie Keane', searchMode: 'chunks', limit: 5, threshold: 0.6 }));
  runs.push(await call('POST', '/ns/bay-tribune/search', { query: 'Vinnie Keane', searchMode: 'chunks', limit: 5, threshold: 0.6 }));
  // v4 hybrid today (card builders + wiki) for shape compare
  runs.push(await call('POST', '/v4/search', { q: 'Dillon Clinic', containerTag: 'bay-tribune', searchMode: 'hybrid', limit: 5 }));
  runs.push(await call('POST', '/ns/bay-tribune/search', { query: 'Dillon Clinic', searchMode: 'hybrid', limit: 5, threshold: 0.6 }));
  // list + get + profile
  const list = await call('POST', '/ns/bay-tribune/list/documents?page=1&limit=3', {}); runs.push(list);
  const docs = list.json && (list.json.documents || list.json.results || list.json.data || []);
  const id = Array.isArray(docs) && docs[0] && (docs[0].id || docs[0].documentId);
  if (id) runs.push(await call('GET', `/ns/bay-tribune/document/${encodeURIComponent(id)}?include=chunks,memories`));
  runs.push(await call('POST', '/ns/citizen-pages/list/documents?page=1&limit=3', {}));
  runs.push(await call('POST', '/ns/mags/profile', {}));
  fs.writeFileSync(OUT, JSON.stringify(runs, null, 1));
  for (const r of runs) console.log(r.status, r.ms + 'ms', r.method, r.path, r.body ? JSON.stringify(r.body).slice(0, 90) : '', r.headers && r.headers.deprecation ? 'DEPRECATION ' + r.headers.deprecation : '', r.raw ? 'RAW ' + r.raw.slice(0, 200) : '');
})();
