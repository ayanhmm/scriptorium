/* ---------- autosave: Site Settings ▸ Saving ▸ Autosave: Off, or 2, 5 or 10 minutes (off unless chosen; one choice for every story: the Mac app keeps it, a browser remembers it).
   When it is on, a change is saved that many minutes after the first change that is not saved yet, as if Save were pressed; never while a window (a merge, a question) is open. ---------- */
var AUTOSAVE_MS = 300000, AUTO = { on: false, min: 0, since: 0, saving: false };
var AUTO_CHOICES = [0, 2, 5, 10];   // minutes; 0 = off
// (an older choice that was only on or off is 5 minutes)
function autoMinutes(v) {
  if (v === true || v === 'on') return 5;
  var n = parseInt(v, 10);
  return AUTO_CHOICES.indexOf(n) >= 0 ? n : 0;
}
function autosaveLoad() {
  var v = 0;
  if (SERVER) {
    try { v = localStorage.getItem('scriptorium:autosave'); } catch (e) { v = 0; }
  } else v = window.__TL_AUTOSAVE;
  setAutoMin(autoMinutes(v));
}
function setAutoMin(n) { AUTO.min = n; AUTO.on = n > 0; AUTOSAVE_MS = (n || 5) * 60000; AUTO.since = 0; }
function setAutosave(n) {
  if (n === true) n = 5; if (n === false) n = 0; setAutoMin(autoMinutes(n));
  if (SERVER) { try { localStorage.setItem('scriptorium:autosave', String(AUTO.min)); } catch (e) {} }
  if (NATIVE) toApp({ type: 'state', autosave: AUTO.min });   // the Mac app ticks its menu item and keeps the choice
  toast(AUTO.on ? 'Autosave is on: changes are saved ' + AUTO.min + ' minutes after you make them.' : 'Autosave is off: nothing is saved until you press Save.');
  autosaveTick();
}
function showAutoWarn(why) {   // an autosave that did not go through: said in a small box that stays until the next save works or it is closed
  var w = $('#autoWarn'); if (!w) return;
  var retry = h('button', { 'class': 'btn small', type: 'button', text: 'Save now' }), x = h('button', { 'class': 'btn small', type: 'button', 'aria-label': 'Close', text: '✕' });
  retry.addEventListener('click', function () { w.hidden = true; saveNow(); }); x.addEventListener('click', function () { w.hidden = true; });
  var t = new Date(), p2 = function (v) { return (v < 10 ? '0' : '') + v; };
  w.replaceChildren(h('span', { 'class': 'aw-t' }, [h('b', { text: '⚠ Autosave failed' }), document.createTextNode(' at ' + p2(t.getHours()) + ':' + p2(t.getMinutes()) + (why ? ': ' + why : '') + '. Your changes are not saved yet; it tries again in ' + AUTO.min + ' minutes.')]), retry, x);
  w.hidden = false;
}
function autosaveTick() {
  if (!AUTO.on || !APP || !dirty) { AUTO.since = 0; return; }
  var now = Date.now(); if (!AUTO.since) { AUTO.since = now; return; }
  if (now - AUTO.since < AUTOSAVE_MS || saving || FOUND_BUSY || document.querySelector('dialog[open]')) return;
  if (SERVER && SERVER.web && !WRITER && !knownWriter()) return;   // the website asks for your name on the first save: that waits for a Save you press
  AUTO.since = 0; AUTO.saving = true; saveToApp();
}
setInterval(autosaveTick, 15000);
function loadPieces(keys, snapsToo) {   // read the text (and, with snapsToo, the snapshots) of these entries, if not read yet; resolves when they are in memory
  touchUse(keys); var todo = [];
  (keys || []).forEach(function (k) {
    if (!D.details || !D.details[k]) return;
    var nm = pieceName(k);
    if (BODY_LOADED[k] === false) todo.push(['bodies/' + nm, k]);
    if (snapsToo && SNAPS_LOADED[k] === false) todo.push(['snaps/' + nm, k]);
  });
  if (!todo.length) return Promise.resolve(false);
  var next = 0, worker = function () { if (next >= todo.length) return Promise.resolve(); var x = todo[next++]; return loadOne(x[0], x[1]).then(worker); };
  return Promise.all([worker(), worker(), worker(), worker()]).then(function () {   // four at a time (on Google Drive each read is a round trip)
    setTimeout(trimTexts, 0);
    return true;
  });
}
/* Step 3: features that only read the whole story (search, Story Bible, Compile, the exports, the table) work on a copy. Texts not read yet are read one at a time
   into the copy only, so the story being edited keeps just what was opened; the copy is let go 30 seconds later, or at the next change. Features that change every
   text (the entire script on the writing desk, removing a link) still read the texts into the story itself (loadAll). */
var WHOLE_ON = false, WHOLE_CACHE = null, WHOLE_TIMER = 0, READ_CACHE = {};   // READ_CACHE: path -> { stamp, answer } of files read into a whole copy (used again while the file's stamp is the same)
function readWhole() {
  var keys = Object.keys(D.details || {}).filter(unread);
  if (!keys.length) return Promise.resolve(D);
  if (WHOLE_CACHE && WHOLE_CACHE.base === D && WHOLE_CACHE.seq === editSeq) return Promise.resolve(WHOLE_CACHE.full);
  var base = D, seq = editSeq, full = Object.assign({}, D), det = full.details = Object.assign({}, D.details), n = 0;
  var cached = function (p) {   // a read answered from READ_CACHE when the file is unchanged since
    var c = READ_CACHE[p];
    if (c && c.stamp && c.stamp === STAMPS[p]) return Promise.resolve(c.answer);
    return hostCall({ op: 'read', path: p }).then(function (r) { if (r && r.ok && r.stamp) READ_CACHE[p] = { stamp: r.stamp, answer: r }; return r; });
  };
  if (keys.some(function (k) { var nm = pieceName(k); return !(READ_CACHE['bodies/' + nm] && READ_CACHE['bodies/' + nm].stamp === STAMPS['bodies/' + nm]); })) toast('Reading the whole story…');
  return keys.reduce(function (pr, k) { return pr.then(function () {
    var e = JSON.parse(JSON.stringify(base.details[k])), nm = pieceName(k), wantB = BODY_LOADED[k] === false, wantS = SNAPS_LOADED[k] === false;
    return (wantB ? cached('bodies/' + nm) : Promise.resolve(null)).then(function (rb) {
      if (wantB) {
        var o = null;
        if (!rb || !rb.ok) throw new Error(keyName(k).trim() + ' could not be read' + (rb && rb.error ? ' (' + rb.error + ')' : ''));
        try { o = rb.text != null ? JSON.parse(rb.text) : null; } catch (x) { throw new Error(keyName(k).trim() + ' is damaged (its text file cannot be read)'); }
        PARA_FREEZE = true;
        try {
          if (o) applyBody(e, o, k);
          else e.text = {};
        } finally { PARA_FREEZE = false; }
      }
      if (e.text) delete e.text.__unloaded;
      return wantS ? cached('snaps/' + nm) : null;
    }).then(function (rs) {
      if (wantS && (!rs || !rs.ok)) throw new Error(keyName(k).trim() + '’s snapshots could not be read' + (rs && rs.error ? ' (' + rs.error + ')' : ''));
      var o2 = null; try { o2 = rs && rs.text != null ? JSON.parse(rs.text) : null; } catch (x) { throw new Error(keyName(k).trim() + '’s snapshots are damaged (their file cannot be read)'); }
      if (o2) applySnaps(e, o2);
      det[k] = e; n++;
    });
  }); }, Promise.resolve()).then(function () {
    WHOLE_CACHE = { base: base, seq: seq, full: full }; clearTimeout(WHOLE_TIMER); WHOLE_TIMER = setTimeout(function () { WHOLE_CACHE = null; READ_CACHE = {}; }, 30000);
    return full;
  });
}
function withWhole(fn) {   // runs fn (synchronously) with D standing for the whole story; the story being edited is back the moment it returns
  return readWhole().then(function (full) { var keep = D; D = full; WHOLE_ON = true; try { return fn(); } finally { D = keep; WHOLE_ON = false; } }, function (e) {
    toast('Part of the story could not be read, so nothing was made from it: ' + e.message + '.');   // (never a copy, export or search quietly missing texts)
    throw e;
  });
}
function loadAll() {
  if (!anyUnloaded()) return Promise.resolve(false);
  toast('Reading the whole story…');
  return loadPieces(Object.keys(D.details || {}), true);
}
function sceneWords(sc, key) {
  var c = BODY_LOADED[key] === false && SCACHE[key];
  if (c) { for (var t in c) if (c[t][sc.id]) return c[t][sc.id].words || 0; } return wordCount(sc.text || '');
}
