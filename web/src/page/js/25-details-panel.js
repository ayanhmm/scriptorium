/* ---------- the details panel: descriptions, plot, side notes, pictures ---------- */
var DT = { ageOpen: {}, kind: null, id: null, tab: null, editPlot: false, flash: null, readTab: null, editTab: null, closed: new Set(), flashScene: null, focusScene: null };
function dKey(kind, id) { return kind + ':' + id; }
function tabsFor(kind) { return (D.tabs && D.tabs[kind]) || DEFAULT_TABS[kind]; }
function dEntry(kind, id, create) {
  if (!D.details) D.details = {};
  var k = dKey(kind, id), en = D.details[k];
  if (!en && create) en = D.details[k] = { text: {}, notes: [], images: [], scenes: {}, appears: [] };
  if (en && !en.scenes) en.scenes = {};
  if (en && !en.appears) en.appears = [];
  return en || null;
}
function moveDetails(kind, a, b) {
  if (kind === 'weapon') D.entities.forEach(function (e) {
    (e.arms || []).forEach(function (x) { if (x.w === a) x.w = b; });
  });
  Object.keys(D.details || {}).forEach(function (k2) { (D.details[k2].appears || []).forEach(function (x) { if (x.k === kind && x.id === a) x.id = b; }); });
  var ka = dKey(kind, a), kb = dKey(kind, b);
  if (D.details && D.details[ka]) {
    D.details[kb] = D.details[ka];
    delete D.details[ka];
  }
  // what is known about its text goes with it: an entry deleted unread under the new name must not lend it "not read yet" (its old file would be read into this one)
  [BODY_LOADED, SNAPS_LOADED, SCACHE, READ_FAIL, LAST_USE].forEach(function (m) { if (ka in m) m[kb] = m[ka]; else delete m[kb]; delete m[ka]; });
  Object.keys(PARAS).forEach(function (x) { if (x.indexOf(kb + '|') === 0) delete PARAS[x]; });
  Object.keys(PARAS).forEach(function (x) { if (x.indexOf(ka + '|') === 0) { PARAS[kb + x.slice(ka.length)] = PARAS[x]; delete PARAS[x]; } });
  if (DT.kind === kind && DT.id === a) DT.id = b; }
function dropDetails(kind, id) { if (D.details) delete D.details[dKey(kind, id)]; if (DT.kind === kind && DT.id === id) closeDetail(); }
function dInfo() {
  var k = DT.kind, id = DT.id; if (!k) return null;
  if (k === 'episode') {
    var i = CIDX[id];
    if (i === undefined) return null;
    return {
      name: CH[i].title || 'Chapter ' + (i + 1), sub: 'Chapter ' + (i + 1) + ' of ' + NCH + [ARCI, SUBI].map(function (l, r) {
        var g = l.filter(function (x) { return i >= x.a && i <= x.b; })[0];
        return g ? ' · ' + spanWord(r).toLowerCase() + ' “' + spanLabel(r, g, l.indexOf(g)) + '”' : '';
      }).join(''), icon: null, rec: D.moments[i]
    };
  }
  if (k === 'char') {
    var e = ENT.get(id);
    if (!e) return null;
    return {
      name: e.name, sub: GBY[e.group].label, icon: iconFor(e, 18), rec: D.entities.filter(function (x) { return x.id === id; })[0]
    };
  }
  if (k === 'weapon') {
    var w = WEP.get(id);
    if (!w) return null;
    return {
      name: w.name, sub: 'Belonging' + (w.group && GBY[w.group] ? ' · ' + GBY[w.group].label : ''), icon: iconFor(w, 18), rec: D.weapons.filter(function (x) { return x.id === id; })[0]
    };
  }
  var pi = PIDX[id]; if (pi === undefined) return null; var p = PLACES[pi], pg = p.group && GBY[p.group] ? GBY[p.group] : null;
  return { name: p.name, sub: 'Location' + (pg ? ' · ' + pg.label : ''), icon: pg ? keyIcon(pg.icon, gcolor(pg), 18) : null, rec: p };
}
var DHIST = [], DFWD = [], DBACK = false;   // where the details panel has been: Back goes there
function dPush() {
  if (DBACK) return;
  DFWD = [];
  if (!DT.kind || DT.id === null) return;
  var tp = DHIST[DHIST.length - 1];
  if (!tp || tp.kind !== DT.kind || tp.id !== DT.id || tp.tab !== DT.tab) DHIST.push({ kind: DT.kind, id: DT.id, tab: DT.tab });
  if (DHIST.length > 60) DHIST.shift();
  updateBack();
}
function updateBack() {
  var b = document.querySelector('#dHead .dback'), f = document.querySelector('#dHead .dfwd');
  if (b) b.disabled = !DHIST.length;
  if (f) f.disabled = !DFWD.length;
}
function dGo(st, from) {   // show a remembered state of the panel (Back / Forward): `from` is where we are leaving, remembered for the other direction
  DBACK = true;
  try {
    if (st.kind !== DT.kind || st.id !== DT.id) openDetail(st.kind, st.id);
    if (DT.kind && tabsFor(DT.kind).some(function (x) { return x.id === st.tab; }) && st.tab !== DT.tab) selectTab(st.tab);
  } finally { DBACK = false; }
  return !!DT.kind;
}
function dBack() {
  var st = DHIST.pop(); if (!st) return; var cur = DT.kind ? { kind: DT.kind, id: DT.id, tab: DT.tab } : null; if (cur) DFWD.push(cur);
  if (!dGo(st) && DHIST.length) { dBack(); return; } updateBack();   // what it was no longer exists: the one before
}
function dForward() {
  var st = DFWD.pop(); if (!st) return; var cur = DT.kind ? { kind: DT.kind, id: DT.id, tab: DT.tab } : null; if (cur) DHIST.push(cur);
  if (!dGo(st) && DFWD.length) { dForward(); return; } updateBack();
}
function openDetail(kind, id) { setTimeout(updateRowsBtn, 0);
  if (WR && !wrFree) { wrOpenOther(kind, id); return; }   // in writing mode nothing opens over the writing area: it opens in the side tab
  if (!(DT.kind === kind && DT.id === id)) dPush();
  DT.kind = kind;
  DT.id = id;
  DT.editPlot = false;
  DT.flash = null;
  DT.readTab = null;
  DT.editTab = null;
  DT.closed = allFolds(kind, id);
  DT.flashScene = null;
  DT.focusScene = null;
  var tabs = tabsFor(kind), pref = S.tabPref[kind]; DT.tab = tabs.some(function (x) { return x.id === pref; }) ? pref : tabs[0].id;
  $('#detail').hidden = false; showDetail();
}
function followFocus() {
  if (S.chapFocus !== '@open') return;
  var k = focusChapter();
  if (k === (S.lastFocus || '')) return;
  S.lastFocus = k;
  derive();
  renderAll();
}
function closeDetail() {
  setTimeout(updateRowsBtn, 0);
  DHIST = [];
  DFWD = [];
  DT.kind = null;
  $('#detail').hidden = true;
  followFocus();
  var pf = $('#pFormat');
  if (pf) pf.hidden = true;
}
function showDetail() {
  if (!dInfo()) { closeDetail(); return; }
  if (APP && !RBAR) { RBAR = richBar(); $('#formatBar').appendChild(RBAR.el); }
  followFocus(); $('#pFormat').hidden = !APP; buildDetailHead(); buildDetailTabs(); buildDetailBody(); }
function buildDetailHead() {
  var info = dInfo(); if (!info) return; var head = $('#dHead'), act = document.activeElement;
  if (act && head.contains(act)) { var h2 = head.querySelector('h2'); if (h2) h2.textContent = info.name; return; }   // do not disturb typing
  head.replaceChildren();
  var top = h('div', { 'class': 'top' });
  var bk = h('button', { 'class': 'btn small dback', type: 'button', title: 'Back to what this panel showed before (another tab, character, chapter…)', 'aria-label': 'Back', text: '◀' }), fw = h('button', { 'class': 'btn small dfwd', type: 'button', title: 'Forward again, after going back', 'aria-label': 'Forward', text: '▶' });
  bk.disabled = !DHIST.length;
  fw.disabled = !DFWD.length;
  bk.addEventListener('click', dBack);
  fw.addEventListener('click', dForward);
  top.appendChild(bk);
  top.appendChild(fw);
  if (info.icon) top.appendChild(info.icon);
  var h2n = h('h2', { text: info.name, title: APP && DT.kind !== 'episode' ? info.name + ' (double-click to rename)' : info.name });
  if (APP && DT.kind !== 'episode') h2n.addEventListener('dblclick', function () { renameInPlace(h2n); });
  top.appendChild(h2n);
  var x = h('button', { 'class': 'btn small', type: 'button', 'aria-label': 'Close details', title: 'Close', text: '✕' });
  x.addEventListener('click', closeDetail);
  top.appendChild(x); head.appendChild(top); head.appendChild(h('div', { 'class': 'sub', text: info.sub }));
  if (!APP) return;
  {
    var who = h('div', { id: 'dWho', 'class': 'who' }, [h('span', { 'class': 'wt' })]), hb = h('button', { 'class': 'linkish', type: 'button', id: 'histBtn', text: 'History…', title: 'Earlier versions of this item: who saved each, and when' });
    hb.addEventListener('click', function () { openHistory(DT.kind, DT.id); });
    who.appendChild(hb);
    head.appendChild(who);
    buildWhoLine();
  }
  var rec = info.rec, field = null;
  if (DT.kind === 'episode') {
    field = h('input', { type: 'text', 'class': 'q', value: rec.title || '', maxlength: 120, placeholder: 'Chapter name', 'aria-label': 'Chapter name' });
    field.addEventListener('input', function () {
      rec.title = field.value;
      touch();
    });
  }
  else if (DT.kind === 'char') {
    field = h('input', { type: 'text', 'class': 'q', value: rec.role || '', maxlength: 120, placeholder: 'Role, in a line', 'aria-label': 'Role' });
    field.addEventListener('input', function () {
      rec.role = field.value;
      touch({ noRender: true });
    });
  }
  else if (DT.kind === 'weapon') {
    field = h('input', { type: 'text', 'class': 'q', value: rec.note || '', maxlength: 600, placeholder: 'Note, in a line', 'aria-label': 'Note' });
    field.addEventListener('input', function () {
      rec.note = field.value;
      touch({ noRender: true });
    });
  }
  if (field) head.appendChild(field);
}
function renameInPlace(h2n) {   // double-click the name at the top of the details panel to rename a character, weapon or place
  var kind = DT.kind, id = DT.id, rec = aliasRec(kind, id); if (!rec) return;
  var inp = h('input', { type: 'text', value: kind === 'place' ? rec.name : id, maxlength: kind === 'char' ? 60 : 80, 'aria-label': 'New name', 'class': 'q', style: 'font-size:16px;font-weight:600;flex:1;min-width:0' });
  var done = false, finish = function (save) {
    if (done) return; done = true; var v = inp.value.trim(); if (inp.isConnected) inp.replaceWith(h2n);
    if (!save || !v || v === (kind === 'place' ? rec.name : id)) { buildDetailHead(); return; }
    if (kind === 'char') renameEntity(id, v, buildDetailHead); else if (kind === 'weapon') renameWeapon(id, v, buildDetailHead);
    else if (D.places.some(function (x) { return x !== rec && x.name.toLowerCase() === v.toLowerCase(); })) alert('There is already a location called “' + v + '”.');
    else {
      var oldP2 = rec.name;
      rec.name = v;
      touch({ now: true });
      setTimeout(function () { offerOldName('place', rec.id, oldP2); }, 250);
    }
    showDetail();
  };
  inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') finish(true); else if (ev.key === 'Escape') finish(false); });
  inp.addEventListener('blur', function () { finish(true); });
  h2n.replaceWith(inp); inp.focus(); inp.select();
}
function renameColumnInPlace(b, tb) {   // double-click a column name (tab) to rename that column everywhere it is used
  var inp = h('input', { type: 'text', value: tb.label, maxlength: 40, 'aria-label': 'Column name', style: 'width:' + Math.max(80, b.offsetWidth) + 'px;font-size:12.5px;padding:2px 6px' });
  var done = false, finish = function (save) {
    if (done) return; done = true; var v = inp.value.trim();
    if (save && v && v !== tb.label) {
      DKINDS.forEach(function (k) {
        D.tabs[k].forEach(function (x) { if (x.id === tb.id) x.label = v.slice(0, 40); });
      });
      touch({ noRender: true });
    }
    buildDetailTabs();
  };
  inp.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') finish(true); else if (ev.key === 'Escape') finish(false); ev.stopPropagation(); });
  inp.addEventListener('blur', function () { finish(true); });
  b.replaceWith(inp); inp.focus(); inp.select();
}
function buildDetailTabs() {
  var bar = $('#dTabs'); bar.replaceChildren(); var tabs = tabsFor(DT.kind);
  tabs.forEach(function (tb, i) {
    var b = h('button', { type: 'button', role: 'tab', 'aria-selected': tb.id === DT.tab ? 'true' : 'false', tabindex: tb.id === DT.tab ? '0' : '-1', text: tb.label });
    b.addEventListener('click', function (ev) { if (ev.detail >= 2) { if (APP) renameColumnInPlace(b, tb); return; } selectTab(tb.id); });
    b.addEventListener('keydown', function (ev) {
      var d = ev.key === 'ArrowRight' ? 1 : ev.key === 'ArrowLeft' ? -1 : 0; if (!d) return; ev.preventDefault();
      var nx = tabs[(i + d + tabs.length) % tabs.length]; selectTab(nx.id); var sel = $('#dTabs [aria-selected="true"]'); if (sel) sel.focus();
    });
    bar.appendChild(b);
  });
  if (APP) {
    var add = h('button', { 'class': 'add', type: 'button', title: 'Add a column (tab)', 'aria-label': 'Add a column', text: '＋' });
    add.addEventListener('click', function () {
      openAddColumn(DT.kind, add, function (id) { selectTab(id); });
    });
    bar.appendChild(add);
  }
}
function selectTab(id) {
  if (WR && !wrFree) return;
  if (id !== DT.tab) dPush();
  DT.tab = id;
  S.tabPref[DT.kind] = id;
  DT.editPlot = false;
  DT.readTab = null;
  DT.editTab = null;
  persistPrefs();
  buildDetailTabs();
  buildDetailBody();
}
var KIND_WORDS = { episode: 'chapters', char: 'characters', weapon: 'belongings', place: 'locations' };
function allColumns() {   // every distinct column used anywhere (same id = same column), in the order characters, weapons, places, chapters
  var seen = {}, out = [];
  ['char', 'weapon', 'place', 'episode'].forEach(function (k) {
    tabsFor(k).forEach(function (tb) {
      var c = seen[tb.id];
      if (!c) {
        c = seen[tb.id] = { id: tb.id, label: tb.label, type: tb.type, kinds: [] };
        out.push(c);
      } c.kinds.push(k);
    });
  });
  return out;
}
function addColumnTo(kind, col) {
  var tabs = D.tabs[kind];
  if (tabs.some(function (x) { return x.id === col.id; })) return false;
  tabs.push({ id: col.id, label: col.label, type: col.type });
  return true;
}
function tick(on) { return on ? '✓  ' : '      '; }   // the tick column of a menu line (the same width either way)
function menuItem(text, fn, o) {   // one line of a dropdown menu
  o = o || {};
  var b = h('button', { 'class': 'mi' + (o.cur ? ' cur' : ''), type: 'button', role: 'menuitem', text: text });
  if (o.title) b.title = o.title;
  if (o.style) b.setAttribute('style', o.style);
  b.addEventListener('mousedown', function (ev) { ev.preventDefault(); }); b.addEventListener('click', fn); return b;
}
function openAddColumn(kind, anchor, done) {   // use a column that exists for other things (so they stay consistent), or create a new one
  openPop(anchor, 'Add a column', function (pop) {
    pop.style.maxHeight = '80vh'; pop.style.overflowY = 'auto';
    var have = {}; D.tabs[kind].forEach(function (x) { have[x.id] = 1; });
    var avail = allColumns().filter(function (c) { return !have[c.id]; });
    if (!avail.length) pop.appendChild(h('div', { 'class': 'small', style: 'padding:6px 10px', text: 'Every existing column is already here.' }));
    avail.forEach(function (c) {
      pop.appendChild(menuItem(c.label, function () {
        addColumnTo(kind, c);
        touch({ noRender: true });
        closePop();
        done(c.id);
      }, {
        title: (TAB_TYPE_WORDS[c.type] || 'Text') + ' · also in ' + c.kinds.map(function (k) { return KIND_WORDS[k]; }).join(', ')
      }));
    });
    pop.appendChild(h('div', { 'class': 'msep' }));
    var form = h('div', { 'class': 'mform' }); form.hidden = true;
    var nn = h('input', { type: 'text', placeholder: 'Name, e.g. Voice, Allies, Map…', maxlength: 40, 'aria-label': 'New column name', style: 'width:100%;' + FIELD_CSS });
    var ty = h('select', { 'aria-label': 'Kind of column', style: 'margin-top:6px;width:100%' }, [h('option', { value: 'text', text: 'Text' }), h('option', { value: 'plot', text: 'Scenes (plot)' }), h('option', { value: 'notes', text: 'Side notes' }), h('option', { value: 'images', text: 'Pictures' })].concat(kind === 'episode' ? [h('option', { value: 'appearances', text: 'Appearances (who and what is in it)' })] : []));
    form.appendChild(nn); form.appendChild(ty);
    var also = h('div', { 'class': 'small', style: 'margin-top:8px' }, ['Also add it to: ']), boxes = {};
    ['char', 'weapon', 'place', 'episode'].filter(function (k) { return k !== kind; }).forEach(function (k) {
      var cb = h('input', { type: 'checkbox' });
      boxes[k] = cb;
      also.appendChild(h('label', { style: 'margin-right:8px;white-space:nowrap' }, [cb, ' ' + KIND_WORDS[k]]));
    });
    form.appendChild(also);
    var go = h('button', { 'class': 'btn small', type: 'button', style: 'margin-top:8px', text: 'Create' });
    var create = function () {
      var v = nn.value.trim(); if (!v) { nn.focus(); return; }
      var col = { id: newId('t'), label: v.slice(0, 40), type: ty.value }; addColumnTo(kind, col);
      Object.keys(boxes).forEach(function (k) { if (boxes[k].checked) addColumnTo(k, col); });
      touch({ noRender: true }); closePop(); done(col.id);
    };
    go.addEventListener('click', create); nn.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') create(); });
    form.appendChild(go);
    var tg = menuItem('＋ Create a new column ▾', function () {
      form.hidden = !form.hidden;
      tg.textContent = form.hidden ? '＋ Create a new column ▾' : '＋ Create a new column ▴';
      if (!form.hidden) setTimeout(function () { nn.focus(); }, 0);
    });
    pop.appendChild(tg); pop.appendChild(form);
  }, false, true);
}
