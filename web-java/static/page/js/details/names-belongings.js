function aliasRec(kind, id) {
  return kind === 'char' ? D.entities.filter(function (x) { return x.id === id; })[0] : kind === 'weapon' ? D.weapons.filter(function (x) { return x.id === id; })[0] : kind === 'place' ? placeOf(id) || undefined : null;
}
function chapOpts(sel, from, allowEnd, cur) {
  sel.replaceChildren(); if (allowEnd) sel.appendChild(h('option', { value: '', text: 'to the end of the story' }));
  D.moments.forEach(function (m, i) { if (from !== null && i < from) return; sel.appendChild(h('option', { value: m.id, text: chapTitle(i, m) })); });
  sel.value = cur || ''; if (sel.value !== (cur || '')) sel.selectedIndex = 0;
}
// stretches of chapters ({m, to}) in the order they start
function bySpan(x, y) {
  var o = function (a) { return CIDX[a.m] === undefined ? 1e9 : CIDX[a.m]; };
  return o(x) - o(y);
}
function spanPicker(a, redo) {   // "from chapter … to …" for a stretch a ({m, to}): a change goes straight into a, then redo()
  var fs = h('select', { 'aria-label': 'From chapter' }), ts = h('select', { 'aria-label': 'To chapter' });
  chapOpts(fs, null, false, a.m); chapOpts(ts, CIDX[a.m], true, a.to);
  fs.addEventListener('change', function () { a.m = fs.value; if (a.to && CIDX[a.to] < CIDX[a.m]) delete a.to; redo(); });
  ts.addEventListener('change', function () { if (ts.value) a.to = ts.value; else delete a.to; redo(); });
  return h('div', { 'class': 'aspan' }, [fs, h('span', { 'class': 'muted', text: 'to' }), ts]);
}
function newSpan() {   // the same for a stretch being added: .el to show, .stretch(o) puts the chosen chapters into o (give o an m key where it belongs in the saved order)
  var fs = h('select', { 'aria-label': 'From chapter' }), ts = h('select', { 'aria-label': 'To chapter' });
  chapOpts(fs, null, false, D.moments[0].id); chapOpts(ts, 0, true, '');
  fs.addEventListener('change', function () { chapOpts(ts, CIDX[fs.value], true, ''); });
  return {
    el: h('div', { 'class': 'aspan' }, [fs, h('span', { 'class': 'muted', text: 'to' }), ts]), stretch: function (o) {
      o.m = fs.value;
      if (ts.value) o.to = ts.value;
      return o;
    }
  };
}
function spanAddForm(body, label, fields, focusEl) {   // "＋ Add … ▾": a button that opens a small form under it
  var btn = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:12px', 'aria-expanded': 'false', text: '＋ ' + label + ' ▾' }), form = h('div', { 'class': 'aadd', style: 'margin-top:8px' }, fields);
  form.hidden = true; body.appendChild(btn); body.appendChild(form);
  btn.addEventListener('click', function () {
    form.hidden = !form.hidden;
    btn.textContent = '＋ ' + label + (form.hidden ? ' ▾' : ' ▴');
    btn.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden && focusEl) focusEl.focus();
  });
}
function bodyAliases(body, tb, info) {   // other names of a character, weapon or place, each for a stretch of chapters
  var kind = DT.kind, id = DT.id, rec = aliasRec(kind, id); if (!rec) return;
  var al = rec.aliases || [], redo = function () { touch({ now: true }); buildDetailBody(); };
  var note = kind === 'place' ? 'Other names this location goes by, and in which chapters. The chart’s row keeps the main name “' + info.name + '”.'
    : 'Other names for ' + info.name + ', and in which chapters. On the chart, the name shown at a chapter is the alias whose chapters cover it; outside every stretch the main name “' + info.name + '” is shown. If two stretches overlap, the one that starts later wins.';
  body.appendChild(h('div', { 'class': 'hintline', style: 'margin:0 0 8px', text: note }));
  if (!NCH) { body.appendChild(h('div', { 'class': 'muted', text: 'Add chapters first, then a name can apply to a stretch of them.' })); return; }
  var tbl = h('table', { 'class': 'ed alias' }); tableHead(tbl, ['Name', 'Chapters', '']);
  var tbody = h('tbody');
  tbody.appendChild(h('tr', {}, [h('td', {}, [h('strong', { text: info.name })]), h('td', { 'class': 'muted', text: 'main name, at any other time' }), h('td')]));
  al.slice().sort(bySpan).forEach(function (a) {
    if (!APP) {
      tbody.appendChild(h('tr', {}, [h('td', { text: a.name }), h('td', { 'class': 'muted', text: a.m ? aliasSpanText(a) : 'any time (just another name)' }), h('td')]));
      return;
    }
    if (!a.m) {   // no chapters: another name for it, not shown on the chart
      var nm0 = h('input', { type: 'text', value: a.name, maxlength: 60, 'aria-label': 'Alias' });
      nm0.addEventListener('change', function () {
        var v = nm0.value.trim();
        if (!v) {
          nm0.value = a.name;
          return;
        } a.name = v;
        touch({ now: true });
      });
      var set0 = h('button', { 'class': 'btn small', type: 'button', title: 'Show this name on the chart for some chapters', text: 'Set chapters…' });
      set0.addEventListener('click', function () {
        a.m = D.moments[0].id;
        redo();
      });
      var del0 = crossBtn('Remove alias', function () {
        var i0 = rec.aliases.indexOf(a);
        if (i0 >= 0) rec.aliases.splice(i0, 1);
        if (!rec.aliases.length) delete rec.aliases;
        redo();
      });
      tbody.appendChild(h('tr', {}, [h('td', {}, [nm0]), h('td', {}, [h('div', { 'class': 'muted', text: 'any time · not shown on the chart' }), set0]), h('td', {}, [del0])]));
      return;
    }
    var nm = h('input', { type: 'text', value: a.name, maxlength: 60, 'aria-label': 'Alias' });
    nm.addEventListener('change', function () { var v = nm.value.trim(); if (!v) { nm.value = a.name; return; } a.name = v; touch({ now: true }); });
    var del = crossBtn('Remove alias', function () {
      var i = rec.aliases.indexOf(a);
      if (i >= 0) rec.aliases.splice(i, 1);
      if (!rec.aliases.length) delete rec.aliases;
      redo();
    });
    tbody.appendChild(h('tr', {}, [h('td', {}, [nm]), h('td', {}, [spanPicker(a, redo)]), h('td', {}, [del])]));
  });
  tbl.appendChild(tbody); body.appendChild(tbl);
  if (!al.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-top:6px', text: 'No other names yet.' }));
  if (!APP) return;
  var nn = h('input', { type: 'text', placeholder: 'Other name', maxlength: 60, 'aria-label': 'New alias' }), sp = newSpan(), ab = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
  addRow(nn, ab, function () {
    var v = nn.value.trim();
    if (!v) {
      nn.focus();
      return;
    } if (!rec.aliases) rec.aliases = [];
    rec.aliases.push(sp.stretch({ m: '', name: v }));
    redo();
  });
  spanAddForm(body, 'Add an alias', [nn, sp.el, ab], nn);
}
function bodyWeapons(body, tb, info) {   // weapons a character carries, each for a stretch of chapters; the free text (abilities) stays underneath
  var kind = DT.kind, id = DT.id, rec = aliasRec(kind, id);
  if (kind !== 'char' || !rec) { bodyText(body, tb, info); return; }
  var arms = rec.arms || [], redo = function () { touch({ now: true }); buildDetailBody(); };
  body.appendChild(h('div', { 'class': 'hintline', style: 'margin:0 0 8px', text: 'The belongings ' + info.name + ' has carried, and in which chapters. Pick from the belongings you have added (Belongings… in Edit mode); a character can carry several at the same time.' }));
  var wopt = function (sel, cur) {
    sel.replaceChildren();
    D.weapons.forEach(function (w) { sel.appendChild(h('option', { value: w.id, text: w.id })); });
    sel.value = cur || (D.weapons[0] && D.weapons[0].id) || '';
  };
  if (!D.weapons.length) body.appendChild(h('div', { 'class': 'muted', text: 'No belongings yet. Add some with Belongings… in the Edit bar, then give them to a character here.' }));
  else if (!NCH) body.appendChild(h('div', { 'class': 'muted', text: 'Add chapters first, then a belonging can be carried for a stretch of them.' }));
  else {
    var tbl = h('table', { 'class': 'ed alias' }); tableHead(tbl, ['Belonging, and the chapters it was carried in', '']);
    var tbody = h('tbody');
    arms.slice().sort(bySpan).forEach(function (a) {
      if (!APP) {
        tbody.appendChild(h('tr', {}, [h('td', {}, [h('div', { text: a.w }), h('div', { 'class': 'muted', text: aliasSpanText(a) })]), h('td')]));
        return;
      }
      var ws = h('select', { 'aria-label': 'Belonging', style: 'width:100%;margin-bottom:4px' }); wopt(ws, a.w);
      ws.addEventListener('change', function () { a.w = ws.value; redo(); });
      var del = crossBtn('Remove', function () {
        var i = rec.arms.indexOf(a);
        if (i >= 0) rec.arms.splice(i, 1);
        if (!rec.arms.length) delete rec.arms;
        redo();
      });
      tbody.appendChild(h('tr', {}, [h('td', {}, [ws, spanPicker(a, redo)]), h('td', {}, [del])]));
    });
    tbl.appendChild(tbody); body.appendChild(tbl);
    if (!arms.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-top:6px', text: 'No belongings yet.' }));
    if (APP) {
      var ws2 = h('select', { 'aria-label': 'Belonging', style: 'width:100%' }), sp = newSpan(), ab = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
      wopt(ws2);
      ab.addEventListener('click', function () {
        if (!ws2.value) return;
        if (!rec.arms) rec.arms = [];
        rec.arms.push(sp.stretch({ w: ws2.value, m: '' }));
        redo();
      });
      spanAddForm(body, 'Add a belonging', [ws2, sp.el, ab]);
    }
  }
  body.appendChild(h('div', { 'class': 'agroup', text: 'Abilities and notes' }));
  bodyText(body, tb, info);
}
function bodyOwners(body, tb, info) {   // the characters who carried this weapon, each for a stretch of chapters: the same list as each character's Weapons column
  var kind = DT.kind, id = DT.id;
  if (kind !== 'weapon') { bodyText(body, tb, info); return; }
  var redo = function () { touch({ now: true }); buildDetailBody(); };
  body.appendChild(h('div', { 'class': 'hintline', style: 'margin:0 0 8px', text: 'Who has carried ' + info.name + ', and in which chapters. This is the same list as each character’s Belongings column: change it here or there and both stay in step.' }));
  var rows = []; D.entities.forEach(function (e) { (e.arms || []).forEach(function (a) { if (a.w === id) rows.push({ e: e, a: a }); }); });
  var chars = D.entities.slice().sort(function (x, y) { var a = x.id.toLowerCase(), b = y.id.toLowerCase(); return a < b ? -1 : a > b ? 1 : 0; });
  var copt = function (sel, cur) {
    sel.replaceChildren();
    chars.forEach(function (e) { sel.appendChild(h('option', { value: e.id, text: e.id })); });
    sel.value = cur || (chars[0] && chars[0].id) || '';
  };
  if (!chars.length) body.appendChild(h('div', { 'class': 'muted', text: 'No characters yet.' }));
  else if (!NCH) body.appendChild(h('div', { 'class': 'muted', text: 'Add chapters first, then a character can carry it for a stretch of them.' }));
  else {
    var tbl = h('table', { 'class': 'ed alias' }); tableHead(tbl, ['Owner, and the chapters they carried it in', '']);
    var tbody = h('tbody');
    rows.sort(function (x, y) { return bySpan(x.a, y.a); }).forEach(function (r) {
      var a = r.a;
      if (!APP) {
        tbody.appendChild(h('tr', {}, [h('td', {}, [h('div', { text: r.e.id }), h('div', { 'class': 'muted', text: aliasSpanText(a) })]), h('td')]));
        return;
      }
      var cs = h('select', { 'aria-label': 'Owner', style: 'width:100%;margin-bottom:4px' }); copt(cs, r.e.id);
      cs.addEventListener('change', function () {   // hand it to another character: the entry moves to that character's list
        var i = r.e.arms.indexOf(a); if (i >= 0) r.e.arms.splice(i, 1); if (!r.e.arms.length) delete r.e.arms;
        var ne = D.entities.filter(function (x) { return x.id === cs.value; })[0]; if (ne) { if (!ne.arms) ne.arms = []; ne.arms.push(a); } redo();
      });
      var del = crossBtn('Remove', function () {
        var i = r.e.arms.indexOf(a);
        if (i >= 0) r.e.arms.splice(i, 1);
        if (!r.e.arms.length) delete r.e.arms;
        redo();
      });
      tbody.appendChild(h('tr', {}, [h('td', {}, [cs, spanPicker(a, redo)]), h('td', {}, [del])]));
    });
    tbl.appendChild(tbody); body.appendChild(tbl);
    if (!rows.length) body.appendChild(h('div', { 'class': 'muted', style: 'margin-top:6px', text: 'No owners yet.' }));
    if (APP) {
      var cs2 = h('select', { 'aria-label': 'Owner', style: 'width:100%' }), sp = newSpan(), ab = h('button', { 'class': 'btn small', type: 'button', text: 'Add' });
      copt(cs2);
      ab.addEventListener('click', function () {
        var ne = aliasRec('char', cs2.value);
        if (!ne) return;
        if (!ne.arms) ne.arms = [];
        ne.arms.push(sp.stretch({ w: id, m: '' }));
        redo();
      });
      spanAddForm(body, 'Add an owner', [cs2, sp.el, ab]);
    }
  }
  body.appendChild(h('div', { 'class': 'agroup', text: 'History and notes' }));
  bodyText(body, tb, info);
}
function dropRow(body, label, build) {   // a line that is a button with ▾; pressing it opens the list underneath
  var wrap = h('div', { 'class': 'hintline', style: 'margin-top:14px' }), b = h('button', { 'class': 'btn small', type: 'button', 'aria-expanded': 'false', text: label + ' ▾' }), box = h('div', { style: 'margin-top:6px' });
  box.hidden = true;
  build(box);
  b.addEventListener('click', function () {
    box.hidden = !box.hidden;
    b.textContent = label + (box.hidden ? ' ▾' : ' ▴');
    b.setAttribute('aria-expanded', String(!box.hidden));
  });
  wrap.appendChild(b); wrap.appendChild(box); body.appendChild(wrap);
}
