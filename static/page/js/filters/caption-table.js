function buildEditBar() {
  var bar = $('#editbar'); bar.replaceChildren();
  bar.appendChild(h('strong', { 'class': 'hhead', text: '✎ Editing' })); bar.appendChild(h('span', { 'class': 'hint', text: hintText() })); bar.appendChild(helpButton(editHelp, { label: 'How editing the chart works' }));
}
function buildCaption(cap) {   // the legend and help text, written into the box of the Legend and help dialog
  cap.replaceChildren();
  var line = function (icon, text) { cap.appendChild(h('div', { style: 'display:flex;align-items:center;gap:8px;margin:2px 0;color:var(--text-secondary)' }, [icon, text])); };
  var s1 = sv('svg', { width: 28, height: 10 });
  sv('line', { x1: 1, x2: 27, y1: 5, y2: 5, stroke: 'var(--text-secondary)', 'stroke-width': 2, 'stroke-linecap': 'round' }, s1);
  var s2 = sv('svg', { width: 28, height: 12 }); sv('line', { x1: 1, x2: 27, y1: 6, y2: 6, 'class': 'ln w' }, s2); marker('diamond', 14, 6, 3.4, s2, 'mk w');
  line(s1, 'a character: level while they stay put, slanting straight to the next location when they move');
  line(s2, 'a belonging, dashed, in its group’s colour and icon; it follows whoever holds it');
  line(document.createTextNode(''), 'Click a line or a name to select it' + (keyHint('blackout') ? ', then ' + keyHint('blackout') + ' blacks it out (or brings its colour back) and ' + keyHint('hide') + ' hides it (or shows it again)' : '') + '. Each character is a different shade of the group’s colour; click the colour next to a name to choose your own. The box beside a name cycles shown, shown blacked out, hidden. People in the same location at the same time share one line and one round mark split in their colours. A small mark shows where a position was set by hand. A short bar ends a line where someone is marked gone. Rows are locations, columns are chapters in the order you list them.');
  line(document.createTextNode(''), 'Drag a location by its name (left edge) to move its row. With Edit on: drag a mark to move that position, drag a name from the Cast list onto the chart to place it, ⌥-click a solid mark to remove it. Double-click a shared mark to pull the people apart while the pointer stays on it. To edit: turn on Edit, pick someone in the Cast list (or click their line), then click the chart. ' + (keyHint('focus') ? keyHint('focus') + ' hides every panel; ' + keyHint('zoomin') + ' and ' + keyHint('zoomout') + ' zoom the chart; ' : '') + 'Fit shows it all.');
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
function jumpTo(kind, id, colId) {
  if (goesTo('chart', { open: kind + '.' + id, tab: colId })) return;
  setTable(false); openDetail(kind, id); if (tabsFor(kind).some(function (x) { return x.id === colId; })) selectTab(colId);
}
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
        buildTable(); scheduleViewUrl();
      });
      if (filterShown('table', 'kinds')) bar.appendChild(h('label', { 'class': 'tog' }, [cb, KIND_WORDS[k]]));   // (turned off in Site Settings ▸ Page menus: not offered)
    });
    var ce = h('input', { type: 'checkbox', checked: S.tableEmpty });
    ce.addEventListener('change', function () {
      S.tableEmpty = ce.checked;
      buildTable(); scheduleViewUrl();
    });
    if (filterShown('table', 'empty')) bar.appendChild(h('label', { 'class': 'tog' }, [ce, 'also list items where it is empty']));
    var sb = pageMenuButton('sort', 'table', buildTable); if (sb) bar.appendChild(sb);   // (each kind's rows by name: only shown so, the story keeps its order)
  }
  wrap.appendChild(bar);
  var tb = h('table', { 'class': 'view' });
  if (!col) {
    tableHead(tb, ['#', 'Chapter', 'Where everyone is']);
    var body = h('tbody');
    CH.forEach(function (m, t) {
      var tr = h('tr', { 'class': 'clickable', title: 'Open this chapter' }), parts = [], open = function () { jumpTo('episode', m.id, ''); };
      PLACES.forEach(function (p, ri) {
        var occ = occupants(t, ri);
        if (occ.length) parts.push(h('div', { 'class': 'twp' }, [h('b', { text: p.name + ': ' })].concat(occ.map(function (o) {
          return h('span', { 'class': 'twc' + (o.kind === 'weapon' ? ' w' : '') }, [h('i', { style: 'background:' + safeColor(colOf(o)) }), document.createTextNode(o.name)]);
        }))));
      });
      tr.appendChild(h('td', { 'class': 'tnum', text: String(t + 1) }));
      tr.appendChild(h('td', { 'class': 'tchap', text: m.title }));
      tr.appendChild(h('td', {}, [parts.length ? h('div', { 'class': 'twhere' }, parts) : h('span', { 'class': 'muted', text: 'Nobody placed yet' })]));
      tr.addEventListener('click', open); keyable(tr, open);
      body.appendChild(tr);
    });
    tb.appendChild(body); wrap.appendChild(tb); return;
  }
  tableHead(tb, ['Kind', 'Name', 'Group', col.label]);
  var tbody = h('tbody'), n = 0, total = 0, kindWord = { char: 'Character', weapon: 'Belonging', place: 'Location', episode: 'Chapter' };
  col.kinds.forEach(function (k) {
    if (!S.tableKinds.has(k)) return;
    sortNamed(colItems(k), sortChoice('table'), function (it) { return it.name; }).forEach(function (it) {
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

