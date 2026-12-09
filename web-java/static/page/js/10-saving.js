/* ---------- editing: history, saving ---------- */
/* ---------- how a story is kept on disk (layout 4) ----------
   A story is a set of small JSON files, each about one thing, so that several people sharing a story folder rarely touch the same file, and a save writes only what changed:
   data.json (the title and settings); index/chapters.json, index/cast.json, index/places.json, index/belongings.json, index/storylines.json, index/links.json, index/maps.json (maps and your own pieces for them);
   chart/<chapter>.json (the positions in one chapter); entries/<kind>--<id>.json (one chapter, character, belonging or location: its scenes' titles, status, place, storylines,
   time, a word count and a preview; its notes' titles; pictures; appearances); bodies/<kind>--<id>.json (its text); snaps/<kind>--<id>.json (its scenes' snapshots).
   Each file saved says who saved it and when (_by, _at). Before a file is written it is checked: if someone else changed it since it was read, the two changes are merged item by
   item, and only a field you both changed is a conflict, which you settle. Undo history keeps the same pieces (sharing the text of every piece a step did not touch), and is
   rebased when someone else's change is merged in, so undo takes back only your own changes. */
function areas() { return [['index/chapters.json', ['moments', 'arcs', 'subarcs']], ['index/cast.json', ['groups', 'entities']], ['index/places.json', ['places']], ['index/belongings.json', ['weapons']], ['index/storylines.json', ['plotlines']], ['index/links.json', ['links', 'relations', 'relpos']], ['index/maps.json', ['maps', 'mapPieces']]]; }
function pieceName(key) {
  var i = key.indexOf(':'), id = key.slice(i + 1);
  var enc = /^[A-Za-z0-9_-]{1,20}$/.test(id) ? id : encodeURIComponent(id).replace(/[!'()*~.]/g, function (c) { return '%' + c.charCodeAt(0).toString(16).toUpperCase(); });
  // too long for a file name once encoded (a name in Devanagari or Cyrillic grows 6 to 9 times): named by its fingerprint instead ("x." never starts an encoded name)
  if (enc.length > 180) {   // (its own small hash, FNV-1a twice: fingerprint() is not ready yet while the story is first put together)
    var a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
    for (var j = 0; j < id.length; j++) { var c = id.charCodeAt(j); a = Math.imul(a ^ c, 0x01000193) >>> 0; b = Math.imul(b ^ c, 0x01000193 + 0x1000) >>> 0; }
    enc = 'x.' + ('0000000' + a.toString(16)).slice(-8) + ('0000000' + b.toString(16)).slice(-8);
  }
  return key.slice(0, i) + '--' + enc + '.json';
}
function toPieces(doc, cache) {   // a whole story -> { path: object }. cache: put each scene's word count and preview in its entries/ file (what is written to disk)
  var out = {}, used = { details: 1, keys: 1, wkeys: 1, meta: 1, version: 1 }, m0 = doc.meta || {}, data = { version: doc.version, meta: { layout: 4 } };
  ['id', 'title', 'source'].forEach(function (f) { if (m0[f] !== undefined && m0[f] !== '') data.meta[f] = m0[f]; });
  areas().forEach(function (a) { var o = {}; a[1].forEach(function (f) { used[f] = 1; if (doc[f] !== undefined) o[f] = doc[f]; }); out[a[0]] = o; });
  if (!(doc.maps && doc.maps.length) && !(doc.mapPieces && doc.mapPieces.length) && (SAVED || {})['index/maps.json'] === undefined && (STAMPS || {})['index/maps.json'] === undefined) delete out['index/maps.json'];   // a story with no maps gets no maps file (only one that has, or had, a map keeps it); (SAVED and STAMPS are filled in later, as the page opens)
  Object.keys(doc).forEach(function (f) { if (!used[f]) data[f] = doc[f]; });
  out['data.json'] = data;
  var ch = {}, chart = function (m) {
    var p = 'chart/' + (typeof m === 'string' && /^[A-Za-z0-9_-]{1,20}$/.test(m) ? m : '_') + '.json';
    return ch[p] || (ch[p] = { keys: [], wkeys: [] });
  };
  (doc.keys || []).forEach(function (k) { chart(k.m).keys.push(k); }); (doc.wkeys || []).forEach(function (k) { chart(k.m).wkeys.push(k); });
  Object.keys(ch).forEach(function (p) { out[p] = ch[p]; });
  var det = doc.details || {};
  Object.keys(det).forEach(function (k) {
    var e = det[k] || {}, m = { key: k }, txt = Object.assign({}, e.text || {}), body, sn = { key: k, scenes: {} }, hasBody, hasSnaps = false, nm = pieceName(k), unreadB = BODY_LOADED[k] === false, unreadS = SNAPS_LOADED[k] === false, cc = SCACHE[k] || {};
    delete txt.__unloaded;
    Object.keys(txt).forEach(function (tid) { txt[tid] = paraList(txt[tid], PARAS[k + '|t|' + tid]); });
    body = { key: k, text: txt, notes: {}, scenes: {} };
    hasBody = Object.keys(txt).length > 0;
    Object.keys(e).forEach(function (f) { if (f !== 'text' && f !== 'notes' && f !== 'scenes') m[f] = e[f]; });
    m.notes = (e.notes || []).map(function (n) {
      var o = {};
      Object.keys(n).forEach(function (f) { if (f !== 'text' && f !== 'comments') o[f] = n[f]; });
      var nb = { text: paraList(n.text || '', PARAS[k + '|n|' + n.id]) };
      if (n.comments) nb.comments = n.comments;
      body.notes[n.id] = nb;
      hasBody = true;
      return o;
    });
    m.scenes = {};
    Object.keys(e.scenes || {}).forEach(function (tid) {
      m.scenes[tid] = (e.scenes[tid] || []).map(function (sc) {
        var o = {}; Object.keys(sc).forEach(function (f) { if (f !== 'text' && f !== 'snaps' && f !== 'words' && f !== 'preview') o[f] = sc[f]; });
        if (cache) {
          var cv = unreadB && cc[tid] && cc[tid][sc.id];
          o.words = cv ? cv.words : wordCount(sc.text || '');
          o.preview = cv ? cv.preview : sceneSnippet(sc).slice(0, 300);
        }
        (body.scenes[tid] = body.scenes[tid] || {})[sc.id] = paraList(sc.text || '', PARAS[k + '|s|' + tid + '|' + sc.id]); hasBody = true;
        if (sc.snaps && sc.snaps.length) { (sn.scenes[tid] = sn.scenes[tid] || {})[sc.id] = sc.snaps; hasSnaps = true; }
        return o;
      });
    });
    out['entries/' + nm] = m;
    if (hasBody && !unreadB) out['bodies/' + nm] = body;   // not read yet: left as it is on disk
    if (hasSnaps && !unreadS) out['snaps/' + nm] = sn;
  });
  return out;
}
function fromPieces(pcs) {   // { path: object } -> the whole story (the shape the page works on, and a backup is written in). The objects are used, not copied.
  var data = pcs['data.json'] || {}, doc = {}, det = {};
  Object.keys(data).forEach(function (f) { if (!META_F[f]) doc[f] = data[f]; });
  doc.meta = Object.assign({}, data.meta || {}); delete doc.meta.layout;
  areas().forEach(function (a) { var o = pcs[a[0]] || {}; a[1].forEach(function (f) { if (o[f] !== undefined) doc[f] = o[f]; }); });
  ['moments', 'groups', 'entities', 'places', 'weapons', 'plotlines'].forEach(function (f) { if (!Array.isArray(doc[f])) doc[f] = []; });
  var order = {}; doc.moments.forEach(function (m, i) { order['chart/' + m.id + '.json'] = i; });
  doc.keys = []; doc.wkeys = [];
  Object.keys(pcs).filter(function (p) { return p.indexOf('chart/') === 0; }).sort(function (a, b) {
    var x = order[a] === undefined ? 1e9 : order[a], y = order[b] === undefined ? 1e9 : order[b];
    return x - y || (a < b ? -1 : a > b ? 1 : 0);
  })
    .forEach(function (p) { doc.keys = doc.keys.concat(pcs[p].keys || []); doc.wkeys = doc.wkeys.concat(pcs[p].wkeys || []); });
  Object.keys(pcs).forEach(function (p) {
    if (p.indexOf('entries/') === 0 && typeof pcs[p].key === 'string' && KEY_OK.test(pcs[p].key)) {
      var e = {};
      Object.keys(pcs[p]).forEach(function (f) { if (f !== 'key' && !META_F[f]) e[f] = pcs[p][f]; });
      det[pcs[p].key] = e;
    }
  });
  Object.keys(pcs).forEach(function (p) {
    var o = pcs[p]; if (typeof o.key !== 'string' || !KEY_OK.test(o.key)) return; var e = det[o.key] || (det[o.key] = {});
    if (p.indexOf('bodies/') === 0) {
      applyBody(e, o, o.key);
    } else if (p.indexOf('snaps/') === 0) applySnaps(e, o);
  });
  Object.keys(det).forEach(function (k) {
    var e = det[k], unread = BODY_LOADED[k] === false && !pcs['bodies/' + pieceName(k)];
    if (!e.text) e.text = {}; if (unread) e.text.__unloaded = 'x';   // not read yet: a marker, so it is never mistaken for an empty entry (it is never written)
    (e.notes || []).forEach(function (n) { if (typeof n.text !== 'string') n.text = ''; });
    entryScenes(e, function (sc, tid) {
      if (unread && typeof sc.words === 'number') ((SCACHE[k] = SCACHE[k] || {})[tid] = SCACHE[k][tid] || {})[sc.id] = { words: sc.words, preview: sc.preview || '' };
      delete sc.words;
      delete sc.preview;
      if (typeof sc.text !== 'string') sc.text = '';
    });
  });
  doc.details = det; return doc;
}
function parsePieces(texts) { var o = {}; Object.keys(texts).forEach(function (p) { o[p] = JSON.parse(texts[p]); }); return o; }
var snapN = 0;
function snap(prev) {   // the story now as pieces (text); a piece that did not change shares the previous snapshot's text, so history costs only what changed
  var pcs = toPieces(D, false), sn = { files: {}, n: ++snapN }; Object.keys(pcs).forEach(function (p) { if (p.indexOf('bodies/') === 0) recordParas(pcs[p]); });
  Object.keys(pcs).forEach(function (p) { var t = JSON.stringify(pcs[p], null, 1); sn.files[p] = prev && prev.files[p] === t ? prev.files[p] : t; });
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
}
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
function updateUndo() { var u = $('#undoBtn'), r = $('#redoBtn'); if (u) u.disabled = hist.length < 2; if (r) r.disabled = !future.length; }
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
var lastTitleSent = null;
function updateTitle() {   // the name of the story (a piece of your data) is the heading, the window title and the page title
  var t = projectTitle(), h1 = $('#projTitle'); if (h1) { h1.textContent = t || 'Untitled story'; h1.classList.toggle('untitled', !t); }
  document.title = (t ? t + ' · ' : '') + APP_NAME; if (APP && t !== lastTitleSent) { lastTitleSent = t; toApp({ type: 'state', title: t }); }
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
  var st = $('#saveState');
  if (st) reviewHint(st);
}
/* What is on disk, as pieces: SAVED (text, without the _by/_at stamp), STAMPS (the host's stamp of each file, compared before writing) and WHO (who saved it, when).
   A story opened from an older layout has none: its first save writes every piece (and the host keeps it whole as a backup first). */
var LOADED_SPLIT = !!PIECES_IN, LEGACY_DETAILS = !LOADED_SPLIT && !!(EMBEDDED.meta && (EMBEDDED.meta.layout === 2 || EMBEDDED.meta.layout === 3) || (EMBEDDED.details && Object.keys(EMBEDDED.details).length > 0));
var DAMAGED_OPEN = [];   // files that could not be read at opening (cut short by a syncing service, edited by hand)
var SAVED = {}, STAMPS = {}, WHO = {}, FRESH = !LOADED_SPLIT, sessionBackedUp = false, forceBackup = false, WRITER = '';
var OPENED_TEXT = FRESH ? JSON.stringify(D) : null;   // the story as this page opened it, while it was still one file: what a refused first save is merged against (review 2026-12-09 mac/web #1)
// files not read yet: their stamps, to check them when they are read, written or removed
if (PIECES_IN) {
  Object.keys(PIECES_IN.stamps || {}).forEach(function (p) { if (!(p in PIECES_IN.files) && PATHKEY[p]) STAMPS[p] = PIECES_IN.stamps[p] || null; });
  Object.keys(PIECES_IN.files).forEach(function (p) {
    try {
      var o = JSON.parse(PIECES_IN.files[p]);
      WHO[p] = { by: o._by || '', at: o._at || '' };
      stripMeta(o);
      SAVED[p] = JSON.stringify(o, null, 1);
      STAMPS[p] = (PIECES_IN.stamps || {})[p] || null;
    } catch (e) { STAMPS[p] = (PIECES_IN.stamps || {})[p] || null; DAMAGED_OPEN.push(p); }
  });
  if (DAMAGED_OPEN.length) setTimeout(function () { toast('Some of the story’s files are damaged and were left out: ' + DAMAGED_OPEN.slice(0, 3).join(', ') + (DAMAGED_OPEN.length > 3 ? ' and ' + (DAMAGED_OPEN.length - 3) + ' more' : '') + '. They are left as they are on disk; a save that rewrites one keeps the damaged copy among its earlier versions.'); }, 900);
  PIECES_IN.files = null;
  // compared as the page would write them, so a file written by an older version is not rewritten just to tidy it
  try {
    var norm = toPieces(validateData(D), true);
    Object.keys(norm).forEach(function (p) { if (p in SAVED) SAVED[p] = JSON.stringify(norm[p], null, 1); });
  } catch (e) {}
}
// a drag just ended: the click it makes is not a click
function swallowClick() {
  suppressClick = true;
  setTimeout(function () { suppressClick = false; }, 60);
}
// the writer's name if known, never asking
function knownWriter() {
  var n = String((SERVER && SERVER.writer) || window.__TL_WRITER || '').trim();
  if (!n) {
    try { n = (localStorage.getItem('scriptorium:writer') || '').trim(); } catch (e) {}
  } return n.slice(0, 60);
}
function writerName() {   // who is saving: the Mac's or the computer's user name, or (website) a name asked once and remembered in this browser
  if (WRITER) return WRITER;
  WRITER = knownWriter();
  if (!WRITER && SERVER && SERVER.web) {
    var v = prompt('Your name, saved with your changes so that others who share this story can see who changed what:', '');
    WRITER = String(v || '').trim().slice(0, 60);
  }
  WRITER = WRITER || 'Someone'; try { localStorage.setItem('scriptorium:writer', WRITER); } catch (e) {}
  return WRITER;
}
/* Saving goes file by file: one small request per changed file, so that no single request (over a network, to the local server or to Google Drive) is large.
   begin checks every file's stamp first (nothing is written if someone else changed one: it is read, merged and the save starts again); then each changed file is
   written (data.json last) and each gone file removed, each checked again; end updates the stories screen's card. */
var hostSeq = 0, hostWait = {}, saving = false, saveAgainAfter = false, afterSaved = [], LOCK = null, busyTries = 0;
function stripMeta(o) { if (o && typeof o === 'object') Object.keys(META_F).forEach(function (f) { delete o[f]; }); return o; }
function parentsOfText(t) {
  var o;
  try { o = JSON.parse(t); } catch (e) { return []; } return o && typeof o === 'object' ? [o._parent].concat(Array.isArray(o._merged) ? o._merged : []).filter(function (x) { return typeof x === 'string'; }) : [];
}
window.__tlReply = function (token, res) { var cb = hostWait[token]; delete hostWait[token]; if (cb) cb(res || {}); };
function baseFromOpening() {   // review 2026-12-09 mac/web #1: what this page started from, as the base of the merge (without it, both sides' versions of every line were kept, and deletions came back)
  if (!OPENED_TEXT) return;
  var op; try { op = toPieces(validateData(JSON.parse(OPENED_TEXT)), true); } catch (e) { return; }
  Object.keys(op).forEach(function (p) { if (!(p in SAVED)) SAVED[p] = JSON.stringify(op[p], null, 1); });
  OPENED_TEXT = null;
}
function hostCall(msg) {   // one small request to the host: the Mac app, the local server, or (website) the folder or Google Drive
  return new Promise(function (res) {
    if (SERVER && SERVER.web) {
      window.WS.ready().then(function () { return window.WS.call(SERVER.story, msg); }).then(res, function (e) { res({ ok: false, error: (e && e.message) || 'the folder could not be used' }); });
      return;
    }
    if (SERVER) {
      serverApi('/api/call/' + encodeURIComponent(SERVER.story), JSON.stringify(msg)).then(res, function () { res({ ok: false, error: 'the local server cannot be reached (is it still running?)' }); });
      return;
    }
    var t = 'h' + (++hostSeq);
    hostWait[t] = res;
    if (!toApp(Object.assign({ type: 'call', token: t }, msg))) {
      delete hostWait[t];
      res({ ok: false, error: 'the app could not be reached' });
    }
  });
}
function readConflicts(paths) {   // someone else's current version of these files, to merge
  var conf = {}; return paths.reduce(function (p, path) { return p.then(function () { return hostCall({ op: 'read', path: path }).then(function (r) {
    if (!r || !r.ok) throw new Error((r && r.error) || 'a file could not be read to merge it');   // a failed read is not "they removed it": merging on it could drop your file
    conf[path] = { text: r.text == null ? null : r.text, stamp: r.stamp || null, fp: r.fp || null };
  }); }); }, Promise.resolve()).then(function () { return conf; });
}
// the files of entries deleted before their text was read: a save takes them away too (and Review Unsaved Changes lists them)
function goneUnread(clean, have) {
  var out = [];
  if (!FRESH) Object.keys(STAMPS).forEach(function (p) {
    var k = PATHKEY[p];
    if (k && !(p in have) && !(p in SAVED) && !(clean.details || {})[k]) out.push(p);
  });
  return out;
}
// what a save would write and remove now (Review Unsaved Changes lists the same): the pieces, their text, the files changed (or to be written anyway: FORCE), the
// files no longer in the story, and those of entries deleted before their text was read
function pendingFiles(clean) {
  var pcs = toPieces(clean, true), texts = {}, writes = [], removed = [];
  Object.keys(pcs).forEach(function (p) { texts[p] = JSON.stringify(pcs[p], null, 1); if (FRESH || texts[p] !== SAVED[p] || FORCE[p]) writes.push(p); });
  if (!FRESH) Object.keys(SAVED).forEach(function (p) { if (!(p in texts)) removed.push(p); });
  return { pcs: pcs, texts: texts, writes: writes, removed: removed, gone: goneUnread(clean, texts) };
}
// a save that did not go through: said in the top bar, and told to the Mac app, which may be waiting on it to quit or close the window
var MERGE_PENDING = false, GONE_KEPT = {};   // GONE_KEPT: files of entries deleted unread, read into the undo steps first ('keep': damaged, so left on disk)
// before a save removes the files of entries deleted unread, their texts are read into the undo steps that still hold those entries (Undo then brings them back whole);
// a file that cannot be read stops the save; one that is damaged is left on disk, not removed
function keepGoneTexts(paths) {
  saving = true; setStatus('Saving…');
  paths.reduce(function (pr, p) {
    return pr.then(function () {
      return hostCall({ op: 'read', path: p }).then(function (r) {
        if (!r || !r.ok) throw new Error((r && r.error) || 'no answer');
        var k = PATHKEY[p], ok = r.text == null;
        if (r.text != null) { try { ok = isObj(JSON.parse(r.text)); } catch (x) { ok = false; } }
        GONE_KEPT[p] = ok ? true : 'keep';
        if (r.text == null || !ok || !k) return;
        [hist, future].forEach(function (list) {
          list.forEach(function (sn) { if (sn.files['entries/' + pieceName(k)] && sn.files[p] === undefined) sn.files[p] = r.text; });
        });
      });
    });
  }, Promise.resolve()).then(function () { saving = false; saveToApp(); }, function (e) {
    saving = false;
    saveFailed('the text of something you deleted could not be read before its file was removed (' + e.message + '); try again in a moment');
    updateSaveBtn();
  });
}   // MERGE_PENDING: the merge window is open and waits for the person   // why the save just asked for could not start (read by the Mac app's __tlFlush)
function saveFailed(msg) {
  afterSaved = [];   // (going back to the stories, waiting on this save, does not happen later on some other save)
  setStatus('NOT SAVED: ' + msg, 'err');
  if (NATIVE) toApp({ type: 'saveEnded', ok: false, msg: msg });
}
function saveToApp() {
  if (saving) { saveAgainAfter = true; return; }
  if (MERGE_PENDING) { saveFailed('the merge window is open: choose what to keep there first, and the save goes on'); return; }
  if (OPEN_CUTS.length) { saveFailed('when this story was opened, ' + OPEN_CUTS[0] + ', so it could not be shown whole; saving is off so the full version on disk is not written over'); return; }
  var clean, cuts = [];   // never a save that quietly leaves out the end of a text, a scene, a comment or a link
  try { clean = validateData(D, cuts); } catch (e) { saveFailed(e.message); return; }
  if (cuts.length) { saveFailed(cuts[0] + (cuts.length > 1 ? ' (and ' + (cuts.length - 1) + ' more)' : '') + '. Nothing was saved; shorten or split it, then save'); return; }
  clean.meta.id = clean.meta.id || EMBEDDED.meta.id || rand(16); D.meta.id = clean.meta.id;   // the story's identity is made once, not again on every save
  var pf = pendingFiles(clean), pcs = pf.pcs, texts = pf.texts, writes = pf.writes, removed = pf.removed, by = writerName(), at = localISO(), fresh = FRESH, bases = {};
  // an entry deleted before its text was read: its files go too, but first its text is read into the undo steps that still hold the entry, so Undo after this save brings it back whole
  var gone = pf.gone.filter(function (p) { return GONE_KEPT[p] !== 'keep'; }), toRead = gone.filter(function (p) { return !GONE_KEPT[p]; });
  if (toRead.length) { keepGoneTexts(toRead); return; }
  gone.forEach(function (p) { if (removed.indexOf(p) < 0) removed.push(p); });
  writes.sort(function (a, b) { return (a === 'data.json') - (b === 'data.json'); });
  writes.concat(removed).forEach(function (p) { bases[p] = STAMPS[p] || null; });
  // a rename that changes only capitals ("mira" -> "Mira"): on a Mac's disk the old and new file are one file, so the old one is removed first and the new one written
  // after it (not checked at the start of the save: until the old one is gone the new name finds it)
  var lowW = {}; writes.forEach(function (p) { lowW[p.toLowerCase()] = p; });
  var first = removed.filter(function (p) { var w = lowW[p.toLowerCase()]; return w && w !== p; }), twins = first.map(function (p) { return lowW[p.toLowerCase()]; });
  var ops = first.map(function (p) { return ['remove', p]; }).concat(writes.filter(function (p) { return p !== 'data.json'; }).map(function (p) { return ['write', p]; })).concat(removed.filter(function (p) { return first.indexOf(p) < 0; }).map(function (p) { return ['remove', p]; })).concat(writes.indexOf('data.json') >= 0 ? [['write', 'data.json']] : []);   // data.json last
  saving = true; sentSeq = editSeq; setStatus('Saving…'); var btn = $('#saveBtn'); if (btn) btn.disabled = true;
  // this save's turn ends early (someone else's change to merge first, or an error)
  var letGo = function () {
    var lk = LOCK;
    LOCK = null;
    return lk ? hostCall({ op: 'unlock', lock: lk }) : Promise.resolve();
  };
  var stop = function (msg) {
    handOver();
    letGo();
    saving = false;
    afterSaved = [];
    saveFailed(msg);
    updateSaveBtn();
  }, merge = function (paths) {
    if (fresh) { FRESH = false; baseFromOpening(); }   // review 2026-12-09 #1: this page's first save into pieces was refused because another window has split the story since; from now on it saves file by file, merging theirs against the story as this page opened it
    handOver();
    return letGo().then(function () { return readConflicts(paths); }).then(function (conf) {
      saving = false;
      mergeConflicts(conf);
    });
  };
  // Google Drive: sign in again, then the save goes on
  var reauth = function () {
    handOver();
    letGo();   // (the turn is let go of: after signing in again the save starts afresh)
    saving = false;
    askReauth({ type: 'resave' });
    setStatus('NOT SAVED: your Google sign-in has run out.', 'err');
    updateSaveBtn();
  };
  var wrote = [], found = [];
  // lost saves this save heard of before it stopped part way (merge, sign-in, error, a lapsed turn) are handed on too, never dropped
  var handOver = function () { if (!found.length) return; var f = found.slice(); found.length = 0; setTimeout(function () { handleFound(f, []); }, 200); };
  hostCall({ op: 'begin', paths: writes.concat(removed).filter(function (p) { return twins.indexOf(p) < 0; }), bases: bases, fresh: fresh, migrate: fresh && LEGACY_DETAILS, backup: !fresh && (!sessionBackedUp || forceBackup), writer: by }).then(function (r) {
    if (r.busy) {   // someone else is saving this story right now: saves take turns, so this one waits and tries again
      saving = false; updateSaveBtn();
      if (++busyTries > 45) {
        busyTries = 0;
        saveFailed((r.busy.by || 'someone else') + ' is still saving. Press Save again in a moment.');
        return;
      }
      setStatus('Waiting: ' + (r.busy.by || 'someone else') + ' is saving…', 'warn'); retrySave(700); return;
    }
    busyTries = 0;
    if (r.conflicts) return merge(Object.keys(r.conflicts));   // (the host already let go of the turn)
    if (r.reauth) return reauth();
    if (!r.ok) return stop(r.error || 'the story could not be saved');
    if (r.backedUp) { sessionBackedUp = true; forceBackup = false; }
    LOCK = r.lock || null;
    var step = function (i) {
      if (i < ops.length) {
        var op = ops[i][0], p = ops[i][1]; setStatus('Saving… ' + (i + 1) + ' of ' + ops.length);
        // each file says which version it was built on, and which lost saves it brought back
        var meta = { _by: by, _at: at };
        if (!fresh && FP[p]) meta._parent = FP[p];
        if (MERGED[p] && MERGED[p].length) meta._merged = MERGED[p].slice(0, 4);
        var msg = op === 'write' ? { op: 'write', path: p, text: JSON.stringify(Object.assign({}, pcs[p], meta), null, 1), fresh: fresh } : { op: 'remove', path: p };
        if (meta._merged) msg.merged = meta._merged;
        if (LOCK) msg.lock = LOCK;
        if (!fresh) { msg.base = STAMPS[p] || null; msg.parent = FP[p] === undefined ? null : FP[p]; }
        return hostCall(msg).then(function (w) {
          // this save took so long that its turn lapsed: it starts again (what is written stays written)
          if (w.lockLost) {
            handOver();
            LOCK = null;
            saving = false;
            retrySave(30);
            return;
          }
          if (w.conflict) return merge([p]);   // changed by someone else a moment ago: merge it, and the save starts again (what is already written stays written)
          if (w.reauth) return reauth();
          if (!w.ok) return stop(w.error || 'a file could not be written');
          if (op === 'write') {
            WROTE[p] = { fp: w.fp || fingerprint(msg.text), stamp: w.stamp || null, base: SAVED[p] === undefined ? null : SAVED[p] };
            FP[p] = WROTE[p].fp;
            wrote.push(p);
            SAVED[p] = texts[p];
            STAMPS[p] = w.stamp || null;
            WHO[p] = { by: by, at: at };
            delete MERGED[p];
            delete FORCE[p];
            if (p.indexOf('bodies/') === 0) recordParas(pcs[p]);
            (w.lost || []).forEach(function (x) { found.push(x); });   // a save of this file that no later save was built on: brought back after this save
          } else { delete SAVED[p]; delete STAMPS[p]; delete WHO[p]; delete FP[p]; delete MERGED[p]; delete FORCE[p]; }
          return step(i + 1);
        });
      }
      var endMsg = { op: 'end', card: { title: clean.meta.title || '', chapters: clean.moments.length }, writer: by };
      if (LOCK) endMsg.lock = LOCK;
      LOCK = null;
      return hostCall(endMsg).then(function (e) {
        saving = false; FRESH = false; hideReauth();
        if (!e.ok) return stop(e.error || 'the story could not be saved');
        savedDone(e.time || clock());
        if (DROPS.length) dropCopies();
        if (found.length) setTimeout(function () { handleFound(found, []); }, 200);
        scheduleVerify(wrote);
        if (saveAgainAfter) { saveAgainAfter = false; if (dirty) saveToApp(); }
      });
    };
    return step(0);
  }).catch(function (e) { stop((e && e.message) || 'something went wrong while saving'); });   // anything that goes wrong mid-way ends this save cleanly (never a Save button stuck on "Saving…")
}
function savedDone(time) {
  PRES.saved = new Date().toISOString(); if (PRES.timer) setTimeout(function () { presenceTick(); }, 300);   // others see the save soon
  // changed again while it was being saved: still waiting for Save
  if (sentSeq === editSeq) {
    dirty = false;
    setStatus('Saved ' + time + (AUTO.saving ? ' (autosave)' : ''), 'ok');
  } else setStatus('Unsaved changes', 'warn');
  AUTO.saving = false;
  if ($('#autoWarn')) $('#autoWarn').hidden = true;
  updateSaveBtn(); if (DT.kind) buildWhoLine(); setTimeout(trimTexts, 0);
  if (!dirty) { var l = afterSaved; afterSaved = []; l.forEach(function (cb) { cb(); }); } else if (afterSaved.length && !saveAgainAfter) saveToApp();   // changed while saving, with a leave waiting (the person chose Save): that is saved too, then it leaves
}
function saveNow() { if (APP && dirty) saveToApp(); }   // the Save button, ⌘S and File ▸ Save
// the same save, pressed by the person, going on after waiting its turn (never a save on its own)
function retrySave(ms) {
  setTimeout(function () { if (dirty || Object.keys(FORCE).length) saveToApp(); }, ms);
}
