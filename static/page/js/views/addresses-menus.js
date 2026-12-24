/* ---------- what the page shows is in its address, so a copied link, a reload, and Back and Forward come to the same place:
     ?view=chart | scenes | connections | table | writing (or an add-on's view)   &open=char.Mira  the details panel   &tab=…  its column
     &scene=<chapter>.<scene>  the scene on the writing desk                      &popup=chapters  a window (shell/popup-addresses.js)
   Another view is a step in the browser's history; the rest is written over the step it belongs to. ---------- */
var NAV = true, viewTimer = 0;   // NAV: the page is being set from the address (start, Back, Forward), which must not write it
var VIEW_KEYS = { chart: 'chart', scenes: 'scenes', connections: 'rel', table: 'table', writing: 'write' };   // address value -> goView() name
function viewKey() { return WR ? 'writing' : S.xview ? S.xview : S.rel ? 'connections' : S.board ? 'scenes' : S.table ? 'table' : 'chart'; }
function inAddress(name) { return new URLSearchParams(location.search).get(name) || ''; }
function viewHref(k) {
  var u = new URL(location.href), put = function (n, v) { if (v) u.searchParams.set(n, v); else u.searchParams.delete(n); };
  put('view', k);
  put('open', DT.kind && !WR ? DT.kind + '.' + DT.id : ''); put('tab', DT.kind && !WR ? DT.tab : '');
  put('scene', WR ? WR.mid + '.' + WR.sid : ''); put('popup', popupNow());
  return u.pathname + u.search + u.hash;
}
function viewIs(v) { return VIEW_KEYS.hasOwnProperty(v) || ADDON_VIEWS.some(function (x) { return x.key === v; }); }
function viewOfAddress() {   // the view the address names; one that names none opens on the view chosen in Site Settings
  var v = inAddress('view') || (siteChoice('openview') === 'last' ? PREFS.view : siteChoice('openview'));
  return typeof v === 'string' && viewIs(v) ? v : 'chart';
}
// one change of view runs several steps: only where it ends up is recorded
function scheduleViewUrl() {
  if (!SERVER || NAV) return;
  clearTimeout(viewTimer);
  viewTimer = setTimeout(syncViewUrl, 0);
}
function syncViewUrl() {
  if (!SERVER || NAV) return;
  var k = viewKey(), to = viewHref(k), step = k !== inAddress('view');
  if (to === location.pathname + location.search + location.hash) return;
  try { if (step) history.pushState({ tlView: k }, '', to); else history.replaceState({ tlView: k }, '', to); } catch (e) {}
  if (step) persistPrefs();   // (the view it was left on)
}
function applyViewAddress() {   // Back or Forward was pressed: the view of that step; what else is open stays, and the address says so
  var want = viewOfAddress(); NAV = true;
  try { goView(VIEW_KEYS[want] || want); } catch (e) {}
  NAV = false;
  try { history.replaceState({ tlView: viewKey() }, '', viewHref(viewKey())); } catch (e) {}
}
function twoParts(v) { var i = v.indexOf('.'); return i < 0 ? [v, ''] : [v.slice(0, i), v.slice(i + 1)]; }
function openFromAddress() {   // the page just opened: everything its address says, in turn. What is no longer in the story is left out.
  var want = viewOfAddress(), scene = twoParts(inAddress('scene')), open = twoParts(inAddress('open')), tab = inAddress('tab'), popup = inAddress('popup'), ready = Promise.resolve();
  if (want === 'writing' && ADDONS['writing-desk'] && CIDX.hasOwnProperty(scene[0]) && scenesOfChapter(scene[0]).some(function (x) { return x.id === scene[1]; })) {
    ready = loadPieces(['episode:' + scene[0]], true).then(function () { enterWriting(scene[0], scene[1]); });
  } else if (want !== 'chart') goView(VIEW_KEYS[want] || want);
  return ready.catch(function () {}).then(function () {
    if (!WR && KIND_WORDS.hasOwnProperty(open[0]) && open[1]) {
      openDetail(open[0], open[1]);
      if (DT.kind && tab !== DT.tab && tabsFor(DT.kind).some(function (x) { return x.id === tab; })) selectTab(tab);
    }
    NAV = false;
    try { history.replaceState({ tlView: viewKey() }, '', viewHref(viewKey())); } catch (e) {}
    watchPopups(scheduleViewUrl);
    openPopup(popup);
  });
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
function openFileMenu(anchor) {   // in a browser there is no menu bar: the File menu lives here, grouped like the Mac app's (Export, Import and Compile open to the side; Autosave is in Site Settings)
  var items = [['Review Unsaved Changes…', openReview],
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
