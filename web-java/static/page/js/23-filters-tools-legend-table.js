/* ---------- filters, editing tools, legend, table ---------- */
function buildFilters() {   // the panel at the top: names in side-by-side columns, a ✓ beside the ones that are on
  var f = $('#filters'); f.replaceChildren(); var rows = null;
  var pht = document.querySelector('#pFilters .ph .t');
  if (pht) pht.textContent = 'Filters' + (FOCUS ? ' · focused on chapter ' + (D.moments.findIndex(function (m) { return m.id === FOCUS.mid; }) + 1) : '');
  var fbar = h('div', { 'class': 'fbar' }), heads = [];   // the dropdowns sit side by side on one line; the one you open shows its list underneath
  f.appendChild(fbar);
  var col = function (key, title, tip) {
    var open = !!UI.fsec[key], hd = h('button', { 'class': 'fhead' + (open ? ' open' : ''), type: 'button', 'aria-expanded': open ? 'true' : 'false', title: tip || title }, [h('span', { 'class': 'chev', text: '▾' }), h('span', { text: title })]);
    rows = h('div', { 'class': 'frows' });
    var bd = h('div', { 'class': 'fbody' + (open ? ' open' : '') }, [rows]);
    fbar.appendChild(hd);
    f.appendChild(bd);
    heads.push({ key: key, hd: hd, bd: bd });
    hd.addEventListener('click', function () {
      var was = !!UI.fsec[key]; Object.keys(UI.fsec).forEach(function (k) { UI.fsec[k] = false; }); UI.fsec[key] = !was;   // one at a time
      heads.forEach(function (x) {
        var on = !!UI.fsec[x.key];
        x.hd.classList.toggle('open', on);
        x.hd.setAttribute('aria-expanded', on ? 'true' : 'false');
        x.bd.classList.toggle('open', on);
      });
      persistPrefs();
    });
  };
  var row = function (label, n, on, title, fn, pen) {
    var b = h('div', { 'class': 'frow' + (on ? ' on' : ''), role: 'menuitemcheckbox', 'aria-checked': on ? 'true' : 'false', tabindex: '0', title: title });
    b.appendChild(h('span', { 'class': 'tick', text: on ? '✓' : '' }));
    b.appendChild(h('span', { 'class': 'lb', text: label }));
    if (n !== null) b.appendChild(h('span', { 'class': 'n', text: String(n) }));
    if (pen) {
      var pb = h('button', { 'class': 'pen', type: 'button', title: 'Edit this filter', 'aria-label': 'Edit filter ' + label, text: '✎' });
      pb.addEventListener('click', function (ev) {
        ev.stopPropagation();
        pen();
      });
      b.appendChild(pb);
    }
    b.addEventListener('click', fn);
    b.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        fn();
      }
    });
    rows.appendChild(b);
    return b;
  };
  var act = function (label, glyph, title, fn) {
    var r = h('div', { 'class': 'frow act', role: 'menuitem', tabindex: '0', title: title }, [h('span', { 'class': 'tick', text: glyph }), h('span', { 'class': 'lb', text: label })]);
    r.addEventListener('click', fn);
    r.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') fn(); });
    rows.appendChild(r);
  };
  var groupIds = function (id) {
    return (id === '_w' ? Array.from(WEP.values()).filter(function (w) { return !w.group; }) : (GBY[id] && GBY[id].kind === 'weapon') ? Array.from(WEP.values()).filter(function (w) { return w.group === id; }) : Array.from(ENT.values()).filter(function (e) { return e.group === id; })).map(function (e) { return e.id; });
  };
  var groupOn = function (id) {
    if (!FILTERSET) return !S.hidden.has(id);
    var m = groupIds(id);
    return !S.hidden.has(id) && m.length > 0 && m.every(function (i) { return FILTERSET.has(i) || S.extra.has(i); });
  };
  var toggleGroup = function (id) {
    return function () {
      if (FILTERSET) {   // next to a filter, a group row adds or removes the whole group
        var m = groupIds(id), allIn = m.every(function (i) { return FILTERSET.has(i) || S.extra.has(i); });
        if (allIn) m.forEach(function (i) { if (!FILTERSET.has(i)) S.extra.delete(i); });
        else {
          m.forEach(function (i) {
            S.extra.add(i);
            S.hiddenEnt.delete(i);
          });
          S.hidden.delete(id);
        }
      // switching a group back on: nobody in it needs a separate add any more
      } else if (S.hidden.has(id)) {
        S.hidden.delete(id);
        groupIds(id).forEach(function (i) { S.extra.delete(i); });
      } else S.hidden.add(id);
      persistPrefs(); derive(); renderAll();
    };
  };
  col('show', 'Show or hide');
  CGROUPS.forEach(function (g) {
    var n = Array.from(ENT.values()).filter(function (e) { return e.group === g.id; }).length; if (!n) return;
    row(g.label, n, groupOn(g.id), FILTERSET ? 'Add or remove all of ' + g.label + ' next to your filter' : 'Show or hide ' + g.label, toggleGroup(g.id));
  });
  var wcount = function (gid) { return D.weapons.filter(function (w) { return (w.group || '') === gid; }).length; };
  WGROUPS.forEach(function (g) {
    var n = wcount(g.id);
    if (!n) return;
    row(g.label, n, groupOn(g.id), FILTERSET ? 'Add or remove all of ' + g.label + ' next to your filter' : 'Show or hide ' + g.label, toggleGroup(g.id));
  });
  if (wcount('')) row(WGROUPS.length ? 'Belongings (no group)' : 'Belongings', wcount(''), groupOn('_w'), FILTERSET ? 'Add or remove these belongings next to your filter' : 'Show or hide these belongings', toggleGroup('_w'));
  col('custom', 'Custom filters', 'Custom filters: named sets of characters (add or remove, click again to undo)');
  (D.filters || []).forEach(function (fl) {
    row(fl.name, fl.members.length, S.filterOn.has(fl.id), 'Show only the ' + fl.members.length + ' in “' + fl.name + '” (click again to stop)',
      function () {
        if (S.filterOn.has(fl.id)) S.filterOn.delete(fl.id);
        else S.filterOn.add(fl.id);
        if (!S.filterOn.size) S.extra.clear();
        persistPrefs();
        derive();
        renderAll();
      }, function () { openFilter(fl.id); });
  });
  if (FILTERSET && S.extra.size) act('Clear the ' + S.extra.size + ' you added', '', 'Take the characters you added next to the filter out of the view again', function () {
    S.extra.clear();
    persistPrefs();
    derive();
    renderAll();
  });
  act('New filter', '＋', 'Make a named set of characters and belongings', function () {
    var fl = { id: newId('f'), name: 'New filter', members: [] };
    D.filters.push(fl);
    touch({ now: true });
    openFilter(fl.id);
  });
  if (D.plotlines.length && ADDONS.storylines) {   // (storyline filters are the storylines add-on's)
    col('story', 'Storylines', 'Storylines: show only these chapters / scenes');
    D.plotlines.forEach(function (pl) {
      var n = plotlineUses(pl.id);
      var r = row(pl.name, n, S.plotOn.has(pl.id), 'Show only the chapters and scenes on “' + pl.name + '” (click again to undo; several can be on together)' + (pl.desc ? '\n' + pl.desc : ''), function () {
        if (S.plotOn.has(pl.id)) S.plotOn.delete(pl.id);
        else S.plotOn.add(pl.id);
        persistPrefs();
        derive();
        renderAll();
      });
      r.style.borderLeft = '3px solid ' + pl.color;
    });
  }
  col('chart', 'Chart');
  var fsel = h('select', { 'aria-label': 'Focus on a chapter', title: 'Show only what appears in one chapter (its Appearances list), and put the locations that go with it on top' });
  fsel.appendChild(h('option', { value: '', text: 'Chapter focus: off' })); fsel.appendChild(h('option', { value: '@open', text: 'Focus: the open chapter' }));
  D.moments.forEach(function (m, i) { fsel.appendChild(h('option', { value: m.id, text: 'Focus: ' + chapTitle(i, m) })); });
  fsel.value = S.chapFocus || ''; if (fsel.value !== (S.chapFocus || '')) { S.chapFocus = ''; fsel.value = ''; }
  fsel.addEventListener('change', function () { S.chapFocus = fsel.value; S.lastFocus = null; persistPrefs(); derive(); renderAll(); });
  rows.appendChild(fsel);
  if (FOCUS && !FOCUS.set.size) rows.appendChild(h('div', { 'class': 'muted', style: 'font-size:10px;padding:0 4px', text: 'Nobody is listed in this chapter’s Appearances yet.' }));
  row('Names on the chart', null, S.names, 'Write the names of the lines on the chart', function () {
    S.names = !S.names;
    persistPrefs();
    render();
    buildFilters();
  });
  act('Show everyone', '', 'Switch every group and filter back on', function () {
    S.extra.clear();
    S.hidden.clear();
    S.hiddenEnt.clear();
    S.blackEnt.clear();
    S.filterOn.clear();
    S.plotOn.clear();
    persistPrefs();
    derive();
    renderAll();
  });
  act('Stop following', '', 'Let go of the lines you are following', function () { S.follow.clear(); render(); buildCast(); });
}
function showDlg(sel) { var d = $(sel); if (!d.open) d.showModal(); return d; }   // a dialog of the page, shown (once)
function openFilter(id) { fillFilter(id); showDlg('#dlgFilter'); }
function fillFilter(id) {
  var fl = (D.filters || []).filter(function (x) { return x.id === id; })[0]; if (!fl) return;
  var dlg = $('#dlgFilter'), sh = dlgShell(dlg, 'Custom filter'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'A filter is a named set of characters and belongings. Switch it on in the Filters panel to show only them (switch on several to show all of them together).' }));
  var nm = h('input', { type: 'text', value: fl.name, maxlength: 40, 'aria-label': 'Filter name', style: 'width:100%' });
  nm.addEventListener('input', function () {
    fl.name = nm.value.trim() || fl.name;
    touch();
  });
  body.appendChild(nm);
  var sr = h('input', { type: 'search', placeholder: 'Find someone…', 'aria-label': 'Find someone', style: 'width:100%;margin-top:8px' }); body.appendChild(sr);
  var list = h('div', { 'class': 'flist' }); body.appendChild(list);
  var members = new Set(fl.members);
  function paint() {
    list.replaceChildren(); var q0 = sr.value.trim().toLowerCase();
    var add = function (title, items) {
      items = items.filter(function (e) { return !q0 || e.name.toLowerCase().indexOf(q0) >= 0; }); if (!items.length) return;
      var all = h('button', { 'class': 'btn small', type: 'button', text: 'all' }), none = h('button', { 'class': 'btn small', type: 'button', text: 'none' });
      all.addEventListener('click', function () {
        items.forEach(function (e) { members.add(e.id); });
        commit();
      });
      none.addEventListener('click', function () {
        items.forEach(function (e) { members.delete(e.id); });
        commit();
      });
      list.appendChild(h('div', { 'class': 'ghead' }, [title, h('span', { 'class': 'cnt' }, [all, ' ', none])]));
      items.forEach(function (e) {
        var cb = h('input', { type: 'checkbox', checked: members.has(e.id) });
        cb.addEventListener('change', function () {
          if (cb.checked) members.add(e.id);
          else members.delete(e.id);
          commit(false);
        });
        list.appendChild(h('label', {}, [cb, iconFor(e, 13), e.name]));
      });
    };
    CGROUPS.forEach(function (g) { add(g.label, Array.from(ENT.values()).filter(function (e) { return e.group === g.id; })); });
    add('Belongings', Array.from(WEP.values()));
  }
  function commit(repaint) { fl.members = Array.from(members); touch(); if (repaint !== false) paint(); }
  sr.addEventListener('input', paint); paint();
  var del = h('button', { 'class': 'btn danger', type: 'button', text: 'Delete this filter' });
  del.addEventListener('click', function () {
    if (!confirm('Delete the filter “' + fl.name + '”? (Undo brings it back.)')) return;
    D.filters = D.filters.filter(function (x) { return x.id !== id; });
    S.filterOn.delete(id);
    persistPrefs();
    touch({ now: true });
    dlg.close();
  });
  body.appendChild(h('div', { 'class': 'addrow' }, [del])); sh.restore();
}
function buildEditBar() {
  var bar = $('#editbar'); bar.replaceChildren();
  bar.appendChild(h('strong', { 'class': 'hhead', text: '✎ Editing' })); bar.appendChild(h('span', { 'class': 'hint', text: hintText() }));
}
function buildCaption(cap) {   // the legend and help text, written into the box of the Legend and help dialog
  cap.replaceChildren();
  var line = function (icon, text) { cap.appendChild(h('div', { style: 'display:flex;align-items:center;gap:8px;margin:2px 0;color:var(--text-secondary)' }, [icon, text])); };
  var s1 = sv('svg', { width: 28, height: 10 });
  sv('line', { x1: 1, x2: 27, y1: 5, y2: 5, stroke: 'var(--text-secondary)', 'stroke-width': 2, 'stroke-linecap': 'round' }, s1);
  var s2 = sv('svg', { width: 28, height: 12 }); sv('line', { x1: 1, x2: 27, y1: 6, y2: 6, 'class': 'ln w' }, s2); marker('diamond', 14, 6, 3.4, s2, 'mk w');
  line(s1, 'a character: level while they stay put, slanting straight to the next location when they move');
  line(s2, 'a belonging, dashed, in its group’s colour and icon; it follows whoever holds it');
  line(document.createTextNode(''), 'Click a line or a name to select it, then ⌘B blacks it out (or brings its colour back) and ⌘V hides it (or shows it again). Each character is a different shade of the group’s colour; click the colour next to a name to choose your own. The box beside a name cycles shown, shown blacked out, hidden. People in the same location at the same time share one line and one round mark split in their colours. A small mark shows where a position was set by hand. A short bar ends a line where someone is marked gone. Rows are locations, columns are chapters in the order you list them.');
  line(document.createTextNode(''), 'Drag a location by its name (left edge) to move its row. With Edit on: drag a mark to move that position, drag a name from the Cast list onto the chart to place it, ⌥-click a solid mark to remove it. Double-click a shared mark to pull the people apart while the pointer stays on it. To edit: turn on Edit, pick someone in the Cast list (or click their line), then click the chart. ⌘\\ hides every panel; ⌘+ and ⌘− zoom the chart; Fit shows it all.');
  var head = function (t) { cap.appendChild(h('div', { style: 'margin:12px 0 2px;font-weight:600;color:var(--text-primary)', text: t })); };
  head('Working together, and with AI');
  [['Who else is here', 'Faces in the top bar show who else has this story open and when they last saved (click them for more). A dot over a chapter means someone else is changing it; the details panel warns when someone is changing the entry you have open.'],
   ['Saving and merging', 'Saves take turns and every saved version is kept. If someone else saved the same text, the merge window shows yours, the result and theirs side by side: take each line from either side, keep both, or edit the result.'],
   ['History and compare', 'History… (in the details panel) lists who saved each version. Compare puts any earlier version, or another one, next to the text now; a scene\u2019s Snapshots ▾ ▸ Compare does the same for a snapshot. Take back just the lines you want.'],
   ['Review before saving', 'Click “Unsaved changes ▸” at the top, or File ▸ Review Unsaved Changes…, to see every change, text line by line, and undo any one line.'],
   ['AI assistants', 'The For AI agents tab of this window is a guide for an AI assistant: to import a story written elsewhere word for word, or to build characters, locations, positions, relationships and storylines from what you wrote. It never changes your story: it asks you about anything unclear and leaves its work in agent-suggestions/<this story\u2019s folder>/.'],
   ['Import Agent Suggestions…', 'In the File menu: every change the assistant suggests for this story, grouped and ticked (removals and changes to your own words are not), texts line by line with Choose lines…. Apply keeps only what you ticked, as one unsaved change.']
  ].forEach(function (x) { cap.appendChild(h('div', { style: 'margin:3px 0;color:var(--text-secondary)' }, [h('b', { text: x[0] + ': ' }), document.createTextNode(x[1])])); });
}
function colItems(kind) {
  if (kind === 'char') return D.entities.map(function (e) { var en = ENT.get(e.id); return { id: e.id, name: e.id, sub: en ? GBY[en.group].label : '' }; });
  if (kind === 'weapon') return D.weapons.map(function (w) {
    var wg = w.group && GBY[w.group] ? GBY[w.group].label : '';
    return { id: w.id, name: w.id, sub: wg || 'Belonging' };
  });
  if (kind === 'place') return D.places.map(function (p) { return { id: p.id, name: p.name, sub: p.group && GBY[p.group] ? GBY[p.group].label : 'Location' }; });
  return D.moments.map(function (m, i) { return { id: m.id, name: chapTitle(i, m), sub: 'Chapter' }; });
}
function colValue(kind, id, col, raw) {
  if (col.type === 'appearances') return appearsText(kind, id);
  if (col.type === 'foreshadow') return kind === 'episode' ? foreshadowText(id) : '';
  if (col.type === 'owners') {
    var ol = [];
    D.entities.forEach(function (e) {
      (e.arms || []).forEach(function (a) { if (kind === 'weapon' && a.w === id) ol.push(e.id + ' (' + aliasSpanText(a) + ')'); });
    });
    var ot = D.details && D.details[kind + ':' + id] ? stripLinks(D.details[kind + ':' + id].text[col.id]) : '';
    return (ol.join('\n') + (ol.length && ot ? '\n\n' : '') + ot).trim();
  }
  if (col.type === 'weapons') {
    var wr = aliasRec(kind, id), wl = wr && wr.arms ? wr.arms.map(function (a) { return a.w + ' (' + aliasSpanText(a) + ')'; }).join('\n') : '', wt = D.details && D.details[kind + ':' + id] ? stripLinks(D.details[kind + ':' + id].text[col.id]) : '';
    return (wl + (wl && wt ? '\n\n' : '') + wt).trim();
  }
  if (col.type === 'aliases') {
    var ar = aliasRec(kind, id);
    return ar && ar.aliases ? ar.aliases.map(function (a) { return a.name + ' (' + aliasSpanText(a) + ')'; }).join('\n') : '';
  }
  var en = D.details && D.details[kind + ':' + id]; if (!en) return '';
  if (col.type === 'text') return raw ? String(en.text[col.id] || '') : stripLinks(en.text[col.id]);
  if (col.type === 'plot') return ((en.scenes && en.scenes[col.id]) || []).map(function (s) { return (s.title ? s.title + ': ' : '') + (raw ? s.text : stripLinks(s.text)); }).join('\n\n').trim();
  if (col.type === 'notes') return (en.notes || []).map(function (n, i) {
    return (n.text.trim() || n.title) ? (i + 1) + '. ' + (n.title ? n.title + ' — ' : '') + (raw ? n.text : stripLinks(n.text)) + ((n.comments || []).length ? '  💬 ' + n.comments.map(function (c) { return c.text; }).join(' · ') : '') : '';
  }).filter(Boolean).join('\n');
  return '';
}
function jumpTo(kind, id, colId) { setTable(false); openDetail(kind, id); if (tabsFor(kind).some(function (x) { return x.id === colId; })) selectTab(colId); }
function buildTable() {
  var wrap = $('#tableView'); wrap.replaceChildren();
  if (anyUnloaded()) {
    wrap.appendChild(h('div', { 'class': 'muted', style: 'padding:14px', text: 'Reading the whole story…' }));
    withWhole(function () { if (S.table) buildTable(); });
    return;
  }
  var cols = allColumns(), col = S.tableMode.indexOf('col:') === 0 ? cols.filter(function (c) { return 'col:' + c.id === S.tableMode; })[0] : null;
  if (!col) S.tableMode = 'pos';
  var bar = h('div', { 'class': 'tbar' }), sel = h('select', { 'aria-label': 'What the table shows' });
  sel.appendChild(h('option', { value: 'pos', text: 'Where everyone is, chapter by chapter' }));
  var og = h('optgroup', { label: 'One column across everything' });
  cols.forEach(function (c) {
    og.appendChild(h('option', {
      value: 'col:' + c.id, text: c.label + ' (' + c.kinds.map(function (k) { return KIND_WORDS[k]; }).join(', ') + ')'
    }));
  });
  sel.appendChild(og);
  sel.value = S.tableMode; sel.addEventListener('change', function () { S.tableMode = sel.value; persistPrefs(); buildTable(); });
  bar.appendChild(h('label', {}, ['Show: ', sel]));
  if (col) {
    col.kinds.forEach(function (k) {
      var cb = h('input', { type: 'checkbox', checked: S.tableKinds.has(k) });
      cb.addEventListener('change', function () {
        if (cb.checked) S.tableKinds.add(k);
        else S.tableKinds.delete(k);
        buildTable();
      });
      bar.appendChild(h('label', { 'class': 'tog' }, [cb, KIND_WORDS[k]]));
    });
    var ce = h('input', { type: 'checkbox', checked: S.tableEmpty });
    ce.addEventListener('change', function () {
      S.tableEmpty = ce.checked;
      buildTable();
    });
    bar.appendChild(h('label', { 'class': 'tog' }, [ce, 'also list items where it is empty']));
  }
  wrap.appendChild(bar);
  var tb = h('table', { 'class': 'view' });
  if (!col) {
    tableHead(tb, ['#', 'Chapter', 'Where everyone is']);
    var body = h('tbody');
    CH.forEach(function (m, t) {
      var tr = h('tr'), parts = [];
      PLACES.forEach(function (p, ri) {
        var occ = occupants(t, ri);
        if (occ.length) parts.push(p.name + ': ' + occ.map(function (o) { return o.name; }).join(', '));
      });
      tr.appendChild(h('td', { text: String(t + 1) }));
      tr.appendChild(h('td', { text: m.title }));
      tr.appendChild(h('td', { text: parts.join('   ·   ') || '(nobody placed yet)' }));
      body.appendChild(tr);
    });
    tb.appendChild(body); wrap.appendChild(tb); return;
  }
  tableHead(tb, ['Kind', 'Name', 'Group', col.label]);
  var tbody = h('tbody'), n = 0, total = 0, kindWord = { char: 'Character', weapon: 'Belonging', place: 'Location', episode: 'Chapter' };
  col.kinds.forEach(function (k) {
    if (!S.tableKinds.has(k)) return;
    colItems(k).forEach(function (it) {
      total++;
      var en = D.details && D.details[k + ':' + it.id], val = col.type === 'images' ? '' : colValue(k, it.id, col, true), pics = col.type === 'images' && en ? en.images : [];
      if (!stripLinks(val).trim() && !pics.length && !S.tableEmpty) return;
      n++;
      var tr = h('tr', { 'class': 'clickable', title: 'Open the details panel on this column' }), cell = h('td', { 'class': 'val' });
      // captions only: no picture is read until the person presses Fetch image in the details panel
      if (col.type === 'images') {
        if (pics.length) {
          cell.appendChild(h('span', {
            text: pics.slice(0, 3).map(function (im, i) { return im.cap || 'Picture ' + (i + 1); }).join(', ') + (pics.length > 3 ? ' +' + (pics.length - 3) + ' more' : '')
          }));
        } else cell.appendChild(h('span', { 'class': 'muted', text: '—' }));
      }
      else if (stripLinks(val).trim()) markupInto(cell, val, { plain: true }); else cell.appendChild(h('span', { 'class': 'muted', text: '—' }));
      tr.appendChild(h('td', { 'class': 'muted', text: kindWord[k] }));
      tr.appendChild(h('td', {}, [h('strong', { text: it.name })]));
      tr.appendChild(h('td', { 'class': 'muted', text: it.sub }));
      tr.appendChild(cell);
      tr.addEventListener('click', function () { jumpTo(k, it.id, col.id); }); keyable(tr, function () { jumpTo(k, it.id, col.id); });
      tbody.appendChild(tr);
    });
  });
  tb.appendChild(tbody); wrap.appendChild(tb);
  wrap.appendChild(h('p', { 'class': 'muted', style: 'margin-top:10px', text: n ? n + ' of ' + total + ' items have “' + col.label + '” filled in. Click a row to open it.' : 'Nothing has “' + col.label + '” filled in yet. Open a ' + (col.kinds.length ? kindWord[col.kinds[0]].toLowerCase() : 'item') + ' from the chart and write it in its “' + col.label + '” column.' }));
}

