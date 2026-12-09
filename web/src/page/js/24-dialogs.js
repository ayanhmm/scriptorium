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
function fillChars() {
  var dlg = $('#dlgChars'), sh = dlgShell(dlg, 'Characters'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'The main name is what the Cast list shows. “Names…” lets a character be called something else on the chart from an chapter onwards. Groups (colour and icon) are edited under Groups…' }));
  body.appendChild(h('h4', { text: 'Add a character' }));
  var nn = h('input', { type: 'text', placeholder: 'Name', maxlength: 60 }), ng = groupSelect('char', FIRSTC, function () {}), nr = h('input', { type: 'text', placeholder: 'Role (optional)', maxlength: 120 }), nb = h('button', { 'class': 'btn', type: 'button', text: 'Add' });
  nb.addEventListener('click', function () {
    var id = addEntity(nn.value, ng.value);
    if (id) {
      if (nr.value.trim()) D.entities.filter(function (e) { return e.id === id; })[0].role = nr.value.trim();
      touch({ now: true });
      fillChars();
    }
  });
  body.appendChild(h('div', { 'class': 'addrow' }, [nn, ng, nr, nb]));
  body.appendChild(h('h4', { text: 'Everyone (' + D.entities.length + ')' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Main name', 'Group', 'Role', 'On the chart', 'Positions', '']);
  var tbody = h('tbody');
  D.entities.slice().sort(function (a, b) {
    return CGROUPS.findIndex(function (g) { return g.id === a.group; }) - CGROUPS.findIndex(function (g) { return g.id === b.group; });
  }).forEach(function (e) {
    var tr = h('tr'), n = (KEYS_C.get(e.id) || []).length;
    var name = h('input', { type: 'text', value: e.name, maxlength: 60 });
    name.addEventListener('change', function () {
      if (renameEntity(e.id, name.value, function () { fillChars(); })) fillChars();
      else name.value = e.name;
    });
    var grp = groupSelect('char', e.group, function (v) { e.group = v; touch({ now: true }); fillChars(); });
    var role = h('input', { type: 'text', value: e.role || '', maxlength: 120 });
    role.addEventListener('change', function () {
      e.role = role.value;
      touch();
    });
    var na = (e.aliases || []).length, al = h('button', { 'class': 'btn small', type: 'button', text: na ? 'Names… (' + na + ')' : 'Names…' });
    al.addEventListener('click', function () { openAlias(e.id); });
    var del = removeBtn(function () { if (removeEntity(e.id)) fillChars(); });
    tr.appendChild(h('td', {}, [name]));
    tr.appendChild(h('td', {}, [grp]));
    tr.appendChild(h('td', {}, [role]));
    tr.appendChild(h('td', {}, [al]));
    tr.appendChild(h('td', { 'class': 'muted', text: n ? String(n) : '' }));
    tr.appendChild(h('td', {}, [del]));
    tbody.appendChild(tr);
  });
  tb.appendChild(tbody); body.appendChild(tb); sh.restore();
}
function openChars() { fillChars(); showDlg('#dlgChars'); }
function openAlias(id) { fillAlias(id); showDlg('#dlgAlias'); }
function aliasSpanText(a) {
  var f = CIDX[a.m], to = a.to !== undefined && CIDX[a.to] !== undefined && CIDX[a.to] >= f ? CIDX[a.to] : null;
  return f === undefined ? 'any time' : (to === null ? 'chapter ' + (f + 1) + ' onwards' : (to === f ? 'chapter ' + (f + 1) : 'chapters ' + (f + 1) + '–' + (to + 1)));
}
function fillAlias(id) {
  var rec = D.entities.filter(function (x) { return x.id === id; })[0]; if (!rec) return;
  var dlg = $('#dlgAlias'), sh = dlgShell(dlg, 'Chart names of ' + rec.id), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'The main name (“' + rec.id + '”) is what the Cast list shows and what the app uses everywhere. On the chart the name can be different for a stretch of chapters: choose the first and last chapter (or “to the end”). Outside every stretch the main name is shown. If two stretches overlap, the one that starts later wins.' }));
  var al = rec.aliases = rec.aliases || [], order = function (a) { return CIDX[a.m] === undefined ? 1e9 : CIDX[a.m]; };
  al.sort(function (x, y) { return order(x) - order(y); });
  var epOpt = function (sel, from, allowEnd, cur) {
    sel.replaceChildren(); if (allowEnd) sel.appendChild(h('option', { value: '', text: 'to the end of the story' }));
    D.moments.forEach(function (m, i) { if (from !== null && i < from) return; sel.appendChild(h('option', { value: m.id, text: chapTitle(i, m) })); });
    sel.value = cur || ''; if (sel.value !== (cur || '')) sel.selectedIndex = 0;
  };
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['From chapter', 'To chapter', 'Shown as', '']);
  var tbody = h('tbody');
  tbody.appendChild(h('tr', {}, [h('td', { 'class': 'muted', text: 'any other time' }), h('td'), h('td', { 'class': 'muted', text: rec.id + ' (main name)' }), h('td')]));
  al.forEach(function (a, i) {
    if (!a.m) {
      var nmx = h('input', { type: 'text', value: a.name, maxlength: 60, 'aria-label': 'Alias' });
      nmx.addEventListener('change', function () {
        var v = nmx.value.trim();
        if (!v) {
          nmx.value = a.name;
          return;
        } a.name = v;
        touch({ now: true });
      });
      var delx = removeBtn(function () { al.splice(i, 1); if (!al.length) delete rec.aliases; touch({ now: true }); fillAlias(id); fillChars(); });
      tbody.appendChild(h('tr', {}, [h('td', { colspan: '2', 'class': 'muted', text: 'any time (just another name, not shown on the chart)' }), h('td', {}, [nmx]), h('td', {}, [delx])]));
      return;
    }
    var fs = h('select', { 'aria-label': 'From chapter' }), ts = h('select', { 'aria-label': 'To chapter' }), nm = h('input', { type: 'text', value: a.name, maxlength: 60, 'aria-label': 'Name shown on the chart' });
    epOpt(fs, null, false, a.m); epOpt(ts, CIDX[a.m], true, a.to);
    fs.addEventListener('change', function () { a.m = fs.value; if (a.to && CIDX[a.to] < CIDX[a.m]) delete a.to; touch({ now: true }); fillAlias(id); });
    ts.addEventListener('change', function () { if (ts.value) a.to = ts.value; else delete a.to; touch({ now: true }); fillAlias(id); });
    nm.addEventListener('change', function () { var v = nm.value.trim(); if (!v) { nm.value = a.name; return; } a.name = v; touch({ now: true }); });
    var del = removeBtn(function () { al.splice(i, 1); if (!al.length) delete rec.aliases; touch({ now: true }); fillAlias(id); fillChars(); });
    tbody.appendChild(h('tr', {}, [h('td', {}, [fs]), h('td', {}, [ts]), h('td', {}, [nm]), h('td', {}, [del])]));
  });
  tb.appendChild(tbody); body.appendChild(tb);
  if (!D.moments.length) body.appendChild(h('p', { 'class': 'muted', text: 'Add chapters first, then a name can apply to a stretch of them.' }));
  else {
    body.appendChild(h('h4', { text: 'Add a chart name' }));
    var fs2 = h('select', { 'aria-label': 'From chapter' }), ts2 = h('select', { 'aria-label': 'To chapter' }), nn = h('input', { type: 'text', placeholder: 'Name for that stretch', maxlength: 60 }), ab = h('button', { 'class': 'btn', type: 'button', text: 'Add' });
    epOpt(fs2, null, false, D.moments[0].id); epOpt(ts2, 0, true, '');
    fs2.addEventListener('change', function () { epOpt(ts2, CIDX[fs2.value], true, ''); });
    addRow(nn, ab, function () {
      var v = nn.value.trim();
      if (!v) {
        nn.focus();
        return;
      } if (!rec.aliases) rec.aliases = [];
      var o = { m: fs2.value, name: v };
      if (ts2.value) o.to = ts2.value;
      rec.aliases.push(o);
      touch({ now: true });
      fillAlias(id);
      fillChars();
    });
    body.appendChild(h('div', { 'class': 'addrow' }, [fs2, ts2, nn, ab]));
  }
  sh.restore();
}
function fillWeapons() {
  var dlg = $('#dlgWeap'), sh = dlgShell(dlg, 'Belongings'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'A belonging is a dashed line on the chart. Place it like a character: where it was, or who held it. A belonging group (Groups…) gives it an icon and a colour.' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Name', 'Group', 'Note', 'Positions', '']);
  var tbody = h('tbody');
  D.weapons.forEach(function (w) {
    var tr = h('tr'), n = (KEYS_W.get(w.id) || []).length;
    var name = h('input', { type: 'text', value: w.id, maxlength: 80, 'aria-label': 'Belonging name' });
    name.addEventListener('change', function () { if (renameWeapon(w.id, name.value, function () { fillWeapons(); })) fillWeapons(); else name.value = w.id; });
    var gs = groupSelect('weapon', w.group, function (v) { w.group = v; touch({ now: true }); });
    var note = h('input', { type: 'text', value: w.note || '', maxlength: 600, 'aria-label': 'Note' });
    note.addEventListener('input', function () {
      w.note = note.value;
      touch();
    });
    var del = removeBtn(function () {
      if (confirm('Remove “' + w.id + '”' + (n ? ' and its ' + n + ' position' + (n > 1 ? 's' : '') : '') + '? (Undo brings it back.)')) {
        removeWeapon(w.id);
        fillWeapons();
      }
    });
    tr.appendChild(h('td', {}, [name]));
    tr.appendChild(h('td', {}, [gs]));
    tr.appendChild(h('td', {}, [note]));
    tr.appendChild(h('td', { 'class': 'muted', text: n ? String(n) : '' }));
    tr.appendChild(h('td', {}, [del]));
    tbody.appendChild(tr);
  });
  tb.appendChild(tbody); body.appendChild(tb);
  var nn = h('input', { type: 'text', placeholder: 'New belonging', maxlength: 80, 'aria-label': 'New belonging' }), nb = h('button', { 'class': 'btn', type: 'button', text: 'Add' });
  addRow(nn, nb, function () {
    var nm = nn.value.trim(); if (!nm) return;
    if (reservedName(nm)) { alert(reservedSay(nm)); return; }
    if (nameTaken(nm)) {
      alert('That name is already used.');
      return;
    }
    D.weapons.push({ id: nm, note: '', group: '' }); touch({ now: true }); fillWeapons();
  });
  body.appendChild(h('div', { 'class': 'addrow' }, [nn, nb])); sh.restore();
}
function openWeapons() { fillWeapons(); showDlg('#dlgWeap'); }
function openGroups() { fillGroups(); showDlg('#dlgGroups'); }
function membersCount(g) {
  return g.kind === 'char' ? D.entities.filter(function (e) { return e.group === g.id; }).length : g.kind === 'weapon' ? D.weapons.filter(function (w) { return w.group === g.id; }).length : D.places.filter(function (p) { return p.group === g.id; }).length;
}
var GR_OPEN = {};   // which sections of the Groups dialog are open
function fillGroups() {
  var dlg = $('#dlgGroups'), sh = dlgShell(dlg, 'Groups'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'Groups give characters, belongings and locations a colour and an icon, and keep the Cast list tidy. Rename them, pick their icon from the catalogue and their colour, add your own. Everything is saved in your timeline file.' }));
  [['char', 'Character groups', 'circle', 'Characters get a shade of the group colour each.'], ['weapon', 'Belonging groups', 'diamond', 'Belongings take the group colour and icon (still dashed lines).'], ['place', 'Location groups', 'square', 'Locations show the group icon and a colour stripe beside their name.']].forEach(function (spec) {
    var kind = spec[0], nGroups = D.groups.filter(function (x) { return x.kind === kind; }).length, det = h('details', { 'class': 'gsec' }, [h('summary', { text: spec[1] + ' · ' + nGroups })]);
    if (GR_OPEN[kind]) det.open = true;
    det.addEventListener('toggle', function () { GR_OPEN[kind] = det.open; });
    body.appendChild(det);
    det.appendChild(h('div', { 'class': 'muted', style: 'font-size:12px;margin:6px 0 4px', text: spec[3] }));
    var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Icon', 'Colour', 'Name', 'Members', '', '']);
    var tbody = h('tbody'), mine = D.groups.filter(function (g) { return g.kind === kind; });
    mine.forEach(function (g) {
      var ib = h('button', { 'class': 'iconbtn', type: 'button', title: 'Choose an icon', 'aria-label': 'Choose an icon for ' + g.label }, [keyIcon(g.icon, gcolor(g), 20)]);
      ib.addEventListener('click', function () { openIconPop(g, ib); });
      var cb = h('button', { 'class': 'colbtn', type: 'button', title: 'Choose a colour', 'aria-label': 'Choose a colour for ' + g.label }, [h('span', { style: 'background:' + gcolor(g) })]);
      cb.addEventListener('click', function () { openGroupColor(g, cb); });
      var nm = h('input', { type: 'text', value: g.label, maxlength: 40, 'aria-label': 'Group name' });
      nm.addEventListener('change', function () {
        var v = nm.value.trim();
        if (v) {
          g.label = v;
          touch({ now: true });
        } else nm.value = g.label;
      });
      var up = h('button', { 'class': 'btn small', type: 'button', text: '▲', 'aria-label': 'Move up' }), dn = h('button', { 'class': 'btn small', type: 'button', text: '▼', 'aria-label': 'Move down' });
      var shift = function (dir) {
        var i = D.groups.indexOf(g), j = i + dir;
        while (j >= 0 && j < D.groups.length && D.groups[j].kind !== kind) j += dir;
        if (j >= 0 && j < D.groups.length) {
          swap(D.groups, i, j);
          touch({ now: true });
          fillGroups();
        }
      };
      up.addEventListener('click', function () { shift(-1); }); dn.addEventListener('click', function () { shift(1); });
      var del = removeBtn();
      del.addEventListener('click', function () {
        if (kind === 'char' && mine.length < 2) { alert('Keep at least one character group.'); return; }
        var n = membersCount(g);
        if (!confirm('Remove the group “' + g.label + '”?' + (n ? ' Its ' + n + (kind === 'char' ? ' characters move to the first remaining group.' : kind === 'weapon' ? ' belongings become ungrouped.' : ' locations become ungrouped.') : '') + ' (Undo brings it back.)')) return;
        var fallback = kind === 'char' ? (mine.filter(function (x) { return x !== g; })[0] || {}).id : '';
        (kind === 'char' ? D.entities : kind === 'weapon' ? D.weapons : D.places).forEach(function (x) { if (x.group === g.id) x.group = fallback; });
        D.groups = D.groups.filter(function (x) { return x !== g; }); S.hidden.delete(g.id); touch({ now: true }); fillGroups();
      });
      tbody.appendChild(h('tr', {}, [h('td', {}, [ib]), h('td', {}, [cb]), h('td', {}, [nm]), h('td', { 'class': 'muted', text: String(membersCount(g)) }), h('td', { style: 'white-space:nowrap' }, [up, dn]), h('td', {}, [del])]));
    });
    tb.appendChild(tbody); det.appendChild(tb);
    var add = h('button', { 'class': 'btn', type: 'button', text: '＋ New ' + (kind === 'char' ? 'character' : kind) + ' group' });
    add.addEventListener('click', function () {
      D.groups.push({ id: newId('g'), label: 'New group', kind: kind, slot: kind === 'weapon' ? 0 : ((mine.length % 8) + 1), color: '', icon: spec[2] });
      touch({ now: true });
      fillGroups();
    });
    det.appendChild(h('div', { 'class': 'addrow' }, [add]));
  });
  sh.restore();
}

