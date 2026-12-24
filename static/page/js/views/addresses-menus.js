/* ---------- each view has its own address in a browser: ?view=chart | scenes | connections | table | writing, so Back and Forward move between views ---------- */
var NAV = true, viewTimer = 0;   // NAV: the page is setting a view from the address (start, Back, Forward), which must not add a history entry
var VIEW_KEYS = { chart: 'chart', scenes: 'scenes', connections: 'rel', table: 'table', writing: 'write' };   // address value -> goView() name
function viewKey() { return WR ? 'writing' : S.xview ? S.xview : S.rel ? 'connections' : S.board ? 'scenes' : S.table ? 'table' : 'chart'; }
function viewHref(k) { var u = new URL(location.href); u.searchParams.set('view', k); return u.pathname + u.search + u.hash; }
function viewOfAddress() { var v = new URLSearchParams(location.search).get('view'); return v && (VIEW_KEYS.hasOwnProperty(v) || ADDON_VIEWS.some(function (x) { return x.key === v; })) ? v : 'chart'; }
// one change of view runs several steps: only where it ends up is recorded
function scheduleViewUrl() {
  if (!SERVER || NAV) return;
  clearTimeout(viewTimer);
  viewTimer = setTimeout(syncViewUrl, 0);
}
function syncViewUrl() {
  if (!SERVER || NAV) return;
  var k = viewKey();
  if (k !== new URLSearchParams(location.search).get('view')) {
    try { history.pushState({ tlView: k }, '', viewHref(k)); } catch (e) {}
  }
}
function applyViewAddress() {   // show the view the address names (the page just opened, or Back / Forward was pressed)
  var want = viewOfAddress(); NAV = true;
  try { goView(VIEW_KEYS[want] || want); } catch (e) {}
  NAV = false;
  // it could not be shown (no scenes to write, say): the address says what is really on screen
  var got = viewKey();
  if (got !== want) {
    try { history.replaceState({ tlView: got }, '', viewHref(got)); } catch (e) {}
  }
}
function goView(v) {   // one of the main views: chart, scenes board, relationships, table, writing
  if (v !== 'write' && WR) leaveWriting();
  if (ADDON_VIEWS.some(function (x) { return x.key === v; })) { if (S.xview !== v) setXView(v); updateViewBtn(); return; }   // a view an add-on brings
  if (S.xview) setXView('');
  if (v === 'chart') { if (S.board) setBoard(false); if (S.rel) setRel(false); if (S.table) setTable(false); }
  else if (v === 'scenes') { if (!S.board) setBoard(true); }
  else if (v === 'rel') { if (!S.rel) setRel(true); }
  else if (v === 'table') { if (!S.table) setTable(true); }
  else if (v === 'write') { if (!WR && needAddon('writing-desk')) enterWriting(); }
  updateViewBtn();
}
function openFileMenu(anchor) {   // in a browser there is no menu bar: the File menu lives here, grouped like the Mac app's (Export, Import, Compile and Autosave open to the side)
  var autos = [[0, 'Off'], [2, 'Every 2 Minutes'], [5, 'Every 5 Minutes'], [10, 'Every 10 Minutes']].map(function (a) {
    return [tick(AUTO.min === a[0]) + a[1], function () { setAutosave(a[0]); }];
  });
  var items = [['Review Unsaved Changes…', openReview],
    ['Autosave', autos],
    ['Rename Story…', renameStory]].concat(SERVER && !SERVER.web ? [['Restore a Previous Version…', openRestore]] : [], [
    null,
    ['Export', [['Export a Copy…', exportCopy], ['Export a Viewable Application Copy…', exportViewable], ['Export Story Bible or Script…', openBible]]],
    ['Import', [['Import a Copy…', function () { $('#fileIn').click(); }], ['Import Agent Suggestions…', function () { if (needAddon('ai-agents')) openSuggestions(); }]]],
    ['Compile', [['Compile to Manuscript (Reading Order)…', function () { compileManuscript('read'); }], ['Compile to Manuscript (Chronological Order)…', function () { compileManuscript('chrono'); }]]]]);
  openPop(anchor, 'File', function (pop) {
    items.forEach(function (it) {
      if (!it) { pop.appendChild(h('div', { 'class': 'msep', role: 'separator' })); return; }
      if (typeof it[1] === 'function') { pop.appendChild(menuItem(it[0], function () { closePop(); it[1](); })); return; }
      pop.appendChild(subMenuItem(it[0], it[1]));
    });
  }, false, true);
}
function subMenuItem(label, list) {   // a line of a dropdown menu that opens its own list to the side (on hover, click or the right arrow key)
  var shutT = 0, wrap = h('div', { 'class': 'msub' }), b = menuItem(label, function () { open(); }), panel = h('div', { 'class': 'msubp', role: 'menu', 'aria-label': label });
  b.classList.add('hassub');
  b.setAttribute('aria-haspopup', 'menu');
  b.setAttribute('aria-expanded', 'false');
  b.appendChild(h('span', { 'class': 'subarrow', text: '▸', 'aria-hidden': 'true' }));
  list.forEach(function (x) { panel.appendChild(menuItem(x[0], function () { closePop(); x[1](); })); });
  var open = function () {
    Array.prototype.forEach.call(document.querySelectorAll('#colPop .msubp.open'), function (o) {
      if (o !== panel) {
        o.classList.remove('open');
        o.previousSibling.setAttribute('aria-expanded', 'false');
      }
    });
    panel.classList.add('open'); b.setAttribute('aria-expanded', 'true');
    // touching the line, so the pointer can cross into it
    clearTimeout(shutT);
    var r = b.getBoundingClientRect(), w = panel.offsetWidth, hh = panel.offsetHeight, left = r.right - 2;
    if (left + w > innerWidth - 8) left = Math.max(8, r.left - w + 2);   // no room on the right: open to the left
    panel.style.left = left + 'px'; panel.style.top = Math.max(8, Math.min(r.top - 6, innerHeight - hh - 8)) + 'px';
  };
  var shut = function () { clearTimeout(shutT); panel.classList.remove('open'); b.setAttribute('aria-expanded', 'false'); };
  // a moment's grace, for a pointer on its way into the list
  wrap.addEventListener('mouseenter', open);
  wrap.addEventListener('mouseleave', function () {
    clearTimeout(shutT);
    shutT = setTimeout(shut, 220);
  });
  b.addEventListener('keydown', function (ev) {
    if (ev.key === 'ArrowRight' || ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      open();
      var f = panel.querySelector('button');
      if (f) f.focus();
    }
  });
  panel.addEventListener('keydown', function (ev) { if (ev.key === 'ArrowLeft') { ev.preventDefault(); shut(); b.focus(); } });
  wrap.appendChild(b); wrap.appendChild(panel); return wrap;
}
function openToolsMenu(anchor) {   // the same tools as the editing bar, always at hand
  var items = [['＋ Add a chapter', function () { addMoment(); }], ['Chapters…', openMoments], ['Locations…', openPlaces], ['Storylines…', function () { if (needAddon('storylines')) openPlotlines(); }], ['Characters…', openChars], ['Belongings…', openWeapons], ['Groups…', openGroups], ['Columns…', openAllColumns]];
  openPop(anchor, 'Elements', function (pop) {
    items.forEach(function (it) {
      pop.appendChild(menuItem(it[0], function () {
        closePop();
        it[1]();
      }));
    });
  }, false, true);
}
function openViewMenu(anchor) {
  openPop(anchor, 'View', function (pop) {
    [['chart', 'Timeline Chart', ''], ['scenes', 'Scene Board', keyHint('board')], ['rel', 'Connections', ''], ['table', 'Table View', keyHint('table')], ['write', 'Writing Desk', keyHint('writing')]].concat(ADDON_VIEWS.map(function (x) { return [x.key, x.name, x.keys || '']; })).forEach(function (v) {
      var on = viewName() === v[1];
      pop.appendChild(menuItem(tick(on) + v[1] + (v[2] ? '    ' + v[2] : ''), function () {
        closePop();
        goView(v[0]);
      }, { cur: on }));
    });
    pop.appendChild(h('div', { 'class': 'msep', role: 'separator' }));   // light or dark: also in the Mac app's View menu; a browser has only this one
    var cur = document.documentElement.getAttribute('data-theme') || 'system';
    pop.appendChild(subMenuItem('Appearance', [['system', 'Match System'], ['light', 'Light'], ['dark', 'Dark']].map(function (t) {
      return [tick(cur === t[0]) + t[1], function () { setTheme(t[0]); }];
    })));
  }, false, true);
}
function pinchZoom(host, o) {   // pinch (Safari's gesture events) and ctrl + scroll zoom an area: o.get() the zoom now, o.set(z, ev) sets it, o.pow and o.k how fast, o.when() whether it is on now
  var base = 1, wt = 0, on = o.when || function () { return true; };
  host.addEventListener('gesturestart', function (ev) { if (!on()) return; ev.preventDefault(); base = o.get(); }, { passive: false });
  host.addEventListener('gesturechange', function (ev) {
    if (!on()) return;
    ev.preventDefault();
    o.set(base * Math.pow(ev.scale, o.pow), ev);
  }, { passive: false });
  host.addEventListener('gestureend', function (ev) { if (!on()) return; ev.preventDefault(); persistPrefs(); }, { passive: false });
  host.addEventListener('wheel', function (ev) {
    if (!on() || !ev.ctrlKey) return;
    ev.preventDefault();
    o.set(o.get() * Math.exp(-ev.deltaY * o.k), ev);
    clearTimeout(wt);
    wt = setTimeout(persistPrefs, 200);
  }, { passive: false });
}
// a − / + button of a zoom control
function zoomBtn(txt, title, fn) {
  var b = h('button', { 'class': 'btn small', type: 'button', title: title, 'aria-label': title, text: txt });
  b.addEventListener('click', fn);
  return b;
}
function startSceneDrag(ev, grip, sc, scenes, body) {   // drag a scene by its handle: a line shows where it will land
  if (ev.button !== 0) return; ev.preventDefault();
  var cards = Array.prototype.slice.call(body.querySelectorAll('.ncard.scene')), from = scenes.indexOf(sc), me = cards[from], line = h('div', { 'class': 'dropline' }), ins = from, moved = false, y0 = ev.clientY;
  try { grip.setPointerCapture(ev.pointerId); } catch (e) {}
  document.body.appendChild(line); line.hidden = true;
  var place = function (y) {
    var n = 0; cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (r.top + r.height / 2 < y) n++; }); ins = n;
    var ref = cards[Math.min(n, cards.length - 1)].getBoundingClientRect(), top = n >= cards.length ? ref.bottom + 3 : ref.top - 5;
    line.style.left = ref.left + 'px'; line.style.width = ref.width + 'px'; line.style.top = top + 'px'; line.hidden = false;
  };
  var move = function (e) {
    if (!moved && Math.abs(e.clientY - y0) < 4) return;
    if (!moved) {
      moved = true;
      me.classList.add('dragging');
      document.body.style.cursor = 'grabbing';
    } place(e.clientY);
  };
  var end = function (e, cancel) {
    grip.removeEventListener('pointermove', move); grip.removeEventListener('pointerup', up); grip.removeEventListener('pointercancel', cancelUp);
    try { grip.releasePointerCapture(ev.pointerId); } catch (x) {} line.remove(); document.body.style.cursor = ''; me.classList.remove('dragging');
    if (cancel || !moved) return; var to = ins > from ? ins - 1 : ins; if (to === from) return;
    scenes.splice(from, 1); scenes.splice(to, 0, sc); DT.flashScene = sc.id; touch(SCENEV ? {} : { noRender: true }); buildDetailBody();
  };
  var up = function (e) { end(e, false); }, cancelUp = function (e) { end(e, true); };
  grip.addEventListener('pointermove', move); grip.addEventListener('pointerup', up); grip.addEventListener('pointercancel', cancelUp);
}
function allFolds(kind, id) {   // every scene and side note of an entry: they start folded shut (opening one, jumping to it or writing in it opens it)
  var out = new Set(), e = D.details && D.details[kind + ':' + id]; if (!e) return out;
  entryScenes(e, function (sc, t) { out.add(sc.id); });
  (e.notes || []).forEach(function (n) { out.add(n.id); });
  return out;
}
