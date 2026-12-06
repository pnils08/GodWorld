#!/usr/bin/env node
'use strict';
// engine.377 — sweep every regex literal in phase*/, utilities/, lib/ (non-test) and list the ones that
// match a faith leader's RoleType. Run: node output/research-build/2026-12-06-e377-engine/rxSweep.js [title ...]
// Default titles: the old "Senior Pastor / Faith Leader" (as stored and lowercased — some callers lowercase first).
// --diff: compare the old title against every new "<Title>, <house>" (8 titles x 15 houses) and print only the
// regexes whose answer changes for some new title (generic splitters / whitespace classes drop out).
const fs = require('fs'), path = require('path');
const acorn = require('/root/GodWorld/node_modules/acorn');
const ROOT = path.resolve(__dirname, '..', '..', '..');
const walk = (n, f) => {
  if (!n || typeof n.type !== 'string') return;
  f(n);
  for (const k in n) {
    const v = n[k];
    if (Array.isArray(v)) v.forEach(c => c && typeof c.type === 'string' && walk(c, f));
    else if (v && typeof v.type === 'string') walk(v, f);
  }
};
const DIFF = process.argv.includes('--diff');
const NEW = DIFF ? require('./titles.js').ALL_COMBOS : [];
const titles = process.argv.slice(2).filter(a => a !== '--diff').length ? process.argv.slice(2).filter(a => a !== '--diff') : ['Senior Pastor / Faith Leader'];
const probes = [];
titles.forEach(t => { probes.push(t); if (t.toLowerCase() !== t) probes.push(t.toLowerCase()); });
const files = [];
const rec = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) rec(p); else if (/\.js$/.test(e.name) && !/\.test\.js$/.test(e.name)) files.push(p); } };
fs.readdirSync(ROOT).filter(d => /^phase/.test(d)).concat(['utilities', 'lib']).forEach(d => fs.existsSync(path.join(ROOT, d)) && rec(path.join(ROOT, d)));
let parseFail = 0;
const hits = [];
for (const f of files) {
  let ast;
  try { ast = acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 2022, locations: true, sourceType: 'script', allowReturnOutsideFunction: true, allowHashBang: true }); }
  catch (e) {
    try { ast = acorn.parse(fs.readFileSync(f, 'utf8'), { ecmaVersion: 2022, locations: true, sourceType: 'module', allowHashBang: true }); }
    catch (e2) { parseFail++; console.error('PARSE FAIL', path.relative(ROOT, f), e2.message); continue; }
  }
  walk(ast, n => {
    if (n.type !== 'Literal' || !n.regex) return;
    let re; try { re = new RegExp(n.regex.pattern, n.regex.flags.replace(/[gy]/g, '')); } catch (e) { return; }
    if (DIFF) {
      const oldC = re.test(titles[0]), oldL = re.test(titles[0].toLowerCase());
      const ch = NEW.filter(t => re.test(t) !== oldC || re.test(t.toLowerCase()) !== oldL);
      if (ch.length) hits.push(path.relative(ROOT, f) + ':' + n.loc.start.line + '  old=' + oldC + '/' + oldL + '  changes on ' + ch.length + '/' + NEW.length + ' e.g. ' + JSON.stringify(ch.slice(0, 3)) + '  /' + n.regex.pattern.slice(0, 140) + '/' + n.regex.flags);
      return;
    }
    const m = probes.filter(s => re.test(s));
    if (m.length) hits.push(path.relative(ROOT, f) + ':' + n.loc.start.line + '  matches ' + JSON.stringify(m) + '  /' + n.regex.pattern.slice(0, 140) + '/' + n.regex.flags);
  });
}
console.log(files.length + ' files scanned, ' + parseFail + ' parse failures');
hits.forEach(h => console.log(h));
