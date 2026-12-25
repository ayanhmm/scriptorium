if (window.__TL_TEST) window.__tlTest = {   // helpers for the checks only: made only in the checks' mode (the Mac app says so), never in the real page
  rename: function (kind, id, name) {   // as the Characters and Belongings dialogs do; resolves when done (after reading the text, if it had to)
    return new Promise(function (res) { var r = kind === 'weapon' ? renameWeapon(id, name, res) : renameEntity(id, name, res); if (r !== 'reading') res(r); });
  },
  importCopy: function (doc) { return importCopy(validateData(doc)); }, unreadWhy: function () { return unreadWhy(); }, roomForNote: function (k) { return roomForNote(D.details[k]); },
  entityCard: function (k, id) { var b = h('div'); if (ADDONS['writing-desk']) wrEntity(b, { k: k, id: id }); return b.textContent; }, queueAfterSaved: function (fn) { afterSaved.push(fn); }, mergePending: function () { return MERGE_PENDING; }, remove: function (kind, id) { if (kind === 'weapon') removeWeapon(id); else removeEntityNow(id); }, unread: unread, textCuts: function () { return textCuts(D); }, status: function () { return ($('#saveState') || {}).textContent || ''; },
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
  }, goPage: goPage, dropDraft: draftDrop, draftKept: draftKept, histN: function () { return hist.length; }, keepTexts: function (n) { KEEP_TEXTS = n; }, trim: trimTexts, histBudget: function (n) { HIST_BUDGET = n; }, histSize: histSize, whole: function () {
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
  }, sendImage: ADDONS.pictures ? sendImage : null, addFiles: ADDONS.pictures ? addImageFiles : null,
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

