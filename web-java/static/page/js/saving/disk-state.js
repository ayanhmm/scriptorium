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
