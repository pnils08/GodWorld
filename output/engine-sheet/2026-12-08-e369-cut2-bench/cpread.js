// Read-only: the bench web app's checkpoint manifest (action=checkpoint), as benchfire.js reads it. Never prints the key.
require('/root/GodWorld/lib/env');
const https = require('https');
const URL = 'https://script.google.com/macros/s/AKfycbxxCwKERRGb3Gk6SYg6T2nrGKf8NrKQ-pY-BOG5sdaKclEkf2jGqS3IBhgrs5IDdlmC/exec';
function get(u, hops = 0) { return new Promise((res, rej) => { const t0 = Date.now(); const q = https.get(u, r => {
  if ([301, 302, 303, 307].includes(r.statusCode) && r.headers.location && hops < 5) { r.resume(); return res(get(r.headers.location, hops + 1)); }
  let b = ''; r.on('data', d => b += d); r.on('end', () => res({ status: r.statusCode, body: b, ms: Date.now() - t0 })); });
  q.setTimeout(400000, () => q.destroy(new Error('timeout'))); q.on('error', rej); }); }
(async () => {
  const t0 = Date.now();
  const r = await get(URL + '?' + new URLSearchParams({ token: process.env.CYCLE_TRIGGER_TOKEN, action: 'checkpoint' }));
  let j = null; try { j = JSON.parse(r.body); } catch (e) {}
  console.log(JSON.stringify({ http: r.status, ms: Date.now() - t0, json: j, nonJsonHead: j ? null : r.body.replace(/\s+/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 300) }));
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
