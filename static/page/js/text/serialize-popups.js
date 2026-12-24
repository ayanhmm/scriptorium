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
      return function () { showNoteTip(this, id3, en.notes); };   // (this: the chip under the pointer)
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
