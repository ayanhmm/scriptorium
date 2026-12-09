/* Scriptorium: where a story lives when the app runs from a web page with no server.
 *
 * The author picks a folder on their own computer (the browser's File System Access API); stories are kept in it exactly like the
 * Mac app keeps them: one folder per story with data.json, backups/ and images/. Nothing is sent anywhere: this page has no server
 * to send it to. The same code works on any "directory handle", which is also how it is tested (with a fake folder in Node, and with
 * the browser's private file system in the test mode).
 *
 * Everything is exposed as window.WS (or globalThis.WS). All calls are async and answer plain objects.
 */
(function (g) {
  'use strict';
  // a story's folder: letters (of any language, accents too) and digits, spaces, . _ - (no slashes); as in the Mac app
  // (a story's folder name: FOLDER_OK, among the shared rules above)
  var TRASH = 'Deleted stories';   // a story the author deletes is moved here (inside their folder), never destroyed outright
  var MIMES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';   // shown for a picture until it has been read from the folder
  // rules: begin (build.py writes this block from storage-rules.json: change the rules there, not here)
  var PIECE_DIRS = ['index', 'chart', 'entries', 'bodies', 'snaps'], OLD_PIECE_DIRS = ['details', 'bodies', 'snaps', 'entries', 'index', 'chart'];
  var PIECE_OK = /^(data\.json|index\/(chapters|cast|places|belongings|storylines|links)\.json|chart\/[A-Za-z0-9_-]{1,20}\.json|(entries|bodies|snaps)\/[A-Za-z0-9][A-Za-z0-9%._-]{0,200}\.json)$/;
  var VERSION_OK = /^[0-9]{8}-[0-9]{6}(-[0-9]+|-[0-9a-f]{16}-(0|[0-9a-f]{16}(\+[0-9a-f]{16}){0,4}))?\.json$/;
  var LOGGED = /^([0-9]{8}-[0-9]{6})-([0-9a-f]{16})-(0|[0-9a-f]{16}(?:\+[0-9a-f]{16}){0,4})\.json$/;
  var FP_OK = /^[0-9a-f]{16}$/;
  var COPY_OF = /^(.+?)(?: \((?:[0-9]+|[^()]*conflict[^()]*)\)| [0-9]+)\.json$/i;
  var SUGGEST_OK = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,79}$/;
  var IMAGE_OK = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
  var PRESENCE_ID = /^[A-Za-z0-9]{6,40}$/;
  var FOLDER_OK = /^[^.\/\\:\x00-\x1f][^\/\\:\x00-\x1f]{0,119}$/;
  var LOCK = '.saving', LOCK_MS = 20000, TOMB = '{"_removed":true}';
  var SUGGEST_DIR = 'agent-suggestions', PRESENCE_DIR = '.presence', PRESENCE_OLD_MS = 3600000;
  var VERSIONS_KEPT = 30, BACKUPS_KEPT = 60, MAX_FILE = 12000000, MAX_SAVE = 60000000;
  // rules: end
  var S = { roots: [], kind: '' }, ready = null;   // roots: [{ id, handle, name, perm }]: every folder the author has connected

  /* ---------- remembering the chosen folders (IndexedDB keeps the handles between visits) ---------- */
  function within(ms, pr, fallback, what) {   // a step at startup never waits forever: after ms it gives up (fallback), and says which step it was
    return new Promise(function (res, rej) {
      var done = false, t = setTimeout(function () {
        if (done) return;
        done = true;
        S.slow = (S.slow || []).concat([what]);
        if (fallback === undefined) rej(new Error(what + ' did not answer'));
        else res(fallback);
      }, ms);
      pr.then(function (v) { if (!done) { done = true; clearTimeout(t); res(v); } }, function (e) { if (!done) { done = true; clearTimeout(t); rej(e); } }); });
  }
  function idb() {
    return new Promise(function (res, rej) {
      var r = g.indexedDB.open('scriptorium-web', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
      r.onblocked = function () { rej(new Error('the browser storage is held by another Scriptorium tab')); };
    });
  }
  function idbGet(k) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var q = db.transaction('kv').objectStore('kv').get(k);
        q.onsuccess = function () { res(q.result); };
        q.onerror = function () { rej(q.error); };
      });
    });
  }
  function idbSet(k, v) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction('kv', 'readwrite');
        t.objectStore('kv').put(v, k);
        t.oncomplete = function () { res(); };
        t.onerror = function () { rej(t.error); };
      });
    });
  }
  // a Drive account is remembered by its folder, never by a sign-in token
  function persist() {
    return idbSet('roots', S.roots.map(function (r) { return r.kind === 'drive' ? { id: r.id, kind: 'drive', rec: r.rec } : { id: r.id, handle: r.handle }; })).catch(function () {});
  }

  function supported() { return typeof g.showDirectoryPicker === 'function'; }
  // 1 or 2 private test folders
  function testMode() {
    try {
      if (!/^(localhost|127\.0\.0\.1|.+\.localhost)$/.test((g.location && g.location.hostname) || '')) return 0;   // (only on this computer: a link to the website never switches it on)
      var v = g.sessionStorage.getItem('scriptorium:store');
      return v === 'browser-test' ? 1 : (v === 'browser-test2' ? 2 : 0);
    } catch (e) { return 0; }
  }
  function folders() {   // what the author sees: each connected folder with a name that tells identical names apart
    var seen = {};
    return S.roots.map(function (r) {
      var n = r.name;
      seen[n] = (seen[n] || 0) + 1;
      return { id: r.id, name: seen[n] > 1 ? n + ' (' + seen[n] + ')' : n, perm: r.perm, kind: r.kind || 'folder' };
    });
  }
  function state() {
    var f = folders(), any = f.some(function (x) { return x.perm === 'granted'; });
    return {
      supported: supported() || testMode() || !!f.length, kind: S.kind, folders: f, perm: !f.length ? 'none' : (any ? 'granted' : (f.every(function (x) { return x.perm === 'denied'; }) ? 'denied' : 'prompt')), name: f.map(function (x) { return x.name; }).join(', ')
    };
  }
  function query(h) {
    return within(5000, Promise.resolve().then(function () { return h.queryPermission({ mode: 'readwrite' }); }), 'prompt', 'checking a folder’s permission').catch(function () { return 'denied'; });
  }
  function mk(id, handle, perm) { return { id: id, handle: handle, name: handle.name, perm: perm, kind: 'folder' }; }
  function mkDrive(id, rec) {   // a Google Drive account: ready only while this tab holds a sign-in for it
    var D = g.WSDrive;
    return { id: id, kind: 'drive', rec: rec, handle: D ? D.dir(rec, id) : null, name: D ? D.label(rec) : 'Google Drive', perm: D && D.hasToken(id) ? 'granted' : 'prompt' };
  }
  var driveLoading = null;
  function needDrive() {   // the Drive code is only fetched when it is wanted (once, however often it is asked for)
    if (g.WSDrive) return Promise.resolve();
    return driveLoading || (driveLoading = new Promise(function (res, rej) {
      if (!g.document) return rej(new Error('Google Drive is not available here.'));
      var sc = g.document.createElement('script');
      sc.src = 'webdrive.js';
      sc.onload = function () { res(); };
      sc.onerror = function () { driveLoading = null; rej(new Error('Google Drive support could not be loaded.')); };
      g.document.head.appendChild(sc);
    }));
  }
  // the client id and Google's addresses all come from the settings
  function driveAvailable() {
    var c = g.SCRIPTORIUM_CONFIG || {};
    return !!(c.googleClientId && c.googleSignInScript && c.googleDriveApi && c.googleDriveUpload);
  }
  // get Google's sign-in ready before the click that needs it
  function prepareDrive() {
    return driveAvailable() ? needDrive().then(function () { return g.WSDrive.prepare(); }).catch(function () {}) : Promise.resolve();
  }
  function newId() { return 'f' + Date.now().toString(36) + hex(3); }

  function init(opts) {   // finds the folders the author connected before. opts.handles / opts.handle: use these folders (tests)
    opts = opts || {};
    if (opts.handles || opts.handle) {
      S.kind = 'test'; S.roots = (opts.handles || [opts.handle]).map(function (h, i) { return mk('r' + (i + 1), h, 'granted'); });
      return Promise.resolve(state());
    }
    if (testMode()) {   // the browser's own private storage, for trying the page without choosing a folder
      var n = testMode(), ids = n === 2 ? ['test', 'test2'] : ['test'];
      return g.navigator.storage.getDirectory().then(function (d) {
        return Promise.all(ids.map(function (id) { return d.getDirectoryHandle('scriptorium-' + id, { create: true }); }));
      }).then(function (hs) {
        S.kind = 'test';
        S.roots = hs.map(function (h, i) { return mk(ids[i], h, 'granted'); });
        return state();
      });
    }
    if (!g.indexedDB) return Promise.resolve(state());
    return within(6000, idbGet('roots'), null, 'reading the remembered folders').then(function (saved) {
      if (saved && saved.length) return saved;
      return idbGet('root').then(function (old) { return old && old.handle ? [{ id: 'r1', handle: old.handle }] : []; });   // the first version kept just one folder
    }).then(function (saved) {
      S.kind = 'folder';
      return (saved.some(function (x) { return x.kind === 'drive'; }) ? within(10000, needDrive(), null, 'loading Google sign-in').catch(function () {}) : Promise.resolve()).then(function () {
        S.roots = saved.map(function (x) { return x.kind === 'drive' ? mkDrive(x.id, x.rec) : mk(x.id, x.handle, 'prompt'); });
        return Promise.all(S.roots.map(function (r) { return r.kind === 'drive' ? null : query(r.handle).then(function (p) { r.perm = p; }); }));
      });
    }).then(state, function () { return state(); });
  }
  function whenReady() { if (!ready) ready = init(); return ready; }
  function slowSteps() { return (S.slow || []).slice(); }
  function addFolder() {   // the author connects a folder (must be called from a click); one that is already connected is just reconnected
    return g.showDirectoryPicker({ id: 'scriptorium', mode: 'readwrite' }).then(function (h) {
      return Promise.all(S.roots.map(function (r) {
        return Promise.resolve(r.handle && r.handle.isSameEntry ? r.handle.isSameEntry(h) : false).catch(function () { return false; });
      })).then(function (same) {
        var i = same.indexOf(true);
        if (i >= 0) { S.roots[i].perm = 'granted'; S.roots[i].handle = h; } else S.roots.push(mk(newId(), h, 'granted'));
        S.kind = 'folder'; ready = Promise.resolve(state());
        return persist().then(function () { return { state: state(), existed: i >= 0, id: i >= 0 ? S.roots[i].id : S.roots[S.roots.length - 1].id }; });
      });
    });
  }
  function addDrive() {   // the author connects a Google Drive account (must be called from a click); an account already connected is just signed in again
    return needDrive().then(function () { return g.WSDrive.connect(); }).then(function (c) {
      var i = -1; S.roots.forEach(function (r, k) { if (r.kind === 'drive' && r.rec.email && r.rec.email === c.rec.email) i = k; });
      var id = i >= 0 ? S.roots[i].id : newId();
      g.WSDrive.setToken(id, c.token, c.secs);
      var root = mkDrive(id, c.rec); if (i >= 0) S.roots[i] = root; else S.roots.push(root);
      S.kind = 'folder'; ready = Promise.resolve(state());
      return persist().then(function () { return { state: state(), existed: i >= 0, id: id }; });
    });
  }
  function removeFolder(id) {   // only forgets the folder: nothing inside it is touched
    S.roots.forEach(function (r) { if (r.id === id && r.kind === 'drive' && g.WSDrive) g.WSDrive.forget(id); });
    S.roots = S.roots.filter(function (r) { return r.id !== id; });
    return persist().then(state);
  }
  function listable(r) {   // permission is given, but is the folder still there? (moved, renamed or deleted since)
    return within(8000, (function () {
      var it = r.handle.values();
      return it.next();
    })(), null, 'reading the folder').then(function () {}, function (e) {
      r.perm = 'missing';
      throw new Error('The folder “' + r.name + '” cannot be read any more' + (e && e.name === 'NotFoundError' ? ': it was moved, renamed or deleted. Remove it and add it again.' : ': ' + (e && e.message || e)));
    });
  }
  function grantFolder(id) {   // the browser forgets permission between visits: one click asks again (must be called from a click)
    var r = S.roots.filter(function (x) { return x.id === id; })[0];
    if (!r) return Promise.resolve(state());
    if (r.kind === 'drive') return within(20000, needDrive(), undefined, 'loading Google sign-in').then(function () { return g.WSDrive.signIn(id, r.rec.email); }).then(function () {
      r.handle = g.WSDrive.dir(r.rec, id);
      r.name = g.WSDrive.label(r.rec);
      r.perm = 'granted';
      return state();
    });
    if (!r.handle || typeof r.handle.requestPermission !== 'function') return Promise.reject(new Error('This browser cannot ask for that folder again. Remove it and add it again.'));
    // asked at once, inside the click: the browser only asks while a click is fresh
    var ask;
    try { ask = r.handle.requestPermission({ mode: 'readwrite' }); } catch (e) { return Promise.reject(e); }
    return Promise.resolve(ask).then(function (p) {
      r.perm = p;
      if (p === 'granted') return listable(r).then(function () { return state(); });
      return state();
    });
  }

  /* ---------- small file helpers ---------- */
  function goneOk(e) { if (!notFound(e)) throw e; }   // removing something that is not there is no error; anything else is
  function notFound(e) { return e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError'); }
  function sub(dir, name, create) { return dir.getDirectoryHandle(name, { create: !!create }); }
  // only "not there" means no: a lost sign-in or permission is passed on
  function has(dir, name) {
    return dir.getDirectoryHandle(name).then(function () { return true; }, function (e) {
      if (!notFound(e)) throw e;
      return dir.getFileHandle(name).then(function () { return true; }, function (e2) {
        if (!notFound(e2)) throw e2;
        return false;
      });
    });
  }
  function fileOf(dir, name) { return dir.getFileHandle(name).then(function (fh) { return fh.getFile(); }); }   // a file in a folder, to read
  // a file's text: a file that is not UTF-8 text is refused (NotReadable), never read as garbled text, as the Mac app and the local server refuse it
  function readText(dir, name) {
    return fileOf(dir, name).then(function (f) {
      if (typeof f.arrayBuffer !== 'function' || typeof TextDecoder !== 'function') return f.text();
      return f.arrayBuffer().then(function (b) {
        try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { var x = new Error('That file is not readable text (it may be damaged).'); x.name = 'NotReadable'; throw x; }
      });
    });
  }
  function readBytes(dir, name) { return fileOf(dir, name).then(function (f) { return f.arrayBuffer(); }); }
  // a write that fails is abandoned cleanly (no half-written temporary file left behind)
  function write(dir, name, data) {
    return dir.getFileHandle(name, { create: true }).then(function (fh) { return fh.createWritable(); }).then(function (w) {
      return Promise.resolve(w.write(data)).then(function () { return w.close(); }).catch(function (e) {
        return Promise.resolve(w.abort && w.abort()).catch(function () {}).then(function () { throw e; });
      });
    });
  }
  function fileInfo(dir, name) {
    return fileOf(dir, name).then(function (f) { return { modified: f.lastModified, size: f.size }; }, function (e) {
      if (notFound(e)) return null;
      throw e;
    });
  }
  function freeName(dir, first, nth) {   // the first name not taken in dir: first, else nth(2), nth(3)…
    var n = 2; function pick(name) { return has(dir, name).then(function (y) { return y ? pick(nth(n++)) : name; }); } return pick(first);
  }
  function isJson(n) { return /\.json$/.test(n); }
  function isBackup(n) { return n.indexOf('data-2') === 0; }   // a whole-story backup or folder copy (data-<time>…)
  // all but the newest `keep` of these names go
  function dropOldest(dir, sortedNames, keep, folders) {
    return sortedNames.slice(0, -keep).reduce(function (p, old) {
      return p.then(function () { return dir.removeEntry(old, { recursive: !!folders, permanent: true }).catch(function () {}); });
    }, Promise.resolve());
  }
  // only the newest `keep` entries of one kind ('file' or 'directory') whose names pass pick stay
  function keepNewest(dir, kind, keep, pick) {
    return names(dir, kind).then(function (all) { return dropOldest(dir, all.filter(pick).sort(), keep, kind === 'directory'); });
  }
  function names(dir, kind) {
    var out = [];
    var it = dir.entries();
    function next() {
      return it.next().then(function (r) {
        if (r.done) return out;
        if (!kind || r.value[1].kind === kind) out.push(r.value[0]);
        return next();
      });
    } return next();
  }
  function copyTree(src, dst, skip) {   // skip(name): a top-level name left out (the save lock, when a story is moved)
    return names(src).then(function (list) {
      return list.filter(function (n) { return !(skip && skip(n)); }).reduce(function (p, n) {
        return p.then(function () {
          return src.getDirectoryHandle(n).then(function (d) {
            return sub(dst, n, true).then(function (dd) { return copyTree(d, dd); });
          }, function () {
            return readBytes(src, n).then(function (b) { return write(dst, n, b); });
          });
        });
      }, Promise.resolve());
    });
  }
  function stampName() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  function utf8Size(t) { return typeof TextEncoder === 'function' ? new TextEncoder().encode(t).length : unescape(encodeURIComponent(t)).length; }   // a text's size in bytes, as it is stored
  function utcStampName() {   // as versions are named: in UTC (writers in other time zones share them, and the newest must sort last for all)
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getUTCFullYear() + p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + '-' + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds());
  }
  function hex(n) { var s = ''; while (s.length < n) s += Math.floor(Math.random() * 16).toString(16); return s; }
  function slug(title) {
    var s = String(title || '').normalize('NFKD').replace(/[^\x00-\x7f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/g, '');
    return s || 'story';
  }
  function plainError(e) {
    var n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') return 'Scriptorium lost permission to use your folder. Reload the page and press “Reconnect”.';
    if (n === 'AuthExpired') return 'Your Google sign-in has expired. Press “Sign in again” to keep saving to Google Drive.';
    if (n === 'NotFoundError') return 'Your folder, or the story in it, cannot be found any more. Was it moved or deleted?';
    if (n === 'QuotaExceededError') return 'There is no room left on the disk.';
    if (n === 'NotReadable') return 'That file is not readable text (it may be damaged): it was left as it is.';
    return (e && e.message) || 'The folder could not be used.';
  }

  /* ---------- the library: one folder per story, in every connected folder ---------- */
  // A story is named by a reference "<folder id>/<story folder>", so the same story folder name can exist in two connected folders.
  function nf() { var e = new Error('NotFoundError'); e.name = 'NotFoundError'; return e; }
  function granted() { return S.roots.filter(function (r) { return r.perm === 'granted'; }); }
  function rootFor(id) { return granted().filter(function (r) { return r.id === id; })[0] || null; }
  function resolve(ref) {   // "<id>/<story folder>" -> { r: the connected folder, folder }, or null
    var i = String(ref || '').indexOf('/'); if (i < 1) return null;
    var r = rootFor(ref.slice(0, i)), folder = ref.slice(i + 1);
    return r && FOLDER_OK.test(folder) && folder !== TRASH ? { r: r, folder: folder, root: r.handle } : null;
  }
  function need(ref) {
    var x = resolve(ref); if (x) return Promise.resolve(x);
    var i = String(ref || '').indexOf('/'), r = i > 0 ? S.roots.filter(function (y) { return y.id === ref.slice(0, i); })[0] : null;
    // the folder is known but the browser has not given permission this visit
    if (r) {
      var e = new Error('NotAllowedError');
      e.name = 'NotAllowedError';
      return Promise.reject(e);
    }
    return Promise.reject(nf());
  }
  function storyDir(x) { return x.root.getDirectoryHandle(x.folder); }
  function isStoryIn(root, folder) {
    return FOLDER_OK.test(folder || '') && folder !== TRASH ? root.getDirectoryHandle(folder).then(function (d) { return has(d, 'data.json'); }, function (e) {
      if (notFound(e)) return false;
      throw e;
    }) : Promise.resolve(false);
  }
  function isStory(ref) { var x = resolve(ref); return x ? isStoryIn(x.root, x.folder) : Promise.resolve(false); }
  function readStory(ref) {
    var x = resolve(ref);
    if (!x) return Promise.resolve(null);
    return storyDir(x).then(function (d) { return readText(d, 'data.json'); }).then(function (t) {
      var o = JSON.parse(t);
      return o && typeof o === 'object' && !Array.isArray(o) ? o : null;
    }).catch(function (e) {
      if (e && (e.name === 'AuthExpired' || e.name === 'NetworkError')) throw e;
      return null;
    });
  }
  function titleOf(o) { var t = String(((o || {}).meta || {}).title || '').trim(); return t || 'Untitled story'; }
  /* the card: a small card.json in each story's folder, holding only what the stories screen shows (title, number of chapters) plus its own version and the folder it belongs to.
     The screen reads only cards; a story is opened only when its card is missing or unusable. A save rewrites the card only when the title or the number of chapters changed. */
  var cardKnown = {};   // story reference -> { title, chapters } the card holds (or null when it has none), so a save compares in memory
  function readCard(d, folder) {
    return readText(d, 'card.json').then(function (t) {
      var c = JSON.parse(t);
      return c && c.v === 1 && c.folder === folder && typeof c.title === 'string' && Number.isInteger(c.chapters) ? { title: c.title, chapters: c.chapters } : null;
    }).catch(function () { return null; });
  }
  function writeCard(d, folder, title, chapters) { return write(d, 'card.json', JSON.stringify({ v: 1, folder: folder, title: title, chapters: chapters }) + '\n').catch(function () {}); }
  function cardAfterSave(ref, dir, folder, o) {
    var now = { title: titleOf(o), chapters: (o.moments || []).length };
    return (cardKnown.hasOwnProperty(ref) ? Promise.resolve(cardKnown[ref]) : readCard(dir, folder)).then(function (k) {
      if (k && k.title === now.title && k.chapters === now.chapters) { cardKnown[ref] = k; return; }
      cardKnown[ref] = now; return writeCard(dir, folder, now.title, now.chapters);
    });
  }
  function info(r, folder, label) {   // what a story's card shows: read from card.json (the story is not opened); a missing or unusable card is made from the story once
    var ref = r.id + '/' + folder;
    return r.handle.getDirectoryHandle(folder).then(function (d) {
      return Promise.all([fileInfo(d, 'data.json'), readCard(d, folder)]).then(function (x) {
        var mod = x[0] ? x[0].modified : 0, c = x[1];
        var mk = function (title, chapters) { return { folder: ref, root: r.id, rootName: label, title: title, chapters: chapters, modified: mod }; };
        if (c) { cardKnown[ref] = c; return mk(c.title, c.chapters); }
        return readStory(ref).then(function (o0) {
          var o = o0 || {}, title = titleOf(o), chapters = (o.moments || []).length;
          if (o.meta && o.meta.layout === 4) return d.getDirectoryHandle('index').then(function (ix) { return readText(ix, 'chapters.json'); }).then(function (t) {
            var n = (JSON.parse(t).moments || []).length;
            cardKnown[ref] = { title: title, chapters: n };
            writeCard(d, folder, title, n);
            return mk(title, n);
          }, function () { return mk(title, chapters); });
          // best effort: the card is only a shortcut
          if (o0) {
            cardKnown[ref] = { title: title, chapters: chapters };
            writeCard(d, folder, title, chapters);
          }
          return mk(title, chapters);
        });
      });
    });
  }
  function list() {
    var labels = {}; folders().forEach(function (f) { labels[f.id] = f.name; });
    return Promise.all(granted().map(function (r) {
      return names(r.handle, 'directory').then(function (all) {
        return Promise.all(all.filter(function (n) { return n.charAt(0) !== '.' && n !== TRASH; }).map(function (n) {
          return isStoryIn(r.handle, n).then(function (ok) { return ok ? info(r, n, labels[r.id]) : null; });
        }));
      // one folder moved or deleted does not hide the others' stories; a Google sign-in that ran out: that account waits for "Sign in" instead of failing the whole screen
      }).catch(function (e) {
        if (e && (e.name === 'AuthExpired' || e.name === 'NotAllowedError')) {
          r.perm = 'prompt';
          return [];
        } if (notFound(e)) {
          r.perm = 'missing';
          return [];
        } throw e;
      });
    })).then(function (a) { return [].concat.apply([], a).filter(Boolean).sort(function (x, y) { return y.modified - x.modified; }); });
  }
  // every connected folder is itself a story's folder
  function looksLikeStory() {
    return Promise.all(granted().map(function (r) { return r.kind === 'drive' ? false : has(r.handle, 'data.json'); })).then(function (a) { return a.length > 0 && a.every(Boolean); });
  }
  function unique(root, title) {
    var base = slug(title); return freeName(root, base, function (n) { return base + '-' + n; });
  }
  function create(title, demo, rootId) {   // in the folder rootId (the first connected one if none is named); answers the story's reference
    title = String(title || '').trim().slice(0, 120) || 'Untitled story';
    var r = rootId ? rootFor(rootId) : granted()[0]; if (!r) return Promise.reject(nf());
    var data = demo ? JSON.parse(JSON.stringify(demo)) : { version: 4, meta: {}, groups: [], places: [], entities: [], weapons: [], moments: [], keys: [], wkeys: [], filters: [] };
    data.meta = Object.assign({}, data.meta || {}, { nextId: (data.meta || {}).nextId || 1, saved: '', id: '', rev: '', source: '', title: title });
    return unique(r.handle, title).then(function (folder) {
      return sub(r.handle, folder, true).then(function (d) {
        return write(d, 'data.json', JSON.stringify(data)).then(function () { return writeCard(d, folder, title, (data.moments || []).length); });
      }).then(function () { return r.id + '/' + folder; });
    });
  }
  function duplicate(ref) {   // the copy goes in the same folder
    return need(ref).then(function (x) {
      return readStory(ref).then(function (o) {
        if (!o) return null;
        var title = titleOf(o) + ' copy', src;
        o.meta = Object.assign({}, o.meta || {}, { title: title, id: '', rev: '' });
        return unique(x.root, title).then(function (copy) {
          return storyDir(x).then(function (d) { src = d; return sub(x.root, copy, true); }).then(function (dd) {
            // the copy's card takes the chapter count from the original's card (a story kept in pieces has no chapters in data.json)
            return write(dd, 'data.json', JSON.stringify(o)).then(function () {
              return readCard(src, x.folder).catch(function () { return null; });
            }).then(function (c0) { return writeCard(dd, copy, title, c0 ? c0.chapters : (o.moments || []).length); }).then(function () {
              return OLD_PIECE_DIRS.reduce(function (p, f) {
                return p.then(function () {
                  return src.getDirectoryHandle(f).then(function (det) {
                    return sub(dd, f, true).then(function (dt) { return copyTree(det, dt); });
                  }, function () {});
                });
              }, Promise.resolve());
            }).then(function () {
              return src.getDirectoryHandle('images').then(function (im) {
                return sub(dd, 'images', true).then(function (di) { return copyTree(im, di); });
              }, function () {});
            });
          }).then(function () { return x.r.id + '/' + copy; });
        });
      });
    });
  }
  function rename(ref, title) {
    title = String(title || '').trim().slice(0, 120);
    if (!title) return Promise.resolve(false);
    var dir, folderName = '';
    return need(ref).then(function (x) {
      folderName = x.folder;
      return storyDir(x);
    }).then(function (d) {
      dir = d;
      return readText(d, 'data.json');
    }).then(function (txt) {
      var o = JSON.parse(txt), text = txt;
      return sub(dir, 'backups', true).then(function (b) {
        return wholeStoryText(dir).then(function (whole) { return whole ? write(b, 'data-' + stampName() + '-before-rename.json', whole) : null; });
      }).then(function () { return keepUnlogged(dir, 'data.json', text); }).then(function (oldFp) {   // the title's earlier version, kept; the new one is built on it, as a save's is
        o.meta = Object.assign({}, o.meta || {}, { title: title });
        if (oldFp) o._parent = oldFp;
        var t2 = JSON.stringify(o);
        // the title changed, so the card does
        return write(dir, 'data.json', t2).then(function () { return oldFp ? logVersion(dir, 'data.json', t2, fingerprint(t2), [oldFp]) : null; }).then(function () { return readCard(dir, folderName); }).then(function (c0) {
          var nch = c0 ? c0.chapters : (o.moments || []).length;
          return writeCard(dir, folderName, title, nch).then(function () { cardKnown[ref] = { title: title, chapters: nch }; });
        });
      });
    }).then(function () { return true; });
  }
  function trash(ref) {   // moves the story into "Deleted stories" (inside the same folder) so it can be put back by dragging it out again
    return need(ref).then(function (x) {
      return sub(x.root, TRASH, true).then(function (t) {
        var pick2 = function () { return freeName(t, x.folder, function (n) { return x.folder + ' ' + n; }); };
        if (x.root.moveEntry) return pick2().then(function (name) { return x.root.moveEntry(x.folder, t, name); }).then(function () { return true; });   // Google Drive: one call moves the whole story
        return pick2().then(function (name) { return Promise.all([storyDir(x), sub(t, name, true)]); }).then(function (r) { return copyTree(r[0], r[1], function (n) { return n === LOCK; }); }).then(function () { return x.root.removeEntry(x.folder, { recursive: true }); }).then(function () { return true; });
      });
    });
  }

  /* ---------- saving a story ---------- */
  function safeJson(json) {   // JSON put inside a page's script: no "<" at all (so "<!--<script" or "</script" in a story can never end or bend the block), and no line separators
    return json.replace(/</g, '\\u003c').replace(/[\u2028\u2029]/g, function (c) { return c === '\u2028' ? '\\u2028' : '\\u2029'; });
  }
  function viewableCopy(text) {   // a viewable application copy: the page with the story inside, read-only, as one HTML text (made only when asked for, never on a save). Answers null if it cannot be made.
    var o; try { o = JSON.parse(text); } catch (e) { return Promise.resolve(null); }
    if (typeof g.fetch !== 'function' || !g.location || !o || typeof o !== 'object') return Promise.resolve(null);
    return g.fetch('story-page.html', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
      return t ? t.replace('__SERVER__', 'null').replace('__DATA__', function () { return safeJson(JSON.stringify(o)); }) : null;   // (every "<" escaped, as the website's own page is: review 2026-12-09 mac/web #9)
    }).catch(function () { return null; });
  }
  var oldCopyGone = {};   // stories whose old automatic story.html has been looked for in this visit
  function detailEntries(d, sub) {   // the files in one of a story's piece folders (details/, bodies/, snaps/), as { name: text } (none when it has no such folder)
    return d.getDirectoryHandle(sub || 'details').then(function (dd) {
      return names(dd, 'file').then(function (list) {
        var out = {};
        return list.filter(function (f) { return /\.json$/.test(f) && f.charAt(0) !== '.' && (!sub || sub === 'details' || PIECE_OK.test(sub + '/' + f)); }).reduce(function (p, f) {
          return p.then(function () {
            return readText(dd, f).then(function (t) { out[f] = t; }, function () {});
          });
        }, Promise.resolve()).then(function () { return out; });
      });
    }, function (e) { if (notFound(e)) return {}; throw e; });
  }
  function parsedPieces(map) {
    var out = [];
    Object.keys(map).forEach(function (f) {
      try {
        var j = JSON.parse(map[f]);
        if (j && typeof j.key === 'string') out.push(j);
      } catch (e) {}
    });
    return out;
  }
  function openFromDrive(d, dataText) {   // a story in pieces on Google Drive, as the page opens it: what it shows at once, and every file's stamp and fingerprint from the listings
    var files = { 'data.json': dataText }, stamps = {}, fps = { 'data.json': fingerprint(dataText) };
    return pieceStamp(d, 'data.json').then(function (st) { stamps['data.json'] = st; }).then(function () {
      return PIECE_DIRS.reduce(function (p, sub) {
        return p.then(function () {
          return d.getDirectoryHandle(sub).then(function (sd) {
            return sd.infoList().then(function (list) {
              return list.filter(function (f) { return f.kind === 'file' && PIECE_OK.test(sub + '/' + f.name); }).reduce(function (q, f) {
                var rel = sub + '/' + f.name, lazy = sub === 'bodies' || sub === 'snaps';
                stamps[rel] = f.modified + ':' + f.size; if (f.sha256) fps[rel] = f.sha256.slice(0, 16);
                if (lazy && f.sha256) return q;   // read when it is needed
                return q.then(function () { return (sd.readQuick ? sd.readQuick(f.name) : readText(sd, f.name)).then(function (txt) { if (!lazy) files[rel] = txt; fps[rel] = fingerprint(txt); }, function () { delete stamps[rel]; delete fps[rel]; }); });
              }, Promise.resolve());
            });
          }, function (e) { if (!notFound(e)) throw e; });
        });
      }, Promise.resolve());
    }).then(function () { return JSON.stringify({ __pieces: 4, files: files, stamps: stamps, fps: fps, lazy: true }); });
  }
  function readWholeText(d) {   // the whole story as one JSON text: data.json as it is (the old layout); layout 3 (an index of descriptions + bodies/ + snaps/) and layout 2 (details/) put back together
    return readText(d, 'data.json').then(function (t) {
      var o; try { o = JSON.parse(t); } catch (e) { return t; }
      var layout = o && typeof o === 'object' && o.meta ? o.meta.layout : null;
      // the text and snapshots are read when needed; their stamps say they are there
      if (layout === 4 && d.infoList) return openFromDrive(d, t);   // Google Drive: one listing per folder, no text downloaded to stamp it (review 2026-12-09 mac/web #14)
      if (layout === 4) return allPieces(d).then(function (all) {
        var stamps = {}, files = {};
        Object.keys(all).forEach(function (n) { if (!/^(bodies|snaps)\//.test(n)) files[n] = all[n]; });
        var files0 = all, fps = {}; Object.keys(all).forEach(function (n) { fps[n] = fingerprint(all[n]); });
        // the page puts it together
        return Object.keys(files0).reduce(function (p, n) {
          return p.then(function () {
            return pieceStamp(d, n).then(function (st) { stamps[n] = st; });
          });
        }, Promise.resolve()).then(function () { return JSON.stringify({ __pieces: 4, files: files, stamps: stamps, fps: fps, lazy: true }); }); });
      if (layout === 2) return detailEntries(d, 'details').then(function (fs) {
        var det = {};
        parsedPieces(fs).forEach(function (j) { if ('entry' in j) det[j.key] = j.entry; });
        o.details = det;
        return JSON.stringify(o);
      });
      if (layout !== 3) return t;
      return Promise.all([detailEntries(d, 'bodies'), detailEntries(d, 'snaps')]).then(function (r) {
        var det = o.details || {};
        parsedPieces(r[0]).forEach(function (b) {
          var e = det[b.key] || (det[b.key] = {});
          if (b.text && Object.keys(b.text).length) e.text = b.text;
          (e.notes || []).forEach(function (n) { var nb = b.notes && b.notes[n.id]; if (nb) { n.text = nb.text; if (nb.comments) n.comments = nb.comments; } });
          Object.keys(b.scenes || {}).forEach(function (tid) {
            ((e.scenes || {})[tid] || []).forEach(function (sc) { if (b.scenes[tid][sc.id] !== undefined) sc.text = b.scenes[tid][sc.id]; });
          });
        });
        parsedPieces(r[1]).forEach(function (sn) {
          var e = det[sn.key] || {};
          Object.keys(sn.scenes || {}).forEach(function (tid) {
            ((e.scenes || {})[tid] || []).forEach(function (sc) { if (sn.scenes[tid][sc.id]) sc.snaps = sn.scenes[tid][sc.id]; });
          });
        });
        Object.keys(det).forEach(function (k) {
          var e = det[k];
          if (!e.text) e.text = {};
          (e.notes || []).forEach(function (n) { if (typeof n.text !== 'string') n.text = ''; });
          Object.keys(e.scenes || {}).forEach(function (tid) {
            e.scenes[tid].forEach(function (sc) {
              delete sc.words;
              delete sc.preview;
              if (typeof sc.text !== 'string') sc.text = '';
            });
          });
        });
        o.details = det; return JSON.stringify(o);
      });
    });
  }
  function wholeStoryText(d) {   // the single-file text a backup is kept in (no layout mark, so a restored backup is read as a whole story, never as an index); none for layout 4, which only the page puts together
    return layoutOf(d).then(function (l) { return l === 4 ? '{"__pieces":4}' : readWholeText(d); }).then(function (t) {   // (layout 4 answers at once, nothing read: review 2026-12-09 mac/web #14)
      if (/^\{"__pieces":4/.test(t)) return null;
      try {
        var o = JSON.parse(t);
        if (o && o.meta) delete o.meta.layout;
        return JSON.stringify(o);
      } catch (e) { return t; }
    });
  }
  function putBackup(bd, text, tag) {
    var base = 'data-' + stampName() + tag;
    return freeName(bd, base + '.json', function (n) { return base + '-' + n + '.json'; }).then(function (nm) { return write(bd, nm, text); });
  }
  var tabLocks = {};
  /* ---------- fingerprints: the first 16 hex digits of the SHA-256 of a file's exact bytes (UTF-8), worked out the same way by the page and the other hosts ---------- */
  /* fingerprint: begin (build.py copies this block into webstore.js: change it here only) */
  var K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function fingerprint(str) {   // a file's fingerprint: the first 16 hex digits of the SHA-256 of its exact bytes (UTF-8), the same as the hosts work out
    var m = new TextEncoder().encode(String(str)), l = m.length, n = ((l + 9 + 63) >> 6) << 6, b = new Uint8Array(n), w = new Int32Array(64), H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19], i, j;
    b.set(m); b[l] = 0x80; var lo = (l * 8) % 4294967296, hi = Math.floor(l / 536870912);
    b[n - 8] = hi >>> 24;
    b[n - 7] = hi >>> 16;
    b[n - 6] = hi >>> 8;
    b[n - 5] = hi;
    b[n - 4] = lo >>> 24;
    b[n - 3] = lo >>> 16;
    b[n - 2] = lo >>> 8;
    b[n - 1] = lo;
    for (i = 0; i < n; i += 64) {
      for (j = 0; j < 16; j++) w[j] = (b[i + 4 * j] << 24) | (b[i + 4 * j + 1] << 16) | (b[i + 4 * j + 2] << 8) | b[i + 4 * j + 3];
      for (j = 16; j < 64; j++) {
        var x = w[j - 15], y = w[j - 2];
        w[j] = (w[j - 16] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + w[j - 7] + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) | 0;
      }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], gg = H[6], hh = H[7];
      for (j = 0; j < 64; j++) {
        var t1 = (hh + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & gg)) + K256[j] + w[j]) | 0;
        var t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        hh = gg; gg = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0;
      H[1] = (H[1] + bb) | 0;
      H[2] = (H[2] + c) | 0;
      H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0;
      H[5] = (H[5] + f) | 0;
      H[6] = (H[6] + gg) | 0;
      H[7] = (H[7] + hh) | 0;
    }
    var hx = function (v) { return ('0000000' + (v >>> 0).toString(16)).slice(-8); };
    return hx(H[0]) + hx(H[1]);
  }
  /* fingerprint: end */
  var TOMB_FP = fingerprint(TOMB);
  function parentsOf(t) {
    var o;
    try { o = JSON.parse(t); } catch (e) { return []; } if (!o || typeof o !== 'object') return [];
    var out = typeof o._parent === 'string' && FP_OK.test(o._parent) ? [o._parent] : [];
    (Array.isArray(o._merged) ? o._merged : []).forEach(function (x) { if (typeof x === 'string' && FP_OK.test(x) && out.indexOf(x) < 0) out.push(x); });
    return out.slice(0, 5);
  }
  function vdirOf(d, rel, create) {
    return rel.slice(0, -5).split('/').reduce(function (p, part) {
      return p.then(function (dd) { return create ? sub(dd, part, true) : dd.getDirectoryHandle(part); });
    }, create ? sub(d, 'versions', true) : d.getDirectoryHandle('versions'));
  }
  function parseLogged(list) {
    return list.map(function (n) {
      var m = LOGGED.exec(n);
      return m ? { name: n, fp: m[2], parents: m[3] === '0' ? [] : m[3].split('+') } : null;
    }).filter(Boolean);
  }
  function loggedVersions(d, rel) {
    return vdirOf(d, rel, false).then(function (vd) { return names(vd, 'file'); }).then(parseLogged, function (e) {
      if (notFound(e)) return [];
      throw e;
    });
  }
  function logVersion(d, rel, text, fp, parents) {   // keeps a saved version as versions/<path>/<time>-<fingerprint>-<parents>.json (newest 30): every saved version, the one in use too. Answers the kept versions
    return vdirOf(d, rel, true).then(function (vd) {
      var name = utcStampName() + '-' + fp + '-' + (parents.slice(0, 5).join('+') || '0') + '.json';
      return has(vd, name).then(function (y) { return y ? null : write(vd, name, text); }).then(function () { return names(vd, 'file'); }).then(function (all) {
        var js = all.filter(isJson).sort();
        return dropOldest(vd, js, VERSIONS_KEPT, false).then(function () { return parseLogged(js.slice(-VERSIONS_KEPT)); });
      });
    });
  }
  function keepUnlogged(d, rel, text) {   // before a file is replaced or removed: the version on disk is kept if it never was. Answers its fingerprint
    return (text == null ? pieceText(d, rel) : Promise.resolve(text)).then(function (t) {
      if (t == null) return null; var fp = fingerprint(t);
      return loggedVersions(d, rel).then(function (es) {
        return es.some(function (e) { return e.fp === fp; }) ? null : logVersion(d, rel, t, fp, parentsOf(t));
      }).then(function () { return fp; });
    });
  }
  function lostFrom(rel, entries, cur) {   // saves no later save was built on and that are not in the version in use: [{ path, name, base }]
    if (!entries.length || cur == null) return [];
    var byFp = {}, hasChild = {}, seen = {}, todo = [fingerprint(cur)].concat(parentsOf(cur)), out = [];
    entries.forEach(function (e) { (byFp[e.fp] = byFp[e.fp] || []).push(e); e.parents.forEach(function (q) { hasChild[q] = 1; }); });
    while (todo.length) { var f = todo.pop(); if (seen[f]) continue; seen[f] = 1; (byFp[f] || []).forEach(function (e) { todo = todo.concat(e.parents); }); }
    var newest = function (l) { return l.map(function (e) { return e.name; }).sort().pop(); };
    Object.keys(byFp).forEach(function (fp) {
      if (seen[fp] || hasChild[fp] || fp === TOMB_FP) return;
      var name = newest(byFp[fp]), e = byFp[fp].filter(function (x) { return x.name === name; })[0], base = null;
      e.parents.some(function (q) { if (byFp[q]) { base = newest(byFp[q]); return true; } return false; });
      out.push({ path: rel, name: name, base: base });
    });
    return out;
  }
  function copyOk(c) {   // the story file a syncing service's conflicted copy is a copy of ("x 2.json", "x (… conflicted copy …).json", "x (1).json"), or null
    if (typeof c !== 'string' || c.split('/').length > 2) return null;
    var parts = c.split('/'), dd = parts.length === 2 ? parts[0] : '', n = parts[parts.length - 1], m = COPY_OF.exec(n);
    if (!m || (dd && PIECE_DIRS.indexOf(dd) < 0) || PIECE_OK.test(c)) return null;
    var rel = (dd ? dd + '/' : '') + m[1] + '.json'; return PIECE_OK.test(rel) ? rel : null;
  }
  function syncCopies(d) {
    var out = [];
    return [''].concat(PIECE_DIRS).reduce(function (p, sd) { return p.then(function () {
      return (sd ? d.getDirectoryHandle(sd) : Promise.resolve(d)).then(function (dd) { return names(dd, 'file').then(function (list) {
        return list.sort().reduce(function (q, n) { return q.then(function () {
          var c = (sd ? sd + '/' : '') + n, rel = copyOk(c); if (!rel) return;
          // built on the version in use: that is what it changed
          return readText(dd, n).then(function (t) {
            var par = parentsOf(t);
            return Promise.all([loggedVersions(d, rel), pieceText(d, rel)]).then(function (r) {
              var b = r[0].filter(function (e) { return par[0] && e.fp === par[0]; }).map(function (e) { return e.name; }).sort().pop() || null;
              if (par[0] && r[1] != null && fingerprint(r[1]) === par[0]) b = '@current';
              out.push({ path: rel, copy: c, base: b });
            });
          }, function () {});
        }); }, Promise.resolve());
      }); }, function (e) { if (!notFound(e)) throw e; });
    }); }, Promise.resolve()).then(function () { return out; });
  }
  /* ---------- turns for saving: the browser's own lock between tabs, then the lock file .saving in the story folder (which other browsers, the Mac app and the local server see too) ---------- */
  function lockInfo(d) {
    return fileOf(d, LOCK).then(function (f) {
      return f.text().then(function (t) {
        try {
          var o = JSON.parse(t);
          if (o && typeof o === 'object') return o;
        } catch (e) {}
        return { until: (f.lastModified || Date.now()) + LOCK_MS };   // being written this instant (or damaged): someone's turn for its 20 seconds, as the Mac app and the local server see it
      });
    }, function (e) {
      if (notFound(e)) return null;
      throw e;
    });
  }
  function tabLock(name, ms) {   // answers a function that lets go of it, or null if another tab of this browser kept it for ms
    var L = g.navigator && g.navigator.locks; if (!L || typeof L.request !== 'function') return Promise.resolve(function () {});
    return new Promise(function (res) {
      var done = false, ctl = typeof AbortController === 'function' ? new AbortController() : null;
      var t = setTimeout(function () { if (done) return; done = true; if (ctl) ctl.abort(); res(null); }, ms);
      Promise.resolve(L.request(name, ctl ? { signal: ctl.signal } : {}, function () {
        if (done) return;
        done = true;
        clearTimeout(t);
        return new Promise(function (release) { res(release); });
      })).catch(function () {});
    });
  }
  function takeLock(d, ref, by) {   // { token } or { busy: { by, until } }
    return tabLock('scriptorium-save:' + ref, 3000).then(function (release) {
      if (!release) return { busy: { by: 'another tab', until: Date.now() + 1500 } };
      var token = Math.random().toString(36).slice(2) + Date.now().toString(36), fail = function (busy) { release(); return { busy: busy }; };
      return lockInfo(d).then(function (cur) {
        if (cur && typeof cur.until === 'number' && cur.until > Date.now()) return fail({ by: String(cur.by || ''), until: cur.until });
        var mine = JSON.stringify({ token: token, by: String(by || '').slice(0, 80), until: Date.now() + LOCK_MS, at: new Date().toISOString().slice(0, 19) });
        // a moment for anyone who made it at the same instant: the last one written wins
        return write(d, LOCK, mine).then(function () {
          return new Promise(function (r) { setTimeout(r, d._drive ? 700 : 150); });
        })
          .then(function () { return d._drive && d._electOne ? d._electOne(LOCK) : true; })   // Drive can hold two files of one name: the earliest made wins
          .then(function (first) { return first ? lockInfo(d) : null; })
          .then(function (now) {
            if (now && now.token === token) {
              tabLocks[token] = release;
              return { token: token };
            } return fail({ by: String((now && now.by) || ''), until: (now && now.until) || Date.now() + 1500 });
          });
      }).catch(function (e) {   // any step that fails (Drive out of reach, a sign-in that ran out) lets go of this tab's turn, and of the lock file if it is ours (or this tab would wait on itself)
        release();
        return lockInfo(d).then(function (cur) { if (cur && cur.token === token) return d.removeEntry(LOCK, { permanent: true }); }).catch(function () {}).then(function () { throw e; });
      });
    });
  }
  function holdLock(d, token) {   // still this save's turn? then it is kept a while longer
    return lockInfo(d).then(function (cur) {
      if (!cur || cur.token !== token) return false;
      cur.until = Date.now() + LOCK_MS;
      return write(d, LOCK, JSON.stringify(cur)).then(function () { return true; });
    });
  }
  function dropLock(d, token) {
    var rel = tabLocks[token]; delete tabLocks[token];
    return lockInfo(d).then(function (cur) { if (cur && cur.token === token) return d.removeEntry(LOCK, { permanent: true }).catch(function () {}); }).catch(function () {}).then(function () { if (rel) rel(); });
  }

  /* ---------- what AI agents suggest for a story: <stories folder>/agent-suggestions/<story folder>/<set>/ holds a data.json (a whole story, or the story's own small files),
     never the story itself. Each story sees only its own sets. ---------- */
  function suggestDir(root, folder) { return root.getDirectoryHandle(SUGGEST_DIR).then(function (a) { return a.getDirectoryHandle(folder); }); }
  function suggestionSets(root, folder) {
    return suggestDir(root, folder).then(function (sd) {
      return names(sd, 'directory').then(function (list) {
        var out = [];
        return list.filter(function (n) { return SUGGEST_OK.test(n); }).sort().reduce(function (p, n) { return p.then(function () {
          return sd.getDirectoryHandle(n).then(function (d) {
            return fileOf(d, 'data.json').then(function (f) {
              return f.text().then(function (t) {
                var title = ''; try { title = String(((JSON.parse(t) || {}).meta || {}).title || '').slice(0, 120); } catch (e) {}
                return readText(d, 'about.json').then(function (a) {
                  try { return String((JSON.parse(a) || {}).summary || '').slice(0, 2000); } catch (e) { return ''; }
                }, function () { return ''; })
                  .then(function (about) { out.push({ name: n, title: title, about: about, at: f.lastModified }); });
              });
            }, function () {});
          }, function () {});
        }); }, Promise.resolve()).then(function () { return out; });
      });
    }, function (e) { if (notFound(e)) return []; throw e; });
  }
  function suggestionFiles(root, folder, name) {
    if (typeof name !== 'string' || !SUGGEST_OK.test(name)) return Promise.resolve(null);
    var files = {}, total = 0, base;
    var take = function (d, n, rel) { return readText(d, n).then(function (t) { total += t.length; if (total <= MAX_SAVE) files[rel] = t; }, function () {}); };
    return suggestDir(root, folder).then(function (sd) { return sd.getDirectoryHandle(name); }).then(function (d) {
      base = d; return has(d, 'data.json');
    }).then(function (ok) {
      if (!ok) return null;
      return take(base, 'data.json', 'data.json').then(function () { return take(base, 'about.json', 'about.json'); }).then(function () {
        return PIECE_DIRS.reduce(function (p, sub) { return p.then(function () {
          return base.getDirectoryHandle(sub).then(function (dd) {
            return names(dd, 'file').then(function (l) {
              return l.filter(function (n) { return /\.json$/.test(n); }).sort().reduce(function (q, n) {
                return q.then(function () { return take(dd, n, sub + '/' + n); });
              }, Promise.resolve());
            });
          }, function () {});
        }); }, Promise.resolve());
      }).then(function () { return files; });
    }, function (e) { if (notFound(e)) return null; throw e; });
  }
  /* ---------- who has a story open: one small file per open window in .presence/, refreshed every minute or so; files an hour old are cleared away ---------- */
  function presence(d, me, leave) {
    var now = Date.now(), mid = me && typeof me.id === 'string' && PRESENCE_ID.test(me.id) ? me.id : null;
    return sub(d, PRESENCE_DIR, !!(mid && !leave)).then(function (pd) {
      if (mid && leave) return pd.removeEntry(mid + '.json', { permanent: true }).catch(function () {}).then(function () { return []; });
      var o = mid ? {
        id: mid, name: String(me.name || '').slice(0, 80), editing: Array.isArray(me.editing) ? me.editing.filter(function (k) { return typeof k === 'string'; }).slice(0, 40).map(function (k) { return k.slice(0, 200); }) : [], open: String(me.open || '').slice(0, 200), saved: typeof me.saved === 'string' ? me.saved.slice(0, 25) : null, t: now
      } : null;
      return (o ? write(pd, mid + '.json', JSON.stringify(o)) : Promise.resolve()).then(function () { return names(pd, 'file'); }).then(function (list) {
        var out = [];
        return list.filter(function (n) { return /\.json$/.test(n); }).reduce(function (p, n) { return p.then(function () {
          if (n === mid + '.json') { out.push(o); return; }   // its own: just written
          return readText(pd, n).then(function (t) {
            var x;
            try { x = JSON.parse(t); } catch (e) { return; } if (!x || typeof x.t !== 'number') return;
            if (now - x.t > PRESENCE_OLD_MS) return pd.removeEntry(n, { permanent: true }).catch(function () {});
            out.push(x);
          }, function () {});
        }); }, Promise.resolve()).then(function () { return out; });
      });
    }, function (e) { if (notFound(e)) return []; throw e; });
  }
  // the folder a piece's file is in, and its name
  function at(d, rel, create) {
    var p = rel.split('/');
    return p.length === 1 ? Promise.resolve([d, p[0]]) : (create ? sub(d, p[0], true) : d.getDirectoryHandle(p[0])).then(function (dd) { return [dd, p[1]]; });
  }
  function pieceStamp(d, rel) {
    return at(d, rel, false).then(function (x) { return fileInfo(x[0], x[1]); }).then(function (i) { return i ? i.modified + ':' + i.size : null; }, function (e) {
      if (notFound(e)) return null;
      throw e;
    });
  }
  function pieceText(d, rel) {
    return at(d, rel, false).then(function (x) { return readText(x[0], x[1]); }).catch(function (e) {
      if (notFound(e)) return null;
      throw e;
    });
  }
  function layoutOf(d) {   // the layout data.json says the story is kept in (4: in pieces), or null
    return readText(d, 'data.json').then(function (t) { try { var o = JSON.parse(t); return o && o.meta && typeof o.meta.layout === 'number' ? o.meta.layout : null; } catch (e) { return null; } }, function () { return null; });
  }
  function splitSince(d, fresh, withText) {   // review 2026-12-09 #1: a save that says "fresh" (the page's first save into pieces) on a story another window or writer has split since:
    if (!fresh) return Promise.resolve(null);   // every file on disk goes back to be merged ({ path: stamp }, or with withText { path: { text, stamp } }), instead of the pieces being cleared
    return layoutOf(d).then(function (l) {
      if (l !== 4) return null;
      return allPieces(d).then(function (all) {
        var out = {};
        return Object.keys(all).reduce(function (p, n) { return p.then(function () { return pieceStamp(d, n).then(function (s) { out[n] = withText ? { text: all[n], stamp: s } : s; }); }); }, Promise.resolve()).then(function () { return out; });
      });
    });
  }
  function allPieces(d) {   // every file of a story kept in pieces (layout 4), as { path: text }
    var out = {};
    return readText(d, 'data.json').then(function (t) {
      out['data.json'] = t;
      return PIECE_DIRS.reduce(function (p, sub) {
        return p.then(function () {
          return detailEntries(d, sub).then(function (fs) {
            Object.keys(fs).forEach(function (n) { out[sub + '/' + n] = fs[n]; });
          });
        });
      }, Promise.resolve());
    }).then(function () { return out; });
  }
  // before a file that is not readable text is written over or removed: its exact bytes are kept among its versions (as the Mac app keeps them); answers null (no text)
  function curOrRaw(d, rel) {
    return pieceText(d, rel).catch(function (e) {
      if (!e || e.name !== 'NotReadable') throw e;
      return at(d, rel, false).then(function (x) { return readBytes(x[0], x[1]); }).then(function (b) {
        return vdirOf(d, rel, true).then(function (vd) { var base = utcStampName(); return freeName(vd, base + '.json', function (n) { return base + '-' + n + '.json'; }).then(function (nm) { return write(vd, nm, b); }); });   // (named as earlier versions are, so History lists it)
      }).then(function () { return null; });
    });
  }
  function keepVersion(d, rel) {   // the file at rel is kept as an earlier version (versions/<path>/<time>.json, newest 30) before it is replaced or removed
    return pieceText(d, rel).then(function (t) {
      if (t == null) return;
      return vdirOf(d, rel, true).then(function (vd) {
        var base = utcStampName();
        return freeName(vd, base + '.json', function (n) { return base + '-' + n + '.json'; }).then(function (nm) { return write(vd, nm, t); }).then(function () { return keepNewest(vd, 'file', VERSIONS_KEPT, isJson); });
      });
    });
  }
  function versions(ref, paths) {   // the earlier versions of some pieces, newest first: [{ path, name, by, at }]
    var out = [];
    return need(ref).then(storyDir).then(function (d) {
      return (paths || []).filter(function (p) { return typeof p === 'string' && PIECE_OK.test(p); }).reduce(function (pr, p) { return pr.then(function () {
        return vdirOf(d, p, false).then(function (vd) { return names(vd, 'file').then(function (all) {
          return all.filter(function (n) {
            var lm = LOGGED.exec(n);
            return VERSION_OK.test(n) && !(lm && lm[2] === TOMB_FP);
          }).reduce(function (q, n) {
            return q.then(function () {
              var lm = LOGGED.exec(n);
              return readText(vd, n).then(function (t) {
                var o = {};
                try { o = JSON.parse(t); } catch (e) {} out.push({ path: p, name: n, by: String(o._by || ''), at: String(o._at || ''), fp: lm ? lm[2] : null });
              }, function () { out.push({ path: p, name: n, by: '', at: '', fp: lm ? lm[2] : null }); });   // one that is not readable text is listed without its details, never emptying the list (review 2026-12-09 mac/web #13, as the local server does)
            });
          }, Promise.resolve());
        }); }, function () {});
      }); }, Promise.resolve());
    }).then(function () { return out.sort(function (a, b) { var x = String(a.at || ''), y = String(b.at || ''); return x !== y ? (y < x ? -1 : 1) : (b.name < a.name ? -1 : b.name > a.name ? 1 : 0); }); });   // newest first: by time, then name (a version with no time last, as the others list it)
  }
  function readVersion(ref, p, name) {
    if (!(PIECE_OK.test(p || '') && VERSION_OK.test(name || ''))) return Promise.resolve(null);
    return need(ref).then(storyDir).then(function (d) { return vdirOf(d, p, false); }).then(function (vd) { return readText(vd, name); }).catch(function () { return null; });
  }
  function snapshotBackup(dir) {   // a copy of the story as it is on disk now (data.json and every piece folder) in backups/data-<time>/: made here, so no whole story travels from the page
    return readText(dir, 'data.json').then(function (t) {
      var o; try { o = JSON.parse(t); } catch (e) { return false; } if (!o || !o.meta || o.meta.layout !== 4) return false;
      return sub(dir, 'backups', true).then(function (bd) {
        var base = 'data-' + stampName(), made = null;
        return freeName(bd, base, function (n) { return base + '-' + n; }).then(function (nm) { made = nm; return sub(bd, nm, true); }).then(function (dest) {
          return write(dest, 'data.json', t).then(function () {
            return PIECE_DIRS.reduce(function (p, f) {
              return p.then(function () {
                return dir.getDirectoryHandle(f).then(function (src) {
                  return sub(dest, f, true).then(function (dd) { return copyTree(src, dd); });
                }, function () {});
              });
            }, Promise.resolve());
          });
        }).then(function () { return keepNewest(bd, 'directory', BACKUPS_KEPT, isBackup); }).then(function () { return true; }, function () {
          // a copy that failed part way is taken away (Restore never offers a half copy), and the save goes on without it, as in the Mac app and the local server (review 2026-12-09 mac/web #12)
          return (made ? bd.removeEntry(made, { recursive: true, permanent: true }).catch(function () {}) : Promise.resolve()).then(function () { return false; });
        });   // the newest 60 folder copies (whole-story files are trimmed on their own, by Save)
      });
    });
  }
  function clockNow() {
    var d = new Date(), p = function (v) { return String(v).padStart(2, '0'); };
    return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function afterSave(ref, dir, xr, c) {   // a save finished: the stories screen's card follows the title and the number of chapters; an older version's automatic story.html and timeline.html go (as the local server does)
    c = c || {};
    if (typeof c.title === 'string' && Number.isInteger(c.chapters)) {
      var now = { title: c.title.trim() || 'Untitled story', chapters: c.chapters }, k = cardKnown[ref];
      if (!k || k.title !== now.title || k.chapters !== now.chapters) {
        cardKnown[ref] = now;
        writeCard(dir, xr.folder, now.title, now.chapters);
      }
    }
    if (!xr.root._drive && !oldCopyGone[ref]) {
      oldCopyGone[ref] = true;
      ['story.html', 'timeline.html'].forEach(function (n) {
        try { Promise.resolve(dir.removeEntry(n)).catch(function () {}); } catch (e) {}
      });
    }
  }
  // the file is not as the page last saw it (m.base: its stamp then)
  function stampMoved(dir, m, check) {
    return check ? pieceStamp(dir, m.path).then(function (now) { return now !== (m.base == null ? null : m.base); }) : Promise.resolve(false);
  }
  // this tab's turn to save is let go of (the browser's lock; the lock file is left to dropLock or its 20 seconds)
  function releaseTab(token) { var r = token && tabLocks[token]; delete tabLocks[token]; if (r) r(); }
  function call(ref, m) {   // one small request from the page while it saves, file by file: begin, read, write, remove, end; unlock, stamps, checks, readCopy, dropCopy; presence, leave (as in the Mac app)
    var okPath = function (p) { return typeof p === 'string' && PIECE_OK.test(p); }, dir, xr, tk = m && typeof m.lock === 'string' ? m.lock : null;
    return need(ref).then(function (x) { xr = x; return storyDir(x); }).then(function (d) {
      dir = d; m = m || {};
      var token = typeof m.lock === 'string' ? m.lock : null;
      return ((m.op === 'write' || m.op === 'remove') && token ? holdLock(dir, token) : Promise.resolve(true)).then(function (held) {
      if (!held) { releaseTab(token); return { ok: false, lockLost: true }; }   // the save took so long that its turn lapsed: it starts again (and this tab's turn goes, or no save here could start)
      if (m.op === 'begin') {
        var paths = m.paths || [], bases = m.bases || {};
        if (!Array.isArray(paths) || !paths.every(okPath) || typeof bases !== 'object' || Array.isArray(bases)) return { ok: false, error: 'That is not a story file.' };   // (as the local server checks)
        return takeLock(dir, ref, m.writer).then(function (lk) {
          if (lk.busy) return { ok: false, busy: lk.busy };
          var mine = lk.token;
          return splitSince(dir, m.fresh, false).then(function (split) {
          if (split) return dropLock(dir, mine).then(function () { return { ok: false, conflicts: split }; });
          return (m.fresh ? Promise.resolve({}) : paths.reduce(function (p, path) {
            return p.then(function (c) {
              return pieceStamp(dir, path).then(function (now) {
                if (now !== (bases[path] == null ? null : bases[path])) c[path] = now;
                return c;
              });
            });
          }, Promise.resolve({}))).then(function (conflicts) {
            if (Object.keys(conflicts).length) return dropLock(dir, mine).then(function () { return { ok: false, conflicts: conflicts }; });
            return (m.migrate || m.fresh ? wholeStoryText(dir).then(function (old) {   // review 2026-12-09 #3: every first save into pieces keeps the story as it was, whole
              return old ? sub(dir, 'backups', true).then(function (bd) { return putBackup(bd, old, '-before-split'); }) : null;
            }) : Promise.resolve()).then(function () {
              return m.backup ? snapshotBackup(dir) : false;
            }).then(function (backed) {
              if (!m.fresh) return { ok: true, backedUp: !!backed, lock: mine };
              // an older layout: nothing of it may stay
              return OLD_PIECE_DIRS.reduce(function (p, f) {
                return p.then(function () { return dir.removeEntry(f, { recursive: true, permanent: true }).catch(function () {}); });
              }, Promise.resolve()).then(function () { return { ok: true, backedUp: !!backed, lock: mine }; });
            });
          });
          }).catch(function (e) { return dropLock(dir, mine).then(function () { throw e; }); });
        });
      }
      if (m.op === 'read') {
        if (!okPath(m.path)) return { ok: false, error: 'No such file.' };
        return Promise.all([pieceText(dir, m.path), pieceStamp(dir, m.path)]).then(function (r) { return { ok: true, text: r[0], stamp: r[1], fp: r[0] == null ? null : fingerprint(r[0]) }; });
      }
      if (m.op === 'write') {
        var o; try { o = typeof m.text === 'string' && utf8Size(m.text) <= MAX_FILE ? JSON.parse(m.text) : null; } catch (e) { o = null; }   // (bytes, as the Mac app counts)
        if (!okPath(m.path) || !o || typeof o !== 'object' || Array.isArray(o) || (m.path === 'data.json' && !(Number.isInteger(o.version) && o.version >= 3))) return { ok: false, error: 'That is not a story file.' };
        return stampMoved(dir, m, !m.fresh && 'base' in m).then(function (moved) {
          if (moved) return { ok: false, conflict: true };
          return curOrRaw(dir, m.path).then(function (cur) {
            if (!m.fresh && 'parent' in m && (cur == null ? null : fingerprint(cur)) !== (m.parent == null ? null : m.parent)) return { ok: false, conflict: true };   // its words changed since it was read
            var fp = fingerprint(m.text), declared = 'parent' in m ? m.parent : (cur == null ? null : fingerprint(cur)), parents = [declared].concat(Array.isArray(m.merged) ? m.merged : []).filter(function (x) { return typeof x === 'string' && FP_OK.test(x); });   // a write that does not say what it was built on was built on what it replaced
            return (!m.fresh && cur != null ? keepUnlogged(dir, m.path, cur) : Promise.resolve()).then(function () { return at(dir, m.path, true); }).then(function (x) { return write(x[0], x[1], m.text); })
              .then(function () { return logVersion(dir, m.path, m.text, fp, parents); }).then(function (kept) {
                return pieceStamp(dir, m.path).then(function (st) { return { ok: true, stamp: st, fp: fp, lost: lostFrom(m.path, kept, m.text) }; });
              });
          });
        });
      }
      if (m.op === 'remove') {
        if (!okPath(m.path)) return { ok: false, error: 'No such file.' };
        return stampMoved(dir, m, 'base' in m).then(function (moved) {
          if (moved) return { ok: false, conflict: true };
          return curOrRaw(dir, m.path).then(function (cur) {
            if (typeof m.parent === 'string' && (cur == null ? null : fingerprint(cur)) !== m.parent) return { ok: false, conflict: true };
            return (cur == null ? Promise.resolve() : keepUnlogged(dir, m.path, cur).then(function (fp) { return logVersion(dir, m.path, TOMB, TOMB_FP, [fp]); }))
              // keeping its version must work; only "already gone" is fine
              .then(function () {
                return at(dir, m.path, false).then(function (x) { return x[0].removeEntry(x[1], { permanent: true }); }).catch(goneOk);
              }).then(function () { return { ok: true }; });
          });
        });
      }
      if (m.op === 'end') {
        return (token ? dropLock(dir, token) : Promise.resolve()).then(function () {
          afterSave(ref, dir, xr, m.card);
          return { ok: true, time: clockNow() };
        });
      }
      if (m.op === 'unlock') return (token ? dropLock(dir, token) : Promise.resolve()).then(function () { return { ok: true }; });
      if (m.op === 'stamps') {
        var st = {};
        return (m.paths || []).filter(okPath).reduce(function (p, path) {
          return p.then(function () {
            return pieceStamp(dir, path).then(function (v) { st[path] = v; });
          });
        }, Promise.resolve()).then(function () { return { ok: true, stamps: st }; });
      }
      if (m.op === 'checks') {   // lost saves and syncing services' conflicted copies, to merge back in; Drive is not scanned at opening (a request per file): its writes are checked instead
        if (dir._drive) return { ok: true, lost: [], copies: [], skipped: true };
        var lost = [];
        return allPieces(dir).then(function (all) {
          return Object.keys(all).sort().reduce(function (p, rel) {
            return p.then(function () {
              return loggedVersions(dir, rel).then(function (es) { lost = lost.concat(lostFrom(rel, es, all[rel])); });
            });
          }, Promise.resolve());
        })
          .then(function () { return syncCopies(dir); }).then(function (copies) { return { ok: true, lost: lost, copies: copies }; });
      }
      if (m.op === 'suggestions') return suggestionSets(xr.root, xr.folder).then(function (sets) { return { ok: true, sets: sets, folder: xr.folder }; });   // what AI agents suggested, in agent-suggestions/ beside the stories
      if (m.op === 'suggestion') return suggestionFiles(xr.root, xr.folder, m.name).then(function (files) { return files ? { ok: true, files: files } : { ok: false, error: 'There is no such set of suggestions.' }; });
      if (m.op === 'presence' || m.op === 'leave') return presence(dir, m.me, m.op === 'leave').then(function (people) { return { ok: true, now: Date.now(), people: people }; });   // who else has the story open, and leaving it
      if (m.op === 'readCopy' || m.op === 'dropCopy') {
        var rel = copyOk(m.copy); if (!rel) return { ok: false, error: 'No such file.' };
        return at(dir, m.copy, false).then(function (x) { return readText(x[0], x[1]).then(function (t) {
          if (m.op === 'readCopy') return { ok: true, text: t, path: rel };
          return keepUnlogged(dir, rel, t).then(function () { return x[0].removeEntry(x[1], { permanent: true }); }).then(function () { return { ok: true }; });   // kept with the file's versions before it goes
        }); }).catch(function (e) { if (notFound(e)) return m.op === 'readCopy' ? { ok: true, text: null, path: rel } : { ok: true }; throw e; });
      }
      return { ok: false, error: 'Unknown request.' };
      });
    }).catch(function (e) { releaseTab(tk); return { ok: false, error: plainError(e), reauth: !!(e && e.name === 'AuthExpired') }; });   // a step of a save that failed (a sign-in that ran out, Drive out of reach) lets go of this tab's turn
  }
  function save(ref, msg) {   // msg: { files, removed, bases, backup, fresh, migrate, card } as the page sends it (layout 4). Answers { ok, time, stamps }, { ok:false, conflicts } or { ok:false, error }
    var bad = Promise.resolve({ ok: false, error: 'That is not a story file.' });
    if (!msg || typeof msg.files !== 'object' || !msg.files) return bad;
    var files = msg.files, removed = msg.removed || [], bases = msg.bases || {}, fnames = Object.keys(files);
    if (!Array.isArray(removed) || !fnames.concat(removed).every(function (n) { return typeof n === 'string' && PIECE_OK.test(n); }) || (msg.backup != null && typeof msg.backup !== 'string')) return bad;
    for (var i = 0; i < fnames.length; i++) {
      var t = files[fnames[i]], j;
      if (typeof t !== 'string' || utf8Size(t) > MAX_FILE) return bad;
      try { j = JSON.parse(t); } catch (e) { return bad; } if (!j || typeof j !== 'object' || Array.isArray(j) || (fnames[i] === 'data.json' && !(Number.isInteger(j.version) && j.version >= 3))) return bad;
    }
    var dir, xr, bd, order = fnames.filter(function (n) { return n !== 'data.json'; }).concat(fnames.indexOf('data.json') >= 0 ? ['data.json'] : []);
    return need(ref).then(function (x) { xr = x; return storyDir(x); }).then(function (d) { dir = d;
      var check = msg.fresh ? splitSince(dir, true, true).then(function (s) { return s || {}; }) : fnames.concat(removed).reduce(function (p, n) { return p.then(function (c) { return pieceStamp(dir, n).then(function (now) {
        if (now === (bases[n] == null ? null : bases[n])) return c;
        return pieceText(dir, n).then(function (cur) { c[n] = { text: cur, stamp: now }; return c; });
      }); }); }, Promise.resolve({}));   // (a fresh save on a story split since: review 2026-12-09 #1, as in begin)
      return check.then(function (conflicts) {
        if (Object.keys(conflicts).length) return { ok: false, error: 'Someone else changed this story.', conflicts: conflicts };   // nothing is written: the page merges and saves again
        return sub(dir, 'backups', true).then(function (b) { bd = b;
          return msg.migrate || msg.fresh ? wholeStoryText(dir).then(function (old) { return old ? putBackup(bd, old, '-before-split') : null; }, function () {}) : null;   // the story as it was, whole, whatever older layout it was in (review 2026-12-09 #3: every first save)
        }).then(function () { return msg.backup ? putBackup(bd, msg.backup, '') : null; }).then(function () {
          return keepNewest(bd, 'file', BACKUPS_KEPT, function (n) { return isBackup(n) && isJson(n); });   // the newest 60 whole-story files (folder copies are trimmed on their own)
        }).then(function () {
          var chain = Promise.resolve();
          // an older layout: nothing of it may stay
          if (msg.fresh) OLD_PIECE_DIRS.forEach(function (f) {
            chain = chain.then(function () { return dir.removeEntry(f, { recursive: true, permanent: true }).catch(function () {}); });
          });
          order.forEach(function (n) {
            chain = chain.then(function () { return msg.fresh ? null : keepVersion(dir, n); }).then(function () { return at(dir, n, true); }).then(function (x) { return write(x[0], x[1], files[n]); });
          });
          // only "already gone" is fine: a failed write before it still fails the save
          removed.forEach(function (n) {
            chain = chain.then(function () { return keepVersion(dir, n); }).then(function () { return at(dir, n, false); }).then(function (x) { return x[0].removeEntry(x[1], { permanent: true }); }, goneOk);
          });
          return chain;
        }).then(function () {
          afterSave(ref, dir, xr, msg.card);
          var stamps = {};
          return fnames.concat(removed).reduce(function (p, n) {
            return p.then(function () {
              return pieceStamp(dir, n).then(function (s) { stamps[n] = s; });
            });
          }, Promise.resolve()).then(function () {
            return { ok: true, time: clockNow(), stamps: stamps };
          });
        });
      });
    }).catch(function (e) { return { ok: false, error: plainError(e), reauth: !!(e && e.name === 'AuthExpired') }; });
  }
  function openStory(ref) {   // what the page needs to start: the story's text
    return isStory(ref).then(function (ok) {
      if (!ok) return null;
      return need(ref).then(storyDir).then(function (d) { return readWholeText(d); }).then(function (t) { return { text: t }; });
    });
  }

  /* ---------- pictures ---------- */
  function addImage(ref, ext, b64) {
    ext = String(ext || '').toLowerCase(); if (ext === 'jpeg') ext = 'jpg';
    if (['png', 'jpg', 'gif', 'webp'].indexOf(ext) < 0 || String(b64 || '').length > 14000000) return Promise.resolve({ ok: false, error: 'That picture could not be read.' });
    var bin; try { bin = g.atob(b64); } catch (e) { return Promise.resolve({ ok: false, error: 'That picture could not be read.' }); }
    var bytes = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    var name = 'img-' + Date.now() + '-' + hex(4) + '.' + ext;
    return need(ref).then(storyDir).then(function (d) { return sub(d, 'images', true); }).then(function (im) { return write(im, name, bytes); }).then(function () { return { ok: true, name: name }; }, function (e) { return { ok: false, error: plainError(e) }; });
  }
  var pics = {};   // story reference/name -> an address the page can show
  // the pictures read for an item the person has left: let go
  function releasePictures(ref) {
    Object.keys(pics).forEach(function (k) {
      if (k.indexOf(ref + '/') === 0) {
        if (pics[k] && pics[k] !== BLANK) {
          try { g.URL.revokeObjectURL(pics[k]); } catch (e) {}
        } delete pics[k];
      }
    });
  }
  function imgUrl(ref, name) {   // synchronous, because the page asks while it draws: a blank until the picture has been read, then every <img data-f="name"> is filled in
    var key = ref + '/' + name; if (pics[key]) return pics[key];
    if (!IMAGE_OK.test(name || '') || !g.document) return BLANK;
    var x = resolve(ref);
    // the page drew before the folders were found: ask again once they are
    if (!x) {
      whenReady().then(function () { if (resolve(ref)) imgUrl(ref, name); });
      return BLANK;
    }
    pics[key] = BLANK;
    storyDir(x).then(function (d) { return sub(d, 'images'); }).then(function (im) { return fileOf(im, name); }).then(function (f) {
      var u = g.URL.createObjectURL(new g.Blob([f], { type: MIMES[name.split('.').pop().toLowerCase()] || 'application/octet-stream' }));
      pics[key] = u;
      Array.prototype.forEach.call(g.document.querySelectorAll('img[data-f]'), function (im2) { if (im2.getAttribute('data-f') === name) im2.src = u; });
    }).catch(function () { delete pics[key]; });
    return BLANK;
  }

  /* ---------- what the stories screen asks for ---------- */
  function act(m, demo) {   // the same messages the stories screen sends the Mac app: new, rename, duplicate, delete
    var kind = m && m.type, ref = String((m && m.folder) || '');
    return Promise.resolve().then(function () {
      if (kind === 'new') return create(m.title, m.demo ? demo : null, m.root).then(function (f) { return { open: f }; });
      return isStory(ref).then(function (ok) {
        if (!ok) return { error: 'No such story.' };
        if (['rename', 'duplicate', 'delete'].indexOf(kind) < 0) return { error: 'Not found.' };
        return need(ref).then(storyDir).then(function (d) {   // review 2026-12-09 #5: renaming, copying and deleting take the story's turn, as a save does
          return takeLock(d, ref, 'the stories screen').then(function (lk) {
            if (lk.busy) return { error: (lk.busy.by || 'Someone') + ' is saving this story right now. Try again in a moment.' };
            var run = kind === 'rename' ? function () { return rename(ref, m.title).then(function (r) { return { ok: r }; }); }
              : kind === 'duplicate' ? function () { return duplicate(ref).then(function (r) { return { ok: !!r }; }); }
              : null;
            var renew = setInterval(function () { holdLock(d, lk.token).catch(function () {}); }, 5000), done = function () { clearInterval(renew); };   // a long copy keeps its turn (it lapses after 20 s)
            if (!run) return need(ref).then(function (x) {
              if (x.root.moveEntry) { done(); return dropLock(d, lk.token).then(function () { return trash(ref); }); }   // Google Drive: one request moves the whole story (its turn goes first, so it leaves without one)
              return trash(ref).then(function () { done(); releaseTab(lk.token); }, function (e) { done(); return dropLock(d, lk.token).then(function () { throw e; }); });   // a folder on the device: copied (without the lock) and then removed, all while holding the turn, so no save lands in between (review 2026-12-09 mac/web #11)
            }).then(function () { return { ok: true }; });
            return run().then(function (r) { done(); return dropLock(d, lk.token).then(function () { return r; }); }, function (e) { done(); return dropLock(d, lk.token).then(function () { throw e; }); });
          });
        });
      });
    }).catch(function (e) { return { error: plainError(e) }; });
  }

  g.WS = {
    releasePictures: releasePictures, fingerprint: fingerprint, slowSteps: slowSteps, supported: supported, init: init, ready: whenReady, state: state, folders: folders, addFolder: addFolder, addDrive: addDrive, prepareDrive: prepareDrive, testMode: testMode, driveReady: function () { return !!(g.WSDrive && g.google && g.google.accounts && g.google.accounts.oauth2); }, driveAvailable: driveAvailable, reauth: grantFolder, removeFolder: removeFolder, grantFolder: grantFolder, list: list, create: create, duplicate: duplicate, rename: rename, trash: trash, save: save, openStory: openStory, addImage: addImage, viewableCopy: viewableCopy, versions: versions, readVersion: readVersion, call: call, pieceStampOf: function (ref, rel) {
      return need(ref).then(storyDir).then(function (d) { return pieceStamp(d, rel); });
    }, imgUrl: imgUrl, act: act, looksLikeStory: looksLikeStory, readStory: readStory, TRASH: TRASH, slug: slug
  };
  whenReady();   // find the folders as soon as the page loads
})(typeof window !== 'undefined' ? window : globalThis);
