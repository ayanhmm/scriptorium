var TAB_TYPE_WORDS = { text: 'Text', plot: 'Scenes (plot)', notes: 'Side notes', images: 'Pictures', appearances: 'Appearances (who and what is in it)', weapons: 'Belongings carried (by chapter)', owners: 'Owners (who carried it, by chapter)', foreshadow: 'Callbacks (setups and payoffs)', aliases: 'Aliases (other names, by chapter)' };
function afterTabsChange(kind) {
  touch({ noRender: true });
  if (DT.kind === kind) {
    var tabs = D.tabs[kind];
    if (!tabs.some(function (x) { return x.id === DT.tab; })) DT.tab = tabs[0].id;
    buildDetailTabs();
    buildDetailBody();
  }
}
function tabsSection(kind, body, refresh) {   // the columns of one kind (tabs of its details panel) in `body`
  var words = { episode: 'chapters', char: 'characters', weapon: 'belongings', place: 'locations' }, tabs = D.tabs[kind];
  body.appendChild(h('p', { 'class': 'muted', text: 'These are the tabs of the details panel for ' + words[kind] + '. Rename them, put them in a different order, remove the ones you do not need, or add your own.' }));
  var tb = h('table', { 'class': 'ed' }); tableHead(tb, ['Column', 'Kind', 'Also used for', '', '']);
  var tbody = h('tbody'), cat = allColumns();
  tabs.forEach(function (tab, i) {
    // a column has one name everywhere
    var nm = h('input', { type: 'text', value: tab.label, maxlength: 40, 'aria-label': 'Column name' });
    nm.addEventListener('change', function () {
      var v = nm.value.trim();
      if (v) {
        DKINDS.forEach(function (k) {
          D.tabs[k].forEach(function (x) { if (x.id === tab.id) x.label = v; });
        });
        afterTabsChange(kind);
        refresh();
      } else nm.value = tab.label;
    });
    var mv = [h('button', { 'class': 'btn small', type: 'button', text: '▲', 'aria-label': 'Move up' }), h('button', { 'class': 'btn small', type: 'button', text: '▼', 'aria-label': 'Move down' })];
    mv[0].addEventListener('click', function () {
      if (swap(tabs, i, i - 1)) {
        afterTabsChange(kind);
        refresh();
      }
    });
    mv[1].addEventListener('click', function () {
      if (swap(tabs, i, i + 1)) {
        afterTabsChange(kind);
        refresh();
      }
    });
    var del = removeBtn();
    del.addEventListener('click', function remove() {
      if (tabs.length < 2) { alert('Keep at least one column.'); return; }
      if (anyUnloaded()) {   // what is written in it is counted, and taken away, in every text
        if (failedUnread().length) { toast('The column was not removed: some texts could not be read just now: ' + unreadWhy() + '. Try again in a moment.'); return; }
        loadAll().then(remove);
        return;
      }
      var used = Object.keys(D.details || {}).filter(function (k) { return k.indexOf(kind + ':') === 0 && (D.details[k].text[tab.id] || (D.details[k].scenes && D.details[k].scenes[tab.id])); }).length;
      if (!confirm('Remove the column “' + tab.label + '”' + (used ? ' and what you wrote in it for ' + used + ' item' + (used > 1 ? 's' : '') : '') + '? (Undo brings it back.)')) return;
      Object.keys(D.details || {}).forEach(function (k) {
        if (k.indexOf(kind + ':') === 0) {
          delete D.details[k].text[tab.id];
          if (D.details[k].scenes) delete D.details[k].scenes[tab.id];
        }
      });
      tabs.splice(i, 1); afterTabsChange(kind); refresh();
    });
    var info = cat.filter(function (c) { return c.id === tab.id; })[0], others = info ? info.kinds.filter(function (k) { return k !== kind; }).map(function (k) { return KIND_WORDS[k]; }).join(', ') : '';
    tbody.appendChild(h('tr', {}, [h('td', {}, [nm]), h('td', { 'class': 'muted', text: TAB_TYPE_WORDS[tab.type] || 'Text' }), h('td', { 'class': 'muted', style: 'font-size:12px', text: others || '(only here)' }), h('td', { style: 'white-space:nowrap' }, mv), h('td', {}, [del])]));
  });
  tb.appendChild(tbody); body.appendChild(tb);
  var addb = h('button', { 'class': 'btn', type: 'button', text: '＋ Add a column…' });
  addb.addEventListener('click', function () {
    openAddColumn(kind, addb, function () {
      afterTabsChange(kind);
      refresh();
    });
  });
  body.appendChild(h('div', { 'class': 'addrow' }, [addb]));
  body.appendChild(h('p', { 'class': 'muted', style: 'font-size:12px;margin-top:8px', text: 'A column has the same name everywhere it is used, so renaming it here renames it for every kind. Removing it only removes it from ' + words[kind] + '.' }));
  var rs = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:12px', text: 'Back to the default columns' });
  rs.addEventListener('click', function () {
    if (!confirm('Put the default columns back? Text written in columns that are not in the default set stays saved but is hidden.')) return;
    D.tabs[kind] = DEFAULT_TABS[kind].map(function (x) { return Object.assign({}, x); });
    afterTabsChange(kind);
    refresh();
  });
  body.appendChild(rs);
}
function fillTabs(kind) {
  var words = { episode: 'chapters', char: 'characters', weapon: 'belongings', place: 'locations' }, dlg = $('#dlgTabs'), sh = dlgShell(dlg, 'Columns for ' + words[kind]);
  tabsSection(kind, sh.body, function () { fillTabs(kind); }); sh.restore();
}
var CL_OPEN = {};   // which sections of the all-kinds Columns dialog are open
function fillAllTabs() {   // Elements ▸ Columns…: every kind's columns, one dropdown section each (like Groups)
  var dlg = $('#dlgTabs'), sh = dlgShell(dlg, 'Columns'), body = sh.body;
  body.appendChild(h('p', { 'class': 'muted', text: 'The columns (tabs) of the details panel, for each kind of thing. Open a section to rename its columns, reorder them, add or remove them.' }));
  [['episode', 'Chapters'], ['char', 'Characters'], ['weapon', 'Belongings'], ['place', 'Locations']].forEach(function (k) {
    var det = h('details', { 'class': 'gsec' }, [h('summary', { text: k[1] + ' · ' + D.tabs[k[0]].length + ' columns' })]);
    if (CL_OPEN[k[0]]) det.open = true;
    det.addEventListener('toggle', function () { CL_OPEN[k[0]] = det.open; });
    body.appendChild(det); tabsSection(k[0], det, fillAllTabs);
  });
  sh.restore();
}
function openAllColumns() { fillAllTabs(); showDlg('#dlgTabs'); }

