// Breaks up long one-line statements in a JavaScript source, without changing what it does.
//   node --expose-internals mac-app/src/tools/split-long-lines.js FILE [--max N] [--script-in-html] [--check]
// A line longer than N characters (default 160) is split after its semicolons, and around a { … } block on it that holds
// more than one statement; each piece is indented by its depth in braces. A comment at the end of a split line moves above it.
// The tokens come from Node's own copy of the acorn parser, so a break can never fall inside a string, a regular expression or a
// template. Afterwards both versions are parsed and their syntax trees compared: if they differ in anything, nothing is written.
// --script-in-html: FILE is an HTML page; only its inline <script> blocks (not type="text/plain" or JSON ones) are changed.
// --check: write nothing; say how many lines would change (exit 1 if any).
'use strict';
const fs = require('fs');
const acorn = require('internal/deps/acorn/acorn/dist/acorn');
const args = process.argv.slice(2), file = args.find(a => !a.startsWith('--') && !/^\d+$/.test(a));
const MAX = +(args[args.indexOf('--max') + 1] || 0) || 160, HTML = args.includes('--script-in-html'), CHECK = args.includes('--check');
const OPTS = { ecmaVersion: 'latest', sourceType: 'script', allowReturnOutsideFunction: true };

function tokens(src) { const out = []; for (const t of acorn.tokenizer(src, OPTS)) out.push(t); return out; }

function reformat(src) {
  const toks = tokens(src), T = acorn.tokTypes;
  // the matching close of every { (template ${ … } counted too, never broken)
  const match = new Map(), stack = [];
  toks.forEach((t, i) => {
    if (t.type === T.braceL || t.type === T.dollarBraceL) stack.push(i);
    else if (t.type === T.braceR) { const o = stack.pop(); if (o !== undefined) match.set(o, i); }
  });
  // semicolons inside a for (…;…;…) header are never break points
  const forSemi = new Set();
  toks.forEach((t, i) => {
    if (t.type !== T._for || !toks[i + 1] || toks[i + 1].type !== T.parenL) return;
    let d = 0;
    for (let j = i + 1; j < toks.length; j++) { const u = toks[j]; if (u.type === T.parenL) d++; else if (u.type === T.parenR && --d === 0) break; else if (u.type === T.semi) forSemi.add(j); }
  });
  const lineStarts = [0]; for (let i = 0; i < src.length; i++) if (src[i] === '\n') lineStarts.push(i + 1);
  const lineOf = pos => { let lo = 0, hi = lineStarts.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (lineStarts[m] <= pos) lo = m; else hi = m - 1; } return lo; };
  const byLine = new Map(); toks.forEach((t, i) => { if (t.type === T.eof) return; const l = lineOf(t.start); if (!byLine.has(l)) byLine.set(l, []); byLine.get(l).push(i); });
  const lines = src.split('\n'), out = []; let changed = 0;
  for (let l = 0; l < lines.length; l++) {
    const line = lines[l], ids = byLine.get(l) || [];
    // only lines that are code from start to end (a token that starts on an earlier line, such as a template, leaves the line alone)
    if (line.length <= MAX || !ids.length || ids.some(i => lineOf(toks[i].end) !== l) || ids.some(i => toks[i].type === T.template || toks[i].type === T.backQuote)) { out.push(line); continue; }
    const base = lineStarts[l], indent = line.match(/^\s*/)[0];
    const lastTok = toks[ids[ids.length - 1]], tail = line.slice(lastTok.end - base), m = tail.match(/^\s*\/\/(.*)$/);
    if (tail.trim() && !m) { out.push(line); continue; }   // something other than a line comment after the last token: leave it
    const inLine = new Set(ids), breakAfter = new Set(), breakBefore = new Set();
    ids.forEach((i, k) => {
      const t = toks[i];
      if (t.type === T.semi && !forSemi.has(i) && k < ids.length - 1 && toks[i + 1].type !== T.braceR) breakAfter.add(i);   // not inside "{ return x; }": that stays whole
      if (t.type === T.braceL && match.has(i) && inLine.has(match.get(i))) {
        const close = match.get(i); let semis = 0;
        for (let j = i + 1; j < close; j++) if (toks[j].type === T.semi && !forSemi.has(j)) semis++;
        if (semis >= 2 || (semis >= 1 && toks[close - 1].type !== T.semi)) { breakAfter.add(i); breakBefore.add(close); }
      } else if (t.type === T.braceL && ids.slice(k + 1).some(j => toks[j].type === T.semi && !forSemi.has(j))) breakAfter.add(i);   // a block that goes on below this line: what follows it here is inside it
    });
    ids.forEach((i, k) => {   // a split line's last { that opens a block going on below: its contents start on their own line too
      if (k === ids.length - 1 && toks[i].type === T.braceL && (breakAfter.size || breakBefore.size) && !(match.has(i) && inLine.has(match.get(i)))) breakAfter.add(i);
    });
    if (!breakAfter.size && !breakBefore.size) { out.push(line); continue; }
    const pieces = []; let cur = '', depth = 0, prevEnd = null, curDepth = 0;
    const flush = () => { if (cur.trim()) pieces.push(indent + '  '.repeat(curDepth) + cur.trim()); cur = ''; };
    ids.forEach(i => {
      const t = toks[i];
      if (breakBefore.has(i)) { flush(); depth--; curDepth = depth; }
      else if (t.type === T.braceR && !breakBefore.has(i) && match.has(i) === false) { /* a close whose open is elsewhere */ }
      const gap = prevEnd === null ? '' : src.slice(prevEnd, t.start);
      if (!cur) { curDepth = depth; cur = src.slice(t.start, t.end); } else cur += gap + src.slice(t.start, t.end);
      prevEnd = t.end;
      if (breakAfter.has(i)) { if (t.type === T.braceL) { flush(); depth++; curDepth = depth; } else flush(); }
    });
    flush();
    if (m) out.push(indent + '//' + m[1].replace(/^\s?/, ' '));   // the line's comment, above the statements it described
    out.push(...pieces); changed++;
  }
  return { text: out.join('\n'), changed };
}

function strip(node) {   // a syntax tree without positions, to compare two versions
  if (Array.isArray(node)) return node.map(strip);
  if (node && typeof node === 'object') { const o = {}; for (const k of Object.keys(node)) if (!['start', 'end', 'loc', 'range', 'raw'].includes(k)) o[k] = strip(node[k]); return o; }
  return node;
}
function sameTree(a, b) { return JSON.stringify(strip(acorn.parse(a, OPTS))) === JSON.stringify(strip(acorn.parse(b, OPTS))); }

function processJs(src) {
  const r = reformat(src);
  if (!sameTree(src, r.text)) throw new Error('the reformatted code would not do the same thing: nothing written');
  return r;
}

let text = fs.readFileSync(file, 'utf8'), total = 0;
if (HTML) {
  text = text.replace(/(<script>\n)([\s\S]*?)(\n<\/script>)/g, (all, a, body, z) => { const r = processJs(body); total += r.changed; return a + r.text + z; });
} else { const r = processJs(text); total = r.changed; text = r.text; }
if (CHECK) { console.log(`${file}: ${total} long line(s) would be split`); process.exit(total ? 1 : 0); }
if (total) fs.writeFileSync(file, text);
console.log(`${file}: ${total} long line(s) split; the code parses to exactly the same syntax tree`);
