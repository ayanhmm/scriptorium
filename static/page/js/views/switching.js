/* ---------- the main views (the chart, the scene board, the connections page, the table) and the menus; the connections page and the scene board themselves are add-ons ---------- */
function relEnt(id) { return ENT.get(id) || WEP.get(id) || null; }
function relHas(id) { return ENT.has(id) || WEP.has(id); }
function setRel(on) {
  if (on && !needAddon('connections')) return;   // (the connections page is an add-on)
  if (on && S.board) setBoard(false); if (on && S.table) setTable(false); if (on && S.xview) setXView('');
  S.rel = on;
  updateViewBtn();
  document.body.classList.toggle('rel', on);
  $('#relView').hidden = !on;
  $('#relBtn').setAttribute('aria-pressed', String(on));
  $('#relBtn').textContent = on ? 'Chart' : 'Relationships';
  if (on) buildRel(); else { derive(); renderAll(); }
}
$('#relBtn').addEventListener('click', function () { setRel(!S.rel); });
/* Views an add-on brings (2026-12-09, the Maps add-on): the add-on describes its view once, with addOnView({ key, name, addon, el(), build(), zoom(f),
   describe(a, b) }); the core then lists it in View, gives it an address (?view=<key>), switches to it and away like its own views, draws it again after
   every change (undo, a merge, Import a Copy), and takes undo there when what it undoes is on it. Nothing in the core names the add-on. */
function addOnView(v) { if (v && typeof v.key === 'string' && !ADDON_VIEWS.some(function (x) { return x.key === v.key; })) ADDON_VIEWS.push(v); }
function addonView() { if (!S.xview) return null; for (var i = 0; i < ADDON_VIEWS.length; i++) if (ADDON_VIEWS[i].key === S.xview) return ADDON_VIEWS[i]; return null; }
function setXView(key) {   // key: an add-on view to show, or '' for none
  var nv = null;
  ADDON_VIEWS.forEach(function (x) { if (x.key === key) nv = x; });
  if (key && (!nv || !needAddon(nv.addon))) return;
  var cur = addonView();
  if (nv) { if (S.board) setBoard(false); if (S.rel) setRel(false); if (S.table) setTable(false); }
  if (cur && cur !== nv) { var ce = cur.el(); if (ce) ce.hidden = true; if (cur.left) cur.left(); }
  S.xview = nv ? nv.key : '';
  document.body.classList.toggle('xview', !!nv);
  if (nv) { var ne = nv.el(); if (ne) ne.hidden = false; nv.build(); } else { derive(); renderAll(); }
  updateViewBtn();
}
function setBoard(on) {
  if (on && !needAddon('scene-board')) return;   // (the scene board is an add-on)
  if (on && S.table) setTable(false);
  if (on && S.rel) setRel(false);
  if (on && S.xview) setXView('');
  S.board = on;
  updateViewBtn();
  document.body.classList.toggle('board', on);
  $('#boardView').hidden = !on;
  $('#scenesBtn').setAttribute('aria-pressed', String(on));
  $('#scenesBtn').textContent = on ? 'Chart' : 'Scenes';
  if (on) buildBoard(); else { derive(); renderAll(); }
}
$('#scenesBtn').addEventListener('click', function () { setBoard(!S.board); });
$('#storyBtn').addEventListener('click', function () { setStory(!S.story); });
$('#splitChk').addEventListener('change', function () { setSplit(this.checked); });
function rowsChapter() { return focusChapter() || (DT.kind === 'episode' ? DT.id : ''); }   // the chapter the button works on: the one in focus, else the one open in the details panel
function placesOfChapter(mid) {   // the places that go with a chapter: those it lists as appearing, where its people and belongings are at that point, and where anyone is placed in it
  var fen = D.details && D.details['episode:' + mid], fset = new Set(), fpl = {}, ft = CIDX[mid], best = {};
  ((fen && fen.appears) || []).forEach(function (a) { if (a.k === 'place') fpl[a.id] = 1; else fset.add(a.id); });
  D.keys.concat(D.wkeys).forEach(function (k) {
    var who = k.e || k.w, i = CIDX[k.m];
    if (i === undefined || i > ft || !fset.has(who) || k.p === undefined || k.s) return;
    if (!best[who] || i >= best[who].i) best[who] = { i: i, p: k.p };
  });
  Object.keys(best).forEach(function (w) { if (best[w].p) fpl[best[w].p] = 1; });
  D.keys.concat(D.wkeys).forEach(function (k) { if (k.m === mid && k.p) fpl[k.p] = 1; });   // and every place someone is put at in this chapter
  return fpl;
}
function placesFirst() {   // on request only: the chapter's places move to the top of the rows, in the order they had; undoable, and saved with the story like any change
  var mid = rowsChapter(); if (!mid || !APP) { toast('Focus on a chapter, or open one in the details panel, first.'); return; }
  var fpl = placesOfChapter(mid), first = D.places.filter(function (p) { return fpl[p.id]; }), rest = D.places.filter(function (p) { return !fpl[p.id]; });
  if (!first.length) { toast('No locations go with this chapter yet.'); return; }
  if (first.every(function (p, i) { return D.places[i] === p; })) { toast('This chapter’s locations are already at the top.'); return; }
  D.places = first.concat(rest); touch({ now: true });
  toast('Moved ' + first.length + ' location' + (first.length === 1 ? '' : 's') + ' of chapter ' + (CIDX[mid] + 1) + ' to the top. ⌘Z undoes it.');
}
$('#rowsBtn').addEventListener('click', placesFirst);
function updateRowsBtn() { var b = $('#rowsBtn'); if (!b) return; b.hidden = !APP; b.disabled = !rowsChapter(); }
// a read-only copy has no stories screen: the name is just shown
if (APP) $('#homeBtn').addEventListener('click', function () { toApp({ type: 'home' }); });
else {
  $('#homeBtn').classList.add('plain');
  $('#homeBtn .chev').hidden = true;
}
$('#viewBtn').addEventListener('click', function () { openViewMenu($('#viewBtn')); });
$('#toolsBtn').addEventListener('click', function () { openToolsMenu($('#toolsBtn')); });
function setTable(on) {
  if (on && S.board) setBoard(false);
  if (on && S.rel) setRel(false);
  if (on && S.xview) setXView('');
  S.table = on;
  updateViewBtn();
  if (on) buildTable();
  $('#tableBtn').setAttribute('aria-pressed', String(on));
  $('#tableBtn').textContent = on ? 'Chart' : 'Table';
  $('#work').hidden = on;
  $('#tableView').hidden = !on;
}
