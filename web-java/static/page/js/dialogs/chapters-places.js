/* ---------- dialogs ---------- */
function closeBtn(dlg) {
  var b = h('button', { 'class': 'btn', type: 'button', text: 'Done' });
  b.addEventListener('click', function () { dlg.close(); });
  return b;
}
// a dialog made for one use (dropDlg removes it)
function tempDialog(id, label) {
  var d = document.createElement('dialog');
  d.id = id;
  d.setAttribute('aria-label', label);
  return d;
}
function dropDlg(d) { d.close(); d.remove(); }
// a dialog shell whose Close is in its footer, not its header
function footShell(d, title) {
  var sh = dlgShell(d, title), hb = d.querySelector('.dlg-h .btn');
  if (hb) hb.remove();
  sh.box = d.querySelector('.dlg');
  return sh;
}
function dlgShell(dlg, title) {
  var keep = dlg.querySelector('.dlg-b') ? dlg.querySelector('.dlg-b').scrollTop : 0;
  dlg.replaceChildren();
  var box = h('div', { 'class': 'dlg' }), body = h('div', { 'class': 'dlg-b' });
  box.appendChild(h('div', { 'class': 'dlg-h' }, [h('h2', { text: title }), closeBtn(dlg)])); box.appendChild(body); dlg.appendChild(box);
  return { body: body, restore: function () { body.scrollTop = keep; } };
}
function moveButtons(arr, i, again, move) {   // move(i, -1 | 1), when given, does the moving itself (chapters: the arc-safe moveChapter, review 2026-12-09 mac/web #6)
  var up = h('button', { 'class': 'btn small', type: 'button', text: '▲', 'aria-label': 'Move up' }), dn = h('button', { 'class': 'btn small', type: 'button', text: '▼', 'aria-label': 'Move down' });
  up.addEventListener('click', function () { if (move ? move(i, -1) : swap(arr, i, i - 1)) { if (!move) touch({ now: true }); again(); } });
  dn.addEventListener('click', function () { if (move ? move(i, 1) : swap(arr, i, i + 1)) { if (!move) touch({ now: true }); again(); } });
  return [up, dn];
}
function bulkAdd(label, placeholder, onAdd) {
  var ta = h('textarea', { rows: 3, placeholder: placeholder, 'aria-label': label }), b = h('button', { 'class': 'btn', type: 'button', text: 'Add them' });
  b.addEventListener('click', function () {
    var lines = ta.value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    if (lines.length) {
      onAdd(lines);
      ta.value = '';
    }
  });
  return [h('h4', { text: label }), ta, h('div', { 'class': 'addrow' }, [b])];
}
function fillMoments() {
  var dlg = $('#dlgMoments'), sh = dlgShell(dlg, 'Chapters (the columns)'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'Each chapter is a point in time: a column of the chart. Drag nothing: use the arrows to reorder.' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['#', 'Name', '', '', '']);
  var tbody = h('tbody');
  D.moments.forEach(function (m, i) {
    var tr = h('tr'), inp = h('input', { type: 'text', value: m.title, maxlength: 120, 'aria-label': 'Name of chapter ' + (i + 1) });
    inp.addEventListener('input', function () { m.title = inp.value; touch(); });
    var after = h('button', { 'class': 'btn small', type: 'button', text: '＋ after', title: 'Add an chapter right after this one' });
    after.addEventListener('click', function () {
      addMoment(i);
      fillMoments();
    });
    var del = removeBtn(function () { if (removeMoment(m.id)) fillMoments(); });
    tr.appendChild(h('td', { text: String(i + 1) }));
    tr.appendChild(h('td', {}, [inp]));
    tr.appendChild(h('td', { style: 'white-space:nowrap' }, moveButtons(D.moments, i, fillMoments, function (k, dir) { return moveChapter(D.moments[k].id, dir < 0 ? k - 1 : k + 2); })));   // (an arc it crosses into keeps its chapters, never dropped: review 2026-12-09 mac/web #6)
    tr.appendChild(h('td', {}, [after]));
    tr.appendChild(h('td', {}, [del]));
    tbody.appendChild(tr);
  });
  tb.appendChild(tbody); body.appendChild(tb);
  var add = h('button', { 'class': 'btn', type: 'button', text: '＋ Add an chapter at the end' });
  add.addEventListener('click', function () {
    addMoment();
    fillMoments();
  });
  body.appendChild(h('div', { 'class': 'addrow' }, [add]));
  bulkAdd('Add several at once (one name per line)', 'Prologue\nThe journey begins\n…', function (lines) {
    lines.forEach(function (l) { D.moments.push({ id: newId('m'), title: l.slice(0, 120) }); });
    touch({ now: true });
    fillMoments();
  }).forEach(function (n) { body.appendChild(n); });
  sh.restore();
}
function openMoments() { fillMoments(); showDlg('#dlgMoments'); }
function groupSelect(kind, current, onChange, noneLabel) {
  var sel = h('select', { 'aria-label': 'Group' });
  if (kind !== 'char') sel.appendChild(h('option', { value: '', text: noneLabel || '(no group)' }));
  GROUPS.filter(function (g) { return g.kind === kind; }).forEach(function (g) { sel.appendChild(h('option', { value: g.id, text: g.label })); });
  sel.value = current || ''; sel.addEventListener('change', function () { onChange(sel.value); }); return sel;
}
function fillPlaces() {
  var dlg = $('#dlgPlaces'), sh = dlgShell(dlg, 'Locations (the rows)'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'The order here is the order of the rows, top to bottom (you can also drag a location by its name on the chart). Groups (Groups…) give locations an icon and a colour.' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Name', 'Group', '', 'Used', '']);
  var tbody = h('tbody');
  D.places.forEach(function (p, i) {
    var tr = h('tr'), inp = h('input', { type: 'text', value: p.name, maxlength: 80, 'aria-label': 'Name of the location' });
    inp.addEventListener('change', function () {
      var v = inp.value.trim(); if (!v) { inp.value = p.name; return; }
      if (D.places.some(function (x) { return x !== p && x.name.toLowerCase() === v.toLowerCase(); })) {
        alert('There is already a location called “' + v + '”.');
        inp.value = p.name;
        return;
      }
      var oldP = p.name; p.name = v; touch({ now: true }); setTimeout(function () { offerOldName('place', p.id, oldP); }, 250);
    });
    var used = D.keys.filter(function (k) { return k.p === p.id; }).length + D.wkeys.filter(function (k) { return k.p === p.id; }).length;
    var del = removeBtn(function () { if (removePlace(p.id)) fillPlaces(); });
    var gs = groupSelect('place', p.group, function (v) { p.group = v; touch({ now: true }); });
    tr.appendChild(h('td', {}, [inp]));
    tr.appendChild(h('td', {}, [gs]));
    tr.appendChild(h('td', { style: 'white-space:nowrap' }, moveButtons(D.places, i, fillPlaces)));
    tr.appendChild(h('td', { 'class': 'muted', text: used ? String(used) : '' }));
    tr.appendChild(h('td', {}, [del]));
    tbody.appendChild(tr);
  });
  tb.appendChild(tbody); body.appendChild(tb);
  var nn = h('input', { type: 'text', placeholder: 'New location', maxlength: 80, 'aria-label': 'New location' }), nb = h('button', { 'class': 'btn', type: 'button', text: 'Add' });
  addRow(nn, nb, function () { if (addPlace(nn.value)) fillPlaces(); });
  body.appendChild(h('div', { 'class': 'addrow' }, [nn, nb]));
  bulkAdd('Add several at once (one name per line)', 'The castle\nThe harbour\n…', function (lines) {
    lines.forEach(function (l) {
      if (l.length <= 80 && !D.places.some(function (p) { return p.name.toLowerCase() === l.toLowerCase(); })) D.places.push({ id: newId('p'), name: l, group: '' });
    });
    touch({ now: true });
    fillPlaces();
  }).forEach(function (n) { body.appendChild(n); });
  sh.restore();
}
function openPlaces() { fillPlaces(); showDlg('#dlgPlaces'); }
