/* ---------- the main views (the chart, the scene board, the connections page, the table) and the menus; the connections page and the scene board themselves are add-ons ---------- */
function relEnt(id) { return ENT.get(id) || WEP.get(id) || null; }
function relHas(id) { return ENT.has(id) || WEP.has(id); }
function setRel(on) {
  if (on && !needAddon('connections')) return;   // (the connections page is an add-on)
  if (on && S.board) setBoard(false); if (on && S.table) setTable(false);
  S.rel = on;
  updateViewBtn();
  document.body.classList.toggle('rel', on);
  $('#relView').hidden = !on;
  $('#relBtn').setAttribute('aria-pressed', String(on));
  $('#relBtn').textContent = on ? 'Chart' : 'Relationships';
  if (on) buildRel(); else { derive(); renderAll(); }
}
$('#relBtn').addEventListener('click', function () { setRel(!S.rel); });
function setBoard(on) {
  if (on && !needAddon('scene-board')) return;   // (the scene board is an add-on)
  if (on && S.table) setTable(false);
  if (on && S.rel) setRel(false);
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
// pinch (and ctrl + scroll) changes the text size on the writing desk
$('#wrExit').addEventListener('click', leaveWriting);
$('#wrJump').addEventListener('click', function () { openWrJump(this); });
$('#wrSideClose').addEventListener('click', function () {
  WSIDE = null;
  WHIST = [];
  WFWD = [];
  buildWrSide();
});
$('#wrSideBack').addEventListener('click', wrBack);
$('#wrSideFwd').addEventListener('click', wrForward);
$('#wrOrder').addEventListener('change', function () { setStory($('#wrOrder').value === 'chrono'); });
(function () {
  pinchZoom($('#detail'), { get: wrZ, set: function (z, ev) { wrZoomTo(z, ev.clientY); }, pow: 1.6, k: 0.012, when: function () { return !!WR; } });
  $('#wrZoomIn').addEventListener('click', function () { wrZoomBy(1.1); }); $('#wrZoomOut').addEventListener('click', function () { wrZoomBy(1 / 1.1); });
  $('#wrZoomLbl').addEventListener('click', function () { S.wrZoom = 1; applyWrZoom(); persistPrefs(); });
  document.addEventListener('mousedown', function (ev) {   // whole script: pressing anywhere outside the scene being edited goes back to reading
    if (!WR || !WR.all || !WRE) return; var t = ev.target; if (!t || !t.closest) return;
    if (t.closest('.ncard.wr.editing, #colPop, dialog, #ask, #toast, #tip, #pFormat, #pScene, #sceneBar, #wrSide, #writeBar')) return;
    setScriptEdit(null);
  }, true);
})();
$('#wrAll').addEventListener('change', function () {
  S.wrAll = $('#wrAll').checked;
  persistPrefs();
  if (WR) {
    blurActive();
    enterWriting(WR.mid, WR.sid, true);
  }
});
$('#viewBtn').addEventListener('click', function () { openViewMenu($('#viewBtn')); });
$('#toolsBtn').addEventListener('click', function () { openToolsMenu($('#toolsBtn')); });
$('#wrPrev').addEventListener('click', function () { writingStep(-1); });
$('#wrNext').addEventListener('click', function () { writingStep(1); });
document.addEventListener('keydown', function (ev) {
  if (WR && ev.key === 'Escape' && !document.querySelector('#colPop, dialog[open]')) {
    ev.preventDefault();
    leaveWriting();
  }
});
function setTable(on) {
  if (on && S.board) setBoard(false);
  if (on && S.rel) setRel(false);
  S.table = on;
  updateViewBtn();
  if (on) buildTable();
  $('#tableBtn').setAttribute('aria-pressed', String(on));
  $('#tableBtn').textContent = on ? 'Chart' : 'Table';
  $('#work').hidden = on;
  $('#tableView').hidden = !on;
}
function zoomBy(f) { G.colW = clamp(Math.round(G.colW * f), 18, 200); G.slotH = clamp(Math.round(G.slotH * f * 10) / 10, 5, 32); render(); persistPrefs(); }
/* Pinch on the trackpad zooms the chart around the fingers (Safari-style gesture events; ctrl + wheel is the same pinch in other browsers). */
var PINCH = null;
/* Pinch: the chart is really redrawn at the new size on every frame, and the spot under your fingers (a point in time, and a place within a row) is held still. */
function pinchAnchor(cx, cy) {
  var y = plot.scrollTop + cy, a = { u: (plot.scrollLeft + cx - LEFT) / G.colW, cx: cx, cy: cy, band: -2, f: 0, st: plot.scrollTop };
  if (y >= TOP) {
    for (var i = 0; i < BAND.length; i++) if (y < BAND[i].y0 + BAND[i].h) { a.band = i; a.f = (y - BAND[i].y0) / BAND[i].h; break; }
    if (a.band === -2) { a.band = -1; a.f = clamp((y - GONE.y0) / Math.max(GONE.h, 1), 0, 1); }
  }
  return a;
}
function pinchApply() {
  var P = PINCH; if (!P) return; P.queued = 0;
  var c0 = G.colW, s0 = G.slotH; G.colW = clamp(P.colW * P.f, 18, 200); G.slotH = clamp(P.slotH * P.f, 5, 32);
  if (G.colW === c0 && G.slotH === s0) return;
  render(); var a = P.a;
  plot.scrollLeft = LEFT + a.u * G.colW - a.cx;
  plot.scrollTop = a.band === -2 ? a.st : (a.band === -1 ? GONE.y0 + a.f * GONE.h : BAND[a.band].y0 + a.f * BAND[a.band].h) - a.cy;
  applySticky();
}
function pinchTo(scale, cx, cy) {
  if (!PINCH) {
    var c0 = G.colW, s0 = G.slotH;
    PINCH = { colW: c0, slotH: s0, f: 1, lo: Math.max(18 / c0, 5 / s0), hi: Math.min(200 / c0, 32 / s0), a: pinchAnchor(cx, cy), queued: 0 };
  }
  PINCH.f = clamp(scale, PINCH.lo, PINCH.hi);
  if (!PINCH.queued) { PINCH.queued = 1; requestAnimationFrame(pinchApply); setTimeout(function () { if (PINCH && PINCH.queued) pinchApply(); }, 34); }
}
function pinchEnd() { if (!PINCH) return; if (PINCH.queued) pinchApply(); PINCH = null; persistPrefs(); }
function pinchPoint(ev) {
  var r = plot.getBoundingClientRect();
  return { x: (ev.clientX === undefined ? r.left + r.width / 2 : ev.clientX) - r.left, y: (ev.clientY === undefined ? r.top + r.height / 2 : ev.clientY) - r.top };
}
plot.addEventListener('gesturestart', function (ev) { ev.preventDefault(); pinchEnd(); var pt = pinchPoint(ev); pinchTo(1, pt.x, pt.y); }, { passive: false });
plot.addEventListener('gesturechange', function (ev) {
  ev.preventDefault();
  if (!PINCH) {
    var pt = pinchPoint(ev);
    pinchTo(1, pt.x, pt.y);
  } pinchTo(Math.pow(ev.scale, 2.6), PINCH.a.cx, PINCH.a.cy);
}, { passive: false });
plot.addEventListener('gestureend', function (ev) { ev.preventDefault(); pinchEnd(); }, { passive: false });
var wheelEnd = 0;
plot.addEventListener('wheel', function (ev) {
  if (!ev.ctrlKey) return; ev.preventDefault();
  var pt = pinchPoint(ev); if (!PINCH) pinchTo(1, pt.x, pt.y);
  pinchTo(PINCH.f * Math.exp(-ev.deltaY * 0.035), PINCH.a.cx, PINCH.a.cy);
  clearTimeout(wheelEnd); wheelEnd = setTimeout(pinchEnd, 140);
}, { passive: false });
function zoomFit() {
  var aw = plot.clientWidth - LEFT - 30, ah = plot.clientHeight - TOP - G.goneH - G.bottom - 6, slots = 0, pad = 0;
  PLACES.forEach(function (p, i) { slots += Math.max(1, VISITORS[i].length); pad += 2 * G.padY; });
  G.colW = clamp(Math.floor(aw / Math.max(M, 1)), 18, 200);
  G.slotH = clamp(Math.floor(((ah - pad) / Math.max(slots, 1)) * 10) / 10, 5, 32);
  render(); plot.scrollLeft = 0; plot.scrollTop = 0; applySticky(); persistPrefs();
}
$('#editBtn2').addEventListener('click', function () { setEdit(!S.edit); });
$('#tableBtn').addEventListener('click', function () { setTable(!S.table); });
$('#focusBtn2').addEventListener('click', function () { setFocus(!UI.focus); });
$('#zIn').addEventListener('click', function () { zoomBy(1.15); });
$('#zOut').addEventListener('click', function () { zoomBy(1 / 1.15); });
$('#zFit').addEventListener('click', zoomFit);
// a browser also remembers it for the stories screen and for stories with no choice of their own
function setTheme(mode) {
  if (mode === 'light' || mode === 'dark') document.documentElement.setAttribute('data-theme', mode);
  else document.documentElement.removeAttribute('data-theme');
  if (SERVER) {
    try { localStorage.setItem('scriptorium:theme', mode === 'light' || mode === 'dark' ? mode : 'system'); } catch (e) {}
  } persistPrefs();
  renderAll();
}
try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { renderAll(); }); } catch (e) {}
if (APP && PREFS.theme) document.documentElement.setAttribute('data-theme', PREFS.theme);
// a story never set: the browser's last choice
else if (SERVER && PREFS.theme === undefined) {
  try {
    var gth = localStorage.getItem('scriptorium:theme');
    if (gth === 'light' || gth === 'dark') document.documentElement.setAttribute('data-theme', gth);
  } catch (e) {}
}
if (!APP) { $('#editBtn2').hidden = true; }
$('#saveBtn').hidden = !APP;
$('#saveBtn').addEventListener('click', saveNow);
updateSaveBtn();
setTimeout(runChecks, 1200);
setTimeout(startPresence, 1500);
autosaveLoad();
if (NATIVE) toApp({ type: 'state', autosave: AUTO.min });
$('#presence').addEventListener('click', function () { openPresence(this); });
window.addEventListener('pagehide', function () { if (PRES.timer) presenceTick(true); });
$('#saveState').addEventListener('click', function () { if (this.classList.contains('canReview')) openReview(); });
$('#saveState').addEventListener('keydown', function (ev) { if ((ev.key === 'Enter' || ev.key === ' ') && this.classList.contains('canReview')) { ev.preventDefault(); openReview(); } });
if (SERVER) {   // the browser version: the File menu button, shortcuts that do not clash with the browser's own, and a warning before leaving unsaved work
  $('#fileBtn').hidden = false; $('#fileBtn').addEventListener('click', function () { openFileMenu($('#fileBtn')); });
  var ALT = { KeyE: 'edit', KeyJ: 'board', KeyT: 'table', KeyW: 'writing', KeyB: 'blackout', KeyH: 'hide', KeyF: 'focus' };   // Alt (Option) + letter
  document.addEventListener('keydown', function (ev) {
    if (!ev.altKey || ev.metaKey || ev.ctrlKey || ev.shiftKey || !ALT[ev.code]) return;
    ev.preventDefault();
    window.__tlMenu(ALT[ev.code]);
  });
  // the browser asks before leaving with unsaved changes; nothing is written on its own
  window.addEventListener('beforeunload', function (ev) {
    if (dirty && !leaveAllowed) {
      ev.preventDefault();
      ev.returnValue = '';
    }
  });
  // ⌘S / Ctrl+S saves (instead of the browser's Save Page)
  document.addEventListener('keydown', function (ev) {
    if ((ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && String(ev.key).toLowerCase() === 's') {
      ev.preventDefault();
      saveNow();
    }
  });
}
function viewZoom(f) {   // zoom in (f > 1), out (f < 1) or back to fit (f = 0), on whatever view is showing
  if (WR) { if (f) wrZoomBy(f > 1 ? 1.1 : 1 / 1.1); else { S.wrZoom = 1; applyWrZoom(); persistPrefs(); } }
  else if (S.rel && ADDONS.connections) { if (f) relZoomBy(f); else relFit(); }
  else if (S.board && ADDONS['scene-board']) { if (f) boardZoomBy(f); else boardFit(); }
  else { if (f) zoomBy(f); else zoomFit(); }
}
function undoOrRedo(cmd) {   // in a text box: that box's own undo; elsewhere: the story's
  var ae = document.activeElement;
  if (ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable)) { document.execCommand(cmd); if (RTE_ACTIVE) RTE_ACTIVE.commit(); }
  else if (APP) { if (cmd === 'undo') undo(); else redo(); }
}
var MENU_CMDS = {   // what each menu command does (the Mac app's menu bar, the browser's keys and the page's own menus send these)
  blackout: function () { if (RTE_ACTIVE) RTE_ACTIVE.exec('bold'); else toggleBlackSelected(); },
  hide: function () { toggleHideSelected(); },
  edit: function () {
    if (S.board || S.rel || S.table || WR) toast('Edit works on the timeline chart: switch to it with View ▸ Timeline Chart.');
    else setEdit(!S.edit);
  },
  search: function () { openSearch(); }, rename: function () { renameStory(); },
  board: function () { if (WR) goView('scenes'); else setBoard(!S.board); },   // from the writing desk: leave it first, as the View menu does
  table: function () { if (WR) goView('table'); else setTable(!S.table); },
  writing: function () { if (WR) leaveWriting(); else enterWriting(); },
  bible: function () { openBible(); }, save: function () { saveNow(); }, review: function () { openReview(); }, suggestions: function () { openSuggestions(); },
  export: function () { exportCopy(); }, exportview: function () { exportViewable(); }, import: function () { $('#fileIn').click(); },
  undo: function () { undoOrRedo('undo'); }, redo: function () { undoOrRedo('redo'); },
  focus: function () { setFocus(!UI.focus); },
  zoomin: function () { viewZoom(1.15); }, zoomout: function () { viewZoom(1 / 1.15); }, zoomfit: function () { viewZoom(0); }
};
window.__tlMenu = function (cmd) {
  if (cmd.indexOf('theme:') === 0) return setTheme(cmd.slice(6));
  if (cmd.indexOf('compile:') === 0) return compileManuscript(cmd.slice(8));
  if (cmd.indexOf('autosave') === 0) return setAutosave(cmd === 'autosave' ? (AUTO.on ? 0 : 5) : autoMinutes(cmd.slice(9)));
  if (MENU_CMDS.hasOwnProperty(cmd)) MENU_CMDS[cmd]();
};
if (window.__TL_TEST) window.__tlTest = {   // helpers for the checks only: made only in the checks' mode (the Mac app says so), never in the real page
  rename: function (kind, id, name) {   // as the Characters and Belongings dialogs do; resolves when done (after reading the text, if it had to)
    return new Promise(function (res) { var r = kind === 'weapon' ? renameWeapon(id, name, res) : renameEntity(id, name, res); if (r !== 'reading') res(r); });
  },
  importCopy: function (doc) { return importCopy(validateData(doc)); }, unreadWhy: function () { return unreadWhy(); }, roomForNote: function (k) { return roomForNote(D.details[k]); },
  entityCard: function (k, id) { var b = h('div'); wrEntity(b, { k: k, id: id }); return b.textContent; }, queueAfterSaved: function (fn) { afterSaved.push(fn); }, mergePending: function () { return MERGE_PENDING; }, remove: function (kind, id) { if (kind === 'weapon') removeWeapon(id); else removeEntityNow(id); }, unread: unread, textCuts: function () { return textCuts(D); }, status: function () { return ($('#saveState') || {}).textContent || ''; },
  cell: function (t, ri) {
    var r = svg.getBoundingClientRect();
    return { x: r.left + X(t), y: r.top + (ri === 'gone' ? GONE.y0 + GONE.h / 2 : BAND[ri].y0 + BAND[ri].h / 2) };
  },
  point: function (t, ri, slot) {
    var r = svg.getBoundingClientRect();
    return { x: r.left + X(t), y: r.top + BAND[ri].y0 + G.padY + (slot || 0) * G.slotH + G.slotH / 2 };
  },
  geo: function () { return { LEFT: LEFT, TOP: TOP, colW: G.colW, slotH: G.slotH, bands: BAND.length, M: M, height: TOTAL_H }; },
  flush: function () { clearTimeout(renderTimer); clearTimeout(histTimer); pushHistory(); renderAll(); },
  history: function () {
    return {
      n: hist.length, future: future.length, sizes: hist.map(function (s) {
        var d = snapDoc(s);
        return d.keys.length + '/' + d.wkeys.length + '/' + d.moments.length;
      }), fut: future.map(function (s) {
        var d = snapDoc(s);
        return d.keys.length + '/' + d.wkeys.length + '/' + d.moments.length;
      })
    };
  },
  ask: function (m, l) { askFlash(m, l, function () {}); }, toast: toast, snap: function (name) {
    return new Promise(function (res) {
      window.__snapDone = res;
      toApp({ type: 'snapshot', name: name });
    });
  }, detail: function () { return { kind: DT.kind, id: DT.id, tab: DT.tab }; }, save: function () {
    touch({ noRender: true });
    saveToApp();
  }, savedText: function (p) { return SAVED[p]; }, stampOf: function (p) { return STAMPS[p]; }, whoOf: function (p) { return WHO[p]; }, newId: function (x) { return newId(x); }, histDiff: function () {
    var a = hist[hist.length - 2], b = hist[hist.length - 1];
    if (!a || !b) return null;
    return {
      index: false, files: Object.keys(b.files).filter(function (f) { return a.files[f] !== b.files[f]; }).concat(Object.keys(a.files).filter(function (f) { return !(f in b.files); }))
    };
  }, histN: function () { return hist.length; }, keepTexts: function (n) { KEEP_TEXTS = n; }, trim: trimTexts, histBudget: function (n) { HIST_BUDGET = n; }, histSize: histSize, whole: function () {
    return withWhole(function () { return JSON.stringify(D); });
  }, search: openSearch, fp: function (p) { return FP[p]; }, fingerprint: fingerprint, host: hostCall, checks: runChecks, merged: function (p) { return (MERGED[p] || []).slice(); }, review: openReview, changes: function () { return unsavedChanges(); }, paras: function (key, loc) {
    var p = toPieces({
      version: 4, meta: {}, details: (function () {
        var o = {};
        o[key] = D.details[key];
        return o;
      })()
    }, false)['bodies/' + pieceName(key)];
    return p ? getAt(p, loc) : null;
  }, load: function (keys) { return loadPieces(keys, true); }, loadAll: loadAll, loaded: function (k) { return BODY_LOADED[k] !== false && SNAPS_LOADED[k] !== false; }, edit: function () { touch({ noRender: true }); }, dirty: function () { return !!dirty; }, order: function () {
    return orderedScenes().map(function (f) { return f.mid + ':' + f.sc.id; });
  }, reading: function () {
    return flatScenes().map(function (f) { return f.mid + ':' + f.sc.id; });
  }, cols: function () {
    return COLS.map(function (c) { return c.id + ':' + (c.sid || ''); });
  }, story: function () { return !!S.story; }, viewKey: viewKey, viewHref: viewHref, openTab: function (kind, id, type) {
    openDetail(kind, id);
    var t = tabsFor(kind).filter(function (x) { return x.type === type; })[0];
    if (t) selectTab(t.id);
  }, sendImage: sendImage, addFiles: addImageFiles,
  bible: function () { return renderBible(buildBible({ fmt: 'md', mode: 'bible', parts: BIBLE.parts, from: 0, to: NCH - 1 }), 'md', false); }, searchDocs: function () { return searchDocs(); },
  fsTip: function (el, id) { return showFsTip(el, id); }, fsGo: function (id, el) { return goFsAnchor(id, el); },
  fileMenu: function () { openFileMenu($('#fileBtn')); }, autoSaving: function (v) { AUTO.saving = !!v; },
  idle: function (ms) {
    if (ms !== undefined) IDLE_MS = ms;
    return trimIdle();
  }, autosave: function (ms, on) {
    if (ms !== undefined) AUTOSAVE_MS = ms;
    if (on !== undefined) {
      AUTO.on = on;
      AUTO.since = 0;
    } autosaveTick();
    return { on: AUTO.on, min: AUTO.min, since: AUTO.since, saving: AUTO.saving };
  }, lastUse: function (k, t) {
    if (t !== undefined) LAST_USE[k] = t;
    return LAST_USE[k];
  },
  presence: function (leave) { return presenceTick(leave); }, presId: function () { return PRES.id; },
  snapCompare: function (sc, sn, other) { openSnapDiff(sc, sn, other || ''); },
  data: function () { return D; }, state: function () { return { edit: S.edit, armed: S.armed, collapsed: UI.collapsed, focus: UI.focus }; }
};

