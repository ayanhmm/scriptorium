/* ---------- filters, editing tools, legend, table ---------- */
function buildFilters() {   // the panel at the top: names in side-by-side columns, a ✓ beside the ones that are on
  var f = $('#filters'); f.replaceChildren(); var rows = null;
  var pht = document.querySelector('#pFilters .ph .t');
  if (pht) pht.textContent = 'Filters' + (FOCUS ? ' · focused on chapter ' + (D.moments.findIndex(function (m) { return m.id === FOCUS.mid; }) + 1) : '');
  var fbar = h('div', { 'class': 'fbar' }), heads = [];   // the dropdowns sit side by side on one line; the one you open shows its list underneath
  f.appendChild(fbar);
  var col = function (key, title, tip) {
    var open = !!UI.fsec[key], hd = h('button', { 'class': 'fhead' + (open ? ' open' : ''), type: 'button', 'aria-expanded': open ? 'true' : 'false', title: tip || title }, [h('span', { 'class': 'chev', text: '▾' }), h('span', { text: title })]);
    rows = h('div', { 'class': 'frows cap-list' });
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
  var offIn = { show: 'groups', custom: 'custom', story: 'storylines' };   // the columns turned off in Site Settings ▸ Page menus are not offered
  heads.forEach(function (x) { if (offIn[x.key] && !filterShown('chart', offIn[x.key])) { x.hd.hidden = true; x.bd.hidden = true; } });
  fsel.hidden = !filterShown('chart', 'focus');
  showFiltersButton();
}
function showDlg(sel) { var d = $(sel); if (!d.open) d.showModal(); return d; }   // a dialog of the page, shown (once)
function openFilter(id) { fillFilter(id); showDlg('#dlgFilter'); }
function fillFilter(id) {
  var fl = (D.filters || []).filter(function (x) { return x.id === id; })[0]; if (!fl) return;
  popupPart('dlgFilter', id); var dlg = $('#dlgFilter'), sh = dlgShell(dlg, 'Custom filter', 'A filter is a named set of characters and belongings. Switch it on under Filters to show only them (switch on several to show all of them together).'), body = sh.body;
  var nm = h('input', { type: 'text', value: fl.name, maxlength: 40, 'aria-label': 'Filter name', style: 'width:100%' });
  nm.addEventListener('input', function () {
    fl.name = nm.value.trim() || fl.name;
    touch();
  });
  body.appendChild(nm);
  var sr = h('input', { type: 'search', placeholder: 'Find someone…', 'aria-label': 'Find someone', style: 'width:100%;margin-top:8px' }); body.appendChild(sr);
  var list = h('div', { 'class': 'flist cap-list' }); body.appendChild(list);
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
