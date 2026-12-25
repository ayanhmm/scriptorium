function enterWriting(mid, sid, force) {
  if (S.wrAll && anyUnloaded()) {
    if (failedUnread().length) { toast('Part of the story could not be read, so the entire script cannot be shown. Try again in a moment, or turn off Show entire script.'); return; }
    loadAll().then(function () { enterWriting(mid, sid, force); });
    return;
  }
  var wk = 'episode:' + (mid || (DT.kind === 'episode' ? DT.id : ''));
  if (mid && unread(wk)) {
    if (readFailed(wk)) { toast('That chapter’s text could not be read just now. Try again in a moment.'); return; }
    loadPieces([wk], true).then(function () { enterWriting(mid, sid, force); });
    return;
  }
  if (!APP) return; var pt = planTab(); if (!pt) { toast('Chapters have no Plot column, so there are no scenes to write.'); return; }
  if (!mid) {   // the chapter that is open (the scene you last worked in there, else its first); with nothing open, the first scene of the story
    mid = DT.kind === 'episode' ? DT.id : null;
    if (mid && !sid && DT.lastScene && DT.lastSceneMid === mid && scenesOfChapter(mid).some(function (x) { return x.id === DT.lastScene; })) sid = DT.lastScene;
    if (!mid || (!sid && !scenesOfChapter(mid).length)) { var f = flatScenes()[0]; if (f) { mid = f.mid; sid = f.sc.id; } }
  }
  if (!mid) { toast('Add a scene to a chapter first.'); return; }
  var l = scenesOfChapter(mid); if (!sid) sid = l[0] && l[0].id; if (!sid) { toast('This chapter has no scenes yet. Add one in its Plot tab first.'); return; }
  // the whole script is already on the page: just go to that scene
  if (WR && WR.all && S.wrAll && !force) {
    var cd = $('#dBody').querySelector('[data-sid="' + sid + '"][data-mid="' + mid + '"]');
    if (cd) {
      wrFocus(mid, sid, true);
      return;
    }
  }
  if (S.rel) setRel(false); if (S.board) setBoard(false); if (S.table) setTable(false); closePop();
  if (!(WR && WR.all && S.wrAll)) WRE = null;
  WR = { mid: mid, sid: sid, all: !!S.wrAll };
  document.body.classList.add('writing');
  wrFree = true;
  openDetail('episode', mid);
  selectTab(pt.id);
  wrFree = false;
  DT.editPlot = true;
  DT.closed.delete(sid);
  DT.focusEditor = sid;
  buildDetailBody();
  applyWrZoom(); wrLabels(); $('#wrOrder').value = S.story ? 'chrono' : 'read'; $('#wrAll').checked = !!S.wrAll;
  buildSceneBar(); updateViewBtn(); clearInterval(wrTimer); wrTimer = setInterval(wrUpdate, 500); wrUpdate();
}
function wrLabels() {   // the chapter and scene named at the top of the writing bar, and in the address
  scheduleViewUrl();
  var l = scenesOfChapter(WR.mid), ci = CIDX[WR.mid], sc = l.filter(function (x) { return x.id === WR.sid; })[0];
  $('#wrChap').textContent = chapTitle(ci, CH[ci]); $('#wrScene').textContent = (sc && sc.title) || 'Scene ' + (l.indexOf(sc) + 1);
}
function wrFocus(mid, sid, scroll) {   // whole-script mode: the scene being written changes without rebuilding the page, so the caret stays where it is
  if (!WR) return; if (scroll && WRE && WRE !== mid + '|' + sid) setScriptEdit(null);
  var moved = WR.mid !== mid || WR.sid !== sid; WR.mid = mid; WR.sid = sid; DT.kind = 'episode'; DT.id = mid; DT.lastScene = sid; DT.lastSceneMid = mid;
  var body = $('#dBody'); body.querySelectorAll('.ncard.wr.cur').forEach(function (c) { c.classList.remove('cur'); });
  var card = body.querySelector('[data-sid="' + sid + '"][data-mid="' + mid + '"]'); if (card) card.classList.add('cur');
  wrLabels(); wrUpdate();
  if (moved) { buildSceneBar(); if (WSIDE) buildWrSide(); }
  if (scroll && card) { wrUnfold(mid, sid); wrScrollTo(card); var fe = card.querySelector('.rte'); if (fe) caretEnd(fe); }
}
function wrZ() { return S.wrZoom || 1; }
function applyWrZoom() { $('#dBody').style.setProperty('--wrz', String(wrZ())); var l = $('#wrZoomLbl'); if (l) l.textContent = Math.round(wrZ() * 100) + '%'; }
function wrZoomTo(z, cy) {   // text size of the writing desk (pinch, or the buttons), keeping the line under the fingers in place
  var body = $('#dBody'), z0 = wrZ(), r = body.getBoundingClientRect(), py = cy === undefined ? r.height / 2 : cy - r.top, uy = (body.scrollTop + py) / z0;
  S.wrZoom = clamp(z, 0.6, 2.6); applyWrZoom(); body.scrollTop = uy * wrZ() - py;
}
function wrZoomBy(f) { wrZoomTo(wrZ() * f); persistPrefs(); }
function leaveWriting() {
  if (!WR) return;
  if (goesTo('chart')) return;
  WRE = null;
  clearInterval(wrTimer);
  var w = WR;
  WR = null;
  WSIDE = null;
  WHIST = [];
  WFWD = [];
  buildWrSide();
  document.body.classList.remove('writing');
  buildSceneBar();
  updateViewBtn();
  blurActive();
  DT.flashScene = w.sid;
  buildDetailBody();
  derive();
  renderAll();
}
function writingStep(dir) {   // the next / previous scene, in reading order or in chronological order
  var fl = orderedScenes();
  var i = fl.findIndex(function (f) { return f.mid === WR.mid && f.sc.id === WR.sid; }), t = fl[i + dir];
  if (!t) {
    toast(dir > 0 ? 'That is the last scene' + (S.story ? ' in chronological order.' : '.') : 'That is the first scene' + (S.story ? ' in chronological order.' : '.'));
    return;
  }
  blurActive(); enterWriting(t.mid, t.sc.id);
}
