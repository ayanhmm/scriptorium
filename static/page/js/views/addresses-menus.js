/* ---------- each view is a page of its own, /story/<name>/<view> (chart, scenes, connections, table, writing, or an add-on's), and what it shows is in its address, so a
     copied link, a reload, and Back and Forward come to the same place:
     ?open=char.Mira  the details panel   &tab=…  its column   &scene=<chapter>.<scene>  the scene on the writing desk   &popup=chapters  a window (shell/popup-addresses.js)
   The read-only copy has no server: it is one page with every view, and switches between them in place. ---------- */
var GOING = false;   // the chart is about to take this page's place (insteadChart)
var NAV = true, viewTimer = 0;   // NAV: the page is being set from the address (start), which must not write it
var VIEW_KEYS = { chart: 'chart', scenes: 'scenes', connections: 'rel', table: 'table', writing: 'write' };   // address value -> goView() name
var VIEW_NEEDS = { scenes: 'scene-board', connections: 'connections', writing: 'writing-desk' };   // the add-on each needs (the chart's page says itself that its add-on is missing)
var SAY_KEY = 'scriptorium:say';   // what the page before had to say here
function viewKey() { return PAGE || (WR ? 'writing' : S.xview ? S.xview : S.rel ? 'connections' : S.board ? 'scenes' : S.table ? 'table' : 'chart'); }
function inAddress(name) { return new URLSearchParams(location.search).get(name) || ''; }
function viewHref(k, o) {   // the address of a view with what is open now, or with o: { open: 'char.Mira', tab, scene: '<chapter>.<scene>' }
  var q = [], put = function (n, v) { if (v) q.push(n + '=' + encodeURIComponent(v).replace(/%3A/g, ':').replace(/%2C/g, ',')); };
  if (!o) o = { open: DT.kind && (!WR || k !== 'writing') ? DT.kind + '.' + DT.id : '', tab: DT.kind && (!WR || k !== 'writing') ? DT.tab : '', scene: WR && k === 'writing' ? WR.mid + '.' + WR.sid : '' };
  put('open', o.open); put('tab', o.tab); put('scene', o.scene); if (k === viewKey()) { put('popup', popupNow()); menuAddressParams(k).forEach(function (x) { put(x[0], x[1]); }); }   // (and its filters and order: views/menu-addresses.js)
  return '/story/' + encodeURIComponent(SERVER.story) + '/' + k + (q.length ? '?' + q.join('&') : '') + location.hash;
}
function noDesk() {   // why the writing desk has nothing to show, or ''
  return !planTab() ? 'Chapters have no Plot column, so there are no scenes to write.' : !flatScenes().length ? 'Add a scene to a chapter first.' : '';
}
function goesTo(view, o, say) {   // true: this view is not on this page, so its own page opens (or a message says why it can't). say: what is told there (saidBefore)
  if (!PAGE || view === PAGE) return false;
  if (toolAlone() && view !== toolAlone()) { toast('Only ' + ((storyViews().filter(function (v) { return v.key === PAGE; })[0] || {}).title || PAGE) + ' runs here. Start Scriptorium itself for the rest.'); return true; }   // (item 30: an add-on on its own)
  var need = VIEW_NEEDS[view] || (VIEWS_OF[view] || {}).addon, why = view === 'writing' ? noDesk() : '';
  if (need && !needAddon(need)) return true;
  if (why) { toast(why); return true; }
  closePop(); blurActive();
  try { if (say) sessionStorage.setItem(SAY_KEY, JSON.stringify(say)); } catch (e) {}
  goPage(viewHref(view, o));
  return true;
}
function saidBefore() {
  var m = null;
  try { m = JSON.parse(sessionStorage.getItem(SAY_KEY)); sessionStorage.removeItem(SAY_KEY); } catch (e) {}
  if (!m) return;
  if (m.toast) toast(m.toast);
  if (m.hit && DT.kind) { showHit(m.hit); buildDetailBody(); }
  if (m.undo) { undoPend = undoSig(m.undo); undoNote(m.note, true); }   // (the change the next press undoes is on this page)
}
function openWriting(mid, sid) {   // the writing desk, at a scene (none: the one you are at, else the story's first)
  var at = mid || (DT.kind === 'episode' ? DT.id : '');
  if (goesTo('writing', { open: at ? 'episode.' + at : '', scene: mid && sid ? mid + '.' + sid : '' })) return;
  if (needAddon('writing-desk')) enterWriting(mid, sid);
}
function scheduleViewUrl() {   // several steps at once: only where they end up is written
  if (!SERVER || NAV) return;
  clearTimeout(viewTimer);
  viewTimer = setTimeout(syncViewUrl, 0);
}
function syncViewUrl() {
  if (!SERVER || NAV) return;
  var to = viewHref(PAGE);
  if (to !== location.pathname + location.search + location.hash) try { history.replaceState(null, '', to); } catch (e) {}
}
function insteadChart(why) {   // this page has nothing to show: the chart, which says why, takes its place in the browser's history (so Back does not come here again)
  GOING = true;
  if (toolAlone()) { nothingAlone(why); return; }
  try { sessionStorage.setItem(SAY_KEY, JSON.stringify({ toast: why })); } catch (e) {}
  draftKept().then(function () { leaveAllowed = true; location.replace(viewHref('chart', {})); });
}
function openOwnView() {   // the view this page is, before anything is drawn on the screen
  if (PAGE === 'chart') return;
  if (PAGE === 'writing') {   // (the desk itself reads its chapter first: openFromAddress)
    var why = missingAddon('writing-desk') || noDesk();
    if (why) insteadChart(why); else document.body.classList.add('writing');
    return;
  }
  goView(VIEW_KEYS[PAGE] || PAGE);
}
function twoParts(v) { var i = v.indexOf('.'); return i < 0 ? [v, ''] : [v.slice(0, i), v.slice(i + 1)]; }
function openDesk(scene, open) {
  var there = function (m, s) { return CIDX.hasOwnProperty(m) && scenesOfChapter(m).some(function (x) { return !s || x.id === s; }); };
  var m = there(scene[0], scene[1]) && scene[1] ? scene[0] : open[0] === 'episode' && there(open[1]) ? open[1] : flatScenes()[0].mid, s = m === scene[0] ? scene[1] : scenesOfChapter(m)[0].id;
  return (S.wrAll ? loadAll() : loadPieces(['episode:' + m], true)).catch(function () {}).then(function () {
    if (unread('episode:' + m)) { insteadChart('That chapter’s text could not be read just now. Try again in a moment.'); return; }
    if (S.wrAll && anyUnloaded()) { S.wrAll = false; toast('Part of the story could not be read, so the entire script cannot be shown. This is the scene on its own.'); }
    enterWriting(m, s);
  });
}
function openFromAddress() {   // the page just opened: everything its address says, in turn. What is no longer in the story is left out.
  var scene = twoParts(inAddress('scene')), open = twoParts(inAddress('open')), tab = inAddress('tab'), popup = inAddress('popup');
  if (GOING) return;
  (PAGE === 'writing' ? openDesk(scene, open) : Promise.resolve()).catch(function () {}).then(function () {
    if (GOING) return;
    if (PAGE !== 'writing' && KIND_WORDS.hasOwnProperty(open[0]) && open[1]) {
      openDetail(open[0], open[1]);
      if (DT.kind && tab !== DT.tab && tabsFor(DT.kind).some(function (x) { return x.id === tab; })) selectTab(tab);
    }
    NAV = false;
    syncViewUrl(); persistPrefs();   // (the view the story was left on)
    watchPopups(scheduleViewUrl);
    openPopup(popup);
    saidBefore();
  });
}
window.addEventListener('pageshow', function (ev) { if (ev.persisted && PAGE) { leaveAllowed = true; location.reload(); } });   // Back to a page the browser kept as it was: it may not have the edits made since
function goView(v) {   // one of the main views: chart, scenes board, relationships, table, writing
  var key = Object.keys(VIEW_KEYS).filter(function (k) { return VIEW_KEYS[k] === v; })[0] || v;
  if (goesTo(key)) return;
  if (v === 'write') { if (!WR) openWriting(); updateViewBtn(); return; }
  if (WR) leaveWriting();
  if (ADDON_VIEWS.some(function (x) { return x.key === v; })) { if (S.xview !== v) setXView(v); updateViewBtn(); return; }   // a view an add-on brings
  if (S.xview) setXView('');
  if (v === 'chart') { if (S.board) setBoard(false); if (S.rel) setRel(false); if (S.table) setTable(false); }
  else if (v === 'scenes') { if (!S.board) setBoard(true); }
  else if (v === 'rel') { if (!S.rel) setRel(true); }
  else if (v === 'table') { if (!S.table) setTable(true); }
  updateViewBtn();
}
function fileMenuItems() {   // the File menu (Export, Import and Compile open to the side; Autosave is in Site Settings). A third value: can it be done now? (else ⌘K leaves it out)
  return [['Review Unsaved Changes…', openReview, function () { return dirty; }],
    ['Rename Story…', renameStory]].concat(SERVER ? [['Restore a Previous Version…', openRestore]] : [], [
    null,
    ['Export', [['Export a Copy…', exportCopy], ['Export a Viewable Application Copy…', exportViewable], ['Export Story Bible or Script…', openBible]]],
    ['Import', [['Import a Copy…', function () { $('#fileIn').click(); }], ['Import Agent Suggestions…', function () { if (needAddon('ai-agents')) openSuggestions(); }, function () { return !missingAddon('ai-agents'); }]]],
    ['Compile', [['Compile to Manuscript (Reading Order)…', function () { compileManuscript('read'); }], ['Compile to Manuscript (Chronological Order)…', function () { compileManuscript('chrono'); }]]]]);
}
function openFileMenu(anchor) {
  var items = fileMenuItems();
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
function toolsMenuItems() {   // the same tools as the editing bar, always at hand
  return [['＋ Add a chapter', function () { addMoment(); }], ['Chapters…', openMoments], ['Locations…', openPlaces], ['Storylines…', function () { if (needAddon('storylines')) openPlotlines(); }, function () { return !missingAddon('storylines'); }], ['Characters…', openChars], ['Belongings…', openWeapons], ['Groups…', openGroups], ['Columns…', openAllColumns]];
}
function openToolsMenu(anchor) {
  var items = toolsMenuItems();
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
