/* ---------- text formatting: bold, colours, fonts, links ----------
   Formatted text is stored as ordinary text. Plain words stay plain; formatting is a few marker pairs around words, e.g.
   ⟦b⟧bold⟦/b⟧ ⟦c:#e5484d⟧red⟦/c⟧ ⟦f:serif⟧serif⟦/f⟧, and a link to a side note is [words](#n:n1). Old unformatted text still reads as before. */
var FONTS = [
  { k: 'serif', label: 'Serif', css: 'Georgia, "Times New Roman", serif' },
  { k: 'sans', label: 'Sans-serif', css: '"Helvetica Neue", Arial, sans-serif' },
  { k: 'mono', label: 'Typewriter (default)', css: 'Menlo, Monaco, "Courier New", monospace' },
  { k: 'hand', label: 'Handwriting', css: '"Bradley Hand", "Marker Felt", "Comic Sans MS", cursive' },
  { k: 'display', label: 'Display', css: 'Didot, "Bodoni 72", Palatino, serif' },
  { k: 'rounded', label: 'Rounded', css: '"Avenir Next Rounded", "Arial Rounded MT Bold", "Helvetica Neue", sans-serif' }
];
FONTS.forEach(function (f) { f.first = f.css.split(',')[0].replace(/["']/g, '').trim().toLowerCase(); });
var SIZES = [{ k: 's', label: 'Small', m: 0.85 }, { k: 'l', label: 'Large', m: 1.25 }, { k: 'xl', label: 'Huge', m: 1.6 }];   // older texts; sizes are now plain numbers (px at normal text size)
var SIZE_BASE = 13.5, SIZE_DEFAULT = 12, SIZE_PRESETS = [9, 10, 11, 12, 13, 14, 16, 18, 20, 24, 28, 32, 40, 48], SIZE_PENDING = null;
var TEXT_COLORS = ['#e5484d', '#f08a24', '#d9a400', '#2f9e5f', '#1fa6a0', '#3b82f6', '#6366f1', '#9b5de5', '#e5539e', '#a0674a', '#8a8a8a', '#1b1b1b'];
var HILITE_COLORS = ['#fff3a3', '#ffd6a5', '#ffc9c9', '#c9f0d4', '#c4e5ff', '#e3d4ff', '#f3c6e3', '#e0e0e0'];
var AUTO_INK = '#1b1b1b';   // text on a highlight is dark unless you colour it, so it stays readable in dark mode

var TAG_SRC = '\\[([^\\[\\]\\n]{1,600})\\]\\(#([nf]):([A-Za-z0-9_-]{1,20})\\)|\\u27e6(\\/?)([a-z]+)(?::([^\\u27e7\\n]{0,80}))?\\u27e7';
function linkRe() { return /\[([^\[\]\n]{1,600})\]\(#n:([A-Za-z0-9_-]{1,20})\)/g; }
// the hover card under a word (above it near the bottom of the window)
function placeTip(el) {
  var r = el.getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight;
  tip.style.left = clamp(r.left, 8, innerWidth - w - 8) + 'px';
  tip.style.top = (r.bottom + 6 + hh > innerHeight - 8 ? Math.max(8, r.top - hh - 6) : r.bottom + 6) + 'px';
}
function wordCount(t) { return (stripLinks(t).match(/\S+/g) || []).length; }   // words in a text (links and formatting marks not counted)
function stripLinks(s) { return String(s || '').replace(/(^|\n)\u27e6d:([^\u27e7\n]{1,80})\u27e7/g, '$1$2 :: ').replace(/(^|\n)\u27e6dn\u27e7([^\n]*?)\u27e6\/dn\u27e7/g, '$1$2 :: ').replace(/\[([^\[\]\n]{1,600})\]\(#[nf]:[A-Za-z0-9_-]{1,20}\)/g, '$1').replace(/⟦\/?[a-z]+(?::[^⟧\n]{0,80})?⟧/g, ''); }
function tagStyle(stack) {
  var f = {}; stack.forEach(function (t) { f[t.t] = (t.t === 'b' || t.t === 'i' || t.t === 'u' || t.t === 's') ? true : t.v; });
  var css = [], dec = [], fo = FONTS.filter(function (x) { return x.k === f.f; })[0], sz = SIZES.filter(function (x) { return x.k === f.z; })[0], zn = /^\d{1,2}$/.test(f.z || '') ? +f.z : 0;
  if (f.b) css.push('font-weight:700'); if (f.i) css.push('font-style:italic');
  if (f.u) dec.push('underline'); if (f.s) dec.push('line-through'); if (dec.length) css.push('text-decoration:' + dec.join(' '));
  if (HEXRE.test(f.c || '')) css.push('color:' + f.c);
  if (HEXRE.test(f.h || '')) { css.push('background-color:' + f.h); if (!HEXRE.test(f.c || '')) css.push('color:' + AUTO_INK); }
  if (fo) css.push('font-family:' + fo.css);
  if (sz) css.push('font-size:calc(var(--rb) * ' + sz.m + ')');
  else if (zn >= 6 && zn <= 99) css.push('font-size:calc(var(--rb) * ' + (zn / SIZE_BASE).toFixed(4) + ')');
  return css.join(';');
}
function markedText(holder, str, marks) {   // names of characters, weapons and places written in the text, marked as appearing
  var re = new RegExp(marks.re.source, 'giu'), m, last = 0;
  while ((m = re.exec(str))) {
    var at = m.index + m[1].length, nm = m[2], hit = marks.map[nm.toLowerCase()]; if (!hit) continue;
    if (at > last) holder.appendChild(document.createTextNode(str.slice(last, at)));
    var sp = h('span', { 'class': 'appmk', title: nm + ' appears in this chapter (click to open)', text: nm });
    sp.addEventListener('click', function (k2, i2) {
      return function () {
        if (WR) openWrSide('entity', { k: k2, id: i2 });
        else openDetail(k2, i2);
      };
    }(hit.k, hit.id));
    holder.appendChild(sp);
    last = at + nm.length;
  }
  if (last < str.length) holder.appendChild(document.createTextNode(str.slice(last)));
}
function emitRun(parent, str, stack, edit, marks) {
  var css = tagStyle(stack), holder = parent;
  if (css) { holder = document.createElement('span'); holder.setAttribute('style', css); parent.appendChild(holder); }
  if (!edit) { if (marks) markedText(holder, str, marks); else holder.appendChild(document.createTextNode(str)); return; }
  str.split('\n').forEach(function (part, i) {
    if (i) holder.appendChild(document.createElement('br'));
    if (part) holder.appendChild(document.createTextNode(part));
  });
}
function markupInto(el, text, o) {   // draw formatted text; o: {notes, onClick, edit (for the editor), plain (links not clickable)}
  o = o || {}; el.replaceChildren(); text = String(text || ''); var notes = o.notes || [];
  function run(parent, s, stack) {
    var re = new RegExp(TAG_SRC, 'g'), last = 0, m;
    while ((m = re.exec(s))) {
      if (m.index > last) emitRun(parent, s.slice(last, m.index), stack, o.edit, o.marks);
      last = m.index + m[0].length;
      if (m[1] !== undefined) {
        var id = m[3], isF = m[2] === 'f', exists = isF ? (D.links || []).some(function (l) { return l.id === id; }) : notes.some(function (n) { return n.id === id; }), a;
        if (isF) {   // words tied to a callback link
          if (o.plain || (!exists && !o.edit)) a = document.createElement('span');
          else if (o.edit) { a = h('a', { 'class': 'flink' + (exists ? '' : ' broken'), href: '#f:' + id, 'aria-label': 'Tied to a callback link' }); }
          else {
            a = h('a', { 'class': 'flink', href: '#', 'data-f': id, 'aria-label': 'Tied to a callback link' });
            (function (aa, fid) {
              aa.addEventListener('mouseenter', function () { showFsTip(aa, fid); });
              aa.addEventListener('mouseleave', hideNoteTip);
              aa.addEventListener('click', function (ev) {
                ev.preventDefault();
                hideNoteTip();
                goFsAnchor(fid, aa);
              });
            })(a, id);
          }
          run(a, m[1], stack.slice()); parent.appendChild(a); continue;
        }
        if (o.plain) a = document.createElement('span');
        else if (o.edit) {
          a = h('a', { 'class': 'nlink' + (exists ? '' : ' broken'), href: '#n:' + id, 'aria-label': 'Linked to a side note' });
          if (!exists) a.title = 'This side note no longer exists';
        }
        else {
          a = h('a', { 'class': 'nlink' + (exists ? '' : ' broken'), href: '#', 'aria-label': 'Linked to a side note' });
          if (!exists) a.title = 'This side note no longer exists';
          else {
            (function (aa, nid) {
              aa.addEventListener('mouseenter', function () { showNoteTip(aa, nid, notes); });
              aa.addEventListener('mouseleave', hideNoteTip);
            })(a, id);
          } a.addEventListener('click', function (id2) {
            return function (ev) {
              ev.preventDefault();
              if (o.onClick) o.onClick(id2);
            };
          }(id));
        }
        run(a, m[1], stack.slice()); parent.appendChild(a);
      } else if (m[4]) { for (var k = stack.length - 1; k >= 0; k--) if (stack[k].t === m[5]) { stack.splice(k, 1); break; } }
      else stack.push({ t: m[5], v: m[6] });
    }
    if (last < s.length) emitRun(parent, s.slice(last), stack, o.edit, o.marks);
  }
  function dlBlock(dm, speech) {   // a line of dialogue: the name and ::, then what they say in quotes, wrapped with a hanging indent
    var d = h('div', { 'class': 'dl' }), dn = h('span', { 'class': 'dn' }), dt = h('span', { 'class': 'dt' });
    if (dm[2] !== undefined) dn.textContent = dm[2]; else run(dn, dm[1] || '', []);
    d.appendChild(dn); d.appendChild(dt); run(dt, speech, []);
    if (o.edit) {
      if (!dn.firstChild) dn.appendChild(document.createTextNode('\u200b'));
      if (!dt.firstChild) dt.appendChild(document.createTextNode('\u200b'));
    }
    return d;
  }
  if (/(^|\n)\u27e6(?:d:|dn\u27e7)/.test(text)) {
    var lines = text.split('\n');
    lines.forEach(function (ln, i) {
      var dm = DLRE.exec(ln), prevDl = i > 0 && DLRE.test(lines[i - 1]), nextDl = i < lines.length - 1 && DLRE.test(lines[i + 1]);
      if (dm) { el.appendChild(dlBlock(dm, ln.slice(dm[0].length))); return; }
      if (!ln && (prevDl || nextDl)) { el.appendChild(h('div', { 'class': 'blank' }, [document.createElement('br')])); return; }
      run(el, ln, []);
      if (i < lines.length - 1 && !nextDl) el.appendChild(o.edit ? document.createElement('br') : document.createTextNode('\n'));
    });
    setDlWidth(el);
  } else run(el, text, []);
  if (o.edit && /\n$/.test(text)) el.appendChild(document.createElement('br'));   // a place for the cursor on the last line
}
function setDlWidth(el) {   // the name column is as wide as the longest speaker's name in this text
  var mx = 0; el.querySelectorAll('.dl .dn').forEach(function (d) { mx = Math.max(mx, (d.textContent || '').replace(/\u200b/g, '').length); });
  el.style.setProperty('--dlw', clamp(mx * 0.62 + 3.4, 6, 16) + 'em');
}
function richInto(el, text, notes, onClick, marks) { markupInto(el, text, { notes: notes, onClick: onClick, marks: marks || null }); }
function rgbHex(c) {
  if (!c) return null; c = String(c).trim().toLowerCase();
  var m = /^rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)(?:[ ,\/]+([\d.]+))?\s*\)$/.exec(c);
  if (m) {
    if (m[4] !== undefined && +m[4] === 0) return null;
    return '#' + [m[1], m[2], m[3]].map(function (x) { return ('0' + (+x).toString(16)).slice(-2); }).join('');
  }
  m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(c); if (m) { var x2 = m[1]; if (x2.length === 3) x2 = x2.replace(/./g, '$&$&'); return '#' + x2; }
  return null;
}
var SIZE_KW = { 'x-small': 0.85, small: 0.85, medium: 1, large: 1.25, 'x-large': 1.25, 'xx-large': 1.6, 'xxx-large': 1.6 }, SIZE_ATTR = { 1: 0.85, 2: 0.85, 3: 1, 4: 1.25, 5: 1.25, 6: 1.6, 7: 1.6 };
function sizeMult(fs) {
  if (!fs) return null; if (SIZE_KW[fs]) return SIZE_KW[fs];
  var m = /\*\s*([\d.]+)\s*\)/.exec(fs) || /([\d.]+)\s*\*\s*var/.exec(fs) || /^([\d.]+)em$/.exec(fs); return m ? +m[1] : null;
}
function fmtOf(node, root) {   // what formatting a piece of text carries, read from the elements around it (nearest wins)
  var f = {}, el = node.parentNode;
  for (; el && el !== root; el = el.parentNode) {
    if (el.nodeType !== 1) continue;
    var tg = el.tagName, st = el.style || {}, fw = st.fontWeight, fs = st.fontStyle, td = (st.textDecorationLine || '') + ' ' + (st.textDecoration || '');
    if (f.b === undefined) {
      if (tg === 'B' || tg === 'STRONG' || fw === 'bold' || fw === 'bolder' || +fw >= 600) f.b = true;
      else if (fw === 'normal' || (fw && +fw < 600)) f.b = false;
    }
    if (f.i === undefined) { if (tg === 'I' || tg === 'EM' || fs === 'italic' || fs === 'oblique') f.i = true; else if (fs === 'normal') f.i = false; }
    if (tg === 'U' || /underline/.test(td)) f.u = true;
    if (tg === 'S' || tg === 'STRIKE' || tg === 'DEL' || /line-through/.test(td)) f.s = true;
    if (f.c === undefined) { var c = st.color || (tg === 'FONT' ? el.getAttribute('color') : ''); if (c) f.c = rgbHex(c) || ''; }
    if (f.h === undefined && st.backgroundColor) f.h = rgbHex(st.backgroundColor) || '';
    if (f.f === undefined) {
      var ff = st.fontFamily || (tg === 'FONT' ? el.getAttribute('face') : '');
      if (ff) {
        var first = ff.split(',')[0].replace(/["']/g, '').trim().toLowerCase(), fo = FONTS.filter(function (x) { return x.first === first; })[0];
        f.f = fo && fo.k !== 'mono' ? fo.k : '';
      }
    }
    if (f.z === undefined) {
      var mu = sizeMult(st.fontSize) || (tg === 'FONT' && el.getAttribute('size') ? SIZE_ATTR[el.getAttribute('size')] : null);
      if (mu) {
        var zpx = Math.round(mu * SIZE_BASE);
        f.z = zpx === SIZE_DEFAULT || zpx < 6 ? '' : String(zpx);
      }
    }
  }
  return f;
}
var BLOCKS = { DIV: 1, P: 1, LI: 1, UL: 1, OL: 1, H1: 1, H2: 1, H3: 1, H4: 1, BLOCKQUOTE: 1, PRE: 1 };
function serializeRich(root) {   // the editor's contents back to stored text
  var items = [], baseInk = rgbHex(getComputedStyle(root).color);
  function nl() { items.push({ nl: true }); }
  function atStart() { return !items.length || items[items.length - 1].nl; }
  function walk(node, link, inDl) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        var parts = c.nodeValue.replace(/[​⟦⟧]/g, '').replace(/ /g, ' ').split('\n'), f = fmtOf(c, root);
        parts.forEach(function (p, i) { if (i) nl(); if (p) items.push({ s: p, f: f, l: link }); });
      } else if (c.nodeType === 1) {
        var tg = c.tagName;
        if (tg === 'BR') { if (inDl) items.push({ s: ' ', f: {}, l: link }); else nl(); }
        else if (tg === 'DIV' && c.classList.contains('dl') && !inDl) {
          if (!atStart()) nl();
          var dnE = c.querySelector('.dn'), dtE = c.querySelector('.dt');
          items.push({ dm: 'open' });
          if (dnE) walk(dnE, link, true);
          items.push({ dm: 'close' });
          if (dtE) walk(dtE, link, true);
          nl();
        }
        else if (BLOCKS[tg] && !inDl) { if (!atStart()) nl(); walk(c, link); if (!atStart()) nl(); }
        else {
          var l2 = link;
          if (tg === 'A') {
            var mm = /#([nf]:[A-Za-z0-9_-]{1,20})$/.exec(c.getAttribute('href') || '');
            if (mm) l2 = mm[1];
          } walk(c, l2, inDl);
        }
      }
    }
  }
  walk(root, null);
  function key(f) {
    var o = {}; if (f.b) o.b = 1; if (f.i) o.i = 1; if (f.u) o.u = 1; if (f.s) o.s = 1; if (f.f) o.f = f.f; if (f.z) o.z = f.z;
    var c = f.c; if (c && (c === baseInk || (c === AUTO_INK && f.h))) c = ''; if (c) o.c = c; if (f.h) o.h = f.h; return o;
  }
  var merged = [];
  items.forEach(function (it) {
    if (it.nl || it.dm !== undefined) { merged.push(it); return; }
    var k = key(it.f), ks = JSON.stringify(k), p = merged[merged.length - 1];
    if (p && !p.nl && p.dm === undefined && p.l === it.l && p.ks === ks) p.s += it.s; else merged.push({ s: it.s, k: k, ks: ks, l: it.l });
  });
  function runText(it, inLink) {
    var s = inLink ? it.s.replace(/\[/g, '(').replace(/\]/g, ')') : it.s, k = it.k, open = '', close = '';
    function add(t, v) { open += '⟦' + t + (v ? ':' + v : '') + '⟧'; close = '⟦/' + t + '⟧' + close; }
    if (k.b) add('b');
    if (k.i) add('i');
    if (k.u) add('u');
    if (k.s) add('s');
    if (k.f) add('f', k.f);
    if (k.z) add('z', k.z);
    if (k.c) add('c', k.c);
    if (k.h) add('h', k.h);
    return open + s + close;
  }
  var out = '', i = 0;
  while (i < merged.length) {
    var it = merged[i];
    if (it.nl) { out += '\n'; i++; continue; }
    if (it.dm !== undefined) { out += it.dm === 'open' ? '\u27e6dn\u27e7' : '\u27e6/dn\u27e7'; i++; continue; }
    if (!it.l) { out += runText(it, false); i++; continue; }
    var j = i, buf = '', plain = '';
    while (j < merged.length && !merged[j].nl && merged[j].dm === undefined && merged[j].l === it.l && buf.length < 560) {
      buf += runText(merged[j], true);
      plain += merged[j].s;
      j++;
    }
    out += plain.trim() ? '[' + buf + '](#' + it.l + ')' : buf; i = j;
  }
  if (root.lastChild && (root.lastChild.nodeName === 'BR' || BLOCKS[root.lastChild.tagName]) && /\n$/.test(out)) out = out.slice(0, -1);
  return out.trim() ? out : '';
}
var RTE_ACTIVE = null;
var askTimer = 0;
function hideAsk() { var el = $('#ask'); if (el) el.hidden = true; clearTimeout(askTimer); }
function askFlash(msg, label, fn) {   // a short question at the bottom of the window with a yes button; it fades away by itself
  var el = $('#ask'); if (!el) { el = h('div', { id: 'ask', role: 'status' }); document.body.appendChild(el); }
  el.replaceChildren(); el.appendChild(h('span', { text: msg }));
  var yes = h('button', { 'class': 'btn small', type: 'button', text: label }), no = h('button', { 'class': 'btn small', type: 'button', text: 'No thanks' });
  yes.addEventListener('click', function () { hideAsk(); fn(); }); no.addEventListener('click', hideAsk); el.appendChild(yes); el.appendChild(no);
  el.hidden = false; clearTimeout(askTimer); askTimer = setTimeout(hideAsk, 14000);
}
function offerOldName(kind, id, oldName) {   // after a rename: keep the earlier name as an alias (with no chapters)
  oldName = (oldName || '').trim(); var rec = aliasRec(kind, id); if (!rec || !oldName) return;
  var nowName = kind === 'place' ? rec.name : rec.id;
  if (oldName.toLowerCase() === nowName.toLowerCase() || (rec.aliases || []).some(function (a) { return a.name.toLowerCase() === oldName.toLowerCase(); })) return;
  askFlash('Keep “' + oldName + '” as an alias of ' + nowName + '?', 'Add as alias', function () {
    var r2 = aliasRec(kind, id); if (!r2) return; if (!r2.aliases) r2.aliases = []; r2.aliases.push({ name: oldName.slice(0, 60) });
    touch({ now: true }); if (DT.kind) buildDetailBody(); toast('“' + oldName + '” is now an alias.');
  });
}
function noteName(n, i) { return (n && n.title) ? n.title : 'Side note ' + (i + 1); }
function showNoteTip(el, nid, notes) {   // hovering words linked to a side note shows what the note says
  var n = (notes || []).filter(function (x) { return x.id === nid; })[0], idx = (notes || []).indexOf(n);
  tip.replaceChildren(); tip.appendChild(h('strong', { text: n ? noteName(n, idx) : 'Side note' }));
  var bd = h('div', { style: 'margin-top:4px;white-space:pre-wrap;max-width:320px;max-height:260px;overflow:hidden' });
  if (n && n.text.trim()) markupInto(bd, n.text, { plain: true }); else bd.textContent = n ? '(this note is still empty)' : '(this side note no longer exists)';
  tip.appendChild(bd);
  if (n && n.comments && n.comments.length) tip.appendChild(h('div', { 'class': 'muted', style: 'margin-top:4px', text: '💬 ' + n.comments.length + ' comment' + (n.comments.length === 1 ? '' : 's') }));
  tip.hidden = false;
  placeTip(el);
}
function hideNoteTip() { tip.hidden = true; }
function linkChips(box, text, en) {   // the linked words of a piece of text, each leading to its side note
  box.replaceChildren(); var re = linkRe(), m, n = 0;
  while ((m = re.exec(text))) {
    n++; var idx = en.notes.findIndex(function (x) { return x.id === m[2]; }), ph = stripLinks(m[1]);
    var b = h('button', { type: 'button', title: 'Go to the side note', text: '“' + (ph.length > 40 ? ph.slice(0, 40) + '…' : ph) + '” → ' + (idx >= 0 ? (en.notes[idx].title || 'note ' + (idx + 1)) : 'note ?') });
    b.addEventListener('click', function (id2) {
      return function () { goNote(id2); };
    }(m[2]));
    b.removeAttribute('title');
    b.addEventListener('mouseenter', function (id3) {
      return function () { showNoteTip(b, id3, en.notes); };
    }(m[2]));
    b.addEventListener('mouseleave', hideNoteTip);
    box.appendChild(b);
  }
  box.hidden = !n;
}
function colorPop(anchor, title, swatches, noneLabel, apply) {
  openPop(anchor, title, function (pop) {
    var grid = h('div', { style: 'display:grid;grid-template-columns:repeat(6,26px);gap:6px;margin-bottom:8px' });
    swatches.forEach(function (c) {
      var b = h('button', { type: 'button', title: c, 'aria-label': c, style: 'width:26px;height:26px;border-radius:6px;border:1px solid var(--ring);cursor:pointer;background:' + c });
      b.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      b.addEventListener('click', function () {
        closePop();
        apply(c);
      });
      grid.appendChild(b);
    });
    pop.appendChild(grid); hexRow(pop, '', function (v) { closePop(); apply(v); });
    var nb = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:8px', text: noneLabel });
    nb.addEventListener('click', function () {
      closePop();
      apply(null);
    });
    pop.appendChild(nb);
  });
}
/* The formatting toolbar: ONE row for the whole details panel, acting on the text box you last clicked in. */
var RBAR = null;
function openSpeakerPicker(anchor, title, onPick, topItems) {   // who is speaking: the characters of this chapter first, then everyone; or type any name
  openPop(anchor, title, function (pop) {
    if (topItems) { topItems.forEach(function (it) { pop.appendChild(it); }); pop.appendChild(h('div', { 'class': 'msep' })); }
    var q = h('input', { type: 'text', placeholder: 'Who is speaking?', maxlength: 60, 'aria-label': 'Speaker', style: 'width:100%;' + FIELD_CSS + ';margin-bottom:4px' }), list = h('div', { style: 'max-height:46vh;overflow:auto' });
    pop.appendChild(q); pop.appendChild(list);
    var inChapter = {}, names = []; if (DT.kind === 'episode') appearsList(DT.id).forEach(function (a) { if (a.k === 'char') inChapter[a.id] = 1; });
    var all = D.entities.map(function (e) { return e.id; }).sort(function (x, y) {
      x = x.toLowerCase();
      y = y.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    });
    names = all.filter(function (n) { return inChapter[n]; }).concat(all.filter(function (n) { return !inChapter[n]; }));
    var go = function (nm) { closePop(); onPick(nm); };
    var paint = function () {
      var t = q.value.trim().toLowerCase(); list.replaceChildren(); var shown = names.filter(function (n) { return !t || n.toLowerCase().indexOf(t) >= 0; });
      shown.slice(0, 60).forEach(function (n) { list.appendChild(menuItem(n + (inChapter[n] ? '  ·  in this chapter' : ''), function () { go(n); })); });
      if (q.value.trim() && !names.some(function (n) { return n.toLowerCase() === t; })) list.appendChild(menuItem('Use “' + q.value.trim() + '”', function () { go(q.value.trim()); }));
      if (!list.firstChild) list.appendChild(h('div', { 'class': 'small', style: 'padding:6px 10px', text: 'Type a name.' }));
    };
    q.addEventListener('input', paint);
    q.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        var first = list.querySelector('.mi');
        if (first) first.click();
      }
    });
    paint();
    setTimeout(function () { q.focus(); }, 0);
  }, false, true);
}
function richBar() {
  var bar = h('div', { 'class': 'bar rtbar' }), btns = {}, api = { el: bar, cur: null };
  function cur() { var c = api.cur; if (!c || !c.ed.isConnected) { toast('Click in the text you want to format first.'); return null; } return c; }
  var TB_ICONS = {   // small line icons for the toolbar (fixed strings, drawn in the text colour)
    dialogue: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7.5L6.5 20.5V16.5H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2z"/><path d="M7.5 9h9M7.5 12h5.5"/></svg>',
    link: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14.5a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1.2 1.2"/><path d="M14 9.5a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.2-1.2"/></svg>',
    pair: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="3.5" width="9" height="8" rx="1.8"/><rect x="12.5" y="12.5" width="9" height="8" rx="1.8"/><path d="M7 11.5v1.5a3 3 0 0 0 3 3h2.5"/><path d="M10.7 13.5l2 2.5-2 2.5"/></svg>',
    unlink: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 6.5l1.2-1.2a4 4 0 0 1 5.7 5.7l-1.7 1.7"/><path d="M14 17.5l-1.2 1.2a4 4 0 0 1-5.7-5.7l1.7-1.7"/><path d="M3.5 3.5l17 17"/></svg>',
    people: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8.5" r="3.3"/><path d="M2.8 20c0-3.6 2.7-6 6.2-6s6.2 2.4 6.2 6"/><path d="M15.8 6.2l2.2 2.2 4-4.4"/></svg>'
  };
  function btn(text, title, fn, extra) {
    var b = h('button', { 'class': 'btn small tb', type: 'button', title: title, 'aria-label': title, text: TB_ICONS[text] ? '' : text });
    if (TB_ICONS[text]) {
      b.innerHTML = TB_ICONS[text];
      b.classList.add('ico');
    } if (extra) b.setAttribute('style', extra);
    b.addEventListener('mousedown', function (ev) { ev.preventDefault(); }); b.addEventListener('click', function () { fn(b); }); bar.appendChild(b); return b;
  }
  function sep() { bar.appendChild(h('span', { 'class': 'tsep' })); }
  btn('Font ▾', 'Font of the selected words', function (b) {
    var c = cur(); if (!c) return;
    openPop(b, 'Font', function (pop) {
      pop.appendChild(menuItem('Default font (Typewriter)', function () { closePop(); c.exec('fontName', getComputedStyle(c.ed).fontFamily); }));
      FONTS.forEach(function (f) {
        pop.appendChild(menuItem(f.label, function () {
          closePop();
          c.exec('fontName', f.css);
        }, { style: 'font-family:' + f.css + ';font-size:14px' }));
      });
    }, false, true);
  });
  btn('Size ▾', 'Size of the selected words (a number)', function (b) {
    var c = cur(); if (!c) return;
    var apply = function (n) {
      n = Math.round(+n);
      if (!isFinite(n) || n < 6 || n > 99) {
        toast('Choose a size between 6 and 99.');
        return false;
      } closePop();
      SIZE_PENDING = n;
      try { c.exec('fontSize', '7'); } finally { SIZE_PENDING = null; } return true;
    };
    openPop(b, 'Size', function (pop) {
      var inp = h('input', { type: 'number', min: 6, max: 99, step: 1, value: SIZE_DEFAULT, 'aria-label': 'Font size', style: 'width:72px;' + FIELD_CSS }), go = h('button', { 'class': 'btn small', type: 'button', text: 'Apply' });
      go.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
      go.addEventListener('click', function () { apply(inp.value); });
      inp.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          apply(inp.value);
        }
      });
      pop.appendChild(h('div', { 'class': 'row', style: 'align-items:center;gap:8px;margin-bottom:6px' }, [inp, h('span', { 'class': 'muted', text: 'px' }), go]));
      SIZE_PRESETS.forEach(function (n) {
        pop.appendChild(menuItem(n + (n === SIZE_DEFAULT ? '   (default)' : ''), function () { apply(n); }, { style: 'font-size:' + Math.min(n, 26) + 'px' }));
      });
      setTimeout(function () { inp.select(); }, 0);
    }, false, true);
  });
  sep();
  btns.bold = btn('B', 'Bold  (⌘B while writing here)', function () { var c = cur(); if (c) c.exec('bold'); }, 'font-weight:700');
  btns.italic = btn('I', 'Italic  (⌘I)', function () { var c = cur(); if (c) c.exec('italic'); }, 'font-style:italic');
  btns.underline = btn('U', 'Underline  (⌘U)', function () { var c = cur(); if (c) c.exec('underline'); }, 'text-decoration:underline');
  btns.strikeThrough = btn('S', 'Strike-through  (⇧⌘X)', function () { var c = cur(); if (c) c.exec('strikeThrough'); }, 'text-decoration:line-through');
  sep();
  btn('A', 'Text colour', function (b) {
    var c = cur();
    if (c) colorPop(b, 'Text colour', TEXT_COLORS, 'Standard colour', function (v) { c.exec('foreColor', v || getComputedStyle(c.ed).color); });
  }, 'font-weight:700;border-bottom:3px solid #e5484d');
  btn('ab', 'Highlight colour', function (b) {
    var c = cur();
    if (c) colorPop(b, 'Highlight', HILITE_COLORS, 'No highlight', function (v) { c.exec('hiliteColor', v || 'transparent'); });
  }, 'background:#fff3a3;color:' + AUTO_INK);
  btn('Tx', 'Clear formatting from the selected words', function () { var c = cur(); if (c) c.exec('removeFormat'); }, 'text-decoration:underline dotted');
  sep();
  btn('dialogue', 'Dialogue: add a line “Name :: what they say”, indented so the speech stays beside the name (scenes). Press Enter to finish the line; press this again inside a dialogue line to turn it back into plain text.', function (b) {
    var c = cur();
    if (!c) return;
    if (!c.dialog) {
      toast('Dialogue lines belong in a scene: open the Plot column, press Edit scenes, then click in a scene.');
      return;
    }
    var wasDl = c.inDialogue();
    openSpeakerPicker(b, 'Dialogue', function (nm) { c.insertDialogue(nm); }, wasDl ? [menuItem('Turn this line back into plain text', function () {
      closePop();
      c.undialogue();
    })] : null);
  });
  btn('link', 'Link the selected words to a side note', function (b) {
    var c = cur();
    if (!c) return;
    if (!c.links) {
      toast('Side-note links work in text columns and scenes, not inside side notes.');
      return;
    } c.doLink(b);
  });
  btn('pair', 'Callback: tie the selected words to a setup or a callback in another chapter or scene (scenes only)', function (b) {
    var c = cur();
    if (!c) return;
    if (!c.sid) {
      toast('Callback anchors belong in a scene: open the Plot column, press Edit scenes, then select words in a scene.');
      return;
    } c.doFs(b);
  });
  btn('unlink', 'Remove the side-note or callback link from the selected words', function () { var c = cur(); if (c && c.links) c.exec('unlink'); });
  {
    var msep = h('span', { 'class': 'tsep' }); bar.appendChild(msep);
    btns.mark = btn('people', 'Mark appearances: add every character, belonging and location named in this chapter’s text to its Appearances tab (one press, nothing is removed)', function () { markNow(DT.id); });
    api.refresh = function () { msep.hidden = btns.mark.hidden = DT.kind !== 'episode'; };
  }
  api.sync = function () {
    ['bold', 'italic', 'underline', 'strikeThrough'].forEach(function (c) {
      var b = btns[c], on = false;
      try { on = document.queryCommandState(c); } catch (e) {} b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  };
  var onSel = function () {
    var s0 = getSelection();
    if (api.cur && api.cur.ed.isConnected && s0.rangeCount && api.cur.ed.contains(s0.anchorNode)) api.sync();
  };
  document.addEventListener('selectionchange', onSel); api.dispose = function () { document.removeEventListener('selectionchange', onSel); };
  return api;
}
/* A formatted-text box. o: {placeholder, label, links (offer side-note links)}; returns its handle. */
function richEditor(parent, en, getVal, setVal, o) {
  var chips = h('div', { 'class': 'refs' });
  var ed = h('div', { 'class': 'rte', contenteditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': o.label || 'Text', 'data-ph': o.placeholder || '' });
  var saved = null, lastText = '';
  function inEd(n) { return n && ed.contains(n); }
  function tidy() {   // keep what the browser made tidy: sizes in the page's own scale, dark ink on highlights, links drawn as links
    ed.querySelectorAll('span,font').forEach(function (el) {
      var mu = sizeMult(el.style && el.style.fontSize);
      if (mu && !/var\(--rb\)/.test(el.style.fontSize)) el.style.fontSize = 'calc(var(--rb) * ' + ((SIZE_PENDING && mu === 1.6) ? (SIZE_PENDING / SIZE_BASE).toFixed(4) : mu) + ')';
      else if (el.tagName === 'FONT' && el.getAttribute('size') && SIZE_ATTR[el.getAttribute('size')]) {
        el.style.fontSize = 'calc(var(--rb) * ' + ((SIZE_PENDING && SIZE_ATTR[el.getAttribute('size')] === 1.6) ? (SIZE_PENDING / SIZE_BASE).toFixed(4) : SIZE_ATTR[el.getAttribute('size')]) + ')';
        el.removeAttribute('size');
      }
      if (el.style.backgroundColor && rgbHex(el.style.backgroundColor) && !el.style.color) el.style.color = AUTO_INK;
    });
    ed.querySelectorAll('.dl').forEach(function (d) {   // keep every dialogue line as: name, then speech
      var dn = d.querySelector('.dn'), dt = d.querySelector('.dt');
      if (!dn) {
        dn = document.createElement('span');
        dn.className = 'dn';
        dn.appendChild(document.createTextNode('\u200b'));
        d.insertBefore(dn, d.firstChild);
      }
      if (!dt) {
        dt = document.createElement('span');
        dt.className = 'dt';
        var rest = [];
        for (var n3 = dn.nextSibling; n3; n3 = n3.nextSibling) rest.push(n3);
        rest.forEach(function (n4) { dt.appendChild(n4); });
        d.appendChild(dt);
      }
      if (dn.nextSibling !== dt) d.insertBefore(dt, dn.nextSibling);
    });
    setDlWidth(ed);
    ed.querySelectorAll('a').forEach(function (a) {
      if (/#[nf]:[A-Za-z0-9_-]{1,20}$/.test(a.getAttribute('href') || '')) {
        a.className = /#f:/.test(a.getAttribute('href')) ? 'flink' : 'nlink';
        a.removeAttribute('style');
      } else {
        while (a.firstChild) a.parentNode.insertBefore(a.firstChild, a);
        a.remove();
      }
    });
  }
  function commit() {
    ed.classList.toggle('empty', !ed.textContent && !ed.querySelector('br'));
    var v = serializeRich(ed); if (v === lastText) return; lastText = v; setVal(v); if (o.links) linkChips(chips, v, en); if (o.onChange) o.onChange(v);
  }
  function currentDl() {
    var s0 = getSelection(), n = s0.anchorNode, el = n && (n.nodeType === 1 ? n : n.parentNode), d = el && el.closest ? el.closest('.dl') : null;
    return d && ed.contains(d) ? d : null;
  }
  function undialogue() {   // turn the dialogue line the cursor is in back into an ordinary line "Name: speech"
    restore(); var d = currentDl(); if (!d) return; var frag = document.createDocumentFragment(), dn = d.querySelector('.dn'), dt = d.querySelector('.dt');
    if (dn) while (dn.firstChild) frag.appendChild(dn.firstChild);
    frag.appendChild(document.createTextNode(': '));
    if (dt) while (dt.firstChild) frag.appendChild(dt.firstChild);
    // the block used to start a new line
    var pv = d.previousSibling;
    if (pv && pv.nodeName !== 'BR' && !(pv.nodeType === 1 && BLOCKS[pv.tagName])) frag.insertBefore(document.createElement('br'), frag.firstChild);
    frag.appendChild(document.createElement('br')); d.parentNode.replaceChild(frag, d); tidy(); commit();
  }
  function insertDialogue(name) {   // a new line of dialogue at the cursor: the name chip, then the cursor ready for the speech
    name = cleanSpeaker(String(name || '').replace(/::+/g, ':')); if (!name) return;
    restore(); var s0 = getSelection(), rg = s0.rangeCount ? s0.getRangeAt(0) : null, node = null, selFrag = null;
    if (rg && !rg.collapsed && ed.contains(rg.commonAncestorContainer) && (rg.toString() || '').trim()) {   // words are selected: they become what is said
      var sce = rg.startContainer.nodeType === 1 ? rg.startContainer : rg.startContainer.parentNode;
      if (!(sce && sce.closest && sce.closest('.dl'))) selFrag = rg.extractContents();
    }
    if (rg) {
      if (rg.startContainer === ed) node = ed.childNodes[rg.startOffset] || ed.childNodes[rg.startOffset - 1] || null;
      else {
        node = rg.startContainer;
        while (node && node.parentNode !== ed) node = node.parentNode;
      }
    }
    var dl = document.createElement('div'); dl.className = 'dl';
    var dn = document.createElement('span'); dn.className = 'dn'; dn.textContent = name; dl.appendChild(dn);
    var dt = document.createElement('span'); dt.className = 'dt'; var zw = document.createTextNode('\u200b'); dl.appendChild(dt);
    if (selFrag) {
      selFrag.querySelectorAll('br').forEach(function (b2) { b2.replaceWith(document.createTextNode(' ')); });
      selFrag.querySelectorAll('div,p,li,h1,h2,h3,h4,blockquote,pre').forEach(function (b3) {
        while (b3.firstChild) b3.parentNode.insertBefore(b3.firstChild, b3);
        b3.remove();
      });
      dt.appendChild(selFrag); if (!dt.firstChild) dt.appendChild(zw);
    } else dt.appendChild(zw);
    var isBr = function (n) { return n && n.nodeName === 'BR'; }, isBlk = function (n) { return n && n.nodeType === 1 && BLOCKS[n.tagName]; };
    if (selFrag) {   // put the dialogue line where the words were
      rg.insertNode(dl);
      if (dl.parentNode !== ed) {
        var anc = dl;
        while (anc.parentNode && anc.parentNode !== ed) anc = anc.parentNode;
        if (anc.parentNode === ed) ed.insertBefore(dl, anc.nextSibling);
        else ed.appendChild(dl);
      }
      // no stray spaces where the words were taken out
      var nx = dl.nextSibling, pv = dl.previousSibling;
      if (nx && nx.nodeType === 3) nx.nodeValue = nx.nodeValue.replace(/^\s+/, '');
      if (pv && pv.nodeType === 3) pv.nodeValue = pv.nodeValue.replace(/\s+$/, '');
    }
    else if (!node) ed.appendChild(dl);
    else if (isBlk(node)) ed.insertBefore(dl, node.nextSibling);
    else {
      var a = node, b = node, term = null;
      if (isBr(node)) term = node;
      else {
        while (a.previousSibling && !isBr(a.previousSibling) && !isBlk(a.previousSibling)) a = a.previousSibling;
        while (b.nextSibling && !isBr(b.nextSibling) && !isBlk(b.nextSibling)) b = b.nextSibling;
        term = isBr(b.nextSibling) ? b.nextSibling : null;
      }
      var hasText = false;
      if (!isBr(node)) for (var n2 = a; n2; n2 = n2.nextSibling) {
        if ((n2.textContent || '').replace(/[\u200b\s]/g, '')) hasText = true;
        if (n2 === b) break;
      }
      if (!hasText) { if (term) ed.replaceChild(dl, term); else ed.appendChild(dl); }   // an empty line becomes the dialogue line
      else if (term) ed.insertBefore(dl, term.nextSibling); else ed.appendChild(dl);
    }
    tidy();
    var r2 = document.createRange();
    if (selFrag) {
      r2.selectNodeContents(dt);
      r2.collapse(false);
    } else {
      r2.setStart(zw, 1);
      r2.collapse(true);
    } s0.removeAllRanges();
    s0.addRange(r2);
    ed.focus();
    commit();
  }
  function restore() { ed.focus(); if (!saved) return; var s0 = getSelection(); s0.removeAllRanges(); s0.addRange(saved); }
  function exec(name, val) {
    restore(); try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
    document.execCommand(name, false, val === undefined ? null : val); tidy(); commit(); if (RBAR) RBAR.sync();
  }
  function tooLongToLink(phrase) {   // a link's words (with their formatting) must stay under 600 characters, or it is no longer read as a link (review 2026-12-09 mac/web #30)
    if (phrase.length <= 500) return false;
    toast('That is ' + phrase.length + ' characters: select at most 500 (about a paragraph) to link. A longer link could not be kept.'); return true;
  }
  function doLink(anchor) {
    restore(); var s0 = getSelection();
    if (!s0.rangeCount || s0.isCollapsed || !inEd(s0.anchorNode)) { toast('Select some words first, then press Link.'); return; }
    var phrase = s0.toString().replace(/\s+/g, ' ').trim(); if (!phrase) { toast('Select some words first.'); return; }
    if (tooLongToLink(phrase)) return;
    if (!tabsFor(DT.kind).some(function (x) { return x.type === 'notes'; })) { toast('Add a side-notes column first (Columns… → add one).'); return; }
    var e2 = dEntry(DT.kind, DT.id, true), apply = function (nid) { exec('createLink', '#n:' + nid); };
    openPop(anchor, 'Link “' + (phrase.length > 28 ? phrase.slice(0, 28) + '…' : phrase) + '”', function (pop) {
      var nb = h('button', { 'class': 'btn', type: 'button', text: '＋ New side note' });
      nb.addEventListener('click', function () { if (!roomForNote(e2)) return; var nid = nextNoteId(e2); e2.notes.push({ id: nid, text: '' }); apply(nid); closePop(); goNote(nid); });
      pop.appendChild(h('div', { 'class': 'row' }, [nb]));
      if (e2.notes.length) pop.appendChild(h('div', { 'class': 'small', style: 'margin-top:8px', text: 'or an existing one:' }));
      e2.notes.forEach(function (n, i) {
        pop.appendChild(menuItem((i + 1) + '. ' + (n.title || stripLinks(n.text).trim().slice(0, 46) || '(empty note)'), function () {
          apply(n.id);
          closePop();
          toast('Linked to side note ' + (i + 1) + '.');
        }));
      });
    });
  }
  function doFs(anchor) {   // tie the selected words of a scene to a setup / payoff link
    restore(); var s0 = getSelection();
    if (!s0.rangeCount || s0.isCollapsed || !inEd(s0.anchorNode)) { toast('Select some words first, then press the callback button.'); return; }
    var phrase = s0.toString().replace(/\s+/g, ' ').trim(); if (!phrase) { toast('Select some words first.'); return; }
    if (tooLongToLink(phrase)) return;
    var mid = o.mid || DT.id, sid = o.sid, apply = function (lid) { exec('createLink', '#f:' + lid); };
    openPop(anchor, 'Callback: “' + (phrase.length > 24 ? phrase.slice(0, 24) + '…' : phrase) + '”', function (pop) {
      var mine = (D.links || []).filter(function (l) { return (l.a.m === mid && (!l.a.s || l.a.s === sid)) || (l.b.m === mid && (!l.b.s || l.b.s === sid)); });
      if (mine.length) {
        pop.appendChild(h('div', { 'class': 'small', text: 'Tie these words to a link this scene already has:' }));
        mine.forEach(function (l) {
          var isA = l.a.m === mid && (!l.a.s || l.a.s === sid), ot = isA ? l.b : l.a;
          pop.appendChild(menuItem((isA ? '▶ sets up ' : '◀ pays off ') + endText(ot), function () {
            var me = isA ? l.a : l.b;
            if (!me.s && sid) me.s = sid;
            apply(l.id);
            closePop();
            toast('These words are now tied to the link.');
          }));
        });
        pop.appendChild(h('div', { 'class': 'small', style: 'margin-top:10px', text: 'or a new one:' }));
      }
      var dir = h('select', { 'aria-label': 'Setup or payoff' });
      dir.appendChild(h('option', { value: 'out', text: 'These words set up…' }));
      dir.appendChild(h('option', { value: 'in', text: 'These words pay off…' }));
      var oc = h('select', { 'aria-label': 'The other chapter' }), os = h('select', { 'aria-label': 'Scene there' }), nt = h('input', { type: 'text', placeholder: 'Note (optional)', maxlength: 600, 'aria-label': 'Note' }), add = h('button', { 'class': 'btn', type: 'button', text: 'Add the link' });
      chapOpts2(oc, '', true); sceneOpts(os, '', ''); oc.addEventListener('change', function () { sceneOpts(os, oc.value, ''); });
      add.addEventListener('click', function () {
        var other = { m: oc.value }; if (os.value) other.s = os.value; var me = { m: mid }; if (sid) me.s = sid;
        if (other.m === me.m && other.s === me.s) { toast('Pick another chapter, or another scene.'); return; }
        var l = { id: nextId(D.links, 'lk'), a: dir.value === 'out' ? me : other, b: dir.value === 'out' ? other : me, note: nt.value.trim().slice(0, 600) };
        D.links.push(l);
        apply(l.id); closePop(); toast('Linked. The words show in both chapters’ Callbacks.');
      });
      pop.appendChild(h('div', { 'class': 'aadd', style: 'margin-top:6px' }, [dir, oc, h('span', { 'class': 'muted', text: 'scene there (optional)' }), os, nt, add]));
    });
  }
  markupInto(ed, getVal(), { edit: true, notes: en.notes }); lastText = getVal(); ed.classList.toggle('empty', !ed.textContent && !ed.querySelector('br'));
  ed.addEventListener('input', function () { tidy(); commit(); });
  ed.addEventListener('focus', function () { RTE_ACTIVE = api; if (RBAR) { RBAR.cur = api; RBAR.sync(); } });
  ed.addEventListener('blur', function () { if (RTE_ACTIVE === api) RTE_ACTIVE = null; });
  ed.addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      ev.preventDefault(); var dl0 = currentDl();
      if (dl0) {   // Enter finishes the line of dialogue and starts an ordinary line under it
        var nd = document.createElement('div'); nd.appendChild(document.createElement('br')); dl0.parentNode.insertBefore(nd, dl0.nextSibling);
        var rn = document.createRange();
        rn.setStart(nd, 0);
        rn.collapse(true);
        var sn = getSelection();
        sn.removeAllRanges();
        sn.addRange(rn);
        tidy();
        commit();
        return;
      }
      document.execCommand('insertLineBreak'); tidy(); commit(); return;
    }
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey) {
      var k = ev.key.toLowerCase(), cmd = k === 'b' ? 'bold' : k === 'i' ? 'italic' : k === 'u' ? 'underline' : (ev.shiftKey && k === 'x') ? 'strikeThrough' : null;
      if (cmd) { ev.preventDefault(); exec(cmd); }
    }
  });
  ed.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a');
    if (a && inEd(a)) {
      ev.preventDefault();
      var mm = /#n:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
      if (mm && (WR || ev.metaKey || ev.ctrlKey)) goNote(mm[1]);
      else if (WR) {
        var mf2 = /#f:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
        if (mf2) openWrSide('fs', mf2[1]);
      }
    }
  });
  ed.addEventListener('paste', function (ev) {
    var t = ev.clipboardData && ev.clipboardData.getData('text/plain');
    ev.preventDefault();
    if (t) {
      t = t.replace(/\r\n?/g, '\n');
      if (currentDl()) t = t.replace(/\n+/g, ' ');
      document.execCommand('insertText', false, t);
      tidy();
      commit();
    }
  });
  ed.addEventListener('drop', function (ev) { ev.preventDefault(); });
  ed.addEventListener('dblclick', function (ev) {   // double-click the name of a line of dialogue to change who is speaking
    var dnE = ev.target.closest && ev.target.closest('.dn'); if (!dnE || !inEd(dnE)) return; ev.preventDefault();
    openSpeakerPicker(dnE, 'Who is speaking?', function (nm) { nm = cleanSpeaker(nm); if (!nm) return; dnE.textContent = nm; tidy(); commit(); ed.focus(); });
  });
  ed.addEventListener('mouseover', function (ev) {
    var a = ev.target.closest && ev.target.closest('a');
    if (!a || !inEd(a)) return;
    var mm = /#n:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
    if (mm) showNoteTip(a, mm[1], en.notes);
    else {
      var mf = /#f:([A-Za-z0-9_-]{1,20})$/.exec(a.getAttribute('href') || '');
      if (mf) showFsTip(a, mf[1]);
    }
  });
  ed.addEventListener('mouseout', function (ev) { var a = ev.target.closest && ev.target.closest('a'); if (a && inEd(a)) hideNoteTip(); });
  var onSel = function () { var s0 = getSelection(); if (s0.rangeCount && inEd(s0.anchorNode)) saved = s0.getRangeAt(0).cloneRange(); };
  document.addEventListener('selectionchange', onSel);
  var api = {
    exec: exec, commit: commit, ed: ed, links: !!o.links, dialog: !!o.dialog, insertDialogue: insertDialogue, undialogue: undialogue, inDialogue: function () { return !!currentDl(); }, doLink: doLink, doFs: doFs, sid: o.sid || '', mid: o.mid || '', dispose: function () { document.removeEventListener('selectionchange', onSel); }
  };
  EDITORS.push(api);
  parent.appendChild(ed); if (o.links) { parent.appendChild(chips); linkChips(chips, getVal(), en); }
  return api;
}
var EDITORS = [];
function dropEditors() { EDITORS.forEach(function (x) { x.dispose(); }); EDITORS = []; RTE_ACTIVE = null; if (RBAR) RBAR.cur = null; }

function goNote(nid) {
  if (WR) { openWrSide('notes', nid); return; }
  var nt = tabsFor(DT.kind).filter(function (x) { return x.type === 'notes'; })[0];
  if (!nt) {
    toast('This panel has no side-notes column (Columns… → add one).');
    return;
  }
  DT.flash = nid; selectTab(nt.id);
}
function textsOf(en) {   // every piece of text that can hold links, with where it lives
  var out = []; Object.keys(en.text || {}).forEach(function (tid) { if (tid !== '__unloaded') out.push({ tab: tid, text: en.text[tid] }); });
  entryScenes(en, function (sc, tid) { out.push({ tab: tid, scene: sc.id, text: sc.text }); });
  return out;
}
function refsOf(en, nid) {
  var out = [];
  textsOf(en).forEach(function (it) {
    var re = linkRe(), m;
    while ((m = re.exec(it.text))) if (m[2] === nid) out.push({ tab: it.tab, scene: it.scene || null, phrase: stripLinks(m[1]) });
  });
  return out;
}
function jumpToRef(r) {
  if (WR) {   // the words are in the scene being written: light them up; another scene: say so
    if (r.scene === WR.sid || !r.scene) {
      var hit = Array.prototype.slice.call(document.querySelectorAll('#dBody .ncard.wr a.nlink')).filter(function (x) { return (x.textContent || '').indexOf(r.phrase) >= 0; })[0];
      if (hit) {
        hit.classList.add('flash');
        hit.scrollIntoView({ block: 'center' });
        setTimeout(function () { hit.classList.remove('flash'); }, 1800);
      }
    }
    else toast('Those words are in another scene (“' + sceneTitleOf(WR.mid, r.scene) + '”). Use the ◀ ▶ arrows to go there.');
    return;
  }
  selectTab(r.tab); if (r.scene) { DT.closed.delete(r.scene); DT.flashScene = r.scene; buildDetailBody(); } }
function buildDetailBody() {
  var lk = DT.kind && dKey(DT.kind, DT.id); if (lk) touchUse([lk]);
  if (lk && unread(lk) && readFailed(lk)) {
    var bd1 = $('#dBody'), tr = h('button', { 'class': 'btn small', type: 'button', text: 'Try again' });
    tr.addEventListener('click', function () {
      delete READ_FAIL[lk];
      buildDetailBody();
    });
    if (bd1) bd1.replaceChildren(h('div', { 'class': 'muted', style: 'padding:14px' }, [document.createTextNode('This could not be read just now. '), tr]));
    return;
  }
  if (lk && unread(lk)) {
    var bd0 = $('#dBody');
    if (bd0) bd0.replaceChildren(h('div', { 'class': 'muted', style: 'padding:14px', text: 'Loading…' }));
    loadPieces([lk], true).then(function () { if (DT.kind && dKey(DT.kind, DT.id) === lk) buildDetailBody(); });
    return;
  }
  var body = $('#dBody'); dropEditors(); body.replaceChildren(); body.classList.toggle('scriptAll', !!(WR && WR.all)); if (RBAR) RBAR.refresh();
  var tb = tabsFor(DT.kind).filter(function (x) { return x.id === DT.tab; })[0]; if (!tb) return;
  var info = dInfo(); if (!info) return;
  if (tb.type === 'foreshadow') bodyForeshadow(body, tb, info);
  else if (tb.type === 'owners') bodyOwners(body, tb, info);
  else if (tb.type === 'weapons') bodyWeapons(body, tb, info);
  else if (tb.type === 'aliases') bodyAliases(body, tb, info);
  else if (tb.type === 'appearances') bodyAppears(body, tb, info);
  else if (tb.type === 'plot') {
    if (WR && WR.all) bodyScriptAll(body, tb);
    else bodyPlot(body, tb, info);
  } else if (tb.type === 'notes') bodyNotes(body, tb, info);
  else if (tb.type === 'images') { if (ADDONS.pictures) bodyImages(body, tb, info); else body.appendChild(h('p', { 'class': 'muted', text: 'Pictures cannot connect. Contact the app administrator to get it. (The pictures and their captions are kept in the story.)' })); }
  else bodyText(body, tb, info);
  if (DT.kind !== 'episode' && tb.type !== 'appearances') appearsFooter(body, DT.kind, DT.id);
  var tl = h('div', { 'class': 'hintline', style: 'margin-top:14px' }), tbn = h('button', { 'class': 'btn small', type: 'button', title: 'List this column for every character, belonging, location or chapter that has it', text: '▦ Table of every “' + tb.label + '”' });
  tbn.addEventListener('click', function () { S.tableMode = 'col:' + tb.id; persistPrefs(); setTable(true); }); tl.appendChild(tbn); body.appendChild(tl);
  if (WR && WSIDE) buildWrSide();
}
function editingState() {   // 'plot' while scenes are being edited, 'text' while a text column is a text box, else null
  if (!APP || !DT.kind || !$('#dBody') || (WR && WR.all)) return null;
  var tb = tabsFor(DT.kind).filter(function (x) { return x.id === DT.tab; })[0]; if (!tb) return null;
  if (tb.type === 'plot') {
    var en = dEntry(DT.kind, DT.id, false), sc = en && en.scenes && en.scenes[tb.id];
    return DT.editPlot && sc && sc.length ? 'plot' : null;
  }
  if (['text', 'weapons', 'owners'].indexOf(tb.type) >= 0 && DT.editTab === tb.id) return 'text';
  return null;
}
var downOutside = false;
document.addEventListener('mousedown', function (ev) {   // remember whether the press began outside the box being edited (the close happens after the click is handled)
  var st = editingState(), t = ev.target; downOutside = false; if (!st || !t || !t.closest) return;
  if (t.closest('#colPop, dialog, #ask, #toast, #pFormat, #tip, #dBody .bar')) return;
  downOutside = st === 'plot' ? !t.closest('#dBody .ncard.scene') : !t.closest('#dBody .rte');
}, true);
document.addEventListener('click', function () {
  if (!downOutside) return; downOutside = false;
  setTimeout(function () {
    var st = editingState();
    if (st === 'plot') {
      DT.editPlot = false;
      buildDetailBody();
    } else if (st === 'text') {
      DT.editTab = null;
      buildDetailBody();
    }
  }, 0);
});
function setSceneSpeaker(sc, idx, name) {   // change the speaker of the idx-th line of dialogue in a scene's saved text
  name = cleanSpeaker(name); if (!name) return;
  var lines = sc.text.split('\n'), k = -1;
  for (var i = 0; i < lines.length; i++) {
    var m = DLRE.exec(lines[i]);
    if (m) {
      k++;
      if (k === idx) {
        lines[i] = '\u27e6dn\u27e7' + name + '\u27e6/dn\u27e7' + lines[i].slice(m[0].length);
        break;
      }
    }
  }
  sc.text = lines.join('\n');
}
function caretEnd(ed) {
  ed.focus();
  var r = document.createRange();
  r.selectNodeContents(ed);
  r.collapse(false);
  var s0 = getSelection();
  s0.removeAllRanges();
  s0.addRange(r);
  try { ed.scrollIntoView({ block: 'nearest' }); } catch (e) {}
}
function bodyText(body, tb, info) {
  var kind = DT.kind, id = DT.id, en = dEntry(kind, id, false), val = (en && en.text[tb.id]) || '', notes = en ? en.notes : [];
  var hasText = !!(val && val.trim());   // a column that already has text opens as reading; it becomes a text box when you press Edit or double-click it, and closes again when you click elsewhere
  if (!APP || (hasText && DT.editTab !== tb.id)) {
    if (APP) {
      var rb = h('div', { 'class': 'bar' }), ed = h('button', { 'class': 'btn small', type: 'button', text: 'Edit' });
      ed.addEventListener('click', function () {
        DT.editTab = tb.id;
        DT.focusText = true;
        buildDetailBody();
      });
      rb.appendChild(ed);
      rb.appendChild(h('span', { 'class': 'muted', style: 'font-size:12px', text: 'Dotted-underlined words lead to a side note.' }));
      body.appendChild(rb);
    }
    var box = h('div', { 'class': 'rich' }); richInto(box, val || '(nothing written here yet)', notes, goNote, markOf(en)); body.appendChild(box);
    if (APP) {
      box.title = 'Double-click to edit';
      box.addEventListener('dblclick', function (ev) {
        if (ev.target.closest && ev.target.closest('a')) return;
        DT.editTab = tb.id;
        DT.focusText = true;
        buildDetailBody();
      });
    }
    return;
  }
  en = dEntry(kind, id, true); DT.editTab = tb.id;
  var ed2 = richEditor(body, en, function () { return en.text[tb.id] || ''; }, function (v) {
    if (v) en.text[tb.id] = v;
    else delete en.text[tb.id];
    touch({ noRender: true });
  }, { placeholder: tb.label + ' of ' + info.name + '…', label: tb.label, links: true });
  var rd = h('button', { 'class': 'btn small', type: 'button', text: 'Read' });
  rd.addEventListener('click', function () {
    DT.editTab = null;
    buildDetailBody();
  });
  ed2.ed.parentNode.insertBefore(h('div', { 'class': 'bar' }, [rd]), ed2.ed);
  if (DT.focusText) { DT.focusText = false; caretEnd(ed2.ed); }
}
// random, like newId
function nextId(list, prefix) {
  var id, taken = function (x) {
    return (list || []).some(function (n) { return n.id === x; });
  };
  do { id = prefix + rid(); } while (taken(id));
  return id;
}
function nextNoteId(en) { return nextId(en.notes, 'n'); }
function scenesOf(en, tb, writable) {   // the scenes of a plot column; a plot written before scenes existed becomes Scene 1
  if (!en.scenes) en.scenes = {};
  var l = en.scenes[tb.id];
  if (!l) {
    l = [];
    var old = en.text[tb.id];
    if (old) l.push({ id: 's1', title: 'Scene 1', text: old });
    if (writable) {
      en.scenes[tb.id] = l;
      if (old) {
        delete en.text[tb.id];
        touch({ noRender: true });
      }
    }
  }
  return l;
}
