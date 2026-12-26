/* ---------- the guide's own small Markdown reader (the page /guide shows docs/guide/*.md with it). It knows what the guide uses: headings, paragraphs, lists,
   tables, quotes, code, lines, **bold**, *slanted*, `code`, [links](…) and ![pictures](…). NOTHING in a .md is ever HTML: every character is put on the page
   as text (createTextNode / textContent), so <b>, <script> or an onerror=… is shown as it is written and never runs. A link is only ever another part of
   the guide, a place in it, or an http(s) address; a picture only one of the guide's own (docs/guide/pictures/). Everything else is shown as its words. ---------- */
function mdSlug(text) { return 'h-' + String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60); }
function mdParse(src) {   // the blocks: { t: 'h', level, text } | 'p' | 'ul' / 'ol' (items) | 'code' | 'quote' | 'table' (head, rows) | 'hr'
  var lines = String(src || '').replace(/\r\n?/g, '\n').split('\n'), out = [], i = 0, para = [];
  var cells = function (l) { return l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map(function (c) { return c.trim(); }); };
  var endPara = function () { if (para.length) out.push({ t: 'p', text: para.join(' ') }); para = []; };
  while (i < lines.length) {
    var l = lines[i], m;
    if (/^\s*```/.test(l)) {   // code, as it is
      endPara(); var code = []; i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) code.push(lines[i++]);
      out.push({ t: 'code', text: code.join('\n') }); i++; continue;
    }
    if (!l.trim()) { endPara(); i++; continue; }
    if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l))) { endPara(); out.push({ t: 'h', level: m[1].length, text: m[2] }); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { endPara(); out.push({ t: 'hr' }); i++; continue; }
    if (/^\s*\|/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      endPara(); var head = cells(l), rows = []; i += 2;
      while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
      out.push({ t: 'table', head: head, rows: rows }); continue;
    }
    if (/^\s*>/.test(l)) {
      endPara(); var q = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push({ t: 'quote', text: q.join(' ') }); continue;
    }
    if ((m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l))) {
      endPara(); var ordered = /\d/.test(m[2]), items = [m[3]], subs = {}; i++;
      while (i < lines.length) {
        var n = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(lines[i]);
        if (n && /\d/.test(n[2]) === ordered && n[1].length <= m[1].length + 1) { items.push(n[3]); i++; continue; }
        if (n && n[1].length > m[1].length + 1) {   // a list inside the item: its own lines, read the same way
          var under = [], deep = n[1].length;
          while (i < lines.length && lines[i].trim() && /^\s*/.exec(lines[i])[0].length >= deep) under.push(lines[i++].slice(deep));
          subs[items.length - 1] = (subs[items.length - 1] || []).concat(mdParse(under.join('\n'))); continue;
        }
        if (lines[i].trim() && /^\s{2,}/.test(lines[i])) { items[items.length - 1] += ' ' + lines[i].trim(); i++; continue; }   // (a line under it: part of the item)
        break;
      }
      out.push({ t: ordered ? 'ol' : 'ul', items: items, subs: subs }); continue;
    }
    para.push(l.trim()); i++;
  }
  endPara();
  return out;
}
function mdInline(text) {   // the pieces of a line: { t: 'text', v } | 'code' (v) | 'b' / 'i' (kids) | 'link' (href, kids) | 'pic' (src, alt)
  var s = String(text || ''), out = [], buf = '', i = 0, m;
  var flush = function () { if (buf) out.push({ t: 'text', v: buf }); buf = ''; };
  while (i < s.length) {
    var rest = s.slice(i), c = s[i];
    if (c === '\\' && i + 1 < s.length && /[\\`*_[\]()#!|>-]/.test(s[i + 1])) { buf += s[i + 1]; i += 2; continue; }
    if (c === '`' && (m = /^`([^`]+)`/.exec(rest))) { flush(); out.push({ t: 'code', v: m[1] }); i += m[0].length; continue; }
    if (c === '!' && (m = /^!\[([^\]]*)\]\(\s*([^)\s]*)(?:\s+"[^"]*")?\s*\)/.exec(rest))) { flush(); out.push({ t: 'pic', alt: m[1], src: m[2] }); i += m[0].length; continue; }
    if (c === '[' && (m = /^\[((?:[^\]\\]|\\.)*)\]\(\s*([^)\s]*)(?:\s+"[^"]*")?\s*\)/.exec(rest))) { flush(); out.push({ t: 'link', href: m[2], kids: mdInline(m[1]) }); i += m[0].length; continue; }
    if ((c === '*' || c === '_') && rest[1] === c && (m = (c === '*' ? /^\*\*(?=\S)([\s\S]*?\S)\*\*/ : /^__(?=\S)([\s\S]*?\S)__/).exec(rest))) { flush(); out.push({ t: 'b', kids: mdInline(m[1]) }); i += m[0].length; continue; }
    if (c === '*' && (m = /^\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/.exec(rest))) { flush(); out.push({ t: 'i', kids: mdInline(m[1]) }); i += m[0].length; continue; }
    if (c === '_' && !/\w/.test(s[i - 1] || '') && (m = /^_(?=\S)([\s\S]*?\S)_(?!\w)/.exec(rest))) { flush(); out.push({ t: 'i', kids: mdInline(m[1]) }); i += m[0].length; continue; }
    buf += c; i++;
  }
  flush();
  return out;
}
function mdText(pieces) { return pieces.map(function (p) { return p.v !== undefined ? p.v : p.t === 'pic' ? p.alt : mdText(p.kids || []); }).join(''); }   // what a line says, without its marks
/* On the page. o.link(href): { href, part } for a link the guide may follow, or null (then its words only); o.pic(src): the address of one of its pictures, or null. */
function mdRender(src, o) {
  o = o || {};
  var doc = o.document || document, frag = doc.createDocumentFragment();
  var el = function (tag, kids) { var e = doc.createElement(tag); (kids || []).forEach(function (k) { e.appendChild(k); }); return e; };
  var said = function (v) { return doc.createTextNode(v); };
  var inline = function (pieces) {
    return pieces.map(function (p) {
      if (p.t === 'text') return said(p.v);
      if (p.t === 'code') { var c = el('code'); c.textContent = p.v; return c; }
      if (p.t === 'b') return el('strong', inline(p.kids));
      if (p.t === 'i') return el('em', inline(p.kids));
      if (p.t === 'pic') {
        var at = o.pic ? o.pic(p.src) : null;
        if (!at) { var no = el('span', [said('(picture: ' + (p.alt || p.src) + ')')]); no.className = 'md-nopic'; return no; }
        var img = el('img'); img.setAttribute('src', at); img.setAttribute('alt', p.alt); img.setAttribute('loading', 'lazy');
        var big = el('a', [img]); big.className = 'md-pic'; big.setAttribute('href', at); big.setAttribute('target', '_blank'); big.setAttribute('rel', 'noopener'); big.setAttribute('title', 'Open the picture at its full size'); return big;
      }
      var to = o.link ? o.link(p.href) : null;   // a link
      if (!to) { var w = el('span', inline(p.kids)); w.className = 'md-nolink'; return w; }
      var a = el('a', inline(p.kids)); a.setAttribute('href', to.href);
      if (to.part !== undefined) a.setAttribute('data-part', to.part);
      if (/^https?:/.test(to.href)) { a.setAttribute('target', '_blank'); a.setAttribute('rel', 'noopener noreferrer'); }
      return a;
    });
  };
  var block = function (b) {
    var e;
    if (b.t === 'h') { var words = mdInline(b.text); e = el('h' + Math.min(6, b.level + 1), inline(words)); e.id = mdSlug(mdText(words)); }   // (the page's own title is the h1)
    else if (b.t === 'p') e = el('p', inline(mdInline(b.text)));
    else if (b.t === 'quote') e = el('blockquote', [el('p', inline(mdInline(b.text)))]);
    else if (b.t === 'hr') e = el('hr');
    else if (b.t === 'code') { e = el('pre', [el('code')]); e.firstChild.textContent = b.text; }
    else if (b.t === 'ul' || b.t === 'ol') e = el(b.t, b.items.map(function (it, n) { return el('li', inline(mdInline(it)).concat((b.subs[n] || []).map(block).filter(Boolean))); }));
    else if (b.t === 'table') {
      var tr = function (row, tag) { return el('tr', row.map(function (c) { return el(tag, inline(mdInline(c))); })); };
      e = el('div', [el('table', [el('thead', [tr(b.head, 'th')]), el('tbody', b.rows.map(function (r) { return tr(r, 'td'); }))])]);
      e.className = 'md-table';
    }
    return e;
  };
  mdParse(src).map(block).forEach(function (e) { if (e) frag.appendChild(e); });
  return frag;
}
