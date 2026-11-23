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
  var FOLDER_OK = /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,80}$/, IMAGE_OK = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/;
  var TRASH = 'Deleted stories';   // a story the author deletes is moved here (inside their folder), never destroyed outright
  var MIMES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';   // shown for a picture until it has been read from the folder
  var S = { roots: [], kind: '' }, ready = null;   // roots: [{ id, handle, name, perm }]: every folder the author has connected

  /* ---------- remembering the chosen folders (IndexedDB keeps the handles between visits) ---------- */
  function within(ms, pr, fallback, what) {   // a step at startup never waits forever: after ms it gives up (fallback), and says which step it was
    return new Promise(function (res, rej) { var done = false, t = setTimeout(function () { if (done) return; done = true; S.slow = (S.slow || []).concat([what]); if (fallback === undefined) rej(new Error(what + ' did not answer')); else res(fallback); }, ms);
      pr.then(function (v) { if (!done) { done = true; clearTimeout(t); res(v); } }, function (e) { if (!done) { done = true; clearTimeout(t); rej(e); } }); });
  }
  function idb() {
    return new Promise(function (res, rej) {
      var r = g.indexedDB.open('scriptorium-web', 1);
      r.onupgradeneeded = function () { r.result.createObjectStore('kv'); };
      r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.onblocked = function () { rej(new Error('the browser storage is held by another Scriptorium tab')); };
    });
  }
  function idbGet(k) { return idb().then(function (db) { return new Promise(function (res, rej) { var q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); }; }); }); }
  function idbSet(k, v) { return idb().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = function () { res(); }; t.onerror = function () { rej(t.error); }; }); }); }
  function persist() { return idbSet('roots', S.roots.map(function (r) { return r.kind === 'drive' ? { id: r.id, kind: 'drive', rec: r.rec } : { id: r.id, handle: r.handle }; })).catch(function () {}); }   // a Drive account is remembered by its folder, never by a sign-in token

  function supported() { return typeof g.showDirectoryPicker === 'function'; }
  function testMode() { try { var v = g.sessionStorage.getItem('scriptorium:store'); return v === 'browser-test' ? 1 : (v === 'browser-test2' ? 2 : 0); } catch (e) { return 0; } }   // 1 or 2 private test folders
  function folders() {   // what the author sees: each connected folder with a name that tells identical names apart
    var seen = {};
    return S.roots.map(function (r) { var n = r.name; seen[n] = (seen[n] || 0) + 1; return { id: r.id, name: seen[n] > 1 ? n + ' (' + seen[n] + ')' : n, perm: r.perm, kind: r.kind || 'folder' }; });
  }
  function state() {
    var f = folders(), any = f.some(function (x) { return x.perm === 'granted'; });
    return { supported: supported() || testMode() || !!f.length, kind: S.kind, folders: f, perm: !f.length ? 'none' : (any ? 'granted' : (f.every(function (x) { return x.perm === 'denied'; }) ? 'denied' : 'prompt')), name: f.map(function (x) { return x.name; }).join(', ') };
  }
  function query(h) { return within(5000, Promise.resolve().then(function () { return h.queryPermission({ mode: 'readwrite' }); }), 'prompt', 'checking a folder’s permission').catch(function () { return 'denied'; }); }
  function mk(id, handle, perm) { return { id: id, handle: handle, name: handle.name, perm: perm, kind: 'folder' }; }
  function mkDrive(id, rec) {   // a Google Drive account: ready only while this tab holds a sign-in for it
    var D = g.WSDrive;
    return { id: id, kind: 'drive', rec: rec, handle: D ? D.dir(rec, id) : null, name: D ? D.label(rec) : 'Google Drive', perm: D && D.hasToken(id) ? 'granted' : 'prompt' };
  }
  function needDrive() {   // the Drive code is only fetched when it is wanted
    if (g.WSDrive) return Promise.resolve();
    return new Promise(function (res, rej) {
      if (!g.document) return rej(new Error('Google Drive is not available here.'));
      var sc = g.document.createElement('script'); sc.src = 'webdrive.js'; sc.onload = function () { res(); }; sc.onerror = function () { rej(new Error('Google Drive support could not be loaded.')); };
      g.document.head.appendChild(sc);
    });
  }
  function driveAvailable() { var c = g.SCRIPTORIUM_CONFIG || {}; return !!(c.googleClientId && c.googleSignInScript && c.googleDriveApi && c.googleDriveUpload); }   // the client id and Google's addresses all come from the settings
  function prepareDrive() { return driveAvailable() ? needDrive().then(function () { return g.WSDrive.prepare(); }).catch(function () {}) : Promise.resolve(); }   // get Google's sign-in ready before the click that needs it
  function newId() { return 'f' + Date.now().toString(36) + hex(3); }

  function init(opts) {   // finds the folders the author connected before. opts.handles / opts.handle: use these folders (tests)
    opts = opts || {};
    if (opts.handles || opts.handle) {
      S.kind = 'test'; S.roots = (opts.handles || [opts.handle]).map(function (h, i) { return mk('r' + (i + 1), h, 'granted'); });
      return Promise.resolve(state());
    }
    if (testMode()) {   // the browser's own private storage, for trying the page without choosing a folder
      var n = testMode(), ids = n === 2 ? ['test', 'test2'] : ['test'];
      return g.navigator.storage.getDirectory().then(function (d) { return Promise.all(ids.map(function (id) { return d.getDirectoryHandle('scriptorium-' + id, { create: true }); })); }).then(function (hs) { S.kind = 'test'; S.roots = hs.map(function (h, i) { return mk(ids[i], h, 'granted'); }); return state(); });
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
      return Promise.all(S.roots.map(function (r) { return Promise.resolve(r.handle.isSameEntry ? r.handle.isSameEntry(h) : false).catch(function () { return false; }); })).then(function (same) {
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
    return within(8000, (function () { var it = r.handle.values(); return it.next(); })(), null, 'reading the folder').then(function () {}, function (e) { r.perm = 'missing'; throw new Error('The folder “' + r.name + '” cannot be read any more' + (e && e.name === 'NotFoundError' ? ': it was moved, renamed or deleted. Remove it and add it again.' : ': ' + (e && e.message || e))); });
  }
  function grantFolder(id) {   // the browser forgets permission between visits: one click asks again (must be called from a click)
    var r = S.roots.filter(function (x) { return x.id === id; })[0];
    if (!r) return Promise.resolve(state());
    if (r.kind === 'drive') return within(20000, needDrive(), undefined, 'loading Google sign-in').then(function () { return g.WSDrive.signIn(id, r.rec.email); }).then(function () { r.handle = g.WSDrive.dir(r.rec, id); r.name = g.WSDrive.label(r.rec); r.perm = 'granted'; return state(); });
    if (!r.handle || typeof r.handle.requestPermission !== 'function') return Promise.reject(new Error('This browser cannot ask for that folder again. Remove it and add it again.'));
    var ask; try { ask = r.handle.requestPermission({ mode: 'readwrite' }); } catch (e) { return Promise.reject(e); }   // asked at once, inside the click: the browser only asks while a click is fresh
    return Promise.resolve(ask).then(function (p) { r.perm = p; if (p === 'granted') return listable(r).then(function () { return state(); }); return state(); });
  }

  /* ---------- small file helpers ---------- */
  function notFound(e) { return e && (e.name === 'NotFoundError' || e.name === 'TypeMismatchError'); }
  function sub(dir, name, create) { return dir.getDirectoryHandle(name, { create: !!create }); }
  function has(dir, name) { return dir.getDirectoryHandle(name).then(function () { return true; }, function (e) { if (!notFound(e)) throw e; return dir.getFileHandle(name).then(function () { return true; }, function (e2) { if (!notFound(e2)) throw e2; return false; }); }); }   // only "not there" means no: a lost sign-in or permission is passed on
  function readText(dir, name) { return dir.getFileHandle(name).then(function (fh) { return fh.getFile(); }).then(function (f) { return f.text(); }); }
  function readBytes(dir, name) { return dir.getFileHandle(name).then(function (fh) { return fh.getFile(); }).then(function (f) { return f.arrayBuffer(); }); }
  function write(dir, name, data) { return dir.getFileHandle(name, { create: true }).then(function (fh) { return fh.createWritable(); }).then(function (w) { return Promise.resolve(w.write(data)).then(function () { return w.close(); }); }); }
  function fileInfo(dir, name) { return dir.getFileHandle(name).then(function (fh) { return fh.getFile(); }).then(function (f) { return { modified: f.lastModified, size: f.size }; }, function (e) { if (notFound(e)) return null; throw e; }); }
  function names(dir, kind) { var out = []; var it = dir.entries(); function next() { return it.next().then(function (r) { if (r.done) return out; if (!kind || r.value[1].kind === kind) out.push(r.value[0]); return next(); }); } return next(); }
  function copyTree(src, dst) {
    return names(src).then(function (list) {
      return list.reduce(function (p, n) {
        return p.then(function () {
          return src.getDirectoryHandle(n).then(function (d) { return sub(dst, n, true).then(function (dd) { return copyTree(d, dd); }); }, function () { return readBytes(src, n).then(function (b) { return write(dst, n, b); }); });
        });
      }, Promise.resolve());
    });
  }
  function stampName() { var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds()); }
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
    if (r) { var e = new Error('NotAllowedError'); e.name = 'NotAllowedError'; return Promise.reject(e); }   // the folder is known but the browser has not given permission this visit
    return Promise.reject(nf());
  }
  function storyDir(x) { return x.root.getDirectoryHandle(x.folder); }
  function isStoryIn(root, folder) { return FOLDER_OK.test(folder || '') && folder !== TRASH ? root.getDirectoryHandle(folder).then(function (d) { return has(d, 'data.json'); }, function (e) { if (notFound(e)) return false; throw e; }) : Promise.resolve(false); }
  function isStory(ref) { var x = resolve(ref); return x ? isStoryIn(x.root, x.folder) : Promise.resolve(false); }
  function readStory(ref) { var x = resolve(ref); if (!x) return Promise.resolve(null); return storyDir(x).then(function (d) { return readText(d, 'data.json'); }).then(function (t) { var o = JSON.parse(t); return o && typeof o === 'object' && !Array.isArray(o) ? o : null; }).catch(function (e) { if (e && (e.name === 'AuthExpired' || e.name === 'NetworkError')) throw e; return null; }); }
  function titleOf(o) { var t = String(((o || {}).meta || {}).title || '').trim(); return t || 'Untitled story'; }
  /* the card: a small card.json in each story's folder, holding only what the stories screen shows (title, number of chapters) plus its own version and the folder it belongs to.
     The screen reads only cards; a story is opened only when its card is missing or unusable. A save rewrites the card only when the title or the number of chapters changed. */
  var cardKnown = {};   // story reference -> { title, chapters } the card holds (or null when it has none), so a save compares in memory
  function readCard(d, folder) { return readText(d, 'card.json').then(function (t) { var c = JSON.parse(t); return c && c.v === 1 && c.folder === folder && typeof c.title === 'string' && Number.isInteger(c.chapters) ? { title: c.title, chapters: c.chapters } : null; }).catch(function () { return null; }); }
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
          if (o.meta && o.meta.layout === 4) return d.getDirectoryHandle('index').then(function (ix) { return readText(ix, 'chapters.json'); }).then(function (t) { var n = (JSON.parse(t).moments || []).length; cardKnown[ref] = { title: title, chapters: n }; writeCard(d, folder, title, n); return mk(title, n); }, function () { return mk(title, chapters); });
          if (o0) { cardKnown[ref] = { title: title, chapters: chapters }; writeCard(d, folder, title, chapters); }   // best effort: the card is only a shortcut
          return mk(title, chapters);
        });
      });
    });
  }
  function list() {
    var labels = {}; folders().forEach(function (f) { labels[f.id] = f.name; });
    return Promise.all(granted().map(function (r) {
      return names(r.handle, 'directory').then(function (all) {
        return Promise.all(all.filter(function (n) { return n.charAt(0) !== '.' && n !== TRASH; }).map(function (n) { return isStoryIn(r.handle, n).then(function (ok) { return ok ? info(r, n, labels[r.id]) : null; }); }));
      }).catch(function (e) { if (e && (e.name === 'AuthExpired' || e.name === 'NotAllowedError')) { r.perm = 'prompt'; return []; } throw e; });   // a Google sign-in that ran out: that account waits for "Sign in" instead of failing the whole screen
    })).then(function (a) { return [].concat.apply([], a).filter(Boolean).sort(function (x, y) { return y.modified - x.modified; }); });
  }
  function looksLikeStory() { return Promise.all(granted().map(function (r) { return r.kind === 'drive' ? false : has(r.handle, 'data.json'); })).then(function (a) { return a.length > 0 && a.every(Boolean); }); }   // every connected folder is itself a story's folder
  function unique(root, title) {
    var base = slug(title), name = base, n = 2;
    function next() { return has(root, name).then(function (x) { if (!x) return name; name = base + '-' + n++; return next(); }); }
    return next();
  }
  function create(title, demo, rootId) {   // in the folder rootId (the first connected one if none is named); answers the story's reference
    title = String(title || '').trim().slice(0, 120) || 'Untitled story';
    var r = rootId ? rootFor(rootId) : granted()[0]; if (!r) return Promise.reject(nf());
    var data = demo ? JSON.parse(JSON.stringify(demo)) : { version: 4, meta: {}, groups: [], places: [], entities: [], weapons: [], moments: [], keys: [], wkeys: [], filters: [] };
    data.meta = Object.assign({}, data.meta || {}, { nextId: (data.meta || {}).nextId || 1, saved: '', id: '', rev: '', source: '', title: title });
    return unique(r.handle, title).then(function (folder) { return sub(r.handle, folder, true).then(function (d) { return write(d, 'data.json', JSON.stringify(data)).then(function () { return writeCard(d, folder, title, (data.moments || []).length); }); }).then(function () { return r.id + '/' + folder; }); });
  }
  function duplicate(ref) {   // the copy goes in the same folder
    return need(ref).then(function (x) {
      return readStory(ref).then(function (o) {
        if (!o) return null;
        var title = titleOf(o) + ' copy', src;
        o.meta = Object.assign({}, o.meta || {}, { title: title, id: '', rev: '' });
        return unique(x.root, title).then(function (copy) {
          return storyDir(x).then(function (d) { src = d; return sub(x.root, copy, true); }).then(function (dd) {
            return write(dd, 'data.json', JSON.stringify(o)).then(function () { return writeCard(dd, copy, title, (o.moments || []).length); }).then(function () { return OLD_PIECE_DIRS.reduce(function (p, f) { return p.then(function () { return src.getDirectoryHandle(f).then(function (det) { return sub(dd, f, true).then(function (dt) { return copyTree(det, dt); }); }, function () {}); }); }, Promise.resolve()); }).then(function () { return src.getDirectoryHandle('images').then(function (im) { return sub(dd, 'images', true).then(function (di) { return copyTree(im, di); }); }, function () {}); });
          }).then(function () { return x.r.id + '/' + copy; });
        });
      });
    });
  }
  function rename(ref, title) {
    title = String(title || '').trim().slice(0, 120);
    if (!title) return Promise.resolve(false);
    var dir, folderName = '';
    return need(ref).then(function (x) { folderName = x.folder; return storyDir(x); }).then(function (d) { dir = d; return readText(d, 'data.json'); }).then(function (text) {
      var o = JSON.parse(text);
      return sub(dir, 'backups', true).then(function (b) { return wholeStoryText(dir).then(function (whole) { return whole ? write(b, 'data-' + stampName() + '-before-rename.json', whole) : null; }); }).then(function () { return keepVersion(dir, 'data.json'); }).then(function () {
        o.meta = Object.assign({}, o.meta || {}, { title: title });
        return write(dir, 'data.json', JSON.stringify(o)).then(function () { return readCard(dir, folderName); }).then(function (c0) { var nch = c0 ? c0.chapters : (o.moments || []).length; return writeCard(dir, folderName, title, nch).then(function () { cardKnown[ref] = { title: title, chapters: nch }; }); });   // the title changed, so the card does
      });
    }).then(function () { return true; });
  }
  function trash(ref) {   // moves the story into "Deleted stories" (inside the same folder) so it can be put back by dragging it out again
    return need(ref).then(function (x) {
      return sub(x.root, TRASH, true).then(function (t) {
        var dest = x.folder, n = 2;
        function pick2() { return has(t, dest).then(function (y) { if (!y) return dest; dest = x.folder + ' ' + n++; return pick2(); }); }
        if (x.root.moveEntry) return pick2().then(function (name) { return x.root.moveEntry(x.folder, t, name); }).then(function () { return true; });   // Google Drive: one call moves the whole story
        return pick2().then(function (name) { return Promise.all([storyDir(x), sub(t, name, true)]); }).then(function (r) { return copyTree(r[0], r[1]); }).then(function () { return x.root.removeEntry(x.folder, { recursive: true }); }).then(function () { return true; });
      });
    });
  }

  /* ---------- saving a story ---------- */
  function viewableCopy(text) {   // a viewable application copy: the page with the story inside, read-only, as one HTML text (made only when asked for, never on a save). Answers null if it cannot be made.
    var o; try { o = JSON.parse(text); } catch (e) { return Promise.resolve(null); }
    if (typeof g.fetch !== 'function' || !g.location || !o || typeof o !== 'object') return Promise.resolve(null);
    return g.fetch('story-page.html', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) { return t ? t.replace('__SERVER__', 'null').replace('__DATA__', function () { return JSON.stringify(o).replace(/<\//g, '<\\/'); }) : null; }).catch(function () { return null; });
  }
  var oldCopyGone = {};   // stories whose old automatic story.html has been looked for in this visit
  function detailEntries(d, sub) {   // the files in one of a story's piece folders (details/, bodies/, snaps/), as { name: text } (none when it has no such folder)
    return d.getDirectoryHandle(sub || 'details').then(function (dd) {
      return names(dd, 'file').then(function (list) {
        var out = {}; return list.filter(function (f) { return /\.json$/.test(f) && f.charAt(0) !== '.'; }).reduce(function (p, f) { return p.then(function () { return readText(dd, f).then(function (t) { out[f] = t; }, function () {}); }); }, Promise.resolve()).then(function () { return out; });
      });
    }, function (e) { if (notFound(e)) return {}; throw e; });
  }
  function parsedPieces(map) { var out = []; Object.keys(map).forEach(function (f) { try { var j = JSON.parse(map[f]); if (j && typeof j.key === 'string') out.push(j); } catch (e) {} }); return out; }
  function readWholeText(d) {   // the whole story as one JSON text: data.json as it is (the old layout); layout 3 (an index of descriptions + bodies/ + snaps/) and layout 2 (details/) put back together
    return readText(d, 'data.json').then(function (t) {
      var o; try { o = JSON.parse(t); } catch (e) { return t; }
      var layout = o && typeof o === 'object' && o.meta ? o.meta.layout : null;
      if (layout === 4) return allPieces(d).then(function (all) { var stamps = {}, files = {}; Object.keys(all).forEach(function (n) { if (!/^(bodies|snaps)\//.test(n)) files[n] = all[n]; });   // the text and snapshots are read when needed; their stamps say they are there
        var files0 = all; return Object.keys(files0).reduce(function (p, n) { return p.then(function () { return pieceStamp(d, n).then(function (st) { stamps[n] = st; }); }); }, Promise.resolve()).then(function () { return JSON.stringify({ __pieces: 4, files: files, stamps: stamps, lazy: true }); }); });   // the page puts it together
      if (layout === 2) return detailEntries(d, 'details').then(function (fs) { var det = {}; parsedPieces(fs).forEach(function (j) { if ('entry' in j) det[j.key] = j.entry; }); o.details = det; return JSON.stringify(o); });
      if (layout !== 3) return t;
      return Promise.all([detailEntries(d, 'bodies'), detailEntries(d, 'snaps')]).then(function (r) {
        var det = o.details || {};
        parsedPieces(r[0]).forEach(function (b) {
          var e = det[b.key] || (det[b.key] = {});
          if (b.text && Object.keys(b.text).length) e.text = b.text;
          (e.notes || []).forEach(function (n) { var nb = b.notes && b.notes[n.id]; if (nb) { n.text = nb.text; if (nb.comments) n.comments = nb.comments; } });
          Object.keys(b.scenes || {}).forEach(function (tid) { ((e.scenes || {})[tid] || []).forEach(function (sc) { if (b.scenes[tid][sc.id] !== undefined) sc.text = b.scenes[tid][sc.id]; }); });
        });
        parsedPieces(r[1]).forEach(function (sn) { var e = det[sn.key] || {}; Object.keys(sn.scenes || {}).forEach(function (tid) { ((e.scenes || {})[tid] || []).forEach(function (sc) { if (sn.scenes[tid][sc.id]) sc.snaps = sn.scenes[tid][sc.id]; }); }); });
        Object.keys(det).forEach(function (k) { var e = det[k]; if (!e.text) e.text = {}; (e.notes || []).forEach(function (n) { if (typeof n.text !== 'string') n.text = ''; }); Object.keys(e.scenes || {}).forEach(function (tid) { e.scenes[tid].forEach(function (sc) { delete sc.words; delete sc.preview; if (typeof sc.text !== 'string') sc.text = ''; }); }); });
        o.details = det; return JSON.stringify(o);
      });
    });
  }
  function wholeStoryText(d) {   // the single-file text a backup is kept in (no layout mark, so a restored backup is read as a whole story, never as an index); none for layout 4, which only the page puts together
    return readWholeText(d).then(function (t) { if (/^\{"__pieces":4/.test(t)) return null; try { var o = JSON.parse(t); if (o && o.meta) delete o.meta.layout; return JSON.stringify(o); } catch (e) { return t; } });
  }
  function putBackup(bd, text, tag) { var base = 'data-' + stampName() + tag, n = 2, name = base + '.json'; function pick() { return has(bd, name).then(function (y) { if (!y) return name; name = base + '-' + n++ + '.json'; return pick(); }); } return pick().then(function (nm) { return write(bd, nm, text); }); }
  var PIECE_OK = /^(data\.json|index\/(chapters|cast|places|belongings|storylines|links)\.json|chart\/[A-Za-z0-9_-]{1,20}\.json|(entries|bodies|snaps)\/[A-Za-z0-9][A-Za-z0-9%._-]{0,200}\.json)$/, VERSION_OK = /^[0-9]{8}-[0-9]{6}(-[0-9]+)?\.json$/;
  var PIECE_DIRS = ['index', 'chart', 'entries', 'bodies', 'snaps'], OLD_PIECE_DIRS = ['details', 'bodies', 'snaps', 'entries', 'index', 'chart'];
  function at(d, rel, create) { var p = rel.split('/'); return p.length === 1 ? Promise.resolve([d, p[0]]) : (create ? sub(d, p[0], true) : d.getDirectoryHandle(p[0])).then(function (dd) { return [dd, p[1]]; }); }   // the folder a piece's file is in, and its name
  function pieceStamp(d, rel) { return at(d, rel, false).then(function (x) { return fileInfo(x[0], x[1]); }).then(function (i) { return i ? i.modified + ':' + i.size : null; }, function (e) { if (notFound(e)) return null; throw e; }); }
  function pieceText(d, rel) { return at(d, rel, false).then(function (x) { return readText(x[0], x[1]); }).catch(function (e) { if (notFound(e)) return null; throw e; }); }
  function allPieces(d) {   // every file of a story kept in pieces (layout 4), as { path: text }
    var out = {};
    return readText(d, 'data.json').then(function (t) { out['data.json'] = t; return PIECE_DIRS.reduce(function (p, sub) { return p.then(function () { return detailEntries(d, sub).then(function (fs) { Object.keys(fs).forEach(function (n) { out[sub + '/' + n] = fs[n]; }); }); }); }, Promise.resolve()); }).then(function () { return out; });
  }
  function keepVersion(d, rel) {   // the file at rel is kept as an earlier version (versions/<path>/<time>.json, newest 30) before it is replaced or removed
    return pieceText(d, rel).then(function (t) {
      if (t == null) return;
      return rel.slice(0, -5).split('/').reduce(function (p, part) { return p.then(function (dd) { return sub(dd, part, true); }); }, sub(d, 'versions', true)).then(function (vd) {
        var base = stampName(), n = 2, name = base + '.json';
        function pick() { return has(vd, name).then(function (y) { if (!y) return name; name = base + '-' + n++ + '.json'; return pick(); }); }
        return pick().then(function (nm) { return write(vd, nm, t); }).then(function () { return names(vd, 'file'); }).then(function (all) {
          return all.filter(function (x) { return /\.json$/.test(x); }).sort().slice(0, -30).reduce(function (p, old) { return p.then(function () { return vd.removeEntry(old, { permanent: true }).catch(function () {}); }); }, Promise.resolve());
        });
      });
    });
  }
  function versionsDir(d, rel) { return rel.slice(0, -5).split('/').reduce(function (p, part) { return p.then(function (dd) { return dd.getDirectoryHandle(part); }); }, d.getDirectoryHandle('versions')); }
  function versions(ref, paths) {   // the earlier versions of some pieces, newest first: [{ path, name, by, at }]
    var out = [];
    return need(ref).then(storyDir).then(function (d) {
      return (paths || []).filter(function (p) { return typeof p === 'string' && PIECE_OK.test(p); }).reduce(function (pr, p) { return pr.then(function () {
        return versionsDir(d, p).then(function (vd) { return names(vd, 'file').then(function (all) {
          return all.filter(function (n) { return VERSION_OK.test(n); }).reduce(function (q, n) { return q.then(function () { return readText(vd, n).then(function (t) { var o = {}; try { o = JSON.parse(t); } catch (e) {} out.push({ path: p, name: n, by: String(o._by || ''), at: String(o._at || '') }); }); }); }, Promise.resolve());
        }); }, function () {});
      }); }, Promise.resolve());
    }).then(function () { return out.sort(function (a, b) { return (b.at + b.name) < (a.at + a.name) ? -1 : (b.at + b.name) > (a.at + a.name) ? 1 : 0; }); });
  }
  function readVersion(ref, p, name) { if (!(PIECE_OK.test(p || '') && VERSION_OK.test(name || ''))) return Promise.resolve(null); return need(ref).then(storyDir).then(function (d) { return versionsDir(d, p); }).then(function (vd) { return readText(vd, name); }).catch(function () { return null; }); }
  function snapshotBackup(dir) {   // a copy of the story as it is on disk now (data.json and every piece folder) in backups/data-<time>/: made here, so no whole story travels from the page
    return readText(dir, 'data.json').then(function (t) {
      var o; try { o = JSON.parse(t); } catch (e) { return false; } if (!o || !o.meta || o.meta.layout !== 4) return false;
      return sub(dir, 'backups', true).then(function (bd) {
        var base = 'data-' + stampName(), n = 2, name = base;
        function pick() { return has(bd, name).then(function (y) { if (!y) return name; name = base + '-' + n++; return pick(); }); }
        return pick().then(function (nm) { return sub(bd, nm, true); }).then(function (dest) {
          return write(dest, 'data.json', t).then(function () { return PIECE_DIRS.reduce(function (p, f) { return p.then(function () { return dir.getDirectoryHandle(f).then(function (src) { return sub(dest, f, true).then(function (dd) { return copyTree(src, dd); }); }, function () {}); }); }, Promise.resolve()); });
        }).then(function () { return names(bd); }).then(function (all) {   // whole-story files and folder copies alike: the newest 60
          return all.filter(function (x) { return x.indexOf('data-2') === 0; }).sort().slice(0, -60).reduce(function (p, old) { return p.then(function () { return bd.removeEntry(old, { recursive: true, permanent: true }).catch(function () {}); }); }, Promise.resolve());
        }).then(function () { return true; });
      });
    });
  }
  function call(ref, m) {   // one small request from the page while it saves, file by file: begin, read, write, remove, end (as in the Mac app)
    var okPath = function (p) { return typeof p === 'string' && PIECE_OK.test(p); }, dir, xr;
    return need(ref).then(function (x) { xr = x; return storyDir(x); }).then(function (d) {
      dir = d; m = m || {};
      if (m.op === 'begin') {
        var paths = m.paths || [], bases = m.bases || {};
        if (!Array.isArray(paths) || !paths.every(okPath)) return { ok: false, error: 'That is not a story file.' };
        return (m.fresh ? Promise.resolve({}) : paths.reduce(function (p, path) { return p.then(function (c) { return pieceStamp(dir, path).then(function (now) { if (now !== (bases[path] == null ? null : bases[path])) c[path] = now; return c; }); }); }, Promise.resolve({}))).then(function (conflicts) {
          if (Object.keys(conflicts).length) return { ok: false, conflicts: conflicts };
          return (m.migrate ? wholeStoryText(dir).then(function (old) { return old ? sub(dir, 'backups', true).then(function (bd) { return putBackup(bd, old, '-before-split'); }) : null; }) : Promise.resolve()).then(function () {
            return m.backup ? snapshotBackup(dir) : false;
          }).then(function (backed) {
            if (!m.fresh) return { ok: true, backedUp: !!backed };
            return OLD_PIECE_DIRS.reduce(function (p, f) { return p.then(function () { return dir.removeEntry(f, { recursive: true, permanent: true }).catch(function () {}); }); }, Promise.resolve()).then(function () { return { ok: true, backedUp: !!backed }; });   // an older layout: nothing of it may stay
          });
        });
      }
      if (m.op === 'read') { if (!okPath(m.path)) return { ok: false, error: 'No such file.' }; return Promise.all([pieceText(dir, m.path), pieceStamp(dir, m.path)]).then(function (r) { return { ok: true, text: r[0], stamp: r[1] }; }); }
      if (m.op === 'write') {
        var o; try { o = typeof m.text === 'string' && m.text.length <= 12000000 ? JSON.parse(m.text) : null; } catch (e) { o = null; }
        if (!okPath(m.path) || !o || typeof o !== 'object' || Array.isArray(o) || (m.path === 'data.json' && !(Number.isInteger(o.version) && o.version >= 3))) return { ok: false, error: 'That is not a story file.' };
        return (!m.fresh && 'base' in m ? pieceStamp(dir, m.path) : Promise.resolve(undefined)).then(function (now) {
          if (now !== undefined && now !== (m.base == null ? null : m.base)) return { ok: false, conflict: true };
          return (m.fresh ? Promise.resolve() : keepVersion(dir, m.path)).then(function () { return at(dir, m.path, true); }).then(function (x) { return write(x[0], x[1], m.text); }).then(function () { return pieceStamp(dir, m.path); }).then(function (st) { return { ok: true, stamp: st }; });
        });
      }
      if (m.op === 'remove') {
        if (!okPath(m.path)) return { ok: false, error: 'No such file.' };
        return ('base' in m ? pieceStamp(dir, m.path) : Promise.resolve(undefined)).then(function (now) {
          if (now !== undefined && now !== (m.base == null ? null : m.base)) return { ok: false, conflict: true };
          return keepVersion(dir, m.path).then(function () { return at(dir, m.path, false); }).then(function (x) { return x[0].removeEntry(x[1], { permanent: true }); }).catch(function () {}).then(function () { return { ok: true }; });
        });
      }
      if (m.op === 'end') {
        var c = m.card || {}; if (typeof c.title === 'string' && Number.isInteger(c.chapters)) { var nowC = { title: c.title.trim() || 'Untitled story', chapters: c.chapters }, k = cardKnown[ref]; if (!k || k.title !== nowC.title || k.chapters !== nowC.chapters) { cardKnown[ref] = nowC; writeCard(dir, xr.folder, nowC.title, nowC.chapters); } }
        if (!xr.root._drive && !oldCopyGone[ref]) { oldCopyGone[ref] = true; try { Promise.resolve(dir.removeEntry('story.html')).catch(function () {}); } catch (e) {} }
        var t = new Date(), p2 = function (v) { return String(v).padStart(2, '0'); };
        return { ok: true, time: p2(t.getHours()) + ':' + p2(t.getMinutes()) + ':' + p2(t.getSeconds()) };
      }
      return { ok: false, error: 'Unknown request.' };
    }).catch(function (e) { return { ok: false, error: plainError(e), reauth: !!(e && e.name === 'AuthExpired') }; });
  }
  function save(ref, msg) {   // msg: { files, removed, bases, backup, fresh, migrate, card } as the page sends it (layout 4). Answers { ok, time, stamps }, { ok:false, conflicts } or { ok:false, error }
    var bad = Promise.resolve({ ok: false, error: 'That is not a story file.' });
    if (!msg || typeof msg.files !== 'object' || !msg.files) return bad;
    var files = msg.files, removed = msg.removed || [], bases = msg.bases || {}, fnames = Object.keys(files);
    if (!Array.isArray(removed) || !fnames.concat(removed).every(function (n) { return typeof n === 'string' && PIECE_OK.test(n); }) || (msg.backup != null && typeof msg.backup !== 'string')) return bad;
    for (var i = 0; i < fnames.length; i++) { var t = files[fnames[i]], j; if (typeof t !== 'string' || t.length > 12000000) return bad; try { j = JSON.parse(t); } catch (e) { return bad; } if (!j || typeof j !== 'object' || Array.isArray(j) || (fnames[i] === 'data.json' && !(Number.isInteger(j.version) && j.version >= 3))) return bad; }
    var dir, xr, bd, order = fnames.filter(function (n) { return n !== 'data.json'; }).concat(fnames.indexOf('data.json') >= 0 ? ['data.json'] : []);
    return need(ref).then(function (x) { xr = x; return storyDir(x); }).then(function (d) { dir = d;
      var check = msg.fresh ? Promise.resolve({}) : fnames.concat(removed).reduce(function (p, n) { return p.then(function (c) { return pieceStamp(dir, n).then(function (now) {
        if (now === (bases[n] == null ? null : bases[n])) return c;
        return pieceText(dir, n).then(function (cur) { c[n] = { text: cur, stamp: now }; return c; });
      }); }); }, Promise.resolve({}));
      return check.then(function (conflicts) {
        if (Object.keys(conflicts).length) return { ok: false, error: 'Someone else changed this story.', conflicts: conflicts };   // nothing is written: the page merges and saves again
        return sub(dir, 'backups', true).then(function (b) { bd = b;
          return msg.migrate ? wholeStoryText(dir).then(function (old) { return old ? putBackup(bd, old, '-before-split') : null; }, function () {}) : null;   // the story as it was, whole, whatever older layout it was in
        }).then(function () { return msg.backup ? putBackup(bd, msg.backup, '') : null; }).then(function () {
          return names(bd, 'file').then(function (all) { return all.filter(function (n) { return n.indexOf('data-2') === 0 && /\.json$/.test(n); }).sort().slice(0, -60).reduce(function (p, old) { return p.then(function () { return bd.removeEntry(old, { permanent: true }).catch(function () {}); }); }, Promise.resolve()); });
        }).then(function () {
          var chain = Promise.resolve();
          if (msg.fresh) OLD_PIECE_DIRS.forEach(function (f) { chain = chain.then(function () { return dir.removeEntry(f, { recursive: true, permanent: true }).catch(function () {}); }); });   // an older layout: nothing of it may stay
          order.forEach(function (n) { chain = chain.then(function () { return msg.fresh ? null : keepVersion(dir, n); }).then(function () { return at(dir, n, true); }).then(function (x) { return write(x[0], x[1], files[n]); }); });
          removed.forEach(function (n) { chain = chain.then(function () { return keepVersion(dir, n); }).then(function () { return at(dir, n, false); }).then(function (x) { return x[0].removeEntry(x[1], { permanent: true }); }).catch(function () {}); });
          return chain;
        }).then(function () {
          var c = msg.card || {}; if (typeof c.title === 'string' && Number.isInteger(c.chapters)) { var now = { title: c.title.trim() || 'Untitled story', chapters: c.chapters }, k = cardKnown[ref]; if (!k || k.title !== now.title || k.chapters !== now.chapters) { cardKnown[ref] = now; writeCard(dir, xr.folder, now.title, now.chapters); } }
          if (!xr.root._drive && !oldCopyGone[ref]) { oldCopyGone[ref] = true; try { Promise.resolve(dir.removeEntry('story.html')).catch(function () {}); } catch (e) {} }
          var stamps = {}; return fnames.concat(removed).reduce(function (p, n) { return p.then(function () { return pieceStamp(dir, n).then(function (s) { stamps[n] = s; }); }); }, Promise.resolve()).then(function () {
            var d = new Date(), p = function (v) { return String(v).padStart(2, '0'); };
            return { ok: true, time: p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()), stamps: stamps };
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
  function imgUrl(ref, name) {   // synchronous, because the page asks while it draws: a blank until the picture has been read, then every <img data-f="name"> is filled in
    var key = ref + '/' + name; if (pics[key]) return pics[key];
    if (!IMAGE_OK.test(name || '') || !g.document) return BLANK;
    var x = resolve(ref);
    if (!x) { whenReady().then(function () { if (resolve(ref)) imgUrl(ref, name); }); return BLANK; }   // the page drew before the folders were found: ask again once they are
    pics[key] = BLANK;
    storyDir(x).then(function (d) { return sub(d, 'images'); }).then(function (im) { return im.getFileHandle(name); }).then(function (fh) { return fh.getFile(); }).then(function (f) {
      var u = g.URL.createObjectURL(new g.Blob([f], { type: MIMES[name.split('.').pop().toLowerCase()] || 'application/octet-stream' }));
      pics[key] = u; Array.prototype.forEach.call(g.document.querySelectorAll('img[data-f]'), function (im2) { if (im2.getAttribute('data-f') === name) im2.src = u; });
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
        if (kind === 'rename') return rename(ref, m.title).then(function (r) { return { ok: r }; });
        if (kind === 'duplicate') return duplicate(ref).then(function (r) { return { ok: !!r }; });
        if (kind === 'delete') return trash(ref).then(function () { return { ok: true }; });
        return { error: 'Not found.' };
      });
    }).catch(function (e) { return { error: plainError(e) }; });
  }

  g.WS = { slowSteps: slowSteps, supported: supported, init: init, ready: whenReady, state: state, folders: folders, addFolder: addFolder, addDrive: addDrive, prepareDrive: prepareDrive, driveAvailable: driveAvailable, reauth: grantFolder, removeFolder: removeFolder, grantFolder: grantFolder, list: list, create: create, duplicate: duplicate, rename: rename, trash: trash, save: save, openStory: openStory, addImage: addImage, viewableCopy: viewableCopy, versions: versions, readVersion: readVersion, call: call, pieceStampOf: function (ref, rel) { return need(ref).then(storyDir).then(function (d) { return pieceStamp(d, rel); }); }, imgUrl: imgUrl, act: act, looksLikeStory: looksLikeStory, readStory: readStory, TRASH: TRASH, slug: slug };
  whenReady();   // find the folders as soon as the page loads
})(typeof window !== 'undefined' ? window : globalThis);
