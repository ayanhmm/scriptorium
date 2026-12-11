// Before a feature moves into an add-on: which names its page parts declare at the page's top level, and every place the
// rest of the page uses one of them (each of those places must ask ADDONS.<id> first, or move with the feature).
// Uses Node's own JavaScript parser (acorn, built into Node: nothing to install).
//
//   node --expose-internals web-java/tools/addon-uses.js <folder/part.js> [<folder/part.js> …]          parts still in static/page/js/
//   node --expose-internals web-java/tools/addon-uses.js --addon <folder> <part.js> …     parts already in user-additional-features/<folder>/page/
//
// Prints each declared name, then each use outside the moving parts as  part:line  name  (the line, shortened).
'use strict';
const fs = require('fs'), path = require('path');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const walk = require('internal/deps/acorn/acorn-walk/dist/walk');

const HOME = path.resolve(__dirname, '..'), PAGE = path.join(HOME, 'static', 'page');
let args = process.argv.slice(2), addonDir = null;
if (args[0] === '--addon') { addonDir = path.join(HOME, 'user-additional-features', args[1]); args = args.slice(2); }
const moving = new Set(args.map(a => path.basename(path.dirname(a)) + '/' + path.basename(a)));

// the page's script as the server puts it together: its js parts in order (an add-on's parts in its place)
const html = fs.readFileSync(path.join(PAGE, 'page.html'), 'utf8');
const parts = [];
for (const m of html.matchAll(/<!--#include (js\/[\w./-]+)-->|<!--#addon ([a-z-]+) js-->/g)) {
  if (m[1]) parts.push({ name: path.basename(path.dirname(m[1])) + '/' + path.basename(m[1]), text: fs.readFileSync(path.join(PAGE, m[1]), 'utf8') });
  else {
    const dir = path.join(HOME, 'user-additional-features', m[2]), j = path.join(dir, 'addon.json');
    if (!fs.existsSync(j)) continue;
    for (const p of (JSON.parse(fs.readFileSync(j, 'utf8')).page || {}).js || []) parts.push({ name: path.basename(path.dirname(p)) + '/' + path.basename(p), text: fs.readFileSync(path.join(dir, p), 'utf8'), addon: m[2] });
  }
}
let src = '', starts = [];
for (const p of parts) { starts.push(src.length); src += p.text; }
const src2 = src.replace('var ADDONS = __ADDONS__;', 'var ADDONS = {};       ');
const ast = acorn.parse(src2, { ecmaVersion: 'latest', locations: true });
const where = pos => { let i = 0; while (i + 1 < starts.length && starts[i + 1] <= pos) i++; const before = src.slice(starts[i], pos); return { part: parts[i].name, line: before.split('\n').length }; };

// the page's top level: the body of the one function the page is wrapped in
const iife = ast.body.find(s => s.type === 'ExpressionStatement');
const top = iife.expression.callee ? iife.expression.callee.body.body : iife.expression.body.body;
const declared = new Map();
for (const s of top) {
  const w = where(s.start);
  if (!moving.has(w.part)) continue;
  if (s.type === 'FunctionDeclaration') declared.set(s.id.name, w);
  if (s.type === 'VariableDeclaration') for (const d of s.declarations) if (d.id.type === 'Identifier') declared.set(d.id.name, w);
}
console.log('Declared by the moving parts (' + declared.size + '):\n  ' + [...declared.keys()].join(', '));
const uses = [];
walk.full(ast, n => {
  if (n.type !== 'Identifier' || !declared.has(n.name)) return;
  const w = where(n.start);
  if (moving.has(w.part)) return;
  uses.push(w.part + ':' + w.line + '  ' + n.name + '   ' + src.split('\n')[src.slice(0, n.start).split('\n').length - 1].trim().slice(0, 140));
});
console.log('\nUsed elsewhere (' + uses.length + '):');
for (const u of [...new Set(uses)]) console.log('  ' + u);
