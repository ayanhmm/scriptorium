// Checks of the page's pure logic under plain Node (no browser): node src/test/checks/logic/run.js (src/test/check-pages.sh runs it).
// Each *_logic.js file here takes named functions out of a page script (load(file, names)) and checks them; it answers its checks
// as { sentence: true/false }. The page's script is one function split over files, so its functions are lifted out by their text.
'use strict';
const fs = require('fs'), path = require('path');
const HOME = path.resolve(__dirname, '../../../..');
// the source of each named top-level function (or `var name = …;` line) in a page file, made into one module
function load(file, names, extra) {
  const src = fs.readFileSync(path.join(HOME, file), 'utf8'), parts = [];
  for (const n of names) {
    let at = src.search(new RegExp('^function ' + n + '\\(', 'm'));
    if (at < 0) {
      const v = src.match(new RegExp('^var ' + n + ' = .*;.*$', 'm'));
      if (!v) throw new Error(file + ': no ' + n);
      parts.push(v[0]); continue;
    }
    let i = src.indexOf('{', at), depth = 0, quote = null;
    for (; i < src.length; i++) {
      const c = src[i];
      if (quote) { if (c === '\\') i++; else if (c === quote) quote = null; continue; }
      if (c === "'" || c === '"' || c === '`') quote = c;
      else if (c === '/' && src[i + 1] === '/') i = src.indexOf('\n', i);
      else if (c === '{') depth++;
      else if (c === '}' && --depth === 0) break;
    }
    parts.push(src.slice(at, i + 1));
  }
  return new Function((extra || '') + '\n' + parts.join('\n') + '\nreturn {' + names.join(',') + '};')();
}
let bad = 0, n = 0;
for (const f of fs.readdirSync(__dirname).filter((x) => x.endsWith('_logic.js')).sort()) {
  const checks = require(path.join(__dirname, f))(load);
  for (const [k, v] of Object.entries(checks)) { n++; if (!v) { bad++; console.log('  FAILED ' + f + ': ' + k); } }
}
console.log('page logic: ' + n + ' checks, ' + bad + ' failed');
process.exit(bad ? 1 : 0);
