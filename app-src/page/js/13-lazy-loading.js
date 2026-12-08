/* ---------- reading pieces when they are needed (lazy loading) ----------
   A story kept in pieces opens with its index, charts and descriptions only. Each entry's text (bodies/) and snapshots (snaps/) are read when something needs them: its
   details panel, the writing desk, moving its scenes, or a feature that works on the whole story (search, exports, the entire script, the table). Until then the entry is
   kept as its description, with a marker so it is never mistaken for empty: its text and snapshots are never written, and its cached word counts and previews are kept. */
function unread(k) { return !WHOLE_ON && !!(D.details && D.details[k]) && (BODY_LOADED[k] === false || SNAPS_LOADED[k] === false); }   // an entry that exists and still has text or snapshots to read
function anyUnloaded() { return Object.keys(BODY_LOADED).concat(Object.keys(SNAPS_LOADED)).some(unread); }
var loadingP = {};
var READ_FAIL = {}, READ_WHY = {};   // READ_WHY: why it could not be read (said when a feature refuses)
var READ_FAIL_KEEP = 0;   // entry -> when reading its text last failed: shown as such for a while, not retried in a loop
function readFailed(k) { return !!READ_FAIL[k] && Date.now() - READ_FAIL[k] < 15000; }
function unreadWhy() {   // what could not be read just now, in words: “chapter 3 (bodies/… is damaged…)”
  return failedUnread().map(function (k) { return keyName(k).trim() + (READ_WHY[k] ? ' (' + READ_WHY[k] + ')' : ''); }).join('; ');
}
function failedUnread() { return Object.keys(D.details || {}).filter(function (k) { return unread(k) && readFailed(k); }); }   // entries whose text could not be read just now (a feature that reads first stops on these, never reading again in a loop)
function loadOne(path, key) {
  if (loadingP[path]) return loadingP[path];
  return (loadingP[path] = hostCall({ op: 'read', path: path }).then(function (r) {
    delete loadingP[path];
    // a failed read leaves it unread (never taken for empty, which a save would write over the real text)
    var failed = function (why) { READ_FAIL[key] = Date.now(); READ_WHY[key] = why || ''; toast('Part of the story could not be read' + (why ? ': ' + why : '') + '.'); };
    if (!r || !r.ok) { failed(r && r.error); return; }
    var isBody = path.indexOf('bodies/') === 0, e = D.details && D.details[key], o = null;
    if (r.text != null) {
      try { o = JSON.parse(r.text); } catch (x) { o = null; }
      // there, but damaged (cut short by a syncing service, or edited by hand): unread too, so the next save leaves the file as it is
      if (!o || typeof o !== 'object' || Array.isArray(o)) { failed(path + ' is damaged (it is not a story file Scriptorium can read); it was left as it is'); return; }
    }
    delete READ_FAIL[key];
    if (isBody && e && e.text) delete e.text.__unloaded;
    if (r.text != null && e) {
      if (o) {
        // changed by someone else since the story was opened (or made since): what this page knows of the entry is older than this file, so the stamp and
        // fingerprint of the opening are kept and the file and its description are written at the next save, which then merges in what they added
        var stale = !!r.stamp && r.stamp !== STAMPS[path];
        var who = { by: o._by || '', at: o._at || '' }; stripMeta(o); if (!stale) FP[path] = r.fp || fingerprint(r.text);
        if (isBody) {
          applyBody(e, o, key);
        } else applySnaps(e, o);
        if (isBody) BODY_LOADED[key] = true; else SNAPS_LOADED[key] = true;
        // tidied the way the whole story is at opening, so undo and saving see no change that was not made
        try {
          var mini = {}; mini[key] = e;
          var lc = [], vd = validateData(Object.assign({}, D, { details: mini }), lc);   // only this entry's texts (a text past a limit is kept whole here: the save says what is too long, nothing is cut)
          if (!lc.length && vd.details && vd.details[key]) D.details[key] = e = vd.details[key];
        } catch (x) {}
        var pc = piecesOfEntry(key, e)[path];   // what is on disk, as the page would write it
        if (pc) { SAVED[path] = JSON.stringify(pc, null, 1); WHO[path] = who; if (!stale) STAMPS[path] = r.stamp || STAMPS[path]; }
        if (stale) { FORCE[path] = true; FORCE['entries/' + pieceName(key)] = true; }
        if (DT.kind && dKey(DT.kind, DT.id) === key) buildWhoLine();   // the panel said who saved it before its text was read: now it knows
        // undo steps made before it was read get it too, so undo never empties it
        [hist, future].forEach(function (list) {
          list.forEach(function (sn) { if (sn.files['entries/' + pieceName(key)] && sn.files[path] === undefined && SAVED[path]) sn.files[path] = SAVED[path]; });
        });
        return;
      }
    }
    if (isBody) BODY_LOADED[key] = true; else SNAPS_LOADED[key] = true;   // nothing on disk after all
  }));
}
/* Step 4: texts not used lately are let go. At most KEEP_TEXTS entries keep their text and snapshots in memory; past that, the ones used least recently go back to
   "not read yet", as long as they have no unsaved change and are not on screen (the open panel, the chapter on the writing desk). Their word counts and previews are
   kept for the board, and undo steps that only held the saved text forget it too (they read it again if needed). */
var KEEP_TEXTS = 12, LAST_USE = {};
function touchUse(keys) { var t = Date.now(); (keys || []).forEach(function (k, i) { LAST_USE[k] = t + i; }); }
function inUse(k) {
  if (DT.kind && dKey(DT.kind, DT.id) === k) return true;
  if (WR && (WR.all ? k.indexOf('episode:') === 0 : 'episode:' + WR.mid === k)) return true;
  return false;
}
// the small files of one entry, as the page would write them
function piecesOfEntry(k, e) {
  var mini = {};
  mini[k] = e;
  return toPieces({ version: 4, meta: {}, details: mini }, true);
}
function entryClean(k) {   // the entry's text and snapshots in memory are exactly what is saved
  var e = D.details && D.details[k]; if (!e) return false;
  var nm = pieceName(k), pcs = piecesOfEntry(k, e);
  return ['bodies/', 'snaps/'].every(function (d) {
    var p = d + nm, t = pcs[p] === undefined ? undefined : JSON.stringify(pcs[p], null, 1);
    return t === SAVED[p] && !MERGED[p] && !FORCE[p];
  });
}
function letGoOf(k) {
  var e = D.details[k], nm = pieceName(k), bp = 'bodies/' + nm, sp = 'snaps/' + nm, cc = {};
  var ent = piecesOfEntry(k, e)['entries/' + nm] || {};
  entryScenes(ent, function (sc, tid) { (cc[tid] = cc[tid] || {})[sc.id] = { words: sc.words || 0, preview: sc.preview || '' }; });   // what the board shows, kept
  // undo steps holding only the saved text forget it
  [hist, future].forEach(function (list) {
    list.forEach(function (sn) {
      [bp, sp].forEach(function (p) { if (sn.files[p] !== undefined && sn.files[p] === SAVED[p]) delete sn.files[p]; });
    });
  });
  var hasB = STAMPS[bp] !== undefined, hasS = STAMPS[sp] !== undefined;
  if (hasB) {
    SCACHE[k] = cc;
    e.text = { __unloaded: 'x' };
    (e.notes || []).forEach(function (n) { n.text = ''; });
    entryScenes(e, function (sc, tid) { sc.text = ''; });
    BODY_LOADED[k] = false;
    delete SAVED[bp];
  }
  if (hasS) { entryScenes(e, function (sc, tid) { delete sc.snaps; }); SNAPS_LOADED[k] = false; delete SAVED[sp]; }
  Object.keys(PARAS).forEach(function (x) { if (x.indexOf(k + '|') === 0) delete PARAS[x]; });
}
function trimTexts() {
  if (saving || WHOLE_ON || !LOADED_SPLIT || document.querySelector('dialog[open]')) return 0;   // (never while a window is open: Import Agent Suggestions compares against every text it read)
  var held = Object.keys(D.details || {}).filter(function (k) { return BODY_LOADED[k] === true || SNAPS_LOADED[k] === true; });
  if (held.length <= KEEP_TEXTS) return 0;
  var can = held.filter(function (k) { return !inUse(k) && entryClean(k) && (STAMPS['bodies/' + pieceName(k)] !== undefined || STAMPS['snaps/' + pieceName(k)] !== undefined); }).sort(function (a, b) { return (LAST_USE[a] || 0) - (LAST_USE[b] || 0); });
  var n = 0; while (held.length - n > KEEP_TEXTS && can.length) { letGoOf(can.shift()); n++; }
  return n;
}
var IDLE_MS = 600000;   // a text not used for 10 minutes is let go too, however few are in memory
function trimIdle() {   // every minute: let go of texts and snapshots not used for IDLE_MS (saved, not on screen, nothing waiting to be merged); they are read again when opened
  if (saving || WHOLE_ON || !LOADED_SPLIT || document.querySelector('dialog[open]')) return 0;
  var now = Date.now(), held = Object.keys(D.details || {}).filter(function (k) { return BODY_LOADED[k] === true || SNAPS_LOADED[k] === true; }), n = 0;
  held.forEach(function (k) { if (inUse(k)) LAST_USE[k] = now; });   // on screen counts as in use: the 10 minutes start when it leaves the screen
  held.forEach(function (k) {
    if (LAST_USE[k] === undefined) { LAST_USE[k] = now; return; }   // read in some other way (undo, a merge): its 10 minutes start now
    if (inUse(k) || now - LAST_USE[k] < IDLE_MS) return;
    // never saved in its own file: nothing to read it back from
    var nm = pieceName(k);
    if (STAMPS['bodies/' + nm] === undefined && STAMPS['snaps/' + nm] === undefined) return;
    if (!entryClean(k)) return;   // changed and not saved yet: kept
    letGoOf(k); n++;
  });
  return n;
}
setInterval(trimIdle, 60000);
