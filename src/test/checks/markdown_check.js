// Node checks of the guide's own Markdown reader (static/page/guide/markdown.js), run by the Java server group "guide_reader":
// node src/test/checks/markdown_check.js  prints one line of JSON, {check: true/false}. No browser: a small stand-in for the page's document.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(__dirname, '..', '..', '..');
class Node_ { constructor(tag) { this.tagName = tag; this.kids = []; this.attrs = {}; this.text = null; }
  appendChild(k) { if (k.tagName === '#frag') this.kids.push(...k.kids); else this.kids.push(k); return k; }
  setAttribute(n, v) { this.attrs[n] = String(v); } getAttribute(n) { return n in this.attrs ? this.attrs[n] : null; }
  set id(v) { this.attrs.id = v; } get id() { return this.attrs.id; } set className(v) { this.attrs.class = v; } get firstChild() { return this.kids[0]; }
  set textContent(v) { this.kids = [Object.assign(new Node_('#text'), { text: String(v) })]; } }
const document = { createElement: t => new Node_(t.toUpperCase()), createTextNode: v => Object.assign(new Node_('#text'), { text: String(v) }), createDocumentFragment: () => new Node_('#frag') };
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const html = n => n.tagName === '#text' ? esc(n.text) : n.tagName === '#frag' ? n.kids.map(html).join('') : '<' + n.tagName.toLowerCase() + Object.keys(n.attrs).map(k => ' ' + k + '="' + esc(n.attrs[k]) + '"').join('') + '>' + n.kids.map(html).join('') + '</' + n.tagName.toLowerCase() + '>';
const tags = n => [n.tagName].concat(...n.kids.map(tags));
const words = n => n.tagName === '#text' ? n.text : n.kids.map(words).join('');
const ctx = vm.createContext({ document });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'static/page/guide/markdown.js'), 'utf8'), ctx);
const opts = { link: h => /^[\w-]+\.md$/.test(h) ? { href: '/guide/' + h.slice(0, -3), part: h.slice(0, -3) } : /^https?:\/\//.test(h) ? { href: h } : null,
  pic: s => /^pictures\/[\w-]+\.png$/.test(s) ? '/guide/' + s : null };
const out = md => ctx.mdRender(md, opts);
const ck = {};
let f = out('Before <script>alert(1)</script> and <img src=x onerror="alert(2)"> <b>bold?</b>');
ck['HTML in a .md is shown as text: no script, img or b element is made, and every character is there'] = !tags(f).some(t => /^(SCRIPT|IMG|B)$/.test(t)) && words(f) === 'Before <script>alert(1)</script> and <img src=x onerror="alert(2)"> <b>bold?</b>';
f = out('```\n<script>x()</script>\n```\n\n| <i>a</i> | b |\n|---|---|\n| <style>c</style> | `<u>` |\n\n- <iframe src=x>\n\n> <svg onload=y>\n\n# <em>Title</em>');
ck['in code, tables, lists, quotes and headings too'] = !tags(f).some(t => /^(SCRIPT|I|STYLE|U|IFRAME|SVG)$/.test(t)) && words(f).includes('<script>x()</script>') && words(f).includes('<iframe src=x>') && words(f).includes('<em>Title</em>');
f = out('[run](javascript:alert(1)) [data](data:text/html,<b>x</b>) [file](../../README.md) [up](../creation-context/x.md)');
ck['a link that is not a part of the guide or a web address is only its words'] = !tags(f).includes('A') && /run/.test(words(f)) && /file/.test(words(f));
f = out('[next part](05-finding-your-way.md) and [the web](https://example.com/a)');
const as = []; (function walk(n) { if (n.tagName === 'A') as.push(n); n.kids.forEach(walk); })(f);
ck['a link to another part goes to its page; a web address opens apart, without telling where it came from'] = as.length === 2 && as[0].attrs.href === '/guide/05-finding-your-way' && as[0].attrs['data-part'] === '05-finding-your-way' && as[1].attrs.target === '_blank' && as[1].attrs.rel === 'noopener noreferrer';
f = out('![The chart](pictures/chart.png) ![elsewhere](../../secret.png) ![x" onerror="y](pictures/a.png)');
const imgs = []; (function walk(n) { if (n.tagName === 'IMG') imgs.push(n); n.kids.forEach(walk); })(f);
ck["a picture is shown only when it is one of the guide's own, its words kept as written"] = imgs.length === 2 && imgs[0].attrs.src === '/guide/pictures/chart.png' && imgs[0].attrs.alt === 'The chart' && imgs[1].attrs.alt === 'x" onerror="y' && !('onerror' in imgs[1].attrs) && /\(picture: elsewhere\)/.test(words(f));
const b = ctx.mdParse('# Part\n\n## 3. A section\n\nOne line\nand the next.\n\n- a\n- b\n  more of b\n\n1. one\n2. two\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n---\n');
ck['blocks: headings, a paragraph from its lines, lists (a line under an item is part of it), a table, a line'] = JSON.stringify(b.map(x => x.t)) === JSON.stringify(['h', 'h', 'p', 'ul', 'ol', 'table', 'hr']) && b[2].text === 'One line and the next.' && b[3].items[1] === 'b more of b' && b[5].rows[0].join() === '1,2';
f = out('- one\n  - **in** one\n  - also\n    more of it\n- two');
ck['a list inside a point is a list of its own there, not words run together'] = f.kids.length === 1 && f.kids[0].kids.length === 2 && f.kids[0].kids[0].kids.some(k => k.tagName === 'UL' && k.kids.length === 2 && words(k.kids[1]) === 'also more of it') && words(f.kids[0].kids[1]) === 'two';
const pic = out('![The chart](pictures/chart.png)').kids[0].kids[0];
ck['a picture opens at its full size when it is clicked'] = pic.tagName === 'A' && pic.attrs.href === '/guide/pictures/chart.png' && pic.attrs.target === '_blank';
const inl = ctx.mdInline('**bold** *slanted* `co*de*` \\*not\\* snake_case_name');
ck['inline: bold, slanted, code as it is, escaped marks, an underscore inside a word'] = inl.map(x => x.t).join() === 'b,text,i,text,code,text' && ctx.mdText(inl) === 'bold slanted co*de* *not* snake_case_name';
f = out('## 3. The chart in one minute');
ck['a heading gets an id to link to'] = f.kids[0].tagName === 'H3' && f.kids[0].attrs.id === 'h-3-the-chart-in-one-minute';
let all = true;
for (const n of fs.readdirSync(path.join(ROOT, 'docs/guide')).filter(n => n.endsWith('.md'))) {
  const t = fs.readFileSync(path.join(ROOT, 'docs/guide', n), 'utf8'), r = out(t);
  if (tags(r).some(x => /^(SCRIPT|STYLE|IFRAME)$/.test(x)) || !words(r).length) all = false;
}
ck['every part of docs/guide/ is read without error'] = all;
console.log(JSON.stringify(ck));
