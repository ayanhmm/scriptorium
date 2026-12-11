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
