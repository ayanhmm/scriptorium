var snapN = 0;
function sorted(v) { return JSON.stringify(v, function (k, x) { return isObj(x) ? Object.keys(x).sort().reduce(function (o, f) { o[f] = x[f]; return o; }, {}) : x; }); }
function sameText(a, b) { return a === b || (a !== undefined && a.length === b.length && sorted(JSON.parse(a)) === sorted(JSON.parse(b))); }   // (fields only in another order are no change)
function snap(prev) {   // the story now as pieces (text); a piece that did not change shares the previous snapshot's text, so history costs only what changed
  var pcs = toPieces(D, false), sn = { files: {}, n: ++snapN }; Object.keys(pcs).forEach(function (p) { if (p.indexOf('bodies/') === 0) recordParas(pcs[p]); });
  Object.keys(pcs).forEach(function (p) { var t = JSON.stringify(pcs[p], null, 1); sn.files[p] = prev && sameText(prev.files[p], t) ? prev.files[p] : t; });
  return sn;
}
function snapDoc(sn) { return fromPieces(parsePieces(sn.files)); }
function sameSnap(a, b) {
  var ka = Object.keys(a.files), kb = Object.keys(b.files);
  return ka.length === kb.length && ka.every(function (f) { return a.files[f] === b.files[f]; });
}
var hist = [snap(null)], future = [], histTimer = null, renderTimer = null, saveTimer = null, dirty = false, editSeq = 0, sentSeq = -1;
function setStatus(text, cls) {
  if (cls === 'err' && typeof AUTO === 'object' && AUTO.saving) {
    AUTO.saving = false;
    showAutoWarn(String(text).replace(/^NOT SAVED:\s*/, ''));
  } var s = $('#saveState');
  s.textContent = text;
  s.className = 'status' + (cls ? ' ' + cls : '');
  s.setAttribute('aria-busy', /^Saving… \d/.test(text) ? 'true' : 'false');   // screen readers hear "Saving…" and how it ended, not every file in between
  reviewHint(s);
  saveLook();
}
function saveLook() { showSaveButton(!dirty ? 'saved' : $('#saveState').classList.contains('err') ? 'failed' : 'unsaved'); }   // the Save button in the left menu
// "Unsaved changes ▸": a click shows them
function reviewHint(s) {
  var can = !!(APP && dirty && !saving);
  s.classList.toggle('canReview', can);
  s.title = s.textContent + (can ? ' (click to see them)' : '');
  if (can) { s.setAttribute('role', 'button'); s.tabIndex = 0; } else { s.removeAttribute('role'); s.removeAttribute('tabindex'); }   // (reachable by keyboard while there is something to review)
}
var HIST_BUDGET = 24000000;   // characters the undo history may hold (unchanged files are shared between steps, so this counts each step's own changes)
function histSize() {
  var n = 0;
  hist.forEach(function (sn, i) {
    var prev = hist[i - 1];
    Object.keys(sn.files).forEach(function (f) { if (!prev || prev.files[f] !== sn.files[f]) n += sn.files[f].length; });
  });
  return n;
}
function pushHistory() {
  var sn = snap(hist[hist.length - 1]);
  if (!sameSnap(hist[hist.length - 1], sn)) {
    hist.push(sn);
    if (hist.length > 100) hist.shift();
    while (hist.length > 2 && histSize() > HIST_BUDGET) hist.shift();
    future.length = 0;
  } updateUndo();
}
function idIntoSteps(id) {   // the first save gives the story its identity: that is not a change to undo
  hist.concat(future).forEach(function (sn) {
    var o = JSON.parse(sn.files['data.json']), m = o.meta || {};
    o.meta = Object.assign({ layout: 4, id: id }, m, { id: id }); sn.files['data.json'] = JSON.stringify(o, null, 1);
  });
}
function updateUndo() { if (dirty || DRAFT.id) draftSend(); var u = $('#undoBtn'), r = $('#redoBtn'); if (u) u.disabled = hist.length < 2; if (r) r.disabled = !future.length; }
function touch(o) {
  o = o || {};
  var sps = cleanSpans(D.moments, D.arcs, D.subarcs);
  D.arcs = sps.arcs;
  D.subarcs = sps.subarcs;
  purgeAppears();
  purgeArms();
  purgeScenePlaces();
  purgeSceneKeys();
  if (!o.noRender) {
    EXPLODED.clear();
    derive();
    clearTimeout(renderTimer);
    renderTimer = setTimeout(function () { renderAll(); }, o.now ? 0 : 120);
  }
  clearTimeout(histTimer); histTimer = setTimeout(pushHistory, o.now ? 0 : 600);
  scheduleSave();
}
function projectTitle() { return (D.meta && D.meta.title) || ''; }
function fileBase() { var t = projectTitle().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40); return t || 'story'; }
function updateTitle() {   // the name of the story (a piece of your data) is the heading, the window title and the page title
  var t = projectTitle(), h1 = $('#projTitle'); if (h1) { h1.textContent = t || 'Untitled story'; h1.classList.toggle('untitled', !t); }
  var page = pageName();   // the tab says the page, then the story: "Scenes · <story>"
  document.title = (page ? page + ' · ' : '') + (t || 'Untitled story');
}
function pageName() {   // the left menu's name for the view on screen ("Chart", "Scenes"…), or ''
  try { var k = viewKey(), v = storyViews().filter(function (x) { return x.key === k; })[0]; return v ? v.name : ''; } catch (e) { return ''; }
}
function renameStory() {
  if (!APP) return;
  var v = prompt('The name of your story:', projectTitle());
  if (v === null) return;
  D.meta.title = v.trim().slice(0, 120);
  touch({ now: true });
}
function renderAll() {
  updateTitle();
  updateRowsBtn();
  render();
  buildCast();
  buildFilters();
  if (S.table) buildTable();
  if (S.board && ADDONS['scene-board']) buildBoard();
  var xv = addonView(); if (xv) xv.build();   // a view an add-on brings (the map) is drawn again from the story as it is now
  updateHint();
  if (DT.kind) {
    if (!dInfo()) closeDetail();
    else buildDetailHead();
  }
  if (WR && (CIDX[WR.mid] === undefined || !scenesOfChapter(WR.mid).some(function (x) { return x.id === WR.sid; }))) leaveWriting();   // its chapter or scene is gone (Import a Copy, undo, deleting it): the desk closes, never left on, empty (review 2026-12-09 mac/web #34)
}
function scheduleSave() {   // a change was made: it waits for the person to press Save (nothing is written on its own)
  if (!APP) return;
  dirty = true; editSeq++; setStatus('Unsaved changes', 'warn'); updateSaveBtn();
}
function updateSaveBtn() {
  var b = $('#saveBtn');
  if (!b) return;
  b.disabled = !dirty;
  b.classList.toggle('dirty', !!dirty);
  saveLook();
  var st = $('#saveState');
  if (st) reviewHint(st);
}
